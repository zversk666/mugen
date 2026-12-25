// Device-local screen lock. Never put this data in the diary or its backups.
const mugenPin=(()=>{
 const key='mugen:screen-lock:v1';
 const body=document.body,gate=document.getElementById('pin-gate');
 const node=mugenNode,button=mugenButton;
 let config,locked=false,timer,deadline=0,version=0,settings,busy=false;
 const passkeys=typeof mugenPasskey==='undefined'?null:mugenPasskey;
 let pending;
 function cancelPrompt(){
  pending?.abort();
  pending=null;
 }
 const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
 async function digest(value,salt){
  const encode=text=>new TextEncoder().encode(text);
  const material=await crypto.subtle.importKey('raw',encode(value),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode(salt),iterations:600000},material,256);
  return hex(new Uint8Array(bits));
 }
 function read(){
  const raw=localStorage.getItem(key);
  if(raw===null)return null;
  const c=JSON.parse(raw);
  if(![1,5,15,30].includes(c?.minutes)||typeof c.immediate!=='boolean'||
    !/^[a-f0-9]{32}$/.test(c.salt)||![c.pin,c.reset].every(s=>/^[a-f0-9]{64}$/.test(s))||
    !Number.isSafeInteger(c.failures)||!Number.isSafeInteger(c.until))throw Error();
  return c;
 }
 function save(next){
  if(JSON.stringify(read())!==JSON.stringify(config))throw Error();
  if(next)localStorage.setItem(key,JSON.stringify(next));
  else localStorage.removeItem(key);
  config=next;
 }
 function arm(){
  clearTimeout(timer);
  if(!config||locked)return;
  deadline=Date.now()+config.minutes*60000;
  timer=setTimeout(()=>lock(),config.minutes*60000);
 }
 function activity(){
  if(!config||locked||document.hidden)return;
  if(Date.now()>=deadline)lock();
  else arm();
 }
 function conceal(){
  body.dataset.curtain='on';
  document.activeElement?.blur();
 }
 function reveal(){
  if(!locked&&!document.hidden&&!body.dataset.background)delete body.dataset.curtain;
 }
 function lock(){
  if(!config)return;
  locked=true;clearTimeout(timer);conceal();
  open('unlock');
 }
 function close(){
  version++;cancelPrompt();busy=false;
  if(gate.open)gate.close();
  gate.replaceChildren();
  render();
  reveal();
 }
 function render(){
  if(!settings)return;
  settings.replaceChildren();
  settings.append(node('p','home-muted',config?
   'PIN включён · через '+config.minutes+' мин бездействия'+(config.immediate?' и сразу при сворачивании.':'.'):
   'PIN закрывает экран MUGEN в этом браузере. Он не шифрует локальные записи и не переносится на другие устройства.'));
  if(config)settings.append(button('Заблокировать сейчас',lock),button('Настроить блокировку',()=>open('edit')),button('Отключить PIN',()=>open('disable')));
  else settings.append(button('Включить PIN',()=>open('setup')));
  if(!config)return;
  const panel=node('div','home-form key-settings');
  settings.append(panel);
  if(config.passkey){
   panel.append(node('small','home-muted','Ключ доступа подключён. PIN по-прежнему работает.'),
    button('Отключить ключ доступа',()=>open('removeKey')));
  }else if(passkeys){
   const info=node('small','home-muted','Проверяем поддержку ключей доступа…');
   panel.append(info);
   passkeys.available().then(ok=>{
    info.textContent=ok?'Подтверждение выбирает устройство. На iPhone доступна разблокировка через Face ID.':'В этом браузере системная разблокировка недоступна. Используй PIN.';
    if(ok)panel.append(button('Face ID или ключ доступа',()=>open('addKey')));
   });
  }
 }
 function mount(card){
  settings=node('div','home-form pin-settings');
  render();
  const fold=node('details','settings-fold');
  fold.append(node('summary','','Блокировка экрана'),settings);
  card.append(fold);
 }
 function field(title,reset=false){
  const input=node('input','pin-field');
  input.type='password';input.autocomplete='off';input.spellcheck=false;
  input.inputMode=reset?'text':'numeric';input.maxLength=reset?48:6;
  input.placeholder=title;input.setAttribute('aria-label',title);
  return input;
 }
 function open(mode){
  cancelPrompt();
  const generation=++version;
  busy=false;
  const setup=mode==='setup',edit=mode==='edit',reset=mode==='reset';
  const titles={addKey:'Подключить ключ доступа',removeKey:'Отключить ключ доступа',setup:'Создать PIN',edit:'Настроить блокировку',disable:'Отключить PIN',unlock:'Введи PIN',reset:'Сбросить PIN'};
  const box=node('form','pin-box'),title=node('h2','',titles[mode]);
  const logo=node('img','');logo.src='./icon.svg';logo.alt='';logo.width=58;logo.height=58;
  box.append(logo,node('strong','pin-brand','MUGEN'),title);
  const current=field(reset?'Код сброса':'Текущий PIN',reset);
  const next=field(edit?'Новый PIN (по желанию)':'Новый PIN'),again=field('Повтори новый PIN');
  const delay=node('select','pin-field'),instant=node('input',''),saved=node('input','');
  instant.type=saved.type='checkbox';
  let recovery='';
  if(reset)box.append(node('p','home-muted','Введи код сброса, сохранённый при включении PIN. Блокировка отключится, записи останутся. Ключ облачной копии здесь не подходит.'));
  if(mode==='addKey')box.append(node('p','home-muted','Подтверди PIN, затем создай ключ доступа. Система может синхронизировать его через менеджер паролей. Дневник и PIN в ключ не входят.'));
  if(mode==='removeKey'||(mode==='disable'&&config.passkey))box.append(node('p','home-muted','MUGEN забудет ключ. В менеджере паролей он останется, пока ты не удалишь его там.'));
  const showKey=mode==='unlock'&&config.passkey&&passkeys?.supported();
  if(!setup&&!showKey)box.append(current);
  if(setup||edit){
   box.append(node('small','','Используй 4 или 6 цифр. Выбери код, отличный от кода iPhone.'),next,again);
   delay.setAttribute('aria-label','Время бездействия');
   for(const n of [1,5,15,30]){
    const option=node('option','','Через '+n+' мин бездействия');option.value=String(n);delay.append(option);
   }
   delay.value=String(config?.minutes??5);
   instant.checked=config?.immediate??true;
   const label=node('label','');label.append(instant,'Сразу при сворачивании');
   box.append(delay,label);
   if(setup){
    recovery=random().match(/.{4}/g).join('-');
    const check=node('label','');check.append(saved,'Код сброса сохранён отдельно');
    box.append(node('p','home-muted','Сохрани этот код сброса. Он показывается один раз. Если забудешь PIN, без него снять блокировку в приложении не получится.'),
     node('code','pin-code',recovery),check);
   }else box.append(node('small','','Оставь оба поля нового PIN пустыми, чтобы поменять только таймер. Прежний код сброса продолжит действовать.'));
  }
  const status=node('div','pin-message');status.setAttribute('role','status');
  const submit=node('button','home-button',({addKey:'Подтвердить PIN',removeKey:'Отключить ключ',unlock:'Разблокировать',setup:'Включить PIN',edit:'Сохранить',disable:'Отключить PIN',reset:'Сбросить и открыть'})[mode]);
  submit.type='submit';
  function keyButton(enroll){
   const action=button(enroll?'Создать ключ доступа':'Face ID или ключ доступа',async()=>{
    if(busy||generation!==version||document.hidden)return;
    const controller=new AbortController();
    pending=controller;
    busy=submit.disabled=action.disabled=true;
    status.textContent='Подтверди действие на устройстве.';
    const active=()=>generation===version && !controller.signal.aborted && !document.hidden && !body.dataset.background;
    try{
     // Call the browser directly from a tap to retain Safari user activation.
     const result=enroll?await passkeys.create(controller.signal):await passkeys.verify(config.passkey,controller.signal);
     if(!active()||!result)return;
     if(enroll){
      if(Date.now()>=deadline){lock();return}
      save({...config,passkey:result});
     }else{
      if(!locked||result!==true)return;
      save({...config,failures:0,until:0});
      locked=false;
     }
     pending=null;
     close();arm();
    }catch{
     if(active())status.textContent=enroll?'Ключ не подключён. Попробуй снова или оставь PIN.':'Подтверждение не получено. Повтори попытку или введи PIN.';
    }finally{
     if(generation===version){pending=null;busy=submit.disabled=action.disabled=false}
    }
   });
   return action;
  }
  if(showKey){
   title.textContent='Разблокируй MUGEN';
   current.placeholder='PIN';
   box.append(keyButton(false),node('small','','или введи PIN'),current);
  }
  box.append(status,submit);
  if(locked)box.append(button(reset?'Вернуться к PIN':'Не помню PIN',()=>open(reset?'unlock':'reset')));
  else box.append(button('Отмена',close));
  box.onsubmit=async event=>{
   event.preventDefault();
   if(busy||generation!==version||document.hidden)return;
   const newPin=next.value;
   if(setup||edit){
    if((setup||newPin)&&!/^([0-9]{4}|[0-9]{6})$/.test(newPin)){status.textContent='Нужно 4 или 6 цифр.';return}
    if(newPin!==again.value){status.textContent='PIN не совпадают.';return}
    if(setup&&!saved.checked){status.textContent='Сохрани код сброса и отметь галочку.';return}
   }
   busy=submit.disabled=true;
   status.textContent='Проверяем…';
   try{
    if(!setup){
     const wait=Math.ceil((config.until-Date.now())/1000);
     if(wait>0){status.textContent='Повтори через '+wait+' с.';return}
     const value=reset?current.value.toLowerCase().replace(/[-\s]/g,''):current.value;
     if(!value){status.textContent='Заполни поле кода.';return}
     const hash=await digest(value,config.salt+(reset?'/reset':'/pin'));
     if(generation!==version)return;
     current.value='';
     if(hash!==(reset?config.reset:config.pin)){
      const failures=config.failures+1;
      const seconds=failures<5?0:Math.min(900,30*2**(failures-5));
      save({...config,failures,until:Date.now()+seconds*1000});
      status.textContent='Неверный код.'+(seconds?' Повтори через '+seconds+' с.':'');
      return;
     }
    }
    if(mode==='addKey'){
     save({...config,failures:0,until:0});
     box.onsubmit=e=>e.preventDefault();
     box.replaceChildren(logo,title,node('p','home-muted','Для разблокировки MUGEN используй системный ключ. PIN останется запасным способом.'),status,keyButton(true),button('Отмена',close));
     status.textContent='';
     return;
    }
    if(mode==='removeKey'){
     const {passkey,...rest}=config;
     save({...rest,failures:0,until:0});
    }else if(setup||edit){
     const salt=setup?random():config.salt;
     const pin=newPin?await digest(newPin,salt+'/pin'):config.pin;
     const resetHash=setup?await digest(recovery.replaceAll('-',''),salt+'/reset'):config.reset;
     if(generation!==version)return;
     save({...config,salt,pin,reset:resetHash,minutes:Number(delay.value),immediate:instant.checked,failures:0,until:0});
    }else if(mode==='unlock')save({...config,failures:0,until:0});
    else save(null);
    locked=false;close();arm();
   }catch{status.textContent='Не удалось проверить настройки. Проверь хранилище браузера и обнови страницу.'}
   finally{if(generation===version)busy=submit.disabled=false}
  };
  gate.replaceChildren(box);
  if(!gate.open)gate.showModal();
  gate.scrollTop=0;
 }
 function hide(){
  if(!config&&!gate.open)return;
  body.dataset.background='on';
  conceal();
  if(config&&(pending||locked||config.immediate||Date.now()>=deadline))lock();

 }
 function resume(){
  if(document.hidden)return;
  delete body.dataset.background;
  try{
   const fresh=read();
   if(JSON.stringify(fresh)!==JSON.stringify(config)){
    config=fresh;
    if(config)lock();
    else {locked=false;close()}
   }else if(config&&!locked&&Date.now()>=deadline)lock();
   reveal();
  }catch{unavailable()}
 }
 function unavailable(){
  locked=true;version++;cancelPrompt();clearTimeout(timer);conceal();
  gate.replaceChildren(node('p','','Не удалось прочитать настройки блокировки. Проверь доступ к хранилищу браузера.'),button('Повторить',()=>location.reload()));
  if(!gate.open)gate.showModal();
 }
 gate.oncancel=e=>{e.preventDefault();if(!locked)close()};
 document.addEventListener('visibilitychange',()=>document.hidden?hide():resume());
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',resume);
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)resume()});
 for(const type of ['pointerdown','keydown','input','touchmove','wheel'])document.addEventListener(type,activity,{capture:true,passive:true});
 try{config=read();if(config)lock();else reveal()}catch{unavailable()}
 return {mount};
})();
