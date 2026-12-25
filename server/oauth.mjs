import {linkVerified} from './links.mjs';
import {randomToken, resolveVerifiedIdentity, createSession, readSessionCookie} from './accounts.mjs';

// Map only known failures. Never send provider text, codes or tokens to the browser.
const tokenReasons = new Map([
  ['invalid_client','client'], ['unauthorized_client','client'],
  ['invalid_grant','grant'], ['bad_verification_code','grant'], ['expired_token','grant'],
  ['invalid_request','request'], ['unsupported_grant_type','request'], ['invalid_scope','request'],
  ['temporarily_unavailable','busy'], ['server_error','busy']
]);
class ExchangeError extends Error {}

async function provider(url, options, exchange=false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    // With our Workers compatibility date (2025-12-01), redirect:'error'
    // throws before dispatch. Never forward a code, secret or bearer token.
    const response = await fetch(url, {...options, redirect:'manual', signal:controller.signal});
    if (response.status >= 300 && response.status < 400) {
      if (exchange) throw new ExchangeError('redirect');
      throw Error('profile redirect refused');
    }
    if (!exchange) {
      if (!response.ok) throw Error('provider unavailable');
      return await response.json();
    }
    if (response.status === 429 || response.status >= 500) throw new ExchangeError('busy');
    let body;
    try { body = await response.json(); }
    catch (error) {
      if (controller.signal.aborted) throw error;
      throw new ExchangeError(response.ok ? 'format' : 'rejected');
    }
    if (!response.ok || body?.error) {
      throw new ExchangeError(tokenReasons.get(body?.error) || 'rejected');
    }
    if (typeof body?.access_token !== 'string' || !body.access_token.trim()) throw new ExchangeError('format');
    return body;
  } catch (error) {
    if (!exchange || error instanceof ExchangeError) throw error;
    throw new ExchangeError(controller.signal.aborted ? 'timeout' : 'network');
  } finally { clearTimeout(timer); }
}

// Only static server adapters supply this configuration, never request parameters.
export function oauth(config) {
  const start = '/api/auth/' + config.name + '/start';
  const callback = '/api/auth/' + config.name + '/callback';
  const flow = '__Host-mugen_' + config.name;
  const cookie = value => `${flow}=${value}; Path=/; Max-Age=${value ? 600 : 0}; HttpOnly; Secure; SameSite=Lax`;
  function enabled(env, url) {
    return url.protocol === 'https:' && url.origin === env.MUGEN_ORIGIN && config.configured(env);
  }

  function redirect(location, value = '', session) {
    const headers = new Headers({
      Location: location, 'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
    });
    if(value!==null)headers.append('Set-Cookie', cookie(value));
    if (session) headers.append('Set-Cookie', session);
    return new Response(null, {status:303, headers});
  }

  async function begin(env, linkHash='') {
    const state = randomToken(), verifier = randomToken();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
    const params = new URLSearchParams({
      response_type:'code', client_id:config.clientId(env), redirect_uri:env.MUGEN_ORIGIN + callback,
      state, code_challenge:challenge, code_challenge_method:config.challengeMethod || 'S256'
    });
    if(config.scope)params.set('scope',config.scope);
    return redirect(config.authorize + '?' + params, state + '.' + verifier + (linkHash ? '.' + linkHash : ''));
  }

  async function finish(request, env, params) {
    // Return only fixed, non-sensitive reasons. A stale callback must not
    // erase the cookie belonging to a newer sign-in in another tab.
    let stage='token';
    const failed = (reason=stage, clear=true) => redirect('/#account-'+reason,clear?'':null);
    const cookies = (request.headers.get('Cookie') || '').split(';')
      .map(c => c.trim()).filter(c => c.startsWith(flow + '='));
    if (cookies.length !== 1) return failed('cookie',false);
    const value = cookies[0].slice(flow.length + 1);
    if (!/^[\w-]{43}\.[\w-]{43}(?:\.[a-f0-9]{64})?$/.test(value)) return failed('cookie');
    const [state, verifier, linkHash] = value.split('.');
    if (params.getAll('state').length !== 1 || params.get('state') !== state) return failed('state',false);
    if (params.has('error')) return params.get('error') === 'access_denied' ? redirect('/#account-cancel') : failed('provider');
    const code = params.get('code');
    if (params.getAll('code').length !== 1 || !code || code.length > 1024) return failed('code');

    try {
      const extra = config.exchange(env, env.MUGEN_ORIGIN + callback, params, state);
      if (!extra) return failed('device');
      const token = await provider(config.token, {
        method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded', Accept:'application/json', ...config.tokenHeaders?.(env)},
        body:new URLSearchParams({grant_type:'authorization_code', client_id:config.clientId(env),
          code, code_verifier:verifier, ...extra}).toString()
      }, true);
      stage='profile';
      let subject;
      if (config.tokenSubject) {
        subject = await config.tokenSubject(token, state, env, provider);
      } else {
        const profile = await provider(config.userInfo, {
          headers:{Authorization:config.scheme + ' ' + token.access_token}
        });
        subject = config.subject(profile, env);
      }
      if (!subject) return failed('identity');
      stage='database';
      if(linkHash)return redirect('/#account-'+await linkVerified(env.DB,request,linkHash,config.name,subject));
      const id = await resolveVerifiedIdentity(env.DB, config.name, subject);
      stage='session';
      const session = await createSession(env.DB, id, {request,previousToken:readSessionCookie(request),identity:{provider:config.name,subject}});
      return redirect('/#account', '', session.cookie);
    } catch (error) {
      return error instanceof ExchangeError ? failed('token-' + error.message) : failed();
    }
  }

  return {name:config.name, start, callback, enabled, begin, finish};
}
