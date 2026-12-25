import {oauth} from './oauth.mjs';

// Fixed Google discovery endpoints. UserInfo is called only with the token
// obtained by this Worker from the confidential web client's code exchange.
export default oauth({
  name:'google',
  authorize:'https://accounts.google.com/o/oauth2/v2/auth',
  token:'https://oauth2.googleapis.com/token',
  userInfo:'https://openidconnect.googleapis.com/v1/userinfo',
  scheme:'Bearer',
  scope:'openid email',
  clientId:env => env.GOOGLE_CLIENT_ID,
  configured(env) {
    return typeof env.GOOGLE_CLIENT_ID === 'string' &&
      /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID) &&
      typeof env.GOOGLE_CLIENT_SECRET === 'string' && /^\S+$/.test(env.GOOGLE_CLIENT_SECRET);
  },
  exchange(env, redirect_uri) {
    return {client_secret:env.GOOGLE_CLIENT_SECRET, redirect_uri};
  },
  subject(profile) {
    // Email can change and must never link Google to an existing identity.
    return typeof profile.sub === 'string' && /^[!-~]{1,255}$/.test(profile.sub) ? profile.sub : null;
  }
});
