import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../server/worker.mjs';
import {DB,sqlite} from './db.mjs';
import {resolveVerifiedIdentity} from '../server/accounts.mjs';

sqlite.exec(readFileSync(new URL('../server/migrations/0002_sync.sql',import.meta.url),'utf8'));
const config=JSON.parse(readFileSync(new URL("../wrangler.jsonc.example",import.meta.url),"utf8"));
assert.equal(config.keep_vars,true,"Preserve dashboard runtime variables on deploy");
const origin='https://mugen.test', issuer='https://oauth.telegram.org', client='12345678';
const env={DB,MUGEN_ORIGIN:origin,TELEGRAM_CLIENT_ID:client};
const start='/api/auth/telegram/start',callback='/api/auth/telegram/callback';
const api=(path,headers={},method='GET',body)=>worker.fetch(new Request(origin+path,{method,headers,body}),env);
const session=async Cookie=>(await api('/api/session',{Cookie})).json();
const accounts=()=>sqlite.prepare('SELECT count(*) AS n FROM accounts').get().n;
assert.deepEqual((await session('')).availableProviders,[]);
assert.equal((await api(start,{Origin:origin},'POST')).status,404);
env.TELEGRAM_CLIENT_SECRET='fixture-secret';
delete env.TELEGRAM_CLIENT_ID;
assert.deepEqual((await session('')).availableProviders,[]);
env.TELEGRAM_CLIENT_ID=client;
assert.deepEqual((await session('')).availableProviders,['telegram']);
assert.equal((await api(start,{Origin:'https://other.test'},'POST')).status,403);
assert.equal((await api(start)).status,405);
const prior=await resolveVerifiedIdentity(DB,'yandex','789');
const algo={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
const pair=await crypto.subtle.generateKey(algo,true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'fixture',use:'sig'};
const now=Math.floor(Date.now()/1000);
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function signed(changes={},header={}){
 const data=encode({alg:'RS256',kid:'fixture',...header})+'.'+encode({sub:'789',iss:issuer,aud:client,iat:now,exp:now+600,...changes});
 const sig=await crypto.subtle.sign(algo.name,pair.privateKey,Buffer.from(data));
 return data+'.'+Buffer.from(sig).toString('base64url');
}
let token,expected,calls=0,redirect=false;
const original=globalThis.fetch;
globalThis.fetch=async (url,opt)=>{
 calls++;
 assert.equal(opt.redirect,'manual');
 if(url===issuer+'/.well-known/jwks.json'){
  assert.equal(opt.headers.Authorization,undefined);
  return Response.json({keys:[jwk]});
 }
 assert.equal(url,issuer+'/token');
 assert.equal(opt.method,'POST');
 assert.equal(opt.headers.Authorization,'Basic '+btoa(client+':fixture-secret'));
 const p=new URLSearchParams(opt.body);
 assert.equal(p.get('client_id'),client);
 assert.equal(p.get('redirect_uri'),origin+callback);
 assert.equal(p.get('code'),'testcode');
 assert.equal(p.get('grant_type'),'authorization_code');
 const hash=await crypto.subtle.digest('SHA-256',Buffer.from(p.get('code_verifier')));
 assert.equal(Buffer.from(hash).toString('base64url'),expected);
 if(redirect)return Response.redirect('https://other.test');
 return Response.json({access_token:'fixture-access',id_token:token});
};
async function flow(query='code=testcode&sub=987'){
 const begin=await api(start,{Origin:origin},'POST');
 const url=new URL(begin.headers.get('Location'));
 assert.equal(url.origin+url.pathname,issuer+'/auth');
 const q=url.searchParams;
 assert.equal(q.get('scope'),'openid');
 assert.equal(q.get('code_challenge_method'),'S256');
 assert.equal(q.get('redirect_uri'),origin+callback);
 assert(!url.href.includes('fixture-secret'));
 expected=q.get('code_challenge');
 const Cookie=begin.headers.get('Set-Cookie').split(';')[0];
 const res=await api(callback+'?state='+q.get('state')+'&'+query,{Cookie,'Sec-Fetch-Site':'cross-site'});
 assert(!/fixture-secret|fixture-access|testcode/.test(JSON.stringify([...res.headers])));
 return res;
}
const location=r=>r.headers.get('Location');
try{
 assert.equal(location(await flow('error=access_denied')),'/#account-cancel');
 assert.equal(location(await flow('code=testcode&state=bad')),'/#account-state');
 assert.equal(calls,0);
 redirect=true;assert.equal(location(await flow()),'/#account-token-redirect');redirect=false;
 const good=await signed();
 const parts=good.split('.');
 parts[1]=encode({...JSON.parse(Buffer.from(parts[1],'base64url')),sub:'100'});
 for(token of [undefined,'invalid',parts.join('.'),await signed({iss:'https://other.test'}),
   await signed({aud:'456'}),await signed({exp:now-1}),await signed({iat:now+300}),
   await signed({sub:''}),await signed({},{kid:'other'}),await signed({},{alg:'none'})]){
  assert.notEqual(location(await flow()),'/#account');
  assert.equal(accounts(),1);
 }
 let account;
 for(token of [good,await signed({aud:Number(client)})]){
  const res=await flow();
  assert.equal(location(res),'/#account');
  const Cookie=res.headers.getSetCookie()[1].split(';')[0];
  const info=await session(Cookie);
  assert.deepEqual(info.account.providers,['telegram']);
  assert.equal(info.syncAvailable,true);
  assert.notEqual(info.account.id,prior);
  assert.equal(accounts(),2);
  const headers={Cookie,'X-Mugen-Account':info.account.id};
  assert.equal((await api('/api/sync',{...headers,'X-Mugen-Account':prior})).status,403);
  const snap=(await (await api('/api/sync',headers)).json()).snapshot;
  if(!account){
   account=info.account.id;assert.equal(snap,null);
   const payload={revision:crypto.randomUUID(),iv:'A'.repeat(16),ciphertext:'B'.repeat(24)};
   const put=await api('/api/sync',{...headers,Origin:origin,'Content-Type':'application/json','X-Mugen-Base':'new'},'PUT',JSON.stringify(payload));
   assert(put.ok);
  }else{
   assert.equal(info.account.id,account);assert.equal(snap.ciphertext,'B'.repeat(24));
  }
  await api('/api/logout',{Cookie,Origin:origin},'POST');
  assert.equal((await session(Cookie)).authenticated,false);
 }
 console.log('PASS: Telegram OIDC, signed fixtures, PKCE, account isolation, sync, repeat login and logout.');
}finally{globalThis.fetch=original;sqlite.close()}
