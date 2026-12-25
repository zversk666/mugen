const pages=[['Главная','⌂'],['Календарь','▦'],['Дневник','✎'],['Статистика','▥'],['Настройки','⚙']];const screen=document.querySelector('#screen'),nav=document.querySelector('#nav');const storage={read(){try{return JSON.parse(localStorage.getItem('mugen:v1')||'{}')}catch{return {}}},write(value,fromCloud=false){try{localStorage.setItem('mugen:v1',JSON.stringify(value));if(!fromCloud)try{localStorage.setItem('mugen:edited:v1',String(Date.now()))}catch{}if(!fromCloud&&typeof mugenSync!=='undefined')queueMicrotask(mugenSync.changed);if(typeof mugenReminders!=='undefined')queueMicrotask(mugenReminders.sync);return true}catch{return false}}};const themes=[['Бесконечность','#81eaff','#267de2','#030b18'],['Зловещее святилище','#ff8490','#b81930','#100407'],['Десять теней','#c5a5ff','#8752de','#090712'],['Резонанс','#ff95bf','#c82769','#10040b'],['Чёрная вспышка','#ff735e','#da321b','#090909'],['Нейтральная','#c5c8d2','#686d80','#13151b'],['Истинная взаимная любовь','#efaaff','#ae57cd','#0c0812']];let selected=storage.read()?.theme??0;if(!Number.isInteger(selected)||!themes[selected])selected=0;function mugenAppearance(data=storage.read()){const a=data.appearance||{};return {glow:['off','low','normal','high'].includes(a.glow)?a.glow:'normal',motion:['off','low','normal','high'].includes(a.motion)?a.motion:'normal',art:['plain','gradient'].includes(a.art)?a.art:'gradient',easter:a.easter!==false}}
function mugenApplyAppearance(a=mugenAppearance()){const root=document.documentElement;root.dataset.glow=a.glow;root.dataset.motion=a.motion;root.dataset.art=a.art;root.dataset.easter=String(a.easter)}
function mugenAppearancePanel(root){const panel=mugenNode('section','appearance-panel');panel.append(mugenNode('h2','','Эффекты и оформление'));let draft=mugenAppearance();const preview=mugenNode('div','appearance-preview'),orb=mugenNode('div','appearance-orb'),status=mugenNode('p','home-muted');preview.append(orb,mugenNode('strong','','Предварительный просмотр'));const controls=[];function field(key,title,options){const label=mugenNode('label','',title),select=mugenNode('select');for(const [v,t] of options){const o=mugenNode('option','',t);o.value=v;select.append(o)}select.value=draft[key];select.onchange=()=>{draft[key]=select.value;refresh()};controls.push([key,select]);label.append(select);panel.append(label)}const levels=[['off','Выключено'],['low','Слабое'],['normal','Стандартное'],['high','Выраженное']];field('glow','Свечение',levels);field('motion','Анимации',levels);field('art','Оформление иллюстраций',[['gradient','Плавное затемнение'],['plain','Без затемнения']]);const label=mugenNode('label','art-toggle','Пасхалки'),check=mugenNode('input');check.type='checkbox';check.checked=draft.easter;check.onchange=()=>{draft.easter=check.checked;refresh()};label.append(check);panel.append(label,preview);function refresh(){preview.dataset.glow=draft.glow;preview.dataset.motion=draft.motion;preview.dataset.art=draft.art;status.textContent='Изменения ещё не сохранены.'}const save=mugenButton('Применить',()=>{if(storage.write({...storage.read(),appearance:{...draft}})){mugenApplyAppearance(draft);status.textContent='Настройки сохранены.'}else status.textContent='Не удалось сохранить настройки.'});const reset=mugenButton('Стандартное оформление',()=>{draft=mugenAppearance({});for(const [k,s] of controls)s.value=draft[k];check.checked=draft.easter;refresh()});const replay=mugenButton('Повторить анимацию',()=>{orb.classList.remove('appearance-play');void orb.offsetWidth;orb.classList.add('appearance-play')});status.setAttribute('role','status');panel.append(replay,save,reset,status);refresh();status.textContent='Настройки применяются после сохранения.';root.append(panel)}
const accountMessages=new Map([
 ['#account-linked','Способ входа привязан. Теперь он открывает этот же аккаунт.'],
 ['#account-unlinked','Способ входа отвязан. Другие сеансы завершены.'],
 ['#account-link-session','Сеанс или доступные способы входа изменились. Проверь аккаунт и повтори привязку.'],
 ['#account-link-conflict','Привязка не выполнена. Проверь, не подключён ли этот способ. Аккаунт с облачной копией или несколькими входами перенести нельзя.'],
 ['#account','Сервер подтвердил вход, но браузер не передал сеанс. Нажми «Проверить подключение».'],
 ['#account-error','Вход не завершён. Начни вход заново.'],
 ['#account-cancel','Вход отменён.'],
 ['#account-cookie','Нет временного файла cookie для входа. Начни и закончи вход в одном браузере в течение 10 минут.'],
 ['#account-state','Ответ не соответствует текущей попытке входа. Повтори вход в одной вкладке.'],
 ['#account-provider','Сервис входа не подтвердил доступ. Проверь настройки приложения у провайдера.'],
 ['#account-device','VK ID не передал данные устройства. Начни вход заново в этом браузере.'],
 ['#account-code','Сервис входа не вернул корректный код. Начни вход заново.'],
 ['#account-token-client','Сервис входа отклонил данные приложения. Проверь Client ID и настройки OAuth.'],
 ['#account-token-grant','Сервис входа отклонил код подтверждения. Начни новый вход в одной вкладке.'],
 ['#account-token-request','Сервис входа не принял формат запроса токена. Нужна проверка настроек MUGEN.'],
 ['#account-token-busy','Сервис входа временно недоступен или ограничил запросы. Попробуй позже.'],
 ['#account-token-timeout','Сервер MUGEN не дождался ответа при обмене кода. Попробуй позже.'],
 ['#account-token-redirect','Сервис входа перенаправил запрос токена. MUGEN остановил вход для защиты данных.'],
 ['#account-token-network','Сервер MUGEN не смог связаться с сервисом входа. Попробуй позже.'],
 ['#account-token-rejected','Сервис входа отклонил запрос токена без известной причины.'],
 ['#account-token-format','Сервис входа вернул ответ без корректного токена.'],
 ['#account-token','MUGEN не смог обменять код на токен. Попробуй войти заново.'],
 ['#account-profile','Не удалось получить профиль у сервиса входа. Попробуй позже.'],
 ['#account-identity','Не удалось подтвердить идентификатор профиля. Проверь настройки провайдера.'],
 ['#account-database','Не удалось открыть аккаунт в базе MUGEN.'],
 ['#account-session','Не удалось сохранить сеанс на сервере MUGEN.']
]);
const settingIcons={
 'О приложении':'M12 12C8 6 2 6 2 12S8 18 12 12 22 6 22 12 16 18 12 12Z',
 'Коллекция техник':'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
 'Способы входа':'M14 12a5 5 0 1 0-3-3L3 17v4h4v-3h3v-3z M17 7h.1',
 'Синхронизация и безопасность':'M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z M8 12l3 3 5-6',
 'Блокировка экрана':'M6 10V8a6 6 0 0 1 12 0v2 M4 10h16v11H4Z M12 14v3',
 'Уведомления':'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4Z M10 21h4',
 'Оформление':'M12 3a9 9 0 1 0 0 18q3 0 2-3t3-3q5 0 4-5a9 9 0 0 0-9-7Z M7 12h.2M9 8h.2M13 7h.2M17 10h.2',
 'Иллюстрации карточек дня':'M3 4h18v16H3Z M3 17l6-6 4 4 3-3 5 5 M16 8h.2',
 'Дневник':'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
 'Резервные копии':'M3 4h18v5H3Z M5 9v11h14V9 M10 13h4',
 'Активные сеансы':'M11 17H2V4h17v4 M5 21h6 M8 17v4 M14 11h8v11h-8Z',
 'Изменить профиль':'M4 16 16 4l4 4L8 20l-5 1Z M13 7l4 4'
};
function settingIcon(label){
 const icon=mugenNode('span','setting-icon');
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+settingIcons[label]+'"/></svg>';
 return icon;
}
function mugenFold(title,content,expanded=false){
 const fold=mugenNode('details','settings-fold');
 fold.open=expanded;
 const summary=mugenNode('summary','',title);
 if(settingIcons[title])summary.prepend(settingIcon(title));
 fold.append(summary,content);
 return fold;
}
const mugenAvatars=[
 ['theme','По теме'],['gojo','Годзё'],['sukuna','Сукуна'],['megumi','Мэгуми'],
 ['yuta','Юта'],['itadori','Итадори'],['icon','MUGEN']
];
function mugenAvatarURL(value){
 if(value==='theme')value=['gojo','sukuna','megumi','yuta','itadori','icon','yuta'][selected];
 if(value==='itadori')return './assets/calendar/itadori.webp';
 if(value==='yuta'||value==='nobara')return './assets/yuta-rika.webp';
 if(['gojo','sukuna','megumi'].includes(value))return './assets/day-art/'+value+'.webp';
 if(typeof value==='string'&&value.length<=180000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value))return value;
 return './icon.svg';
}
async function mugenPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error();
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const w=image.naturalWidth,h=image.naturalHeight,side=Math.min(w,h);
  if(!side)throw Error();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=224;
  canvas.getContext('2d').drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,224,224);
  const photo=canvas.toDataURL('image/jpeg',0.84);
  if(mugenAvatarURL(photo)!==photo)throw Error();
  return photo;
 }finally{URL.revokeObjectURL(url)}
}
const mugenRanks=[
 [0,'4-й ранг','◇'],[7,'3-й ранг','◆'],[14,'2-й ранг','✧'],
 [30,'Полу-1-й ранг','✦'],[60,'1-й ранг','✵'],[90,'Особый ранг','∞']
];
function mugenRank(data,today=mugenDay()){
 const days=mugenDiaryRecords(data,today).length;
 const level=mugenRanks.findLastIndex(([minimum])=>days>=minimum);
 const [,name,symbol]=mugenRanks[level];
 const next=mugenRanks[level+1]?.[0];
 return {days,level,name,symbol,next,percent:next?100*days/next:100};
}
function mugenRankPanel(card,id){
 const {days,level,name,symbol,next,percent}=mugenRank(storage.read()||{});
 card.dataset.rank=String(level);
 // Remember only the last celebration on this device. The diary determines the actual rank.
 const key='mugen:rank-seen:v1:'+id;
 let promoted=false;
 try{
  const previous=localStorage.getItem(key);
  promoted=previous!==null&&Number(previous)<level;
  if(previous===null||promoted)localStorage.setItem(key,String(level));
 }catch{}
 if(promoted)card.dataset.promoted='true';
 const panel=mugenNode('details','rank-panel'),summary=mugenNode('summary','rank-summary');
 const label=mugenNode('span','rank-label',promoted?'Новый ранг!':next?'Дней с записями':'Высший ранг');
 const score=mugenNode('span','rank-count',next?days+' / '+next:days+' дн.');
 const meter=mugenNode('span','rank-track'),fill=mugenNode('span','rank-fill');
 fill.style.width=percent+'%';meter.setAttribute('aria-hidden','true');meter.append(fill);
 summary.append(label,score,meter);
 const list=mugenNode('ol','rank-list');
 for(const [i,[threshold,title,mark]] of mugenRanks.entries()){
  const row=mugenNode('li');
  row.dataset.reached=String(i<=level);
  if(i===level)row.setAttribute('aria-current','step');
  row.append(mugenNode('span','',mark+' '+title),mugenNode('span','',threshold?threshold+' дн.':'Старт'));
  list.append(row);
 }
 panel.append(summary,list,mugenNode('p','','Каждая дата с записью в дневнике считается один раз. Дни можно пропускать.'));
 return {badge:mugenNode('span','school-rank',symbol+' '+name),panel};
}
const mugenHeroes={
  gojo:'Сатору Годзё',sukuna:'Рёмэн Сукуна',megumi:'Мэгуми Фусигуро',yuta:'Юта Оккоцу',
  itadori:'Юдзи Итадори',nanami:'Кэнто Нанами',toji:'Тодзи Фусигуро',geto:'Сугуру Гэто'
 };
