import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import worker from '../server/worker.mjs';
import {resolveVerifiedIdentity,createSession,lookupSession,readSessionCookie,hashSessionToken,SESSION_TTL_SECONDS,SESSION_COOKIE} from '../server/accounts.mjs';

import {DB,sqlite} from './db.mjs';
const base='https://mugen.example.test',env={DB,ASSETS:{fetch:async r=>new Response('static '+new URL(r.url).pathname)}};
const request=(path,headers={},method='GET')=>new Request(base+path,{method,headers});
const api=(path,headers={},method='GET')=>worker.fetch(request(path,headers,method),env);
const rowCount=table=>sqlite.prepare('SELECT count(*) AS n FROM '+table).get().n;
const now=Math.floor(Date.now()/1000);
const first=await resolveVerifiedIdentity(DB,'google','provider-subject',now);
assert.equal(await resolveVerifiedIdentity(DB,'google','provider-subject',now),first);
assert.equal(rowCount('accounts'),1);assert.equal(rowCount('identities'),1);
const second=await resolveVerifiedIdentity(DB,'telegram','provider-subject',now);
assert.notEqual(first,second,'different providers cannot implicitly link users');
const third=await resolveVerifiedIdentity(DB,'vk','12345',now);
const fourth=await resolveVerifiedIdentity(DB,'yandex','12345',now);
assert.notEqual(third,fourth);assert.equal(rowCount('accounts'),4);
await assert.rejects(resolveVerifiedIdentity(DB,'apple','123'),/Invalid/);
await assert.rejects(resolveVerifiedIdentity(DB,'google',''),/Invalid/);
await assert.rejects(resolveVerifiedIdentity(DB,'google','\n123'),/Invalid/);
await assert.rejects(resolveVerifiedIdentity(DB,'google','x'.repeat(256)),/Invalid/);
assert.equal(rowCount('accounts'),4);

const session=await createSession(DB,first,{now});
assert.match(session.cookie,/; Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Lax$/);
const cookie=session.cookie.split(';')[0],token=cookie.split('=')[1];
assert.equal(token.length,43);assert.equal(session.expiresAt,now+SESSION_TTL_SECONDS);
const stored=sqlite.prepare('SELECT * FROM sessions').get();
assert.equal(stored.token_hash,await hashSessionToken(token));assert.notEqual(stored.token_hash,token);
assert(!JSON.stringify(stored).includes(token));
assert.equal(readSessionCookie(request('/api/session',{Cookie:cookie})),token);
assert.equal(readSessionCookie(request('/api/session',{Cookie:cookie+'; '+cookie})),null);
assert.equal(await lookupSession(DB,request('/api/session',{Cookie:cookie}),now+SESSION_TTL_SECONDS),null);
assert.equal(await lookupSession(DB,request('/api/session',{Cookie:'other=value'})),null);
assert.equal(await lookupSession(DB,request('/api/session',{Cookie:SESSION_COOKIE+'='+('a'.repeat(43))})),null);
assert.equal((await lookupSession(DB,request('/api/session',{Cookie:cookie}))).id,first);

const health=await api('/api/health');
assert.equal(health.status,200);assert.deepEqual(await health.json(),{ok:true,stage:'16.3.1',authentication:'not_configured',syncAvailable:false});
assert.match(health.headers.get('Cache-Control'),/no-store/);
assert.equal(health.headers.get('Access-Control-Allow-Origin'),null);
const guest=await api('/api/session');
assert.deepEqual(await guest.json(),{authenticated:false,availableProviders:[],syncAvailable:false});
const authenticated=await api('/api/session',{Cookie:cookie});
const body=await authenticated.json();
assert.equal(body.authenticated,true);assert.equal(body.account.id,first);assert.deepEqual(body.account.providers,['google']);
assert(!JSON.stringify(body).includes('provider-subject'));assert(!JSON.stringify(body).includes(token));
assert.match(authenticated.headers.get('Cache-Control'),/no-store/);
assert.equal((await api('/api/session',{Cookie:cookie,Origin:'https://evil.example'})).status,403);
assert.equal((await api('/api/session',{Cookie:cookie,'Sec-Fetch-Site':'cross-site'})).status,403);
assert.equal((await api('/api/session',{},'POST')).status,405);
assert.equal((await api('/api/logout',{Cookie:cookie})).status,405);
assert.equal((await api('/api/logout',{Cookie:cookie},'POST')).status,403);
assert.equal((await api('/api/logout',{Cookie:cookie,Origin:'https://evil.example'},'POST')).status,403);
assert.equal(rowCount('sessions'),1);

