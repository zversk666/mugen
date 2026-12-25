const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
process.env.TZ='Asia/Novosibirsk';
const events={},local=new Map(),storage={read:()=>data};
let posted=[],sub=null,cache,notify,focused=false;
class Item{
 constructor(tag){this.tag=tag;this.children=[];this.value=''}
 append(...items){this.children.push(...items)}
 setAttribute(){}
}
const self={registration:{scope:'https://mugen.test/',showNotification:async(name,options)=>notify={name,...options}},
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
const ctx=vm.createContext({MessageChannel,setTimeout,clearTimeout,window:{PushManager:{},Notification:{},addEventListener(){}},self,storage,
 navigator:{standalone:true,serviceWorker:{ready:Promise.resolve({pushManager,active:{postMessage:(m,[port])=>port.send()}})}},Notification:{permission:'granted'},
 document:{documentElement:{dataset:{mugenCloud:'true'}},createElement:t=>new Item(t),addEventListener(){}},
 localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
 caches:{open:async()=>({put:async(k,v)=>cache=await v.json(),match:async()=>Response.json(cache)})},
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
const root=new Item('div'),tree=n=>[n,...(n.children||[]).flatMap(tree)];
const find=text=>tree(root).find(n=>n.textContent===text);
async function event(name){
 let done;events[name]({notification:{close(){}},waitUntil:p=>done=p});await done;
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
 cache={diary:true,events:[[Math.floor(Date.now()/60000),'start']]};
 await event('push');assert.match(notify.body,/месячных/);assert.match(notify.body,/дневник/);
 await event('notificationclick');assert(focused);
 await find('Проверить доставку').onclick();assert.equal(posted.at(-1).method,'POST');
 await find('Отключить уведомления').onclick();assert(!sub);assert.equal(local.size,0);
 assert(posted.some(p=>p.method==='DELETE'));
 console.log('PASS: local times, forecast, daily privacy, combined notifications, click, subscription and opt-out');
})().catch(err=>{console.error(err);process.exit(1)});
