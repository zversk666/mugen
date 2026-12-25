const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
process.env.TZ='Asia/Novosibirsk';
const events={},local=new Map(),storage={read:()=>data};
let posted=[],sub=null,cache,notify,focused=false,lastDay,shown=0;
class Item{
 constructor(tag){this.tag=tag;this.children=[];this.value=''}
 replaceChildren(...items){this.children=items}
 append(...items){this.children.push(...items)}
 setAttribute(){}
}
const self={registration:{scope:'https://mugen.test/',showNotification:async(name,options)=>{shown++;notify={name,...options}}},
 clients:{matchAll:async()=>[{url:'https://mugen.test/',focus:()=>focused=true}]},addEventListener:(name,fn)=>events[name]=fn};
const data={lastStart:'2026-12-01',cycleLength:28,periodLength:5,entries:{secret:'private'}};
const pushManager={getSubscription:async()=>sub,subscribe:async options=>{
 assert.equal(options.userVisibleOnly,true);
 sub={endpoint:'https://web.push.apple.com/QTestDevice',unsubscribe:async()=>{sub=null;return true}};
 return sub;
}};
class MessageChannel{
 constructor(){this.port1={close(){}};this.port2={send:()=>this.port1.onmessage({data:'reminders-v1'}),close(){}}}
}
const records=new Map(),historyCache={
 keys:async()=>[...records.keys()].map(url=>({url})),
 put:async(k,v)=>records.set(k,await v.text()),
 match:async k=>records.has(k)?new Response(records.get(k)):undefined,
 delete:async k=>records.delete(k)
};
const ctx=vm.createContext({mugenAvatarURL:id=>id+'.webp',MessageChannel,setTimeout,clearTimeout,window:{PushManager:{},Notification:{},addEventListener(){}},self,storage,
 navigator:{standalone:true,serviceWorker:{ready:Promise.resolve({pushManager,active:{postMessage:(m,[port])=>port.send()}})}},Notification:{permission:'granted'},
 document:{documentElement:{dataset:{mugenCloud:'true'}},createElement:t=>new Item(t),addEventListener(){}},
 localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
 caches:{open:async name=>name==='mugen-history-v1'?historyCache:({put:async(k,v)=>{if(k==='./reminder-last-day')lastDay=await v.text();else cache=await v.json()},
 match:async k=>k==='./reminder-last-day'?(lastDay?new Response(lastDay):undefined):Response.json(cache)})},
 Response,Date,crypto,atob,btoa,queueMicrotask,fetch:async(url,options)=>{
  posted.push(options);return Response.json({key:'AQID'});
 }});
