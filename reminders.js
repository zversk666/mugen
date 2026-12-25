// Device-only preferences. Use local calendar days, including across UTC midnight.
function mugenReminderPlan(data,prefs,now=new Date()){
 const today=mugenDay(now),next=mugenCycle(data,today).next;
 const at=day=>Math.floor(new Date(day+'T'+prefs.time+':00').getTime()/60000);
 const current=Math.floor(now.getTime()/60000);
 const events=[];
 if(next&&prefs.before)events.push([at(mugenDate(mugenOrdinal(next)-prefs.days)),'before']);
 if(next&&prefs.start)events.push([at(next),'start']);
 const future=events.filter(([time])=>time>current);
 const daily=at(today)>current?at(today):at(mugenDate(mugenOrdinal(today)+1));
 return {
  schedule:{daily:prefs.diary,times:prefs.diary?[daily]:future.map(([time])=>time)},
  display:prefs.private?{}:{diary:prefs.diary,events},
  waiting:!prefs.diary&&!future.length
 };
}
const mugenReminders=(()=>{
 const key='mugen:reminders:v1',cacheName='mugen-reminders-v1';
 const node=mugenNode,button=mugenButton;
 let busy=false,dirty=false,notice;
 function read(){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
 function write(data){localStorage.setItem(key,JSON.stringify(data))}
 function tell(message){if(notice)notice.textContent=message}
 function available(){return document.documentElement.dataset.mugenCloud==='true'&&
  ('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window)}
 const encode=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 async function api(method,device,body){
  const headers={'Content-Type':'application/json'};
  if(device)headers['X-Mugen-Device']=device;
  const response=await fetch('/api/push',{method,headers,cache:'no-store',credentials:'same-origin',redirect:'error',
   body:body?JSON.stringify(body):undefined});
  if(!response.ok)throw Error(String(response.status));
  return response.json();
 }
 async function display(data){
  const cache=await caches.open(cacheName);
  await cache.put('./reminder-display',new Response(JSON.stringify(data)));
 }
 async function update(state,sub,force){
  const plan=mugenReminderPlan(storage.read()||{},state.prefs);
  await display(plan.display);
  const marker=JSON.stringify(plan.schedule);
  if(force||state.sent!==marker||Date.now()-state.updated>=86400000){
   await api('PUT',state.device,{endpoint:sub.endpoint,...plan.schedule});
   write({...state,sent:marker,updated:Date.now()});
  }
  tell(plan.waiting?'Включено. Ждём новый прогноз цикла.':'Уведомления включены на этом устройстве.');
 }
 async function remove(state){
  await display({});
  const registration=await navigator.serviceWorker.ready;
  const sub=await registration.pushManager.getSubscription();
  if(sub)await sub.unsubscribe();
  await api('DELETE',state.device);
  localStorage.removeItem(key);
  tell('Уведомления отключены.');
 }
 async function sync(){
  const state=read();
  if(!state||!available())return;
  if(busy){dirty=true;return}
  busy=true;
  try{
   if(state.stop||Notification.permission==='denied'){
    await remove(state);return;
   }
   const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();
   if(!sub){tell('Подписка недоступна. Включи уведомления заново.');return}
   await update(state,sub,false);
  }catch{tell('Расписание не обновлено. Повторим при подключении к сети.')}
  finally{finish()}
 }
 function finish(){
  busy=false;
  if(dirty){dirty=false;queueMicrotask(sync)}
 }
 function mount(card){
  const fold=node('details','settings-fold'),panel=node('div','home-form reminder-panel');
  fold.append(node('summary','','Уведомления'),panel);card.append(fold);
  if(!available()||(!navigator.standalone&&!window.matchMedia('(display-mode: standalone)').matches)){
   panel.append(node('p','home-muted','На iPhone с iOS 16.4 или новее открой MUGEN в Safari, выбери «Поделиться» → «На экран Домой» и запусти с иконки. Нужна версия Cloudflare.'));
   return;
  }
  const state=read(),prefs=state?.prefs||{diary:true,before:true,start:true,private:true,days:2,time:'20:00'};
  function toggle(label,checked){
   const row=node('label','reminder-row'),input=node('input');
   input.type='checkbox';input.checked=checked;
   row.append(input,node('span','',label));panel.append(row);return input;
  }
  const diary=toggle('Ежедневное напоминание о дневнике',prefs.diary);
  const before=toggle('До предполагаемого начала месячных',prefs.before);
  const days=node('select'),advance=node('label','home-field','Напомнить заранее');
  for(const [n,text] of [[1,'За 1 день'],[2,'За 2 дня'],[3,'За 3 дня'],[5,'За 5 дней'],[7,'За неделю']]){
   const option=node('option','',text);option.value=String(n);days.append(option);
  }
  days.value=String(prefs.days);advance.append(days);panel.append(advance);
  before.onchange=()=>{advance.hidden=!before.checked};before.onchange();
  const start=toggle('В день предполагаемого начала',prefs.start);
  const time=node('input'),label=node('label','home-field','Местное время');
  time.type='time';time.value=prefs.time;label.append(time);panel.append(label);
  const privacy=toggle('Приватный текст на экране',prefs.private);
  const preview=node('small','home-muted');panel.append(preview);
  privacy.onchange=()=>{preview.textContent=privacy.checked?'«У тебя напоминание» — без подробностей.':'Текст может упоминать месячные и дневник на экране блокировки.'};
  privacy.onchange();
  panel.append(node('small','home-muted','Одно уведомление в выбранное время. Прогноз относится к следующему циклу. Для подключения войди в аккаунт. Сервер получит адрес подписки и время отправки. Без ежедневного напоминания по датам отправки можно узнать прогноз. После выхода напоминания продолжатся до отключения.'));
  const status=node('p','home-muted',state?'Проверяем подписку…':'Уведомления выключены.');
  notice=status;status.setAttribute('role','status');
  let registration,publicKey,existing,ready=false;
  async function checkWorker(worker){
   if(!worker)return false;
   const channel=new MessageChannel();
   try{
    return await new Promise(resolve=>{
     const timeout=setTimeout(()=>resolve(false),4000);
     channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data==='reminders-v1')};
     worker.postMessage('mugen-check-reminders',[channel.port2]);
    });
   }finally{channel.port1.close()}
  }
  const send=button('Проверить доставку',async()=>{
   if(busy)return;
   busy=true;
   try{await api('POST',read().device);tell('Служба доставки приняла запрос. Проверь уведомления iPhone.')}
   catch(e){tell(e.message==='429'?'Подожди минуту перед повтором.':'Не удалось отправить. Проверь интернет и сохрани настройки снова.')}
   finally{finish()}
  });
  const off=button('Отключить уведомления',async()=>{
   const current=read();
   if(busy||!current)return;
   busy=true;
   try{
    write({...current,stop:true});await remove(current);
    existing=null;refresh();await prepare();
   }catch{tell('Отключение не подтверждено. Повторим при подключении. При необходимости отключи уведомления в настройках iPhone.')}
   finally{finish()}
  });
  const save=button('Включить уведомления',async()=>{
   if(busy||!ready||!registration)return;
   if(!diary.checked&&!before.checked&&!start.checked){tell('Выбери хотя бы одно напоминание.');return}
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.value)){tell('Выбери время уведомления.');return}
   busy=true;
   try{
    // Safari requires subscription to start directly in the button handler.
    const sub=existing||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
    existing=sub;
    const updated={device:read()?.device||encode(crypto.getRandomValues(new Uint8Array(32))),
     prefs:{diary:diary.checked,before:before.checked,start:start.checked,private:privacy.checked,days:Number(days.value),time:time.value}};
    write(updated);
    await update(updated,sub,true);
   }catch(e){
    tell(Notification.permission==='denied'?'Разреши уведомления для MUGEN в настройках iPhone.':
     e.message==='401'?'Войди в аккаунт и снова открой уведомления.':'Подключение не подтверждено. Проверь разрешение и интернет, затем повтори.');
   }finally{refresh();finish()}
  });
  function refresh(){
   const current=read();
   save.textContent=current&&!current.stop?'Сохранить уведомления':'Включить уведомления';
   off.hidden=!current;send.hidden=!current?.sent||!!current.stop;
   save.disabled=!ready||(!existing&&!publicKey);
  }
  async function prepare(){
   try{
    registration=await navigator.serviceWorker.ready;
    ready=await checkWorker(registration.active);
    if(!ready){tell('Обновляется MUGEN. Закрой все окна приложения и запусти его снова.');return}
    existing=await registration.pushManager.getSubscription();
    if(existing&&!read()){
     ready=false;
     tell('Найдена прежняя подписка без настроек. Сбрось её, чтобы подключить заново.');
     if(!panel.querySelector('.reset-subscription'))panel.append(button('Сбросить прежнюю подписку',async()=>{
      try{await existing.unsubscribe();await prepare()}
      catch{tell('Не удалось сбросить подписку. Повтори при подключении к сети.')}
     },'home-button reset-subscription'));
     return;
    }
    panel.querySelector?.('.reset-subscription')?.remove();
    if(!read()?.sent||!existing)publicKey=decode((await api('GET')).key);
    if(read())await sync();
    else if(Notification.permission==='denied')tell('Разреши уведомления для MUGEN в настройках iPhone.');
   }catch(e){tell(e.message==='401'?'Для подключения войди в аккаунт MUGEN.':'Не удалось проверить подписку. Открой раздел заново при подключении.')}
   finally{refresh()}
  }
  panel.append(status,save,send,off);refresh();
  fold.ontoggle=()=>{if(fold.open)prepare()};
 }
 window.addEventListener('online',sync);
 window.addEventListener('pageshow',sync);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 return {mount,sync};
})();
