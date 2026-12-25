const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const script=new vm.Script(fs.readFileSync(path.join(__dirname,'../home.js'),'utf8'));
class Element{
 constructor(){this.children=[];this.handlers={};this.style={setProperty(){}};this.dataset={};this.isConnected=true}
 append(...nodes){this.children.push(...nodes)}
 setAttribute(){}
 addEventListener(name,fn){this.handlers[name]=fn}
}
const walk=n=>[n,...n.children.flatMap(walk)];
const saved=new Map();
function boot(blocked=false){
 const document={documentElement:new Element(),createElement:()=>new Element(),createElementNS:()=>new Element()};
 const screen=new Element(),appearance={};
 const timers=new Map();
 const ctx=vm.createContext({
  document,screen,window:{matchMedia:()=>({matches:false})},
  storage:{read:()=>({appearance})},
  localStorage:{
   getItem:key=>{if(blocked)throw Error();return saved.get(key)},
   setItem:(key,value)=>{if(blocked)throw Error();assert(key.startsWith('mugen:technique:v1:'));saved.set(key,value)}
  },
  setTimeout:(fn,delay)=>{timers.set(delay,fn);return delay},clearTimeout:delay=>timers.delete(delay)
 });
 script.runInContext(ctx);
 const panel=()=>{const el=new Element();ctx.mugenTechniquePanel(el);return walk(el).map(n=>n.textContent)};
 function ring(id){
  document.documentElement.dataset={[id]:'on'};
  const r=new Element();ctx.mugenCycleRing(r);return r;
 }
 return {ctx,document,screen,panel,ring,timers,appearance};
}
const {ctx,document:doc,screen,panel,ring,timers,appearance}=boot();
assert(panel().includes('Открыто 0 из 15'));
assert.equal(panel().filter(s=>s==='?').length,15);
assert(!panel().includes('Пурпурный'));
const down=r=>r.handlers.pointerdown({isPrimary:true,button:0,clientX:5,clientY:5});
const gojo=ring('infinity');
down(gojo);gojo.handlers.pointercancel();assert(!timers.has(1000));
down(gojo);doc.documentElement.dataset.infinityPower='save';timers.get(1000)();
assert.equal(saved.size,0);
ctx.mugenSukunaAwakening();ctx.mugenBlackFlash({});
const slot=new Element();ctx.mugenYutaCopy(slot);assert(!slot.handlers.click);
doc.documentElement.dataset.infinityPower='normal';
down(gojo);timers.get(1000)();
assert.equal(gojo.children[0].className,'hollow-purple');
assert(panel().includes('Открыто 1 из 15'));
const reload=boot();
assert(reload.panel().includes('Пурпурный'));
reload.ring('infinity').mugenEffect({preventDefault(){}});
assert.equal(reload.screen.children.length,0);
for(const id of ['shrine','shadows','resonance','flash','love']){
 const r=ring(id);down(r);timers.get(1000)();
}
assert.equal(saved.size,5);
const yutaHero=new Element();
yutaHero.classList={contains:name=>name==='calendar-hero'};
ctx.mugenYutaCopy(slot,yutaHero,{});
const copyKey=()=>slot.handlers.keydown({key:'Enter',preventDefault(){}});
copyKey();copyKey();
assert.equal(slot.children.length,1);
assert.equal(slot.children[0].className,'yuta-copy');
assert(boot().panel().includes('Копирование'));
assert(!boot().panel().includes('Нобара'));
saved.delete('mugen:technique:v1:copy');
saved.set('mugen:technique:v1:resonance','1');
assert(boot().panel().includes('Копирование'));
assert.equal(saved.size,6);
assert.equal(screen.children.length,6);
assert(boot().panel().includes('Открыто 6 из 15'));
assert.equal(ring('neutral').handlers.pointerdown,undefined);
const temp=boot(true);
temp.ring('love').mugenEffect({preventDefault(){}});
assert(temp.panel().includes('Открыто 1 из 15'));
assert(temp.panel().some(s=>s?.includes('до перезагрузки')));
console.log('PASS: techniques, cancellation, energy saver, neutral theme, persistence, deduplication and fallback');

