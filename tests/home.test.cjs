const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class Node {constructor(tag){this.tagName=tag;this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){}};this.dataset={};this.attrs={};this.value='';this.textContent='';}append(...children){this.children.push(...children)}prepend(...children){this.children.unshift(...children)}replaceChildren(...children){this.children=children}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}reportValidity(){return true}addEventListener(){}get isConnected(){return true}showModal(){this.open=true}close(){this.open=false}}
const screen=new Node('main'),nav=new Node('nav'),meta=new Node('meta');
const doc={createElement:t=>new Node(t),createElementNS:(ns,t)=>{const n=new Node(t);n.namespaceURI=ns;return n},createTextNode:t=>({textContent:t}),querySelector:s=>s==='#screen'?screen:s==='#nav'?nav:meta,documentElement:new Node('html')};
const tree=(x)=>[x,...(x.children||[]).flatMap(tree)];
let store={onboardingComplete:true,lastStart:'2026-12-15',cycleLength:28,periodLength:5,theme:2,themeMode:'hybrid',backupReminderDays:7};
const day=new Date('2026-12-24T12:00:00');class FixedDate extends Date{constructor(...a){super(...(a.length?a:[day]))}static now(){return day.getTime()}}
const ctx=vm.createContext({document:doc,localStorage:{getItem:k=>k==='mugen:v1'?JSON.stringify(store):null,setItem:(k,v)=>{if(k==='mugen:v1')store=JSON.parse(v)}},navigator:{},console,TextEncoder,TextDecoder,Date:FixedDate,crypto:globalThis.crypto,btoa,atob,confirm:()=>true,alert:()=>{},location:{reload(){}}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../home.js'),'utf8')+'\n'+fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx);
const calc=(d,t)=>JSON.parse(vm.runInContext('JSON.stringify(mugenCycle('+JSON.stringify(d)+','+JSON.stringify(t)+'))',ctx));
const adaptive=vm.runInContext("mugenForecast({forecastMode:'adaptive',lastStart:'2026-12-15',periodStarts:['2026-09-20','2026-10-18','2026-11-16'],cycleLength:30,periodLength:5},'2026-12-24')",ctx);assert.equal(adaptive.ready,true);assert.equal(adaptive.length,29);assert.equal(adaptive.range[0],'2027-01-12');assert.equal(adaptive.range[1],'2027-01-13');
const d={lastStart:'2024-02-28',cycleLength:28,periodLength:5};assert.equal(calc(d,'2024-03-01').day,3);assert.equal(calc({...d,lastStart:'2024-02-30'},'2024-03-01').day,null);assert.equal(calc(d,'2024-03-27').phase,'overdue');assert.equal(calc(d,'2024-03-13').phase,'ovulation');assert.equal(calc(d,'2024-03-18').phase,'luteal');assert.equal(calc({...d,cycleLength:null,periodLength:null},'2024-03-12').phase,'unknown');
assert.equal(tree(screen).find(n=>n.className==='home-day').textContent,'10');
const homeNode=cls=>tree(screen).find(n=>n.className===cls);
const quick=name=>tree(screen).find(n=>n.className==='today-mood'&&n.attrs['aria-label']===name);
assert.equal(homeNode('today-next').textContent,'До месячных ≈ 19 дней');
assert(tree(screen).some(n=>n.textContent==='Возможная овуляция'));
assert.equal(tree(screen).filter(n=>n.className==='today-mood').length,5);
function openDiaryRecord(){
 const item=tree(screen).find(n=>n.className==='diary-entry');
 item.open=true;item.ontoggle();
 assert.equal(item.ontoggle,null);
 assert.equal(tree(item).filter(n=>n.className==='diary-body').length,1);
}
// Switching sections starts at the top. Reselecting the current tab keeps the draft.
{
 const scrolls=[];
 ctx.scrollTo=(x,y)=>scrolls.push([x,y]);
 for(const index of [1,3,4,0,2]){
  nav.children[index].onclick();
  assert.equal(nav.children[index].attrs['aria-current'],'page');
  assert.equal(nav.children.filter(b=>b.attrs['aria-current']==='page').length,1);
  assert.equal(tree(screen).filter(n=>n.tagName==='h1').length,1);
 }
 tree(screen).find(n=>n.textContent==='Новая запись').onclick();
 const field=tree(screen).find(n=>n.tagName==='textarea');
 field.value='Черновик';
 nav.children[2].onclick();
 assert.equal(tree(screen).find(n=>n.tagName==='textarea'),field);
 assert.equal(field.value,'Черновик');
 assert.deepEqual(scrolls,Array(6).fill([0,0]));
 delete ctx.scrollTo;
 vm.runInContext('diaryEditing=null;show(0)',ctx);
}
const beforeQuick=structuredClone(store),dateKey='2026-12-24';
const previous={note:'Тест',symptoms:['Боль'],periodStart:true,pain:3,flow:'Средние',favorite:true,tags:['день'],observations:{a:'x'}};
store.entries={[dateKey]:previous};
quick('Хорошее').onclick();
assert.equal(quick('Хорошее').attrs['aria-pressed'],'true');
const {mood,updatedAt,...rest}=store.entries[dateKey];
assert.equal(mood,'Хорошее');assert(updatedAt);assert.deepEqual(rest,previous);
const writeQuick=ctx.localStorage.setItem;
ctx.localStorage.setItem=()=>{throw Error('quota')};
quick('Грустное').onclick();
assert.equal(quick('Хорошее').attrs['aria-pressed'],'true');
assert.match(homeNode('today-status').textContent,/Не удалось/);
ctx.localStorage.setItem=writeQuick;
store.moodCatalog=[{name:'Хорошее',hidden:true},{name:'Мечтательное',icon:'♡',color:'#9cbcff'}];
vm.runInContext('show(0)',ctx);
assert(!quick('Хорошее'));
quick('Мечтательное').onclick();
assert.equal(store.entries[dateKey].mood,'Мечтательное');
homeNode('today-link').onclick();
assert.equal(tree(screen).find(n=>n.tagName==='textarea').value,'Тест');
for(const theme of [0,1,2,3,4,5,6]){
 store={theme,onboardingComplete:true};
 vm.runInContext('show(0)',ctx);
 assert.equal(homeNode('home-day').textContent,'—');
 assert(!tree(screen).some(n=>n.textContent==='Возможная овуляция'));
 assert(homeNode('today-symbol'));
 if(theme===6){
  const blade=homeNode('today-katana');
  assert.equal(blade.src,'./assets/love-katana.webp');
  blade.onerror();
  assert.equal(homeNode('today-symbol').children[0],'愛');
 }
 if(theme===4){
  const fist=homeNode('today-fist');
  assert.equal(fist.src,'./assets/fist.webp');
  fist.onerror();
  assert.equal(homeNode('today-fist').children[0].src,'./assets/calendar/itadori.webp');
 }
 assert(!homeNode('day-art-slot'));
 store={...beforeQuick,theme,lastStart:dateKey};
 vm.runInContext('show(0)',ctx);
 assert(homeNode('day-art-slot'));
 assert.equal(homeNode('home-day').textContent,'1');
}
store={...beforeQuick,dayArtEnabled:false,lastStart:'2026-10-01'};
vm.runInContext('show(0)',ctx);
assert(!homeNode('day-art-slot'));assert.match(homeNode('today-next').textContent,/Прогноз был/);
store=beforeQuick;
vm.runInContext('diaryEditing=null;show(0)',ctx);
for(const [phase,file] of [['start','sukuna'],['period','sukuna'],['follicular','gojo'],['ovulation','love-katana'],['log','itadori']]){
 const icon=vm.runInContext('calendarIcon('+JSON.stringify(phase)+',"calendar-mark")',ctx),img=icon.children[0];
 assert.equal(icon.attrs['aria-hidden'],'true');assert.equal(img.tagName,'img');assert.equal(img.alt,'');
 assert.equal(img.src,phase==='ovulation'?'./assets/love-katana.webp':'./assets/calendar/'+file+'.webp');img.onerror();assert.match(icon.innerHTML,/<svg /);
}
const megumi=vm.runInContext('calendarIcon("luteal","calendar-mark")',ctx);
assert.match(megumi.innerHTML,/<svg /);assert.equal(megumi.children.length,0);
vm.runInContext('show(1)',ctx);
assert(tree(screen).some(n=>n.className==='calendar-mark'&&n.children[0]?.src.endsWith('sukuna.webp')));
{
 const cell=n=>tree(screen).find(el=>el.className?.startsWith('calendar-day')&&el.textContent===String(n));
 const click=label=>tree(screen).find(el=>el.textContent===label).onclick();
 assert.equal(cell(24).attrs['aria-current'],'date');
 const original=store;
 const past=['2026-09-24','2026-10-24','2026-11-24'];
 store={...original,periodStarts:past.map(day=>day.slice(0,8)+'15'),
  entries:Object.fromEntries(past.map(day=>[day,{updatedAt:day,mood:'Спокойное'}]))};
 vm.runInContext('calendarToday()',ctx);
 const patterns=()=>tree(screen).find(el=>el.className==='calendar-patterns');
 assert(patterns().open);
 assert(tree(patterns()).some(el=>el.textContent==='3 из 3'));
 cell(23).onclick();
 assert(!patterns().open);
 assert(!tree(screen).some(el=>el.textContent==='3 из 3'));
 store=original;
 vm.runInContext('calendarToday()',ctx);
 assert.equal(cell(24).dataset.phase,'follicular');
 assert(tree(screen).some(el=>el.textContent==='Фолликулярная фаза'));
 cell(15).onclick();
 assert.equal(cell(24).attrs['aria-pressed'],'false');
 assert.equal(cell(15).attrs['aria-pressed'],'true');
 assert(cell(15).className.includes('actual'));
 assert(tree(screen).some(el=>el.textContent==='Начало менструации'));
 assert(tree(screen).some(el=>el.textContent==='Добавить запись'));
 assert(!tree(screen).some(el=>el.className==='calendar-entry'));
 cell(26).onclick();
 assert(!tree(screen).some(el=>el.className==='calendar-open'||el.className==='calendar-entry'));
 assert(tree(screen).some(el=>el.textContent==='Будущая дата · только прогноз'));
 const handlers={};
 ctx.touchGrid={addEventListener:(name,fn)=>handlers[name]=fn};
 vm.runInContext('calendarSwipe(touchGrid,n=>{globalThis.direction=n})',ctx);
 for(const [x,y,expected] of [[100,220,undefined],[110,105,undefined],[40,105,1],[220,105,-1]]){
  handlers.touchstart({touches:[{clientX:140,clientY:100}]});
  handlers.touchend({touches:[],changedTouches:[{clientX:x,clientY:y}]});
  assert.equal(ctx.direction,expected);
 }
 const finger={clientX:140,clientY:100};
 handlers.touchstart({touches:[finger]});
 handlers.touchcancel();
 handlers.touchend({touches:[],changedTouches:[{clientX:20,clientY:100}]});
 assert.equal(ctx.direction,-1);
 handlers.touchstart({touches:[finger,finger]});
 handlers.touchend({touches:[],changedTouches:[{clientX:20,clientY:100}]});
 assert.equal(ctx.direction,-1);
 click('›');
 assert(tree(screen).some(el=>el.attrs?.['aria-live']==='polite'&&el.textContent==='Январь 2027'));
 assert.equal(vm.runInContext('calendarFocus',ctx),'2027-01-01');
 assert(!tree(screen).some(el=>el.textContent==='Начало менструации'));
 click('‹');
 assert.equal(cell(24).attrs['aria-pressed'],'true');
 click('‹');
 assert.equal(cell(31),undefined);
 click('Сегодня');
 assert.equal(vm.runInContext('calendarFocus',ctx),'2026-12-24');
}
vm.runInContext('show(0)',ctx);

vm.runInContext('show(2)',ctx);tree(screen).find(n=>n.textContent==='Новая запись').onclick();const form=tree(screen).find(n=>n.tagName==='form'&&tree(n).some(x=>x.tagName==='textarea'));const selects=tree(form).filter(n=>n.tagName==='select');selects[0].value='Слабые';selects[1].value='0';tree(form).find(n=>n.attrs?.['aria-label']==='Спокойное').onclick();tree(form).find(n=>n.tagName==='textarea').value='Проверка';form.onsubmit({preventDefault(){}});assert.equal(store.entries['2026-12-24'].note,'Проверка');assert.equal(store.entries['2026-12-24'].pain,0);assert.equal(store.entries['2026-12-24'].mood,'Спокойное');assert.equal(store.theme,2);assert.equal(store.backupReminderDays,7);
vm.runInContext('show(1)',ctx);const dayCell=tree(screen).find(n=>n.className?.startsWith('calendar-day')&&n.textContent==='24');assert(dayCell.attrs['aria-label'].includes('есть запись'));assert(dayCell.children.some(n=>n.className==='calendar-log'&&n.children[0].src.endsWith('itadori.webp')));dayCell.onclick();
assert.equal(dayCell.attrs['aria-pressed'],'true');
assert.equal(dayCell.dataset.logged,'true');
assert(!tree(screen).some(n=>n.tagName==='dialog'));
assert(tree(screen).some(n=>n.textContent==='10-й день цикла'));
{
 const preview=()=>tree(screen).find(n=>n.className==='calendar-entry');
 const has=text=>tree(preview()).some(n=>n.textContent===text);
 for(const text of ['Спокойное','Слабые','0/10','Проверка'])assert(has(text),text);
 const before=store;
 const pick=n=>tree(screen).find(el=>el.className?.startsWith('calendar-day')&&el.textContent===String(n)).onclick();
 const click=text=>tree(screen).find(el=>el.textContent===text).onclick();
 pick(23);
 assert(!preview());
 click('Добавить запись');
 const dialog=tree(screen).find(el=>el.tagName==='dialog');
 const chip=tree(tree(dialog).find(el=>el.className==='symptom-chips')).find(el=>el.className==='day-chip');
 chip.onclick();
 const note='<b>Только текст</b>\n'+'Я'.repeat(150);
 tree(dialog).find(el=>el.tagName==='textarea').value=note;
 tree(dialog).find(el=>el.tagName==='form').onsubmit({preventDefault(){}});
 assert.equal(store.entries['2026-12-23'].note,note);
 assert.equal(store.entries['2026-12-24'].note,'Проверка');
 assert(has(chip.textContent)&&has(note));
 assert(tree(preview()).some(el=>el.className==='calendar-note'&&!el.open));
 assert(!has('Боль'));
 click('Изменить запись');
 const edit=tree(screen).find(el=>el.tagName==='dialog');
 tree(edit).find(el=>el.tagName==='textarea').value='Исправлено';
 tree(edit).find(el=>el.tagName==='form').onsubmit({preventDefault(){}});
 assert(has('Исправлено')&&!has(note));
 pick(26);
 assert(!preview());
 store=before;
 vm.runInContext('calendarToday()',ctx);
 assert(has('Проверка'));
}
tree(screen).find(n=>n.textContent==='Изменить запись').onclick();assert(tree(screen).find(n=>n.tagName==='dialog').open);assert.equal(tree(screen).find(n=>n.tagName==='textarea').value,'Проверка');tree(screen).find(n=>n.textContent==='Закрыть карточку').onclick();assert(!tree(screen).some(n=>n.tagName==='dialog'));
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
tree(screen).find(n=>n.textContent==='Отметить начало месячных').onclick();assert.equal(store.lastStart,'2026-12-24');assert.equal(store.entries['2026-12-24'].periodStart,true);assert.equal(store.entries['2026-12-24'].note,'Проверка');assert.equal(tree(screen).find(n=>n.className==='home-day').textContent,'1');vm.runInContext('show(4)',ctx);assert(tree(screen).some(n=>n.className==='backup-panel'));const symptomPanel=tree(screen).find(n=>n.className==='symptom-settings');assert(symptomPanel);tree(symptomPanel).find(n=>n.attrs?.['aria-label']==='Название нового симптома').value='Проверка каталога';tree(symptomPanel).find(n=>n.textContent==='+ Добавить').onclick();assert.equal(store.symptomCatalog.at(-1).name,'Проверка каталога');const moodPanel=tree(screen).find(n=>n.className==='mood-settings');assert(moodPanel);tree(moodPanel).find(n=>n.attrs?.['aria-label']==='Название нового настроения').value='Вдохновение';tree(moodPanel).find(n=>n.textContent==='+ Добавить настроение').onclick();assert.equal(store.moodCatalog.at(-1).name,'Вдохновение');
vm.runInContext('diaryEditing=null;show(2)',ctx);tree(screen).find(n=>n.textContent==='Запись за сегодня').onclick();tree(screen).find(n=>n.attrs?.['aria-label']==='Вдохновение').onclick();tree(screen).find(n=>n.tagName==='form').onsubmit({preventDefault(){}});assert.equal(store.entries['2026-12-24'].mood,'Вдохновение');
let filter=tree(screen).find(n=>n.attrs?.['aria-label']==='Любое настроение');assert(filter.children.some(n=>n.value==='Вдохновение'));filter.value='Вдохновение';filter.onchange();assert(tree(screen).some(n=>n.className==='mood-text'&&n.textContent==='Вдохновение'));
vm.runInContext('show(4)',ctx);tree(screen).find(n=>n.attrs?.['aria-label']==='Скрыть настроение: Вдохновение').onclick();vm.runInContext('show(2)',ctx);filter=tree(screen).find(n=>n.attrs?.['aria-label']==='Любое настроение');assert.equal(filter.value,'Вдохновение');assert(filter.children.some(n=>n.value==='Вдохновение'));assert(tree(screen).some(n=>n.className==='mood-text'&&n.textContent==='Вдохновение'));
vm.runInContext('statsTab=3;show(3)',ctx);assert(tree(screen).some(n=>n.className==='mood-text'&&n.textContent==='Вдохновение'));assert(tree(screen).some(n=>n.attrs?.['aria-label']==='Вдохновение: 1'&&n.value===1));
vm.runInContext('show(4)',ctx);const categories=tree(screen).find(n=>n.className==='category-settings');assert(categories);tree(categories).find(n=>n.attrs?.['aria-label']==='Включить категорию: Сон').onclick();
tree(categories).find(n=>n.attrs?.['aria-label']==='Название новой категории').value='Прогулка';tree(categories).find(n=>n.attrs?.['aria-label']==='Варианты ответа').value='Была\nНе была';tree(categories).find(n=>n.textContent==='Добавить категорию').onclick();assert.equal(store.categoryCatalog.at(-1).name,'Прогулка');
vm.runInContext('diaryEditing=null;show(2)',ctx);tree(screen).find(n=>n.textContent==='Запись за сегодня').onclick();tree(screen).find(n=>n.attrs?.['aria-label']==='Сон: Хороший').onclick();tree(screen).find(n=>n.attrs?.['aria-label']==='Прогулка: Была').onclick();tree(screen).find(n=>n.tagName==='form').onsubmit({preventDefault(){}});assert.deepEqual(store.entries['2026-12-24'].observations,[{category:'Сон',value:'Хороший'},{category:'Прогулка',value:'Была'}]);
openDiaryRecord();assert(tree(screen).some(n=>n.className==='observation-value'&&n.textContent==='Была'));let search=tree(screen).find(n=>n.attrs?.['aria-label']==='Поиск по записям');search.value='прогулка';search.oninput();openDiaryRecord();assert(tree(screen).some(n=>n.className==='observation-value'&&n.textContent==='Была'));search.value='нет такого';search.oninput();assert(tree(screen).some(n=>n.textContent==='Записей не найдено.'));search.value='';search.oninput();
vm.runInContext('show(4)',ctx);tree(screen).find(n=>n.attrs?.['aria-label']==='Скрыть категорию: Прогулка').onclick();vm.runInContext('statsTab=4;show(3)',ctx);assert(tree(screen).some(n=>n.attrs?.['aria-label']==='Прогулка: Была — 1'&&n.value===1));assert(tree(screen).some(n=>n.attrs?.['aria-label']==='Сон: Хороший — 1'&&n.value===1));
vm.runInContext('show(1)',ctx);tree(screen).find(n=>n.className?.startsWith('calendar-day')&&n.textContent==='24').onclick();tree(screen).find(n=>n.textContent==='Изменить запись').onclick();assert.equal(tree(screen).find(n=>n.attrs?.['aria-label']==='Прогулка: Была').attrs['aria-pressed'],'true');assert.equal(tree(screen).find(n=>n.attrs?.['aria-label']==='Сон: Хороший').attrs['aria-pressed'],'true');


{
 const before=store;
 const run=code=>vm.runInContext(code,ctx);
 const all=cls=>tree(screen).filter(n=>n.className===cls);
 const byLabel=label=>tree(screen).find(n=>n.attrs?.['aria-label']===label);
 const click=label=>tree(screen).find(n=>n.textContent===label).onclick();
 const change=(label,value)=>{const el=byLabel(label);el.value=value;el.onchange()};
 store={...before,lastStart:'2026-12-15',periodStarts:[],entries:{
  '2026-12-25':{updatedAt:1,note:'future'},
  '2026-12-15':{updatedAt:1,periodStart:true,note:'текст',symptoms:['Усталость'],mood:'Хорошее',tags:['отдых']},
  '2026-12-20':{updatedAt:2,symptoms:['Усталость'],pain:0},
  '2026-11-02':{updatedAt:3,symptoms:['Свой симптом'],favorite:true},
  '2026-10-01':{periodStart:true}
 }};
 const snapshot=JSON.stringify(store);
 run("diaryEditing=null;diaryMood='';diaryTab='records';show(2)");
 assert.deepEqual(all('diary-month-title').map(n=>n.textContent),['Декабрь 2026','Ноябрь 2026']);
 assert.equal(all('diary-entry').length,3);
 assert.equal(all('diary-body').length,0);
 openDiaryRecord();
 assert.equal(all('diary-cover')[1].dataset.phase,'period');
 assert.equal(all('diary-start').length,1);
 assert.equal(all('diary-highlight')[0].textContent,'Без боли');
 assert(all('diary-filters')[0].hidden);
 byLabel('Фильтры').onclick();
 assert(!all('diary-filters')[0].hidden);
 change('С даты','2026-12-15');
 change('По дату','2026-12-20');
 change('Все симптомы','Усталость');
 assert.equal(all('diary-entry').length,2);
 change('Любое настроение','Хорошее');
 change('Все теги','отдых');
 assert.equal(all('diary-entry').length,1);
 change('По дату','2026-12-14');
 assert.equal(all('diary-entry').length,0);
 assert(tree(screen).some(n=>n.textContent.startsWith('Начальная дата позже')));
 click('Сбросить фильтры');
 change('Все симптомы','Свой симптом');
 click('Избранное');
 assert.equal(all('diary-entry').length,1);
 click('Сбросить фильтры');
 assert.equal(JSON.stringify(store),snapshot);
 click('Теги');click('отдых · 1');
 openDiaryRecord();byLabel('В избранное').onclick();
 assert.equal(store.entries['2026-12-15'].favorite,true);
 openDiaryRecord();click('Изменить');
 assert.equal(tree(screen).find(n=>n.tagName==='textarea').value,'текст');
 click('Назад к записям');
 openDiaryRecord();click('Удалить');
 assert.deepEqual(store.entries['2026-12-15'],{periodStart:true});
 assert.equal(all('diary-entry').length,2);
 store=before;
 run("diaryEditing=null;show(0)");
}
{
 const before=store,run=code=>vm.runInContext(code,ctx);
 const all=cls=>tree(screen).filter(n=>n.className===cls);
 const click=label=>tree(screen).find(n=>n.textContent===label).onclick();
 const stats=(months,today,offset=0)=>JSON.parse(run("JSON.stringify(mugenStatistics(storage.read(),"+months+",'"+today+"',"+offset+"))"));
 const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
 store={onboardingComplete:true,periodStarts:['2026-08-03','2026-09-01','2026-09-30','2026-10-28','2026-11-26','2026-12-23'],lastStart:'2026-12-23',
  periodEnds:{'2026-11-26':'2026-11-30'},entries:{
   '2026-09-24':{updatedAt:1,mood:'Обычное'},
   '2026-09-25':{updatedAt:1,pain:0,symptoms:['Усталость','Усталость']},
   '2026-12-24':{updatedAt:1,pain:4,mood:'Хорошее'},
   '2026-12-25':{updatedAt:1,pain:8,periodStart:true}
  }};
 const snapshot=JSON.stringify(store);
 const s=stats(3,'2026-12-24'),prev=stats(3,'2026-12-24',1);
 assert.equal(iso(s.begin),'2026-09-25');
 assert.equal(prev.end,s.begin-1);
 assert.equal(prev.mean,29);
 assert.equal(s.mean,28.25);
 assert.equal(s.periodMean,5);
 assert.equal(s.rows.length,2);
 assert.equal(prev.rows.length,1);
 assert.equal(s.pain,2);
 assert.deepEqual(s.symptoms,[['Усталость',1]]);
 assert.equal(iso(stats(1,'2024-03-31').begin),'2024-03-01');
 assert.equal(iso(stats(1,'2024-03-31',1).begin),'2024-02-01');
 assert.equal(iso(stats(6,'2026-01-03').begin),'2025-07-04');
 run("statsTab=0;statsMonths=3;show(3)");
 const points=all('cycle-point');
 assert.equal(points.length,4);
 assert.equal(points[3].attrs['aria-pressed'],'true');
 points[0].onclick();
 assert.equal(points[3].attrs['aria-pressed'],'false');
 assert.equal(all('cycle-readout')[0].textContent,points[0].attrs['aria-label']);
 assert.match(points[0].attrs['aria-label'],/29 сент/);
 click('1 месяц');
 assert.equal(all('cycle-point').length,2);
 click('6 месяцев');
 assert.equal(all('cycle-point').length,5);
 click('Длина циклов');
 assert.equal(run('statsTab'),1);
 click('Сравнение');
 const picks=tree(all('compare-pickers')[0]).filter(n=>n.tagName==='select');
 assert.deepEqual(picks.map(n=>n.value),['4','5']);
 assert(picks[0].children[0].disabled);
 const tableHas=t=>tree(all('compare-table')[0]).some(n=>n.textContent===t);
 assert(tableHas('2-й день')&&tableHas('5 дн.')&&tableHas('4/10'));
 assert.equal(all('compare-day').length,27);
 all('compare-day')[1].onclick();
 const reading=t=>tree(all('compare-readout')[0]).some(n=>n.textContent.includes(t));
 assert(reading('4/10')&&reading('Нет отметки'));
 tree(all('compare-fold')[0]).find(n=>n.textContent==='Настроение').onclick();
 assert(reading('Хорошее'));
 all('compare-day')[2].onclick();
 assert(reading('День ещё не наступил'));
 picks[0].value='1';picks[0].onchange();
 assert(tableHas('0/10'));
 assert.equal(all('compare-symptom').length,1);
 assert.equal(all('compare-symptom')[0].children[1].textContent,'А 1');
 assert.equal(all('compare-symptom')[0].children[2].textContent,'Б —');
 picks[1].value='2';picks[1].onchange();
 assert(!tableHas('2-й день'));
 assert.equal(all('compare-day').length,29);
 click('Симптомы');
 assert(tree(screen).some(n=>n.dataset?.phase==='ovulation'));
 assert.equal(JSON.stringify(store),snapshot);
 store={onboardingComplete:true,dayArtEnabled:false,periodStarts:['2026-11-01','2026-12-01']};
 run('statsTab=0;show(3)');
 assert.equal(all('cycle-point').length,1);
 assert.equal(all('day-art-slot').length,0);
 assert.equal(all('stats-fist').length,0);
 store={onboardingComplete:true};
 run('show(3)');
 assert.equal(all('cycle-point').length,0);
 assert.equal(all('stats-value')[0].textContent,'—');
 click('Сравнение');
 assert.equal(all('compare-pickers').length,0);
 assert(tree(screen).some(n=>n.textContent?.includes('нужны две даты')));
 run('statsTab=0');
 store=before;
 run('statsMonths=3;show(0)');
}
{
 const saved=store,root=doc.documentElement;
 const colors={},original=root.style.setProperty;
 root.style.setProperty=(name,value)=>colors[name]=value;
 const run=code=>vm.runInContext(code,ctx);
 const pick=()=>tree(screen).find(n=>n.attrs?.['aria-label']==='Режим оформления');
 store={onboardingComplete:true,theme:2,themeMode:'hybrid',lastStart:'2026-12-24',cycleLength:28,periodLength:5};
 run('selected=2;apply();show(4)');
 const accent=colors['--accent'],base=colors['--base'];
 assert.equal(root.dataset.phaseAccent,'off');
 const mode=pick();
 mode.value='dynamic';mode.onchange();
 assert.equal(colors['--accent'],'#f695a9');
 assert.equal(root.dataset.phaseAccent,'on');
 assert.equal(store.theme,2);
 for(const [elapsed,phase] of [[0,'start'],[2,'period'],[6,'follicular'],[12,'ovulation'],[23,'luteal'],[30,'overdue']]){
  store.lastStart=run('mugenDate(mugenOrdinal(mugenDay())-'+elapsed+')');
  run('show(0)');
  assert.equal(colors['--accent'],run('mugenPhaseInfo.'+phase+'[2]'));
  assert.equal(root.dataset.shadows,'on');
  assert.equal(colors['--base'],base);
 }
 store.lastStart='';run('show(0)');
 assert.equal(colors['--accent'],accent);
 assert.equal(root.dataset.phaseAccent,'off');
 store.lastStart='2026-12-24';run('show(4)');
 const control=pick(),write=ctx.localStorage.setItem;
 ctx.localStorage.setItem=()=>{throw Error('quota')};
 control.value='fixed';control.onchange();
 assert.equal(control.value,'dynamic');
 assert.equal(colors['--accent'],'#f695a9');
 ctx.localStorage.setItem=write;
 for(const id of ['fixed','hybrid']){
  control.value=id;control.onchange();
  assert.equal(colors['--accent'],accent);
  assert.equal(root.dataset.phaseAccent,'off');
 }
 root.style.setProperty=original;store=saved;
 run('selected=storage.read().theme;apply();show(0)');
}
{
 const before=store;
 store={...before,theme:2,themeMode:'hybrid'};
 const render=()=>vm.runInContext('selected=storage.read().theme;show(4)',ctx);
 const byClass=cls=>tree(screen).find(n=>n.className===cls);
 const byName=label=>tree(screen).find(n=>n.attrs?.['aria-label']===label);
 render();
 const about=tree(screen).find(n=>n.className==='settings-fold'&&n.children[0].textContent==='О приложении');
 assert(about&&!about.open);
 const original=JSON.stringify(store);
 about.open=true;about.ontoggle();
 const contents=tree(about);
 for(const title of ['История обновлений','Конфиденциальность','Благодарности']){
  assert(contents.some(n=>n.tagName==='summary'&&n.textContent===title));
 }
 assert(contents.some(n=>n.textContent==='Версия 1.0.1'));
 assert.equal(byClass('about-logo').src,'./icon.svg');
 assert.equal(byClass('about-dedication').textContent,'Создано с любовью для тебя.');
 assert(contents.some(n=>n.textContent==='Даже бесконечность имеет начало. ∞'));
 assert(byName('Секрет логотипа MUGEN'));
 assert(!contents.some(n=>n.tagName==='input'||n.tagName==='form'));
 render();
 const restored=tree(screen).find(n=>n.className==='settings-fold'&&n.children[0].textContent==='О приложении');
 assert(restored.open);
 restored.open=false;restored.ontoggle();
 assert.equal(JSON.stringify(store),original);
 const gallery=byClass('theme-gallery');
 assert.equal(gallery.children[2].children[0].src,'./assets/day-art/nobara.webp');
 assert.equal(ctx.mugenAvatarURL('nobara'),'./assets/yuta-rika.webp');
 assert.equal(ctx.mugenAvatarURL('yuta'),'./assets/yuta-rika.webp');
 assert.equal(vm.runInContext('mugenAvatars.some(([key])=>key==="nobara")',ctx),false);
 assert.deepEqual(gallery.children.map(n=>n.dataset.character),['gojo','megumi','nobara','sukuna','itadori']);
 assert.equal(byClass('theme-extra').children.length,2);
 assert.equal(byName('Десять теней').attrs['aria-pressed'],'true');
 assert.equal(byName('Чёрная вспышка').children[0].src,'./assets/calendar/itadori.webp');
 const diary=tree(screen).find(n=>n.className==='settings-fold'&&n.children[0].textContent==='Дневник');
 for(const name of ['Симптомы','Настроения','Категории'])assert(tree(diary).some(n=>n.tagName==='summary'&&n.textContent===name));
 for(const [id,title] of ['Бесконечность','Зловещее святилище','Десять теней','Резонанс','Чёрная вспышка','Нейтральная','Истинная взаимная любовь'].entries()){
  byName(title).onclick();
  assert.equal(store.theme,id);
  assert.equal(byName(title).attrs['aria-pressed'],'true');
  assert.equal(tree(screen).filter(n=>n.className==='theme-tile'&&n.attrs['aria-pressed']==='true').length,1);
 }
 const mode=byName('Режим оформления');
 mode.value='fixed';mode.onchange();
 assert.deepEqual(store,{...before,theme:6,themeMode:'fixed'});
 render();
 assert.equal(byName('Режим оформления').value,'fixed');
 assert.equal(byName('Истинная взаимная любовь').attrs['aria-pressed'],'true');
 const write=ctx.localStorage.setItem;
 ctx.localStorage.setItem=()=>{throw Error('quota')};
 byName('Бесконечность').onclick();
 assert.equal(store.theme,6);
 assert.equal(byName('Истинная взаимная любовь').attrs['aria-pressed'],'true');
 assert.match(byClass('theme-message').textContent,/Не удалось/);
 ctx.localStorage.setItem=write;
 store=before;
 vm.runInContext('selected=storage.read().theme;apply();show(0)',ctx);
}
{
 const before=store,local=ctx.localStorage,values=new Map();
 ctx.localStorage={
  getItem:key=>values.has(key)?values.get(key):local.getItem(key),
  setItem:(key,value)=>key==='mugen:v1'?local.setItem(key,value):values.set(key,value)
 };
 const root=doc.documentElement;
 const render=()=>vm.runInContext('selected=storage.read().theme;apply();show(4)',ctx);
 const control=()=>tree(screen).find(n=>n.attrs?.['aria-label']==='Энергосбережение');
 const tile=name=>tree(screen).find(n=>n.attrs?.['aria-label']===name);
 store={...before,theme:0,appearance:{motion:'off',glow:'low'}};
 const original=JSON.stringify(store);
 render();
 assert.equal(root.dataset.infinity,'on');
 assert.equal(root.dataset.motion,'off');
 assert.equal(root.dataset.glow,'low');
 assert.equal(control().checked,false);
 const power=control();
 power.checked=true;power.onchange();
 assert.equal(root.dataset.infinityPower,'save');
 assert.equal(JSON.stringify(store),original);
 render();
 assert.equal(control().checked,true);
 for(const name of ['Зловещее святилище','Десять теней','Резонанс','Чёрная вспышка','Нейтральная','Истинная взаимная любовь']){
  tile(name).onclick();assert.equal(root.dataset.infinity,'off');
  assert.equal(root.dataset.shrine,name==='Зловещее святилище'?'on':'off');
  assert.equal(root.dataset.shadows,name==='Десять теней'?'on':'off');
  assert.equal(root.dataset.resonance,name==='Резонанс'?'on':'off');
  assert.equal(root.dataset.flash,name==='Чёрная вспышка'?'on':'off');
  assert.equal(root.dataset.love,name==='Истинная взаимная любовь'?'on':'off');
 }
 tile('Бесконечность').onclick();
 assert.equal(root.dataset.infinity,'on');
 assert.equal(root.dataset.infinityPower,'save');
 const write=ctx.localStorage.setItem;
 ctx.localStorage.setItem=()=>{throw Error('quota')};
 control().checked=false;control().onchange();
 assert.equal(control().checked,true);
 assert.equal(root.dataset.infinityPower,'save');
 ctx.localStorage.setItem=write;
 control().checked=false;control().onchange();
 assert.equal(root.dataset.infinityPower,'normal');
 assert.equal(JSON.stringify(store),original);
 ctx.localStorage=local;store=before;
 vm.runInContext('selected=storage.read().theme;apply();show(0)',ctx);
}
// A second tab can update a day while the editor is still open.
{
 const savedStore=store;store=structuredClone(store);
 const date='2026-12-24';
 store.entries={[date]:{updatedAt:'2026-12-24T11:00:00Z',note:'old'}};
 const edit=()=>{
  vm.runInContext("diaryEditing='2026-12-24';show(2)",ctx);
  return tree(screen).find(n=>n.tagName==='form');
 };
 for(const selector of ['mood-chip','day-chip','category-choice']){
  const editor=edit();
  const chip=tree(editor).find(n=>selector==='day-chip'?n.textContent==='Усталость':n.className?.split(' ').includes(selector));
  assert(chip);
  chip.onclick();
  assert.equal(vm.runInContext('mugenEditing',ctx),true,selector);
 }
 const editor=edit(),draft=tree(editor).find(n=>n.tagName==='textarea');
 draft.value='draft';
 store.entries[date].note='newer';
 editor.onsubmit({preventDefault(){}});
 assert.equal(store.entries[date].note,'newer');
 assert.equal(draft.value,'draft');
 assert(tree(editor).some(n=>n.textContent.includes('Запись изменилась')));
 vm.runInContext('diaryEditing=null;show(2)',ctx);
 openDiaryRecord();
 const remove=tree(screen).find(n=>n.textContent==='Удалить');
 store.entries[date].note='latest';
 remove.onclick();
 assert.equal(store.entries[date].note,'latest');
 const nextEdit=edit();
 const write=ctx.localStorage.setItem;
 ctx.localStorage.setItem=()=>{throw Error('quota')};
 tree(nextEdit).find(n=>n.tagName==='textarea').value='retry';
 nextEdit.onsubmit({preventDefault(){}});
 assert.equal(store.entries[date].note,'latest');
 assert.equal(tree(nextEdit).find(n=>n.tagName==='textarea').value,'retry');
 assert(tree(nextEdit).some(n=>n.textContent==='Не удалось сохранить запись.'));
 ctx.localStorage.setItem=write;
 store.entries['2026-12-23']={note:'other day'};
 tree(nextEdit).find(n=>n.tagName==='textarea').value='saved';
 nextEdit.onsubmit({preventDefault(){}});
 assert.equal(store.entries[date].note,'saved');
 assert.equal(store.entries['2026-12-23'].note,'other day');
 store=savedStore;
}

(async()=>{const snapshot=JSON.stringify(store);let p=await vm.runInContext(`(async()=>{const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const key=await backupKey('test_password_only',salt);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(storage.read())));return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,encrypted))})()`,ctx);assert.equal(p,snapshot);vm.runInContext('show(4)',ctx);assert(!tree(screen).some(n=>n.className==='settings-group cloud-account'));let calls=[];ctx.fetch=async (url,options)=>{calls.push([url,options]);return {ok:true,json:async()=>({authenticated:false,availableProviders:[]})}};doc.documentElement.dataset.mugenCloud='true';vm.runInContext('show(4)',ctx);await new Promise(r=>setImmediate(r));assert.equal(calls.length,1);assert.equal(calls[0][0],'/api/session');assert.equal(calls[0][1].body,undefined);assert.equal(calls[0][1].cache,'no-store');assert(tree(screen).some(n=>n.textContent==='Сервер доступен. Продолжаем в локальном режиме.'));assert.equal(JSON.stringify(store),snapshot);
const click=async label=>{tree(screen).find(n=>n.textContent===label).onclick();await new Promise(r=>setImmediate(r))};
ctx.location={hostname:'zversk666.github.io'};
delete doc.documentElement.dataset.mugenCloud;
vm.runInContext('show(4)',ctx);
assert(tree(screen).some(n=>n.href==='https://mugen.danilzverev2003-b42.workers.dev/'));
doc.documentElement.dataset.mugenCloud='true';
let signed=false,ready=false;
ctx.fetch=async(url,options)=>{
 assert.equal(options.body,undefined);
 if(url==='/api/logout'){assert.equal(options.method,'POST');signed=false}
 return {ok:true,json:async()=>({authenticated:signed,syncAvailable:ready,account:signed?{id:'sample',providers:['google']}:undefined,availableProviders:['yandex','google','vk','telegram']})}
};
vm.runInContext('show(4)',ctx);
await new Promise(r=>setImmediate(r));
assert(tree(screen).some(n=>n.textContent.includes('Войди на этом устройстве')));
assert(tree(screen).some(n=>n.action==='/api/auth/yandex/start'&&n.method==='post'));
assert(tree(screen).some(n=>n.action==='/api/auth/google/start'&&n.method==='post'));
assert(tree(screen).some(n=>n.textContent==='Войти с Google'));
assert(tree(screen).some(n=>n.action==='/api/auth/vk/start'&&n.method==='post'));
assert(tree(screen).some(n=>n.textContent==='Войти с VK ID'));
assert(tree(screen).some(n=>n.action==='/api/auth/telegram/start'&&n.method==='post'));
assert(tree(screen).some(n=>n.textContent==='Войти через Telegram'));
signed=true;
await click('Проверить подключение');
const pencil=tree(screen).find(n=>n.attrs?.['aria-label']==='Изменить профиль');
const profileEditor=tree(screen).find(n=>n.className==='home-form profile-edit');
assert(profileEditor.hidden);
pencil.onclick();
assert(!profileEditor.hidden);
assert.equal(pencil.attrs['aria-expanded'],'true');
pencil.onclick();
assert(profileEditor.hidden);
assert(tree(screen).some(n=>n.textContent==='Активные сеансы'));
assert(tree(screen).some(n=>n.textContent.startsWith('Вход выполнен через Google.')));
assert(!tree(screen).some(n=>n.action==='/api/auth/google/start'));
assert(tree(screen).some(n=>n.textContent.includes('Синхронизация недоступна')));
ready=true;
await click('Проверить подключение');
assert(tree(screen).some(n=>n.textContent==='Обновить приложение'));
await click('Выйти из аккаунта');
assert(!signed);
assert(!tree(screen).some(n=>n.textContent==='Активные сеансы'));
assert(tree(screen).some(n=>n.textContent==='Войти с Яндекс ID'));
ctx.fetch=async()=>{throw Error('offline')};tree(screen).find(n=>n.textContent==='Проверить подключение').onclick();await new Promise(r=>setImmediate(r));assert(tree(screen).some(n=>n.textContent==='Сервер недоступен. Дневник работает локально.'));assert.equal(JSON.stringify(store),snapshot);delete doc.documentElement.dataset.mugenCloud;store={};vm.runInContext('onboarding()',ctx);assert.equal(nav.hidden,true);console.log('PASS: date arithmetic, overdue, unknown, update settings, period start, daily log persistence, unchanged theme and backup reminder, encryption roundtrip including daily entry, onboarding access.');})().catch(err=>{console.error(err);process.exit(1)});
{
 const before=store,root=doc.documentElement;
 const ring=new Node('span'),handlers={};
 ring.addEventListener=(name,fn)=>handlers[name]=fn;
 let pending;
 ctx.window={matchMedia:()=>({matches:false})};
 ctx.setTimeout=(fn,ms)=>{if(ms===1000)pending=fn};
 ctx.clearTimeout=()=>{pending=null};
 store={...before,theme:1,appearance:{easter:true}};
 vm.runInContext('selected=1;apply()',ctx);
 root.dataset.infinityPower='normal';
 const motion=()=>vm.runInContext('calendarMotion()',ctx);
 assert.equal(motion(),true);
 root.dataset.infinityPower='save';assert.equal(motion(),false);
 root.dataset.infinityPower='normal';
 ctx.window.matchMedia=()=>({matches:true});assert.equal(motion(),false);
 ctx.window.matchMedia=()=>({matches:false});
 ctx.testRing=ring;
 vm.runInContext('mugenCycleRing(testRing)',ctx);
 const down=()=>handlers.pointerdown({isPrimary:true,button:0,clientX:5,clientY:5});
 down();handlers.pointermove({clientX:5,clientY:25});assert.equal(pending,null);
 root.dataset.infinityPower='save';down();assert.equal(pending,null);
 root.dataset.infinityPower='normal';store.appearance.easter=false;down();assert.equal(pending,null);
 store.appearance.easter=true;down();pending();
 assert.equal(ring.children[0].className,'shrine-domain');
 store.theme=2;vm.runInContext('selected=2;apply()',ctx);
 const garden=new Node('span');garden.addEventListener=ring.addEventListener;
 ctx.testRing=garden;vm.runInContext('mugenCycleRing(testRing)',ctx);
 down();handlers.pointerup();assert.equal(pending,null);
 for(const field of ['motion','glow']){
  store.appearance[field]='off';down();assert.equal(pending,null);delete store.appearance[field];
 }
 root.dataset.infinityPower='save';down();assert.equal(pending,null);
 root.dataset.infinityPower='normal';ctx.window.matchMedia=()=>({matches:true});
 down();assert.equal(pending,null);ctx.window.matchMedia=()=>({matches:false});
 down();pending();assert.equal(garden.children[0].className,'shadow-garden');
 store.theme=3;vm.runInContext('selected=3;apply()',ctx);
 const rose=new Node('span');rose.addEventListener=ring.addEventListener;
 ctx.testRing=rose;vm.runInContext('mugenCycleRing(testRing)',ctx);
 let prevented=false;
 down();handlers.pointerup();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,false);
 for(const field of ['motion','glow']){
  store.appearance[field]='off';down();assert.equal(pending,null);delete store.appearance[field];
 }
 store.appearance.easter=false;down();assert.equal(pending,null);store.appearance.easter=true;
 root.dataset.infinityPower='save';down();assert.equal(pending,null);
 root.dataset.infinityPower='normal';ctx.window.matchMedia=()=>({matches:true});
 down();assert.equal(pending,null);ctx.window.matchMedia=()=>({matches:false});
 down();pending();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,true);
 assert.equal(rose.children[0].className,'nobara-resonance');
 assert.match(rose.children[0].children[0].innerHTML,/res-hammer/);
 store.theme=4;vm.runInContext('selected=4;apply()',ctx);
 const flash=new Node('span');flash.addEventListener=ring.addEventListener;
 ctx.testRing=flash;vm.runInContext('mugenCycleRing(testRing)',ctx);
 prevented=false;down();handlers.pointerup();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,false);
 root.dataset.infinityPower='save';down();assert.equal(pending,null);
 root.dataset.infinityPower='normal';ctx.window.matchMedia=()=>({matches:true});
 down();assert.equal(pending,null);ctx.window.matchMedia=()=>({matches:false});
 for(const field of ['motion','glow','easter']){
  store.appearance[field]=field==='easter'?false:'off';down();assert.equal(pending,null);delete store.appearance[field];
 }
 down();pending();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,true);
 assert.equal(flash.children[0].className,'black-flash');
 assert.equal(flash.children[0].children[0].children.length,8);
 store.theme=6;vm.runInContext('selected=6;apply()',ctx);
 const silver=new Node('span');silver.addEventListener=ring.addEventListener;
 ctx.testRing=silver;vm.runInContext('mugenCycleRing(testRing)',ctx);
 prevented=false;down();handlers.pointerup();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,false);
 root.dataset.infinityPower='save';down();assert.equal(pending,null);
 root.dataset.infinityPower='normal';ctx.window.matchMedia=()=>({matches:true});
 down();assert.equal(pending,null);ctx.window.matchMedia=()=>({matches:false});
 for(const field of ['motion','glow','easter']){
  store.appearance[field]=field==='easter'?false:'off';down();assert.equal(pending,null);delete store.appearance[field];
 }
 down();pending();handlers.click({preventDefault(){prevented=true}});
 assert.equal(prevented,true);
 assert.equal(silver.children[0].className,'love-domain');
 assert.equal(silver.children[0].children.length,0);
 delete ctx.window;delete ctx.testRing;delete ctx.setTimeout;delete ctx.clearTimeout;
 store=before;
}
{
 const today='2026-12-24',now=ctx.mugenOrdinal(today);
 for(const forecastMode of ['manual','adaptive']){
  const data={forecastMode,cycleLength:29,periodLength:5,entries:{},periodEnds:{}};
  for(let i=365;i>=0;i--){
   const date=ctx.mugenDate(now-i);
   data.entries[date]={updatedAt:1};
   if(i%27===4){
    data.lastStart=date;
    data.entries[date].periodStart=true;
    data.periodEnds[date]=ctx.mugenDate(now-i+4);
   }
  }
  const info=ctx.mugenDayInfo(data,today);
  const starts=ctx.mugenStarts(data,today);
  for(let i=365;i>=0;i--){
   const date=ctx.mugenDate(now-i);
   const lastStart=starts.findLast(start=>start<=date);
   const actual=!!lastStart&&date<=data.periodEnds[lastStart];
   const expected=actual?'period':ctx.mugenCycle({...data,lastStart:lastStart||data.lastStart},date).phase;
   assert.equal(info(date).phase,expected,forecastMode+' '+date);
  }
  data.periodEnds[data.lastStart]=data.lastStart;
  assert.equal(ctx.mugenDayInfo(data,today)(today).phase,'follicular');
 }
}

