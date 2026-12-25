// Original lines. Only the local notification preview and worker see the selection.
const mugenVoices={
 sukuna:['Рёмэн Сукуна',
  'Сегодня разрешаю тебе отдохнуть. Дважды повторять не стану.',
  'Мир подождёт. Я так решил.',
  'Кто там требует от тебя невозможного? Назови имя.',
  'Отложи дела. Считай это приказом короля.',
  'Трон свободен. Устраивайся поудобнее.',
  'Если кто-то помешает твоей тишине, зови меня.',
  'Хватит доказывать, что ты сильная. Я уже заметил.',
  'Выбирай, чем себя побаловать. Сегодня я великодушен.'],
 gojo:['Сатору Годзё',
  'У сильнейшего есть план. Начнём с чего-нибудь сладкого?',
  'Шесть глаз видят, что ты заслужила перерыв.',
  'Кто сегодня сияет ярче меня? Ладно, признаю. Ты.',
  'Я поставил Бесконечность между тобой и чужой суетой.',
  'Есть минутка? Расскажи, что сегодня удалось.',
  'Предлагаю миссию особого ранга. Найди повод улыбнуться.',
  'Спорим, ты успела больше, чем думаешь?',
  'Сладкое на мне. Выбор десерта за тобой.'],
 yuta:['Юта Оккоцу',
  'Рика оставила тебе место рядом с нами.',
  'Если трудно подобрать слова, можно просто посидеть рядом.',
  'Знаешь, мне тоже иногда нужно немного времени для себя.',
  'Я хотел спросить, как ты. Можешь ответить одним словом.',
  'Рика говорит, ты сегодня отлично справилась. Я согласен.',
  'Давай запомним хотя бы одну хорошую мелочь.',
  'Можно передумать и выбрать то, что тебе сейчас по душе.',
  'Я немного волнуюсь за тебя. Удалось побыть в тишине?'],
 megumi:['Мэгуми Фусигуро',
  'Псы уже у двери. Пройдёмся?',
  'Я прикрою. Возьми паузу.',
  'Оставь одно важное дело. Остальные подождут.',
  'Нужна тишина? Я понимаю.',
  'Если планы изменились, составим другие.',
  'Белый пёс лёг рядом с тобой. Кажется, ты ему нравишься.',
  'Зови, если нужна помощь. Даже по мелочам.',
  'Отдохни немного. Я постою на страже.'],
 itadori:['Юдзи Итадори',
  'Эй, как ты? Я весь внимание!',
  'Выбирай фильм. Попкорн я уже нашёл!',
  'Давай дадим друг другу пять за самую маленькую победу!',
  'А что сегодня заставило тебя улыбнуться?',
  'Если день вышел так себе, я всё равно в твоей команде!',
  'Ставлю на тебя целую порцию рамена!',
  'Есть минутка? Расскажи самое интересное за день!',
  'Даже у Чёрной вспышки есть паузы. Устроим одну?'],
 nanami:['Кэнто Нанами',
  'Перерыв внесён в расписание. Прошу его соблюдать.',
  'Сверхурочных сегодня не будет.',
  'За свежим хлебом стоит выйти пораньше.',
  'Чужая срочность не всегда требует вашего участия.',
  'Предлагаю отложить этот вопрос до завтра.',
  'Время на себя тоже стоит учитывать в планах.',
  'Работа подождёт. Кофе уже остывает.',
  'У вас есть полное право закончить на сегодня.'],
 toji:['Тодзи Фусигуро',
  'За эту миссию не платят. Отдыхай.',
  'Мой совет? Сбереги силы для стоящего дела.',
  'На этот раз ставлю на тебя.',
  'Занята? Я могу подождать. Недолго.',
  'Выбери удобный момент. Торопиться незачем.',
  'Иногда лучший ход — уйти пораньше.',
  'Перекусим? Только сегодня я угощаю.',
  'За совет денег не возьму. Сделай паузу.'],
 geto:['Сугуру Гэто',
  'Я заварил чай. Найдёшь минуту?',
  'Тишину тоже можно выбрать.',
  'Оставим беспокойные мысли за порогом.',
  'Даже в шумном городе есть тихие дворы. Поищем?',
  'Чужие ожидания порой слишком тяжелы. Оставь их здесь.',
  'У меня есть время выслушать тебя.',
  'Давай прогуляемся, пока Сатору нас не нашёл.',
  'Какую часть этого дня ты хотела бы сохранить?']
};
const mugenVoiceSymbols={sukuna:'⛩️',gojo:'∞',yuta:'💍',megumi:'🐺',itadori:'⚡',nanami:'⏱️',toji:'🗡️',geto:'🌀'};
function mugenFavorite(value){
 return typeof value==='string'&&Object.hasOwn(mugenVoices,value)?value:'auto';
}
function mugenVoiceFor(day,phase,kind,privateText,time,choice){
 const n=mugenOrdinal(day);
 const regular=['sukuna','gojo','yuta','megumi','itadori'];
 const guests=['nanami','toji','geto'];
 const byPhase={start:'sukuna',period:'sukuna',follicular:'gojo',ovulation:'yuta',luteal:'megumi'};
 // Private rotation is independent of the cycle, including on forecast days.
 let hero=privateText?regular[n%5]:byPhase[phase]||'itadori';
 const fixed=mugenFavorite(choice);
 const guest=n%14===0;
 if(fixed!=='auto')hero=fixed;
 else if(guest)hero=guests[Math.floor(n/14)%3];
 else if(!privateText){
  if(kind==='start')hero='sukuna';
  else if(kind==='before')hero='megumi';
  else if(n%4===0&&phase!=='start')hero='itadori';
 }
 const [name,...lines]=mugenVoices[hero];
 const hour=Number(time.slice(0,2));
 const greeting=hour<5?'':hour<12?'Доброе утро! ':hour>=18?'Добрый вечер! ':'';
 const index=fixed!=='auto'?n:guest?Math.floor(n/42):hero==='itadori'?Math.floor(n/4)+n:n;
 return {name,symbol:mugenVoiceSymbols[hero],line:greeting+lines[index%lines.length]};
}
// Device-only preferences. Use local calendar days, including across UTC midnight.
function mugenReminderPlan(data,prefs,now=new Date(),lastDay=''){
 const today=mugenDay(now),parameters=mugenCycleParameters(data),next=mugenCycle(data,today,parameters).next;
 const at=day=>Math.floor(new Date(day+'T'+prefs.time+':00').getTime()/60000);
 const current=Math.floor(now.getTime()/60000);
 const events=[];
 if(next&&prefs.before)events.push([at(mugenDate(mugenOrdinal(next)-prefs.days)),'before']);
 if(next&&prefs.start)events.push([at(next),'start']);
 const future=events.filter(([time])=>time>current&&mugenDay(new Date(time*60000))!==lastDay);
 const daily=at(today)>current&&today!==lastDay?at(today):at(mugenDate(mugenOrdinal(today)+1));
 const display=prefs.private?{}:{diary:prefs.diary,events};
 if(prefs.hybrid){
  const messages={},favorite=mugenFavorite(prefs.favorite);
  function prepare(day){
   const kind=events.find(([minute])=>minute===at(day))?.[1];
   const phase=prefs.private?'':mugenCycle(data,day,parameters).phase;
   const voice=mugenVoiceFor(day,phase,kind,prefs.private,prefs.time,favorite);
   messages[day]=voice;
  }
  // Prepare local dates so a background push needs no access to the diary.
  for(let i=0;i<35;i++)prepare(mugenDate(mugenOrdinal(today)+i));
  if(!prefs.private)for(const [time] of future)prepare(mugenDay(new Date(time*60000)));
  // After a long absence use neutral lines instead of an outdated phase.
  const hero=favorite==='auto'?'itadori':favorite;
  const [name,...lines]=mugenVoices[hero];
  display.fallback=lines.map(line=>({name,symbol:mugenVoiceSymbols[hero],line}));
  display.messages=messages;
  display.time=prefs.time;
 }
 return {
  schedule:{daily:prefs.diary,times:prefs.diary?[daily]:future.map(([time])=>time)},
  display,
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
  if(!response.ok){
   const error=Error(String(response.status));
   error.info=await response.json().catch(()=>null);
   throw error;
  }
  return response.json();
 }
 async function display(data){
  const cache=await caches.open(cacheName);
  await cache.put('./reminder-display',new Response(JSON.stringify(data)));
 }
 async function update(state,sub,force){
  const cache=await caches.open(cacheName);
  const lastDay=await (await cache.match('./reminder-last-day'))?.text();
  const plan=mugenReminderPlan(storage.read()||{},state.prefs,new Date(),lastDay);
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
  const hybrid=toggle('Гибридный режим · Реплики персонажей',!!prefs.hybrid);
  const favorite=node('select'),sender=node('label','home-field','Кто присылает уведомления');
  const auto=node('option','','Автоматически');auto.value='auto';favorite.append(auto);
  for(const [id,[name]] of Object.entries(mugenVoices)){
   const option=node('option','',mugenVoiceSymbols[id]+' '+name);
   option.value=id;favorite.append(option);
  }
  favorite.value=mugenFavorite(prefs.favorite);
  sender.append(favorite);panel.append(sender);
  const preview=node('div','reminder-preview'),explanation=node('small','home-muted');
  preview.setAttribute('aria-live','polite');
  panel.append(node('small','home-muted','Пример уведомления'),preview,explanation);
  function refreshPreview(){
   sender.hidden=!hybrid.checked;
   const data=storage.read()||{};
   const options={diary:diary.checked,before:before.checked,start:start.checked,days:Number(days.value),
    private:privacy.checked,hybrid:hybrid.checked,favorite:favorite.value,time:time.value||'20:00'};
   const plan=mugenReminderPlan(data,options);
   const minute=plan.schedule.times[0];
   const day=mugenDay(minute?new Date(minute*60000):new Date());
   const voice=plan.display.messages?.[day]||plan.display.fallback?.[mugenOrdinal(day)%8];
   const kind=plan.display.events?.find(([at])=>at===minute)?.[1];
   const title=voice?'MUGEN · '+voice.symbol+' '+voice.name:'MUGEN';
   const parts=voice?[voice.line]:[];
   if(kind==='before')parts.push('По прогнозу скоро могут начаться месячные.');
   if(kind==='start')parts.push('Сегодня предполагаемое начало месячных.');
   if(plan.display.diary)parts.push('Время заполнить дневник.');
   const icon=node('img'),copy=node('div','reminder-copy');
   icon.src='./gojo-180.png';icon.alt='';
   copy.append(node('strong','',title),node('span','',parts.join(' ')||'У тебя напоминание'));
   preview.replaceChildren(icon,copy,node('small','',options.time));
   const rotation=hybrid.checked&&favorite.value==='auto';
   explanation.textContent=privacy.checked?
    (rotation?'Персонажи сменяются независимо от фазы. ':'')+'Цикл и дневник в тексте не упоминаются.':
    (rotation?'Герой зависит от предполагаемой фазы. Иногда приходят реплики других персонажей. ':'')+
    'На экране блокировки могут быть видны сведения о цикле и дневнике.';
  }
  for(const field of [hybrid,favorite,privacy,diary,days,start,time])field.onchange=refreshPreview;
  before.onchange=()=>{advance.hidden=!before.checked;refreshPreview()};
  refreshPreview();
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
  function deliveryError(e){
   const {error,appleStatus,reason,stage}=e.info||{};
   if(e.message==='503'){
    const steps={
     DEVICE:'Не удалось проверить устройство.',DB:'База уведомлений недоступна.',
     READ:'Не удалось прочитать подписку.',SAVE:'Не удалось сохранить подписку.',
     LIMIT:'Не удалось проверить лимит отправки.',KEYS:'Сервер не смог загрузить ключ уведомлений.',
     AUTH:'Не удалось прочитать кэш авторизации.',IMPORT:'Сервер не смог открыть ключ уведомлений.',
     SIGN:'Не удалось подписать запрос для Apple.',CLEANUP:'Не удалось удалить устаревшую подписку.',
     WORKER:'Сбой при обработке запроса.'
    };
    const code=error==='push_unavailable'&&Object.hasOwn(steps,stage)?stage:'API';
    return 'MUGEN 503 · '+code+'. '+(steps[code]||'Сервис уведомлений недоступен.')+' Передай этот код разработчику.';
   }
   if(e.message==='410')return 'Подписка iPhone устарела (410). Отключи уведомления в MUGEN и включи их заново.';
   if(error==='timeout')return 'Сервер MUGEN не дождался ответа Apple (504). Повтори через минуту.';
   if(error==='unreachable')return 'Сервер MUGEN не смог связаться с Apple (502). Повтори через минуту.';
   if(error==='delivery'&&Number.isInteger(appleStatus)){
    const code='Apple '+appleStatus+(/^[A-Za-z]{2,32}$/.test(reason||'')?' · '+reason:'');
    if(appleStatus===429||appleStatus>=500)return code+'. Служба доставки временно недоступна. Повтори позже.';
    if([401,403].includes(appleStatus)||['BadJwtToken','BadVapidPublicKey','BadAuthorizationHeader'].includes(reason))
     return code+'. Apple отклонила авторизацию сервера MUGEN. Перешли этот код разработчику.';
    return code+'. Apple отклонила запрос. Перешли этот код разработчику.';
   }
   const messages={
    400:'MUGEN отклонил параметры подписки (400). Сохрани настройки уведомлений заново.',
    401:'Войди в аккаунт MUGEN и сохрани уведомления снова (401).',
    403:'Проверка адреса приложения не пройдена (403). Открой MUGEN с экрана «Домой».',
    404:'Подписка не найдена на сервере (404). Сохрани уведомления заново.',
    409:'Подписка изменилась (409). Открой настройки уведомлений заново.',
    429:'Подожди минуту перед повтором.'
   };
   return messages[e.message]||(/^\d{3}$/.test(e.message)?'Ошибка доставки MUGEN ('+e.message+').':'Не удалось получить ответ MUGEN. Проверь подключение iPhone.');
  }
  const send=button('Проверить доставку',async()=>{
   if(busy||!ready||!registration)return;
   busy=true;
   try{
    if(Notification.permission==='denied'){tell('Разреши уведомления для MUGEN в настройках iPhone.');return}
    const current=read();
    if(!current?.sent||current.stop){tell('Сначала сохрани настройки уведомлений.');return}
    const sub=await registration.pushManager.getSubscription();
    if(!sub){tell('На iPhone нет активной подписки. Отключи уведомления в MUGEN и включи их заново.');return}
    const test=()=>api('POST',current.device,{endpoint:sub.endpoint});
    try{await test()}
    catch(e){
     // Retry only when the server confirms that it never attempted delivery.
     if(!((e.message==='404'&&e.info?.error==='missing')||(e.message==='409'&&e.info?.error==='changed')))throw e;
     await update(current,sub,true);
     await test();
    }
    tell('Служба доставки приняла запрос. Проверь уведомления iPhone.');
   }catch(e){tell(deliveryError(e))}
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
     prefs:{diary:diary.checked,before:before.checked,start:start.checked,private:privacy.checked,hybrid:hybrid.checked,favorite:favorite.value,days:Number(days.value),time:time.value}};
    write(updated);
    await update(updated,sub,true);
   }catch(e){
    tell(e.message==='503'?deliveryError(e):Notification.permission==='denied'?'Разреши уведомления для MUGEN в настройках iPhone.':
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
   }catch(e){tell(e.message==='503'?deliveryError(e):e.message==='401'?'Для подключения войди в аккаунт MUGEN.':'Не удалось проверить подписку. Открой раздел заново при подключении.')}
   finally{refresh()}
  }
  panel.append(status,save,send,off);refresh();
  fold.ontoggle=()=>{if(fold.open)prepare()};
 }
 window.addEventListener('online',sync);
 window.addEventListener('pageshow',sync);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 // Read receipts have their own keys so marking a deleted item cannot restore its text.
 let updateHistory;
 const refreshHistory=()=>updateHistory?.();
 navigator.serviceWorker?.addEventListener?.('message',e=>{
  if(e.data==='mugen-history')refreshHistory();
 });
 window.addEventListener('pageshow',refreshHistory);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHistory()});
 function history(line,root){
  const box=node('section','push-log'),list=node('div','push-items');
  const bell=button('',()=>{box.hidden=!box.hidden;bell.setAttribute('aria-expanded',String(!box.hidden));return refresh()},'push-bell');
  const count=node('b'),notice=node('small','home-muted');
  notice.setAttribute('role','status');
  bell.setAttribute('aria-label','История уведомлений');
  bell.setAttribute('aria-controls','push-history');bell.setAttribute('aria-expanded','false');
  bell.append(count);count.hidden=true;
  line.append(bell);
  box.hidden=true;box.id='push-history';
  box.append(node('h2','','История уведомлений'),node('small','home-muted','Только на этом устройстве. После выхода история остаётся здесь.'),notice,list);
  root.append(box);
  let revision=0,limit=20;
  async function refresh(){
   if(line.isConnected===false)return;
   const version=++revision;
   try{
    const log=await caches.open('mugen-history-v1');
    const keys=(await log.keys()).map(req=>req.url.split('/').slice(-2).join('/'));
    const seen=new Set(keys.filter(k=>k.startsWith('seen/')).map(k=>k.slice(5)));
    const ids=keys.filter(k=>k.startsWith('received/')).map(k=>k.slice(9)).sort().reverse();
    if(version!==revision)return;
    const unread=ids.filter(id=>!seen.has(id));
    count.hidden=!unread.length;count.textContent=unread.length>99?'99+':String(unread.length);
    bell.setAttribute('aria-label','История уведомлений. Непрочитанных '+unread.length);
    notice.textContent='';
    if(box.hidden){list.replaceChildren();return}
    const rows=await Promise.all(ids.slice(0,limit).map(async id=>{
     const response=await log.match('./received/'+id);
     return response&&{id,...await response.json()};
    }));
    if(version!==revision)return;
    const items=[];
    function action(text,fn,cls=''){
     return button(text,async()=>{
      try{await fn();await refresh()}catch{notice.textContent='Не удалось изменить историю. Попробуй ещё раз.'}
     },'push-action '+cls);
    }
    const mark=id=>log.put('./seen/'+id,new Response('1'));
    const remove=id=>Promise.all([log.delete('./received/'+id),log.delete('./seen/'+id)]);
    if(!ids.length)items.push(node('p','home-muted','Здесь появятся новые уведомления.'));
    else{
     const tools=node('div','push-tools');
     if(unread.length)tools.append(action('Прочитать все',()=>Promise.all(unread.map(mark))));
     tools.append(action('Очистить',async()=>{
      if(confirm('Удалить все уведомления из истории на этом устройстве?'))
       await Promise.all(keys.map(k=>log.delete('./'+k)));
     },'push-delete'));
     items.push(tools);
    }
    for(const row of rows.filter(Boolean)){
     const item=node('article','push-entry'),copy=node('div','push-text');
     const hero=Object.keys(mugenVoices).find(key=>mugenVoices[key][0]===row.sender);
     if(['nanami','toji','geto'].includes(hero))item.append(node('span','push-face',mugenVoiceSymbols[hero]));
     else{
      const img=node('img','push-face');img.alt='';img.src=hero?mugenAvatarURL(hero):'./gojo-180.png';item.append(img);
     }
     const date=new Date(row.at).toLocaleString('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
     copy.append(node('strong','',row.sender||'MUGEN'),node('small','home-muted',date),node('p','',row.body));
     const controls=node('div','push-tools');
     if(seen.has(row.id))controls.append(node('small','home-muted','Прочитано'));
     else controls.append(action('Отметить прочитанным',()=>mark(row.id)));
     controls.append(action('Удалить',()=>remove(row.id),'push-delete'));
     item.append(copy,controls);items.push(item);
    }
    if(ids.length>limit)items.push(action('Показать ещё',()=>{limit+=20}));
    list.replaceChildren(...items);
   }catch{if(version===revision)notice.textContent='Не удалось открыть историю на этом устройстве.'}
  }
  updateHistory=refresh;refresh();
 }
 return {mount,sync,history};
})();
