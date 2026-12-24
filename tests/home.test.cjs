const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class Node {constructor(tag){this.tagName=tag;this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){}};this.dataset={};this.attrs={};this.value='';this.textContent='';}append(...children){this.children.push(...children)}prepend(...children){this.children.unshift(...children)}replaceChildren(...children){this.children=children}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}reportValidity(){return true}addEventListener(){}get isConnected(){return true}showModal(){this.open=true}close(){this.open=false}}
const screen=new Node('main'),nav=new Node('nav'),meta=new Node('meta');
const doc={createElement:t=>new Node(t),createElementNS:(ns,t)=>{const n=new Node(t);n.namespaceURI=ns;return n},createTextNode:t=>({textContent:t}),querySelector:s=>s==='#screen'?screen:s==='#nav'?nav:meta,documentElement:new Node('html')};
const tree=(x)=>[x,...(x.children||[]).flatMap(tree)];
let store={onboardingComplete:true,lastStart:'2026-12-15',cycleLength:28,periodLength:5,theme:2,themeMode:'hybrid',backupReminderDays:7};
const day=new Date('2026-12-24T12:00:00');class FixedDate extends Date{constructor(...a){super(...(a.length?a:[day]))}static now(){return day.getTime()}}
const ctx=vm.createContext({document:doc,localStorage:{getItem:()=>JSON.stringify(store),setItem:(k,v)=>{store=JSON.parse(v)}},navigator:{},console,TextEncoder,TextDecoder,Date:FixedDate,crypto:globalThis.crypto,btoa,atob,confirm:()=>true,alert:()=>{},location:{reload(){}}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../home.js'),'utf8')+'\n'+fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx);
const calc=(d,t)=>JSON.parse(vm.runInContext('JSON.stringify(mugenCycle('+JSON.stringify(d)+','+JSON.stringify(t)+'))',ctx));
const adaptive=vm.runInContext("mugenForecast({forecastMode:'adaptive',lastStart:'2026-12-15',periodStarts:['2026-09-20','2026-10-18','2026-11-16'],cycleLength:30,periodLength:5},'2026-12-24')",ctx);assert.equal(adaptive.ready,true);assert.equal(adaptive.length,29);assert.equal(adaptive.range[0],'2027-01-12');assert.equal(adaptive.range[1],'2027-01-13');
const d={lastStart:'2024-02-28',cycleLength:28,periodLength:5};assert.equal(calc(d,'2024-03-01').day,3);assert.equal(calc({...d,lastStart:'2024-02-30'},'2024-03-01').day,null);assert.equal(calc(d,'2024-03-27').phase,'overdue');assert.equal(calc(d,'2024-03-13').phase,'ovulation');assert.equal(calc(d,'2024-03-18').phase,'luteal');assert.equal(calc({...d,cycleLength:null,periodLength:null},'2024-03-12').phase,'unknown');
assert.equal(tree(screen).find(n=>n.className==='home-day').textContent,'10');
for(const [phase,file] of [['start','sukuna'],['period','sukuna'],['follicular','gojo'],['ovulation','nobara'],['log','itadori']]){
 const icon=vm.runInContext('calendarIcon('+JSON.stringify(phase)+',"calendar-mark")',ctx),img=icon.children[0];
 assert.equal(icon.attrs['aria-hidden'],'true');assert.equal(img.tagName,'img');assert.equal(img.alt,'');
 assert.equal(img.src,'./assets/calendar/'+file+'.webp');img.onerror();assert.match(icon.innerHTML,/<svg /);
}
const megumi=vm.runInContext('calendarIcon("luteal","calendar-mark")',ctx);
assert.match(megumi.innerHTML,/<svg /);assert.equal(megumi.children.length,0);
vm.runInContext('show(1)',ctx);
assert(tree(screen).some(n=>n.className==='calendar-mark'&&n.children[0]?.src.endsWith('sukuna.webp')));
vm.runInContext('show(0)',ctx);

vm.runInContext('show(2)',ctx);tree(screen).find(n=>n.textContent==='Новая запись').onclick();const form=tree(screen).find(n=>n.tagName==='form'&&tree(n).some(x=>x.tagName==='textarea'));const selects=tree(form).filter(n=>n.tagName==='select');selects[0].value='Слабые';selects[1].value='Спокойное';selects[2].value='0';tree(form).find(n=>n.tagName==='textarea').value='Проверка';form.onsubmit({preventDefault(){}});assert.equal(store.entries['2026-12-24'].note,'Проверка');assert.equal(store.entries['2026-12-24'].pain,0);assert.equal(store.theme,2);assert.equal(store.backupReminderDays,7);
vm.runInContext('show(1)',ctx);const dayCell=tree(screen).find(n=>n.className?.startsWith('calendar-day')&&n.textContent==='24');assert(dayCell.attrs['aria-label'].includes('есть запись'));assert(dayCell.children.some(n=>n.className==='calendar-log'&&n.children[0].src.endsWith('itadori.webp')));dayCell.onclick();assert(tree(screen).find(n=>n.tagName==='dialog').open);assert.equal(tree(screen).find(n=>n.tagName==='textarea').value,'Проверка');tree(screen).find(n=>n.textContent==='Закрыть карточку').onclick();assert(!tree(screen).some(n=>n.tagName==='dialog'));
vm.runInContext('show(2)',ctx);tree(screen).find(n=>n.textContent==='Запись за сегодня').onclick();assert.equal(tree(screen).find(n=>n.tagName==='textarea').value,'Проверка');vm.runInContext('show(0)',ctx);assert(!tree(screen).some(n=>n.tagName==='textarea'));
const endField=()=>tree(screen).find(n=>n.className==='period-end-date');
endField().value='2026-12-18';tree(screen).find(n=>n.textContent==='Отметить окончание').onclick();
assert.equal(store.periodEnds['2026-12-15'],'2026-12-18');
vm.runInContext('show(0)',ctx);assert.equal(endField().value,'2026-12-18');
endField().value='2026-12-19';tree(screen).find(n=>n.textContent==='Изменить окончание').onclick();
assert.equal(store.periodEnds['2026-12-15'],'2026-12-19');
tree(screen).find(n=>n.textContent==='Удалить отметку окончания').onclick();
assert.equal(store.periodEnds['2026-12-15'],undefined);
const historyResult=vm.runInContext("mugenEditCycle({lastStart:'2026-12-24',periodStarts:['2026-12-19','2026-12-24'],periodEnds:{'2026-12-19':'2026-12-23'},entries:{'2026-12-24':{periodStart:true,note:'keep'}}},'2026-12-24',null,'','2026-12-24')",ctx);
assert.equal(historyResult.data.lastStart,'2026-12-19');assert.equal(historyResult.data.entries['2026-12-24'].note,'keep');assert.equal(historyResult.data.entries['2026-12-24'].periodStart,undefined);
let config=tree(screen).find(n=>n.tagName==='form'&&tree(n).some(x=>x.type==='date'));let fields=tree(config).filter(n=>n.tagName==='input');fields[1].value='30';config.onsubmit({preventDefault(){}});assert.equal(store.cycleLength,30);
tree(screen).find(n=>n.textContent==='Отметить начало сегодня').onclick();assert.equal(store.lastStart,'2026-12-24');assert.equal(store.entries['2026-12-24'].periodStart,true);assert.equal(store.entries['2026-12-24'].note,'Проверка');assert.equal(tree(screen).find(n=>n.className==='home-day').textContent,'1');vm.runInContext('show(4)',ctx);assert(tree(screen).some(n=>n.className==='backup-panel'));const symptomPanel=tree(screen).find(n=>n.className==='symptom-settings');assert(symptomPanel);tree(symptomPanel).find(n=>n.attrs?.['aria-label']==='Название нового симптома').value='Проверка каталога';tree(symptomPanel).find(n=>n.textContent==='+ Добавить').onclick();assert.equal(store.symptomCatalog.at(-1).name,'Проверка каталога');
(async()=>{const snapshot=JSON.stringify(store);let p=await vm.runInContext(`(async()=>{const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const key=await backupKey('test_password_only',salt);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(storage.read())));return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,encrypted))})()`,ctx);assert.equal(p,snapshot);store={};vm.runInContext('onboarding()',ctx);assert.equal(nav.hidden,true);console.log('PASS: date arithmetic, overdue, unknown, update settings, period start, daily log persistence, unchanged theme and backup reminder, encryption roundtrip including daily entry, onboarding access.');})().catch(err=>{console.error(err);process.exit(1)});
