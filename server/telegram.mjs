import {oauth} from './oauth.mjs';

const issuer='https://oauth.telegram.org';
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const decode=part=>Uint8Array.from(atob(part.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const json=part=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(part)));
const id=value=>typeof value==='number'&&Number.isSafeInteger(value)?String(value):value;

// Use only Telegram's fixed key endpoint, never a URL supplied in a JWT.
// Fetch on sign-in so signing-key changes do not require a Worker deployment.
async function verifiedSubject(jwt,clientId,getJSON){
  if(typeof jwt!=='string'||jwt.length>16384)return null;
  const parts=jwt.split('.');
  if(parts.length!==3||parts.some(part=>!/^[A-Za-z0-9_-]+$/.test(part)))return null;
  const [header,payload,signature]=parts;
  const h=json(header);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||!h.kid||h.crit!==undefined||h.b64!==undefined)return null;
  const {keys}=await getJSON(issuer+'/.well-known/jwks.json',{headers:{Accept:'application/json'}});
  const matches=keys.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&k.alg==='RS256'&&(!k.use||k.use==='sig'));
  if(matches.length!==1)return null;
  const key=await crypto.subtle.importKey('jwk',matches[0],algorithm,false,['verify']);
  const input=new TextEncoder().encode(header+'.'+payload);
  if(!await crypto.subtle.verify(algorithm.name,key,decode(signature),input))return null;
  const claims=json(payload);
  const now=Math.floor(Date.now()/1000);
  const aud=Array.isArray(claims.aud)&&claims.aud.length===1?claims.aud[0]:claims.aud;
  if(claims.iss!==issuer||id(aud)!==clientId||
     (claims.azp!==undefined&&id(claims.azp)!==clientId)||
     !Number.isSafeInteger(claims.exp)||claims.exp<=now||
     !Number.isSafeInteger(claims.iat)||claims.iat>now+60||claims.iat>=claims.exp||
     (claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now+60)))return null;
  const subject=id(claims.sub);
  return typeof subject==='string'&&/^[!-~]{1,255}$/.test(subject)?subject:null;
}

export default oauth({
  name:'telegram',authorize:issuer+'/auth',token:issuer+'/token',scope:'openid',
  clientId:env=>env.TELEGRAM_CLIENT_ID,
  configured:env=>typeof env.TELEGRAM_CLIENT_ID==='string'&&/^[1-9]\d{0,14}$/.test(env.TELEGRAM_CLIENT_ID)&&
    typeof env.TELEGRAM_CLIENT_SECRET==='string'&&/^[!-~]+$/.test(env.TELEGRAM_CLIENT_SECRET),
  exchange:(_,redirect_uri)=>({redirect_uri}),
  tokenHeaders:env=>({Authorization:'Basic '+btoa(env.TELEGRAM_CLIENT_ID+':'+env.TELEGRAM_CLIENT_SECRET)}),
  tokenSubject:(token,state,env,getJSON)=>verifiedSubject(token.id_token,env.TELEGRAM_CLIENT_ID,getJSON)
});
