import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {DB,sqlite} from './db.mjs';
import worker from '../server/worker.mjs';
import {resolveVerifiedIdentity,createSession} from '../server/accounts.mjs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const origin='https://mugen.test', env={DB,MUGEN_ORIGIN:origin};
const id=await resolveVerifiedIdentity(DB,'yandex','1');
const other=await resolveVerifiedIdentity(DB,'yandex','2');
const login=async who=>(await createSession(DB,who)).cookie.split(';')[0];
const cookie=await login(id),foreign=await login(other);
function api(method='GET',headers={},body,session=cookie){
 return worker.fetch(new Request(origin+'/api/sync',{method,body,headers:{
  Cookie:session,'X-Mugen-Account':id,...headers
 }}),env);
}
assert.equal((await api()).status,503);
const migration=read('server/migrations/0002_sync.sql');
sqlite.exec(migration);sqlite.exec(migration);
assert.equal((await api('GET',{},undefined,'')).status,401);
assert.equal((await api('GET',{},undefined,foreign)).status,403);
assert.equal((await api('PUT',{})).status,403);
assert.equal((await api('DELETE',{Origin:'https://else.test'})).status,403);
const headers={Origin:origin,'Content-Type':'application/json','X-Mugen-Base':'new'};
assert.equal((await api('PUT',headers,JSON.stringify({entries:'plaintext'}))).status,400);
assert.equal((await api('PUT',headers,'x'.repeat(1400301))).status,400);
const snapshot=async()=> (await (await api()).json()).snapshot;
assert.equal(await snapshot(),null);

