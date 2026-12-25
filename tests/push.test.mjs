import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DB,sqlite} from './db.mjs';
import {createSession,resolveVerifiedIdentity,randomToken} from '../server/accounts.mjs';
import worker from '../server/worker.mjs';
import {dispatch} from '../server/push.mjs';
const origin='https://mugen.test',env={DB,MUGEN_ORIGIN:origin};
const id=await resolveVerifiedIdentity(DB,'vk','1');
const cookie=(await createSession(DB,id)).cookie.split(';')[0];
const device=randomToken(),endpoint='https://web.push.apple.com/QtestDevice_012345';
const api=(method,body,headers={})=>worker.fetch(new Request(origin+'/api/push',{method,
 headers:{Cookie:cookie,Origin:origin,'X-Mugen-Device':device,...headers},body:body?JSON.stringify(body):undefined}),env);
assert.deepEqual(JSON.parse(readFileSync(new URL('../wrangler.jsonc.example',import.meta.url))).triggers.crons,['* * * * *']);
assert.equal((await api('GET',null,{Cookie:''})).status,401);
const key=await (await api('GET')).json();
assert.deepEqual(Object.keys(key),['key']);
assert.equal((await (await api('GET')).json()).key,key.key);
const time=Math.floor(Date.now()/60000)+5;
const input={endpoint,daily:false,times:[time,time+1440]};
for(const url of ['https://push.apple.com.evil.test/longpath','http://web.push.apple.com/longpath','https://foo.test@web.push.apple.com/longpath','https://localhost/longpath']){
 assert.equal((await api('PUT',{...input,endpoint:url})).status,400);
}
assert.equal((await api('PUT',input,{Cookie:''})).status,401);
assert.equal((await api('PUT',input,{Origin:'https://other.test'})).status,403);
assert.equal((await api('PUT',{...input,times:[time,time]})).status,400);
assert.equal((await api('PUT',input)).status,200);
const row=()=>sqlite.prepare('SELECT * FROM push_devices').get();
assert(!JSON.stringify(row()).includes(device));
assert.equal(row().due,time);
const real=globalThis.fetch;
let sent=0,code=201,auth;
globalThis.fetch=async(url,options)=>{
 assert.equal(url,endpoint);assert.equal(options.body.length,0);
 assert.equal(options.redirect,'manual');
 const header=options.headers.Authorization;
 if(auth)assert.equal(header,auth);
 auth=header;
 const [,token,pub]=header.match(/^vapid t=(.*), k=(.*)$/);
 assert.equal(pub,key.key);
 const [h,b,s]=token.split('.');
 const claims=JSON.parse(Buffer.from(b,'base64url'));
 assert.equal(claims.aud,new URL(endpoint).origin);
 assert.equal(claims.sub,origin);
 const publicKey=await crypto.subtle.importKey('raw',Buffer.from(pub,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,Buffer.from(s,'base64url'),new TextEncoder().encode(h+'.'+b)));
 sent++;
 return new Response(null,{status:code});
};
const tick=t=>worker.scheduled({scheduledTime:t*60000},env);
await tick(time-1);assert.equal(sent,0);
await Promise.all([tick(time),tick(time)]);assert.equal(sent,1);
assert.equal(row().due,time+1440);
await tick(time+1440);assert.equal(sent,2);assert.equal(row().due,null);
assert.equal((await api('PUT',{endpoint,daily:true,times:[time]},{Cookie:''})).status,200);
code=503;
await tick(time);assert.equal(row().retry_at,time+2);assert.equal(sent,3);
await tick(time+1);assert.equal(sent,3);
code=201;
await tick(time+2);assert.equal(row().due,time+1440);
await tick(time+1440+50);assert.equal(row().due,time+2880);assert.equal(sent,4);
assert.equal((await api('POST')).status,200);
assert.equal((await api('POST')).status,429);
await api('DELETE',null,{'X-Mugen-Device':randomToken()});assert(row());
code=410;
await tick(time+2880);assert(!row());
await api('PUT',input);assert(row());
await api('DELETE',null,{Cookie:''});assert(!row());
// Reject stale endpoints before sending anything. Keep vendor diagnostics bounded.
assert.equal((await api('POST',{endpoint})).status,404);
await api('PUT',input);
const otherEndpoint=endpoint+'old';
assert.equal((await api('POST',{endpoint:otherEndpoint})).status,409);
assert.equal(row().test_after,0);
const resetLimit=()=>sqlite.prepare('UPDATE push_devices SET test_after=0').run();
// Workers must never follow a redirect with the VAPID header or drop the subscription.
const attempts=[];
globalThis.fetch=async(url,options)=>{
 attempts.push([url,options.redirect]);
 return new Response(null,{status:307,headers:{Location:'https://example.org/other'}});
};
const redirected=await api('POST',{endpoint});
assert.equal(redirected.status,502);
assert.deepEqual(await redirected.json(),{error:'delivery',appleStatus:307});
assert.deepEqual(attempts,[[endpoint,'manual']]);
assert.equal(row().endpoint,endpoint);
resetLimit();
globalThis.fetch=async()=>Response.json({reason:'BadJwtToken',extra:endpoint},{status:403});
const denied=await api('POST',{endpoint});
assert.equal(denied.status,502);
assert.deepEqual(await denied.json(),{error:'delivery',appleStatus:403,reason:'BadJwtToken'});
resetLimit();
globalThis.fetch=async()=>Response.json({reason:endpoint},{status:400});
assert.deepEqual(await (await api('POST',{endpoint})).json(),{error:'delivery',appleStatus:400});
resetLimit();
globalThis.fetch=async()=>{throw new TypeError('network '+endpoint)};
assert.deepEqual(await (await api('POST',{endpoint})).json(),{error:'unreachable'});
assert(row());
resetLimit();
globalThis.fetch=async()=>new Response(null,{status:410});
assert.equal((await api('POST',{endpoint})).status,410);
assert(!row());
// Inject faults only in the in-memory fixture, with no real push endpoints.
await api('PUT',input);
const prepare=DB.prepare;
let delivered=0;
globalThis.fetch=async(url,options)=>{
 assert.equal(url,endpoint);
 assert.match(options.headers.Authorization,/^vapid t=.+, k=.+$/);
 delivered++;
 return new Response(null,{status:201});
};
for(const [sql,stage] of [['SELECT endpoint,version','READ'],['UPDATE push_devices SET test_after','LIMIT'],['SELECT signing,public','KEYS'],['SELECT jwt','AUTH']]){
 resetLimit();
 DB.prepare=query=>{
  if(query.startsWith(sql))throw Error('private '+endpoint);
  return prepare.call(DB,query);
 };
 const failure=await api('POST',{endpoint});
 assert.equal(failure.status,503);
 assert.deepEqual(await failure.json(),{error:'push_unavailable',stage});
 assert.equal(delivered,0);
 DB.prepare=prepare;
}
sqlite.exec('DELETE FROM push_auth');
const saved=sqlite.prepare('SELECT signing FROM push_keys').get().signing;
sqlite.prepare('UPDATE push_keys SET signing=?').run('bad-key');
resetLimit();
assert.deepEqual(await (await api('POST',{endpoint})).json(),{error:'push_unavailable',stage:'IMPORT'});
assert.equal(delivered,0);
sqlite.prepare('UPDATE push_keys SET signing=?').run(saved);
let writes=0;
DB.prepare=query=>{
 if(query.startsWith('INSERT INTO push_auth')){writes++;throw Error('cache write failed')}
 return prepare.call(DB,query);
};
for(let i=0;i<2;i++){
 resetLimit();
 assert.equal((await api('POST',{endpoint})).status,200);
}
assert.equal(writes,1);
assert.equal(delivered,2);
assert.equal(row().endpoint,endpoint);
assert.equal(sqlite.prepare('SELECT signing FROM push_keys').get().signing,saved);
DB.prepare=prepare;
globalThis.fetch=real;
console.log('PASS: Web Push opt-in, Apple endpoint validation, VAPID, retries, expiry, scheduling and disable');
