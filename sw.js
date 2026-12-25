const CACHE='mugen-shell-v1.0.1';
// Cloudflare builds replace this suffix with a digest of the published media.
const MEDIA_CACHE='mugen-media-v21.0';
const ICON_CACHE='mugen-icons-v1';
const SHELL=[
 './',
 './index.html',
 './style.css',
 './app.js',
 './sync.js',
 './home.js',
 './passkey.js',
 './pin.js',
 './reminders.js',
 './manifest.webmanifest'
];
const ICONS=['./icon.svg','./gojo-180.png','./gojo-192.png','./gojo-512.png'
];
const MEDIA=[
 './assets/shrine.webp',
 './assets/sukuna-sign.mp4',
 './assets/unlimited-void.mp4',
 './assets/chimera-garden.mp4',
 './assets/yuta-rika.mp4',
 './assets/black-flash.mp4',
 './assets/dogs.webp',
 './assets/pool.webp',
 './assets/shadows.svg',
 './assets/roses.webp',
 './assets/nails.webp',
 './assets/resonance.svg',
 './assets/itadori-eyes.webp',
 './assets/lightning.webp',
 './assets/fist.webp',
 './assets/yuta-rika.webp',
 './assets/love-domain.webp',
 './assets/love-katana.webp',
 './assets/calendar/sukuna.webp',
 './assets/calendar/gojo.webp',
 './assets/calendar/itadori.webp',
 './assets/day-art/sukuna.webp',
 './assets/day-art/gojo.webp',
 './assets/day-art/nobara.webp',
 './assets/day-art/megumi.webp'
];
async function installMissing(name,files){
 const cache=await caches.open(name);
 const stored=new Set((await cache.keys()).map(request=>request.url));
 const missing=files.filter(path=>!stored.has(new URL(path,self.registration.scope).href));
 if(missing.length)await cache.addAll(missing);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const shell=await caches.open(CACHE);
 await shell.addAll(SHELL);
 await Promise.all([installMissing(ICON_CACHE,ICONS),installMissing(MEDIA_CACHE,MEDIA.filter(p=>!p.endsWith('.mp4')))]);
 // Do not compete with first-screen images for bandwidth.
 await installMissing(MEDIA_CACHE,MEDIA.filter(p=>p.endsWith('.mp4')));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const obsolete=(await caches.keys()).filter(name=>
  (name.startsWith('mugen-shell-')&&name!==CACHE)||
  (name.startsWith('mugen-icons-')&&name!==ICON_CACHE)||
  (name.startsWith('mugen-media-')&&name!==MEDIA_CACHE));
 await Promise.all(obsolete.map(name=>caches.delete(name)));
})()));
let staticFiles;
async function cached(request,cacheName){
 try{return await caches.match(request,{cacheName})}catch{return undefined}
}
async function respond(request,cacheName){
 if(cacheName){
  const hit=await cached(request,cacheName);
  if(hit)return hit;
 }
 try{return await fetch(request)}
 catch{
  if(request.mode==='navigate')return await cached('./index.html',CACHE)||Response.error();
  return await cached(request,CACHE)||Response.error();
 }
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname==='/api'||url.pathname.startsWith('/api/'))return;
 // Never serve a complete cached file for a partial request.
 if(request.headers?.has('range'))return;
 if(!staticFiles){
  staticFiles=new Map();
  for(const path of ICONS)staticFiles.set(new URL(path,self.registration.scope).href,ICON_CACHE);
  for(const path of MEDIA)staticFiles.set(new URL(path,self.registration.scope).href,MEDIA_CACHE);
  for(const path of SHELL)if(path.includes('?v='))staticFiles.set(new URL(path,self.registration.scope).href,CACHE);
 }
 event.respondWith(respond(request,staticFiles.get(url.href)));
});

async function historyChanged(){
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 for(const client of windows)if(client.url.startsWith(self.registration.scope))client.postMessage('mugen-history');
}
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let sender='',title='MUGEN',body='У тебя напоминание',scheduledDay;
 try{
  const cache=await caches.open('mugen-reminders-v1');
  const prefs=await (await cache.match('./reminder-display')).json();
  const now=Math.floor(Date.now()/60000);
  const kind=prefs.events?.find(([at])=>now>=at&&now-at<=60)?.[1];
  const date=new Date(now*60000);
  const day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  const voice=prefs.messages?.[day]||prefs.fallback?.[(Date.parse(day+'T00:00:00Z')/86400000)%8];
  const parts=[];
  if(voice){
   sender=voice.name;
   title+=' · '+(voice.symbol?voice.symbol+' ':'')+voice.name;
   parts.push(voice.line);
   const scheduled=new Date(day+'T'+prefs.time+':00').getTime()/60000;
   if(now>=scheduled&&now-scheduled<=60)scheduledDay=day;
  }
  if(kind==='before')parts.push('По прогнозу скоро могут начаться месячные.');
  if(kind==='start')parts.push('Сегодня предполагаемое начало месячных.');
  if(prefs.diary)parts.push('Время заполнить дневник.');
  if(parts.length)body=parts.join(' ');
 }catch{}
 const at=Date.now(),id=at+'-'+crypto.randomUUID();
 await self.registration.showNotification(title,{body,data:{id},icon:'./gojo-192.png',tag:'mugen-reminder'});
 // Keep each displayed push separate so overlapping deliveries never overwrite one another.
 try{
  const log=await caches.open('mugen-history-v1');
  await log.put('./received/'+id,new Response(JSON.stringify({at,sender,body})));
  await historyChanged();
 }catch{} // Local storage failures must not trigger another push.
 if(scheduledDay){
  try{await (await caches.open('mugen-reminders-v1')).put('./reminder-last-day',new Response(scheduledDay))}catch{}
 }
})()));
self.addEventListener('notificationclick',event=>{
 const id=event.notification.data?.id;
 event.notification.close();
 event.waitUntil((async()=>{
  if(/^\d+-[a-f0-9-]{36}$/.test(id))try{
   const log=await caches.open('mugen-history-v1');
   await log.put('./seen/'+id,new Response('1'));
   await historyChanged();
  }catch{}
  const windows=await self.clients.matchAll({type:'window'});
  const app=windows.find(client=>client.url.startsWith(self.registration.scope));
  return app?app.focus():self.clients.openWindow(self.registration.scope);
 })());
});
self.addEventListener('message',event=>{
 if(event.data==='mugen-check-reminders')event.ports[0]?.postMessage('reminders-v1');
});
