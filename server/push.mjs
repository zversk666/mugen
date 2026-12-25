import {lookupSession,hashSessionToken} from './accounts.mjs';

// iPhone Web Push. Only scheduling metadata leaves the device, never message text.
const minute=60000;
const b64=data=>btoa(String.fromCharCode(...new Uint8Array(data))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const encode=value=>new TextEncoder().encode(value);
const part=obj=>b64(encode(JSON.stringify(obj)));
const algorithm={name:'ECDSA',namedCurve:'P-256'};
let ready;
async function setup(db){
 if(ready===db)return;
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS push_keys (id INTEGER PRIMARY KEY, signing TEXT NOT NULL, public TEXT NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS push_auth (aud TEXT PRIMARY KEY, jwt TEXT NOT NULL, expires INTEGER NOT NULL)'),
  db.prepare(`CREATE TABLE IF NOT EXISTS push_devices (
    owner TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, due INTEGER, second INTEGER,
    daily INTEGER NOT NULL, version TEXT NOT NULL, retries INTEGER DEFAULT 0, retry_at INTEGER DEFAULT 0,
    test_after INTEGER DEFAULT 0, touched INTEGER NOT NULL)`),
  db.prepare('CREATE INDEX IF NOT EXISTS push_due ON push_devices(due)'),
  db.prepare('CREATE INDEX IF NOT EXISTS push_touched ON push_devices(touched)')
 ]);
 ready=db;
}
async function keys(db){
 const get=()=>db.prepare('SELECT signing,public FROM push_keys WHERE id=1').first();
 const existing=await get();
 if(existing)return existing;
 const pair=await crypto.subtle.generateKey(algorithm,true,['sign','verify']);
 const signing=await crypto.subtle.exportKey('jwk',pair.privateKey);
 const raw=await crypto.subtle.exportKey('raw',pair.publicKey);
 await db.prepare('INSERT OR IGNORE INTO push_keys VALUES(1,?,?)').bind(JSON.stringify(signing),b64(raw)).run();
 return get();
}
function apple(value){
 if(typeof value!=='string'||value.length>2048)return false;
 return /^https:\/\/(?:[a-z0-9-]+\.)+push\.apple\.com\/[A-Za-z0-9_~%=+/-]{8,}$/.test(value);
}
const appleReasons=new Set(['BadJwtToken','BadVapidPublicKey','BadAuthorizationHeader','BadTtl',
 'BadPath','BadWebPushRequest','BadWebPushTopic','BadDeviceToken','Unregistered',
 'TooManyRequests','PayloadTooLarge','ServiceUnavailable','InternalServerError','IdleTimeout','Shutdown']);
