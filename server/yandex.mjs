import {randomToken, resolveVerifiedIdentity, createSession, readSessionCookie} from './accounts.mjs';

export const start = '/api/auth/yandex/start';
export const callback = '/api/auth/yandex/callback';
const flow = '__Host-mugen_yandex';
const cookie = value => `${flow}=${value}; Path=/; Max-Age=${value ? 600 : 0}; HttpOnly; Secure; SameSite=Lax`;

export function enabled(env, url) {
  return url.protocol === 'https:' && url.origin === env.MUGEN_ORIGIN &&
    typeof env.YANDEX_CLIENT_ID === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(env.YANDEX_CLIENT_ID);
}

function redirect(location, value = '', session) {
  const headers = new Headers({
    Location: location, 'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  });
  headers.append('Set-Cookie', cookie(value));
  if (session) headers.append('Set-Cookie', session);
  return new Response(null, {status:303, headers});
}

export async function begin(env) {
  const state = randomToken(), verifier = randomToken();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
  const params = new URLSearchParams({
    response_type:'code', client_id:env.YANDEX_CLIENT_ID, redirect_uri:env.MUGEN_ORIGIN + callback,
    scope:'login:info', state, code_challenge:challenge, code_challenge_method:'S256'
  });
  return redirect('https://oauth.yandex.ru/authorize?' + params, state + '.' + verifier);
}

async function provider(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {...options, redirect:'error', signal:controller.signal});
    if (!response.ok) throw Error('provider unavailable');
    return await response.json();
  } finally { clearTimeout(timer); }
}

export async function finish(request, env, params) {
  const failed = () => redirect('/#account-error');
  const cookies = (request.headers.get('Cookie') || '').split(';')
    .map(c => c.trim()).filter(c => c.startsWith(flow + '='));
  if (cookies.length !== 1) return failed();
  const value = cookies[0].slice(flow.length + 1);
  if (!/^[\w-]{43}\.[\w-]{43}$/.test(value)) return failed();
  const [state, verifier] = value.split('.');
  if (params.getAll('state').length !== 1 || params.get('state') !== state) return failed();
  if (params.has('error')) return params.get('error') === 'access_denied' ? redirect('/#account-cancel') : failed();
  const code = params.get('code');
  if (params.getAll('code').length !== 1 || !code || code.length > 1024) return failed();

  try {
    // Yandex accepts PKCE without a client secret. Tokens never reach the browser or D1.
    const token = await provider('https://oauth.yandex.ru/token', {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'authorization_code', client_id:env.YANDEX_CLIENT_ID,
        code, code_verifier:verifier})
    });
    if (typeof token.access_token !== 'string' || !token.access_token) return failed();
    const profile = await provider('https://login.yandex.ru/info?format=json', {
      headers:{Authorization:'OAuth ' + token.access_token}
    });
    if (profile.client_id !== env.YANDEX_CLIENT_ID || typeof profile.id !== 'string' ||
        !/^\d{1,64}$/.test(profile.id)) return failed();
    const id = await resolveVerifiedIdentity(env.DB, 'yandex', profile.id);
    const session = await createSession(env.DB, id, {previousToken:readSessionCookie(request)});
    return redirect('/#account', '', session.cookie);
  } catch { return failed(); }
}