function mugenProfileHero(choice,avatar){
 const themeHero=['gojo','sukuna','megumi','yuta','itadori','gojo','yuta'][selected]||'gojo';
 return Object.hasOwn(mugenHeroes,choice)?choice:Object.hasOwn(mugenHeroes,avatar)?avatar:themeHero;
}
// Each pair belongs to a phase. The final line celebrates a promotion.
const mugenWelcomeLines={
 gojo:['Я прикрою. Сегодня можно никуда не спешить.','Твой отдых под защитой Бесконечности.','Сегодня можешь положиться на сильнейшего.','У меня есть план. Начнём со сладкого?','Шесть глаз видят отличную идею. Твою!','Ну что, покажем им класс?','До завтра дела точно подождут. Я проверил.','Пусть мир подождёт за моей Бесконечностью.','Новый ранг! Похоже, у меня появился соперник.'],
 sukuna:['Отдыхай. Это приказ короля.','Сегодня я сам разберусь с шумом.','Выбирай, чем займёмся. Я разрешаю.','Твой ход. Удиви меня.','Смелее. Мне нравится твоя решимость.','Забирай трон, пока я в настроении.','Остальное подождёт. Я так решил.','Хватит на сегодня. Ты уже доказала свою силу.','Новый ранг. Даже я признаю твою силу.'],
 megumi:['Я на страже. Можно передохнуть.','Белый пёс устроился рядом с тобой.','Псы уже у двери. Пройдёмся?','Начнём с малого. Я рядом.','Есть идея? Я помогу.','На этот раз выбирай маршрут ты.','Давай найдём тихое место.','Захочешь помолчать — я пойму.','Новый ранг. Я знал, что у тебя получится.'],
 yuta:['Можно просто посидеть рядом.','Рика принесла тебе плед.','Как насчёт маленькой прогулки?','Я рад, что мы снова вместе.','У тебя получится. Мы с Рикой верим в тебя.','Давай запомним этот день.','Можно изменить планы. Я пойму.','Хочешь, я заварю чай?','С новым рангом! Мы с Рикой гордимся тобой.'],
 itadori:['Выбирай фильм, а я за попкорном!','Сегодня отдыхаем командой!','Что попробуем вместе?','Твоя улыбка сильнее Чёрной вспышки!','Дай пять! Я в твоей команде.','Пойдём за раменом после миссии?','Эй, можно и просто побыть дома.','Обнимашки или кино? Можно всё сразу!','Вот это да! Новый ранг! Дай пять!'],
 nanami:['Перерыв уже в расписании.','Сегодня без сверхурочных.','Начнём с самого важного.','За свежим хлебом стоит выйти пораньше.','Планы хороши, когда в них есть место для себя.','Предлагаю отметить маленький успех.','Работа подождёт. Кофе уже остывает.','У вас есть полное право на отдых.','Повышение заслужено. Поздравляю с новым рангом.'],
 toji:['Отдыхай. Я постою на стрёме.','Сегодня с тебя никаких долгов.','Ставлю на тебя.','Есть план? Мне уже интересно.','Твой ход. Ставки сделаны.','Ладно, сегодня угощаю я.','Сбереги силы для стоящего дела.','Уйти пораньше — тоже план.','Новый ранг! Знал, на кого ставить.'],
 geto:['Пусть за дверью останется весь шум.','Я заварил чай. Посидим?','Прогуляемся по тихим дворам?','Как насчёт нового маршрута?','Улыбнись, если хочется. Я запомню.','Пойдём, пока Сатору нас не нашёл.','Необязательно подбирать слова.','Оставим тяжёлые мысли за порогом.','Поздравляю с новым рангом. Ты прошла свой путь.']
};
function mugenWelcome(data,profile,now,promoted=false){
 const hour=now.getHours(),day=mugenDay(now);
 const greeting=hour<5?'Доброй ночи':hour<12?'Доброе утро':hour<18?'Добрый день':'Добрый вечер';
 const name=typeof profile.name==='string'?profile.name.trim().slice(0,32):'';
 const hero=mugenProfileHero(profile.favorite,profile.avatar==='nobara'?'yuta':profile.avatar);
 const phase=mugenCycle(data,day).phase;
 const pair=({start:0,period:0,follicular:2,ovulation:4,luteal:6})[phase]??0;
 const index=promoted?8:pair+(mugenOrdinal(day)%2);
 const symbol=typeof mugenVoiceSymbols==='undefined'?'':mugenVoiceSymbols[hero]+' ';
 return {heading:greeting+(name?', '+name:''),by:symbol+mugenHeroes[hero],text:mugenWelcomeLines[hero][index]};
}
function welcomeEnabled(){
 try{return localStorage.getItem('mugen:welcome')!=='off'}catch{return true}
}
function welcomeSetting(section){
 const row=mugenNode('label','reminder-row'),toggle=mugenNode('input');
 toggle.type='checkbox';toggle.checked=welcomeEnabled();
 const error=mugenNode('small','home-muted');error.setAttribute('role','status');
 toggle.onchange=()=>{
  try{
   localStorage.setItem('mugen:welcome',toggle.checked?'on':'off');
   error.textContent='';
  }catch{toggle.checked=!toggle.checked;error.textContent='Не удалось сохранить настройку.'}
 };
 row.append(toggle,mugenNode('span','','Приветствие на главной'));
 section.append(row,error);
}
// Share the session check only during the same synchronous render.
let renderSession;
function mugenRenderSession(){
 if(!renderSession){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  renderSession=fetch('/api/session',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal})
   .then(response=>{if(!response.ok)throw Error();return response.json()})
   .finally(()=>clearTimeout(timeout));
  queueMicrotask(()=>{renderSession=null});
 }
 return renderSession;
}
let welcomeRefresh;
function mountWelcome(line,heading){
 const quote=mugenNode('div','welcome-quote'),by=mugenNode('strong'),text=mugenNode('span');
 quote.append(by,text);line.append(quote);line.dataset.welcome='on';
 let version=0;
 function paint(profile={},promoted=false){
  const view=mugenWelcome(storage.read()||{},profile,new Date(),promoted);
  heading.textContent=view.heading;by.textContent=view.by;text.textContent=view.text;
 }
 async function refresh(){
  const current=++version;
  paint();
  if(document.documentElement.dataset.mugenCloud!=='true'||document.hidden)return;
  try{
   const session=await mugenRenderSession(),id=session.account?.id;
   if(!session.authenticated||!id||welcomeRefresh!==refresh||current!==version||document.hidden)return;
   const profile=JSON.parse(localStorage.getItem('mugen:profile:v1:'+id))||{};
   const key='mugen:welcome-rank:v1:'+id;
   const previous=localStorage.getItem(key),level=mugenRank(storage.read()||{}).level;
   const promoted=previous!==null&&Number(previous)<level;
   paint(profile,promoted);
   if(previous===null||promoted)localStorage.setItem(key,String(level));
  }catch{} // Keep an anonymous greeting if the session cannot be verified.
 }
 welcomeRefresh=refresh;refresh();
}
function pauseMugenEffects(){
 if(document.hidden)document.documentElement.dataset.paused='true';
 else delete document.documentElement.dataset.paused;
}
pauseMugenEffects();
document.addEventListener?.('visibilitychange',()=>{
 pauseMugenEffects();
 welcomeRefresh?.();
});
function mugenProfile(root,id,provider){
 const key='mugen:profile:v1:'+id;
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const name=typeof saved.name==='string'?saved.name.slice(0,32):'';
 let avatar=typeof saved.avatar==='string'?saved.avatar:'theme';
 if(avatar==='nobara')avatar='yuta';
 const card=mugenNode('div','profile-card'),face=mugenNode('img','profile-face');
 face.alt='';face.dataset.avatar=avatar;face.src=mugenAvatarURL(avatar);
 const identity=mugenNode('div','profile-identity'),title=mugenNode('strong','',name||'Мой профиль');
 const sync=mugenNode('span','profile-sync','Синхронизация недоступна');
 sync.setAttribute('role','status');
 const heroes=mugenHeroes;
 const favorite=mugenNode('select'),heroField=mugenNode('label','home-field','Любимый герой');
 favorite.setAttribute('aria-label','Любимый герой');
 for(const [code,label] of Object.entries({auto:'По аватару или теме',...heroes})){
  const option=mugenNode('option','',label);option.value=code;favorite.append(option);
 }
 favorite.value=Object.hasOwn(heroes,saved.favorite)?saved.favorite:'auto';
 heroField.append(favorite);
 const school=mugenNode('div','school-name','✧ Токийская школа магии');
 const frame=mugenNode('div','school-frame');frame.append(face);
 const heroName=mugenNode('span','school-favorite');
 const seal=mugenNode('span','school-seal','∞'),crest=mugenNode('span','school-crest','無 限');
 for(const decoration of [seal,crest])decoration.setAttribute('aria-hidden','true');
 let cardChoice=favorite.value,cardAvatar=avatar;
 function paintCard(){
  const hero=mugenProfileHero(cardChoice,cardAvatar);
  card.dataset.hero=hero;
  heroName.textContent=heroes[hero];
 }
 card.refreshHero=paintCard;paintCard();
 const rank=mugenRankPanel(card,id);
 identity.append(title,rank.badge,mugenNode('small','school-caption','Любимый герой'),heroName);
 card.append(seal,school,frame,identity,rank.panel,crest);
 const account=mugenNode('div','school-account');
 account.append(mugenNode('span','home-muted',provider||'Аккаунт MUGEN'),sync);
 const edit=mugenNode('div','home-form profile-edit');
 const field=mugenNode('label','home-field','Имя в MUGEN'),input=mugenNode('input');
 input.type='text';input.setAttribute('aria-label','Имя в MUGEN');input.maxLength=32;input.autocomplete='off';input.value=name;input.placeholder='Мой профиль';field.append(input);
 const choices=mugenNode('div','profile-choices'),preview=mugenNode('img','profile-face');
 preview.alt='Предпросмотр аватара';
 const buttons=[];
 function choose(value){
  avatar=value;preview.dataset.avatar=value;preview.src=mugenAvatarURL(value);
  for(const [code,button] of buttons)button.setAttribute('aria-pressed',String(value===code));
 }
 for(const [code,label] of mugenAvatars){
  const button=mugenButton('',()=>{choose(code);message.textContent=''},'profile-choice');
  button.setAttribute('aria-label','Аватар: '+label);
  const img=mugenNode('img');img.alt='';img.dataset.avatar=code;img.loading='lazy';img.decoding='async';img.src=mugenAvatarURL(code);
  button.append(img,mugenNode('span','',label));buttons.push([code,button]);choices.append(button);
 }
 choose(avatar);
 const file=mugenNode('input'),message=mugenNode('p','home-muted');
 message.setAttribute('role','status');
 file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const upload=mugenButton('Выбрать фото',()=>file.click());
 const row=mugenNode('div','profile-photo');row.append(preview,upload,file);
 const save=mugenButton('Сохранить профиль',()=>{
  const profile={name:input.value.trim().slice(0,32),avatar};
  if(Object.hasOwn(heroes,favorite.value))profile.favorite=favorite.value;
  try{
   if(!profile.name&&avatar==='theme'&&!profile.favorite)localStorage.removeItem(key);
   else localStorage.setItem(key,JSON.stringify(profile));
  }catch{message.textContent='Не удалось сохранить профиль. Проверь свободное место.';return}
  title.textContent=profile.name||'Мой профиль';face.dataset.avatar=avatar;face.src=mugenAvatarURL(avatar);
  cardChoice=favorite.value;cardAvatar=avatar;paintCard();input.value=profile.name;message.textContent='Профиль сохранён на этом устройстве.';
 });
 file.onchange=async()=>{
  const photo=file.files?.[0];if(!photo)return;
  file.value='';save.disabled=upload.disabled=true;
  for(const [,button] of buttons)button.disabled=true;
  message.textContent='Подготовка фото…';
  try{choose(await mugenPhoto(photo));message.textContent='Проверь кадр и сохрани профиль.'}
  catch{message.textContent='Выбери JPEG, PNG или WebP до 15 МБ.'}
  finally{save.disabled=upload.disabled=false;for(const [,button] of buttons)button.disabled=false}
 };
 input.oninput=()=>{message.textContent=''};
 favorite.onchange=()=>{message.textContent=''};
 edit.append(field,heroField,choices,row,mugenNode('p','home-muted','Герой задаёт цвет карточки и рамки. Настройки уведомлений сохраняются отдельно. Профиль хранится только в этом браузере.'),save,message);
 const pencil=mugenButton('',()=>{
  edit.hidden=!edit.hidden;
  pencil.setAttribute('aria-expanded',String(!edit.hidden));
 },'profile-pencil');
 pencil.setAttribute('aria-label','Изменить профиль');
 pencil.setAttribute('aria-expanded','false');
 pencil.append(settingIcon('Изменить профиль'));
 edit.hidden=true;
 card.append(pencil);
 root.append(card,edit,account);
 return sync;
}
const mugenVersion='1.0.1';
function mugenAbout(section){
 const hero=mugenNode('div','about-hero');
 const logo=mugenNode('img','about-logo');
 logo.src='./icon.svg';logo.alt='';logo.width=64;logo.height=64;
 const name=mugenNode('div','about-name','MUGEN');
 name.append(mugenNode('small','','Версия '+mugenVersion));
 const dedication=mugenNode('p','about-dedication','Создано с любовью для тебя.');
 dedication.append(mugenNode('br'),mugenNode('span','','Даже бесконечность имеет начало. ∞'));
 const secret=mugenNode('details','about-secret');
 const trigger=mugenNode('summary');
 trigger.setAttribute('aria-label','Секрет логотипа MUGEN');
 trigger.append(logo);
 secret.append(trigger,mugenNode('p','','Расширение территории «Только мы вдвоём» ♡'));
 const plain=mugenNode('img','about-plain');
 plain.src=logo.src;plain.alt='';plain.width=64;plain.height=64;
 hero.append(secret,plain,name,dedication);
 section.append(hero,mugenNode('p','about-intro','Личный календарь цикла. Здесь можно отмечать самочувствие, вести дневник и замечать, как меняются ощущения от месяца к месяцу.'));
 function info(title,items){
  const list=mugenNode('dl','about-list');
  for(const [label,text] of items)list.append(mugenNode('dt','',label),mugenNode('dd','',text));
  section.append(mugenFold(title,list));
 }
 info('История обновлений',[
  ['Версия '+mugenVersion,'В динамическом режиме цвет акцентов во всех разделах зависит от текущей фазы. При первом запуске и в настройках теперь есть пояснения к каждому режиму.'],
  ['Версия 1.0.0','Календарь, дневник и статистика в одном приложении. Добавили этот раздел и упростили навигацию. Повторное нажатие на текущую вкладку возвращает к началу экрана и сохраняет открытую форму.'],
  ['Защита записей','Если запись уже изменили в другой вкладке, MUGEN остановит сохранение или удаление устаревшей версии.'],
  ['Загрузка и анимации','Уменьшили число запросов при запуске. Когда приложение свёрнуто, фоновые эффекты приостанавливаются.']
 ]);
 info('Конфиденциальность',[
  ['На устройстве','Дневник хранится в этом браузере или в приложении на экране «Домой». Очистка данных сайта может удалить записи. Заранее сохрани зашифрованный файл в разделе «Резервные копии».'],
  ['Аккаунт','При входе сервер хранит идентификатор аккаунта у сервиса входа и сведения о сеансах. Для переноса дневника включи синхронизацию отдельно.'],
  ['Синхронизация','Перед отправкой MUGEN шифрует дневник на устройстве. Сервер хранит зашифрованную копию и до девяти предыдущих версий. Сохрани ключ восстановления отдельно. На доверенном устройстве ключ остаётся в этом браузере до выхода или удаления ключа.'],
  ['Уведомления','Если включить уведомления, сервер получит адрес подписки и расписание. Текст формируется на устройстве и может быть виден на заблокированном экране.']
 ]);
 info('Благодарности',[
  ['Тебе','Спасибо, что рассказала, какого приложения тебе не хватало. С этого разговора начался MUGEN.'],
  ['Вдохновение','Мир «Магической битвы» Гэгэ Акутами. MUGEN — неофициальный фанатский проект.']
 ]);
}
function mugenSettings(card){
 card.className='home-dashboard today-dashboard settings-dashboard';
 const access=mugenNode('div','settings-stack'),extras=mugenNode('div','settings-stack');
 const sessions=mugenNode('div','settings-sessions'),footer=mugenNode('div','settings-footer');
 mugenCloudAccountPanel(card,sessions,footer);
 function mount(module,label){
  module.mount(access);
  access.lastElementChild?.querySelector('summary')?.prepend(settingIcon(label));
 }
 if(typeof mugenPin!=='undefined')mount(mugenPin,'Блокировка экрана');
 if(typeof mugenReminders!=='undefined')mount(mugenReminders,'Уведомления');
 function group(label,build){
  const section=mugenNode('section','settings-group');
  build(section);
  const fold=mugenFold(label,section,openSettings.has(label));
  fold.ontoggle=()=>{
   if(!fold.isConnected)return;
   if(fold.open){openSettings.add(label);section.revealTheme?.()}
   else openSettings.delete(label);
  };
  return fold;
 }
 const appearance=group('Оформление',section=>{
  themePanel(section);
  welcomeSetting(section);
  section.append(group('Эффекты и оформление',mugenAppearancePanel));
 });
 extras.append(group('Коллекция техник',mugenTechniquePanel),
  group('Иллюстрации карточек дня',mugenArtSettings),
  group('Дневник',section=>section.append(
   group('Симптомы',mugenSymptomSettings),
   group('Настроения',mugenMoodSettings),
   group('Категории',mugenCategorySettings))),
  group('Резервные копии',backupPanel),sessions);
 card.append(access,appearance,extras,group('О приложении',mugenAbout));
}
const openSettings=new Set(['Оформление']);
function mugenSessions(actions,accountId){
 const content=mugenNode('div','home-form session-panel');
 const fold=mugenFold('Активные сеансы',content);
 const status=mugenNode('p','home-muted');
 status.setAttribute('role','status');
 const list=mugenNode('div','home-form');
 const refresh=mugenButton('Обновить список',()=>load());
 const date=seconds=>new Date(seconds*1000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 let busy=false;
 function revoke(item){
  const question=item?'Завершить сеанс «'+(item.device||'Неизвестное устройство')+'» от '+date(item.createdAt)+'?':'Выйти на всех устройствах, кроме этого?';
  if(!busy&&confirm(question+' Для доступа к облаку потребуется повторный вход. Локальные записи сохранятся. Для синхронизации может понадобиться ключ восстановления.'))return load(item?item.id:'others');
 }
 async function load(target){
  if(busy)return;
  busy=refresh.disabled=true;
  list.replaceChildren();
  status.textContent=target?'Завершаем сеансы…':'Проверяем сеансы…';
  try{
   const headers={'X-Mugen-Account':accountId};
   if(target)headers['X-Mugen-Session']=target;
   const response=await fetch('/api/sessions'+(target?'/revoke':''),{
    method:target?'POST':'GET',headers,credentials:'same-origin',cache:'no-store',redirect:'error'
   });
   if(response.status===401||response.status===403){
    status.textContent='Сеанс изменился. Нажми «Проверить подключение».';
    return;
   }
   if(response.status===409){
    status.textContent='Сеанс уже недоступен. Обнови список.';
    return;
   }
   if(!response.ok)throw Error();
   const {sessions}=await response.json();
   if(!Array.isArray(sessions)||!sessions[0]?.isCurrent)throw Error();
   status.textContent=target==='others'?'Остальные сеансы завершены.':target?'Сеанс завершён.':
     sessions.length===1?'Открыт только этот сеанс.':'Активных сеансов — '+sessions.length;
   for(const item of sessions){
    const row=mugenNode('div','session-item');
    row.append(mugenNode('strong','',item.device||'Неизвестное устройство'));
    if(item.isCurrent)row.append(mugenNode('small','session-current','Текущий сеанс'));
    row.append(mugenNode('small','home-muted','Вход · '+date(item.createdAt)),
      mugenNode('small','home-muted','Активность · '+(item.lastSeen?date(item.lastSeen):'нет данных')));
    if(!item.isCurrent){
     const close=mugenButton('Завершить сеанс',()=>revoke(item));
     close.setAttribute('aria-label','Завершить сеанс '+(item.device||'')+' от '+date(item.createdAt));
     row.append(close);
    }
    list.append(row);
   }
   if(sessions.length>1)list.append(mugenButton('Выйти на всех устройствах, кроме этого',()=>revoke(null)));
  }catch{
   list.replaceChildren();
   status.textContent=target?'Не удалось подтвердить выход. Обнови список.':'Не удалось загрузить сеансы. Проверь интернет и повтори попытку.';
  }finally{busy=refresh.disabled=false}
 }
 content.append(status,list,refresh,mugenNode('small','home-muted','Активность показывает последнее обращение к серверу с точностью до минуты. На одном устройстве может быть несколько сеансов. Удалённый выход не стирает локальные записи.'));
 fold.ontoggle=()=>{if(fold.open)return load()};
 actions.append(fold);
}
function mugenMethods(actions,account,providers,enabled,message,refresh){
 const list=mugenNode('div','home-form');
 const connected=account.providers;
 const active=connected.filter(key=>enabled.includes(key));
 const notice=mugenNode('p','home-muted',message!=='#account'?accountMessages.get(message)||'':'');
 notice.setAttribute('role','status');
 list.append(notice,mugenNode('small','home-muted','Все подключённые способы открывают один аккаунт. Для облачной копии по-прежнему нужен ключ восстановления.'));
 for(const [key,name] of providers){
  const linked=connected.includes(key),available=enabled.includes(key);
  if(!linked&&!available)continue;
  const row=mugenNode('div','login-method');
  row.append(mugenNode('span','',name));
  const path='/api/auth/'+key+'/';
  if(linked){
   const keep=!active.some(other=>other!==key);
   const button=mugenButton('Отвязать',async()=>{
    if(keep||!confirm('Отвязать '+name+'? Остальные сеансы MUGEN завершатся. Проверь, что у тебя есть доступ к другому способу входа и сохранён ключ восстановления.'))return;
    button.disabled=true;
    try{
     const response=await fetch(path+'unlink',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Mugen-Account':account.id}});
     if(!response.ok)throw Error();
     await refresh('#account-unlinked');
    }catch{
     notice.textContent='Не удалось подтвердить отвязку. Нажми «Проверить подключение».';
     button.disabled=false;
    }
   });
   button.disabled=keep;
   button.setAttribute('aria-label','Отвязать '+name);
   row.append(button,mugenNode('small','home-muted',!available?'Вход временно недоступен':keep?'Единственный доступный вход':'Подключён'));
  }else{
   const form=mugenNode('form',''),input=mugenNode('input','');
   form.method='post';form.action=path+'link';
   input.type='hidden';input.name='account';input.value=account.id;
   const button=mugenNode('button','home-button','Привязать');
   button.type='submit';button.setAttribute('aria-label','Привязать '+name);
   form.addEventListener('submit',event=>{
    if(!confirm('Привязать '+name+' к этому аккаунту? Выбери только свой профиль. Если у него отдельный аккаунт без облачной копии и других входов, он будет удалён, а его сеансы завершатся. Локальные записи останутся на устройствах. Имя и аватар не перенесутся. Перед переходом сохрани ключ восстановления.')){
     event.preventDefault();return;
    }
    button.disabled=true;
   });
   form.append(input,button);row.append(form);
   if(key==='google')row.append(mugenNode('small','home-muted','Google передаст адрес почты. MUGEN его не сохраняет.'));
  }
  list.append(row);
 }
 actions.append(mugenFold('Способы входа',list,!!notice.textContent));
}
let accountReturn='';
function mugenCloudAccountPanel(root,sessions,footer){
 if(document.documentElement.dataset.mugenCloud!=='true'){
  if(typeof location!=='undefined'&&location.hostname==='zversk666.github.io'){
   const info=mugenNode('section','settings-group');
   const link=mugenNode('a','home-button','Открыть MUGEN на Cloudflare');
   link.href='https://mugen.danilzverev2003-b42.workers.dev/';
   link.target='_blank';link.rel='noopener noreferrer';
   info.append(mugenNode('h2','','Аккаунт и синхронизация'),
    mugenNode('p','home-muted','На GitHub Pages доступен только локальный дневник. Если здесь есть записи, сохрани копию в файл и восстанови её на новом сайте. Записи автоматически не переносятся.'),link);
   root.append(info);
  }
  return;
 }
 const panel=mugenNode('section','settings-group cloud-account'),status=mugenNode('p','home-muted','Проверка сервера…');
 status.setAttribute('role','status');
 const heading=mugenNode('h2','','Аккаунт и синхронизация');
 panel.append(heading,status);
 const actions=mugenNode('div','home-form');
 const retry=mugenButton('Проверить подключение',()=>check());
 const result=accountReturn;
 accountReturn='';
 async function check(message='',logout=false){
  if(logout&&typeof mugenSync!=='undefined')await mugenSync.disable();
  sessions?.replaceChildren();
  panel.dataset.signed='false';
  if(footer&&panel.isConnected&&footer.parentNode!==panel)panel.append(footer);
  heading.hidden=status.hidden=false;
  retry.disabled=true;
  actions.replaceChildren();
  status.textContent=logout?'Выходим…':'Проверка сервера…';
  try{
   const response=await fetch(logout?'/api/logout':'/api/session',{
    method:logout?'POST':'GET',cache:'no-store',credentials:'same-origin',redirect:'error'
   });
   if(!response.ok)throw Error('unavailable');
   const data=await response.json();
   if(typeof data?.authenticated!=='boolean'||!Array.isArray(data.availableProviders))throw Error('invalid response');
   if(panel.isConnected===false)return;
   if(!data.authenticated&&typeof mugenSync!=='undefined')await mugenSync.disable();
   const providers=[['yandex','Яндекс ID'],['google','Google'],['vk','VK ID'],['telegram','Telegram']];
   const available=providers.filter(([key])=>data.availableProviders.includes(key));
   if(data.authenticated){
    const names=providers.filter(([key])=>data.account?.providers?.includes(key)).map(([,name])=>name);
    status.textContent=(names.length===1?'Вход выполнен через '+names[0]:'Вход выполнен')+'.';
    const label=data.account?.id?mugenProfile(actions,data.account.id,names.join(' · ')):null;
    if(label){heading.hidden=status.hidden=true;panel.dataset.signed='true';if(footer&&footer.parentNode!==root)root.append(footer)}
    if(data.account?.id&&Array.isArray(data.account.providers))mugenMethods(actions,data.account,providers,data.availableProviders,message,check);
    const security=mugenNode('div','home-form profile-security');
    const fold=mugenFold('Синхронизация и безопасность',security,!storage.read()?.onboardingComplete||message==='#account');
    actions.append(fold);
    if(data.account?.id)mugenSessions(sessions||actions,data.account.id);
    if(!data.syncAvailable||!data.account?.id){
     if(typeof mugenSync!=='undefined')mugenSync.stop();
     security.append(mugenNode('p','home-muted','Синхронизация недоступна для этой сессии. Нажми «Проверить подключение».'));
    }else if(typeof mugenSync==='undefined'){
     security.append(mugenNode('p','home-muted','Не удалось загрузить синхронизацию. Проверь интернет и обнови приложение.'),
      mugenButton('Обновить приложение',()=>location.reload()));
    }else mugenSync.mount(security,data.account.id,(text,tone,attention)=>{
     if(label){label.textContent=text;label.dataset.sync=tone}
     if(attention)fold.open=true;
    });
    security.append(mugenNode('p','home-muted','Выход отключает синхронизацию и удаляет сохранённый ключ. Записи и профиль остаются в этом браузере. Сохрани ключ восстановления отдельно.'));
    security.append(mugenButton('Выйти из аккаунта',()=>check('',true)));
   }else if(available.length){
    status.textContent=logout?'Выход выполнен. Записи остались на устройстве.':
     (accountMessages.get(message)||'Локальный режим');
    actions.append(mugenNode('p','home-muted','Войди на этом устройстве, чтобы появилась кнопка «Проверить облачную копию». Записи отправятся только после подтверждения.'));
    if(available.length>1)actions.append(mugenNode('p','home-muted','Выбери прежний способ входа или тот, который ты привязал в настройках. Новый способ создаст отдельный аккаунт.'));
    for(const [key,name] of available){
     const form=mugenNode('form','home-form');
     form.method='post';form.action='/api/auth/'+key+'/start';
     const button=mugenNode('button','home-button',key==='telegram'?'Войти через Telegram':'Войти с '+name);
     button.type='submit';
     if(key==='telegram')button.className+=' telegram-signin';
     if(key==='vk')button.className+=' vk-signin';
     if(key==='google'){
      button.className+=' google-signin';
      form.append(mugenNode('p','home-muted','При входе Google передаст адрес почты. MUGEN его не сохраняет.'));
     }
     form.addEventListener('submit',()=>{button.disabled=true});
     form.append(button);
     actions.append(form);
    }
   }else status.textContent='Сервер доступен. Продолжаем в локальном режиме.';
  }catch{
   if(typeof mugenSync!=='undefined'&&(mugenSync.active()||mugenSync.hasTrusted())){
    actions.append(mugenButton(mugenSync.hasTrusted()?'Забыть ключ на этом устройстве':'Выключить синхронизацию',async()=>{const ok=await mugenSync.disable();actions.replaceChildren();status.textContent=ok?'Синхронизация выключена.':'Не удалось удалить ключ. Повтори попытку.'}));
   }
   status.textContent=logout?'Не удалось подтвердить выход. Проверь подключение.':'Сервер недоступен. Дневник работает локально.';
  }finally{retry.disabled=false}
 }
 panel.append(actions);
 (footer||panel).append(retry,mugenNode('small','home-muted','MUGEN '+mugenVersion+' · Cloudflare'));
 if(footer)panel.append(footer);
 root.append(panel);check(result);
 panel.refreshSession=()=>check();
}
// Continuous decorative motion is a device preference, outside the synced diary.
const infinityPowerKey='mugen:infinity:save-power';
const themeModes=[
 ['hybrid','Гибридный','Цвет темы сохраняется, а название фазы на главной меняет цвет вместе с циклом.'],
 ['fixed','Постоянный','Акценты и название фазы на главной всегда в цвете выбранной темы.'],
 ['dynamic','Динамический','Цвет кольца и акцентов во всех разделах меняется вместе с фазой цикла. Если фаза неизвестна, используется цвет темы.']
];
function themeModePicker(value,save){
 const select=mugenNode('select'),help=mugenNode('p','theme-mode-help');
 select.setAttribute('aria-label','Режим оформления');
 help.id='theme-mode-help';
 help.setAttribute('aria-live','polite');
 select.setAttribute('aria-describedby',help.id);
 for(const [id,title] of themeModes){
  const option=mugenNode('option','',title);option.value=id;select.append(option);
 }
 select.value=themeModes.some(([id])=>id===value)?value:'hybrid';
 function explain(){help.textContent=themeModes.find(([id])=>id===select.value)[2]}
 select.onchange=()=>{
  const previous=value;
  if(save(select.value)===false)select.value=previous;
  else value=select.value;
  explain();
 };
 value=select.value;
 explain();
 return {select,help};
}
function applyCycleAccent(data,phase){
 const root=document.documentElement;
 const dynamic=data.themeMode==='dynamic';
 root.dataset.themeMode=dynamic?'dynamic':data.themeMode==='fixed'?'fixed':'hybrid';
 const current=dynamic?(phase??mugenCycle(data).phase):'unknown';
 root.dataset.phaseAccent=current==='unknown'?'off':'on';
 const accent=current==='unknown'?themes[selected][1]:mugenPhaseInfo[current][2];
 root.style.setProperty('--accent',accent);
}
function apply(){
 const root=document.documentElement;
 const [,,glow,base]=themes[selected];
 applyCycleAccent(storage.read()||{});
 for(const [key,value] of [['glow',glow],['base',base]])root.style.setProperty('--'+key,value);
 root.dataset.infinity=selected===0?'on':'off';
 root.dataset.shrine=selected===1?'on':'off';
 root.dataset.shadows=selected===2?'on':'off';
 root.dataset.resonance=selected===3?'on':'off';
 root.dataset.flash=selected===4?'on':'off';
 root.dataset.love=selected===6?'on':'off';
 let saver=false;
 try{saver=localStorage.getItem(infinityPowerKey)==='1'}catch{}
 root.dataset.infinityPower=saver?'save':'normal';
 document.querySelector('meta[name=theme-color]').content=base;
 mugenApplyAppearance();
}
apply();
mugenUnlimitedVoid(document.querySelector('header > img'));
function themePanel(card){
 const gallery=mugenNode('div','theme-gallery'),dots=mugenNode('div','theme-dots');
 gallery.setAttribute('role','group');
 gallery.setAttribute('aria-label','Темы с персонажами');
 dots.setAttribute('aria-hidden','true');
 const extra=mugenNode('div','theme-extra'),buttons=new Map();
 const status=mugenNode('p','theme-message');
 status.setAttribute('role','status');
 function refresh(){
  for(const [i,{button,dot}] of buttons){
   button.setAttribute('aria-pressed',String(i===selected));
   if(dot)dot.dataset.active=String(i===selected);
  }
  screen.querySelector?.('.profile-card')?.refreshHero?.();
  for(const img of screen.querySelectorAll?.('img[data-avatar="theme"]')||[])img.src=mugenAvatarURL('theme');
 }
 function choose(i){
  if(!storage.write({...storage.read(),theme:i})){
   status.textContent='Не удалось сохранить тему на устройстве.';return;
  }
  status.textContent='';
  selected=i;apply();refresh();
 }
 const characters=[[0,'gojo'],[2,'megumi'],[3,'nobara'],[1,'sukuna'],[4,'itadori']];
 for(const [i,character] of [...characters,[5],[6]]){
  const [name,color,glow]=themes[i];
  const button=mugenButton('',()=>choose(i),'theme-tile');
  button.setAttribute('aria-label',name);
  button.style.setProperty('--tile-color',color);
  button.style.setProperty('--tile-glow',glow);
  let dot;
  if(character){
   const image=mugenNode('img');
   image.alt='';image.src=character==='nobara'?'./assets/day-art/nobara.webp':mugenAvatarURL(character);
   image.onerror=()=>{image.hidden=true};
   button.dataset.character=character;
   button.append(image);
   dot=mugenNode('span');dots.append(dot);gallery.append(button);
  }else extra.append(button);
  button.append(mugenNode('span','',name));
  buttons.set(i,{button,dot});
 }
 card.revealTheme=()=>{
  const item=buttons.get(selected);
  if(item?.dot)gallery.scrollLeft=item.button.offsetLeft-(gallery.clientWidth-item.button.offsetWidth)/2;
 };
 const {select:mode,help}=themeModePicker(storage.read()?.themeMode,next=>{
  const data={...storage.read(),themeMode:next};
  if(!storage.write(data)){
   status.textContent='Не удалось сохранить режим.';return false;
  }
  applyCycleAccent(data);
  status.textContent='';
 });
 const row=mugenNode('label','theme-mode','Режим');row.append(mode);
 const power=mugenNode('label','infinity-power');
 const check=mugenNode('input');
 check.type='checkbox';
 check.checked=document.documentElement.dataset.infinityPower==='save';
 check.setAttribute('aria-label','Энергосбережение');
 check.onchange=()=>{
  try{
   localStorage.setItem(infinityPowerKey,check.checked?'1':'0');
   document.documentElement.dataset.infinityPower=check.checked?'save':'normal';
   status.textContent='';
  }catch{
   check.checked=document.documentElement.dataset.infinityPower==='save';
   status.textContent='Не удалось сохранить режим энергосбережения.';
  }
 };
 const text=mugenNode('span','','Энергосбережение');
 text.append(mugenNode('small','','Остановить фоновые анимации и пасхалки всех тем на этом устройстве.'));
 power.append(text,check);
 card.append(gallery,dots,row,help,power,mugenFold('Другие темы',extra,selected>=5),status);
 refresh();
}
let mugenPage=0,mugenEditing=false;
screen.addEventListener('input',e=>{if(!e.target.closest?.('.sync-panel'))mugenEditing=true});
function show(i){
 if(i!==0&&document.documentElement.dataset.themeMode==='dynamic')applyCycleAccent(storage.read()||{});
 welcomeRefresh=null;mugenPage=i;mugenEditing=false;if(i!==1)calendarSelected=null;screen.replaceChildren();const h=document.createElement('h1');h.textContent=i===0?'Сегодня':pages[i][0];
if(i===0){
 const date=new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'});
 const line=mugenNode('div','today-title');
 line.append(h,mugenNode('span','',date[0].toUpperCase()+date.slice(1)));screen.append(line);
 if(welcomeEnabled())mountWelcome(line,h);
 if(typeof mugenReminders!=='undefined')mugenReminders.history?.(line,screen);
}else if(i===1){
 const line=mugenNode('div','today-title calendar-title');
 line.append(h,mugenButton('Сегодня',calendarToday,'calendar-today'));
 screen.append(line);
}else if(i===4){
 const line=mugenNode('div','today-title');line.append(h);screen.append(line);
}const card=document.createElement('section');card.className='card';if(i===0){card.className='home-dashboard';renderMugenHome(card)}else if(i===1){renderMugenCalendar(card)}else if(i===2){card.className='home-dashboard';renderMugenDiaryHistory(card,h)}else if(i===3){renderMugenStatistics(card,h)}else{const p=document.createElement('p');p.textContent=['','Календарь будет добавлен на следующем этапе.','История записей будет добавлена на следующем этапе.','Здесь появится статистика цикла.','Локальное хранение · Без подписок'][i];if(i===4)mugenSettings(card);else card.append(p)}screen.append(card);[...nav.children].forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(card.mugenOpenDialog)card.mugenOpenDialog()}pages.forEach(([name,icon],i)=>{const b=document.createElement('button');const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.7');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');const path=document.createElementNS(s.namespaceURI,'path');path.setAttribute('d',['M3 10 12 3l9 7v11h-6v-7H9v7H3z','M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16','M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5','M4 20V4 M4 20h16 M8 16v-4 M12 16V8 M16 16V5','M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2 2 M16.4 16.4l2 2 M18.4 5.6l-2 2 M7.6 16.4l-2 2 M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10'][i]);s.append(path);b.append(s,document.createTextNode(name));b.onclick=()=>{
 // Tapping the current tab returns to the top without destroying an open form.
 if(i!==mugenPage)show(i);
 globalThis.scrollTo?.(0,0);
};nav.append(b)});if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn);
let step=0;const draft={lastStart:'',cycleLength:28,periodLength:5,themeMode:'hybrid'};function onboarding(){nav.hidden=true;screen.replaceChildren();const card=document.createElement('section');card.className='card onboarding';const titles=['Добро пожаловать в MUGEN','Настройка цикла','Твой стиль','Конфиденциальность','Всё готово'];const progress=document.createElement('progress');progress.max=5;progress.value=step+1;card.append(progress);const h=document.createElement('h1');h.textContent=titles[step];card.append(h);function paragraph(t){const p=document.createElement('p');p.textContent=t;card.append(p)}function field(label,type,key,min,max){const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type=type;input.value=draft[key];if(min!=null)input.min=min;if(max!=null)input.max=max;input.oninput=()=>draft[key]=type==='number'?(input.value===''?null:Number(input.value)):input.value;l.append(input);card.append(l);return input}let inputs=[];if(step===0){paragraph('Личный календарь цикла. Без подписок. Можно пользоваться без регистрации.');mugenCloudAccountPanel(card);backupPanel(card)}if(step===1){const now=new Date();const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');inputs=[field('Первый день последних месячных','date','lastStart',null,today),field('Длительность цикла (дни)','number','cycleLength',1,365),field('Длительность менструации (дни)','number','periodLength',1,90)];paragraph('28 и 5 дней — ориентиры, не медицинская норма для каждого. Неизвестные значения можно оставить пустыми.');}if(step===2){const list=document.createElement('div');list.className='themes';themes.forEach(([name,color],i)=>{const btn=document.createElement('button');btn.textContent=name;btn.style.borderColor=i===selected?color:'';btn.setAttribute('aria-pressed',String(i===selected));btn.onclick=()=>{selected=i;apply();onboarding()};list.append(btn)});card.append(list);const l=document.createElement('label');l.textContent='Режим оформления';const {select,help}=themeModePicker(draft.themeMode,next=>{draft.themeMode=next});l.append(select);card.append(l,help);}if(step===3)paragraph('Записи хранятся в браузере на этом устройстве. По умолчанию записи остаются здесь. При включении синхронизации в облако отправляется зашифрованная копия. Очистка данных браузера может удалить записи. Локальное хранение не является шифрованием или блокировкой доступа.');if(step===4)paragraph('Прогнозы будут приблизительными и не предназначены для контрацепции или диагностики.');const actions=document.createElement('div');actions.className='onboarding-actions';function button(t,fn,primary=false){const btn=document.createElement('button');btn.textContent=t;if(primary)btn.className='primary';btn.onclick=fn;actions.append(btn)}if(step>0)button('Назад',()=>{step--;onboarding()});if(step===1)button('Пропустить',()=>{draft.lastStart='';draft.cycleLength=null;draft.periodLength=null;step++;onboarding()});button(step===4?'Начать':'Далее',()=>{if(inputs.some(i=>!i.reportValidity()))return;if(step===1&&draft.cycleLength!=null&&draft.periodLength!=null&&draft.periodLength>draft.cycleLength){alert('Длительность менструации не должна превышать длительность цикла.');return}if(step<4){step++;onboarding();return}if(!storage.write({...storage.read(),...draft,theme:selected,onboardingComplete:true})){alert('Не удалось сохранить настройки. Проверь доступность хранилища.');return}nav.hidden=false;apply();show(0)},true);card.append(actions);screen.append(card)}
const enc=new TextEncoder(),dec=new TextDecoder();
function b64(a){let s='';a=new Uint8Array(a);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function backupKey(p,salt){const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
function lastExport(d){
 try{return localStorage.getItem('mugen:export:v1')||d.lastBackup}catch{return d.lastBackup}
}
function backupPanel(card){const section=document.createElement('section');section.className='backup-panel';section.innerHTML='<h2>Данные и резервные копии</h2><p>Сохрани файл в «Файлы» → «На iPhone». iCloud не требуется. Без пароля восстановить копию невозможно.</p>';const d=storage.read();const info=document.createElement('p');info.textContent=lastExport(d)?'Последний экспорт: '+new Date(lastExport(d)).toLocaleString('ru-RU'):'Копия ещё не создана';section.append(info);const restored=document.createElement('p');restored.textContent=d.lastRestore?'Последнее восстановление: '+new Date(d.lastRestore).toLocaleString('ru-RU'):'Восстановлений ещё не было';section.append(restored);const password=document.createElement('input');password.type='password';password.placeholder='Пароль (от 12 символов)';password.setAttribute('aria-label','Пароль копии');password.autocomplete='off';section.append(password);const status=document.createElement('p');status.setAttribute('role','status');let busy=false;let target=section;function button(t,fn){const x=document.createElement('button');x.textContent=t;x.onclick=async()=>{if(busy)return;busy=true;try{await fn()}catch{status.textContent='Не удалось выполнить операцию. Проверь файл, пароль и хранилище.'}finally{busy=false}};target.append(x);return x}
const exportBox=document.createElement('div');exportBox.className='backup-group';exportBox.innerHTML='<h3>Создание копии</h3>';section.append(exportBox);target=exportBox;button('Подготовить зашифрованную копию',async()=>{if(password.value.length<12){status.textContent='Нужен пароль от 12 символов.';return}const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const key=await backupKey(password.value,salt);const stamp=new Date().toISOString();
const source=storage.read();
if(!mugenValidCopy(source)){status.textContent='Не удалось проверить дневник. Копия не создана.';return}
const prepared=JSON.stringify(source);
const snapshot={...source,lastBackup:stamp};const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(snapshot)));const file=new File([JSON.stringify({format:'mugen-backup',version:1,salt:b64(salt),iv:b64(iv),ciphertext:b64(ciphertext)})],'MUGEN-'+stamp.slice(0,10)+'.mugen.json',{type:'application/json'});password.value='';const save=document.createElement('button');save.textContent='Сохранить файл на устройство';save.onclick=async()=>{try{
 if(JSON.stringify(storage.read())!==prepared){
  status.textContent='Дневник изменился. Подготовь новую копию перед сохранением.';
  save.hidden=true;
  return;
 }
 if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]})}else{const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}localStorage.setItem('mugen:export:v1',stamp);info.textContent='Последний экспорт: '+new Date(stamp).toLocaleString('ru-RU');status.textContent='Проверь наличие файла в «На iPhone». Экспорт не гарантирует сохранение.'}catch{status.textContent='Сохранение отменено или недоступно.'}};section.querySelector('.prepared-copy')?.remove();save.className='prepared-copy';exportBox.append(save);status.textContent='Копия подготовлена. Запомни пароль и нажми сохранение.'});
