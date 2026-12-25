// Raw recovery text is never persisted. Trusted devices store a non-extractable CryptoKey.
const mugenSync = (() => {
 // Only an edit observed during active trusted sync may resume after a reload.
 // Store a fingerprint, never another diary or recovery key.
 const outbox='mugen:outbox:v1';
 function clearQueue(){
  try{localStorage.removeItem(outbox)}catch{}
 }
 async function queueEdit(s,text){
  if(!s.trusted)return;
  const entry=readJSON(trust),base=s.revision;
  if(!entry?.slot||entry.disabled||entry.id!==s.id)return;
  try{
   const hash=await digest(text);
   if(current(s)&&s.mode==='active'&&s.dirty&&s.revision===base&&local()===text&&readJSON(trust)?.slot===entry.slot)
    localStorage.setItem(outbox,JSON.stringify({slot:entry.slot,base,hash}));
  }catch{} // Without proof, startup will ask the user to compare copies.
 }
 let retryTimer;
 function retry(s){
  if(!current(s)||(s.mode!=='active'&&!(s.mode==='locked'&&s.trusted))||navigator.onLine===false||s.retries>=4)return;
  const wait=[3000,10000,30000,60000][s.retries++];
  retryTimer=setTimeout(()=>{if(current(s)&&!document.hidden)resume()},wait);
  retryTimer.unref?.();
 }
 const meta = 'mugen:sync:v1';
 let state, host, profileStatus, timer, pending=false;
 // A single trusted account per browser. The marker contains no usable key.
 const trust='mugen:trusted:v1';
 function readJSON(name){
  try{return JSON.parse(localStorage.getItem(name))}catch{return null}
 }
 function keyStore(action,slot,key){
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('mugen-sync-keys',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('keys');
   open.onerror=()=>reject(open.error);
   open.onblocked=()=>reject(Error('Хранилище занято. Закрой другие вкладки MUGEN.'));
   open.onsuccess=()=>{
    const db=open.result;
    try{
     const tx=db.transaction('keys',action==='get'?'readonly':'readwrite');
     const store=tx.objectStore('keys');
     const req=action==='put'?store.put(key,slot):store[action](slot);
     tx.oncomplete=()=>resolve(req.result);
     tx.onabort=()=>reject(tx.error||Error('Не удалось изменить ключ.'));
    }catch(error){reject(error)}
    finally{db.close()}
   };
  });
 }
 function badge(message='',tone=''){
  profileStatus?.(message||'Синхронизация выключена',tone,state?.mode==='compare'||!!(state?.error&&!state?.dirty));
  const node=document.getElementById?.('sync-status');
  if(!node)return;
  node.textContent=message||'Личный календарь';
  node.dataset.sync=tone;
 }
 function indicator(s){
  if(!s)return badge();
  if(s.mode==='compare')return badge('Копии различаются · Настройки','warn');
  if(s.mode==='active'&&navigator.onLine===false)return badge(s.dirty?'Офлайн · ждёт отправки':'Офлайн · на устройстве','warn');
  if(s.busy&&s.dirty)return badge('Сохраняем…','busy');
  if(s.dirty)return badge('Изменения только на устройстве','warn');
  if(s.error)return badge('Проверь синхронизацию в настройках','warn');
  if(s.busy)return badge('Синхронизация…','busy');
  if(s.mode==='active')return badge('В облаке · '+new Date(s.time).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),'ok');
  if(s.time)return badge('Синхронизация выключена');
  badge();
 }
 async function forget(){
  clearQueue();
  const entry=readJSON(trust);
  if(!entry)return;
  localStorage.removeItem(trust);
  if(entry.slot){
   try{await keyStore('delete',entry.slot)}
   catch{
    // Keep auto-unlock disabled, but retain a deletion handle for a retry.
    if(!readJSON(trust))localStorage.setItem(trust,JSON.stringify({...entry,disabled:true}));
    throw Error('Автовход по ключу выключен. Не удалось удалить ключ. Повтори удаление.');
   }
  }
 }
 async function disable(){
  stop();
  try{await forget();return true}
  catch{badge('Не удалось удалить ключ · Настройки','warn');return false}
 }
 async function saveKey(s){
  if(!confirm('Запомнить ключ в этом браузере? Любой с доступом к устройству и сеансу сможет открыть копию. Сохрани ключ восстановления отдельно.'))return;
  if(readJSON(trust))await forget();
  const slot=crypto.randomUUID();
  try{
   await keyStore('put',slot,s.key);
   const saved=await keyStore('get',slot);
   if(saved?.extractable!==false||saved.algorithm?.name!=='AES-GCM')throw Error();
   if(!current(s)){await keyStore('delete',slot);return}
   localStorage.setItem(trust,JSON.stringify({id:s.id,slot}));
   s.trusted=true;
  }catch{
   await keyStore('delete',slot).catch(()=>{});
   throw Error('Браузер не сохранил ключ. Синхронизация доступна до закрытия страницы.');
  }
 }
 function init(id){
  stop();
  const last=readJSON(meta);
  state={id,retries:0,mode:'locked',time:last?.id===id?last.time:null};
  return state;
 }
 async function auto(s,entry){
  if(entry.disabled||entry.id!==s.id||!entry.slot)return;
  await run(s,async()=>{
   let key;
   try{key=await keyStore('get',entry.slot)}catch{}
   if(!current(s)||readJSON(trust)?.slot!==entry.slot)return;
   if(!key||key.extractable!==false||key.algorithm?.name!=='AES-GCM'){
    await forget();
    throw Error('Сохранённый ключ недоступен. Введи ключ восстановления заново.');
   }
   s.revision=null;s.key=key;s.trusted=true;s.automatic=true;
   try{await check(s)}
   catch(error){
    if(s.mode==='locked')s.key=null;
    throw error;
   }finally{s.automatic=false}
  });
 }
 let starting=false;
 async function startup(){
  const entry=readJSON(trust);
  if(starting||state||!entry||entry.disabled||!entry.id)return;
  starting=true;
  badge('Проверяем аккаунт…','busy');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(state||readJSON(trust)?.slot!==entry.slot)return;
   if(typeof data.authenticated!=='boolean')throw Error();
   if(!data.authenticated||data.account?.id!==entry.id){
    await forget();
    badge('Проверь вход в настройках','warn');
    return;
   }
   if(!data.syncAvailable)throw Error();
   await auto(init(entry.id),entry);
  }catch{if(!state)badge('Только на устройстве · Проверь связь','warn')}
  finally{clearTimeout(timeout);starting=false}
 }
 const encode = text => new TextEncoder().encode(text);
 const current = s => state === s;
 const local = () => {
  const raw=localStorage.getItem('mugen:v1');
  return raw===null ? '' : raw;
 };
 const stamp = time => new Date(time).toLocaleString('ru-RU');
 const digest = async text => b64(await crypto.subtle.digest('SHA-256',encode(text)));
 const aad = (id,revision) => encode('mugen:sync:v1:'+id+':'+revision);
 const randomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('').match(/.{8}/g).join('-');
 async function importKey(text){
  const hex=text.replace(/[-\s]/g,'');
  if(!/^[a-f0-9]{64}$/i.test(hex))throw Error('Проверь ключ восстановления.');
  return crypto.subtle.importKey('raw',Uint8Array.from(hex.match(/../g),v=>parseInt(v,16)),'AES-GCM',false,['encrypt','decrypt']);
 }
 function validate(text){
  const d=JSON.parse(text);
  if(!mugenValidCopy(d))throw Error('Несовместимая копия.');
  return d;
 }
 async function seal(id,key,text){
  validate(text);
  if(encode(text).length>1048576)throw Error('Дневник больше 1 МБ. Сохрани его в файл.');
  const revision=crypto.randomUUID(), iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id,revision)},key,encode(text));
  return {revision,iv:b64(iv),ciphertext:b64(cipher)};
 }
 async function open(id,key,remote){
  try{
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(remote.iv),
    additionalData:aad(id,remote.revision)},key,un64(remote.ciphertext));
   const text=dec.decode(bytes);
   validate(text);
   return text;
  }catch{throw Error('Неверный ключ или повреждённая копия. Записи не изменены.')}
 }
 function stop(){
  clearTimeout(retryTimer);
  clearTimeout(timer);
  pending=false;
  state?.controller?.abort();
  state=null;
  host?.replaceChildren();
  host=null;badge();profileStatus=null;
 }
 async function request(s,method='GET',base,body,history){
  if(!current(s))throw Error('Синхронизация остановлена.');
  const headers={'X-Mugen-Account':s.id};
  if(base)headers['X-Mugen-Base']=base;
  if(body)headers['Content-Type']='application/json';
  const controller=s.controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const res=await fetch('/api/sync'+(history===undefined?'':'?history='+encodeURIComponent(history)),{method,headers,cache:'no-store',credentials:'same-origin',
    redirect:'error',signal:controller.signal,body:body?JSON.stringify(body):undefined});
   if(res.status===401||res.status===403){
    s.key=null;s.mode='expired';
    if(current(s))await forget();
    throw Error('Аккаунт изменился или сеанс истёк. Проверь вход.');
   }
   if(res.status===409){
    s.chosen=null;s.history=null;
    s.mode='locked';s.key=null;
    throw Error('Копия изменилась на другом устройстве. Разблокируй заново для сравнения.');
   }
   if(res.status===404&&history)throw Error('Этой версии больше нет. Обнови историю.');
   if(res.status>=500)s.transient=true;
   if(!res.ok)throw Error('Сервер не принял запрос. Проверь подключение.');
   return await res.json();
  }catch(error){
   if(error.name==='TypeError'||controller.signal.aborted)s.transient=true;
   throw error;
  }finally{clearTimeout(timeout)}
 }
 function counts(d){
  const entries=mugenEntries(d);
  return {days:Object.keys(entries).length,cycles:mugenStarts(d).length};
 }
 function summary(title,d,time){
  const n=counts(d);
  return title+' · '+(time?stamp(time):'дата неизвестна')+' · дней с записями — '+n.days+' · отмеченных циклов — '+n.cycles;
 }
 function localSummary(s){
  const time=local()===s.baseline?s.time:Number(readJSON('mugen:edited:v1'));
  return summary('На устройстве',storage.read()||{},time);
 }
 function remember(s,remote,hash,text){
  clearQueue();
  s.revision=remote.revision;
  s.time=remote.updated_at;s.dirty=false;
  s.hash=hash;s.baseline=text;
  s.remote=null;s.preview=null;s.draft=null;s.history=null;s.chosen=null;s.before=null;
  s.mode='active';
  try{localStorage.setItem(meta,JSON.stringify({id:s.id,revision:s.revision,hash,time:s.time}))}catch{}
 }
 function conflict(s,remote,text,here){
  clearTimeout(timer);
  clearQueue();
  s.mode='compare';s.remote=remote;s.preview=text;s.before=here;
  s.history=null;s.chosen=null;
 }
 function applyCopy(s,remote,text,hash,manual){
  const obj=validate(text);
  if(!storage.write(obj,true))throw Error('Не удалось сохранить данные на устройстве.');
  try{localStorage.setItem('mugen:edited:v1',String(remote.updated_at))}catch{}
  remember(s,remote,hash,text);
  selected=obj.theme;apply();nav.hidden=false;
  show(manual?4:mugenPage);
  s.notice=manual?'Копия восстановлена.':'Загружена новая версия из облака.';
 }
 async function upload(s,base,text,explicit=false){
  const hash=await digest(text);
  if(!current(s))return;
  if(local()!==text)throw Error('Дневник изменился. Сравни копии заново.');
  if(s.mode==='active'&&hash===s.hash){clearQueue();s.dirty=false;return}
  if(!explicit&&s.baseline&&mugenCopyLoss(validate(s.baseline),validate(text))){
   conflict(s,{revision:s.revision,updated_at:s.time},s.baseline,text);
   return;
  }
  s.dirty=true;
  const data=await seal(s.id,s.key,text);
  if(!current(s))return;
  if(local()!==text)throw Error('Дневник изменился. Сравни копии заново.');
  const saved=await request(s,'PUT',base,data);
  // A response can arrive after a newer local edit. Never mark that edit clean.
  if(!current(s))return;
  if(saved.revision!==data.revision)throw Error('Запись не подтверждена.');
  const newer=local()!==text;
  remember(s,saved,hash,text);
  if(newer){s.dirty=true;pending=true}
 }
 async function compare(s,remote){
  const text=await open(s.id,s.key,remote);
  const hash=await digest(text);
  if(!current(s))return;
  const here=local();
  if(text===here){remember(s,remote,hash,text);return}
  const previous=readJSON(meta);
  const localHash=here?await digest(here):null;
  if(!current(s))return;
  if(here!==local()){conflict(s,remote,text,local());return}
  const sameAccount=previous?.id===s.id;
  const hereData=here?validate(here):{},cloudData=validate(text);
  // A trusted client may pull only over the exact bytes it last acknowledged.
  if(s.mode!=='compare'&&s.trusted&&sameAccount&&previous.revision!==remote.revision&&previous.hash===localHash&&
     !s.dirty&&!s.chosen&&!mugenEditing&&!mugenCopyLoss(hereData,cloudData)){
   applyCopy(s,remote,text,hash,false);
   return;
  }
  const queued=readJSON(outbox),entry=readJSON(trust);
  if(s.automatic&&s.trusted&&sameAccount&&entry?.id===s.id&&!entry.disabled&&
     entry.slot&&queued?.slot===entry.slot&&queued.base===remote.revision&&
     previous.revision===remote.revision&&previous.hash===hash&&localHash&&queued.hash===localHash&&
     !mugenCopyLoss(cloudData,hereData)){
   s.baseline=text;
   s.hash=hash;s.time=remote.updated_at;s.revision=remote.revision;s.mode='active';
   await upload(s,remote.revision,here);
   return;
  }
  if(s.mode!=='compare'&&here&&sameAccount&&previous.revision===remote.revision&&previous.hash===hash&&
    !s.automatic&&!mugenCopyLoss(cloudData,hereData)&&confirm('В дневнике есть местные изменения. Загрузить их в этот аккаунт и включить автосохранение?')){
   remember(s,remote,hash,text);
   await upload(s,remote.revision,here);
   return;
  }
  conflict(s,remote,text,here);
 }
 async function restoreVersion(s){
  const choice=s.chosen,prior=local();
  if(!choice||prior!==s.baseline||s.dirty||mugenEditing)throw Error('Есть местные изменения. Сначала сохрани их и проверь синхронизацию.');
  const loss=mugenCopyLoss(validate(prior),validate(choice.text));
  if(loss&&!confirm('В выбранной версии отсутствуют данные · '+loss+'. Продолжить?'))return;
  if(!confirm('Заменить дневник на устройстве и в облаке версией от '+stamp(choice.updated_at)+'? Текущая облачная копия останется в истории. Самая старая версия может выйти за лимит.'))return;
  const data=await seal(s.id,s.key,choice.text);
  const hash=await digest(choice.text);
  if(!current(s)||prior!==local()||mugenEditing)throw Error('Дневник изменился. Сравни копии заново.');
  const saved=await request(s,'PUT',s.revision,data);
  if(!current(s))return;
  if(saved.revision!==data.revision)throw Error('Запись не подтверждена.');
  conflict(s,saved,choice.text,local());
  if(prior!==local()||mugenEditing)throw Error('Версия восстановлена в облаке. Проверь местные изменения.');
  applyCopy(s,saved,choice.text,hash,true);
 }
 async function check(s){
  const {snapshot}=await request(s);
  if(!current(s))return;
  if(!snapshot){
   s.key=null;s.mode='empty';s.remote=null;s.revision=null;s.time=null;s.history=null;s.chosen=null;s.baseline=null;
   if(s.trusted){s.trusted=false;await forget()}
   return;
  }
  if(!s.key){s.mode='unlock';s.remote=snapshot;s.revision=null;return}
  if(s.mode==='compare'||snapshot.revision!==s.revision){
   try{await compare(s,snapshot)}
   catch(error){
    if(s.mode==='active'&&snapshot.revision!==s.revision){s.key=null;s.mode='locked'}
    throw error;
   }
  }
  else await upload(s,s.revision,local());
 }
 async function run(s,fn){
  if(!current(s)||s.busy)return;
  clearTimeout(retryTimer);
  s.transient=false;
  s.busy=true;s.error='';s.notice='';render();
  try{await fn(s);s.retries=0}
  catch(e){
   if(!current(s))return;
   s.error=/^[А-ЯЁ]/.test(e.message)?e.message:'Связь прервана. Проверь подключение и повтори попытку.';
  }finally{
   if(current(s)){
    s.busy=false;render();
    if(pending){pending=false;changed()}
    else if(s.transient)retry(s)
   }
  }
 }
 function changed(){
  const s=state;
  if(s?.mode!=='active')return;
  clearTimeout(retryTimer);
  s.retries=0;
  s.dirty=true;
  queueEdit(s,local());
  if(s.busy){pending=true;indicator(s);return}
  clearTimeout(timer);
  s.error='Есть изменения на устройстве. Ожидают отправки.';
  render();
  if(navigator.onLine===false)return;
  timer=setTimeout(()=>{if(s.mode==='active')run(s,x=>upload(x,x.revision,local()))},800);
 }
 function resume(){
  if(navigator.onLine===false){indicator(state);return}

  if(!state){startup();return}
  if(state.mode==='locked'&&!state.busy&&state.trusted){
   const entry=readJSON(trust);
   if(entry)auto(state,entry);
   return;
  }
  if(state?.mode==='active'&&!state.busy){clearTimeout(timer);run(state,check)}
 }
 function mount(root,id,notify){
  if(!id)return;
  const fresh=state?.id!==id||state?.mode==='expired';
  if(fresh)init(id);
  profileStatus=notify;
  const entry=readJSON(trust);
  if(entry&&entry.id!==id)forget().then(()=>{if(state?.id===id)render()}).catch(()=>{if(state?.id===id){state.error='Не удалось удалить прежний ключ. Повтори удаление.';render()}});
  host=mugenNode('div','home-form sync-panel');
  root.append(host);render();
  if(state.mode==='locked'&&!state.busy&&entry?.id===id&&!entry.disabled)auto(state,entry);
 }
 function render(){
  const s=state;
  indicator(s);
  if(!s||!host)return;
  host.replaceChildren(mugenNode('h3','','Зашифрованная синхронизация'));
  const note=text=>host.append(mugenNode('p','home-muted',text));
  const button=(label,fn)=>host.append(mugenButton(label,fn));
  const act=(label,fn)=>button(label,()=>run(s,fn));
  const status=mugenNode('p','home-muted',s.busy?'Проверяем данные…':s.error||s.notice||'');
  status.setAttribute('role','status');
  host.append(status);
  if(s.time)note('Последнее сохранение в облаке · '+stamp(s.time));
  if(s.dirty)note('Есть изменения, которые ещё не сохранены в облаке.');
  if(s.busy)return;
  if(readJSON(trust)){
   note(readJSON(trust).disabled?'Авторазблокировка выключена. Удали ключ повторно.':'Доверенное устройство · ключ сохранён в этом браузере.');
   button('Забыть ключ на этом устройстве',async()=>{
    if(!confirm('Удалить сохранённый ключ и остановить синхронизацию? Облачная копия останется.'))return;
    const root=host.parentNode,notify=profileStatus;
    const ok=await disable();
    if(root&&!state){mount(root,s.id,notify);if(ok)state.notice='Ключ удалён. Для доступа потребуется ключ восстановления.';else state.error='Повтори удаление ключа.';render()}
   });
  }
  if(s.mode==='expired')return;
  const pause=async()=>{
   const root=host.parentNode,notify=profileStatus;
   await disable();
   if(root&&!state)mount(root,s.id,notify);
  };
  if(s.mode==='locked'){
   note('Синхронизация приостановлена. Фотографии из галереи остаются на устройстве.');
   act('Проверить облачную копию',check);
   return;
  }
  if(s.mode==='empty'){
   note('В этом аккаунте ещё нет копии.');
   if(storage.read()?.onboardingComplete){
    button('Создать ключ восстановления',()=>{s.draft=randomKey();s.mode='create';render()});
   }else note('Сначала заверши настройку или выбери другой аккаунт.');
  }
  if(s.mode==='create'||s.mode==='unlock'){
   const creating=s.mode==='create';
   if(creating){
    note('Сохрани ключ в менеджере паролей. Без него восстановить копию нельзя. Никому его не отправляй.');
    const output=mugenNode('textarea','sync-key');
    output.readOnly=true;output.rows=3;output.value=s.draft;
    output.setAttribute('aria-label','Новый ключ восстановления');
    host.append(output);
    button('Выделить ключ',()=>{output.focus();output.select()});
   }else note('Копия от '+stamp(s.remote.updated_at)+'. Для расшифровки нужен ключ.');
   note('При включении весь местный дневник и настройки будут автоматически сохраняться в этом аккаунте в зашифрованном виде. Убедись, что это твои записи.');
   const input=mugenNode('input','sync-key');
   input.type='password';input.autocomplete='off';input.spellcheck=false;
   input.placeholder=creating?'Вставь сохранённый ключ':'Ключ восстановления';
   input.setAttribute('aria-label',input.placeholder);
   host.append(input);
   act(creating?'Включить и отправить копию':'Разблокировать и включить синхронизацию',async()=>{
    const value=input.value.trim();input.value='';
    if(creating&&value!==s.draft)throw Error('Вставь сохранённый ключ целиком.');
    const key=await importKey(value);
    if(!current(s))return;
    if(readJSON(trust)){await forget();if(!current(s))return;s.trusted=false}
    s.key=key;
    if(creating)await upload(s,'new',local());
    else await check(s);
   });
  }
  if(s.mode==='compare'){
   note('Копии различаются. Автоматическая отправка остановлена. Перед заменой сохрани местные записи в файл.');
   note(summary('В облаке',validate(s.preview),s.remote.updated_at));
   note(localSummary(s));
   const here=storage.read()||{},cloud=validate(s.preview);
   const loss=mugenCopyLoss(cloud,here),localLoss=mugenCopyLoss(here,cloud);
   if(localLoss)note('При восстановлении из облака можно потерять местные данные · '+localLoss+'.');
   if(loss)note('Автоматическая замена облачной копии остановлена. На устройстве отсутствуют данные · '+loss+'.');
   act('Сравнить заново',check);
   act('Восстановить из облака',async()=>{
    if(localLoss&&!confirm('В облачной копии отсутствуют местные данные · '+localLoss+'. Всё равно восстановить?'))return;
    if(!confirm('Заменить местный дневник и настройки облачной копией?'))return;
    const {snapshot}=await request(s);
    const hash=await digest(s.preview);
    if(!current(s))return;
    if(snapshot?.revision!==s.remote.revision||local()!==s.before)throw Error('Данные изменились. Отмени выбор и сравни заново.');
    applyCopy(s,snapshot,s.preview,hash,true);
   });
   if(storage.read()?.onboardingComplete)act('Заменить облачную копию местной',async()=>{
    if(local()!==s.before)throw Error('Данные изменились. Сравни заново.');
    if(loss&&!confirm('В местной версии отсутствуют данные. Ты намеренно их удалил?'))return;
    if(confirm('Записи в облаке будут заменены местными. Продолжить?'))await upload(s,s.remote.revision,s.before,true);
   });
  }
  if(s.mode==='active'){
   if(!s.trusted){
    note('Автосохранение включено до закрытия страницы. Запоминай ключ только на личном устройстве.');
    act('Запомнить ключ на этом устройстве',saveKey);
   }
   note('Изменения сохраняются автоматически. При возврате в приложение или появлении сети MUGEN сверит копии.');
   act('Синхронизировать сейчас',check);
   act(s.history?'Обновить историю':'История облачных копий',async()=>{
    const result=await request(s,'GET',null,null,'');
    if(!Array.isArray(result.history))throw Error('История пока недоступна.');
    s.history=result.history;s.chosen=null;
   });
   if(s.history){
    note('Храним до 10 версий вместе с текущей. Открой версию, чтобы сравнить её с дневником до восстановления.');
    note(summary('Текущая версия',validate(s.baseline),s.time));
    if(!s.history.length)note('Предыдущих версий пока нет. Они появятся после следующего сохранения.');
    if(s.chosen){
     note(summary('Выбранная версия',validate(s.chosen.text),s.chosen.updated_at));
     note(localSummary(s));
     act('Восстановить эту версию',restoreVersion);
     button('Назад к истории',()=>{s.chosen=null;render()});
    }else s.history.forEach((v,i)=>act('Версия '+(i+1)+' · '+stamp(v.updated_at),async()=>{
     const {snapshot}=await request(s,'GET',null,null,v.revision);
     if(snapshot.revision!==v.revision)throw Error('Версия изменилась.');
     const text=await open(s.id,s.key,snapshot);
     if(current(s))s.chosen={text,updated_at:snapshot.updated_at};
    }));
    button('Закрыть историю',()=>{s.history=null;s.chosen=null;render()});
   }
  }
  button(s.mode==='active'?'Выключить синхронизацию':'Отмена',pause);
  if(['unlock','active'].includes(s.mode)){
   act('Удалить копию из облака',async()=>{
    if(!confirm('Удалить зашифрованную копию и всю историю версий из аккаунта? На устройстве записи останутся.'))return;
    await request(s,'DELETE',s.mode==='active'?s.revision:s.remote.revision);
    if(!current(s))return;
    s.mode='empty';s.key=null;s.remote=null;s.history=null;s.chosen=null;s.baseline=null;
    s.time=null;s.trusted=false;s.dirty=false;localStorage.removeItem(meta);await forget();
   });
  }
 }
 if(document.documentElement.dataset.mugenCloud==='true'){
  window.addEventListener('offline',()=>{clearTimeout(timer);clearTimeout(retryTimer);indicator(state)});
  window.addEventListener('online',resume);
  function lock(){
   if(!state)return;
   const box=host, notify=profileStatus, id=state.id;
   stop();
   if(box&&box.isConnected!==false){
    host=box;profileStatus=notify;state={id,mode:'locked',error:'Синхронизация приостановлена. Проверь аккаунт и разблокируй копию заново.'};
    render();
   }else badge('Синхронизация приостановлена · Настройки','warn');
  }
  window.addEventListener('pagehide',lock);
  window.addEventListener('pageshow',event=>{
   if(event.persisted&&state?.mode==='locked'&&readJSON(trust)){
    const panel=host,notify=profileStatus;
    stop();
    startup().then(()=>{if(state&&!host&&panel?.isConnected){host=panel;profileStatus=notify;render()}});
   }else resume();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
  window.addEventListener('storage',e=>{if(!e.key||e.key==='mugen:v1'||e.key===meta||e.key===trust)lock()});
 }
 return {mount,stop,disable,startup,changed,hasTrusted:()=>!!readJSON(trust),active:()=>state?.mode==='active'};
})();
