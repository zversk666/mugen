import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DB,sqlite} from './db.mjs';
import {createSession,resolveVerifiedIdentity} from '../server/accounts.mjs';
import worker from '../server/worker.mjs';

sqlite.exec(readFileSync(new URL('../server/migrations/0002_sync.sql',import.meta.url),'utf8'));
const origin='https://mugen.test', env={DB,MUGEN_ORIGIN:origin,VK_CLIENT_ID:'123',YANDEX_CLIENT_ID:'test'};
const id=await resolveVerifiedIdentity(DB,'yandex','1');
const login=async who=>(await createSession(DB,who)).cookie.split(';')[0];
const current=await login(id),second=await login(id);
const api=(path,cookie=current,method='GET',body,headers={})=>worker.fetch(new Request(origin+path,{
 method,body,headers:{Cookie:cookie,Origin:origin,'X-Mugen-Account':id,...headers}
}),env);
const session=async cookie=>(await api('/api/session',cookie)).json();
const link='/api/auth/vk/link', unlink='/api/auth/vk/unlink';
const post=(path,headers={},account=id)=>api(path,current,'POST','account='+account,headers);
const location=r=>r.headers.get('Location');
const snapshot=who=>sqlite.prepare('INSERT INTO sync_snapshots VALUES(?,?,?,?,?)')
 .run(who,crypto.randomUUID(),'x'.repeat(16),'y'.repeat(24),1);
snapshot(id);
const copy=async cookie=>(await (await api('/api/sync',cookie)).json()).snapshot;
const original=await copy(current);
assert(original.revision);
for(const path of [link,unlink]){
 assert.equal((await api(path)).status,405);
 assert.equal((await post(path,{Origin:'https://else.test'})).status,403);
}
assert.equal(location(await post(link,{},'foreign')),'/#account-link-session');
assert.equal((await post(unlink,{'X-Mugen-Account':'foreign'})).status,403);
const realFetch=globalThis.fetch;
let subject=42;
globalThis.fetch=async(url,options)=>{
 assert.equal(url,'https://id.vk.ru/oauth2/auth');
 return Response.json({state:new URLSearchParams(options.body).get('state'),access_token:'test',user_id:subject});
};
async function flow(cookie=current,normal=false,query='code=test&device_id=device'){
 const start=await post(normal?'/api/auth/vk/start':link);
 const state=new URL(location(start)).searchParams.get('state');
 const flowCookie=start.headers.get('set-cookie').split(';')[0];
 return api('/api/auth/vk/callback?state='+state+'&'+query,flowCookie+'; '+cookie);
}
assert.equal(location(await flow(second)),'/#account-link-session');
assert.equal(location(await flow(current,false,'error=access_denied')),'/#account-cancel');
assert.deepEqual((await session(current)).account.providers,['yandex']);
const occupied=await resolveVerifiedIdentity(DB,'vk','42');
snapshot(occupied);
assert.equal(location(await flow()),'/#account-link-conflict');
assert.equal(await resolveVerifiedIdentity(DB,'vk','42'),occupied);
assert(sqlite.prepare('SELECT revision FROM sync_snapshots WHERE account_id=?').get(occupied));
subject=43;
const multiple=await resolveVerifiedIdentity(DB,'vk','43');
sqlite.prepare('INSERT INTO identities VALUES(?,?,?,?)').run('telegram','31',multiple,1);
assert.equal(location(await flow()),'/#account-link-conflict');
assert.equal(await resolveVerifiedIdentity(DB,'vk','43'),multiple);
subject=44;
const empty=await resolveVerifiedIdentity(DB,'vk','44'),old=await login(empty);
assert.equal(location(await flow()),'/#account-linked');
assert.equal((await session(old)).authenticated,false);
assert.deepEqual((await session(current)).account.providers,['vk','yandex']);
const back=await flow('',true);
assert.equal(location(back),'/#account');
const token=back.headers.getSetCookie().find(s=>s.startsWith('__Host-mugen_session=')).split(';')[0];
assert.equal((await session(token)).account.id,id);
assert.deepEqual(await copy(token),original);
delete env.YANDEX_CLIENT_ID;
assert.equal((await post(unlink)).status,409);
assert((await session(second)).authenticated);
env.YANDEX_CLIENT_ID='test';
assert.equal((await post(unlink)).status,200);
assert.equal((await session(token)).authenticated,false);
assert.equal((await session(second)).authenticated,false);
assert.equal((await post('/api/auth/yandex/unlink')).status,409);
await assert.rejects(createSession(DB,id,{identity:{provider:'vk',subject:'44'}}));
subject=45;
assert.equal(location(await flow()),'/#account-linked');
assert.equal(await resolveVerifiedIdentity(DB,'vk','45'),id);
assert.deepEqual(await copy(current),original);
globalThis.fetch=realFetch;
console.log('PASS: verified linking, session continuity, snapshot isolation, transfer, unlink and revocation');
