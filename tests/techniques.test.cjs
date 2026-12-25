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
assert(panel().includes('Открыто 0 из 6'));
assert.equal(panel().filter(s=>s==='?').length,6);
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
assert(panel().includes('Открыто 1 из 6'));
const reload=boot();
assert(reload.panel().includes('Пурпурный'));
reload.ring('infinity').mugenEffect({preventDefault(){}});
assert.equal(reload.screen.children.length,0);
for(const id of ['shrine','shadows','resonance','flash','love']){
 const r=ring(id);down(r);timers.get(1000)();
}
assert.equal(saved.size,6);
assert.equal(screen.children.length,6);
assert(boot().panel().includes('Открыто 6 из 6'));
assert.equal(ring('neutral').handlers.pointerdown,undefined);
const temp=boot(true);
temp.ring('love').mugenEffect({preventDefault(){}});
assert(temp.panel().includes('Открыто 1 из 6'));
assert(temp.panel().some(s=>s?.includes('до перезагрузки')));
console.log('PASS: techniques, cancellation, energy saver, neutral theme, persistence, deduplication and fallback');
