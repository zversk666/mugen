import {pushApi,dispatch} from './push.mjs';
import {manageSessions} from './sessions.mjs';
import {unlink} from './links.mjs';
import telegram from './telegram.mjs';
import vk from './vk.mjs';
import {sync,syncAvailable} from './sync.mjs';
import google from './google.mjs';
import yandex from './yandex.mjs';
import { PROVIDERS, hashSessionToken, lookupSession, revokeSession, clearSessionCookie, readSessionCookie } from './accounts.mjs';

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {status, headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, private',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Vary': 'Cookie',
    ...extra
  }});
}
const methodError = allowed => json({error: 'method_not_allowed'}, 405, {Allow: allowed});


async function api(request, env, url) {
  const providers = [yandex, google, vk, telegram].filter(p => p.enabled(env, url));
  const adapter = providers.find(p => url.pathname === p.callback || url.pathname === p.start);
  const localMode = {authenticated:false, availableProviders:providers.map(p => p.name), syncAvailable:false};
  // Only the callback may be a cross-site navigation. It validates state and PKCE.
  if (adapter && url.pathname === adapter.callback) {
    if (request.method !== 'GET') return methodError('GET');
    return adapter.finish(request, env, url.searchParams);
  }
  const origin = request.headers.get('Origin');
  const site = request.headers.get('Sec-Fetch-Site');
  if ((origin && origin !== url.origin) || (site && site !== 'same-origin' && site !== 'none')) {
    return json({error: 'origin_not_allowed'}, 403);
  }
  if(url.pathname==='/api/sessions'||url.pathname==='/api/sessions/revoke')return manageSessions(request,env,url,json);
  if(url.pathname==='/api/push')return pushApi(request,env,url,json);
  const edit = /^\/api\/auth\/([a-z]+)\/(link|unlink)$/.exec(url.pathname);
  if (edit && PROVIDERS.includes(edit[1]) && url.origin===env.MUGEN_ORIGIN && url.protocol==='https:') {
    if(request.method!=='POST')return methodError('POST');
    if(origin!==url.origin)return json({error:'origin_required'},403);
    const [,name,action]=edit;
    const account=await lookupSession(env.DB,request);
    if(action==='link'){
      const target=providers.find(p=>p.name===name);
      const form=new URLSearchParams(await request.text());
      if(!account || form.get('account')!==account.id || !target || account.providers.includes(name))
        return new Response(null,{status:303,headers:{Location:'/#account-link-session','Cache-Control':'no-store'}});
      return target.begin(env,await hashSessionToken(readSessionCookie(request)));
    }
    if(!account || request.headers.get('X-Mugen-Account')!==account.id)return json({error:'session'},403);
    const hash=await hashSessionToken(readSessionCookie(request));
    return await unlink(env.DB,hash,account.id,name,localMode.availableProviders)
      ? json({ok:true}) : json({error:'keep_login'},409);
  }
  if (adapter && url.pathname === adapter.start) {
    if (request.method !== 'POST') return methodError('POST');
    if (origin !== url.origin) return json({error:'origin_required'},403);
    return adapter.begin(env);
  }
  if (url.pathname === '/api/sync') return sync(request,env,url,json);
  if (url.pathname === '/api/health') {
    if (request.method !== 'GET') return methodError('GET');
    // Verify that all required tables exist; no user records are returned.
    await env.DB.prepare('SELECT 1 FROM accounts LIMIT 1').first();
    await env.DB.prepare('SELECT 1 FROM identities LIMIT 1').first();
    await env.DB.prepare('SELECT 1 FROM sessions LIMIT 1').first();
    return json({ok: true, stage: '16.3.1', authentication: providers.length ? 'configured' : 'not_configured', syncAvailable: await syncAvailable(env,url)});
  }
  if (url.pathname === '/api/session') {
    if (request.method !== 'GET') return methodError('GET');
    const account = await lookupSession(env.DB, request);
    return account
      ? json({...localMode, authenticated: true, account, syncAvailable:await syncAvailable(env,url)})
      : json(localMode, 200, readSessionCookie(request) ? {'Set-Cookie': clearSessionCookie()} : {});
  }
  if (url.pathname === '/api/logout') {
    if (request.method !== 'POST') return methodError('POST');
    if (origin !== url.origin) return json({error: 'origin_required'},403);
    await revokeSession(env.DB, request);
    return json(localMode,200,{'Set-Cookie':clearSessionCookie()});
  }
  return json({error: 'not_found'}, 404);
}
export default {
  async scheduled(event,env){await dispatch(env,event.scheduledTime)},
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try { return await api(request, env, url); }
    catch {
      // Never expose SQL details, provider tokens, or request contents.
      return json({error:'service_unavailable'},503);
    }
  }
};
