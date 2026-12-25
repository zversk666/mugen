import {oauth} from './oauth.mjs';

export default oauth({
  name:'yandex',
  authorize:'https://oauth.yandex.ru/authorize',
  token:'https://oauth.yandex.ru/token',
  userInfo:'https://login.yandex.ru/info?format=json',
  scheme:'OAuth',
  scope:'login:info',
  clientId:env => env.YANDEX_CLIENT_ID,
  configured(env) {
    return typeof env.YANDEX_CLIENT_ID === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(env.YANDEX_CLIENT_ID);
  },
  // Yandex accepts PKCE without a client secret.
  exchange(env) {
    const secret=env.YANDEX_CLIENT_SECRET;
    return typeof secret==='string' && secret.trim() ? {client_secret:secret.trim()} : {};
  },
  subject(profile, env) {
    return profile.client_id === env.YANDEX_CLIENT_ID && typeof profile.id === 'string' &&
      /^\d{1,64}$/.test(profile.id) ? profile.id : null;
  }
});