// Only fixed stage names cross the API boundary. D1 and Web Crypto exceptions
// can contain sensitive data and must not be sent to a client.
class PushFailure extends Error {}
async function stage(code,action){
 try{return await action()}catch{throw new PushFailure(code)}
}
let fallbackAuth;
async function authorization(env,aud){
 const db=env.DB,now=Math.floor(Date.now()/1000);
 // A subscription is tied to the existing public key. Never generate a
 // replacement pair on the send path if the original is unavailable.
 const pair=await stage('KEYS',async()=>{
  const row=await db.prepare('SELECT signing,public FROM push_keys WHERE id=1').first();
  if(!row?.public||!row.signing)throw Error();
  return row;
 });
 const cacheId=JSON.stringify([aud,env.MUGEN_ORIGIN,pair.public]);
 if(fallbackAuth?.id===cacheId&&fallbackAuth.expires>now+300)return fallbackAuth.header;
 const cached=await stage('AUTH',()=>db.prepare('SELECT jwt FROM push_auth WHERE aud=? AND expires>?').bind(aud,now+300).first());
 const header=jwt=>'vapid t='+jwt+', k='+pair.public;
 if(cached?.jwt)return header(cached.jwt);
 const exp=now+43200;
 const key=await stage('IMPORT',()=>crypto.subtle.importKey('jwk',JSON.parse(pair.signing),algorithm,false,['sign']));
 const jwt=await stage('SIGN',async()=>{
  const data=part({typ:'JWT',alg:'ES256'})+'.'+part({aud,exp,sub:env.MUGEN_ORIGIN});
  const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,encode(data));
  return data+'.'+b64(signature);
 });
 try{
  await db.prepare('INSERT INTO push_auth (aud,jwt,expires) VALUES(?,?,?) ON CONFLICT(aud) DO UPDATE SET jwt=excluded.jwt,expires=excluded.expires').bind(aud,jwt,exp).run();
 }catch{
  // Signing succeeded. A failed cache write need not cancel this push.
  fallbackAuth={id:cacheId,expires:exp,header:header(jwt)};
 }
 return header(jwt);
}
async function deliver(env,endpoint){
 if(!apple(endpoint))return {status:410};
 const authorizationHeader=await authorization(env,new URL(endpoint).origin);
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),10000);
 try{
  // Match OAuth on Workers. Inspect redirects without forwarding the VAPID header.
  const res=await fetch(endpoint,{method:'POST',redirect:'manual',signal:controller.signal,
   headers:{Authorization:authorizationHeader,TTL:'1800',Urgency:'normal'},body:new Uint8Array(0)});
  if(res.ok)return {status:res.status};
  if(res.status>=300&&res.status<400)return {status:res.status};
  // Only return documented reason codes, never vendor response text or device identifiers.
  const reason=await res.json().then(data=>data?.reason).catch(()=>null);
  return {status:res.status,reason:appleReasons.has(reason)?reason:undefined};
 }catch{
  return {status:503,transport:controller.signal.aborted?'timeout':'unreachable'};
 }finally{clearTimeout(timeout)}
}
const gone=status=>status===404||status===410;
export async function pushApi(request,env,url,json){
 try{return await handlePush(request,env,url,json)}
 catch(error){
  return json({error:'push_unavailable',stage:error instanceof PushFailure?error.message:'WORKER'},503);
 }
}
async function handlePush(request,env,url,json){
 const db=env.DB,origin=request.headers.get('Origin');
 if(url.origin!==env.MUGEN_ORIGIN||url.protocol!=='https:')return json({error:'origin'},403);
 if(request.method==='GET'){
  if(!await lookupSession(db,request))return json({error:'login'},401);
  await setup(db);
  return json({key:(await keys(db)).public});
 }
 if(!['PUT','POST','DELETE'].includes(request.method))return json({error:'method'},405);
 if(origin!==url.origin)return json({error:'origin'},403);
 const secret=request.headers.get('X-Mugen-Device');
 if(!/^[a-zA-Z0-9_-]{43}$/.test(secret||''))return json({error:'device'},400);
 const owner=await stage('DEVICE',()=>hashSessionToken(secret));
 await stage('DB',()=>setup(db));
 if(request.method==='DELETE'){
  await db.prepare('DELETE FROM push_devices WHERE owner=?').bind(owner).run();
  return json({ok:true});
 }
 const old=await stage('READ',()=>db.prepare('SELECT endpoint,version FROM push_devices WHERE owner=?').bind(owner).first());
 const now=Math.floor(Date.now()/minute);
 if(request.method==='POST'){
  if(!old)return json({error:'missing'},404);
  if(request.body){
   if(Number(request.headers.get('Content-Length')||0)>4096)return json({error:'length'},413);
   let check;
   try{check=await request.json()}catch{return json({error:'invalid'},400)}
   if(check?.endpoint!==old.endpoint)return json({error:'changed'},409);
  }
  const claim=await stage('LIMIT',()=>db.prepare('UPDATE push_devices SET test_after=? WHERE owner=? AND version=? AND test_after<=?')
   .bind(now+1,owner,old.version,now).run());
  if(!claim.meta.changes)return json({error:'wait'},429);
  const {status,reason,transport}=await deliver(env,old.endpoint);
  if(transport)return json({error:transport},transport==='timeout'?504:502);
  if(gone(status))await stage('CLEANUP',()=>db.prepare('DELETE FROM push_devices WHERE owner=? AND version=?').bind(owner,old.version).run());
  return status>=200&&status<300?json({ok:true}):json({error:'delivery',appleStatus:status,reason},gone(status)?410:502);
 }
 if(Number(request.headers.get('Content-Length')||0)>4096)return json({error:'length'},413);
 let body;
 try{body=await request.json()}catch{return json({error:'invalid'},400)}
 const {endpoint,times,daily}=body||{};
 if(!apple(endpoint)||!Array.isArray(times)||typeof daily!=='boolean'||(daily?times.length!==1:times.length>2)||
   times.some((t,i)=>!Number.isSafeInteger(t)||t<now-1||t>now+(daily?2:366)*1440||(i&&t<=times[i-1])))
  return json({error:'schedule'},400);
 // Initial registration and replacement require login. Renewal uses the device capability.
 if(old?.endpoint!==endpoint&&!await lookupSession(db,request))return json({error:'login'},401);
 await stage('SAVE',()=>db.prepare(`INSERT INTO push_devices(owner,endpoint,due,second,daily,version,touched) VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(owner) DO UPDATE SET endpoint=excluded.endpoint,due=excluded.due,second=excluded.second,
   daily=excluded.daily,version=excluded.version,retries=0,retry_at=0,touched=excluded.touched`)
   .bind(owner,endpoint,times[0]??null,times[1]??null,Number(daily),crypto.randomUUID(),now).run());
 return json({ok:true});
}

export async function dispatch(env,ms=Date.now()){
 const db=env.DB,now=Math.floor(ms/minute);
 await setup(db);
 if(now%1440===0)await db.prepare('DELETE FROM push_devices WHERE touched<?').bind(now-400*1440).run();
 const rows=await db.prepare(`SELECT * FROM push_devices WHERE due<=? AND retry_at<=? ORDER BY due LIMIT 8`).bind(now,now).all();
 for(const row of rows.results){
  const version=crypto.randomUUID();
  const claim=await db.prepare('UPDATE push_devices SET version=?,retry_at=? WHERE owner=? AND version=?')
   .bind(version,now+3,row.owner,row.version).run();
  if(!claim.meta.changes)continue;
  if(now-row.due<=30){
   let status;
   try{status=(await deliver(env,row.endpoint)).status}catch{status=503}
   if(gone(status)){
    await db.prepare('DELETE FROM push_devices WHERE owner=? AND version=?').bind(row.owner,version).run();
    continue;
   }
   if((status<200||status>=300)&&row.retries<3){
    await db.prepare('UPDATE push_devices SET retries=retries+1,retry_at=? WHERE owner=? AND version=?')
     .bind(now+2**(row.retries+1),row.owner,version).run();
    continue;
   }
  }
  const next=row.daily?row.due+(1+Math.floor((now-row.due)/1440))*1440:row.second;
  await db.prepare('UPDATE push_devices SET due=?,second=NULL,retries=0,retry_at=0 WHERE owner=? AND version=?')
   .bind(next,row.owner,version).run();
 }
}
