const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,createHash,randomBytes}=require('node:crypto');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const id=randomBytes(32),location={hostname:'mugen.test',origin:'https://mugen.test'};
const sha=value=>createHash('sha256').update(value).digest();
let handle,mode='',prior;
function client(type,challenge){
 return Buffer.from(JSON.stringify({type,origin:mode==='origin'?'https://other.test':location.origin,
  challenge:Buffer.from(challenge).toString('base64url'),crossOrigin:false}));
}
function auth(flags){
 return Buffer.concat([sha(mode==='rp'?'else.test':location.hostname),Buffer.from([flags,0,0,0,0])]);
}
const credentials={
 async create({publicKey:p}){
  assert.equal(p.authenticatorSelection.userVerification,'required');
  assert.equal(p.rp.id,location.hostname);
  handle=p.user.id;
  const data=Buffer.concat([auth(69),Buffer.alloc(16),Buffer.from([0,32]),id,Buffer.from([1])]);
  return {type:'public-key',rawId:id,response:{
   getAuthenticatorData:()=>data,getPublicKeyAlgorithm:()=>-7,
   getPublicKey:()=>publicKey.export({format:'der',type:'spki'}),
   clientDataJSON:client('webauthn.create',p.challenge)
  }};
 },
 async get({publicKey:p}){
  assert.equal(p.userVerification,'required');
  assert.equal(p.rpId,location.hostname);
  assert.deepEqual(Buffer.from(p.allowCredentials[0].id),id);
  if(mode==='cancel')throw Error('Cancelled');
  if(mode==='replay')return prior;
  const clientDataJSON=client('webauthn.get',p.challenge);
  const authenticatorData=auth(mode==='unverified'?1:5);
  const signature=sign('sha256',Buffer.concat([authenticatorData,sha(clientDataJSON)]),privateKey);
  if(mode==='signature')signature[signature.length-1]^=1;
  prior={type:'public-key',rawId:mode==='id'?randomBytes(32):id,
   response:{userHandle:mode==='handle'?randomBytes(32):handle,clientDataJSON,authenticatorData,signature}};
  return prior;
 }
};
const window={isSecureContext:true,PublicKeyCredential:{isUserVerifyingPlatformAuthenticatorAvailable:async()=>true},
 AuthenticatorAttestationResponse:{prototype:{getPublicKey(){},getPublicKeyAlgorithm(){},getAuthenticatorData(){}}}};
window.top=window;
const ctx=vm.createContext({window,location,navigator:{credentials},crypto,TextEncoder,TextDecoder,atob,btoa});
const api=vm.runInContext(src('passkey.js')+'\nmugenPasskey',ctx);
(async()=>{
 assert(await api.available());
 window.isSecureContext=false;assert(!await api.available());window.isSecureContext=true;
 const saved=await api.create();
 assert.equal(await api.verify(saved),true);
 for(mode of ['replay','rp','origin','unverified','id','handle','signature','cancel'])await assert.rejects(api.verify(saved));
 mode='';
 assert.equal(await api.verify(saved),true);
 console.log('PASS: local WebAuthn registration and signed ES256 responses with no network');
})().catch(err=>{console.error(err);process.exit(1)});