const separate=await createSession(DB,second,{now});
const replaced=await createSession(DB,first,{previousToken:token,now});
assert.equal(await lookupSession(DB,request('/api/session',{Cookie:cookie})),null);
const cookie2=replaced.cookie.split(';')[0];
assert.equal((await lookupSession(DB,request('/api/session',{Cookie:cookie2}))).id,first);
const revoked=await api('/api/logout',{Cookie:cookie2,Origin:base},'POST');
assert.equal(revoked.status,200);assert.match(revoked.headers.get('Set-Cookie'),/Max-Age=0/);
assert.equal((await (await api('/api/session',{Cookie:cookie2})).json()).authenticated,false);
assert.equal((await lookupSession(DB,request('/api/session',{Cookie:separate.cookie.split(';')[0]}))).id,second);
assert.equal(rowCount('sessions'),1);
const invalid=await api('/api/session',{Cookie:cookie2});
assert.match(invalid.headers.get('Set-Cookie'),/Max-Age=0/);
await createSession(DB,first,{now:now-SESSION_TTL_SECONDS-1});
await createSession(DB,fourth,{now});
assert.equal(sqlite.prepare('SELECT count(*) AS n FROM sessions WHERE expires_at<=?').get(now).n,0);
for(const path of ['/api','/api/account','/api/register','/api/auth/google/start','/api/login']){
 const result=await api(path,{Origin:base},'POST');assert.equal(result.status,404);
}
assert.equal(rowCount('accounts'),4);
const broken=await worker.fetch(request('/api/health'),{...env,DB:{prepare(){throw new Error('private database detail')}}});
assert.equal(broken.status,503);assert(!((await broken.text()).includes('private database detail')));
assert.equal(await (await api('/index.html')).text(),'static /index.html');

const root=fileURLToPath(new URL('../',import.meta.url));
execFileSync(process.execPath,['server/build.mjs'],{cwd:root});
const names=readdirSync(new URL('../dist/',import.meta.url),{recursive:true}).map(String);
assert(!names.some(n=>/server|test|wrangler|\.env|\.git|README/.test(n)));
assert.equal(names.filter(n=>n.endsWith('.webp')).length,18);
assert(names.includes('assets/sukuna-sign.mp4'));
assert(!names.includes('assets/unlimited-void.webp'));
assert(!names.includes('assets/malevolent-shrine.webp'));
assert(!names.includes('assets/calendar/nobara.webp'));
assert(names.includes('assets/day-art/nobara.webp'));
assert(names.includes('assets/shrine.webp'));
for(const asset of ['unlimited-void.mp4','chimera-garden.mp4','yuta-rika.mp4','black-flash.mp4','dogs.webp','pool.webp','shadows.svg','roses.webp','nails.webp','resonance.svg','itadori-eyes.webp','lightning.webp','fist.webp','yuta-rika.webp','love-domain.webp','love-katana.webp'])assert(names.includes('assets/'+asset));
assert.match(readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),/data-mugen-cloud="true"/);
const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const precache=readFileSync(new URL('../dist/sw.js',import.meta.url),'utf8');
assert.match(precache,/mugen-media-[0-9a-f]{20}/);
for(const asset of ['sync.js','app.js','style.css','home.js','passkey.js','pin.js','reminders.js']){
 const ref=html.split('"').find(x=>x.startsWith(asset+'?v='));
 assert(ref && precache.includes("'./"+ref+"'"));
}
assert(!readFileSync(new URL('../index.html',import.meta.url),'utf8').includes('data-mugen-cloud'));
const buildConfig=JSON.parse(readFileSync(new URL('../wrangler.jsonc.example',import.meta.url),'utf8'));
assert.deepEqual(buildConfig.assets.run_worker_first,['/api','/api/*']);assert.equal(buildConfig.d1_databases[0].binding,'DB');
assert(!existsSync(new URL('../dist/server/',import.meta.url)));
console.log('PASS: SQLite account uniqueness, provider isolation, hashed expiring sessions, rotation, logout, origin checks, no password registration, no-store API, failure sanitization and static asset allowlist.');