for(const f of ['home.js','reminders.js','sw.js'])vm.runInContext(src(f),ctx);
const api=vm.runInContext('mugenReminders',ctx);
const prefs={diary:false,before:true,start:true,time:'02:10',days:2,private:true};
const plan=(p=prefs,t='2026-12-25T05:30')=>JSON.parse(JSON.stringify(ctx.mugenReminderPlan(data,p,new Date(t))));
const due=Date.parse('2026-12-26T19:10Z')/60000;
assert.deepEqual(plan().schedule,{daily:false,times:[due,due+2880]});
assert.deepEqual(plan().display,{});
assert(plan(prefs,'2026-12-30T00:00').waiting);
assert.deepEqual(plan({...prefs,diary:true}).schedule,{daily:true,times:[due-1440]});
assert.deepEqual(plan({...prefs,before:false}).schedule.times,[due+2880]);
const voices=vm.runInContext('mugenVoices',ctx);
assert.equal(Object.keys(voices).length,8);
for(const [name,...lines] of Object.values(voices))assert.equal(new Set(lines).size,8,name);
const hybrid={...prefs,hybrid:true,diary:true,private:false};
const messages=plan(hybrid,'2026-12-01T01:00').display.messages;
const heroes=new Set();
for(const [day,msg] of Object.entries(messages)){
 heroes.add(msg.name);
 assert.equal(typeof msg.line,'string');
 const n=ctx.mugenOrdinal(day);
 if(n%14&&n%4&&day<'2026-12-29'){
  const phase=ctx.mugenCycle(data,day).phase;
  const hero={start:'sukuna',period:'sukuna',follicular:'gojo',ovulation:'yuta',luteal:'megumi'}[phase];
  assert.equal(msg.name,voices[hero][0]);
 }
}
assert(heroes.size>=6);
const symbols=new Set();
for(const [id,[name]] of Object.entries(voices)){
 const fixed=plan({...hybrid,favorite:id});
 const rows=Object.values(fixed.display.messages);
 assert(rows.every(v=>v.name===name&&v.symbol));
 assert.equal(new Set(rows.slice(0,8).map(v=>v.line)).size,8);
 assert(fixed.display.fallback.every(v=>v.name===name&&v.symbol===rows[0].symbol));
 symbols.add(rows[0].symbol);
 assert.deepEqual(fixed.schedule,plan(hybrid).schedule);
 assert.deepEqual(plan({...hybrid,private:true,favorite:id}).display.messages,fixed.display.messages);
}
assert.equal(symbols.size,8);
assert.deepEqual(plan({...hybrid,favorite:'constructor'}),plan(hybrid));
const privateHybrid={...hybrid,private:true};
const privateDisplay=plan(privateHybrid).display;
assert.deepEqual(privateDisplay,JSON.parse(JSON.stringify(ctx.mugenReminderPlan({},privateHybrid,new Date('2026-12-25T05:30')).display)));
assert(!JSON.stringify(privateDisplay).includes('secret'));
assert(!privateDisplay.events&&!privateDisplay.diary);
assert.deepEqual(plan(hybrid).schedule,plan({...hybrid,hybrid:false}).schedule);
const single=ctx.mugenReminderPlan(data,hybrid,new Date('2026-12-29T01:00'));
assert.equal(single.schedule.times.length,1);
assert.equal(single.schedule.times[0],due+2880);
const alreadySent=ctx.mugenReminderPlan(data,hybrid,new Date('2026-12-29T01:00'),'2026-12-29');
assert.equal(alreadySent.schedule.times[0],due+4320);
const rotation=new Set();
for(let i=0;i<60;i++){
 const day=ctx.mugenDate(ctx.mugenOrdinal('2026-01-01')+i);
 rotation.add(ctx.mugenVoiceFor(day,'period',null,true,'09:00').name);
}
assert.equal(rotation.size,8);
const root=new Item('div'),tree=n=>[n,...(n.children||[]).flatMap(tree)];
const find=text=>tree(root).find(n=>n.textContent===text);
async function event(name){
 let done;events[name]({notification:{data:notify?.data,close(){}},waitUntil:p=>done=p});await done;
}
(async()=>{
 api.mount(root);
 const fold=root.children[0];fold.open=true;fold.ontoggle();await new Promise(setImmediate);
 assert(!sub);
 await find('Включить уведомления').onclick();
 assert(sub);
 assert.equal(posted[1].method,'PUT');
 assert.deepEqual(Object.keys(JSON.parse(posted[1].body)).sort(),['daily','endpoint','times']);
 assert(!posted[1].body.includes('private'));
 assert.deepEqual(cache,{});
 await event('push');assert.equal(notify.body,'У тебя напоминание');
 assert.equal(notify.icon,'./gojo-192.png');
 const toggle=find('Гибридный режим · Реплики персонажей');
 const checkbox=tree(root).find(item=>item.children?.includes(toggle)).children[0];
 const sender=find('Кто присылает уведомления'),favorite=sender.children[0];
 assert(sender.hidden);assert.equal(favorite.value,'auto');
 checkbox.checked=true;checkbox.onchange();
 assert(!sender.hidden);assert.equal(favorite.children.length,9);
 favorite.value='gojo';favorite.onchange();
 assert(find('MUGEN · ∞ Сатору Годзё'));
 assert(tree(root).some(n=>n.textContent?.startsWith('MUGEN · ')));
 await find('Сохранить уведомления').onclick();
 assert.deepEqual(Object.keys(JSON.parse(posted.at(-1).body)).sort(),['daily','endpoint','times']);
 assert.equal(JSON.parse(local.get('mugen:reminders:v1')).prefs.favorite,'gojo');
 const today=ctx.mugenDay();
 const voice=cache.messages[today];
 assert(voice);
 await event('push');assert.equal(notify.name,'MUGEN · ∞ Сатору Годзё');assert.equal(notify.body,voice.line);
 delete cache.messages[today];
 await event('push');assert.equal(notify.name,'MUGEN · ∞ Сатору Годзё');
 assert(voices.gojo.includes(notify.body));
 cache.messages[today]=voice;
 const current=new Date();
 cache.time=String(current.getHours()).padStart(2,'0')+':'+String(current.getMinutes()).padStart(2,'0');
 cache.diary=true;cache.events=[[Math.floor(Date.now()/60000),'start']];
 const count=shown;
 await event('push');
 assert.equal(shown,count+1);assert.equal(lastDay,today);
 assert(notify.body.includes(voice.line));assert.match(notify.body,/месячных/);assert.match(notify.body,/дневник/);
 cache={diary:true,events:[[Math.floor(Date.now()/60000),'start']]};
 await event('push');assert.match(notify.body,/месячных/);assert.match(notify.body,/дневник/);
 await event('notificationclick');assert(focused);
 assert.equal(records.size,shown+1);
 assert(records.has('./seen/'+notify.data.id));
 assert(!JSON.stringify([...records]).includes(sub.endpoint));
 const show=self.registration.showNotification;
 self.registration.showNotification=async()=>{throw Error('denied')};
 await assert.rejects(event('push'),/denied/);
 assert.equal(records.size,shown+1);
 self.registration.showNotification=show;
 const line=new Item('div'),page=new Item('main');
 api.history(line,page);
 const bell=line.children[0],badge=bell.children[0],locate=label=>tree(page).find(x=>x.textContent===label);
 await bell.onclick();
 assert.equal(badge.textContent,String(shown-1));
 assert(locate('Сатору Годзё'));assert(locate(voice.line));
 assert(tree(page).some(n=>n.src==='gojo.webp'));
 await locate('Отметить прочитанным').onclick();
 assert.equal(badge.textContent,String(shown-2));
 await locate('Прочитать все').onclick();assert(badge.hidden);
 await locate('Удалить').onclick();assert.equal(records.size,(shown-1)*2);
 ctx.confirm=()=>false;
 await locate('Очистить').onclick();assert(records.size);
 ctx.confirm=()=>true;
 await locate('Очистить').onclick();assert.equal(records.size,0);
 assert(locate('Здесь появятся новые уведомления.'));
 assert.equal(cache.diary,true);assert(sub);
 await find('Проверить доставку').onclick();assert.equal(posted.at(-1).method,'POST');
 const sendTest=()=>find('Проверить доставку').onclick();
 const normal=ctx.fetch;
 for(const [status,error] of [[404,'missing'],[409,'changed']]){
  const calls=[];
  ctx.fetch=async(path,options)=>{
   calls.push(options.method);
   if(options.method==='POST')assert.deepEqual(JSON.parse(options.body),{endpoint:sub.endpoint});
   return calls.length===1?Response.json({error},{status}):Response.json({ok:true});
  };
  await sendTest();
  assert.deepEqual(calls,['POST','PUT','POST']);
  assert(find('Служба доставки приняла запрос. Проверь уведомления iPhone.'));
 }
 for(const [status,detail,message] of [[410,{},'устарела'],[502,{error:'delivery',appleStatus:403,reason:'BadJwtToken'},'Apple 403 · BadJwtToken'],[502,{error:'unreachable'},'связаться с Apple'],[504,{error:'timeout'},'не дождался'],[429,{},'Подожди минуту'],[503,{},'MUGEN 503 · API'],[503,{error:'push_unavailable',stage:'IMPORT'},'MUGEN 503 · IMPORT'],[503,{error:'push_unavailable',stage:'LIMIT'},'MUGEN 503 · LIMIT'],[503,{error:'push_unavailable',stage:'private-value'},'MUGEN 503 · API']]){
  let attempts=0;
  ctx.fetch=async()=>{attempts++;return Response.json(detail,{status})};
  await sendTest();
  assert.equal(attempts,1);
  assert(tree(root).some(n=>n.textContent?.includes(message)),message);
 }
 const again=new Item('div');api.mount(again);
 assert.equal(tree(again).find(n=>n.textContent==='Кто присылает уведомления').children[0].value,'gojo');
 ctx.fetch=normal;
 await find('Отключить уведомления').onclick();assert(!sub);assert.equal(local.size,0);
 assert(posted.some(p=>p.method==='DELETE'));
 console.log('PASS: local times, forecast, daily privacy, combined notifications, click, subscription and opt-out');
})().catch(err=>{console.error(err);process.exit(1)});
