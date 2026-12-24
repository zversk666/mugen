import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import worker from '../server/worker.mjs';
import {resolveVerifiedIdentity,createSession,lookupSession,readSessionCookie,hashSessionToken,SESSION_TTL_SECONDS,SESSION_COOKIE} from '../server/accounts.mjs';

// Real SQLite schema and transaction semantics, with a minimal D1-shaped adapter.
// This is not a live Cloudflare integration test.
const sqlite=new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=ON;');
sqlite.exec(readFileSync(new URL('../server/migrations/0001_accounts.sql',import.meta.url),'utf8'));
class Statement {
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Statement(this.sql,args)}
 run(){return {success:true,meta:sqlite.prepare(this.sql).run(...this.args)}}
 first(){return sqlite.prepare(this.sql).get(...this.args)??null}
 all(){return {success:true,results:sqlite.prepare(this.sql).all(...this.args)}}
}
const DB={
 prepare(sql){return new Statement(sql)},
 async batch(statements){
  sqlite.exec('BEGIN');try{
   const result=statements.map(s=>/^\s*SELECT/i.test(s.sql)?s.all():s.run());
   sqlite.exec('COMMIT');return result
  }catch(err){sqlite.exec('ROLLBACK');throw err}
 }
};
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
assert.equal(health.status,200);assert.deepEqual(await health.json(),{ok:true,stage:'14.1',authentication:'not_configured',syncAvailable:false});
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
for(const path of ['/api','/api/account','/api/register','/api/auth/google/start','/api/sync','/api/login']){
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
assert.equal(names.filter(n=>n.endsWith('.webp')).length,8);
assert.match(readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),/data-mugen-cloud="true"/);
assert(!readFileSync(new URL('../index.html',import.meta.url),'utf8').includes('data-mugen-cloud'));
const buildConfig=JSON.parse(readFileSync(new URL('../wrangler.jsonc.example',import.meta.url),'utf8'));
assert.deepEqual(buildConfig.assets.run_worker_first,['/api','/api/*']);assert.equal(buildConfig.d1_databases[0].binding,'DB');
assert(!existsSync(new URL('../dist/server/',import.meta.url)));
console.log('PASS: SQLite account uniqueness, provider isolation, hashed expiring sessions, rotation, logout, origin checks, no public registration or sync, no-store API, failure sanitization and static asset allowlist.');
sqlite.close();