class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.value='';this.attrs={};
  this.style={setProperty(){}};this.dataset={};this.classList={add(){},remove(){}}}
 append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node)}}
 prepend(...nodes){this.children.unshift(...nodes)}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 querySelector(){return null}
 addEventListener(){}
 reportValidity(){return true}
}
const tree=node=>[node,...(node.children||[]).flatMap(tree)];
const original={onboardingComplete:true,theme:1,entries:{'2026-01-01':{note:'private-text'}}};
// Exercise the IndexedDB request lifecycle with structured-cloned Web Crypto keys.
function keyDB(keys){
 return {open(){
  const req={result:{close(){},transaction(){
   const tx={objectStore:()=>({
    put(key,id){keys.set(id,structuredClone(key));return {}},
    get(id){return {result:structuredClone(keys.get(id))}},
    delete(id){keys.delete(id);return {}}
   })};
   queueMicrotask(()=>tx.oncomplete());
   return tx;
  }}};
  queueMicrotask(()=>req.onsuccess());
  return req;
 }};
}
function device(initial,existing,hash='',session=cookie,keys,offline=false,settings=true){
 const badge=new Element('span');
 const store=new Map(existing),screen=new Element('main'),nav=new Element('nav'),root=new Element('html');
 root.dataset.mugenCloud='true';
 if(initial)store.set('mugen:v1',JSON.stringify(initial));
 const events={},requests=[];
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const document={getElementById:name=>name==='sync-status'?badge:null,documentElement:root,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),
  createTextNode:t=>({textContent:t}),querySelector:s=>s==='#screen'?screen:s==='#nav'?nav:new Element('meta'),
  addEventListener:(k,fn)=>{
   const prior=events[k];
   events[k]=prior?(...args)=>{prior(...args);fn(...args)}:fn;
  }};
 const ctx=vm.createContext({document,indexedDB:keys&&keyDB(keys),window:{addEventListener:(k,fn)=>events[k]=fn},localStorage,
  location:{hash,pathname:'/'},history:{replaceState(){ctx.location.hash=''}},session,navigator:{},crypto,console,TextEncoder,TextDecoder,AbortController,atob,btoa,
  setTimeout,clearTimeout,queueMicrotask,confirm:()=>true,offline,
  fetch:async(path,options)=>{
   if(ctx.offline)throw Error('offline');
   requests.push([path,options.body]);
   return worker.fetch(new Request(origin+path,{...options,headers:{Origin:origin,Cookie:ctx.session,...options.headers}}),env);
  }});
 const evaluate=src=>vm.runInContext(src,ctx);
 for(const file of ['home.js','sync.js','app.js'])evaluate(read(file));
 if(settings&&initial&&!hash)evaluate('show(4)');
 const find=text=>tree(screen).find(n=>n.textContent===text);
 const click=async text=>{
  const button=find(text);
  assert(button,'Missing '+text+' / '+tree(screen).map(n=>n.textContent).filter(Boolean).slice(0,14));
  await button.onclick();await delay(15);
 };
 const input=value=>{tree(screen).find(n=>n.attrs?.['aria-label']==='Ключ восстановления'||n.attrs?.['aria-label']==='Вставь сохранённый ключ').value=value};
 return {badge,click,find,input,screen,store,events,ctx,requests,evaluate,local:()=>JSON.parse(localStorage.getItem('mugen:v1'))};
}
async function until(test){
 for(let i=0;i<150;i++){if(test())return;await delay(15)}
 assert.fail('Timed out waiting for '+test);
}
// A first launch offline must preserve the draft mode through Back and a reload.
{
 const first=device(undefined,undefined,'','',undefined,true,false);
 await first.click('Далее');await first.click('Пропустить');
 const picker=()=>tree(first.screen).find(n=>n.attrs?.['aria-label']==='Режим оформления');
 assert(!first.find('Автоматическая смена акцентов появится вместе с календарём.'));
 const hints=new Set();
 for(const mode of ['hybrid','fixed','dynamic']){
  const input=picker();input.value=mode;input.onchange();
  hints.add(tree(first.screen).find(n=>n.className==='theme-mode-help').textContent);
 }
 assert.equal(hints.size,3);
 await first.click('Далее');await first.click('Назад');
 assert.equal(picker().value,'dynamic');
 await first.click('Далее');await first.click('Далее');await first.click('Начать');
 assert.equal(first.local().themeMode,'dynamic');
 const reload=device(undefined,first.store,'','',undefined,true,false);
 assert.equal(reload.local().themeMode,'dynamic');
 assert.equal(reload.ctx.document.documentElement.dataset.phaseAccent,'off');
}
const check='Проверить облачную копию',unlock='Разблокировать и включить синхронизацию';
env.YANDEX_CLIENT_ID='testclient';
for(const initial of [undefined,original]){
 const failed=device(initial,undefined,'#account-token-grant','');
 await delay(20);
 assert(failed.find('Сервис входа отклонил код подтверждения. Начни новый вход в одной вкладке.'));
 assert(failed.find('Войти с Яндекс ID'));
 assert(!failed.find(check));
 assert.equal(failed.ctx.location.hash,'');
}
// Profile preferences stay scoped to the signed-in account on this browser.
env.VK_CLIENT_ID='12345';
const linkedView=device(original,undefined,'#account-linked');
const localProfile=device(original);
await delay(35);
const byLabel=(d,label)=>tree(d.screen).find(n=>n.attrs?.['aria-label']===label);
const byClass=(d,name)=>tree(d.screen).find(n=>n.className===name);
delete env.VK_CLIENT_ID;
assert.equal(linkedView.find('Способы входа').parentNode.open,true);
assert(linkedView.find('Способ входа привязан. Теперь он открывает этот же аккаунт.'));
const linkForm=byLabel(localProfile,'Привязать VK ID').parentNode;
assert.equal(linkForm.action,'/api/auth/vk/link');
assert.equal(linkForm.method,'post');
assert.equal(linkForm.children[0].value,id);
assert.equal(localProfile.find('Способы входа').parentNode.open,false);
assert.equal(byLabel(localProfile,'Отвязать Яндекс ID').disabled,true);
assert.equal(localProfile.find('Синхронизация и безопасность').parentNode.open,false);
assert.equal(localProfile.find('Резервные копии').parentNode.open,false);
assert(localProfile.find('MUGEN 1.0.1 · Cloudflare'));
assert.equal(localProfile.find('О приложении').parentNode.open,false);
assert.equal(byClass(localProfile,'profile-face').src,'./assets/day-art/sukuna.webp');
assert.equal(byClass(localProfile,'profile-sync').textContent,'Синхронизация выключена');
assert.equal(byClass(localProfile,'profile-card').dataset.rank,'0');
assert.equal(byClass(localProfile,'rank-count').textContent,'0 / 7');
assert.equal(byClass(localProfile,'rank-list').children.length,6);
const seven={...original,entries:Object.fromEntries(Array.from({length:7},(_,i)=>['2025-01-0'+(i+1),{updatedAt:'saved'}]))};
const promoted=device(seven,localProfile.store);
await delay(35);
assert.equal(byClass(promoted,'profile-card').dataset.promoted,'true');
assert.equal(byClass(promoted,'rank-count').textContent,'7 / 14');
assert.equal(byClass(promoted,'school-rank').textContent,'◆ 3-й ранг');
assert.deepEqual(promoted.local(),seven);
const reopened=device(seven,promoted.store);
await delay(35);
assert.equal(byClass(reopened,'profile-card').dataset.promoted,undefined);
assert.equal(byClass(reopened,'profile-card').dataset.rank,'1');
assert.equal(byClass(localProfile,'profile-card').dataset.hero,'sukuna');
assert.equal(byClass(localProfile,'school-favorite').textContent,'Рёмэн Сукуна');
assert.equal(byLabel(localProfile,'Любимый герой').children.length,9);
byLabel(localProfile,'Любимый герой').value='megumi';
byLabel(localProfile,'Имя в MUGEN').value='  Пример  ';
byLabel(localProfile,'Аватар: Годзё').onclick();
await localProfile.click('Сохранить профиль');
assert(localProfile.find('Пример'));
assert.equal(byClass(localProfile,'profile-face').src,'./assets/day-art/gojo.webp');
assert.deepEqual(localProfile.local(),original);
assert(!JSON.stringify(localProfile.requests).includes('Пример'));
const again=device(original,localProfile.store);
const different=device(original,localProfile.store,'',foreign);
await delay(35);
assert(again.find('Пример'));
assert.equal(byLabel(again,'Любимый герой').value,'megumi');
assert.equal(byClass(again,'school-favorite').textContent,'Мэгуми Фусигуро');
assert.equal(byClass(again,'profile-face').src,'./assets/day-art/gojo.webp');
assert.equal(byLabel(different,'Любимый герой').value,'auto');
assert(!different.find('Пример'));
assert.equal(byLabel(different,'Имя в MUGEN').value,'');
assert.equal(byClass(different,'profile-face').src,'./assets/day-art/sukuna.webp');
// Home greeting never reads another account's saved name, including after a session change.
const welcomeDevice=device(original,localProfile.store,'',cookie,new Map(),false,false);
await until(()=>byClass(welcomeDevice,'welcome-quote')?.children[0].textContent==='Мэгуми Фусигуро');
const homeTitle=d=>tree(d.screen).find(n=>n.tagName==='h1')?.textContent;
assert(homeTitle(welcomeDevice).endsWith(', Пример'));
assert(!JSON.stringify(welcomeDevice.requests).includes('Пример'));
welcomeDevice.store.set('mugen:v1',JSON.stringify(seven));
welcomeDevice.evaluate('show(0)');
await until(()=>welcomeDevice.find('Новый ранг. Я знал, что у тебя получится.'));
welcomeDevice.evaluate('show(0)');
await until(()=>homeTitle(welcomeDevice).endsWith(', Пример'));
assert(!welcomeDevice.find('Новый ранг. Я знал, что у тебя получится.'));
welcomeDevice.ctx.session=foreign;
welcomeDevice.events.visibilitychange();
await delay(35);
assert(!homeTitle(welcomeDevice).includes('Пример'));
welcomeDevice.evaluate('show(4)');
const greetingSwitch=welcomeDevice.find('Приветствие на главной').parentNode.children[0];
greetingSwitch.checked=false;greetingSwitch.onchange();
welcomeDevice.evaluate('show(0)');
assert.equal(homeTitle(welcomeDevice),'Сегодня');
assert(!byClass(welcomeDevice,'welcome-quote'));
assert.deepEqual(welcomeDevice.local(),seven);
assert.equal(again.evaluate("mugenAvatarURL('https://example.invalid/photo')"),'./icon.svg');
await assert.rejects(again.evaluate("mugenPhoto({type:'image/svg+xml',size:10})"));
await assert.rejects(again.evaluate("mugenPhoto({type:'image/jpeg',size:16000000})"));
// Verify the browser adapter's center crop, encoded result and URL cleanup.
const photoDevice=device(original);
await delay(35);
let revoked=false,crop;
photoDevice.ctx.URL={createObjectURL:()=>'blob:sample',revokeObjectURL:url=>{revoked=url==='blob:sample'}};
photoDevice.ctx.Image=class {naturalWidth=600;naturalHeight=800;async decode(){}};
const jpeg='data:image/jpeg;base64,QUJD';
photoDevice.ctx.document.createElement=tag=>tag==='canvas'?{
 getContext:()=>({drawImage:(_, ...args)=>{crop=args}}),
 toDataURL:type=>{assert.equal(type,'image/jpeg');return jpeg}
}:new Element(tag);
const chooser=tree(photoDevice.screen).find(n=>n.type==='file'&&n.hidden);
chooser.files=[{type:'image/png',size:1024}];
await chooser.onchange();
assert(revoked);
assert.deepEqual(crop,[0,100,600,600,0,0,224,224]);
byLabel(photoDevice,'Любимый герой').value='nanami';
await photoDevice.click('Сохранить профиль');
assert.equal(byClass(photoDevice,'profile-card').dataset.hero,'nanami');
assert.equal(byClass(photoDevice,'profile-face').src,jpeg);
assert.deepEqual(photoDevice.local(),original);
assert(!JSON.stringify(photoDevice.requests).includes(jpeg));
byLabel(again,'Любимый герой').value='auto';
byLabel(again,'Имя в MUGEN').value='';
byLabel(again,'Аватар: По теме').onclick();
await again.click('Сохранить профиль');
assert(!again.store.has('mugen:profile:v1:'+id));
assert(again.find('Мой профиль'));
const localSet=again.ctx.localStorage.setItem;
again.ctx.localStorage.setItem=()=>{throw Error('quota')};
byLabel(again,'Имя в MUGEN').value='Новое имя';
await again.click('Сохранить профиль');
assert(again.find('Не удалось сохранить профиль. Проверь свободное место.'));
assert(again.find('Мой профиль'));
again.ctx.localStorage.setItem=localSet;
console.log('PASS: profile, avatar, isolation, local persistence, reset, invalid files, storage failure and compact settings.');
const a=device(original);
await delay(20);
assert(!a.requests.some(([path])=>path==='/api/sync'));
await a.click(check);await a.click('Создать ключ восстановления');
const key=tree(a.screen).find(n=>n.tagName==='textarea').value;
a.input(key);await a.click('Включить и отправить копию');
const first=await snapshot();
assert(first?.ciphertext);
assert(!JSON.stringify([...a.store]).includes(key));
assert(!JSON.stringify(a.requests).includes('private-text'));
assert(!JSON.stringify(a.requests).includes(key));
assert.match((await api()).headers.get('Cache-Control'),/no-store/);
assert.equal((await (await api('GET',{'X-Mugen-Account':other},undefined,foreign)).json()).snapshot,null);
assert.equal((await api('PUT',headers,JSON.stringify({...first,updated_at:undefined}))).status,409);
const trust='Запомнить ключ на этом устройстве',forget='Забыть ключ на этом устройстве';
const keys=new Map();
await a.click(trust);
assert(a.find('Браузер не сохранил ключ. Синхронизация доступна до закрытия страницы.'));
assert(!a.store.has('mugen:trusted:v1'));
a.ctx.indexedDB=keyDB(keys);
a.ctx.confirm=()=>false;
await a.click(trust);
assert.equal(keys.size,0);
a.ctx.confirm=()=>true;
await a.click(trust);
assert.equal(keys.size,1);
const cached=[...keys.values()][0];
assert.equal(cached.extractable,false);
assert.equal(cached.algorithm.name,'AES-GCM');
assert(!JSON.stringify([...a.store]).includes(key));
const reopen=async(initial=original,session=cookie)=>{
 const d=device(initial,a.store,'',session,new Map(keys));
 await delay(50);return d;
};
const boot=device(original,a.store,'',cookie,new Map(keys),false,false);
await until(()=>boot.badge.dataset.sync==='ok');
assert.equal(boot.requests.filter(([url])=>url==='/api/session').length,1);
boot.ctx.document.hidden=true;
boot.events.visibilitychange();
assert.equal(boot.ctx.document.documentElement.dataset.paused,'true');
assert.equal(boot.requests.filter(([url])=>url==='/api/session').length,1);
boot.ctx.document.hidden=false;
boot.events.visibilitychange();
assert.equal(boot.ctx.document.documentElement.dataset.paused,undefined);
assert.equal(boot.requests.filter(([url])=>url==='/api/session').length,2);
const withoutStoredKey=device(original,a.store,'',cookie,new Map());
await delay(50);
assert(!withoutStoredKey.store.has('mugen:trusted:v1'));
assert(withoutStoredKey.find(check));
const offlineStart=device(original,a.store,'',cookie,new Map(keys),true);
await delay(50);
assert(offlineStart.store.has('mugen:trusted:v1'));
assert.equal(offlineStart.badge.dataset.sync,'warn');
assert.equal(offlineStart.requests.length,0);
offlineStart.ctx.offline=false;
offlineStart.events.online();await until(()=>offlineStart.badge.dataset.sync==='ok');
assert.equal(offlineStart.badge.dataset.sync,'ok');
assert.deepEqual(offlineStart.local(),original);
const trusted=await reopen();
assert.equal(trusted.badge.dataset.sync,'ok');
assert(trusted.find(forget));
assert.equal(byClass(trusted,'profile-sync').dataset.sync,'ok');
assert(trusted.find('Доверенное устройство · ключ сохранён в этом браузере.'));
assert(trusted.badge.textContent.includes('В облаке'));
await trusted.click(forget);
assert(!trusted.store.has('mugen:trusted:v1'));
assert(trusted.find(check));
assert.equal(byClass(trusted,'profile-sync').textContent,'Синхронизация выключена');
assert.deepEqual(trusted.local(),original);
const conflict=await reopen({...original,theme:2});
assert(conflict.find('Восстановить из облака'));
assert.equal(conflict.local().theme,2);
assert.equal(conflict.badge.dataset.sync,'warn');
assert.equal(byClass(conflict,'profile-sync').dataset.sync,'warn');
assert.equal(conflict.find('Синхронизация и безопасность').parentNode.open,true);
const switched=await reopen(original,foreign);
assert(!switched.store.has('mugen:trusted:v1'));
assert(!switched.requests.some(([path])=>path==='/api/sync'));
const logout=await reopen(original,await login(id));
await logout.click('Выйти из аккаунта');
assert(!logout.store.has('mugen:trusted:v1'));
await a.click(forget);
assert.equal(keys.size,0);
await a.click(check);a.input(key);await a.click(unlock);
assert.deepEqual(await snapshot(),first);
const b=device();
await delay(20);
await b.click(check);
b.input('0'.repeat(64));await b.click(unlock);
assert.equal(b.local(),null);
assert(b.find('Неверный ключ или повреждённая копия. Записи не изменены.'));
b.input(key);await b.click(unlock);
assert.equal(b.local(),null);
await b.click('Восстановить из облака');
assert.deepEqual(b.local(),original);
b.ctx.offline=true;
b.evaluate('storage.write({...storage.read(),theme:3})');
await delay(900);
assert.deepEqual(await snapshot(),first);
assert.equal(b.badge.dataset.sync,'warn');
b.ctx.offline=false;b.events.online();await delay(50);
const second=await snapshot();
assert.notEqual(first.revision,second.revision);
assert.notEqual(first.iv,second.iv);
a.evaluate('storage.write({...storage.read(),theme:4})');
await delay(900);
assert.deepEqual(await snapshot(),second);
assert.equal(a.local().theme,4);
assert.equal((await api('DELETE',{Origin:origin,'X-Mugen-Base':first.revision})).status,409);
await a.click(check);a.input(key);await a.click(unlock);
assert(a.find('Заменить облачную копию местной'));
await a.click('Восстановить из облака');
await until(()=>a.find('Выключить синхронизацию'));
assert.equal(a.local().theme,3);
await a.click('Выключить синхронизацию');
a.evaluate('storage.write({...storage.read(),theme:5})');
await delay(900);
assert.deepEqual(await snapshot(),second);
// Reopening keeps local edits and the last acknowledgement but never the key.
const c=device(a.local(),a.store);
await until(()=>c.find(check));
assert(!c.requests.some(([path])=>path==='/api/sync'));
await c.click(check);c.input(key);await c.click(unlock);
const third=await snapshot();
assert.notEqual(third.revision,second.revision);
c.ctx.session=foreign;
c.evaluate('storage.write({...storage.read(),theme:6})');
await delay(900);
assert(c.find('Аккаунт изменился или сеанс истёк. Проверь вход.'));
assert.deepEqual(await snapshot(),third);
assert.equal((await (await api('GET',{'X-Mugen-Account':other},undefined,foreign)).json()).snapshot,null);
await b.click('Синхронизировать сейчас');
assert(b.find('Восстановить из облака'));
await b.click('Отмена');
await b.click(check);
await b.click('Удалить копию из облака');
assert.equal(await snapshot(),null);
assert.equal(b.local().theme,3);
// Trusted browser pulls only when the acknowledged diary is unchanged.
const historyButton='История облачных копий';
const chrome=device(original,undefined,'',cookie,new Map());
await until(()=>chrome.find(check));
await chrome.click(check);await chrome.click('Создать ключ восстановления');
const newKey=tree(chrome.screen).find(n=>n.tagName==='textarea').value;
chrome.input(newKey);await chrome.click('Включить и отправить копию');
const chromeKeys=new Map();
chrome.ctx.indexedDB=keyDB(chromeKeys);
await chrome.click(trust);
const safari=device(original);
await until(()=>safari.find(check));await safari.click(check);safari.input(newKey);await safari.click(unlock);
const nextDiary={...original,periodStarts:['2026-01-01','2026-01-28'],lastStart:'2026-01-28',
 entries:{...original.entries,'2026-01-28':{note:'second-private-note'}}};