// Simulate iPhone pointer capture, rendering, cancellation and reload.
{
 const app=boot(),context=app.ctx;
 const hero=new Element(),orbit=app.ring('infinity'),next=new Element();
 hero.getBoundingClientRect=()=>({left:10,top:100,width:340,height:265});
 next.getBoundingClientRect=()=>({top:320});
 orbit.contains=e=>e===orbit;next.contains=e=>e===next;
 let now=0,frame=null,canvas=null,particleCount=0,center=null;
 context.performance={now:()=>now};
 context.requestAnimationFrame=fn=>{frame=fn;return 1};
 context.cancelAnimationFrame=()=>{frame=null};
 context.window.devicePixelRatio=3;
 const draw={
  scale(){},clearRect(){},save(){},restore(){},fillRect(){},beginPath(){},stroke(){},fill(){},
  lineTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))},
  arc(x,y,r){assert(Number.isFinite(x+y+r)&&r>=0);particleCount++},
  createRadialGradient(x,y){center=[x,y];return {addColorStop(){}}}
 };
 context.document.createElement=tag=>{
  const node=new Element();
  if(tag==='canvas'){
   canvas=node;
   node.getContext=()=>draw;
   node.remove=()=>{node.isConnected=false};
  }
  return node;
 };
 context.mugenInfinityBarrier(hero,orbit,next);
 const event=(type,x=280,y=200,target=hero)=>hero.handlers[type]({pointerId:1,isPrimary:true,button:0,target,clientX:x,clientY:y});
 for(const target of [orbit,next]){
  event('pointerdown',280,200,target);event('pointermove',240);event('pointerup');
 }
 event('pointerdown');event('pointermove',279,225);event('pointermove',235,225);event('pointerup');
 event('pointerdown');event('pointermove',275);event('pointerup');
 assert.equal(canvas,null);
 let prevented=false;
 const click=()=>hero.handlers.click({detail:1,preventDefault(){prevented=true}});
 click();assert(!prevented);
 event('pointerdown');event('pointermove',255);
 assert.equal(canvas.width,680);
 assert(particleCount>0);
 assert.deepEqual(center,[245,100]);
 event('pointermove',231,232);now+=20;frame(now);
 assert.deepEqual(center,[221,132]);
 event('pointerup');click();assert(prevented);
 now+=200;frame(now);assert(canvas.isConnected);
 now+=250;frame(now);assert(!canvas.isConnected);assert.equal(frame,null);
 assert.equal(saved.size,7);
 assert(boot().panel().includes('Открыто 7 из 15'));
 assert(boot().panel().includes('Пурпурный'));
 assert(boot().panel().includes('Бесконечность'));
 event('pointerdown');event('pointermove',240);event('pointercancel');
 now+=450;frame(now);assert.equal(frame,null);
 assert.equal(app.screen.children.length,1);
 context.document.documentElement.dataset.infinityPower='save';
 event('pointerdown');event('pointermove',240);
 assert.equal(frame,null);
 context.document.documentElement.dataset.infinityPower='normal';
 context.window.matchMedia=()=>({matches:true});
 event('pointerdown');event('pointermove',240);
 assert.equal(frame,null);
 context.window.matchMedia=()=>({matches:false});
 hero.handlers.keydown({key:'ArrowRight',shiftKey:true,preventDefault(){}});
 assert(frame);app.timers.get(1250)();now+=500;frame(now);assert.equal(frame,null);
 hero.isConnected=false;
 event('pointerdown');event('pointermove',240);assert.equal(frame,null);
}
console.log('PASS: Infinity barrier gestures, reduced motion, frame cleanup and existing discoveries');

