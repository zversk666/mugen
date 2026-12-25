// The recovery key lives only in this page. No key material in storage or URL.
const mugenSync = (() => {
 const meta = 'mugen:sync:v1';
 let state, host, timer, pending=false;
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
  if(d?.onboardingComplete!==true||!Number.isInteger(d.theme)||!themes[d.theme]||
    (d.entries!=null&&(typeof d.entries!=='object'||Array.isArray(d.entries))))throw Error('Несовместимая копия.');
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
  clearTimeout(timer);
  pending=false;
  state?.controller?.abort();
  state=null;
  host?.replaceChildren();
  host=null;
 }
 async function request(s,method='GET',base,body){
  if(!current(s))throw Error('Синхронизация остановлена.');
  const headers={'X-Mugen-Account':s.id};
  if(base)headers['X-Mugen-Base']=base;
  if(body)headers['Content-Type']='application/json';
  const controller=s.controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const res=await fetch('/api/sync',{method,headers,cache:'no-store',credentials:'same-origin',
    redirect:'error',signal:controller.signal,body:body?JSON.stringify(body):undefined});
   if(res.status===401||res.status===403){
    s.key=null;s.mode='expired';
    throw Error('Аккаунт изменился или сеанс истёк. Проверь вход.');
   }
   if(res.status===409){
    s.mode='locked';s.key=null;
    throw Error('Копия изменилась на другом устройстве. Разблокируй заново для сравнения.');
   }
   if(!res.ok)throw Error('Сервер не принял запрос. Проверь подключение.');
   return await res.json();
  }finally{clearTimeout(timeout)}
 }
 function remember(s,remote,hash){
  s.revision=remote.revision;
  s.time=remote.updated_at;
  s.hash=hash;
  s.remote=null;s.preview=null;s.draft=null;
  s.mode='active';
  try{localStorage.setItem(meta,JSON.stringify({id:s.id,revision:s.revision,hash}))}catch{}
 }
 async function upload(s,base,text){
  const hash=await digest(text);
  if(!current(s)||(s.mode==='active'&&hash===s.hash))return;
  const data=await seal(s.id,s.key,text);
  const saved=await request(s,'PUT',base,data);
  if(!current(s))return;
  if(saved.revision!==data.revision)throw Error('Запись не подтверждена.');
  remember(s,saved,hash);
  if(local()!==text)pending=true;
 }
 async function compare(s,remote){
  const text=await open(s.id,s.key,remote);
  const hash=await digest(text);
  if(!current(s))return;
  const here=local();
  if(text===here){remember(s,remote,hash);return}
  // A changed local diary can resume uploading only from its own last acknowledged revision.
  let previous;
  try{previous=JSON.parse(localStorage.getItem(meta))}catch{}
  if(here && previous?.id===s.id && previous.revision===remote.revision && previous.hash===hash &&
    confirm('В дневнике есть местные изменения. Загрузить их в этот аккаунт и включить автосохранение?')){
   remember(s,remote,hash);
   await upload(s,remote.revision,here);
   return;
  }
  s.mode='compare';s.remote=remote;s.preview=text;s.before=here;
 }
 async function check(s){
  const {snapshot}=await request(s);
  if(!current(s))return;
  if(!snapshot){
   s.key=null;s.mode='empty';s.remote=null;s.revision=null;
   return;
  }
  if(!s.key){s.mode='unlock';s.remote=snapshot;s.revision=null;return}
  if(snapshot.revision!==s.revision){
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
  s.busy=true;s.error='';render();
  try{await fn(s)}
  catch(e){
   if(!current(s))return;
   s.error=/^[А-ЯЁ]/.test(e.message)?e.message:'Связь прервана. Проверь подключение и повтори попытку.';
  }finally{
   if(current(s)){
    s.busy=false;render();
    if(pending){pending=false;changed()}
   }
  }
 }
 function changed(){
  const s=state;
  if(s?.mode!=='active')return;
  if(s.busy){pending=true;return}
  clearTimeout(timer);
  s.error='Есть изменения на устройстве. Ожидают отправки.';
  render();
  timer=setTimeout(()=>{if(s.mode==='active')run(s,x=>upload(x,x.revision,local()))},800);
 }
 function resume(){
  if(state?.mode==='active'&&!state.busy)run(state,check);
 }
 function mount(root,id){
  if(!id)return;
  if(state?.id!==id){stop();state={id,mode:'locked'}}
  host=mugenNode('div','home-form sync-panel');
  root.append(host);render();
 }
 function render(){
  const s=state;
  if(!s||!host)return;
  host.replaceChildren(mugenNode('h3','','Зашифрованная синхронизация'));
  const note=text=>host.append(mugenNode('p','home-muted',text));
  const button=(label,fn)=>host.append(mugenButton(label,fn));
  const act=(label,fn)=>button(label,()=>run(s,fn));
  const status=mugenNode('p','home-muted',s.busy?'Проверяем данные…':s.error);
  status.setAttribute('role','status');
  host.append(status);
  if(s.busy||s.mode==='expired')return;
  const pause=()=>{
   const root=host.parentNode;
   stop();
   if(root)mount(root,s.id);
  };
  if(s.mode==='locked'){
   note('Синхронизация выключена. Ключ нужен после каждого запуска. Фотографии из галереи остаются на устройстве.');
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
    s.key=key;
    if(creating)await upload(s,'new',local());
    else await check(s);
   });
  }
  if(s.mode==='compare'){
   note('Копии различаются. Автоматическая отправка остановлена. Перед заменой сохрани местные записи в файл.');
   note('В облаке · '+stamp(s.remote.updated_at)+' · дней с записями — '+Object.keys(mugenEntries(validate(s.preview))).length);
   note('На устройстве · дней с записями — '+Object.keys(mugenEntries(storage.read())).length);
   act('Восстановить из облака',async()=>{
    if(!confirm('Заменить местный дневник и настройки облачной копией?'))return;
    const {snapshot}=await request(s);
    const hash=await digest(s.preview);
    if(!current(s))return;
    if(snapshot?.revision!==s.remote.revision||local()!==s.before)throw Error('Данные изменились. Отмени выбор и сравни заново.');
    const obj=validate(s.preview);
    if(!storage.write(obj))throw Error('Не удалось сохранить данные на устройстве.');
    remember(s,snapshot,hash);
    selected=obj.theme;apply();nav.hidden=false;show(4);
   });
   if(storage.read()?.onboardingComplete)act('Заменить облачную копию местной',async()=>{
    if(local()!==s.before)throw Error('Данные изменились. Сравни заново.');
    if(confirm('Записи в облаке будут заменены местными. Продолжить?'))await upload(s,s.remote.revision,s.before);
   });
  }
  if(s.mode==='active'){
   note('Автосохранение включено до закрытия страницы. Последняя запись в облаке · '+stamp(s.time));
   act('Синхронизировать сейчас',check);
  }
  button(s.mode==='active'?'Выключить синхронизацию':'Отмена',pause);
  if(['unlock','active'].includes(s.mode)){
   act('Удалить копию из облака',async()=>{
    if(!confirm('Удалить зашифрованную копию из аккаунта? На устройстве записи останутся.'))return;
    await request(s,'DELETE',s.mode==='active'?s.revision:s.remote.revision);
    if(!current(s))return;
    s.mode='empty';s.key=null;s.remote=null;
    localStorage.removeItem(meta);
   });
  }
 }
 if(document.documentElement.dataset.mugenCloud==='true'){
  window.addEventListener('online',resume);
  function lock(){
   if(!state)return;
   const box=host, id=state.id;
   stop();
   if(box){
    host=box;state={id,mode:'locked',error:'Синхронизация приостановлена. Проверь аккаунт и разблокируй копию заново.'};
    render();
   }
  }
  window.addEventListener('pagehide',lock);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
  window.addEventListener('storage',e=>{if(!e.key||e.key==='mugen:v1'||e.key===meta)lock()});
 }
 return {mount,stop,changed,active:()=>state?.mode==='active'};
})();
