import assert from 'node:assert/strict';
import worker from '../server/worker.mjs';
import {DB,sqlite} from './db.mjs';
import {resolveVerifiedIdentity} from '../server/accounts.mjs';

const origin='https://mugen.test',start='/api/auth/vk/start',callback='/api/auth/vk/callback';
const env={DB,MUGEN_ORIGIN:origin,YANDEX_CLIENT_ID:'test'};
const api=(path,headers={},method='GET')=>worker.fetch(new Request(origin+path,{headers,method}),env);
const providers=async()=> (await (await api('/api/session')).json()).availableProviders;
const count=()=>sqlite.prepare('SELECT count(*) AS n FROM accounts').get().n;
const prior=await resolveVerifiedIdentity(DB,'yandex','789');
for(const value of [undefined,'0','123x',' 123','123\n']){
 env.VK_CLIENT_ID=value;
 assert.deepEqual(await providers(),['yandex']);
 assert.equal((await api(start,{Origin:origin},'POST')).status,404);
}
env.VK_CLIENT_ID='12345678';
assert.deepEqual(await providers(),['yandex','vk']);
assert.equal((await api(start)).status,405);
assert.equal((await api(start,{},'POST')).status,403);
assert.equal((await api(start,{Origin:'https://other.test'},'POST')).status,403);
const realFetch=globalThis.fetch;
let calls=0,mode='ok',expected;
globalThis.fetch=async(url,options)=>{
 calls++;
 assert.equal(url,'https://id.vk.ru/oauth2/auth');
 assert.equal(options.redirect,'manual');
 assert.equal(options.method,'POST');
 const p=new URLSearchParams(options.body);
 assert.equal(p.get('client_id'),env.VK_CLIENT_ID);
 assert.equal(p.get('grant_type'),'authorization_code');
 assert.equal(p.get('redirect_uri'),origin+callback);
 assert.equal(p.get('code'),'testcode');
 assert.equal(p.get('device_id'),'test:device+id');
 assert.equal(p.get('state'),expected.get('state'));
 assert(!p.has('client_secret'));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(p.get('code_verifier')));
 assert.equal(Buffer.from(digest).toString('base64url'),expected.get('code_challenge'));
 if(mode==='reject')return Response.json({error:'invalid_grant',error_description:'private-message'});
 if(mode==='redirect')return Response.redirect('https://other.test');
 return Response.json({state:mode==='state'?'other':p.get('state'),access_token:'private-token',refresh_token:'private-refresh',
  user_id:mode==='invalid'?0:mode==='missing'?undefined:mode==='string'?'789':789});
};
async function flow(query='code=testcode&device_id=test%3Adevice%2Bid&user_id=321'){
 const begin=await api(start,{Origin:origin},'POST');
 assert.equal(begin.status,303);
 const url=new URL(begin.headers.get('Location'));
 assert.equal(url.origin+url.pathname,'https://id.vk.ru/authorize');
 expected=url.searchParams;
 assert.equal(expected.get('client_id'),env.VK_CLIENT_ID);
 assert.equal(expected.get('redirect_uri'),origin+callback);
 assert.equal(expected.get('response_type'),'code');
 assert.equal(expected.get('code_challenge_method'),'s256');
 assert(!expected.has('scope'));
 const Cookie=begin.headers.get('Set-Cookie').split(';')[0];
 assert.match(Cookie,/^__Host-mugen_vk=/);
 return api(callback+'?state='+expected.get('state')+'&'+query,{Cookie,'Sec-Fetch-Site':'cross-site'});
}
try{
 for(const [query,error] of [['error=access_denied','cancel'],['code=testcode','device'],['code=a&device_id=x&device_id=y','device'],['code=a&state=x','state'],['code=a&device_id=%20','device']]){
  assert.equal((await flow(query)).headers.get('Location'),'/#account-'+error);
 }
 assert.equal(calls,0);
 for(const [scenario,error] of [['state','identity'],['invalid','identity'],['missing','identity'],['reject','token-grant'],['redirect','token-redirect']]){
  mode=scenario;
  const r=await flow();
  assert.equal(r.headers.get('Location'),'/#account-'+error);
  assert(!JSON.stringify([...r.headers]).includes('private-'));
  assert.equal(count(),1);
 }
 for(mode of ['ok','string']){
  const r=await flow();
  assert.equal(r.headers.get('Location'),'/#account');
  const Cookie=r.headers.getSetCookie()[1].split(';')[0];
  const info=await (await api('/api/session',{Cookie})).json();
  assert.deepEqual(info.account.providers,['vk']);
  assert.notEqual(info.account.id,prior);
  assert.equal(info.account.id,await resolveVerifiedIdentity(DB,'vk','789'));
  assert.equal(count(),2);
  assert(!/private-|testcode|test:device/.test(JSON.stringify([info,[...r.headers]])));
  await api('/api/logout',{Cookie,Origin:origin},'POST');
  assert.equal((await (await api('/api/session',{Cookie})).json()).authenticated,false);
 }
 console.log('PASS: VK ID mock, configuration, origin, PKCE, device, state, failures, account isolation, repeat login and logout.');
}finally{globalThis.fetch=realFetch;sqlite.close()}