{
 const {ctx,document:doc,timers,panel,appearance}=boot();
 const hero=new Element(),slot=new Element(),img=new Element();
 hero.parentElement={open:false};
 hero.classList={contains:name=>name==='today-hero'};
 img.getBoundingClientRect=()=>({left:140,right:360,top:50,bottom:300});
 Object.assign(img,{clientWidth:220,clientHeight:250,offsetLeft:0,offsetTop:0});
 ctx.getComputedStyle=()=>({objectPosition:'50% 46%'});
 doc.createElementNS=()=>{const el=new Element();el.remove=()=>{el.isConnected=false};return el};
 ctx.mugenSixEyes(hero,slot,img);
 const tap=(x=230,blocked=false,target=null)=>{
  let prevented=false;
  hero.handlers.click({detail:1,clientX:x,clientY:120,target:{closest:()=>target},defaultPrevented:blocked,preventDefault(){prevented=true}});
  return prevented;
 };
 assert(!tap(72));
 assert(!tap(200,true));
 assert(!tap(210,false,'ring'));
 assert(tap());
 timers.get(320)();
 assert(hero.parentElement.open);
 tap();hero.handlers.pointercancel();tap();
 assert.equal(slot.children.length,0);
 hero.handlers.pointermove({buttons:1,clientX:147,clientY:130});
 tap();tap(235);
 assert(hero.parentElement.open);
 assert.equal(slot.children.length,1);
 assert.equal(hero.dataset.sixEyes,'active');
 const layer=slot.children[0];
 assert(Math.abs(parseFloat(layer.style.width)-220)<.01);
 assert(Math.abs(parseFloat(layer.style.top)-(250-1200*220/729)*.46)<.01);
 assert(panel().includes('Открыто 8 из 15'));
 assert(boot().panel().includes('Шесть глаз'));
 tap();tap();assert.equal(slot.children.length,1);
 timers.get(3000)();
 assert.equal(hero.dataset.sixEyes,'ready');
 assert(!layer.isConnected);
 appearance.easter=false;assert(!tap());
 appearance.easter=true;doc.documentElement.dataset.infinityPower='save';assert(!tap());
 doc.documentElement.dataset.infinityPower='normal';
 const calendar=new Element();
 calendar.classList={contains:name=>name==='calendar-hero'};
 ctx.mugenSixEyes(calendar,slot,img);
 slot.handlers.keydown({key:'Enter',preventDefault(){}});
 assert.equal(calendar.dataset.sixEyes,'active');
 timers.get(3000)();
 assert.equal(saved.size,8);
}
console.log('PASS: Six Eyes double tap, single tap, scroll, ring, swipe, cleanup, calendar and persistence');