// School ranks use distinct, saved local dates, not forecasts or streaks.
{
 const entries={'2026-02-30':{updatedAt:'test'},'2026-12-25':{updatedAt:'test'},'2026-12-24':{periodStart:true},'bad':{}};
 const thresholds=[0,7,14,30,60,90];
 for(let n=0;n<=91;n++){
  const result=ctx.mugenRank({entries},'2026-12-24');
  const level=thresholds.findLastIndex(min=>n>=min);
  assert.equal(result.days,n);assert.equal(result.level,level);
  assert.equal(result.next,thresholds[level+1]);
  assert.equal(result.percent,result.next?100*n/result.next:100);
  if(n===90)assert.equal(result.name,'Особый ранг');
  const date=ctx.mugenDate(ctx.mugenOrdinal('2026-12-24')-3*n);
  entries[date]={updatedAt:'saved',mood:'Хорошее'};
  entries[date]={...entries[date],updatedAt:'edited',note:'test'};
 }
}

// A greeting changes with local time and estimated phase independently of the card art.
{
 const data={lastStart:'2026-12-01',cycleLength:28,periodLength:5};
 const at=(day,hour=9)=>new Date(2026,11,day,hour);
 for(const [hour,heading] of [[4,'Доброй ночи'],[5,'Доброе утро'],[12,'Добрый день'],[18,'Добрый вечер']]){
  assert.equal(ctx.mugenWelcome(data,{name:' Алиса '},at(10,hour)).heading,heading+', Алиса');
 }
 for(const favorite of vm.runInContext('Object.keys(mugenHeroes)',ctx)){
  const lines=[2,10,16,24].map(day=>ctx.mugenWelcome(data,{favorite},at(day)));
  assert.equal(new Set(lines.map(v=>v.text)).size,4);
  assert.equal(new Set(lines.map(v=>v.by)).size,1);
  assert(ctx.mugenWelcome(data,{favorite},at(2),true).text);
 }
 assert.equal(ctx.mugenWelcome({}, {},at(1)).heading,'Доброе утро');
}

