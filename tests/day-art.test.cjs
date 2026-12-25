const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../home.js'),'utf8');
const pending=[],revoked=[];
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.isConnected=true;this.classes=new Set();this.classList={add:name=>this.classes.add(name)}}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
 setAttribute(){}
 set src(value){this._src=value;pending.push(this)}
 get src(){return this._src}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const records=new Map();let data={theme:2},fail=false;
const context=vm.createContext({document:{createElement:t=>new Node(t)},Blob,URL:{createObjectURL:()=> 'blob:local-art',revokeObjectURL:url=>revoked.push(url)},storage:{read:()=>data,write:v=>(data=v,true)},records,access:async(key,mode,value)=>{if(fail)throw Error('unavailable');if(mode==='readonly')return records.get(key);if(value===null)records.delete(key);else records.set(key,value)},console});
vm.runInContext(source+'\nmugenArtAccess=access;',context);
const make=phase=>{const banner=new Node('div');context.banner=banner;context.phase=phase;vm.runInContext('mugenDayArtwork(banner,phase)',context);return banner};
async function check(phase,expected){const banner=make(phase);await settle();const img=pending.shift();assert.equal(img.src,expected);img.onload();assert.equal(banner.children[0].children[0],img);assert(banner.classes.has('has-day-art'));return banner}
async function checkToday(theme,today,expected,extra={}){
 data={theme,lastStart:'2026-12-01',cycleLength:28,periodLength:5,...extra};
 context.hero=new Node('summary');context.today=today;
 vm.runInContext('mugenHomeArt(hero,storage.read(),today)',context);
 await settle();
 const image=pending.shift();
 assert.equal(image.src,expected.startsWith('blob:')?expected:expected==='yuta'?'./assets/yuta-rika.webp':'./assets/day-art/'+expected+'.webp');
 image.onload();
 assert(context.hero.classes.has('has-day-art'));
}
(async()=>{
 for(let theme=0;theme<7;theme++)await checkToday(theme,'2026-12-25','sukuna',{lastStart:'2026-12-25'});
 for(const [date,file] of [['03','sukuna'],['09','gojo'],['15','yuta'],['22','megumi']])
  for(const theme of [2,3,4,6])await checkToday(theme,'2026-12-'+date,file);
 await checkToday(2,'2026-12-09','sukuna',{entries:{'2026-12-09':{flow:'Средние'}}});
 await checkToday(2,'2026-12-04','gojo',{periodEnds:{'2026-12-01':'2026-12-03'}});
 let bound=0;
 const original=context.mugenSixEyes;
 context.mugenSixEyes=()=>{bound++};
 records.set('follicular',new Blob(['custom']));
 await checkToday(0,'2026-12-09','blob:local-art');
 assert.equal(bound,0);
 records.delete('follicular');
 await checkToday(0,'2026-12-09','gojo');
 assert.equal(bound,1);
 await checkToday(0,'2026-12-22','megumi');
 assert.equal(bound,1);
 context.mugenSixEyes=original;
 const megumi=context.mugenMegumiDomain;
 let gestures=0;
 context.mugenMegumiDomain=()=>{gestures++};
 records.set('luteal',new Blob(['custom']));
 await checkToday(0,'2026-12-22','blob:local-art');
 assert.equal(gestures,0);
 records.delete('luteal');
 await checkToday(0,'2026-12-22','megumi');
 assert.equal(gestures,1);
 context.mugenMegumiDomain=megumi;
 const yuta=context.mugenYutaCopy;
 let summons=0;
 context.mugenYutaCopy=()=>{summons++};
 records.set('ovulation',new Blob(['custom']));
 await checkToday(3,'2026-12-15','blob:local-art');
 await check('ovulation','blob:local-art');
 assert.equal(summons,0);
 records.delete('ovulation');
 await checkToday(3,'2026-12-15','yuta');
 assert.equal(summons,1);
 context.mugenYutaCopy=yuta;
 assert.equal(vm.runInContext('mugenArtNames.ovulation',context),'Юта');
 records.set('period',new Blob(['personal']));
 await checkToday(2,'2026-12-01','blob:local-art');
 records.clear();revoked.length=0;
 for(const [phase,file] of [['start','sukuna'],['period','sukuna'],['follicular','gojo'],['ovulation','yuta'],['luteal','megumi']])await check(phase,file==='yuta'?'./assets/yuta-rika.webp':'./assets/day-art/'+file+'.webp');
 records.set('period',new Blob(['local'],{type:'image/webp'}));await check('start','blob:local-art');assert.deepEqual(revoked,['blob:local-art']);
 const broken=make('period');await settle();let img=pending.shift();img.onerror();assert.equal(img.src,'./assets/day-art/sukuna.webp');assert.equal(pending.shift(),img);img.onload();assert(broken.classes.has('has-day-art'));assert.equal(revoked.length,2);
 fail=true;await check('period','./assets/day-art/sukuna.webp');fail=false;
 const missing=make('follicular');await settle();img=pending.shift();img.onerror();assert(!missing.classes.has('has-day-art'));
 for(const phase of ['unknown','overdue','log'])assert.equal(make(phase).children.length,0);
 data.dayArtEnabled=false;assert.equal(make('period').children.length,0);await settle();assert.equal(pending.length,0);
 context.root=new Node('div');vm.runInContext('mugenArtSettings(root)',context);await settle();const panel=context.root.children[0],toggle=panel.children[2].children[0],row=panel.children[3];assert.equal(toggle.checked,false);toggle.checked=true;toggle.onchange();assert.equal(data.dayArtEnabled,true);assert.equal(data.theme,2);
 assert.equal(row.children[1].textContent,'Своя иллюстрация');assert.equal(row.children[2].disabled,false);
 await row.children[2].onclick();assert(!records.has('period'));assert.equal(row.children[1].textContent,'Стандартная иллюстрация');await check('period','./assets/day-art/sukuna.webp');
 context.local=new Blob(['new'],{type:'image/webp'});vm.runInContext('mugenOptimizeArt=async()=>local',context);const input=row.children[0].children[0];input.files=[context.local];await input.onchange();assert.equal(records.get('period'),context.local);await check('period','blob:local-art');
 console.log('PASS: all five phase mappings, local override, corrupt override fallback, unavailable storage fallback, missing default fallback, hidden and unknown phases, settings toggle, reset and replacement.');
})().catch(err=>{console.error(err);process.exit(1)});
