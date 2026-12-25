const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const storage=new Map([['mugen:v1','private diary']]),key='mugen:screen-lock:v1';
let now=10000000000;
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.value='';this.dataset={}}
 append(...args){this.children.push(...args)}
 replaceChildren(...args){this.children=args}
 setAttribute(name,value){this[name]=value}
 showModal(){this.open=true}
 close(){this.open=false}
}
function device(mugenPasskey){
 const events={},body=new Element('body'),gate=new Element('dialog'),root=new Element('section');
 body.dataset.curtain='on';
 const addEventListener=(name,handler)=>events[name]=handler;
 const document={body,hidden:false,getElementById:()=>gate,createElement:t=>new Element(t),addEventListener};
 let timer;
 const ctx=vm.createContext({mugenPasskey,AbortController,document,window:{addEventListener},crypto,TextEncoder,root,Date:{now:()=>now},
  setTimeout:(fn,time)=>{timer={fn,time}},clearTimeout:()=>timer=null,
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 vm.runInContext(src('home.js'),ctx);
 vm.runInContext(src('pin.js')+'\nmugenPin.mount(root)',ctx);
 const tree=n=>[n,...(n.children||[]).flatMap(tree)];
 const find=label=>tree(gate.open?gate:root).find(e=>e.textContent===label||e.placeholder===label||e.tag===label||e.className===label);
 return {body,gate,events,find,click:label=>find(label).onclick(),timer:()=>timer,
  enter:(label,value)=>find(label).value=value,
  submit:()=>find('form').onsubmit({preventDefault(){}}),
  background:hidden=>{document.hidden=hidden;events.visibilitychange()}};
}
(async()=>{
 const html=src('index.html');
 assert(html.includes('data-curtain="on"')&&html.indexOf('pin.js')<html.indexOf('app.js'));
 const a=device(),tab=device();
 assert(!a.body.dataset.curtain);
 a.click('Включить PIN');
 const reset=a.find('code').textContent;
 a.background(true);assert(a.body.dataset.background);
 a.background(false);assert(!a.body.dataset.background);assert.equal(a.find('code').textContent,reset);
 a.enter('Новый PIN','11223');a.enter('Повтори новый PIN','11223');await a.submit();
 assert(!storage.has(key));
 a.enter('Новый PIN','012345');await a.submit();assert(!storage.has(key));
 a.enter('Повтори новый PIN','012345');await a.submit();assert(!storage.has(key));
 a.find('form').children.filter(e=>e.tag==='label')[1].children[0].checked=true;
 await a.submit();
 assert(!a.gate.open);assert.equal(a.timer().time,300000);
 assert(!storage.get(key).includes(reset.replaceAll('-','')));
 assert.notEqual(JSON.parse(storage.get(key)).pin,'012345');
 tab.events.storage({key});assert(tab.gate.open);
 a.background(true);a.background(false);
 assert(a.gate.open&&a.body.dataset.curtain);
 a.gate.oncancel({preventDefault(){}});assert(a.gate.open);
 const b=device();
 for(let i=0;i<5;i++){b.enter('Текущий PIN','9999');await b.submit();assert(b.gate.open)}
 const c=device();
 c.enter('Текущий PIN','012345');await c.submit();assert(c.gate.open);
 now+=31000;await c.submit();assert(!c.gate.open&&!c.body.dataset.curtain);
 c.click('Настроить блокировку');
 c.enter('Текущий PIN','012345');c.enter('Новый PIN (по желанию)','1234');c.enter('Повтори новый PIN','1234');
 c.find('select').value='1';c.find('label').children[0].checked=false;
 await c.submit();assert.equal(c.timer().time,60000);
 c.background(true);assert(c.body.dataset.curtain);
 now+=3000;c.background(false);assert(!c.body.dataset.curtain&&!c.gate.open);
 c.background(true);now+=60000;c.background(false);assert(c.gate.open);
 c.enter('Текущий PIN','1234');await c.submit();
 c.timer().fn();assert(c.gate.open);
 c.enter('Текущий PIN','1234');await c.submit();
 const before=storage.get(key);
 c.click('Отключить PIN');c.enter('Текущий PIN','9876');await c.submit();
 assert(storage.has(key)&&c.gate.open);
 c.enter('Текущий PIN','1234');await c.submit();assert(!storage.has(key)&&!c.gate.open);
 storage.set(key,before);c.events.storage({key});
 c.enter('Текущий PIN','1234');await c.submit();
 c.click('Заблокировать сейчас');c.click('Не помню PIN');
 c.enter('Код сброса','bogus');await c.submit();assert(c.gate.open);
 c.enter('Код сброса',reset);await c.submit();
 assert(!c.gate.open&&!storage.has(key));assert.equal(storage.get('mugen:v1'),'private diary');
 storage.set(key,before);
 let release,check;
 const api={available:async()=>true,supported:()=>true,create:async()=>({id:'local'}),verify:()=>check()};
 const d=device(api),action='Face ID или ключ доступа';
 d.enter('Текущий PIN','1234');await d.submit();await new Promise(setImmediate);
 d.click(action);d.enter('Текущий PIN','9876');await d.submit();
 assert(!d.find('Создать ключ доступа'));
 d.enter('Текущий PIN','1234');await d.submit();
 await d.click('Создать ключ доступа');
 assert.equal(JSON.parse(storage.get(key)).passkey.id,'local');
 assert.equal(d.timer().time,60000);
 const e=device(api);
 check=async()=>{throw Error('Cancelled')};
 await e.click(action);assert(e.gate.open);
 e.enter('PIN','1234');await e.submit();assert(!e.gate.open);
 e.click('Заблокировать сейчас');
 check=()=>new Promise(r=>release=r);
 const attempt=e.click(action);
 e.background(true);e.background(false);release(true);await attempt;
 assert(e.gate.open);
 check=async()=>true;
 await e.click(action);assert(!e.gate.open&&!e.body.dataset.curtain);
 assert.equal(e.timer().time,60000);
 const fallback=device();
 assert(!fallback.find(action));
 fallback.enter('Текущий PIN','1234');await fallback.submit();
 fallback.click('Отключить ключ доступа');fallback.enter('Текущий PIN','1234');await fallback.submit();
 assert(!JSON.parse(storage.get(key)).passkey);
 assert.equal(storage.get('mugen:v1'),'private diary');
 storage.set(key,'broken');assert(device().body.dataset.curtain);
 console.log('PASS: offline PIN, reload, cooldown, timer, hiding, cross-tab, code reset and diary isolation');
})().catch(err=>{console.error(err);process.exit(1)});