// A date can survive a restore while some of its contents disappear.
{
 const copy=extra=>({theme:0,onboardingComplete:true,entries:{'2025-03-04':{updatedAt:1,mood:'Хорошее',...extra}}});
 const observation={category:'Сон',value:'Хорошо'};
 const fields={note:'Текст',flow:'Нет',pain:0,symptoms:['А','Б'],tags:['а','б'],observations:[observation]};
 for(const [key,value] of Object.entries(fields)){
  assert.match(ctx.mugenCopyLoss(copy({[key]:value}),copy({})),/дней с записями — 1/,key);
 }
 assert(ctx.mugenCopyLoss(copy({mood:'Хорошее'}),copy({mood:null})));
 assert(ctx.mugenCopyLoss(copy(fields),copy({...fields,symptoms:['А','В']})));
 assert(ctx.mugenCopyLoss(copy(fields),copy({...fields,tags:['а']})));
 assert(ctx.mugenCopyLoss(copy(fields),copy({...fields,observations:[{category:'Другое',value:'Хорошо'}]})));
 assert.equal(ctx.mugenCopyLoss(copy(fields),copy({...fields,pain:4,note:'Новый текст',symptoms:['Б','А'],observations:[{...observation,value:'Плохо'}]})),'');
 assert.equal(ctx.mugenCopyLoss(copy({note:'',tags:[],symptoms:[],pain:null}),copy({})),'');
 assert(ctx.mugenValidCopy(copy(fields)));
 for(const invalid of [{symptoms:'А'},{tags:[null]},{observations:{}},{note:{}},{pain:11}])assert(!ctx.mugenValidCopy(copy(invalid)));
}
