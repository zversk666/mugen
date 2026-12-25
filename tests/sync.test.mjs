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
 addEventListener(){}
 reportValidity(){return true}
}
const tree=node=>[node,...(node.children||[]).flatMap(tree)];
const original={onboardingComplete:true,theme:1,entries:{'2026-01-01':{note:'private-text'}}};
function device(initial,existing,hash='',session=cookie){
 const store=new Map(existing),screen=new Element('main'),nav=new Element('nav'),root=new Element('html');
 root.dataset.mugenCloud='true';
 if(initial)store.set('mugen:v1',JSON.stringify(initial));
 const events={},requests=[];
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const document={documentElement:root,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),
  createTextNode:t=>({textContent:t}),querySelector:s=>s==='#screen'?screen:s==='#nav'?nav:new Element('meta'),
  addEventListener:(k,fn)=>events[k]=fn};
 const ctx=vm.createContext({document,window:{addEventListener:(k,fn)=>events[k]=fn},localStorage,
  location:{hash,pathname:'/'},history:{replaceState(){ctx.location.hash=''}},session,navigator:{},crypto,console,TextEncoder,TextDecoder,AbortController,atob,btoa,
  setTimeout,clearTimeout,queueMicrotask,confirm:()=>true,offline:false,
  fetch:async(path,options)=>{
   if(ctx.offline)throw Error('offline');
   requests.push([path,options.body]);
   return worker.fetch(new Request(origin+path,{...options,headers:{Origin:origin,Cookie:ctx.session,...options.headers}}),env);
  }});
 const evaluate=src=>vm.runInContext(src,ctx);
 for(const file of ['home.js','sync.js','app.js'])evaluate(read(file));
 if(initial&&!hash)evaluate('show(4)');
 const find=text=>tree(screen).find(n=>n.textContent===text);
 const click=async text=>{
  const button=find(text);
  assert(button,'Missing '+text+' / '+tree(screen).map(n=>n.textContent).filter(Boolean).slice(0,14));
  await button.onclick();await delay(15);
 };
 const input=value=>{tree(screen).find(n=>n.attrs?.['aria-label']==='Ключ восстановления'||n.attrs?.['aria-label']==='Вставь сохранённый ключ').value=value};
 return {click,find,input,screen,store,events,ctx,requests,evaluate,local:()=>JSON.parse(localStorage.getItem('mugen:v1'))};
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
assert.equal(a.local().theme,3);
await a.click('Выключить синхронизацию');
a.evaluate('storage.write({...storage.read(),theme:5})');
await delay(900);
assert.deepEqual(await snapshot(),second);
// Reopening keeps local edits and the last acknowledgement but never the key.
const c=device(a.local(),a.store);
await delay(20);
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
sqlite.close();
console.log('PASS: encrypted sync via Worker, D1 adapter and two clients, opt-in, account isolation, restore, offline, conflict, pause and deletion.');
