import {randomToken, resolveVerifiedIdentity, createSession, readSessionCookie} from './accounts.mjs';

async function provider(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(url, {...options, redirect:'error', signal:controller.signal});
    if (!response.ok) throw Error('provider unavailable');
    return await response.json();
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

  async function begin(env) {
    const state = randomToken(), verifier = randomToken();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
    const params = new URLSearchParams({
      response_type:'code', client_id:config.clientId(env), redirect_uri:env.MUGEN_ORIGIN + callback,
      scope:config.scope, state, code_challenge:challenge, code_challenge_method:'S256'
    });
    return redirect(config.authorize + '?' + params, state + '.' + verifier);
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
    if (!/^[\w-]{43}\.[\w-]{43}$/.test(value)) return failed('cookie');
    const [state, verifier] = value.split('.');
    if (params.getAll('state').length !== 1 || params.get('state') !== state) return failed('state',false);
    if (params.has('error')) return params.get('error') === 'access_denied' ? redirect('/#account-cancel') : failed('provider');
    const code = params.get('code');
    if (params.getAll('code').length !== 1 || !code || code.length > 1024) return failed('code');

    try {
      const token = await provider(config.token, {
        method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({grant_type:'authorization_code', client_id:config.clientId(env),
          code, code_verifier:verifier, ...config.exchange(env, env.MUGEN_ORIGIN + callback)})
      });
      if (typeof token.access_token !== 'string' || !token.access_token) return failed();
      stage='profile';
      const profile = await provider(config.userInfo, {
        headers:{Authorization:config.scheme + ' ' + token.access_token}
      });
      const subject = config.subject(profile, env);
      if (!subject) return failed('identity');
      stage='database';
      const id = await resolveVerifiedIdentity(env.DB, config.name, subject);
      stage='session';
      const session = await createSession(env.DB, id, {previousToken:readSessionCookie(request)});
      return redirect('/#account', '', session.cookie);
    } catch { return failed(); }
  }

  return {name:config.name, start, callback, enabled, begin, finish};
}
