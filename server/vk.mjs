import {oauth} from './oauth.mjs';

// VK ID returns user_id directly in the server-to-server token response.
// Never accept identity from the callback, a browser SDK or an unverified JWT.
export default oauth({
  name:'vk',
  authorize:'https://id.vk.ru/authorize',
  token:'https://id.vk.ru/oauth2/auth',
  clientId:env=>env.VK_CLIENT_ID,
  configured:env=>typeof env.VK_CLIENT_ID==='string' && /^[1-9]\d{0,14}$/.test(env.VK_CLIENT_ID),
  challengeMethod:'s256',
  exchange(env,redirect_uri,params,state) {
    const ids=params.getAll('device_id');
    if(ids.length!==1 || !/^[^\s\x00-\x1f\x7f]{1,1024}$/u.test(ids[0]))return null;
    return {redirect_uri,device_id:ids[0],state};
  },
  tokenSubject(token,state) {
    if(token.state!==state)return null;
    const id=token.user_id;
    if(typeof id==='number' && Number.isSafeInteger(id) && id>0)return String(id);
    return typeof id==='string' && /^[1-9]\d{0,19}$/.test(id)?id:null;
  }
});
