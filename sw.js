const CACHE='mugen-shell-v20.1';const ASSETS=['./','./index.html','./style.css','./app.js','./sync.js','./home.js','./passkey.js','./pin.js','./reminders.js','./manifest.webmanifest','./icon.svg','./assets/shrine.webp','./assets/sukuna-sign.mp4','./assets/unlimited-void.mp4','./assets/chimera-garden.mp4','./assets/yuta-rika.mp4','./assets/black-flash.mp4','./assets/dogs.webp','./assets/pool.webp','./assets/shadows.svg','./assets/roses.webp','./assets/nails.webp','./assets/resonance.svg','./assets/itadori-eyes.webp','./assets/lightning.webp','./assets/fist.webp','./assets/yuta-rika.webp','./assets/love-domain.webp','./assets/love-katana.webp','./assets/calendar/sukuna.webp','./assets/calendar/gojo.webp','./assets/calendar/itadori.webp','./assets/day-art/sukuna.webp','./assets/day-art/gojo.webp','./assets/day-art/nobara.webp','./assets/day-art/megumi.webp'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mugen-shell-')&&k!==CACHE).map(k=>caches.delete(k))))));self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==self.location.origin||url.pathname==='/api'||url.pathname.startsWith('/api/'))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});

self.addEventListener('push',event=>event.waitUntil((async()=>{
 let body='У тебя напоминание';
 try{
  const cache=await caches.open('mugen-reminders-v1');
  const prefs=await (await cache.match('./reminder-display')).json();
  const now=Math.floor(Date.now()/60000);
  const kind=prefs.events?.find(([at])=>now>=at&&now-at<=60)?.[1];
  const parts=[];
  if(kind==='before')parts.push('По прогнозу скоро могут начаться месячные.');
  if(kind==='start')parts.push('Сегодня предполагаемое начало месячных.');
  if(prefs.diary)parts.push('Время заполнить дневник.');
  if(parts.length)body=parts.join(' ');
 }catch{}
 await self.registration.showNotification('MUGEN',{body,tag:'mugen-reminder'});
})()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window'});
  const app=windows.find(client=>client.url.startsWith(self.registration.scope));
  return app?app.focus():self.clients.openWindow(self.registration.scope);
 })());
});
self.addEventListener('message',event=>{
 if(event.data==='mugen-check-reminders')event.ports[0]?.postMessage('reminders-v1');
});
