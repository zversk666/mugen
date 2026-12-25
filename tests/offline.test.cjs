const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scope='https://example.test/mugen/',root=path.join(__dirname,'..');
const listeners={},stores=new Map([['mugen-shell-v8',new Map()],['unrelated-cache',new Map()]]);
const key=x=>new URL(typeof x==='string'?x:x.url,scope).href;
const downloaded=[],network=[];
const caches={
 async open(name){
  if(!stores.has(name))stores.set(name,new Map());
  const store=stores.get(name);
  return {async keys(){return [...store.keys()].map(url=>({url}))},
  async addAll(paths){for(const p of paths){
   downloaded.push(p);
   const file=path.join(root,p==='./'?'index.html':p.split('?')[0]);
   store.set(key(p),fs.readFileSync(file));
  }}};
 },
 async keys(){return [...stores.keys()]},
 async delete(name){return stores.delete(name)},
 async match(request,{cacheName}={}){if(cacheName)return stores.get(cacheName)?.get(key(request));for(const store of stores.values()){if(store.has(key(request)))return store.get(key(request));}}
};
const context=vm.createContext({self:{registration:{scope},location:{origin:new URL(scope).origin},addEventListener:(name,fn)=>listeners[name]=fn},caches,URL,Response,fetch:async req=>{network.push(req.url);throw Error('offline')}});
vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),context);
async function lifecycle(name){let result;listeners[name]({waitUntil:p=>{result=p}});await result;}
async function offlineFetch(relative,mode='same-origin'){let response;listeners.fetch({request:{url:key(relative),method:'GET',mode},respondWith:p=>{response=p}});return response;}
(async()=>{
 await lifecycle('install');await lifecycle('activate');
 assert.equal(await caches.match('assets/unlimited-void.webp'),undefined);
 assert.equal(await caches.match('assets/malevolent-shrine.webp'),undefined);
 for(const file of ['assets/sukuna-sign.mp4','assets/unlimited-void.mp4','assets/chimera-garden.mp4','assets/yuta-rika.mp4','assets/black-flash.mp4','assets/dogs.webp','assets/pool.webp','assets/shadows.svg','assets/roses.webp','assets/nails.webp','assets/resonance.svg','assets/itadori-eyes.webp','assets/lightning.webp','assets/fist.webp','assets/yuta-rika.webp','assets/love-domain.webp','assets/love-katana.webp'])assert.deepEqual(await offlineFetch(file),fs.readFileSync(path.join(root,file)));
 assert.deepEqual(await offlineFetch('assets/shrine.webp'),fs.readFileSync(path.join(root,'assets/shrine.webp')));
 assert.deepEqual([...stores.keys()],['unrelated-cache','mugen-shell-v1.0.1','mugen-icons-v1','mugen-media-v21.0']);
 for(const [folder,names] of [['calendar',['sukuna','gojo','itadori']],['day-art',['sukuna','gojo','nobara','megumi']]])for(const name of names){
  const file='assets/'+folder+'/'+name+'.webp',response=await offlineFetch(file);
  assert(Buffer.isBuffer(response),file+' must be returned from cache');
  assert.equal(response.toString('ascii',0,4),'RIFF');assert.equal(response.toString('ascii',8,12),'WEBP');
  assert.deepEqual(response,fs.readFileSync(path.join(root,file)));
 }
 assert.equal(network.length,0);
 assert(downloaded.indexOf('./assets/day-art/gojo.webp')<downloaded.indexOf('./assets/sukuna-sign.mp4'));
 const manifest=JSON.parse(await offlineFetch('manifest.webmanifest'));
 assert.match((await offlineFetch('index.html')).toString(),/apple-touch-icon.*gojo-180\.png/);
 network.length=0;
 for(const size of [180,192,512]){
  const file='gojo-'+size+'.png',bytes=await offlineFetch(file);
  assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
  if(size!==180)assert(manifest.icons.some(i=>i.src===file&&i.sizes===size+'x'+size));
 }
 downloaded.length=0;
 await lifecycle('install');
 assert.equal(downloaded.filter(p=>p.startsWith('./assets/')||p.endsWith('.png')||p.endsWith('.svg')).length,0);
 assert.equal(network.length,0);
 const file='assets/black-flash.mp4';
 stores.get('mugen-media-v21.0').delete(key(file));
 downloaded.length=0;
 await lifecycle('install');
 assert.deepEqual(downloaded.filter(p=>p.startsWith('./assets/')),['./'+file]);
 assert.equal(await offlineFetch('https://outside.test/assets/fist.webp'),undefined);
 for(const name of ['index.html','app.js','sync.js','home.js','passkey.js','pin.js','reminders.js','style.css'])assert(Buffer.isBuffer(await offlineFetch(name)));
 assert.equal(await offlineFetch('/api/session'),undefined);assert.equal(await offlineFetch('/api/health','navigate'),undefined);
 assert.equal(await offlineFetch('/api/sync'),undefined);
 assert.equal(await offlineFetch('/api/auth/yandex/callback?code=test','navigate'),undefined);
 assert.equal(await offlineFetch('/api/auth/google/callback?code=test','navigate'),undefined);
 assert.deepEqual(await offlineFetch('unknown-page','navigate'),fs.readFileSync(path.join(root,'index.html')));
 context.fetch=async req=>{network.push(req.url);return 'fresh'};
 network.length=0;
 assert.equal(await offlineFetch('index.html','navigate'),'fresh');
 assert.equal(await offlineFetch('assets/new.webp'),'fresh');
 assert.equal(await offlineFetch('assets/fist.webp?v=new'),'fresh');
 assert(Buffer.isBuffer(await offlineFetch(file)));
 assert.equal(network.length,3);
 // Updating the shell must leave notification preferences and history alone.
 stores.set('mugen-reminders-v1',new Map([[key('./reminder-display'),'prefs']]));
 stores.set('mugen-history-v1',new Map([[key('./received/test'),'history']]));
 const nextWorker=fs.readFileSync(path.join(root,'sw.js'),'utf8')
  .replace('mugen-shell-v1.0.1','mugen-shell-next').replace("'./home.js'","'./home.js?v=test'");
 vm.runInContext(nextWorker,vm.createContext({...context}));
 downloaded.length=0;
 await lifecycle('install');
 assert.equal(downloaded.filter(p=>p.startsWith('./assets/')||p.endsWith('.png')||p.endsWith('.svg')).length,0);
 assert(stores.has('mugen-shell-v1.0.1'));
 await lifecycle('activate');
 assert(!stores.has('mugen-shell-v1.0.1'));
 assert.equal(await caches.match('./reminder-display'),'prefs');
 assert.equal(await caches.match('./received/test'),'history');
 assert(Buffer.isBuffer(await offlineFetch('home.js?v=test')));
 assert.equal(await offlineFetch('home.js?v=other'),'fresh');
 assert.equal(network.length,4);
 console.log('PASS: offline install, precache WebP files and theme symbols, old cache cleanup, nested deployment paths and offline navigation.');
})().catch(err=>{console.error(err);process.exit(1)});