safari.evaluate('storage.write('+JSON.stringify(nextDiary)+')');
await safari.click('Синхронизировать сейчас');
const updated=await snapshot();
// A button-only draft must survive a trusted device's pending automatic pull.
const editing=device(original,chrome.store,'',cookie,new Map(chromeKeys),false,false);
editing.evaluate("diaryEditing='2026-01-01';show(2)");
const draftMood=tree(editing.screen).find(n=>n.attrs?.['aria-label']==='Спокойное');
draftMood.onclick();
await until(()=>editing.badge.dataset.sync==='warn');
assert.deepEqual(editing.local(),original);
assert(tree(editing.screen).some(n=>n.attrs?.['aria-label']==='Спокойное'&&n.attrs['aria-pressed']==='true'));
assert.deepEqual(await snapshot(),updated);
const chromeAgain=device(original,chrome.store,'',cookie,new Map(chromeKeys));
await until(()=>chromeAgain.badge.dataset.sync==='ok');
assert.deepEqual(chromeAgain.local(),nextDiary);
assert.deepEqual(await snapshot(),updated);
// File export records its timestamp separately without dispatching a diary write.
chromeAgain.ctx.File=File;
let exported;
chromeAgain.ctx.navigator.canShare=()=>true;
chromeAgain.ctx.navigator.share=async({files})=>{exported=files[0]};
byLabel(chromeAgain,'Пароль копии').value='example-test-passphrase';
await chromeAgain.click('Подготовить зашифрованную копию');
await chromeAgain.click('Сохранить файл на устройство');
assert(exported.size>0);
assert(chromeAgain.store.has('mugen:export:v1'));
assert.deepEqual(chromeAgain.local(),nextDiary);
await delay(850);
assert.deepEqual(await snapshot(),updated);
const unsaved=device({...original,theme:5},chrome.store,'',cookie,new Map(chromeKeys));
await until(()=>unsaved.find('Восстановить из облака'));
assert(unsaved.find('Восстановить из облака'));
assert.equal(unsaved.local().theme,5);
// A delayed manual GET must not replace the editor opened during the request.
const restoring=unsaved.click('Восстановить из облака');
unsaved.evaluate("diaryEditing='2026-01-01';show(2)");
await restoring;
assert.equal(unsaved.local().theme,5);
assert.equal(unsaved.evaluate('mugenPage'),2);
assert.deepEqual(await snapshot(),updated);
// An export prepared before a local edit must not be presented as current.
const staleFile=device(original);
await delay(40);
staleFile.ctx.File=File;
let shared=false;
staleFile.ctx.navigator.canShare=()=>true;
staleFile.ctx.navigator.share=async()=>{shared=true};
byLabel(staleFile,'Пароль копии').value='example-test-passphrase';
await staleFile.click('Подготовить зашифрованную копию');
staleFile.store.set('mugen:v1',JSON.stringify(nextDiary));
await staleFile.click('Сохранить файл на устройство');
assert(!shared&&!staleFile.store.has('mugen:export:v1'));
assert(staleFile.find('Дневник изменился. Подготовь новую копию перед сохранением.'));
assert.deepEqual(staleFile.local(),nextDiary);
// A backup preview must not overwrite edits made after the preview.
const fileDiary=device({...nextDiary,entries:{...nextDiary.entries,'2026-02-01':{note:'keep'}}});
await delay(60);
byLabel(fileDiary,'Файл копии').files=[exported];
byLabel(fileDiary,'Пароль копии').value='example-test-passphrase';
await fileDiary.click('Проверить копию');
assert(fileDiary.find('Копия проверена'));
assert(tree(fileDiary.screen).some(n=>n.textContent?.includes('В файле отсутствуют местные данные')));
fileDiary.ctx.confirm=()=>false;
await fileDiary.click('Подтвердить восстановление');
assert.equal(fileDiary.local().entries['2026-02-01'].note,'keep');
fileDiary.ctx.confirm=()=>true;
fileDiary.evaluate('storage.write({...storage.read(),theme:4})');
await fileDiary.click('Подтвердить восстановление');
assert(fileDiary.find('Данные или файл изменились. Проверь копию заново.'));
assert.equal(fileDiary.local().theme,4);
assert.equal(fileDiary.local().entries['2026-02-01'].note,'keep');
assert.equal(fileDiary.evaluate('mugenValidCopy({...storage.read(),entries:[]})'),false);
assert.equal(fileDiary.evaluate('mugenValidCopy({...storage.read(),entries:{"2026-02-31":{}}})'),false);
assert.equal(fileDiary.evaluate('mugenValidCopy({...storage.read(),periodEnds:{"2026-01-02":"2026-01-01"}})'),false);
const cleanRestore=device(original);
await delay(40);
byLabel(cleanRestore,'Файл копии').files=[exported];
byLabel(cleanRestore,'Пароль копии').value='example-test-passphrase';
await cleanRestore.click('Проверить копию');
await cleanRestore.click('Подтвердить восстановление');
assert.deepEqual(cleanRestore.local().entries,nextDiary.entries);
assert.deepEqual(await snapshot(),updated);
// Same dates and a remaining mood must not hide a missing note or symptom.
const sameDates={...nextDiary,entries:{...nextDiary.entries,'2026-01-28':{mood:'Хорошее'}}};
const sameDay=device(nextDiary,chromeAgain.store,'',cookie,new Map(chromeKeys));
await until(()=>sameDay.badge.dataset.sync==='ok');
sameDay.evaluate('storage.write('+JSON.stringify(sameDates)+')');
await sameDay.click('Синхронизировать сейчас');
assert(sameDay.find('Восстановить из облака'));
assert.deepEqual(sameDay.local(),sameDates);
assert.deepEqual(await snapshot(),updated);
assert(!sameDay.requests.some(([url,body])=>url==='/api/sync'&&body));
const moreDetail={...nextDiary,entries:{...nextDiary.entries,'2026-01-28':{...nextDiary.entries['2026-01-28'],symptoms:['А']}}};
const sameFile=device(moreDetail);
await delay(40);
byLabel(sameFile,'Файл копии').files=[exported];
byLabel(sameFile,'Пароль копии').value='example-test-passphrase';
await sameFile.click('Проверить копию');
assert(tree(sameFile.screen).some(n=>n.textContent?.includes('В файле отсутствуют местные данные')));
sameFile.ctx.confirm=()=>false;
await sameFile.click('Подтвердить восстановление');
assert.deepEqual(sameFile.local(),moreDetail);
// Even equal counts can hide a missing day. The two versions must stay separate.
const partial=device(nextDiary,chromeAgain.store,'',cookie,new Map(chromeKeys));
await until(()=>partial.badge.dataset.sync==='ok');
const shifted={...nextDiary,entries:{...original.entries,'2026-02-01':{note:'new'}}};
partial.evaluate('storage.write('+JSON.stringify(shifted)+')');
await partial.click('Синхронизировать сейчас');
assert(partial.find('Восстановить из облака'));
assert.deepEqual(partial.local(),shifted);
assert.deepEqual(await snapshot(),updated);
partial.ctx.confirm=()=>false;
await partial.click('Восстановить из облака');
assert.deepEqual(partial.local(),shifted);
assert.equal(partial.requests.filter(([url,body])=>url==='/api/sync'&&body).length,0);
const beforeRollback=new Map(chromeAgain.store);
// An empty browser cannot overwrite a populated copy through auto-save.
chromeAgain.evaluate('storage.write({onboardingComplete:true,theme:2,entries:{}})');
await delay(900);
assert.deepEqual(await snapshot(),updated);
assert(chromeAgain.find('Восстановить из облака'));
assert(tree(chromeAgain.screen).some(n=>n.textContent?.includes('отмеченных циклов — 2')));
chromeAgain.ctx.confirm=()=>false;
await chromeAgain.click('Заменить облачную копию местной');
assert.deepEqual(await snapshot(),updated);
chromeAgain.ctx.confirm=()=>true;
await chromeAgain.click('Восстановить из облака');
assert.deepEqual(chromeAgain.local(),nextDiary);
await chromeAgain.click(historyButton);
const choose=d=>d.click(tree(d.screen).find(n=>n.textContent?.startsWith('Версия 1 ·')).textContent);
await choose(chromeAgain);
assert.deepEqual(chromeAgain.local(),nextDiary);
assert.deepEqual(await snapshot(),updated);
chromeAgain.ctx.confirm=()=>false;
await chromeAgain.click('Восстановить эту версию');
assert.deepEqual(await snapshot(),updated);
chromeAgain.ctx.confirm=()=>true;
await chromeAgain.click('Восстановить эту версию');
assert.deepEqual(chromeAgain.local(),original);
const restored=await snapshot();
assert.notEqual(restored.revision,updated.revision);
const protectedBrowser=device(nextDiary,beforeRollback,'',cookie,new Map(chromeKeys));
await until(()=>protectedBrowser.find('Восстановить из облака'));
assert.deepEqual(protectedBrowser.local(),nextDiary);
assert.deepEqual(await snapshot(),restored);
assert(tree(protectedBrowser.screen).some(n=>n.textContent?.includes('можно потерять местные данные')));
assert(!JSON.stringify(chromeAgain.requests).includes('private-note'));
await chromeAgain.click(historyButton);
await choose(chromeAgain);
await chromeAgain.click('Восстановить эту версию');
assert.deepEqual(chromeAgain.local(),nextDiary);
console.log('PASS: trusted refresh, conflict detection, empty diary protection, preview, recovery and undo');
// The same trusted browser can resume an observed edit, even after a restart.
const marker='mugen:outbox:v1';
const restart=d=>device(d.local(),d.store,'',cookie,new Map(chromeKeys));
const savedBeforeOffline=await snapshot();
chromeAgain.ctx.navigator.onLine=false;
chromeAgain.events.offline();
chromeAgain.evaluate('storage.write({...storage.read(),theme:2});storage.write({...storage.read(),theme:3})');
await until(()=>chromeAgain.store.has(marker));
assert(chromeAgain.badge.textContent.includes('Офлайн'));
assert(!chromeAgain.store.get(marker).includes('private'));
assert.deepEqual(await snapshot(),savedBeforeOffline);
const stale=restart({...chromeAgain,local:()=>({...nextDiary,theme:4})});
await until(()=>stale.find('Восстановить из облака'));
assert.deepEqual(await snapshot(),savedBeforeOffline);
const emptyQueue=restart({...chromeAgain,local:()=>nextDiary});
await until(()=>emptyQueue.badge.dataset.sync==='ok');
emptyQueue.ctx.navigator.onLine=false;
emptyQueue.events.offline();
emptyQueue.evaluate('storage.write({onboardingComplete:true,theme:1,entries:{}})');
await until(()=>emptyQueue.store.has(marker));
const emptyReload=restart(emptyQueue);
await until(()=>emptyReload.find('Восстановить из облака'));
assert.deepEqual(await snapshot(),savedBeforeOffline);
await emptyQueue.click(forget);
assert(!emptyQueue.store.has(marker));
const resumed=restart(chromeAgain);
await until(()=>resumed.badge.dataset.sync==='ok');
assert.equal(resumed.local().theme,3);
assert(!resumed.store.has(marker));
assert.equal(resumed.requests.filter(([url,body])=>url==='/api/sync'&&body).length,1);
const observer=device(nextDiary,chromeAgain.store,'',cookie,new Map(chromeKeys));
await until(()=>observer.local().theme===3);
assert.deepEqual(observer.local().entries,nextDiary.entries);
// If the cloud has advanced since queuing, preserve both copies.
const staleBase=restart({...chromeAgain,local:()=>({...nextDiary,theme:3})});
await until(()=>staleBase.badge.dataset.sync==='ok');
resumed.ctx.navigator.onLine=false;
resumed.events.offline();
resumed.evaluate('storage.write({...storage.read(),theme:4})');
await until(()=>resumed.store.has(marker));
staleBase.evaluate('storage.write({...storage.read(),theme:5})');
await until(()=>staleBase.requests.some(([url,body])=>url==='/api/sync'&&body));
await until(()=>staleBase.badge.dataset.sync==='ok');
const newest=await snapshot();
const conflicted=restart(resumed);
await until(()=>conflicted.find('Восстановить из облака'));
assert.equal(conflicted.local().theme,4);
assert.deepEqual(await snapshot(),newest);
assert(!conflicted.store.has(marker));
observer.events.visibilitychange();
await until(()=>observer.local().theme===5);
// Transient network errors retry without a new online event.
const normalFetch=observer.ctx.fetch;
let failedOnce=false;
observer.ctx.fetch=async(path,options)=>{
 if(options.method==='PUT'&&!failedOnce){failedOnce=true;throw new TypeError('network')}
 return normalFetch(path,options);
};
observer.evaluate('storage.write({...storage.read(),theme:6})');
await until(()=>failedOnce);
await delay(3000);
await until(()=>observer.badge.dataset.sync==='ok');
assert.notEqual((await snapshot()).revision,newest.revision);
assert(!observer.store.has(marker));
console.log('PASS: offline queue, reload, stale edit, conflict, visibility refresh and transient retry');
// The Worker commits the PUT but the browser never receives its response.
const lostAck=restart(observer);
await until(()=>lostAck.badge.dataset.sync==='ok');
const send=lostAck.ctx.fetch;
let puts=0;
lostAck.ctx.fetch=async(path,options)=>{
 const response=await send(path,options);
 if(options.method==='PUT'&&++puts===1){
  assert(response.ok);
  throw new TypeError('response lost');
 }
 return response;
};
lostAck.evaluate('storage.write({...storage.read(),theme:2})');
await lostAck.click('Синхронизировать сейчас');
assert.equal(puts,1);
const committed=await snapshot();
lostAck.events.online();
await until(()=>lostAck.badge.dataset.sync==='ok');
assert.deepEqual(await snapshot(),committed);
assert.equal(lostAck.local().theme,2);
assert.equal(puts,1);
assert(!lostAck.store.has(marker));
// A transient error on the first GET with a remembered key retries without a page reload.
const reload=device(lostAck.local(),lostAck.store,"",cookie,new Map(chromeKeys),false,false);
const readRemote=reload.ctx.fetch;
let attempts=0;
reload.ctx.fetch=async(path,options)=>{
 if(path==='/api/sync'&&options.method==='GET'&&++attempts===1)throw new TypeError('interrupted');
 return readRemote(path,options);
};
await until(()=>attempts>=1);
await delay(3050);
await until(()=>reload.badge.dataset.sync==='ok');
assert.equal(attempts,2);
assert.deepEqual(reload.local(),lostAck.local());
assert.deepEqual(await snapshot(),committed);
// A newer edit made while a successful PUT is in flight must be sent afterwards.
const whileSaving=restart(reload);
await until(()=>whileSaving.badge.dataset.sync==='ok');
const transmit=whileSaving.ctx.fetch;
let uploads=0;
whileSaving.ctx.fetch=async(path,options)=>{
 const response=await transmit(path,options);
 if(options.method==='PUT'&&++uploads===1){
  whileSaving.evaluate('storage.write({...storage.read(),theme:4})');
 }
 return response;
};
whileSaving.evaluate('storage.write({...storage.read(),theme:3})');
await whileSaving.click('Синхронизировать сейчас');
await until(()=>uploads===2&&whileSaving.badge.dataset.sync==='ok');
const verify=restart(lostAck);
await until(()=>verify.local().theme===4);
assert.deepEqual(verify.local(),whileSaving.local());
console.log('PASS: lost acknowledgement, startup retry and edits during save');
// The device panel loads only on demand and uses real Worker routes.
await login(id);
await login(id);
const devices=await reopen(original,await login(id));
const fold=devices.find('Активные сеансы').parentNode;
assert.equal(fold.open,false);
assert(!devices.requests.some(([path])=>path==='/api/sessions'));
fold.open=true;
await fold.ontoggle();
assert(devices.find('Текущий сеанс'));
const countOthers=()=>tree(fold).filter(el=>el.textContent==='Завершить сеанс').length;
const before=countOthers();
assert(before>=2);
devices.ctx.confirm=()=>false;
await devices.click('Завершить сеанс');
assert.equal(countOthers(),before);
devices.ctx.confirm=()=>true;
await devices.click('Завершить сеанс');
assert.equal(countOthers(),before-1);
await devices.click('Выйти на всех устройствах, кроме этого');
assert(devices.find('Остальные сеансы завершены.'));
assert.equal(countOthers(),0);
assert.deepEqual(devices.local().entries,original.entries);
devices.ctx.offline=true;
await devices.click('Обновить список');
assert(devices.find('Не удалось загрузить сеансы. Проверь интернет и повтори попытку.'));
devices.ctx.offline=false;
await devices.click('Обновить список');
assert(devices.find('Открыт только этот сеанс.'));
sqlite.close();
console.log('PASS: encrypted sync, Worker/D1, opt-in, trusted keys, reload, unavailable key, offline startup, account isolation, restore, conflicts, pause and deletion.');
