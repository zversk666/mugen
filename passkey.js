// Local WebAuthn screen unlock only. Never an account/session credential.
const mugenPasskey=(()=>{
 const bytes=value=>new Uint8Array(value);
 const encode=value=>btoa(String.fromCharCode(...bytes(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const decode=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const random=()=>crypto.getRandomValues(new Uint8Array(32));
 const digest=value=>crypto.subtle.digest('SHA-256',value);
 const requireValid=ok=>{if(!ok)throw Error('Invalid WebAuthn response')};
 const rp=location.hostname;
 const options={name:'ECDSA',namedCurve:'P-256'};
 const importKey=spki=>crypto.subtle.importKey('spki',spki,options,false,['verify']);
 function supported(){
  return !!(window.isSecureContext && window.top===window && window.PublicKeyCredential &&
   navigator.credentials?.create && navigator.credentials?.get && crypto.subtle);
 }
 async function available(){
  try{
   const api=window.PublicKeyCredential;
   const proto=window.AuthenticatorAttestationResponse?.prototype;
   return !!(supported() && proto?.getPublicKey && proto.getAuthenticatorData && proto.getPublicKeyAlgorithm &&
    await api.isUserVerifyingPlatformAuthenticatorAvailable());
  }catch{return false}
 }
 async function validate(credential,challenge,type,auth){
  requireValid(credential.type==='public-key' && credential.rawId.byteLength>0 && credential.rawId.byteLength<=1023);
  const client=JSON.parse(new TextDecoder().decode(credential.response.clientDataJSON));
  requireValid(client.type===type && client.challenge===encode(challenge) && client.origin===location.origin && !client.crossOrigin);
  const hash=bytes(await digest(new TextEncoder().encode(rp)));
  requireValid(auth.length>=37 && hash.every((x,i)=>x===auth[i]));
  const flags=auth[32];
  requireValid((flags&5)===5 && (!(flags&16)||(flags&8))); // user present and verified, consistent backup flags
 }
 async function create(signal){
  requireValid(supported());
  const challenge=random(),handle=random();
  const credential=await navigator.credentials.create({signal,publicKey:{
   rp:{id:rp,name:'MUGEN'},challenge,timeout:60000,attestation:'none',
   user:{id:handle,name:'MUGEN '+encode(handle).slice(0,6),displayName:'Экран MUGEN'},
   pubKeyCredParams:[{type:'public-key',alg:-7}],
   authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'}
  }});
  const response=credential.response,auth=bytes(response.getAuthenticatorData());
  await validate(credential,challenge,'webauthn.create',auth);
  const length=auth[53]*256+auth[54];
  requireValid((auth[32]&64) && length===credential.rawId.byteLength && auth.length>55+length &&
   encode(auth.slice(55,55+length))===encode(credential.rawId) && response.getPublicKeyAlgorithm()===-7);
  const spki=response.getPublicKey();
  await importKey(spki);
  return {id:encode(credential.rawId),publicKey:encode(spki),handle:encode(handle)};
 }
 // WebAuthn ES256 signatures are DER sequences. Web Crypto expects fixed-width r || s.
 function signature(value){
  const der=bytes(value),raw=new Uint8Array(64);
  requireValid(der.length<=72 && der[0]===48 && der[1]===der.length-2);
  let i=2;
  for(const end of [32,64]){
   requireValid(der[i++]===2);
   const length=der[i++];
   requireValid(length>=1 && length<=33 && i+length<=der.length && der[i]<128);
   if(der[i]===0 && length>1)requireValid(der[i+1]>=128);
   const number=der.slice(i+(der[i]===0?1:0),i+length);
   requireValid(number.length>0 && number.length<=32);
   raw.set(number,end-number.length);
   i+=length;
  }
  requireValid(i===der.length);
  return raw;
 }
 async function verify(saved,signal){
  requireValid(supported());
  const challenge=random();
  const credential=await navigator.credentials.get({signal,publicKey:{
   rpId:rp,challenge,timeout:60000,userVerification:'required',
   allowCredentials:[{type:'public-key',id:decode(saved.id),transports:['internal']}]
  }});
  const response=credential.response,auth=bytes(response.authenticatorData);
  await validate(credential,challenge,'webauthn.get',auth);
  requireValid(!(auth[32]&64) && encode(credential.rawId)===saved.id &&
   (response.userHandle==null || encode(response.userHandle)===saved.handle));
  const signed=new Uint8Array(auth.length+32);
  signed.set(auth);signed.set(bytes(await digest(response.clientDataJSON)),auth.length);
  const key=await importKey(decode(saved.publicKey));
  requireValid(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature(response.signature),signed));
  return true;
 }
 return {available,supported,create,verify};
})();
