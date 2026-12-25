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
assert(panel().includes('Открыто 0 из 7'));
assert.equal(panel().filter(s=>s==='?').length,7);
assert(!panel().includes('Пурпурный'));
const down=r=>r.handlers.pointerdown({isPrimary:true,button:0,clientX:5,clientY:5});
const gojo=ring('infinity');
down(gojo);gojo.handlers.pointercancel();assert(!timers.has(1000));
down(gojo);doc.documentElement.dataset.infinityPower='save';timers.get(1000)();
assert.equal(saved.size,0);
ctx.mugenSukunaAwakening();ctx.mugenBlackFlash({});
const slot=new Element();ctx.mugenResonance(slot);assert(!slot.handlers.click);
doc.documentElement.dataset.infinityPower='normal';
down(gojo);timers.get(1000)();
assert.equal(gojo.children[0].className,'hollow-purple');
assert(panel().includes('Открыто 1 из 7'));
const reload=boot();
assert(reload.panel().includes('Пурпурный'));
reload.ring('infinity').mugenEffect({preventDefault(){}});
assert.equal(reload.screen.children.length,0);
for(const id of ['shrine','shadows','resonance','flash','love']){
 const r=ring(id);down(r);timers.get(1000)();
}
assert.equal(saved.size,6);
assert.equal(screen.children.length,6);
assert(boot().panel().includes('Открыто 6 из 7'));
assert.equal(ring('neutral').handlers.pointerdown,undefined);
const temp=boot(true);
temp.ring('love').mugenEffect({preventDefault(){}});
assert(temp.panel().includes('Открыто 1 из 7'));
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
 assert(boot().panel().includes('Открыто 7 из 7'));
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