(async()=>{
{
 const {ctx,document:doc,timers,panel,appearance}=boot();
 const logo=new Element(),body=new Element(),events={},win={};
 logo.tagName='IMG';
 doc.body=body;
 function listen(host,name,fn){(host[name]??=new Set()).add(fn)}
 doc.addEventListener=(name,fn)=>listen(events,name,fn);
 doc.removeEventListener=(name,fn)=>events[name].delete(fn);
 ctx.window.addEventListener=(name,fn)=>listen(win,name,fn);
 ctx.window.removeEventListener=(name,fn)=>win[name].delete(fn);
 doc.querySelector=()=>body.children.find(el=>el.open);
 let video,scene,requested,blocked=false,revoked=0;
 ctx.AbortController=AbortController;
 ctx.URL={createObjectURL:()=> 'blob:gojo',revokeObjectURL:()=>revoked++};
 ctx.fetch=async path=>{requested=path;return {ok:true,blob:async()=>new Blob(['clip'])}};
 doc.createElement=tag=>{
  const el=new Element();
  if(tag==='video'){
   video=el;
   el.pause=el.removeAttribute=el.load=()=>{};
   el.play=async()=>{if(blocked)throw Error('blocked');el.onplaying()};
  }
  if(tag==='dialog')scene=el;
  el.remove=()=>{el.isConnected=false};
  el.close=()=>{el.open=false};
  el.showModal=()=>{el.open=true};
  return el;
 };
 ctx.mugenUnlimitedVoid(logo);
 const hold=()=>{down(logo);assert(!timers.has(1000));timers.get(2000)()};
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 down(logo);logo.handlers.pointerup();assert(!timers.has(2000));
 down(logo);logo.handlers.pointermove({clientX:5,clientY:45});assert(!timers.has(2000));
 down(logo);doc.hidden=true;events.visibilitychange.forEach(fn=>fn());assert(!timers.has(2000));doc.hidden=false;
 doc.documentElement.dataset.infinityPower='save';down(logo);assert(!timers.has(2000));
 doc.documentElement.dataset.infinityPower='normal';
 appearance.easter=false;down(logo);assert(!timers.has(2000));appearance.easter=true;
 doc.body.dataset.curtain='on';hold();assert(!video);delete doc.body.dataset.curtain;
 blocked=true;hold();await settle();assert(!scene.open);assert.equal(saved.size,8);
 blocked=false;hold();await settle();
 assert.equal(requested,'./assets/unlimited-void.mp4');
 assert(scene.open&&video.playsInline&&video.muted);
 assert.deepEqual(scene.children,[video]);
 scene.handlers.click({detail:1});assert(scene.open);
 scene.handlers.pointerdown();scene.handlers.click({detail:1});
 assert(!scene.open&&!timers.has(8500));
 assert(panel().includes('Открыто 9 из 15'));
 assert(boot().panel().includes('Необъятная пустота'));
 hold();await settle();video.onended();assert(!scene.open);
 hold();await settle();timers.get(8500)();assert(!scene.open);
 hold();win.pagehide.forEach(fn=>fn());await settle();assert(!scene.open);
 assert.equal(video.src,undefined);
 logo.handlers.keydown({key:'Enter',preventDefault(){}});
 await settle();scene.handlers.cancel({preventDefault(){}});
 assert(!scene.open);
 assert.equal(revoked,5);assert.equal(saved.size,9);
 assert.equal(win.pagehide.size,1);assert.equal(events.visibilitychange.size,1);
}
console.log('PASS: logo hold, load failure, lock, dismissal, timeout, hidden page and ninth discovery');
{
 const {ctx,appearance,timers,panel}=boot();
 const hero=new Element(),img={getBoundingClientRect:()=>({left:140,right:350,top:0,bottom:210})};
 hero.classList={contains:cls=>cls==='today-hero'};
 hero.getBoundingClientRect=()=>({top:0});
 hero.querySelector=q=>q==='.today-next'?{getBoundingClientRect:()=>({top:170})}:null;
 ctx.mugenDismantle(hero,img);
 const event=(type,x,y,excluded=false)=>hero.handlers[type]({clientX:x,clientY:y,isPrimary:true,button:0,pointerId:1,target:{closest:()=>excluded}});
 const down=()=>event('pointerdown',180,120);
 down();event('pointermove',185,65);event('pointerup',245,60);
 down();event('pointerup',245,118);
 down();event('pointercancel');event('pointerup',245,80);
 event('pointerdown',180,120,true);event('pointerup',245,80);
 appearance.easter=false;down();event('pointerup',245,80);appearance.easter=true;
 assert.equal(saved.size,9);
 down();event('pointermove',245,80);event('pointerup',250,75);
 assert.equal(hero.children[0].children.length,3);
 assert(panel().includes('Открыто 10 из 15'));
 assert(boot().panel().includes('Рассечение'));
 let blocked=0;
 const click=()=>hero.handlers.click({detail:1,preventDefault(){blocked++}});
 click();click();assert.equal(blocked,1);
 hero.children[0].remove=()=>hero.children.pop();
 timers.get(1050)();assert.equal(hero.children.length,0);
 hero.handlers.keydown({shiftKey:true,key:'ArrowDown',preventDefault(){}});
 assert.equal(hero.children.length,1);
}

// Register both listeners on the same summary, in production order.
for(const width of [320,390]){
 const {ctx,document,appearance,timers,panel}=boot();
 const hero=new Element(),slot=new Element();
 const img={clientWidth:width*.56,clientHeight:250,offsetLeft:0,offsetTop:0,
  getBoundingClientRect:()=>({left:width*.4,right:width,top:60,bottom:310})};
 ctx.getComputedStyle=()=>({objectPosition:'50% 40%'});
 let resize,disconnected=false;
 ctx.ResizeObserver=class{constructor(fn){resize=fn}observe(node){assert.equal(node,img)}disconnect(){disconnected=true}};
 hero.classList={contains:cls=>cls==='today-hero'};
 hero.getBoundingClientRect=()=>({top:60});
 hero.querySelector=q=>q==='.today-next'?{getBoundingClientRect:()=>({top:260})}:null;
 hero.addEventListener=(name,fn)=>{
  const prior=hero.handlers[name];
  hero.handlers[name]=e=>{prior?.(e);fn(e)};
 };
 ctx.mugenSukunaGaze(hero,slot,img);
 assert(!hero.handlers.pointerdown);
 ctx.mugenDismantle(hero,img);
 ctx.mugenSukunaGaze(hero,slot,img);
 const fire=(type,x=210,y=130,excluded=false)=>hero.handlers[type]({
  pointerId:1,isPrimary:true,button:0,target:{closest:()=>excluded},clientX:x,clientY:y
 });
 const press=()=>fire('pointerdown');
 let prevented=0;
 const click=()=>hero.handlers.click({detail:1,preventDefault(){prevented++}});
 fire('pointerdown',30);assert(!timers.has(2000));
 fire('pointerdown',210,130,true);assert(!timers.has(2000));
 for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture','blur']){
  press();assert(timers.has(2000));fire(type);assert(!timers.has(2000));
 }
 click();assert.equal(prevented,0);
 press();fire('pointermove',211,160);assert(!timers.has(2000));
 press();fire('pointermove',265,100);assert(!timers.has(2000));
 assert.equal(hero.dataset.dismantle,'active');
 hero.children[0].remove=()=>hero.children.pop();timers.get(1050)();
 press();document.hidden=true;timers.get(2000)();document.hidden=false;
 press();appearance.easter=false;timers.get(2000)();appearance.easter=true;
 ctx.window.matchMedia=()=>({matches:true});press();assert(!timers.has(2000));
 ctx.window.matchMedia=()=>({matches:false});
 assert.equal(slot.children.length,0);
 press();fire('pointermove',214,133);timers.get(2000)();
 fire('pointerup');click();assert.equal(prevented,1);
 assert.equal(slot.children.length,1);
 const layer=slot.children[0];
 assert.equal((layer.innerHTML.match(/<ellipse rx="39"/g)||[]).length,4);
 assert.equal(parseFloat(layer.style.left),(img.clientWidth-250)*.5);
 img.clientWidth=300;resize();assert.equal(layer.style.top,'-20px');
 assert(panel().includes('Открыто 11 из 15'));
 assert(boot().panel().includes('Пробуждение Сукуны'));
 const keyboard=()=>hero.handlers.keydown({shiftKey:true,key:'ArrowUp',preventDefault(){}});
 keyboard();assert.equal(slot.children.length,1);
 layer.remove=()=>slot.children.pop();timers.get(3000)();
 assert(disconnected);assert.equal(slot.children.length,0);
 press();fire('pointerup');click();assert.equal(prevented,1);
 keyboard();assert.equal(slot.children.length,1);
 assert.equal(saved.size,11);
}
console.log('PASS: Sukuna hold, gestures, eligibility, alignment, cleanup and eleventh discovery');

 const {ctx,document:doc,timers,panel,appearance}=boot();
 const hero=new Element(),body=new Element(),events={},win={};
 hero.parentElement={open:false};
 doc.body=body;
 doc.addEventListener=(name,fn)=>events[name]=fn;
 doc.removeEventListener=name=>delete events[name];
 ctx.window.addEventListener=(name,fn)=>win[name]=fn;
 ctx.window.removeEventListener=name=>delete win[name];
 doc.querySelector=()=>body.children.find(el=>el.open);
 let video,scene,fail=false,revoked=0;
 ctx.AbortController=AbortController;
 ctx.URL={createObjectURL:()=> 'blob:sign',revokeObjectURL:()=>revoked++};
 ctx.fetch=async path=>{assert.equal(path,'./assets/sukuna-sign.mp4');return {ok:true,blob:async()=>new Blob(['clip'])}};
 doc.createElement=tag=>{
  const el=new Element();
  if(tag==='video'){
   video=el;
   el.pause=el.removeAttribute=el.load=()=>{};
   el.play=async()=>{if(fail)throw Error('playback blocked');el.onplaying()};
  }
  if(tag==='dialog')scene=el;
  el.classList={add:name=>el.className+=' '+name};
  el.remove=()=>{el.isConnected=false};
  el.close=()=>{el.open=false};
  el.showModal=()=>{el.open=true};
  return el;
 };
 const img={getBoundingClientRect:()=>({left:140,right:350,top:0,bottom:210})};
 ctx.mugenPortraitDoubleTap(hero,new Element(),img,true,()=>ctx.mugenShrineScene(hero),'ArrowLeft');
 const tap=(prevented=false)=>hero.handlers.click({detail:1,clientX:240,clientY:100,
  target:{closest:()=>false},defaultPrevented:prevented,preventDefault(){}});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 tap();timers.get(320)();assert(hero.parentElement.open);
 tap(true);tap();assert(!scene);tap();await settle();
 assert(scene.open&&video.muted&&video.playsInline);
 assert.deepEqual(scene.children,[video]);
 video.onended();assert(!scene.open);assert.equal(revoked,1);
 assert(panel().includes('Открыто 12 из 15'));
 tap();tap();await settle();scene.handlers.click();assert(!scene.open);
 fail=true;tap();tap();await settle();
 assert(!scene.open);assert.deepEqual(scene.children,[video]);
 fail=false;tap();tap();await settle();
 doc.hidden=true;events.visibilitychange();assert(!scene.open);
 doc.hidden=false;appearance.easter=false;tap();tap();assert(!scene.open);
 appearance.easter=true;
 hero.handlers.keydown({key:'ArrowLeft',shiftKey:true,preventDefault(){}});
 assert(scene.open);win.pagehide();await settle();assert(!scene.open);
 assert.equal(revoked,4);assert.equal(saved.size,12);
 let clip;
 ctx.fetch=async path=>{clip=path;return {ok:true,blob:async()=>new Blob(['clip'])}};
 hero.classList={contains:name=>name==='today-hero'};
 ctx.mugenMegumiDomain(hero,new Element(),img);
 tap();timers.get(320)();assert(!hero.parentElement.open);assert(!clip);
 tap();tap();await settle();
 assert.equal(clip,'./assets/chimera-garden.mp4');
 assert(scene.open);assert.deepEqual(scene.children,[video]);
 video.onended();assert(!scene.open);
 assert(boot().panel().includes('Открыто 13 из 15'));
 const calendar=new Element(),portrait=new Element();
 calendar.classList={contains:name=>name==='calendar-hero'};
 portrait.setAttribute=(key,value)=>portrait[key]=value;
 ctx.mugenMegumiDomain(calendar,portrait,img);
 assert.match(portrait['aria-label'],/Мэгуми/);
 portrait.handlers.keydown({key:'Enter',preventDefault(){}});
 await settle();assert(scene.open);scene.handlers.click();assert(!scene.open);
 assert.equal(saved.size,13);
 appearance.easter=false;tap();tap();await settle();assert(!scene.open);
 appearance.easter=true;
 const yutaSlot=new Element();
 ctx.mugenYutaCopy(yutaSlot,hero,img);
 tap();tap();await settle();
 assert.equal(clip,'./assets/yuta-rika.mp4');
 assert(scene.open);assert.deepEqual(scene.children,[video]);
 assert.equal(yutaSlot.children.length,0);
 video.onended();assert(!scene.open);
 assert(boot().panel().includes('Открыто 14 из 15'));
 tap();timers.get(320)();assert.equal(yutaSlot.children[0].className,'yuta-copy');
 assert(!hero.parentElement.open);assert(!scene.open);
 const day=new Element(),daySlot=new Element(),card=new Element();
 day.classList={contains:name=>name==='day-banner'};
 day.closest=()=>card;
 doc.querySelector=selector=>selector==='dialog[open]'?card:body.children.find(el=>el.open);
 ctx.mugenYutaCopy(daySlot,day,img);
 daySlot.handlers.keydown({key:'ArrowLeft',shiftKey:true,preventDefault(){}});
 await settle();assert(scene.open);scene.handlers.click();assert(!scene.open);
 assert.equal(saved.size,14);
 const dashboard=new Element();
 doc.querySelector=()=>body.children.find(el=>el.open);
 doc.documentElement.dataset.flash='off';
 ctx.mugenItadoriPortrait(dashboard);assert.equal(dashboard.children.length,0);
 doc.documentElement.dataset.flash='on';
 appearance.easter=false;ctx.mugenItadoriPortrait(dashboard);assert.equal(dashboard.children.length,0);
 appearance.easter=true;ctx.mugenItadoriPortrait(dashboard);
 const eyes=dashboard.children[0];
 eyes.getBoundingClientRect=()=>({left:110,right:300,top:50,bottom:100});
 const hit=()=>eyes.handlers.click({detail:1,clientX:200,clientY:75,target:{closest:()=>false}});
 hit();timers.get(320)();assert(!scene.open);
 hit();eyes.handlers.pointercancel();hit();assert(!scene.open);
 hit();await settle();assert(scene.open);assert.equal(clip,'./assets/black-flash.mp4');
 assert.deepEqual(scene.children,[video]);assert(video.muted&&video.playsInline);
 video.onended();assert(!scene.open);
 assert(boot().panel().includes('Открыто 15 из 15'));
 eyes.handlers.keydown({key:'Enter',preventDefault(){}});
 await settle();assert(scene.open);scene.handlers.click();assert(!scene.open);
 doc.documentElement.dataset.infinityPower='save';hit();hit();assert(!scene.open);
 assert.equal(saved.size,15);
 console.log('PASS: Itadori eyes, theme, disabled effects, double tap, skip and fifteenth discovery');
 console.log('PASS: Rika double tap, Copy single tap, day dialog, skip and fourteenth discovery');
 console.log('PASS: Megumi portrait, keyboard, skip and thirteenth discovery');
 console.log('PASS: video only, immediate exit, failed playback, skip, single tap, page exit and twelfth discovery');
})().catch(err=>{console.error(err);process.exitCode=1});