const start='/api/auth/yandex/start', callback='/api/auth/yandex/callback';
assert.equal((await api(start,{Origin:base},'POST')).status,404);
Object.assign(env,{MUGEN_ORIGIN:base,YANDEX_CLIENT_ID:'testclient'});
assert.deepEqual((await (await api('/api/session')).json()).availableProviders,['yandex']);
assert.equal((await api(start)).status,405);
assert.equal((await api(start,{},'POST')).status,403);
assert.equal((await api(start,{Origin:'https://other.example'},'POST')).status,403);
assert.equal((await worker.fetch(new Request('https://preview.example/api/session'),env)).status,200);
assert.deepEqual((await (await worker.fetch(new Request('https://preview.example/api/session'),env)).json()).availableProviders,[]);
const initial=rowCount('accounts');
let calls=0, client='wrong', challenge;
const realFetch=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
 calls++;
 assert.equal(options.redirect,'manual');
 if(url==='https://oauth.yandex.ru/token'){
  assert.equal(options.method,'POST');
  assert.equal(typeof options.body,'string');
  assert.equal(options.headers['Content-Type'],'application/x-www-form-urlencoded');
  const form=new URLSearchParams(options.body);
  assert.equal(form.get('client_id'),'testclient');
  assert.equal(form.get('client_secret'),env.YANDEX_CLIENT_SECRET??null);
  assert.equal(form.get('code'),'testcode');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(form.get('code_verifier')));
  assert.equal(Buffer.from(digest).toString('base64url'),challenge);
  return Response.json({access_token:'testtoken'});
 }
 assert.equal(url,'https://login.yandex.ru/info?format=json');
 assert.equal(options.headers.Authorization,'OAuth testtoken');
 return Response.json({client_id:client,id:'1234567890',login:'private-field'});
};
async function initiate(){
 const response=await api(start,{Origin:base},'POST');
 assert.equal(response.status,303);
 const url=new URL(response.headers.get('Location'));
 assert.equal(url.origin+url.pathname,'https://oauth.yandex.ru/authorize');
 const q=url.searchParams;
 assert.equal(q.get('scope'),'login:info');
 assert.equal(q.get('redirect_uri'),base+callback);
 assert.equal(q.get('code_challenge_method'),'S256');
 challenge=q.get('code_challenge');
 const flow=response.headers.get('Set-Cookie');
 assert.match(flow,/Max-Age=600; HttpOnly; Secure; SameSite=Lax/);
 return (query,previous='')=>api(callback+'?state='+q.get('state')+'&'+query,
  {Cookie:flow.split(';')[0]+previous,'Sec-Fetch-Site':'cross-site'});
}
try{
 const query='code=testcode';
 const failure=async (response,reason)=>{
  assert.equal(response.headers.get('Location'),'/#account-'+reason);
  if(['cookie','state'].includes(reason))assert.equal(response.headers.get('Set-Cookie'),null);
  else assert.match(response.headers.get('Set-Cookie'),/Max-Age=0/);
 };
 await failure(await api(callback+'?state=fake&'+query),'cookie');
 await failure(await (await initiate())(query+'&state=bad'),'state');
 await failure(await (await initiate())(query+'&code=bad'),'code');
 assert.equal((await (await initiate())('error=access_denied')).headers.get('Location'),'/#account-cancel');
 assert.equal(calls,0);
 await failure(await (await initiate())(query),'identity');
 assert.equal(rowCount('accounts'),initial);
 client='testclient';
 async function login(previous=''){
  const res=await (await initiate())(query,previous);
  assert.equal(res.headers.get('Location'),'/#account');
  assert.match(res.headers.get('Cache-Control'),/no-store/);
  const cookies=res.headers.getSetCookie();
  assert.equal(cookies.length,2);
  assert.match(cookies[0],/Max-Age=0/);
  assert(!JSON.stringify([...res.headers]).includes('testtoken'));
  return cookies[1].split(';')[0];
 }
 const a=await login();
 env.YANDEX_CLIENT_SECRET='private&=+secret';
 const b=await login('; '+a);
 delete env.YANDEX_CLIENT_SECRET;
 const mock=globalThis.fetch;
 // Regression: a Workers runtime without fetch_redirect_error rejects 'error'
 // before dispatch. Check both endpoints and never follow a Location.
 for (const step of ['token','profile']) {
  for (const status of [301,302,303,307,308]) {
   const urls=[];
   globalThis.fetch=async(url,options)=>{
    if(options.redirect==='error')throw new TypeError('unsupported redirect mode');
    assert.equal(options.redirect,'manual');
    urls.push(url);
    if(step==='profile' && urls.length===1)return Response.json({access_token:'testtoken'});
    return new Response(null,{status,headers:{Location:'https://other.example/private'}});
   };
   const res=await (await initiate())(query);
   await failure(res,step==='token'?'token-redirect':'profile');
   assert.deepEqual(urls,step==='token'?['https://oauth.yandex.ru/token']:
    ['https://oauth.yandex.ru/token','https://login.yandex.ru/info?format=json']);
   assert.equal(res.headers.getSetCookie().length,1);
   assert(!JSON.stringify([...res.headers]).includes('other.example'));
  }
 }
 for(const [reason,response] of [
  ['client',()=>Response.json({error:'invalid_client',error_description:'sensitive-payload'},{status:401})],
  ['grant',()=>Response.json({error:'invalid_grant'},{status:400})],
  ['request',()=>Response.json({error:'invalid_request'},{status:400})],
  ['busy',()=>new Response('sensitive-payload',{status:429})],
  ['busy',()=>new Response('sensitive-payload',{status:503})],
  ['rejected',()=>Response.json({error:'sensitive-payload'},{status:403})],
  ['format',()=>new Response('sensitive-payload')],
  ['format',()=>Response.json({access_token:''})],
  ['network',()=>{throw Error('sensitive-payload')}]
 ]){
  globalThis.fetch=async()=>response();
  const res=await (await initiate())(query);
  await failure(res,'token-'+reason);
  assert(!JSON.stringify([...res.headers]).includes('sensitive-payload'));
  assert.equal(res.headers.getSetCookie().length,1);
 }
 globalThis.fetch=mock;
 assert.notEqual(a,b);
 assert.equal(rowCount('accounts'),initial+1);
 assert.equal(await lookupSession(DB,request('/',{Cookie:a})),null);
 const info=await (await api('/api/session',{Cookie:b})).json();
 assert.deepEqual(info.account.providers,['yandex']);
 assert(!/private-field|1234567890|testtoken/.test(JSON.stringify(info)));
 await api('/api/logout',{Cookie:b,Origin:base},'POST');
 assert.equal(await lookupSession(DB,request('/',{Cookie:b})),null);
 console.log('PASS: Yandex OAuth mock, PKCE, origin, state, cancellation, client mismatch, session rotation and logout.');
}finally{globalThis.fetch=realFetch}