const restoreBox=document.createElement('div');restoreBox.className='backup-group';restoreBox.innerHTML='<h3>Восстановление</h3>';section.append(restoreBox);target=restoreBox;const input=document.createElement('input');input.type='file';input.setAttribute('aria-label','Файл копии');restoreBox.append(input);button('Проверить копию',async()=>{restoreBox.querySelector('.restore-preview')?.remove();const file=input.files[0];if(!file||!password.value){status.textContent='Выбери файл и введи пароль.';return}if(file.size>20000000){status.textContent='Файл слишком большой.';return}let f,salt,iv,cipher;try{f=JSON.parse(await file.text());if(f?.format!=='mugen-backup'||f.version!==1){status.textContent='Неподдерживаемый формат или версия копии.';return}salt=un64(f.salt);iv=un64(f.iv);cipher=un64(f.ciphertext);if(salt.length!==16||iv.length!==12||cipher.length<16)throw Error()}catch{status.textContent='Файл повреждён или не является копией MUGEN.';return}let plain;try{const key=await backupKey(password.value,salt);plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,cipher)}catch{status.textContent='Неверный пароль или повреждённые зашифрованные данные.';return}let obj;try{obj=JSON.parse(dec.decode(plain));if(!mugenValidCopy(obj))throw Error()}catch{status.textContent='Содержимое копии повреждено или несовместимо.';return}if(input.files[0]!==file)return;
const before=localStorage.getItem('mugen:v1');
const loss=mugenCopyLoss(storage.read()||{},obj);
password.value='';const preview=document.createElement('div');preview.className='restore-preview';const h=document.createElement('h3');h.textContent='Копия проверена';preview.append(h);for(const t of ['Тема: '+themes[obj.theme][0],'Дата экспорта: '+(obj.lastBackup?new Date(obj.lastBackup).toLocaleString('ru-RU'):'не указана'),'Параметры цикла: '+(obj.lastStart||obj.cycleLength||obj.periodLength?'есть':'не указаны'),'Записи по дням: '+Object.keys(mugenEntries(obj)).length,loss?'В файле отсутствуют местные данные · '+loss+'. При восстановлении они будут потеряны.':'Текущие данные будут заменены.']){const p=document.createElement('p');p.textContent=t;preview.append(p)}const yes=document.createElement('button');yes.textContent='Подтвердить восстановление';yes.onclick=async()=>{
 if(busy)return;
 busy=true;
 const unchanged=()=>preview.isConnected!==false&&input.files[0]===file&&localStorage.getItem('mugen:v1')===before;
 try{
  if(!unchanged()){status.textContent='Данные или файл изменились. Проверь копию заново.';return}
  if(loss&&!confirm('После восстановления можно потерять данные · '+loss+'. Продолжить?'))return;
  if(typeof mugenSync!=='undefined'&&!await mugenSync.disable()){status.textContent='Сначала отключи синхронизацию.';return}
  if(!unchanged()){status.textContent='Синхронизация отключена. Данные изменились. Проверь копию заново.';return}
 }catch{status.textContent='Не удалось проверить данные на устройстве. Восстановление остановлено.';return}
 finally{busy=false}
 if(!storage.write({...obj,lastRestore:new Date().toISOString()})){status.textContent='Не удалось записать данные на устройство.';return}selected=obj.theme;apply();nav.hidden=false;show(4);const notice=document.createElement('section');notice.className='card restore-success';notice.setAttribute('role','status');notice.textContent='✓ Данные успешно восстановлены';const close=document.createElement('button');close.textContent='Продолжить';close.onclick=()=>notice.remove();notice.append(close);screen.prepend(notice)};const no=document.createElement('button');no.textContent='Отмена';no.onclick=()=>{preview.remove();status.textContent='Восстановление отменено. Данные не изменены.'};preview.append(yes,no);restoreBox.append(preview);status.textContent='Проверь содержимое и подтверди замену данных.'});input.onchange=()=>{restoreBox.querySelector('.restore-preview')?.remove();status.textContent=''};const label=document.createElement('label');label.textContent='Напоминание при открытии приложения';const select=document.createElement('select');for(const [v,t] of [[0,'Выключено'],[7,'Раз в неделю'],[30,'Раз в месяц']]){const o=document.createElement('option');o.value=v;o.textContent=t;select.append(o)}select.value=String(d.backupReminderDays??0);select.onchange=()=>{if(!storage.write({...storage.read(),backupReminderDays:Number(select.value),backupReminderSince:new Date().toISOString()}))status.textContent='Не удалось сохранить настройку.'};label.append(select);section.append(label,status);card.append(section)}
function backupReminder(){const d=storage.read(),days=Number(d.backupReminderDays),last=Date.parse(lastExport(d)||d.backupReminderSince||'');if(d.onboardingComplete&&days&&Number.isFinite(last)&&Date.now()-last>=days*86400000){const p=document.createElement('p');p.textContent='Пора создать резервную копию.';const b=document.createElement('button');b.textContent='Открыть настройки';b.onclick=()=>{openSettings.add('Резервные копии');show(4)};p.append(b);screen.prepend(p)}}

if(document.documentElement.dataset.mugenCloud==='true'){
 if(accountMessages.has(location.hash)){
  accountReturn=location.hash;
  history.replaceState(null,'',location.pathname);
 }
 if(typeof window!=='undefined')window.addEventListener('pageshow',event=>{
  if(event.persisted)document.querySelector('.cloud-account')?.refreshSession?.();
 });
}
if(!storage.read()?.onboardingComplete)onboarding();
else if(accountReturn)show(4);
else {
 show(0);
 backupReminder();
 if(document.documentElement.dataset.mugenCloud==='true'&&typeof mugenSync!=='undefined')mugenSync.startup();
}