const googleStart='/api/auth/google/start', googleCallback='/api/auth/google/callback';
const googleClient='123-test.apps.googleusercontent.com', secret='test-only-secret';
env.GOOGLE_CLIENT_ID=googleClient;
const available=async()=> (await (await api('/api/session')).json()).availableProviders;
assert.deepEqual(await available(),['yandex']);
assert.equal((await api(googleStart,{Origin:base},'POST')).status,404);
env.GOOGLE_CLIENT_SECRET=secret;
assert.deepEqual(await available(),['yandex','google']);
delete env.YANDEX_CLIENT_ID;
assert.deepEqual(await available(),['google']);
env.YANDEX_CLIENT_ID='testclient';
assert.equal((await api(googleStart)).status,405);
assert.equal((await api(googleStart,{Origin:'https://other.example'},'POST')).status,403);
assert.equal((await api(googleCallback,{},'POST')).status,405);
const beforeGoogle=rowCount('accounts');
let requests=0,mode='ok',expectedChallenge;
globalThis.fetch=async (url,options)=>{
 requests++;
 assert.equal(options.redirect,'manual');
 if(url==='https://oauth2.googleapis.com/token'){
  assert.equal(options.method,'POST');
  const body=new URLSearchParams(options.body);
  assert.equal(body.get('code'),'googlecode');
  assert.equal(body.get('client_id'),googleClient);
  assert.equal(body.get('client_secret'),secret);
  assert.equal(body.get('redirect_uri'),base+googleCallback);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.get('code_verifier')));
  assert.equal(Buffer.from(digest).toString('base64url'),expectedChallenge);
  if(mode==='reject')return new Response('private-error',{status:400});
  return Response.json({access_token:'private-token',id_token:'unused'});
 }
 assert.equal(url,'https://openidconnect.googleapis.com/v1/userinfo');
 assert.equal(options.headers.Authorization,'Bearer private-token');
 return Response.json({sub:mode==='missing'?undefined:'1234567890',email:'private@example.test'});
};
async function googleFlow(){
 const response=await api(googleStart,{Origin:base},'POST');
 assert.equal(response.status,303);
 const url=new URL(response.headers.get('Location'));
 assert.equal(url.origin+url.pathname,'https://accounts.google.com/o/oauth2/v2/auth');
 assert(!url.href.includes(secret));
 const q=url.searchParams;
 assert.equal(q.get('client_id'),googleClient);
 assert.equal(q.get('redirect_uri'),base+googleCallback);
 assert.equal(q.get('scope'),'openid email');
 assert.equal(q.get('code_challenge_method'),'S256');
 expectedChallenge=q.get('code_challenge');
 const Cookie=response.headers.get('Set-Cookie').split(';')[0];
 assert.match(Cookie,/^__Host-mugen_google=/);
 return (query='code=googlecode',route=googleCallback)=>api(route+'?state='+q.get('state')+'&'+query,
  {Cookie,'Sec-Fetch-Site':'cross-site'});
}
try{
 const location=res=>res.headers.get('Location');
 assert.equal(location(await (await googleFlow())('error=access_denied')),'/#account-cancel');
 assert.equal(location(await (await googleFlow())('code=googlecode&state=fake')),'/#account-state');
 assert.equal(location(await (await googleFlow())('code=googlecode',callback)),'/#account-cookie');
 assert.equal(requests,0);
 for(mode of ['reject','missing']){
  const res=await (await googleFlow())();
  assert.equal(location(res),mode==='reject'?'/#account-token-rejected':'/#account-identity');
  assert.match(res.headers.get('Set-Cookie'),/Max-Age=0/);
  assert.equal(rowCount('accounts'),beforeGoogle);
 }
 mode='ok';
 for(let i=0;i<2;i++){
  const res=await (await googleFlow())();
  assert.equal(location(res),'/#account');
  const Cookie=res.headers.getSetCookie()[1].split(';')[0];
  const info=await (await api('/api/session',{Cookie})).json();
  assert.deepEqual(info.account.providers,['google']);
  assert(!/private-token|private[@]example.test|1234567890|test-only-secret/.test(JSON.stringify([info,[...res.headers]])));
  assert.equal(rowCount('accounts'),beforeGoogle+1);
  assert.equal(info.account.id,await resolveVerifiedIdentity(DB,'google','1234567890'));
  assert.notEqual(info.account.id,await resolveVerifiedIdentity(DB,'yandex','1234567890'));
  await api('/api/logout',{Cookie,Origin:base},'POST');
  assert.equal(await lookupSession(DB,request('/',{Cookie})),null);
 }
 console.log('PASS: Google mock, provider isolation, missing configuration, state, PKCE, cancellation, failures, repeat login and logout.');
}finally{globalThis.fetch=realFetch;sqlite.close()}
