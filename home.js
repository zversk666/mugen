function mugenSukunaAwakening(){
 const a=storage.read()?.appearance||{};
 if(!mugenEffectsAllowed(a))return;
 const target=document.querySelector('.home-feedback')||document.querySelector('.home-actions');if(!target||target.querySelector('.sukuna-awakening'))return;
 target.classList.add('sukuna-anchor');const effect=mugenNode('span','sukuna-awakening');effect.setAttribute('aria-hidden','true');effect.dataset.level=a.motion||'normal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 180 110');
 const side='<path d="M9 29 L28 19 L61 29 L65 34 L34 28 Z M14 79 L23 87 L18 98" fill="#100609" stroke="#100609" stroke-width="2"/><g class="sukuna-main-eye"><path d="M8 43 Q32 27 66 40 Q37 62 8 43" fill="#ffb3b5" stroke="#d33a4b" stroke-width="1.5"/><ellipse cx="37" cy="43" rx="8" ry="10" fill="#d71936"/><ellipse cx="37" cy="43" rx="3" ry="8" fill="#16060a"/></g><g class="sukuna-small-eye"><path d="M22 69 Q42 57 64 66 Q43 83 22 69" fill="#f7a4aa" stroke="#bd283d" stroke-width="1.5"/><ellipse cx="43" cy="68" rx="5" ry="7" fill="#d71936"/><ellipse cx="43" cy="68" rx="2" ry="5" fill="#16060a"/></g>';
 svg.innerHTML='<g transform="translate(12 0)">'+side+'</g><g transform="translate(168 0) scale(-1 1)">'+side+'</g>';
 effect.append(svg);target.append(effect);setTimeout(()=>{effect.remove();target.classList.remove('sukuna-anchor')},1650);
}
/* Calendar-day arithmetic is independent of timezone offsets and DST. */
function mugenDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
function mugenOrdinal(value) {
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10)===value ? ms/86400000 : null;
}
function mugenDate(n) { return new Date(n*86400000).toISOString().slice(0,10); }
const mugenDateLabel=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
function mugenPretty(value) {
  const n=mugenOrdinal(value);
  return n===null?'Не указано':mugenDateLabel.format(n*86400000);
}
function mugenStarts(data,today=mugenDay()){
 return [...new Set([data.lastStart,...(Array.isArray(data.periodStarts)?data.periodStarts:[]),...Object.entries(mugenEntries(data)).filter(([,e])=>e?.periodStart===true).map(([k])=>k)])].filter(k=>mugenOrdinal(k)!==null&&k<=today).sort();
}
function mugenEditCycle(data,old,start,end,today=mugenDay()){
 const starts=mugenStarts(data,today);if(!starts.includes(old))return {error:'Цикл уже изменён.'};
 const rest=starts.filter(k=>k!==old),ends={...data.periodEnds},entries={...mugenEntries(data)};
 if(start!==null){
 if(mugenOrdinal(start)===null||start>today||rest.includes(start))return {error:'Проверь дату начала: она не должна повторяться или быть в будущем.'};
 if(end&&(mugenOrdinal(end)===null||end<start||end>today))return {error:'Проверь дату окончания.'};
 const prev=rest.filter(k=>k<start).pop(),next=rest.find(k=>k>start);
 if((prev&&mugenPeriodEnd(data,prev,today)!==null&&ends[prev]>=start)||(end&&next&&end>=next))return {error:'Даты пересекаются с другим сохранённым циклом.'};
 }
 delete ends[old];if(entries[old]?.periodStart){const e={...entries[old]};delete e.periodStart;if(Object.keys(e).length)entries[old]=e;else delete entries[old];}
 if(start!==null){rest.push(start);if(end)ends[start]=end;entries[start]={...entries[start],periodStart:true};}
 rest.sort();return {data:{...data,lastStart:rest[rest.length-1]||'',periodStarts:rest,periodEnds:ends,entries}};
}
function mugenCycleHistory(data,today,starts=mugenStarts(data,today)){
 const panel=mugenNode('section','card cycle-history');panel.append(mugenNode('h2','','История циклов'),mugenNode('p','home-muted','Исправляй ошибочные отметки. Записи дневника сохраняются.'));

 if(!starts.length)panel.append(mugenNode('p','home-muted','Нет сохранённых циклов.'));
 for(const old of [...starts].reverse()){
 const end=mugenPeriodEnd(data,old,today,starts),row=mugenNode('details','cycle-history-row'),summary=mugenNode('summary','home-button',mugenPretty(old)+' — '+(end===null?'окончание не отмечено':mugenPretty(mugenDate(end))));row.append(summary);
 const form=mugenNode('div','home-form'),status=mugenNode('p','home-muted');status.setAttribute('role','status');
 function field(title,value){const label=mugenNode('label','home-field',title),input=mugenNode('input');input.type='date';input.max=today;input.value=value;label.append(input);form.append(label);return input}
 const start=field('Первый день',old),finish=field('Последний день',end===null?'':mugenDate(end));
 function apply(remove){const fresh=storage.read()||{},result=mugenEditCycle(fresh,old,remove?null:start.value,remove?'':finish.value,mugenDay());if(result.error){status.textContent=result.error;return}if(!confirm(remove?'Удалить отметки этого цикла? Записи дневника останутся.':'Сохранить изменения цикла?'))return;if(storage.write(result.data)){show(0);homeMessage(remove?'Цикл удалён.':'Цикл изменён.')}else status.textContent='Не удалось сохранить изменения.';}
 form.append(mugenButton('Сохранить изменения',()=>apply(false)),mugenButton('Удалить цикл',()=>apply(true)),status);row.append(form);panel.append(row);
 }return panel;
}
function mugenPeriodEnd(data,start,today=mugenDay(),starts=null){
 const s=mugenOrdinal(start),e=mugenOrdinal(data.periodEnds?.[start]),t=mugenOrdinal(today);
 if(s===null||e===null||t===null||e<s||e>t)return null;
 const next=(starts||mugenStarts(data,today)).find(date=>date>start);
 return next!==undefined&&e>=mugenOrdinal(next)?null:e;
}
function mugenEndControl(data,today){
 const start=data.lastStart,s=mugenOrdinal(start),t=mugenOrdinal(today);
 const box=mugenNode('div','period-end-control');if(s===null||t===null||s>t)return box;
 const end=mugenPeriodEnd(data,start,today);
 const label=mugenNode('label','home-field','Последний день кровотечения'),input=mugenNode('input','period-end-date');input.type='date';input.min=start;input.max=today;input.value=end===null?'':mugenDate(end);input.required=true;label.append(input);
 const status=mugenNode('p','home-muted',end===null?'Укажи дату, когда кровотечение закончилось.':'Отмечено: '+mugenPretty(mugenDate(end))+' · '+(end-s+1)+' дн.');
 const save=mugenButton(end===null?'Отметить окончание':'Изменить окончание',()=>{
 const fresh=storage.read()||{},value=input.value,now=mugenDay(),v=mugenOrdinal(value);
 if(fresh.lastStart!==start){status.textContent='Дата начала изменилась. Открой главную заново.';return}
 if(v===null){status.textContent='Выбери дату окончания и подтверди выбор в календаре телефона.';return}
 if(v<s){status.textContent='Окончание не может быть раньше начала: '+mugenPretty(start)+'.';return}
 if(v>mugenOrdinal(now)){status.textContent='Окончание не может быть в будущем.';return}
 const updated={...fresh,periodEnds:{...fresh.periodEnds,[start]:value}};
 if(mugenPeriodEnd(updated,start,now)===null){status.textContent='Дата пересекается со следующим отмеченным циклом. Проверь параметры цикла.';return}
 if(!confirm('Сохранить последний день кровотечения: '+mugenPretty(value)+'?'))return;
 if(storage.write(updated)&&storage.read()?.periodEnds?.[start]===value){show(0);homeMessage('Окончание менструации отмечено.')}else status.textContent='Не удалось сохранить дату в хранилище.';
 });
 input.addEventListener('change',()=>{status.textContent=input.value?'Выбрано: '+mugenPretty(input.value)+' — нажми кнопку сохранения.':'Выбери дату окончания.'});
 box.append(label,save,status);
 if(end!==null)box.append(mugenButton('Удалить отметку окончания',()=>{if(!confirm('Удалить отметку окончания?'))return;const fresh=storage.read()||{},ends={...fresh.periodEnds};delete ends[start];if(storage.write({...fresh,periodEnds:ends})){show(0);homeMessage('Отметка окончания удалена.')}else status.textContent='Не удалось сохранить.'}));
 return box;
}
function mugenForecast(data,today=mugenDay(),starts=mugenStarts(data,today)){
 const recent=starts.slice(-7).map(mugenOrdinal);
 const lengths=recent.slice(1).map((day,i)=>day-recent[i]);
 const periods=[];
 for(let i=starts.length-1;i>=0&&periods.length<6;i--){
  const end=mugenPeriodEnd(data,starts[i],today,starts);
  if(end!==null)periods.push(end-mugenOrdinal(starts[i])+1);
 }
 const mean=a=>Math.round(a.reduce((s,n)=>s+n,0)/a.length);
 const active=data.forecastMode==='adaptive',ready=active&&lengths.length>=3&&lengths.every(n=>n>=1&&n<=365);
 const length=ready?mean(lengths):data.cycleLength,period=active&&periods.length>=3?mean(periods):data.periodLength;
 const last=mugenOrdinal(data.lastStart),range=ready&&last!==null?[mugenDate(last+Math.min(...lengths)),mugenDate(last+Math.max(...lengths))]:null;
 return {length,period,range,ready,count:lengths.length,periodCount:periods.length};
}
function mugenForecastPanel(data,today,f=mugenForecast(data,today)){
 const panel=mugenNode('section','card forecast-panel'),label=mugenNode('label','home-field','Способ расчёта'),select=mugenNode('select');
 for(const [value,title] of [['manual','Ручной'],['adaptive','Адаптивный']]){const o=mugenNode('option','',title);o.value=value;select.append(o)}
 select.value=data.forecastMode==='adaptive'?'adaptive':'manual';label.append(select);
 const status=mugenNode('p','home-muted',data.forecastMode==='adaptive'?(f.ready?'Расчёт по '+f.count+' последним завершённым циклам.':'Пока используются ручные параметры длины цикла: нужно минимум 3 завершённых цикла.'):'Используются заданные вручную параметры.');
 panel.append(mugenNode('h2','','Прогноз цикла'),label,status,mugenNode('p','home-muted','Длительность менструации уточняется после 3 отмеченных окончаний. Диапазон отражает прошлые интервалы, а не гарантированные даты.'),mugenButton('Сохранить способ расчёта',()=>{const fresh=storage.read()||{};if(storage.write({...fresh,forecastMode:select.value==='adaptive'?'adaptive':'manual'})){show(0);homeMessage('Способ расчёта сохранён.')}else status.textContent='Не удалось сохранить.'}));
 return panel;
}
function mugenCycleParameters(data){
  const forecast=data.forecastMode==='adaptive'?mugenForecast(data):{length:data.cycleLength,period:data.periodLength};
  return {forecast,recordedEnd:mugenPeriodEnd(data,data.lastStart)};
}
function mugenCycle(data,today=mugenDay(),parameters=mugenCycleParameters(data)) {
  const {forecast,recordedEnd}=parameters;
  const start=mugenOrdinal(data.lastStart), current=mugenOrdinal(today);
  const length=Number.isInteger(forecast.length)&&forecast.length>0&&forecast.length<=365?forecast.length:null;
  const period=Number.isInteger(forecast.period)&&forecast.period>0&&forecast.period<=90?forecast.period:null;
  const elapsed=start===null||current===null||current<start?null:current-start;
  const result={day:elapsed===null?null:elapsed+1,length,period,phase:'unknown',next:null,remaining:null,progress:0};
  if(elapsed===null)return result;
  if(length!==null){result.next=mugenDate(start+length);result.remaining=length-elapsed;result.progress=Math.min(100,result.day/length*100);}
  if(elapsed===0){result.phase='start';return result;}
  if(length!==null&&elapsed>=length&&(recordedEnd===null||current>recordedEnd)){result.phase='overdue';return result;}
  if(recordedEnd!==null?current<=recordedEnd:period!==null&&elapsed<period&&(length===null||period<=length)){result.phase='period';return result;}
  // Use only a rough calendar estimate, not a confirmed ovulation event.
  if(length!==null&&length>=21&&length<=35&&(recordedEnd!==null?recordedEnd-start+1<=length-16:period!==null&&period<=length-16)){
    result.phase=elapsed<length-16?'follicular':elapsed<=length-10?'ovulation':'luteal';
  }
  return result;
}
const mugenPhaseInfo={
  start:['Начало менструации','Отмеченная дата начала цикла.','#f695a9'],
  period:['Возможная менструальная фаза','Оценка по указанной продолжительности.','#f695a9'],
  follicular:['Предполагаемая фолликулярная фаза','Календарная оценка; ориентируйся на своё самочувствие.','#9cbcff'],
  ovulation:['Предполагаемый период овуляции','Расчёт по датам не подтверждает овуляцию.','#efb3db'],
  luteal:['Предполагаемая лютеиновая фаза','Календарная оценка, которая может измениться.','#bba0ff'],
  overdue:['Ожидаемая дата прошла','Отметь начало нового цикла, если менструация уже началась.','#e3c9ff'],
  unknown:['Фаза не определена','Уточни параметры цикла, если они известны.','#c5c8d2']
};
function mugenNode(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}
function mugenButton(label,action,cls='home-button'){const b=mugenNode('button',cls,label);b.type='button';b.onclick=action;return b}
// Cloud and file restores use the same checks before replacing a diary.
function mugenValidCopy(data){
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const date=value=>mugenOrdinal(value)!==null;
 const strings=value=>value==null||(Array.isArray(value)&&value.every(item=>typeof item==='string'));
 function validEntry(entry){
  return record(entry)&&strings(entry.tags)&&strings(entry.symptoms)&&
   ['note','mood','flow'].every(k=>entry[k]==null||typeof entry[k]==='string')&&
   (entry.pain==null||(Number.isInteger(entry.pain)&&entry.pain>=0&&entry.pain<=10))&&
   (entry.observations==null||(Array.isArray(entry.observations)&&entry.observations.every(item=>
    record(item)&&typeof item.category==='string'&&typeof item.value==='string')));
 }
 return record(data)&&data.onboardingComplete===true&&Number.isInteger(data.theme)&&!!themes[data.theme]&&
  (!data.lastStart||date(data.lastStart))&&
  (data.periodStarts==null||(Array.isArray(data.periodStarts)&&data.periodStarts.every(date)))&&
  (data.periodEnds==null||(record(data.periodEnds)&&Object.entries(data.periodEnds).every(([start,end])=>date(start)&&date(end)&&end>=start)))&&
  (data.entries==null||(record(data.entries)&&Object.entries(data.entries).every(([day,entry])=>date(day)&&validEntry(entry))));
}
function mugenCopyLoss(from,to){
 const entries=mugenEntries(from),next=mugenEntries(to);
 const details=entry=>entry&&Object.keys(entry).some(k=>k!=='periodStart'&&k!=='updatedAt');
 // Edits can change values. A cleared field, removed tag or dropped answer needs review.
 function lostFields(before,after){
  if(!before||!after)return false;
  const filled=v=>v!=null&&(typeof v!=='string'||v.trim()!=='');
  for(const key of ['note','mood','flow','pain'])if(filled(before[key])&&!filled(after[key]))return true;
  for(const key of ['tags','symptoms']){
   if(Array.isArray(before[key])&&before[key].some(item=>!Array.isArray(after[key])||!after[key].includes(item)))return true;
  }
  if(before.observations?.length){
   const kept=mugenObservationMap(after);
   for(const category of mugenObservationMap(before).keys())if(!kept.has(category))return true;
  }
  return false;
 }
 const missing=Object.keys(entries).filter(day=>!next[day]||lostFields(entries[day],next[day])||
  (entries[day]?.updatedAt&&!next[day].updatedAt)||(details(entries[day])&&!details(next[day])));
 const starts=new Set(mugenStarts(to));
 const cycles=mugenStarts(from).filter(day=>!starts.has(day));
 const ends=Object.keys(from.periodEnds||{}).filter(day=>!to.periodEnds?.[day]);
 const parameters=['lastStart','cycleLength','periodLength'].some(k=>from[k]&&!to[k]);
 if(!missing.length&&!cycles.length&&!ends.length&&!parameters)return '';
 const parts=[];
 if(missing.length)parts.push('дней с записями — '+missing.length);
 if(cycles.length)parts.push('дат начала — '+cycles.length);
 if(ends.length)parts.push('дат окончания — '+ends.length);
 if(parameters)parts.push('параметры цикла');
 return parts.join(', ');
}
function mugenEntries(data){return data.entries&&typeof data.entries==='object'&&!Array.isArray(data.entries)?data.entries:{}}
/* The catalog controls available choices, not historical diary records. */
const mugenDefaultSymptoms=Object.freeze(['Усталость','Спазмы','Головная боль','Вздутие','Тошнота','Боль в спине','Чувствительность груди','Акне']);
function mugenSymptomName(value){return typeof value==='string'?value.trim().replace(/\s+/g,' '):''}
function mugenSymptomKey(value){return mugenSymptomName(value).normalize('NFC').toLocaleLowerCase('ru')}
function mugenSymptomCatalog(data={}){
 const catalog=[],seen=new Set();
 const append=(name,hidden)=>{name=mugenSymptomName(name);const key=mugenSymptomKey(name);if(!key||name.length>60||seen.has(key))return;seen.add(key);catalog.push({name,hidden:hidden===true})};
 for(const item of Array.isArray(data?.symptomCatalog)?data.symptomCatalog:[])if(item&&typeof item==='object')append(item.name,item.hidden);
 for(const name of mugenDefaultSymptoms)append(name,false);
 return catalog;
}
function mugenAddSymptom(value){
 const name=mugenSymptomName(value);
 if(!name||name.length>60)return {ok:false,message:'Введи название от 1 до 60 символов.'};
 const fresh=storage.read()||{},catalog=mugenSymptomCatalog(fresh),existing=catalog.find(item=>mugenSymptomKey(item.name)===mugenSymptomKey(name));
 if(existing&&!existing.hidden)return {ok:false,message:'Такой симптом уже есть.'};
 if(existing)existing.hidden=false;
 else{if(catalog.length>=80)return {ok:false,message:'Достигнут лимит: 80 симптомов.'};catalog.push({name,hidden:false})}
 if(!storage.write({...fresh,symptomCatalog:catalog}))return {ok:false,message:'Не удалось сохранить симптом.'};
 return {ok:true,name:existing?existing.name:name,message:existing?'Симптом снова доступен.':'Симптом добавлен.'};
}
function mugenSymptomAddControl(onAdded){
 const box=mugenNode('div','symptom-add'),input=mugenNode('input'),status=mugenNode('p','home-muted symptom-status');
 input.type='text';input.maxLength=60;input.placeholder='Название симптома';input.setAttribute('aria-label','Название нового симптома');
 status.setAttribute('role','status');
 function add(){const result=mugenAddSymptom(input.value);status.textContent=result.message;if(result.ok){input.value='';onAdded(result.name)}}
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add()}};
 box.append(input,mugenButton('+ Добавить',add,'day-chip'),status);return box;
}
function mugenSymptomSettings(root){
 const panel=mugenNode('section','symptom-settings'),list=mugenNode('div','symptom-list'),status=mugenNode('p','home-muted symptom-status');
 status.setAttribute('role','status');
 panel.append(mugenNode('h2','','Симптомы дневника'),mugenNode('p','home-muted','Скрытие не удаляет симптомы из прошлых записей и статистики.'),mugenSymptomAddControl(()=>{status.textContent='';draw()}),list,status);
 function change(name,action){
  const fresh=storage.read()||{},catalog=mugenSymptomCatalog(fresh),i=catalog.findIndex(item=>item.name===name);
  if(i<0){draw();return}
  if(action==='toggle')catalog[i].hidden=!catalog[i].hidden;
  else{const j=i+action;if(j<0||j>=catalog.length)return;[catalog[i],catalog[j]]=[catalog[j],catalog[i]]}
  if(!storage.write({...fresh,symptomCatalog:catalog})){status.textContent='Не удалось сохранить настройки.';return}
  status.textContent='Настройки симптомов сохранены.';draw();
 }
 function draw(){
  list.replaceChildren();const catalog=mugenSymptomCatalog(storage.read());
  catalog.forEach((item,i)=>{
   const row=mugenNode('div','symptom-setting-row'),name=mugenNode('span','symptom-name',item.name),actions=mugenNode('div','symptom-actions');
   if(item.hidden)name.append(mugenNode('span','home-muted symptom-hidden-label','Скрыт'));
   const up=mugenButton('↑',()=>change(item.name,-1),'day-chip'),down=mugenButton('↓',()=>change(item.name,1),'day-chip'),toggle=mugenButton(item.hidden?'Показать':'Скрыть',()=>change(item.name,'toggle'),'day-chip');
   up.setAttribute('aria-label','Поднять: '+item.name);down.setAttribute('aria-label','Опустить: '+item.name);toggle.setAttribute('aria-label',(item.hidden?'Показать: ':'Скрыть: ')+item.name);
   up.disabled=i===0;down.disabled=i===catalog.length-1;actions.append(up,down,toggle);row.append(name,actions);list.append(row);
  });
 }
 draw();root.append(panel);
}
/* Mood names remain strings in diary entries; appearance lives in the catalog. */
const mugenMoodIcons=[['☀︎','Солнце'],['☾','Луна'],['◇','Ромб'],['☁︎','Облако'],['⚡︎','Молния'],['✦','Звезда'],['♡','Сердце'],['≈','Волна'],['✧','Искра'],['◉','Круг']];
const mugenMoodColors=[['#ffd27f','Янтарный'],['#9ce0d4','Мятный'],['#c5c8d2','Серебристый'],['#9cbcff','Голубой'],['#ff8795','Алый'],['#bba0ff','Фиолетовый'],['#ffa9d0','Розовый'],['#b3df8a','Зелёный']];
const mugenDefaultMoods=[
 {name:'Хорошее',icon:'☀︎',color:'#ffd27f'}, {name:'Спокойное',icon:'☾',color:'#9ce0d4'},
 {name:'Обычное',icon:'◇',color:'#c5c8d2'}, {name:'Грустное',icon:'☁︎',color:'#9cbcff'}, {name:'Раздражение',icon:'⚡︎',color:'#ff8795'}
];
function mugenMoodStyle(name,icon,color){
 const fallback=mugenDefaultMoods.find(item=>mugenSymptomKey(item.name)===mugenSymptomKey(name))||{icon:'✦',color:'#bba0ff'};
 return {icon:mugenMoodIcons.some(([v])=>v===icon)?icon:fallback.icon,color:mugenMoodColors.some(([v])=>v===color)?color:fallback.color};
}
function mugenMoodCatalog(data={}){
 const catalog=[],seen=new Set();
 function append(item){const name=mugenSymptomName(item?.name),key=mugenSymptomKey(name);if(!key||name.length>60||seen.has(key))return;seen.add(key);catalog.push({name,...mugenMoodStyle(name,item.icon,item.color),hidden:item.hidden===true})}
 for(const item of Array.isArray(data?.moodCatalog)?data.moodCatalog:[])if(item&&typeof item==='object')append(item);
 for(const item of mugenDefaultMoods)append(item);
 return catalog;
}
function mugenMoodInfo(name,catalog){return catalog.find(item=>item.name===name)||{name,...mugenMoodStyle(name),hidden:true}}
function mugenMoodIcon(item){const icon=mugenNode('span','mood-icon',item.icon);icon.setAttribute('aria-hidden','true');icon.style.setProperty('--mood-color',item.color);return icon}
function mugenMoodLabel(item){const label=mugenNode('span','mood-label');label.append(mugenMoodIcon(item),mugenNode('span','mood-text',item.name));return label}
function mugenAddMood(value,icon,color){
 const name=mugenSymptomName(value);
 if(!name||name.length>60)return {ok:false,message:'Введи название от 1 до 60 символов.'};
 const fresh=storage.read()||{},catalog=mugenMoodCatalog(fresh),existing=catalog.find(item=>mugenSymptomKey(item.name)===mugenSymptomKey(name));
 if(existing&&!existing.hidden)return {ok:false,message:'Такое настроение уже есть.'};
 if(existing)existing.hidden=false;
 else{if(catalog.length>=40)return {ok:false,message:'Достигнут лимит: 40 настроений.'};catalog.push({name,...mugenMoodStyle(name,icon,color),hidden:false})}
 if(!storage.write({...fresh,moodCatalog:catalog}))return {ok:false,message:'Не удалось сохранить настроение.'};
 return {ok:true,name:existing?existing.name:name,message:existing?'Настроение снова доступно.':'Настроение добавлено.'};
}
function mugenMoodStyleFields(item){
 const fields=mugenNode('div','mood-style-fields'),preview=mugenNode('div','mood-preview');
 function select(title,options,value){
  const label=mugenNode('label','home-field',title),select=mugenNode('select');select.setAttribute('aria-label',title);
  for(const [v,t] of options){const option=mugenNode('option','',title==='Символ'?v+' '+t:t);option.value=v;select.append(option)}
  select.value=value;label.append(select);fields.append(label);return select;
 }
 const icon=select('Символ',mugenMoodIcons,item.icon),color=select('Цвет',mugenMoodColors,item.color);
 function update(){preview.replaceChildren(mugenMoodLabel({name:item.name||'Настроение',...mugenMoodStyle(item.name,icon.value,color.value)}))}
 icon.onchange=update;color.onchange=update;update();fields.append(preview);return {fields,icon,color};
}
function mugenMoodAddControl(onAdded){
 const box=mugenNode('div','mood-add'),input=mugenNode('input'),status=mugenNode('p','home-muted mood-status');
 const {fields,icon,color}=mugenMoodStyleFields({name:'',icon:'✦',color:'#bba0ff'});
 input.type='text';input.maxLength=60;input.placeholder='Название настроения';input.setAttribute('aria-label','Название нового настроения');status.setAttribute('role','status');
 function add(){const result=mugenAddMood(input.value,icon.value,color.value);status.textContent=result.message;if(result.ok){input.value='';onAdded(result.name)}}
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();add()}};
 box.append(input,fields,mugenButton('+ Добавить настроение',add,'day-chip'),status);return box;
}
function mugenMoodSettings(root){
 const panel=mugenNode('section','mood-settings'),list=mugenNode('div','symptom-list'),status=mugenNode('p','home-muted mood-status');
 status.setAttribute('role','status');
 panel.append(mugenNode('h2','','Настроения дневника'),mugenNode('p','home-muted','Скрытие не удаляет прошлые отметки. Цвет и символ меняются и в истории.'),mugenMoodAddControl(()=>{status.textContent='';draw()}),list,status);
 function change(name,action,value){
  const fresh=storage.read()||{},catalog=mugenMoodCatalog(fresh),i=catalog.findIndex(item=>item.name===name);
  if(i<0){draw();return}
  if(action==='toggle')catalog[i].hidden=!catalog[i].hidden;
  else if(action==='style')Object.assign(catalog[i],mugenMoodStyle(name,value.icon,value.color));
  else{const j=i+action;if(j<0||j>=catalog.length)return;[catalog[i],catalog[j]]=[catalog[j],catalog[i]]}
  if(!storage.write({...fresh,moodCatalog:catalog})){status.textContent='Не удалось сохранить настройки настроения.';return}
  status.textContent='Настройки настроения сохранены.';draw();
 }
 function draw(){
  list.replaceChildren();const catalog=mugenMoodCatalog(storage.read());
  catalog.forEach((item,i)=>{
   const row=mugenNode('div','mood-setting-row'),head=mugenNode('div','symptom-setting-row'),name=mugenNode('div','symptom-name'),actions=mugenNode('div','symptom-actions');
   name.append(mugenMoodLabel(item));if(item.hidden)name.append(mugenNode('span','home-muted symptom-hidden-label','Скрыто'));
   const up=mugenButton('↑',()=>change(item.name,-1),'day-chip'),down=mugenButton('↓',()=>change(item.name,1),'day-chip'),toggle=mugenButton(item.hidden?'Показать':'Скрыть',()=>change(item.name,'toggle'),'day-chip');
   up.setAttribute('aria-label','Поднять настроение: '+item.name);down.setAttribute('aria-label','Опустить настроение: '+item.name);toggle.setAttribute('aria-label',(item.hidden?'Показать настроение: ':'Скрыть настроение: ')+item.name);
   up.disabled=i===0;down.disabled=i===catalog.length-1;actions.append(up,down,toggle);head.append(name,actions);
   const detail=mugenNode('details','mood-edit'),summary=mugenNode('summary','','Цвет и символ'),{fields,icon,color}=mugenMoodStyleFields(item);
   detail.append(summary,fields,mugenButton('Сохранить оформление',()=>change(item.name,'style',{icon:icon.value,color:color.value}),'day-chip'));row.append(head,detail);list.append(row);
  });
 }
 draw();root.append(panel);
}
// These buttons change the draft without emitting a native input event.
function mugenDiaryChanged(){
 if(typeof mugenEditing!=='undefined')mugenEditing=true;
}
function mugenMoodPicker(entry){
 const group=mugenNode('fieldset','mood-picker'),choices=mugenNode('div','mood-choices');
 let selected=typeof entry.mood==='string'?entry.mood:'';
 group.append(mugenNode('legend','','Настроение'),choices);
 function draw(){
  choices.replaceChildren();const catalog=mugenMoodCatalog(storage.read()),visible=catalog.filter(item=>!item.hidden);
  if(selected&&!visible.some(item=>item.name===selected))visible.push(mugenMoodInfo(selected,catalog));
  for(const item of visible){
   const b=mugenButton('',()=>{mugenDiaryChanged();selected=selected===item.name?'':item.name;draw()},'day-chip mood-chip'+(item.hidden?' mood-previous':''));
   b.append(mugenMoodLabel(item));b.style.setProperty('--mood-color',item.color);
   b.setAttribute('aria-label',item.name+(item.hidden?' (из сохранённой записи)':''));
   b.setAttribute('aria-pressed',String(selected===item.name));choices.append(b);
  }
  const clear=mugenButton('Не отмечено',()=>{mugenDiaryChanged();selected='';draw()},'day-chip mood-clear');clear.setAttribute('aria-pressed',String(!selected));choices.append(clear);
 }
 const add=mugenNode('details','mood-add-details');add.append(mugenNode('summary','','+ Своё настроение'),mugenMoodAddControl(name=>{mugenDiaryChanged();selected=name;draw();add.open=false}));group.append(add);draw();return {group,value:()=>selected};
}
/* Optional observations are independent of cycle dates and symptom/mood records. */
const mugenDefaultCategories=[
 {name:'Выделения',icon:'≈',color:'#9cbcff',options:['Нет','Скудные','Умеренные','Обильные']},
 {name:'Сон',icon:'☾',color:'#bba0ff',options:['Плохой','Обычный','Хороший']},
 {name:'Энергия',icon:'⚡︎',color:'#ffd27f',options:['Низкая','Средняя','Высокая']},
 {name:'Аппетит',icon:'◇',color:'#ffa9d0',options:['Снижен','Обычный','Повышен']},
 {name:'Физическая активность',icon:'✦',color:'#9ce0d4',options:['Нет','Лёгкая','Умеренная','Интенсивная']}
];
function mugenCategoryOptions(raw){
 const options=[],seen=new Set();
 const values=Array.isArray(raw)?raw:typeof raw==='string'?raw.split(/\r?\n/):[];
 for(const value of values){
  const name=mugenSymptomName(value),key=mugenSymptomKey(name);
  if(!name)continue;
  if(name.length>60||seen.has(key)||options.length>=12)return null;
  seen.add(key);options.push(name);
 }
 return options.length>=2?options:null;
}
function mugenCategoryStyle(name,icon,color){
 const fallback=mugenDefaultCategories.find(item=>mugenSymptomKey(item.name)===mugenSymptomKey(name))||{icon:'✦',color:'#bba0ff'};
 return {icon:mugenMoodIcons.some(([v])=>v===icon)?icon:fallback.icon,color:mugenMoodColors.some(([v])=>v===color)?color:fallback.color};
}
function mugenCategoryCatalog(data={}){
 const catalog=[],seen=new Set();
 function append(item,defaultHidden=false){
  const name=mugenSymptomName(item?.name),key=mugenSymptomKey(name);
  if(!key||name.length>60||seen.has(key))return;
  const fallback=mugenDefaultCategories.find(c=>mugenSymptomKey(c.name)===key);
  const options=mugenCategoryOptions(item.options)||fallback?.options?.slice();
  if(!options)return;
  seen.add(key);catalog.push({name,options,...mugenCategoryStyle(name,item.icon,item.color),hidden:item.hidden===true||defaultHidden});
 }
 for(const item of Array.isArray(data?.categoryCatalog)?data.categoryCatalog:[])if(item&&typeof item==='object')append(item);
 for(const item of mugenDefaultCategories)append(item,true);
 return catalog;
}
function mugenCategoryInfo(name,catalog){return catalog.find(item=>item.name===name)||{name,options:[],...mugenCategoryStyle(name),hidden:true}}
function mugenObservationMap(entry){
 const selected=new Map();
 for(const item of Array.isArray(entry?.observations)?entry.observations:[]){
  if(item&&typeof item.category==='string'&&item.category&&typeof item.value==='string'&&item.value)selected.set(item.category,item.value);
 }
 return selected;
}
function mugenObservationStats(rows){
 const groups=new Map();
 for(const [,entry] of rows)for(const [category,value] of mugenObservationMap(entry)){
  if(!groups.has(category))groups.set(category,new Map());
  const counts=groups.get(category);counts.set(value,(counts.get(value)||0)+1);
 }
 return [...groups].map(([category,counts])=>[category,[...counts].sort((a,b)=>b[1]-a[1])]);
}
function mugenAddCategory(raw,rawOptions,icon,color){
 const name=mugenSymptomName(raw);
 if(!name||name.length>60)return {ok:false,message:'Введи название от 1 до 60 символов.'};
 const fresh=storage.read()||{},catalog=mugenCategoryCatalog(fresh);
 if(catalog.some(item=>mugenSymptomKey(item.name)===mugenSymptomKey(name)))return {ok:false,message:'Такая категория уже есть. Найди её в списке.'};
 const options=mugenCategoryOptions(rawOptions);
 if(!options)return {ok:false,message:'Нужно 2–12 разных ответов, каждый до 60 символов.'};
 if(catalog.length>=20)return {ok:false,message:'Достигнут лимит: 20 категорий.'};
 catalog.push({name,options,...mugenCategoryStyle(name,icon,color),hidden:false});
 if(!storage.write({...fresh,categoryCatalog:catalog}))return {ok:false,message:'Не удалось сохранить категорию.'};
 return {ok:true,message:'Категория добавлена.'};
}
function mugenCategoryOptionField(options){
 const label=mugenNode('label','home-field','Варианты ответа (каждый с новой строки)'),input=mugenNode('textarea');
 input.rows=3;input.maxLength=750;input.placeholder='Первый вариант\nВторой вариант';input.value=options.join('\n');input.setAttribute('aria-label','Варианты ответа');label.append(input);return {label,input};
}
function mugenCategorySettings(root){
 const panel=mugenNode('section','category-settings'),list=mugenNode('div','category-list'),status=mugenNode('p','home-muted category-status');
 status.setAttribute('role','status');
 const create=mugenNode('details','category-edit'),nameInput=mugenNode('input'),nameLabel=mugenNode('label','home-field','Название категории'),addStatus=mugenNode('p','home-muted category-status');
 nameInput.type='text';nameInput.maxLength=60;nameInput.placeholder='Название';nameInput.setAttribute('aria-label','Название новой категории');nameLabel.append(nameInput);addStatus.setAttribute('role','status');
 const initial=mugenCategoryOptionField([]),style=mugenMoodStyleFields({name:'Категория',icon:'✦',color:'#bba0ff'});
 create.append(mugenNode('summary','','+ Своя категория'),nameLabel,initial.label,style.fields,mugenButton('Добавить категорию',()=>{
  const result=mugenAddCategory(nameInput.value,initial.input.value,style.icon.value,style.color.value);
  addStatus.textContent=result.message;
  if(result.ok){nameInput.value='';initial.input.value='';status.textContent=result.message;create.open=false;draw()}
 },'day-chip'),addStatus);
 panel.append(mugenNode('h2','','Категории дневника'),mugenNode('p','home-muted','Включи только нужные наблюдения. Скрытие и изменение ответов не удаляют прошлые отметки.'),create,list,status);
 function change(name,action,value){
  const fresh=storage.read()||{},catalog=mugenCategoryCatalog(fresh),i=catalog.findIndex(item=>item.name===name);
  if(i<0){draw();return false}
  if(action==='toggle')catalog[i].hidden=!catalog[i].hidden;
  else if(action==='edit'){
   const options=mugenCategoryOptions(value.options);
   if(!options){value.status.textContent='Нужно 2–12 разных ответов, каждый до 60 символов.';return false}
   Object.assign(catalog[i],{options,...mugenCategoryStyle(name,value.icon,value.color)});
  }else{const j=i+action;if(j<0||j>=catalog.length)return false;[catalog[i],catalog[j]]=[catalog[j],catalog[i]]}
  if(!storage.write({...fresh,categoryCatalog:catalog})){
   const target=action==='edit'?value.status:status;target.textContent='Не удалось сохранить настройки категории.';return false
  }
  status.textContent='Настройки категорий сохранены.';draw();return true;
 }
 function draw(){
  list.replaceChildren();const catalog=mugenCategoryCatalog(storage.read());
  for(const [i,item] of catalog.entries()){
   const row=mugenNode('div','category-setting-row'),head=mugenNode('div','symptom-setting-row'),label=mugenNode('div','symptom-name'),actions=mugenNode('div','symptom-actions');
   label.append(mugenMoodLabel(item),mugenNode('span','home-muted symptom-hidden-label',item.hidden?'Скрыта':'Ответов: '+item.options.length));
   const up=mugenButton('↑',()=>change(item.name,-1),'day-chip'),down=mugenButton('↓',()=>change(item.name,1),'day-chip'),toggle=mugenButton(item.hidden?'Включить':'Скрыть',()=>change(item.name,'toggle'),'day-chip');
   up.setAttribute('aria-label','Поднять категорию: '+item.name);down.setAttribute('aria-label','Опустить категорию: '+item.name);toggle.setAttribute('aria-label',(item.hidden?'Включить категорию: ':'Скрыть категорию: ')+item.name);
   up.disabled=i===0;down.disabled=i===catalog.length-1;actions.append(up,down,toggle);head.append(label,actions);
   const detail=mugenNode('details','category-edit'),option=mugenCategoryOptionField(item.options),style=mugenMoodStyleFields(item),editStatus=mugenNode('p','home-muted category-status');
   editStatus.setAttribute('role','status');
   detail.append(mugenNode('summary','','Ответы, цвет и символ'),option.label,style.fields,mugenButton('Сохранить категорию',()=>change(item.name,'edit',{options:option.input.value,icon:style.icon.value,color:style.color.value,status:editStatus}),'day-chip'),editStatus);
   row.append(head,detail);list.append(row);
  }
 }
 draw();root.append(panel);
}
function mugenCategoryPicker(entry,data){
 const group=mugenNode('section','category-picker'),selected=mugenObservationMap(entry),catalog=mugenCategoryCatalog(data);
 function draw(){
  group.replaceChildren();
  const visible=catalog.filter(item=>!item.hidden);
  for(const name of selected.keys())if(!visible.some(item=>item.name===name))visible.push(mugenCategoryInfo(name,catalog));
  group.hidden=visible.length===0;
  if(group.hidden)return;
  group.append(mugenNode('h3','','Наблюдения'));
  for(const item of visible){
   const field=mugenNode('fieldset','category-observation'),legend=mugenNode('legend',''),choices=mugenNode('div','category-choices');
   legend.append(mugenMoodLabel(item));field.append(legend,choices);
   const current=selected.get(item.name),options=item.hidden?[]:item.options.slice();
   if(current&&!options.includes(current))options.push(current);
   if(item.hidden)field.append(mugenNode('p','home-muted category-previous-note','Из сохранённой записи'));
   for(const value of options){
    const previous=item.hidden||!item.options.includes(value),b=mugenButton(value,()=>{mugenDiaryChanged();if(selected.get(item.name)===value)selected.delete(item.name);else selected.set(item.name,value);draw()},'day-chip category-choice'+(previous?' category-previous':''));
    b.style.setProperty('--mood-color',item.color);b.setAttribute('aria-label',item.name+': '+value);b.setAttribute('aria-pressed',String(current===value));choices.append(b);
   }
   const clear=mugenButton('Не отмечено',()=>{selected.delete(item.name);draw()},'day-chip mood-clear');clear.setAttribute('aria-label','Не отмечено: '+item.name);clear.setAttribute('aria-pressed',String(!current));choices.append(clear);group.append(field);
  }
 }
 draw();return {group,value:()=>[...selected].map(([category,value])=>({category,value}))};
}
function mugenObservationLabels(entry,catalog){
 const group=mugenNode('div','observation-labels');
 for(const [category,value] of mugenObservationMap(entry)){
  const item=mugenCategoryInfo(category,catalog),row=mugenNode('div','observation-label');
  row.append(mugenMoodIcon(item),mugenNode('span','',category+': '),mugenNode('strong','observation-value',value));group.append(row);
 }
 return group;
}
// Discovery is device-local. Only explicit gestures count, never diary events.
const mugenTechniques=[
 {id:'infinity',name:'Пурпурный',who:'Годзё',description:'Синий и красный сходятся в одну точку, и по кольцу расходится фиолетовая волна.'},
 {id:'barrier',name:'Бесконечность',who:'Годзё',description:'Проведи пальцем вбок по иллюстрации на главной. Потоки света замедлятся у границы барьера и обогнут палец.'},
 {id:'six-eyes',name:'Шесть глаз',who:'Годзё',description:'Дважды коснись стандартного портрета Годзё на главной или в календаре. В глазах вспыхивает голубой свет.'},
 {id:'void',name:'Необъятная пустота',who:'Годзё',description:'Удерживай логотип MUGEN две секунды. Коснись экрана, чтобы вернуться раньше.'},
 {id:'awakening',name:'Пробуждение Сукуны',who:'Сукуна',description:'Удерживай портрет Сукуны на главной две секунды. По очереди вспыхивают четыре глаза и проклятые метки.'},
 {id:'dismantle',name:'Рассечение',who:'Сукуна',description:'Проведи по диагонали по портрету Сукуны на главной. Три алых разреза на мгновение рассекают пространство.'},
 {id:'domain',name:'Расширение территории · Зловещее святилище',who:'Сукуна',description:'Дважды коснись портрета Сукуны на главной. Одно касание закроет святилище.'},
 {id:'shrine',name:'Зловещее святилище',who:'Сукуна',description:'Внутри кольца раскрывается территория Сукуны.'},
 {id:'chimera',name:'Расширение территории · Сад химерных теней',who:'Мэгуми',description:'Дважды коснись стандартного портрета Мэгуми на главной или в календаре. Коснись экрана, чтобы закрыть ролик.'},
 {id:'shadows',name:'Сад химерных теней',who:'Мэгуми',description:'Из тёмной глади поднимаются тени сикигами.'},
 {id:'rika',name:'Призыв Рики',who:'Юта',description:'Дважды коснись стандартного портрета Юты на главной или в календаре. Коснись экрана, чтобы закрыть ролик.'},
 {id:'copy',name:'Копирование',who:'Юта',description:'Коснись иллюстрации Юты в карточке дня. По обе стороны от портрета появятся две катаны.'},
 {id:'impact',name:'Чёрная вспышка · Удар Итадори',who:'Итадори',description:'В теме «Чёрная вспышка» дважды коснись глаз Итадори вверху главной. Одно касание закроет ролик.'},
 {id:'flash',name:'Чёрная вспышка',who:'Итадори',description:'От точки удара расходятся чёрные молнии.'},
 {id:'love',name:'Истинная взаимная любовь',who:'Юта',description:'На мгновение открывается территория Юты.'}
];
const techniquePrefix='mugen:technique:v1:';
const temporaryTechniques=new Set();
function mugenDiscovered(id){
 if(temporaryTechniques.has(id))return true;
 try{return localStorage.getItem(techniquePrefix+id)==='1'||
  (id==='copy'&&localStorage.getItem(techniquePrefix+'resonance')==='1')}catch{return false}
}
function mugenDiscover(technique,host=screen){
 if(!technique||mugenDiscovered(technique.id))return;
 try{localStorage.setItem(techniquePrefix+technique.id,'1')}
 catch{temporaryTechniques.add(technique.id)}
 const notice=mugenNode('div','technique-toast','Открыта техника «'+technique.name+'»');
 notice.setAttribute('role','status');
 host.append(notice);
 setTimeout(()=>notice.remove(),2800);
}
function mugenTechniquePanel(section){
 const found=mugenTechniques.filter(t=>mugenDiscovered(t.id));
 const count=mugenNode('strong','technique-count','Открыто '+found.length+' из '+mugenTechniques.length);
 const meter=mugenNode('progress','stats-bar');
 meter.max=mugenTechniques.length;meter.value=found.length;
 meter.setAttribute('aria-label','Открытые техники');
 section.append(count,meter);
 if(found.length<mugenTechniques.length){
  section.append(mugenNode('p','home-muted','Выбери тему персонажа и удерживай кольцо цикла на главной одну секунду. С клавиатуры нажми Shift + Enter на карточке. Тема Юты находится в разделе «Другие темы».'));
  if(!mugenDiscovered('impact'))section.append(mugenNode('p','home-muted','В теме «Чёрная вспышка» дважды коснись глаз Итадори над заголовком «Сегодня». В ролике есть яркие вспышки.'));
  if(!mugenDiscovered('rika'))section.append(mugenNode('p','home-muted','Дважды коснись стандартного портрета Юты на главной или в календаре. С клавиатуры нажми Shift + ←.'));
  if(!mugenDiscovered('copy'))section.append(mugenNode('p','home-muted','В календаре открой карточку дня возможной овуляции и коснись стандартной иллюстрации Юты.'));
  if(!mugenDiscovered('barrier'))section.append(mugenNode('p','home-muted','У Годзё есть вторая техника. В его теме проведи пальцем вбок по правой части карточки на главной или нажми Shift + →.'));
  if(!mugenDiscovered('six-eyes'))section.append(mugenNode('p','home-muted','Дважды коснись стандартного портрета Годзё на главной или в календаре. На главной также работает Shift + ↑.'));
  if(!mugenDiscovered('chimera'))section.append(mugenNode('p','home-muted','Дважды коснись стандартного портрета Мэгуми на главной или в календаре. На главной также работает Shift + ←.'));
  if(!mugenDiscovered('domain'))section.append(mugenNode('p','home-muted','Дважды коснись стандартного портрета Сукуны на главной или нажми Shift + ← на карточке.'));
  if(!mugenDiscovered('awakening'))section.append(mugenNode('p','home-muted','Удерживай стандартный портрет Сукуны на главной две секунды или нажми Shift + ↑ на карточке.'));
  if(!mugenDiscovered('dismantle'))section.append(mugenNode('p','home-muted','Проведи по диагонали по стандартному портрету Сукуны на главной или нажми Shift + ↓ на карточке.'));
  if(!mugenDiscovered('void'))section.append(mugenNode('p','home-muted','Удерживай знак бесконечности вверху экрана две секунды. Подойдёт любая тема.'));
  section.append(mugenNode('p','technique-paused','Пасхалки приостановлены. Проверь энергосбережение, свечение, анимации и переключатель «Пасхалки» в оформлении.'));
  section.append(mugenNode('p','technique-reduced','На устройстве включено уменьшение движения. Пасхалки приостановлены.'));
 }
 const list=mugenNode('div','technique-list');
 for(const item of mugenTechniques){
  const unlocked=found.includes(item);
  const card=mugenNode(unlocked?'details':'div','technique-card');
  const label=mugenNode(unlocked?'summary':'div','technique-label');
  const seal=mugenNode('span','technique-seal',unlocked?'✦':'?');
  seal.setAttribute('aria-hidden','true');
  label.append(seal,mugenNode('span','',item.who),mugenNode('strong','',unlocked?item.name:'Скрыто'));
  card.append(label);
  if(unlocked)card.append(mugenNode('p','home-muted',item.description));
  list.append(card);
 }
 section.append(list,mugenNode('p','home-muted',temporaryTechniques.size?
  'Часть открытий доступна только до перезагрузки. Браузер не смог сохранить их.':
  'Коллекция хранится только в этом браузере. Очистка данных сайта сбросит прогресс.'));
}
function mugenEffectsAllowed(a=storage.read()?.appearance||{}){
 return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&
  document.documentElement.dataset.infinityPower!=='save'&&a.easter!==false&&
  a.motion!=='off'&&a.glow!=='off'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function mugenHold(target,play,duration=1000,eligible=()=>true){
 let timer=null,origin=null,triggered=false;
 function cancel(){clearTimeout(timer);timer=null;origin=null}
 target.addEventListener('pointerdown',e=>{
  cancel();triggered=false;
  if(!e.isPrimary||e.button!==0||!mugenEffectsAllowed()||!eligible(e))return;
  origin=[e.clientX,e.clientY];
  timer=setTimeout(()=>{
   cancel();
   if(target.isConnected&&!document.hidden&&mugenEffectsAllowed()){triggered=true;play()}
  },duration);
 });
 target.addEventListener('pointermove',e=>{
  if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>12)cancel();
 });
 for(const name of ['pointerup','pointercancel','pointerleave','lostpointercapture','blur'])target.addEventListener(name,cancel);
 target.addEventListener('contextmenu',e=>{if(mugenEffectsAllowed())e.preventDefault()});
 target.addEventListener('click',e=>{if(triggered&&e.detail!==0)e.preventDefault();triggered=false});
 return cancel;
}
function mugenUnlimitedVoid(logo){
 if(!logo||logo.tagName!=='IMG')return;
 logo.draggable=false;
 logo.tabIndex=0;
 logo.setAttribute('role','button');
 logo.setAttribute('aria-label','MUGEN. Удерживай логотип две секунды для открытия техники');
 function play(){
  mugenDomainVideo(logo,'void','./assets/unlimited-void.mp4','Необъятная пустота');
 }
 const cancel=mugenHold(logo,play,2000);
 logo.addEventListener('keydown',e=>{
  if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();play()}
 });
 logo.addEventListener('click',e=>{if(e.detail===0)play()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
 window.addEventListener('pagehide',cancel);
}
function mugenCycleRing(ring){
 if(typeof window==='undefined'||typeof window.matchMedia!=='function'||typeof ring.addEventListener!=='function')return;
 const root=document.documentElement;
 // Resonance remains an effect of the theme only.
 const technique=mugenTechniques.find(item=>root.dataset[item.id]==='on');
 const id=root.dataset.resonance==='on'?'resonance':technique?.id;
 if(!id)return;
 let active=false;
 function play(){
  if(active||!ring.isConnected||!mugenEffectsAllowed())return;
  active=true;
  if(id!=='resonance')mugenDiscover(technique);
  if(id==='flash'){
   const impact=mugenFlashEffect(storage.read()?.appearance||{});
   ring.append(impact);
   setTimeout(()=>{impact.remove();active=false},750);
   return;
  }
  if(id==='resonance'){
   const hammer=mugenHammerEffect();
   ring.append(hammer);
   setTimeout(()=>{hammer.remove();active=false},1050);
   return;
  }
  const effect=mugenNode('span',id==='love'?'love-domain':id==='shadows'?'shadow-garden':id==='shrine'?'shrine-domain':'hollow-purple');
  effect.setAttribute('aria-hidden','true');
  effect.dataset.level=storage.read()?.appearance?.motion||'normal';
  if(id==='infinity'){
   for(const cls of ['purple-blue','purple-red','purple-core','purple-wave'])effect.append(mugenNode('span',cls));
  }
  ring.append(effect);
  setTimeout(()=>{effect.remove();active=false},1550);
 }
 mugenHold(ring,play);
 ring.title='Удерживай, чтобы активировать технику';
 ring.mugenEffect=e=>{if(mugenEffectsAllowed()){e.preventDefault();play()}};
}
// Streamlines bend around a clear disc. Slow the flow near its edge.
function mugenBarrierFrame(ctx,width,height,x,y,r,t,fade,low){
 ctx.clearRect(0,0,width,height);
 ctx.save();
 ctx.globalAlpha=fade;
 const glow=ctx.createRadialGradient(x,y,0,x,y,r*1.8);
 glow.addColorStop(0,'#020917f5');
 glow.addColorStop(.52,'#061531e8');
 glow.addColorStop(.56,'#bcfaff');
 glow.addColorStop(.61,'#008aff66');
 glow.addColorStop(1,'#0647fe00');
 ctx.fillStyle=glow;
 ctx.fillRect(x-2*r,y-2*r,4*r,4*r);
 ctx.globalCompositeOperation='lighter';
 const spread=1-fade;
 const path=(u,side,lane)=>{
  const d=(u-x)/r,near=Math.exp(-d*d*.32);
  const curve=near*(1.29*r+lane*2)+(1-near)*(4+lane*3+3*Math.sin(u*.035+t+lane));
  return y+side*(curve+spread*(10+lane*5));
 };
 for(const side of [-1,1]){
  for(let lane=0;lane<(low?2:5);lane++){
   ctx.beginPath();
   for(let u=0;u<=width+3;u+=3)ctx.lineTo(u,path(u,side,lane));
   ctx.lineWidth=lane===0?3:.8;
   ctx.strokeStyle=lane===0?'#007aff75':lane===1?'#73daffbc':'#598dff55';
   ctx.stroke();
  }
  const count=low?42:112;
  for(let i=0;i<count;i++){
   const seed=i*73.37+side*7;
   const lane=i%5;
   const raw=((seed+t*(34+lane*7))%(width+80)+width+80)%(width+80)-40;
   const d=(raw-x)/r;
   const u=raw-.58*r*Math.tanh(d);
   const v=path(u,side,lane)+Math.sin(seed*17+t*2)*(lane+spread*22);
   const size=(.6+.4*Math.sin(seed+t*4))*(i%9===0?1.8:1);
   ctx.fillStyle=i%13===0?'#b49aff':'#88dfff';
   ctx.beginPath();ctx.arc(u,v,size,0,Math.PI*2);ctx.fill();
   if(i%4===0){
    ctx.fillStyle='#005eff55';
    ctx.beginPath();ctx.arc(u,v,size*2.7,0,Math.PI*2);ctx.fill();
   }
  }
 }
 ctx.restore();
}
function mugenInfinityBarrier(hero,ring,next){
 if(document.documentElement.dataset.infinity!=='on'||typeof requestAnimationFrame!=='function'||
    !mugenEffectsAllowed())return;
 const technique=mugenTechniques.find(item=>item.id==='barrier');
 const low=document.documentElement.dataset.motion==='low';
 hero.dataset.barrier='ready';
 let start=null,scene=null,swiped=false;
 function stop(){
  if(!scene)return;
  cancelAnimationFrame(scene.frame);
  scene.layer.remove();
  scene=null;
 }
 function position(e){
  const {rect,r}=scene;
  scene.x=Math.max(r,Math.min(rect.width-r,e.clientX-rect.left));
  scene.y=Math.max(r,Math.min(scene.height-r-3,e.clientY-rect.top));
 }
 function paint(now){
  const s=scene;
  if(!s)return;
  if(!hero.isConnected||document.hidden||document.documentElement.dataset.infinity!=='on'||
     document.documentElement.dataset.infinityPower==='save'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   stop();return;
  }
  const fade=s.end===null?1:Math.max(0,1-(now-s.end)/420);
  if(!fade){stop();return}
  if(now-s.last>=(low?32:15)){
   mugenBarrierFrame(s.ctx,s.rect.width,s.height,s.x,s.y,s.r,(now-s.began)/1000,fade,low);
   s.last=now;
  }
  s.frame=requestAnimationFrame(paint);
 }
 function begin(e){
  stop();
  const layer=mugenNode('canvas','infinity-stream');
  layer.setAttribute('aria-hidden','true');
  const ctx=layer.getContext('2d');
  if(!ctx)return;
  const rect=hero.getBoundingClientRect();
  const height=next.getBoundingClientRect().top-rect.top;
  if(height<64||rect.width<64)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  layer.width=Math.round(rect.width*ratio);layer.height=Math.round(height*ratio);
  layer.style.height=height+'px';ctx.scale(ratio,ratio);
  hero.append(layer);
  const now=performance.now();
  scene={layer,ctx,rect,height,r:Math.min(31,rect.width*.074),began:now,end:null,last:-Infinity};
  position(e);paint(now);
  if(scene)mugenDiscover(technique);
 }
 function release(){
  start=null;
  if(scene&&scene.end===null)scene.end=performance.now();
 }
 hero.addEventListener('pointerdown',e=>{
  swiped=false;
  if(!e.isPrimary){release();return}
  start=null;
  if(e.button!==0||ring.contains(e.target)||next.contains(e.target)||!mugenEffectsAllowed())return;
  start={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 hero.addEventListener('pointermove',e=>{
  if(!start||start.id!==e.pointerId)return;
  if(!swiped){
   const dx=Math.abs(e.clientX-start.x),dy=Math.abs(e.clientY-start.y);
   if(dy>8&&dy>dx){start=null;return}
   if(hero.dataset.gaze==='active'){start=null;return}
   if(hero.dataset.dismantle&&(hero.dataset.dismantle==='active'||dx<32||dy>=dx*.32))return;
   if(dx<12||dx<dy*1.25)return;
   if(!mugenEffectsAllowed()){start=null;return}
   swiped=true;
   hero.setPointerCapture?.(e.pointerId);
   begin(e);
  }else if(scene)position(e);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  hero.addEventListener(type,e=>{if(start?.id===e.pointerId)release()});
 }
 hero.addEventListener('click',e=>{if(swiped&&e.detail!==0)e.preventDefault();swiped=false});
 hero.addEventListener('keydown',e=>{
  if(e.key!=='ArrowRight'||!e.shiftKey||e.repeat||!mugenEffectsAllowed())return;
  e.preventDefault();
  const rect=hero.getBoundingClientRect();
  begin({clientX:rect.left+rect.width*.62,clientY:next.getBoundingClientRect().top-35});
  const current=scene;
  setTimeout(()=>{if(scene===current)release()},1250);
 });
}
function mugenAlignPortrait(layer,img,width,height){
 function align(){
  const w=img.clientWidth,h=img.clientHeight;
  const scale=Math.max(w/width,h/height);
  const [px,py]=getComputedStyle(img).objectPosition.split(' ').map(v=>parseFloat(v)/100);
  layer.style.width=width*scale+'px';
  layer.style.height=height*scale+'px';
  layer.style.left=img.offsetLeft+(w-width*scale)*px+'px';
  layer.style.top=img.offsetTop+(h-height*scale)*py+'px';
 }
 align();
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(align):null;
 observer?.observe(img);
 return observer;
}
function mugenPortraitHit(img,e){
 if(e.target.closest('.home-orbit,.today-next'))return false;
 const r=img.getBoundingClientRect();
 return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
}
// Anchors in the original 736 × 736 MUGEN portrait.
function mugenSukunaGazeLayer(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 736 736');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','sukuna-gaze');
 const eye=(x,y,angle,size)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
  <ellipse rx="39" ry="15" fill="#ff0019" opacity=".8" style="filter:blur(10px)"/>
  <path d="M-19 -4 Q0 -8 19 -4 Q0 16 -19 -4" fill="#fb1324" stroke="#600007" stroke-width="2"/>
  <ellipse rx="11" ry="5" fill="#ff7951"/><ellipse rx="3" ry="5" fill="#450007"/>
  <circle cx="-5" cy="-2" r="2" fill="white"/>
 </g>`;
 svg.innerHTML=`<g class="gaze-first">${eye(322,343,17,1)}${eye(492,351,-10,1)}</g>
  <g class="gaze-second">${eye(284,359,43,.73)}${eye(532,363,-34,.73)}</g>
  <path class="gaze-marks" fill="none" stroke="#ff4734" stroke-width="3" stroke-linecap="round"
   d="M376 253 L373 288 385 298 388 313 M441 254 L439 293 423 303 420 317 M405 260 L406 284
   M356 406 Q406 430 460 409 M263 389 L276 381 293 394 M519 397 L542 382 552 389
   M353 526 L375 537 378 553 M445 528 L420 538 415 553 M387 545 L388 551 M401 545 L400 551"/>
  <g class="gaze-embers" fill="#ff754d">${[[185,393],[214,449],[164,524],[256,557],[572,496],[614,401],[656,535],[551,580],[622,279],[141,344]]
   .map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${2+i%3}"/>`).join('')}</g>`;
 return svg;
}
function mugenSukunaGaze(hero,slot,img){
 if(hero.dataset?.dismantle!=='ready')return;
 function play(){
  if(!hero.isConnected||hero.dataset.gaze==='active'||hero.dataset.dismantle==='active'||
     hero.querySelector('.infinity-stream')||!mugenEffectsAllowed())return;
  const layer=mugenSukunaGazeLayer();
  const observer=mugenAlignPortrait(layer,img,736,736);
  slot.append(layer);
  hero.dataset.gaze='active';
  mugenDiscover(mugenTechniques.find(t=>t.id==='awakening'));
  setTimeout(()=>{
   observer?.disconnect();layer.remove();delete hero.dataset.gaze;
  },3000);
 }
 mugenHold(hero,play,2000,e=>mugenPortraitHit(img,e));
 hero.addEventListener('keydown',e=>{
  if(e.shiftKey&&e.key==='ArrowUp'&&!e.repeat&&mugenEffectsAllowed()){e.preventDefault();play()}
 });
}
function mugenDismantle(hero,img){
 if(!hero.classList?.contains?.('today-hero')||!mugenEffectsAllowed())return;
 hero.dataset.dismantle='ready';
 let start=null,swiped=false;
 function play(){
  if(!hero.isConnected||hero.dataset.gaze==='active'||hero.dataset.dismantle==='active'||!mugenEffectsAllowed())return;
  const layer=mugenNode('span','dismantle-cuts');
  layer.setAttribute('aria-hidden','true');
  layer.style.height=hero.querySelector('.today-next').getBoundingClientRect().top-hero.getBoundingClientRect().top+'px';
  for(let i=0;i<3;i++)layer.append(mugenNode('span','dismantle-cut'));
  hero.dataset.dismantle='active';
  hero.append(layer);
  mugenDiscover(mugenTechniques.find(t=>t.id==='dismantle'));
  setTimeout(()=>{layer.remove();hero.dataset.dismantle='ready'},1050);
 }
 hero.addEventListener('pointerdown',e=>{
  start=null;swiped=false;
  if(!e.isPrimary||e.button!==0||!mugenPortraitHit(img,e))return;
  start={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 function track(e){
  if(!start||start.id!==e.pointerId)return;
  const dx=Math.abs(e.clientX-start.x),dy=Math.abs(e.clientY-start.y);
  if(dy>12&&dy>dx*1.25){start=null;return}
  if(dx>=32&&dy>=14&&dy>=dx*.32&&!hero.querySelector('.infinity-stream')){
   start=null;swiped=true;play();
  }
 }
 hero.addEventListener('pointermove',track);
 hero.addEventListener('pointerup',e=>{track(e);start=null});
 hero.addEventListener('pointercancel',()=>{start=null;swiped=false});
 hero.addEventListener('click',e=>{if(swiped&&e.detail)e.preventDefault();swiped=false});
 hero.addEventListener('keydown',e=>{
  if(e.shiftKey&&e.key==='ArrowDown'&&!e.repeat&&mugenEffectsAllowed()){e.preventDefault();play()}
 });
}
// Coordinates are in the bundled 729 x 1200 portrait. Local artwork has no eye anchors.
function mugenSixEyesLayer(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 729 1200');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','six-eyes-light');
 const iris=(x,y,angle,scale)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale} 1)">
  <ellipse rx="65" ry="25" fill="#009bff" opacity=".58" style="filter:blur(15px)"/>
  <ellipse rx="31" ry="10" fill="#60eeff" opacity=".9" style="filter:blur(5px)"/>
  <ellipse rx="13" ry="8" fill="#18cfff" stroke="#a8ffff" stroke-width="2"/>
  <ellipse rx="8" ry="5" fill="#ffffff"/>
  <ellipse rx="4" ry="5" fill="#033678"/><circle cx="-4" cy="-4" r="2.6" fill="white"/>
 </g>`;
 svg.innerHTML=iris(181,536,32,.69)+iris(320,544,-4,1)+
  '<g class="six-eyes-trails" fill="none" stroke-linecap="round">'+
  ['M165 529 Q121 521 98 483 T30 436','M160 525 C108 481 80 546 15 466',
   'M342 541 C419 553 432 414 580 440 S692 385 731 369','M348 538 C439 493 429 513 485 457 S580 380 639 416']
   .map(d=>'<path d="'+d+'" stroke="#009dff" stroke-width="10" opacity=".72" style="filter:blur(5px)"/><path d="'+d+'" stroke="#8ffaff" stroke-width="2"/>').join('')+
  '</g><g class="six-eyes-sparks" fill="#caffff">'+
  [[99,501],[127,523],[114,468],[375,521],[403,537],[426,476],[473,492],[501,423],[548,459],[583,406]]
   .map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i%3+1.5)+'"/>').join('')+'</g>';
 return svg;
}
// A full blob keeps Safari's media range requests local even when offline.
function mugenShrineScene(hero){
 mugenDomainVideo(hero,'domain','./assets/sukuna-sign.mp4','Зловещее святилище');
}
function mugenDomainVideo(hero,id,src,title){
 function allowed(){
  return hero.isConnected&&!document.hidden&&!document.body.dataset.curtain&&mugenEffectsAllowed();
 }
 const card=hero.closest?.('dialog.day-dialog[open]');
 const modal=document.querySelector('dialog[open]');
 if(!allowed()||(modal&&modal!==card)||(card&&document.querySelector('dialog.domain-scene[open]')))return;
 const scene=mugenNode('dialog','domain-scene');
 scene.setAttribute('aria-label',title+'. Коснись экрана, чтобы закрыть');
 const video=mugenNode('video','domain-video');
 video.muted=true;video.playsInline=true;video.disablePictureInPicture=true;
 video.setAttribute('playsinline','');
 const controller=new AbortController();
 let url=null,timer,closed=false,started=false;
 function finish(){
  if(closed)return;
  closed=true;clearTimeout(timer);
  document.removeEventListener('visibilitychange',hide);
  window.removeEventListener('pagehide',finish);
  controller.abort();
  video.onended=video.onerror=video.onplaying=null;
  video.pause();video.removeAttribute('src');video.load();
  if(url)URL.revokeObjectURL(url);
  if(scene.open)scene.close();
  scene.remove();
  // Keep the entire clip unobstructed, including the final hand sign.
  if(started)mugenDiscover(mugenTechniques.find(t=>t.id===id),card||screen);
 }
 function hide(){if(document.hidden)finish()}
 // Releasing the logo after the two-second hold must not skip the video.
 let canDismiss=id!=='void';
 scene.addEventListener('pointerdown',()=>{canDismiss=true});
 scene.addEventListener('click',e=>{if(canDismiss||e.detail===0)finish()});
 scene.addEventListener('cancel',e=>{e.preventDefault();finish()});
 scene.addEventListener('close',finish);
 scene.append(video);
 document.body.append(scene);
 scene.showModal();
 document.addEventListener('visibilitychange',hide);
 window.addEventListener('pagehide',finish);
 video.onended=video.onerror=finish;
 video.onplaying=()=>{
  if(closed||started)return;
  if(!allowed())return finish();
  started=true;clearTimeout(timer);
  timer=setTimeout(finish,8500);
 };
 timer=setTimeout(finish,5000);
 fetch(src,{signal:controller.signal})
  .then(response=>{if(!response.ok)throw Error();return response.blob()})
  .then(blob=>{
   if(closed||!allowed())return finish();
   url=URL.createObjectURL(blob);
   video.src=url;
   return video.play();
  }).catch(finish);
}
function mugenItadoriPortrait(root){
 if(document.documentElement.dataset.flash!=='on'||!mugenEffectsAllowed())return;
 // The eyes are part of the theme above the cycle card, independent of its phase.
 const eyes=mugenNode('span','itadori-portrait');
 const play=()=>{
  if(document.documentElement.dataset.flash==='on')
   mugenDomainVideo(eyes,'impact','./assets/black-flash.mp4','Чёрная вспышка · Удар Итадори');
 };
 mugenPortraitDoubleTap(eyes,eyes,eyes,false,play,null,'Глаза Итадори. Чёрная вспышка. В ролике есть яркие вспышки.');
 root.append(eyes);
}
function mugenMegumiDomain(hero,slot,img){
 const home=hero.classList?.contains?.('today-hero');
 if(!home&&!hero.classList?.contains?.('calendar-hero'))return;
 if(!mugenEffectsAllowed())return;
 hero.dataset.chimera='ready';
 const play=()=>mugenDomainVideo(hero,'chimera','./assets/chimera-garden.mp4','Сад химерных теней');
 mugenPortraitDoubleTap(hero,slot,img,home,play,'ArrowLeft','Иллюстрация Мэгуми. Активировать Сад химерных теней.');
}
function mugenSixEyes(hero,slot,img){
 const home=hero.classList?.contains?.('today-hero');
 if(!home&&!hero.classList?.contains?.('calendar-hero'))return;
 if(!mugenEffectsAllowed())return;
 let active=false;
 hero.dataset.sixEyes='ready';
 function play(){
  if(active||!hero.isConnected||!mugenEffectsAllowed())return;
  const layer=mugenSixEyesLayer();
  const observer=mugenAlignPortrait(layer,img,729,1200);
  active=true;
  slot.append(layer);
  hero.dataset.sixEyes='active';
  mugenDiscover(mugenTechniques.find(item=>item.id==='six-eyes'));
  setTimeout(()=>{
   observer?.disconnect();layer.remove();
   hero.dataset.sixEyes='ready';active=false;
  },3000);
 }
 mugenPortraitDoubleTap(hero,slot,img,home,play,'ArrowUp','Иллюстрация Годзё. Активировать Шесть глаз.');
}
function mugenPortraitDoubleTap(hero,slot,img,home,play,key,calendarLabel,onSingle){
 let pending=null;
 function cancel(){
  if(pending)clearTimeout(pending.timer);
  pending=null;
 }
 function single(){
  cancel();
  if(onSingle)return onSingle();
  if(home&&hero.isConnected)hero.parentElement.open=!hero.parentElement.open;
 }
 hero.addEventListener('pointercancel',cancel);
 hero.addEventListener('pointermove',e=>{
  if(pending&&e.buttons&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>30)cancel();
 });
 hero.addEventListener('click',e=>{
  if(!home&&!e.detail&&slot.contains(e.target)){cancel();(onSingle||play)();return}
  const bounds=img.getBoundingClientRect();
  if(e.defaultPrevented||!e.detail||e.target.closest('.home-orbit,.today-next,button')||
     e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom||
     !mugenEffectsAllowed()){cancel();return}
  if(home)e.preventDefault();
  if(pending&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<=30){
   cancel();play();return;
  }
  cancel();
  pending={x:e.clientX,y:e.clientY,timer:setTimeout(single,320)};
 });
 function keyboard(e){
  if(e.repeat||!mugenEffectsAllowed())return;
  if(!home&&onSingle&&(e.key==='Enter'||e.key===' ')){
   e.preventDefault();cancel();onSingle();return;
  }
  if((home||onSingle)?e.shiftKey&&e.key===key:e.key==='Enter'||e.key===' '){
   e.preventDefault();cancel();play();
  }
 }
 if(!home){
  slot.tabIndex=0;
  slot.setAttribute('role','button');
  slot.setAttribute('aria-label',calendarLabel);
 }
 (home?hero:slot).addEventListener('keydown',keyboard);
}
function mugenHomeFace(item){
 const base=mugenDefaultMoods.find(m=>m.name===item.name);
 if(!base||base.icon!==item.icon)return mugenMoodIcon(item);
 const faces={
  'Раздражение':'M8 13l4 2-4 2m16-4-4 2 4 2M12 23q4-6 8 0',
  'Грустное':'M7 14q3 5 6 0m6 0q3 5 6 0M13 23q3-4 6 0M24 18q-4 5 0 5t0-5',
  'Обычное':'M10 14v1m12-1v1m-8 6h4',
  'Спокойное':'M7 14q3 4 6 0m6 0q3 4 6 0M13 20q3 3 6 0',
  'Хорошее':'M7 15q3-6 6 0m6 0q3-6 6 0M11 19h10q-5 10-10 0Z'
 };
 const icon=mugenNode('span','today-face');
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="14"/><path d="'+faces[item.name]+'"/></svg>';
 return icon;
}
function mugenQuickMood(data,today){
 const panel=mugenNode('section','card today-moods');
 const title=mugenButton('Как ты себя чувствуешь?',()=>{diaryEditing=mugenDay();show(2)},'today-link');
 const choices=mugenNode('div','today-choices'),status=mugenNode('div','today-status');
 status.setAttribute('role','status');
 const selected=mugenEntries(data)[today]?.mood;
 const visible=mugenMoodCatalog(data).filter(m=>!m.hidden);
 if(!Array.isArray(data.moodCatalog))visible.reverse();
 const buttons=[];
 for(const item of visible){
  const button=mugenButton('',()=>{
   if(mugenDay()!==today){show(0);homeMessage('День сменился. Выбери настроение ещё раз.');return}
   const fresh=storage.read()||{},entries=mugenEntries(fresh),old=entries[today]||{};
   if(!fresh.onboardingComplete||!mugenMoodCatalog(fresh).some(m=>m.name===item.name&&!m.hidden)){
    status.textContent='Данные изменились. Обнови страницу.';return;
   }
   if(old.mood!==item.name){
    const updated={...old,mood:item.name,updatedAt:new Date().toISOString()};
    if(!storage.write({...fresh,entries:{...entries,[today]:updated}})){
     status.textContent='Не удалось сохранить настроение.';return;
    }
   }
   for(const other of buttons)other.setAttribute('aria-pressed',String(other===button));
   status.textContent='В дневнике · '+item.name;
  },'today-mood');
  button.setAttribute('aria-label',item.name);
  button.setAttribute('aria-pressed',String(selected===item.name));
  button.style.setProperty('--mood-color',item.color);
  button.append(mugenHomeFace(item),mugenNode('span','today-name',item.name));
  buttons.push(button);choices.append(button);
 }
 if(!visible.length)status.textContent='Открой дневник, чтобы добавить запись.';
 else if(selected&&!visible.slice(0,5).some(m=>m.name===selected))status.textContent='В дневнике · '+selected;
 panel.append(title,choices,status);
 return panel;
}
function mugenUpcoming(data,today,cycle,parameters){
 const panel=mugenNode('section','card today-forecast');
 panel.append(mugenNode('h2','','Прогноз'));
 const row=(name,text,icon)=>{
  const line=mugenNode('div','today-row');
  const mark=mugenNode('span','today-mark');mark.setAttribute('aria-hidden','true');
  const path=icon==='flower'?'M12 8C4-1 1 11 8 12C-1 18 11 24 12 16C18 25 24 13 16 12C25 6 13 0 12 8ZM10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0':'M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z';
  mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  line.append(mark,mugenNode('span','',name),mugenNode('strong','',text));panel.append(line);
 };
 // Reuse the calendar's estimated window. Never infer a precise day.
 if(['follicular','ovulation','period','start'].includes(cycle.phase)&&cycle.next){
  const end=mugenOrdinal(cycle.next)-10,first=end-6;
  if(end>=mugenOrdinal(today)&&mugenCycle(data,mugenDate(first),parameters).phase==='ovulation')
   row('Возможная овуляция',(mugenDate(first).slice(0,7)===mugenDate(end).slice(0,7)?Number(mugenDate(first).slice(-2)):mugenPretty(mugenDate(first)))+' – '+mugenPretty(mugenDate(end)),'flower');
 }
 row(cycle.remaining<0?'Прогноз был на':'Месячные',cycle.next?mugenPretty(cycle.next):'Недостаточно данных','drop');
 panel.append(mugenNode('p','home-disclaimer','Даты приблизительные. Не используй прогноз для контрацепции.'));
 return panel;
}
// The dashboard and calendar use the same recorded days and forecast window.
function mugenDayInfo(data,today){
 const entries=mugenEntries(data),starts=mugenStarts(data,today);
 const forecast=mugenForecast(data,today,starts),last=mugenOrdinal(data.lastStart);
 // Each history render owns its map. Never reuse calculations after an edit.
 const cycles=new Map();
 return function info(key){
  const e=entries[key]||{},n=mugenOrdinal(key);
  const prior=starts.filter(s=>s<=key).pop();
  const end=prior?mugenPeriodEnd(data,prior,today,starts):null;
  const actual=prior===key||e.periodStart===true||(e.flow&&e.flow!=='Нет')||(end!==null&&n<=end);
  const logged=!!e.updatedAt;
  if(actual)return {actual,logged,phase:'period'};
  if(!cycles.has(prior)){
   const cycleData=prior?{...data,lastStart:prior}:data;
   cycles.set(prior,{cycleData,parameters:mugenCycleParameters(cycleData)});
  }
  const {cycleData,parameters}=cycles.get(prior);
  let phase=mugenCycle(cycleData,key,parameters).phase;
  if(key>=today&&phase==='overdue'&&last!==null&&Number.isInteger(forecast.length)&&forecast.length>0){
   const next=last+forecast.length;
   if(n>=next&&n<next+forecast.length){
    phase=mugenCycle({...data,forecastMode:'manual',cycleLength:forecast.length,periodLength:forecast.period,lastStart:mugenDate(next)},key).phase;
   }
  }
  return {actual,logged,phase};
 };
}
function mugenHomeArt(hero,data,today){
 if(data.dayArtEnabled===false)return;
 const {phase}=mugenDayInfo(data,today)(today);
 if(mugenArtFiles[mugenArtKey(phase)]){mugenDayArtwork(hero,phase,true);return}
 const symbol=mugenNode('span','today-symbol',data.theme===6?'愛':'∞');
 symbol.setAttribute('aria-hidden','true');
 if(data.theme===6){
  const blade=mugenNode('img','today-katana');
  blade.alt='';blade.decoding='async';
  blade.onerror=()=>symbol.replaceChildren('愛');
  blade.src='./assets/love-katana.webp';
  symbol.replaceChildren(blade);
 }
 if(data.theme===4){
  const fist=mugenNode('img','today-fist');
  fist.alt='';fist.decoding='async';
  fist.onerror=()=>symbol.replaceChildren(calendarIcon('log','today-fist'));
  fist.src='./assets/fist.webp';
  symbol.replaceChildren(fist);
 }
 hero.append(symbol);
}
function renderMugenHome(root){
  const today=mugenDay(),data=storage.read()||{};
  // Reuse a single snapshot within this render only. Edits still read fresh data.
  const starts=mugenStarts(data,today),forecast=mugenForecast(data,today,starts);
  const parameters={forecast,recordedEnd:mugenPeriodEnd(data,data.lastStart,today,starts)};
  const cycle=mugenCycle(data,today,parameters),phase=mugenPhaseInfo[cycle.phase];
  if(data.themeMode==='dynamic')applyCycleAccent(data,cycle.phase);
  root.classList.add('home-dashboard','today-dashboard');
  root.style.setProperty('--phase',data.themeMode==='fixed'||data.themeMode==='dynamic'?'var(--accent)':phase[2]);
  const top=mugenNode('details','card today-cycle');
  const hero=mugenNode('summary','today-hero');
  mugenHomeArt(hero,data,today);
  const ring=mugenNode('span','home-orbit');
  ring.style.setProperty('--today-angle',cycle.progress/100+'turn');
  if(!cycle.progress)ring.classList.add('today-unknown');
  const center=mugenNode('span','home-orbit-center');
  center.append(mugenNode('strong','home-day',cycle.day===null?'—':String(cycle.day)),mugenNode('span','home-ring-label',cycle.phase==='overdue'?'Дней с начала':'День цикла'));
  ring.append(center);mugenCycleRing(ring);
  hero.addEventListener('keydown',e=>{
   if(e.shiftKey&&e.key==='Enter'&&!e.repeat)ring.mugenEffect?.(e);
  });
  const n=cycle.remaining;
  const unit=n%100>=11&&n%100<=14?'дней':n%10===1?'день':n%10>=2&&n%10<=4?'дня':'дней';
  const nextText=n===null?'Параметры цикла':n<0?'Прогноз был на '+mugenPretty(cycle.next):n===0?'Ожидаются сегодня':'До месячных ≈ '+n+' '+unit;
  const nextLabel=mugenNode('span','today-next',nextText);
  hero.append(ring,nextLabel);
  mugenInfinityBarrier(hero,ring,nextLabel);
  const info=mugenNode('div','today-info');
  info.append(mugenNode('h2','home-phase',phase[0]),mugenNode('p','home-muted',phase[1]));
  if(cycle.length)info.append(mugenNode('p','home-muted','Длительность цикла · '+cycle.length+' дн.'));
  if(forecast.range)info.append(mugenNode('p','home-muted','По истории · '+mugenPretty(forecast.range[0])+' — '+mugenPretty(forecast.range[1])));
  top.append(hero,info);
  root.append(top);
  mugenItadoriPortrait(root);
  const actionGrid=mugenNode('div','home-action-grid');
  const start=mugenButton(data.lastStart===today?'Начало отмечено':'Отметить начало месячных',()=>{
    if(mugenDay()!==today){show(0);return}
    if(!confirm('Отметить сегодняшний день как первый день менструации?'))return;
    const fresh=storage.read()||{},all=mugenEntries(fresh);
    const oldStarts=Array.isArray(fresh.periodStarts)?fresh.periodStarts.filter(x=>mugenOrdinal(x)!==null):[];
    const starts=[...new Set([...oldStarts,...(mugenOrdinal(fresh.lastStart)!==null?[fresh.lastStart]:[]),today])].sort();
    const old=all[today]||{};
    if(storage.write({...fresh,lastStart:today,periodStarts:starts,entries:{...all,[today]:{...old,periodStart:true}}})){show(0);homeMessage('Начало менструации отмечено.');mugenSukunaAwakening()}else homeMessage('Не удалось сохранить отметку.',true);
  },'home-button primary');start.disabled=data.lastStart===today;
  const setup=mugenNode('details','home-details');const summary=mugenNode('summary','home-button','Параметры цикла');setup.append(summary);
  const settings=mugenNode('form','home-form');settings.noValidate=true;
  const fields={};for(const [key,label,type,min,max] of [['lastStart','Первый день последних месячных','date',null,today],['cycleLength','Длительность цикла, дни','number',1,365],['periodLength','Длительность менструации, дни','number',1,90]]){
    const wrapper=mugenNode('label','home-field',label),input=mugenNode('input');input.type=type;if(min!==null)input.min=min;if(max!==null)input.max=max;input.value=data[key]??'';if(type==='number')input.step='1';wrapper.append(input);settings.append(wrapper);fields[key]=input;
  }
  const saveConfig=mugenNode('button','home-button primary','Сохранить параметры');saveConfig.type='submit';settings.append(saveConfig);
  const configStatus=mugenNode('p','home-status');configStatus.setAttribute('role','status');settings.append(configStatus);
  settings.onsubmit=e=>{e.preventDefault();if(!settings.reportValidity())return;const start=fields.lastStart.value,n=fields.cycleLength.value===''?null:Number(fields.cycleLength.value),p=fields.periodLength.value===''?null:Number(fields.periodLength.value);if(p!==null&&n!==null&&p>n){configStatus.textContent='Длительность менструации не должна превышать длительность цикла.';return}const fresh=storage.read()||{};if(!storage.write({...fresh,lastStart:start,cycleLength:n,periodLength:p})){configStatus.textContent='Не удалось сохранить параметры.';return}show(0);homeMessage('Параметры сохранены.')};
  if(n===null)setup.open=true;
  setup.append(settings);
  actionGrid.append(setup,mugenEndControl(data,today));
  info.append(actionGrid);
  start.classList.add('today-start');
  root.append(start,mugenQuickMood(data,today),mugenUpcoming(data,today,cycle,parameters));
  const more=mugenNode('details','today-more');
  more.append(mugenNode('summary','home-button','Расчёт и история циклов'),mugenForecastPanel(data,today,forecast),mugenCycleHistory(data,today,starts));
  root.append(more);
}
function mugenBlackFlash(data){
 const a=data?.appearance||{};
 if(!mugenEffectsAllowed(a))return;
 const target=screen.querySelector('.home-feedback')||screen.querySelector('.home-button.primary');if(!target)return;
 const effect=mugenFlashEffect(a);
 target.classList.add('black-flash-anchor');target.append(effect);setTimeout(()=>{effect.remove();if(!target.querySelector('.black-flash'))target.classList.remove('black-flash-anchor')},750);
}
function mugenFlashEffect(a){
 const effect=mugenNode('span','black-flash');effect.setAttribute('aria-hidden','true');effect.dataset.level=a.motion==='low'?'low':a.motion==='high'?'high':'normal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 300 110');svg.setAttribute('preserveAspectRatio','none');
 for(let i=0;i<8;i++){const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d','M150 55 L'+(130+i*5)+' 39 L'+(140+i*4)+' 42 L'+(110+i*10)+' 8 L'+(130+i*5)+' 31 L'+(120+i*7)+' 28 Z');p.setAttribute('transform','rotate('+(i*45)+' 150 55)');svg.append(p)}
 effect.append(svg);return effect;
}
function renderMugenDiary(root,today=mugenDay(),onSaved=null){
  const data=storage.read()||{},entry=mugenEntries(data)[today]||{};root.classList.add('home-dashboard');root.style.setProperty('--phase','#ff8c91');
  const log=mugenNode('section','card home-log');log.append(mugenNode('h2','',today===mugenDay()?'Сегодня':mugenPretty(today)));
  const form=mugenNode('form','home-form');
  const flowOptions=['Нет','Слабые','Средние','Обильные'];
  function selectField(name,options,value){const label=mugenNode('label','home-field',name),select=mugenNode('select');const empty=mugenNode('option','','Не отмечено');empty.value='';select.append(empty);options.forEach(o=>{const el=mugenNode('option','',o);el.value=o;select.append(el)});select.value=options.includes(value)?value:'';label.append(select);return [label,select]}
  const [flowLabel,flow]=selectField('Кровотечение',flowOptions,entry.flow),mood=mugenMoodPicker(entry);
  const [painLabel,pain]=selectField('Боль, 0–10',Array.from({length:11},(_,i)=>String(i)),Number.isInteger(entry.pain)?String(entry.pain):'');
  const grid=mugenNode('div','home-log-grid diary-measures');grid.append(flowLabel,painLabel);form.append(grid,mood.group);
  const selectedSymptoms=new Set(Array.isArray(entry.symptoms)?entry.symptoms.filter(x=>typeof x==='string'):[]);
  const symptomGroup=mugenNode('fieldset','day-symptoms'),chips=mugenNode('div','symptom-chips');
  symptomGroup.append(mugenNode('legend','','Симптомы'),chips);
  function drawSymptoms(){
   chips.replaceChildren();
   const visible=mugenSymptomCatalog(storage.read()).filter(item=>!item.hidden).map(item=>item.name);
   for(const name of new Set([...visible,...selectedSymptoms])){
    const hidden=!visible.includes(name),chip=mugenButton(name,()=>{
     mugenDiaryChanged();if(selectedSymptoms.has(name))selectedSymptoms.delete(name);else selectedSymptoms.add(name);
     if(hidden)drawSymptoms();else chip.setAttribute('aria-pressed',String(selectedSymptoms.has(name)));
    },'day-chip'+(hidden?' symptom-previous':''));
    chip.setAttribute('aria-pressed',String(selectedSymptoms.has(name)));
    if(hidden)chip.setAttribute('aria-label',name+' (из сохранённой записи)');
    chips.append(chip);
   }
   if(!visible.length&&!selectedSymptoms.size)chips.append(mugenNode('p','home-muted','Все симптомы скрыты. Добавь свой или верни их в настройках.'));
  }
  symptomGroup.append(mugenSymptomAddControl(name=>{mugenDiaryChanged();selectedSymptoms.add(name);drawSymptoms()}));drawSymptoms();form.append(symptomGroup);
  const observations=mugenCategoryPicker(entry,data);form.append(observations.group);
  const tagLabel=mugenNode('label','home-field','Теги через запятую'),tagInput=mugenNode('input');tagInput.type='text';tagInput.maxLength=240;tagInput.value=Array.isArray(entry.tags)?entry.tags.join(', '):'';tagLabel.append(tagInput);form.append(tagLabel);
  const noteLabel=mugenNode('label','home-field','Заметка');
  const note=mugenNode('textarea');note.rows=2;note.maxLength=4000;note.placeholder='Как ты себя сегодня чувствуешь?';note.value=typeof entry.note==='string'?entry.note:'';noteLabel.append(note);form.append(noteLabel);
  const submit=mugenNode('button','home-button primary',entry.updatedAt?'Обновить запись':'Сохранить запись');submit.type='submit';form.append(submit);
  const status=mugenNode('p','home-status',entry.updatedAt?'Запись сохранена.':'');status.setAttribute('role','status');form.append(status);
  let baseline=JSON.stringify(mugenEntries(data)[today]);
  form.onsubmit=e=>{
   e.preventDefault();
   const fresh=storage.read()||{},all=mugenEntries(fresh),old=all[today]||{};
   if(JSON.stringify(all[today])!==baseline){
    status.textContent='Запись изменилась в другой вкладке. Черновик остался в форме. Скопируй нужный текст и открой день заново.';
    return;
   }
   const update={...old,flow:flow.value||null,mood:mood.value()||null,pain:pain.value===''?null:Number(pain.value),note:note.value.trim(),symptoms:[...selectedSymptoms],observations:observations.value(),tags:[...new Set(tagInput.value.split(',').map(x=>x.trim()).filter(Boolean))].slice(0,12),updatedAt:new Date().toISOString()};if(!storage.write({...fresh,entries:{...all,[today]:update}})){status.textContent='Не удалось сохранить запись.';return}
   baseline=JSON.stringify(update);
   submit.textContent='Обновить запись';status.textContent='✓ Запись сохранена.';if(onSaved)onSaved();mugenBlackFlash(fresh)};
  log.append(form);root.append(log);
}
function homeMessage(message,error=false){const e=mugenNode('p','home-feedback'+(error?' is-error':''),message);e.setAttribute('role','status');screen.prepend(e)}

let calendarMonth=null,calendarSelected=null,calendarFocus=null;
function calendarToday(){
 calendarFocus=mugenDay();
 calendarMonth=calendarFocus.slice(0,7);
 calendarSelected=null;
 show(1);
}
function calendarSwipe(grid,move){
 let start=null;
 grid.addEventListener('touchstart',e=>{
  start=e.touches.length===1?e.touches[0]:null;
 },{passive:true});
 grid.addEventListener('touchcancel',()=>{start=null});
 grid.addEventListener('touchend',e=>{
  const from=start;
  start=null;
  if(!from||e.touches.length)return;
  const to=e.changedTouches[0],dx=to.clientX-from.clientX,dy=to.clientY-from.clientY;
  if(Math.abs(dx)<48||Math.abs(dx)<1.6*Math.abs(dy))return;
  if(e.cancelable)e.preventDefault();
  move(dx<0?1:-1);
 },{passive:false});
}
function calendarMotion(){
 const {motion,infinityPower}=document.documentElement.dataset;
 return motion!=='off'&&infinityPower!=='save'&&typeof window!=='undefined'&&
  !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
function calendarEntryPreview(entry,data){
 const preview=mugenNode('div','calendar-entry');
 preview.setAttribute('aria-live','off');
 const metrics=mugenNode('dl','calendar-metrics');
 function metric(name,value){
  const pair=mugenNode('div'),detail=mugenNode('dd');
  if(typeof value==='string')detail.textContent=value;
  else detail.append(value);
  pair.append(mugenNode('dt','',name),detail);
  metrics.append(pair);
 }
 if(entry.mood)metric('Настроение',mugenMoodLabel(mugenMoodInfo(entry.mood,mugenMoodCatalog(data))));
 if(entry.flow)metric('Выделения',entry.flow);
 if(Number.isInteger(entry.pain))metric('Боль',entry.pain+'/10');
 if(metrics.children.length)preview.append(metrics);
 if(entry.symptoms?.length){
  const symptoms=mugenNode('ul','calendar-symptoms');
  symptoms.setAttribute('aria-label','Симптомы');
  for(const name of entry.symptoms)symptoms.append(mugenNode('li','',name));
  preview.append(symptoms);
 }
 if(mugenObservationMap(entry).size)preview.append(mugenObservationLabels(entry,mugenCategoryCatalog(data)));
 if(entry.tags?.length)preview.append(mugenNode('p','calendar-tags',entry.tags.map(tag=>'#'+tag).join(' ')));
 if(entry.note){
  const note=mugenNode('p','diary-note',entry.note);
  if(entry.note.length>100||entry.note.includes('\n')){
   const fold=mugenNode('details','calendar-note');
   fold.append(mugenNode('summary','','Заметка'),note);
   preview.append(fold);
  }else preview.append(note);
 }
 if(!preview.children.length)preview.append(mugenNode('span','home-muted','Запись без подробностей'));
 return preview;
}
// Compare like-numbered days only. Never count an unanswered field as a negative.
function mugenDayPatterns(data,key,today){
 const starts=mugenStarts(data,today).filter(start=>start<=key);
 if(!starts.length)return null;
 const entries=mugenEntries(data),last=starts.at(-1);
 let offset=mugenOrdinal(key)-mugenOrdinal(last);
 if(key>today){
  const length=mugenForecast(data,today).length;
  // Match the calendar's single projected cycle. Don't invent another start if overdue.
  if(!Number.isInteger(length)||length<1||length>365||offset>=2*length||
     mugenOrdinal(today)-mugenOrdinal(last)>=length)return null;
  if(offset>=length)offset-=length;
 }
 const past=[];
 for(let i=Math.max(0,starts.length-7);i<starts.length-1;i++){
  const n=mugenOrdinal(starts[i])+offset;
  if(n>=mugenOrdinal(starts[i+1]))continue;
  const entry=entries[mugenDate(n)];
  if(entry?.updatedAt)past.push(entry);
 }
 const selected=key<=today&&entries[key]?.updatedAt?entries[key]:null;
 const symptoms=e=>Array.isArray(e?.symptoms)?e.symptoms:[];
 function recurring(values,current){
  const counts=new Map();
  let total=0;
  for(const entry of past){
   const seen=new Set();
   for(const name of values(entry)){
    const id=mugenSymptomKey(name);
    if(!id||seen.has(id))continue;
    seen.add(id);
    if(!counts.has(id))counts.set(id,{name:mugenSymptomName(name),count:0});
    counts.get(id).count++;
   }
   if(seen.size)total++;
  }
  if(total<3)return null;
  const now=new Set(values(current).map(mugenSymptomKey));
  const items=[...counts.values()].filter(item=>item.count*2>=total)
   .sort((a,b)=>b.count-a.count).slice(0,3)
   .map(item=>({...item,match:now.has(mugenSymptomKey(item.name))}));
  return {total,items};
 }
 const validPain=n=>Number.isInteger(n)&&n>=0&&n<=10;
 const pain=past.map(e=>e.pain).filter(validPain).sort((a,b)=>a-b);
 return {
  day:offset+1,
  symptoms:recurring(symptoms,selected),
  mood:recurring(e=>[e?.mood],selected),
  pain:pain.length>=3?{min:pain[0],max:pain.at(-1),total:pain.length,
   current:validPain(selected?.pain)?selected.pain:null}:null
 };
}
function calendarPatterns(patterns,future){
 const {day,symptoms,mood,pain}=patterns;
 const panel=mugenNode('details','calendar-patterns');
 panel.setAttribute('aria-live','off');
 const ready=!!(symptoms||mood||pain);
 panel.open=ready;
 const title=mugenNode('summary','',ready?'В прошлых циклах · день '+day:'Когда появятся наблюдения?');
 panel.append(title);
 if(!ready){
  panel.append(mugenNode('p','','Для сравнения нужны отметки за '+day+'-й день хотя бы в трёх из шести последних завершённых циклов. Настроение, симптомы и боль считаются отдельно.'));
  return panel;
 }
 if(future)panel.append(mugenNode('p','','День цикла рассчитан приблизительно. Самочувствие может отличаться.'));
 function group(label,values){
  if(!values)return;
  const section=mugenNode('div','pattern-group');
  section.append(mugenNode('strong','',label));
  if(!values.items.length)section.append(mugenNode('span','','В записях нет частых повторов.'));
  for(const item of values.items){
   const line=mugenNode('div','pattern-line');
   line.append(mugenNode('span','',item.name),mugenNode('b','',item.count+' из '+values.total));
   if(item.match)line.append(mugenNode('small','','Совпадает с записью'));
   section.append(line);
  }
  panel.append(section);
 }
 group('Симптомы',symptoms);
 group('Настроение',mood);
 if(pain){
  const line=mugenNode('div','pattern-line');
  const range=pain.min===pain.max?pain.min:pain.min+'–'+pain.max;
  line.append(mugenNode('strong','','Боль · всего отметок '+pain.total),mugenNode('b','',range+'/10'));
  if(pain.current!==null)line.append(mugenNode('small','','В выбранный день · '+pain.current+'/10'));
  panel.append(line);
 }
 panel.append(mugenNode('p','','За последние 6 завершённых циклов. Показаны частые отметки (от половины ответов) и диапазон боли. Пропуски не учитываются.'));
 return panel;
}
function renderMugenCalendar(root){
 const today=mugenDay(),data=storage.read()||{},info=mugenDayInfo(data,today);
 root.className='home-dashboard today-dashboard calendar-dashboard';
 root.style.setProperty('--phase','var(--accent)');
 if(!calendarMonth)calendarMonth=today.slice(0,7);
 if(!calendarFocus||!calendarFocus.startsWith(calendarMonth))
  calendarFocus=today.startsWith(calendarMonth)?today:calendarMonth+'-01';
 const first=mugenOrdinal(calendarMonth+'-01'),date=new Date(first*86400000),year=date.getUTCFullYear(),month=date.getUTCMonth();
 const panel=mugenNode('section','card calendar-panel'),head=mugenNode('div','calendar-head');
 function move(n){
  const d=new Date(Date.UTC(year,month+n,1));
  calendarMonth=d.toISOString().slice(0,7);
  calendarSelected=null;
  show(1);
  const next=screen.querySelector?.('.calendar-grid');
  if(next?.animate&&calendarMotion()){
   const low=data.appearance?.motion==='low';
   next.animate([{opacity:.48,transform:'translateX('+n*(low?8:32)+'px)'},{opacity:1,transform:'none'}],
    {duration:low?155:245,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
 }
 const prev=mugenButton('‹',()=>move(-1),'month-arrow'),next=mugenButton('›',()=>move(1),'month-arrow');
 prev.setAttribute('aria-label','Предыдущий месяц');
 next.setAttribute('aria-label','Следующий месяц');
 const monthName=date.toLocaleDateString('ru-RU',{month:'long',timeZone:'UTC'});
 const heading=mugenNode('h2','',monthName[0].toUpperCase()+monthName.slice(1)+' '+year);
 heading.setAttribute('aria-live','polite');
 head.append(prev,heading,next);
 panel.append(head);
 const grid=mugenNode('div','calendar-grid');
 calendarSwipe(grid,move);
 for(const day of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(mugenNode('span','calendar-weekday',day));
 const offset=(date.getUTCDay()+6)%7,days=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 for(let i=0;i<offset;i++)grid.append(mugenNode('span'));
 const legend=mugenNode('div','calendar-legend');
 for(const [kind,label] of [['actual','Отметка'],['forecast','Прогноз'],['log','Запись']]){
  const item=mugenNode('span','',label);
  item.prepend(kind==='log'?calendarIcon('log','calendar-log'):mugenNode('i',kind));
  legend.append(item);
 }
 panel.append(grid,legend);
 const summary=mugenNode('section','card calendar-summary');
 summary.setAttribute('aria-live','polite');
 root.append(panel,summary);
 let active;
 function select(key,btn){
  const changed=active&&active!==btn;
  active?.setAttribute('aria-pressed','false');
  active=btn;
  active.setAttribute('aria-pressed','true');
  calendarFocus=key;
  const v=info(key),prior=mugenStarts(data,today).filter(s=>s<=key).pop();
  const [title,,color]=mugenPhaseInfo[v.phase];
  const label=v.actual?(prior===key?mugenPhaseInfo.start[0]:'Отмечена менструация'):
   v.phase==='start'?'Прогноз начала менструации':title;
  const hero=mugenNode('div','calendar-hero');
  hero.style.setProperty('--day-color',color);
  const shortPhase={follicular:'Фолликулярная фаза',ovulation:'Возможная овуляция',luteal:'Лютеиновая фаза'};
  hero.append(mugenNode('h2','',mugenPretty(key)));
  if(key<=today&&prior)hero.append(mugenNode('span','calendar-count',(mugenOrdinal(key)-mugenOrdinal(prior)+1)+'-й день цикла'));
  const phase=mugenNode('strong','calendar-phase',shortPhase[v.phase]||label);
  phase.setAttribute('aria-label',label);
  hero.append(phase);
  if(key>today)hero.append(mugenNode('span','','Будущая дата · только прогноз'));
  else hero.append(mugenButton(v.logged?'Изменить запись':'Добавить запись',()=>{
   calendarSelected=key;
   show(1);
  },'calendar-open'));
  summary.replaceChildren(hero);
  if(key<=today&&v.logged)summary.append(calendarEntryPreview(mugenEntries(data)[key],data));
  const patterns=mugenDayPatterns(data,key,today);
  if(patterns)summary.append(calendarPatterns(patterns,key>today));
  if(changed&&summary.animate&&calendarMotion()){
   summary.animate([{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
  }
  mugenDayArtwork(hero,v.phase,true);
 }
 for(let i=1;i<=days;i++){
  const key=mugenDate(first+i-1),v=info(key);
  const forecast=!v.actual&&['start','period','follicular','ovulation','luteal'].includes(v.phase);
  const btn=mugenButton(String(i),()=>select(key,btn),'calendar-day'+(v.actual?' actual':forecast?' forecast':'')+(key===today?' today':''));
  btn.style.setProperty('--day-color',mugenPhaseInfo[v.phase][2]);
  btn.dataset.phase=v.phase;
  if(v.logged)btn.dataset.logged='true';
  btn.setAttribute('aria-pressed','false');
  if(key===today)btn.setAttribute('aria-current','date');
  btn.setAttribute('aria-label',mugenPretty(key)+(v.actual?', отметка менструации':forecast?', прогноз: '+(v.phase==='start'?'начало менструации':mugenPhaseInfo[v.phase][0]):'')+(v.logged?', есть запись':''));
  if(v.actual||forecast)btn.append(calendarIcon(v.phase,'calendar-mark'));
  if(v.logged)btn.append(calendarIcon('log','calendar-log'));
  grid.append(btn);
  if(key===calendarFocus)select(key,btn);
 }
 root.append(mugenNode('p','home-disclaimer','Фазы цикла и даты прогноза приблизительны.'));
 if(calendarSelected){const key=calendarSelected,v=info(key),dialog=mugenNode('dialog','day-dialog'),detail=mugenNode('section','day-sheet'),head=mugenNode('div','day-sheet-head');dialog.setAttribute('aria-label','Карточка дня '+mugenPretty(key));const close=()=>{calendarSelected=null;dialog.close();show(1)};head.append(mugenNode('h2','',mugenPretty(key)),mugenButton('×',close,'day-close'));detail.append(head);const banner=mugenNode('div','day-banner');banner.style.setProperty('--day-color',mugenPhaseInfo[v.phase][2]);banner.append(calendarIcon(v.phase,'calendar-mark'),mugenNode('p','',v.actual?'Отмечена менструация':mugenPhaseInfo[v.phase][0]));detail.append(banner);mugenDayArtwork(banner,v.phase);if(key<=today){renderMugenDiary(detail,key,()=>{calendarSelected=null;dialog.close();show(1);homeMessage('Запись сохранена.')});}else detail.append(mugenNode('p','','Будущая дата — только прогноз.'));detail.append(mugenButton('Закрыть карточку',close));dialog.append(detail);root.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('click',e=>{if(e.target===dialog)close()});root.mugenOpenDialog=()=>{if(dialog.isConnected&&!dialog.open)dialog.showModal()};}
}

const calendarArt={"period":"<g fill=\"#e84b67\" stroke=\"#ffb0a5\" stroke-width=\".65\"><path d=\"M1 4Q6 -1 11 4Q6 8 1 4ZM13 4Q18 -1 23 4Q18 8 13 4ZM3 10Q7 6 11 10Q7 14 3 10ZM13 10Q17 6 21 10Q17 14 13 10Z\"/></g><g stroke=\"#280b19\" stroke-width=\"1.5\"><path d=\"M6 2v4M18 2v4M7 8v4M17 8v4\"/></g>","follicular":"<g fill=\"#eaf4ff\" stroke=\"#819ed8\" stroke-width=\".7\"><path d=\"M1 7Q6 1 11 7Q6 12 1 7ZM13 7Q18 1 23 7Q18 12 13 7Z\"/></g><g fill=\"#4aafff\" stroke=\"#c7f5ff\" stroke-width=\".7\"><circle cx=\"6\" cy=\"7\" r=\"3\"/><circle cx=\"18\" cy=\"7\" r=\"3\"/></g><g fill=\"#17386e\"><circle cx=\"6\" cy=\"7\" r=\"1.2\"/><circle cx=\"18\" cy=\"7\" r=\"1.2\"/></g>","ovulation":"<path d=\"M2 14Q8 8 16 4L17 6Q10 11 2 14Z\" fill=\"#fff1ff\" stroke=\"#cf89ff\"/><path d=\"M14 2L19 9M17 5L22 1\" stroke=\"#ffc3f4\" stroke-width=\"2\" stroke-linecap=\"round\"/>","luteal":"<g fill=\"#d9c4df\" stroke=\"#765b9d\" stroke-width=\".8\" stroke-linejoin=\"round\"><path d=\"M3 14L2 9 4 5 6 5 6 1Q8 0 9 2L10 6 12 4 14 6 15 2Q17 0 18 2L18 5 21 5 22 9 20 14 15 14 12 10 9 14Z\"/><path d=\"M4 8L10 10 15 6M20 8L14 10 9 6\" fill=\"none\"/></g>","log":"<path d=\"M2 9L5 2 9 4 12 1 14 4 20 2 17 7 22 9 16 11 18 14 10 12 5 14Z\" fill=\"#b51d42\" stroke=\"#ff7891\" stroke-width=\".8\"/><path d=\"M7 10V5Q8 3 10 5Q12 2 13 5Q15 3 16 6L17 9 14 12 9 12Z\" fill=\"#eac4ae\" stroke=\"#4e2531\" stroke-width=\".9\"/><path d=\"M10 5v3m3-3v3\" stroke=\"#75434a\" stroke-width=\".7\"/>"};
const calendarImages={period:'sukuna',follicular:'gojo',ovulation:'yuta',log:'itadori'};
function calendarIcon(phase,cls){
 const node=mugenNode('span',cls),key=phase==='start'?'period':phase;
 node.setAttribute('aria-hidden','true');
 const fallback=()=>{node.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 15">'+(calendarArt[key]||'')+'</svg>'};
 if(!calendarImages[key]){fallback();return node;}
 const img=mugenNode('img');
 img.alt='';img.decoding='async';img.draggable=false;
 img.onerror=fallback;
 img.src=key==='ovulation'?'./assets/love-katana.webp':'./assets/calendar/'+calendarImages[key]+'.webp';
 node.append(img);
 return node;
}

let diaryFrom='',diaryTo='',diarySymptom='';
let diaryTab='records',diaryQuery='',diaryFavorite=false,diaryTag='',diaryMood='',diaryEditing=null;
function mugenDiaryRecords(data,today){
 return Object.entries(mugenEntries(data)).filter(([date,e])=>mugenOrdinal(date)!==null&&date<=today&&e&&typeof e==='object'&&!Array.isArray(e)&&e.updatedAt);
}
function renderMugenDiaryHistory(root,heading){
 root.className='home-dashboard today-dashboard diary-dashboard';root.style.setProperty('--phase','#ff8c91');
 const today=mugenDay(),data=storage.read()||{},entries=mugenEntries(data);
 const records=mugenDiaryRecords(data,today).sort((a,b)=>b[0].localeCompare(a[0]));
 const tags=[...new Set(records.flatMap(([,e])=>Array.isArray(e.tags)?e.tags:[]))].sort();
 const line=mugenNode('div','today-title diary-title');
 line.append(heading);
 if(!diaryEditing)line.append(mugenButton(entries[today]?.updatedAt?'Запись за сегодня':'Новая запись',()=>{diaryEditing=today;show(2)},entries[today]?.updatedAt?'diary-new':'diary-new add'));
 root.append(line);
 if(diaryEditing){const editor=mugenNode('section','card');editor.append(mugenButton('Назад к записям',()=>{diaryEditing=null;show(2)}));renderMugenDiary(editor,diaryEditing,()=>{diaryEditing=null;show(2);homeMessage('Запись сохранена.')});root.append(editor);return}
 const tabs=mugenNode('div','diary-tabs');for(const [id,label] of [['records','Записи'],['analytics','Аналитика'],['tags','Теги']]){const btn=mugenButton(label,()=>{diaryTab=id;show(2)},'day-chip');btn.setAttribute('aria-pressed',String(diaryTab===id));tabs.append(btn)}root.append(tabs);
 if(diaryTab==='analytics'){const panel=mugenNode('section','card');const recent=records.filter(([d])=>mugenOrdinal(today)-mugenOrdinal(d)<30),pain=recent.map(([,e])=>e.pain).filter(Number.isInteger);panel.append(mugenNode('h2','','Последние 30 дней'),mugenNode('p','','Записей: '+recent.length),mugenNode('p','','Средняя отмеченная боль: '+(pain.length?(pain.reduce((a,b)=>a+b,0)/pain.length).toFixed(1)+'/10':'—')));const counts=Object.create(null);for(const [,e] of recent)for(const symptom of Array.isArray(e.symptoms)?e.symptoms:[])counts[symptom]=(counts[symptom]||0)+1;for(const [name,count] of Object.entries(counts).sort((a,b)=>b[1]-a[1]))panel.append(mugenNode('p','',name+' · '+count+' дн.'));panel.append(mugenNode('p','home-disclaimer','Это сводка записей, а не медицинская оценка.'));root.append(panel);return}
 if(diaryTab==='tags'){const panel=mugenNode('section','card');panel.append(mugenNode('h2','','Мои теги'));if(!tags.length)panel.append(mugenNode('p','home-muted','Добавь теги при создании или редактировании записи.'));for(const tag of tags)panel.append(mugenButton(tag+' · '+records.filter(([,e])=>Array.isArray(e.tags)&&e.tags.includes(tag)).length,()=>{diaryTag=tag;diaryTab='records';show(2)},'day-chip'));root.append(panel);return}
 const controls=mugenNode('section','diary-controls'),search=mugenNode('input');search.type='search';search.placeholder='Поиск по записям';search.setAttribute('aria-label','Поиск по записям');search.value=diaryQuery;
 const favorite=mugenButton('Избранное',()=>{diaryFavorite=!diaryFavorite;favorite.setAttribute('aria-pressed',String(diaryFavorite));draw()},'day-chip');favorite.setAttribute('aria-pressed',String(diaryFavorite));
 function filter(label,values,current,change){const select=mugenNode('select');select.setAttribute('aria-label',label);for(const value of ['',...values]){const option=mugenNode('option','',value||label);option.value=value;select.append(option)}select.value=values.includes(current)?current:'';select.onchange=()=>{change(select.value);draw()};return select}
 const categoryCatalog=mugenCategoryCatalog(data),moodCatalog=mugenMoodCatalog(data),moodNames=[...new Set([...moodCatalog.filter(item=>!item.hidden).map(item=>item.name),...records.map(([,e])=>e.mood).filter(v=>typeof v==='string'&&v)])];
 if(!moodNames.includes(diaryMood))diaryMood='';
 const symptoms=[...new Set(records.flatMap(([,e])=>Array.isArray(e.symptoms)?e.symptoms:[]))].sort();
 if(!symptoms.includes(diarySymptom))diarySymptom='';
 if(!tags.includes(diaryTag))diaryTag='';
 const filters=mugenNode('div','diary-filters');
 filters.id='diary-filters';
 const toggle=mugenButton('',()=>{
  filters.hidden=!filters.hidden;
  toggle.setAttribute('aria-expanded',String(!filters.hidden));
 },'diary-toggle');
 toggle.setAttribute('aria-controls',filters.id);
 toggle.setAttribute('aria-label','Фильтры');
 toggle.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/></svg>';
 function field(label,control){
  const wrapper=mugenNode('label','home-field',label);
  wrapper.append(control);
  filters.append(wrapper);
 }
 function range(label,current,change){
  const input=mugenNode('input');
  input.type='date';input.value=current;input.max=today;
  input.setAttribute('aria-label',label);
  input.onchange=()=>{change(input.value);draw()};
  field(label,input);
 }
 range('С даты',diaryFrom,v=>diaryFrom=v);
 range('По дату',diaryTo,v=>diaryTo=v);
 field('Симптом',filter('Все симптомы',symptoms,diarySymptom,v=>diarySymptom=v));
 field('Настроение',filter('Любое настроение',moodNames,diaryMood,v=>diaryMood=v));
 field('Тег',filter('Все теги',tags,diaryTag,v=>diaryTag=v));
 filters.append(favorite);
 const reset=mugenButton('Сбросить фильтры',()=>{
  diaryQuery=diaryTag=diaryMood=diarySymptom=diaryFrom=diaryTo='';
  diaryFavorite=false;show(2);
 },'diary-reset');
 filters.hidden=!(diaryFavorite||diaryTag||diaryMood||diarySymptom||diaryFrom||diaryTo);
 toggle.setAttribute('aria-expanded',String(!filters.hidden));
 controls.append(search,toggle,filters,reset);
 const list=mugenNode('div','diary-list');
 root.append(controls,list);
 const info=mugenDayInfo(data,today),starts=new Set(mugenStarts(data,today));
 const artCache=new Map();
 function artwork(hero,phase){
  if(data.dayArtEnabled===false||!mugenArtFiles[mugenArtKey(phase)])return;
  mugenDayArtwork(hero,phase,true,artCache);
 }
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(items=>{
  for(const item of items)if(item.isIntersecting&&item.target.isConnected){
   observer.unobserve(item.target);
   artwork(item.target,item.target.dataset.phase);
  }
 },{rootMargin:'200px'});
 function entry(date,e){
  const card=mugenNode('details','diary-entry');
  const head=mugenNode('summary','diary-cover');
  const phase=info(date).phase;
  head.dataset.phase=phase;
  head.append(mugenNode('strong','diary-date',mugenPretty(date)+(e.favorite?' ★':'')));
  if(starts.has(date))head.append(mugenNode('span','diary-start','Начало менструации'));
  if(e.mood)head.append(mugenMoodLabel(mugenMoodInfo(e.mood,moodCatalog)));
  const symptom=e.symptoms?.[0];
  if(Number.isInteger(e.pain)||symptom){
   const pain=Number.isInteger(e.pain);
   const detail=pain?(e.pain?'Боль '+e.pain+'/10':'Без боли'):symptom;
   const line=mugenNode('span','diary-highlight',detail);
   const icon=mugenNode('span','',pain?(e.pain?'ϟ':'♡'):symptom==='Усталость'?'◫':'✦');
   icon.setAttribute('aria-hidden','true');
   line.prepend(icon);
   head.append(line);
  }
  if(!e.mood&&!symptom&&!Number.isInteger(e.pain))head.append(mugenNode('span','home-muted',e.flow?'Кровотечение · '+e.flow:'Запись'));
  card.append(head);
  if(observer)observer.observe(head);else artwork(head,phase);
  card.ontoggle=()=>{
   if(!card.open)return;
   card.ontoggle=null;
   expand(card,date,e);
  };
  return card;
 }
 function expand(card,date,e){
  const body=mugenNode('div','diary-body');
  if(e.flow)body.append(mugenNode('p','','Кровотечение · '+e.flow));
  if(e.symptoms?.length)body.append(mugenNode('p','home-muted',e.symptoms.join(' · ')));
  if(mugenObservationMap(e).size)body.append(mugenObservationLabels(e,categoryCatalog));
  if(e.note)body.append(mugenNode('p','diary-note',e.note));
  if(e.tags?.length)body.append(mugenNode('p','home-muted',e.tags.map(t=>'#'+t).join(' ')));
  const actions=mugenNode('div','diary-actions');
  const star=mugenButton(e.favorite?'★':'☆',()=>{
   const fresh=storage.read()||{},all=mugenEntries(fresh);
   if(!all[date]?.updatedAt)return show(2);
   if(storage.write({...fresh,entries:{...all,[date]:{...all[date],favorite:!all[date].favorite}}}))show(2);
   else homeMessage('Не удалось сохранить.',true);
  },'day-chip');
  star.setAttribute('aria-label',e.favorite?'Убрать из избранного':'В избранное');
  actions.append(mugenButton('Изменить',()=>{diaryEditing=date;show(2)},'day-chip'),star,
   mugenButton('Удалить',()=>{
    if(!confirm('Удалить запись за '+mugenPretty(date)+'? Отметка начала менструации сохранится.'))return;
    const fresh=storage.read()||{},all={...mugenEntries(fresh)},old=all[date];
    if(JSON.stringify(old)!==JSON.stringify(e)){
     show(2);homeMessage('Запись изменилась. Проверь обновлённую версию перед удалением.',true);return;
    }
    if(old?.periodStart)all[date]={periodStart:true};else delete all[date];
    if(storage.write({...fresh,entries:all}))show(2);else homeMessage('Не удалось удалить запись.',true);
   },'day-chip'));
  body.append(actions);
  card.append(body);
 }
 function draw(){
  observer?.disconnect();
  list.replaceChildren();
  const q=diaryQuery.trim().toLocaleLowerCase('ru');
  reset.hidden=!(q||diaryFavorite||diaryTag||diaryMood||diarySymptom||diaryFrom||diaryTo);
  if(diaryFrom&&diaryTo&&diaryFrom>diaryTo){
   list.append(mugenNode('p','home-muted','Начальная дата позже конечной. Проверь диапазон.'));
   return;
  }
  let month='',group;
  for(const [date,e] of records){
   if((diaryFrom&&date<diaryFrom)||(diaryTo&&date>diaryTo)||(diaryFavorite&&!e.favorite)||
      (diaryTag&&!e.tags?.includes(diaryTag))||(diaryMood&&e.mood!==diaryMood)||
      (diarySymptom&&!e.symptoms?.includes(diarySymptom)))continue;
   if(q&&![date,mugenPretty(date),e.note,e.mood,e.flow,...[...mugenObservationMap(e)].flat(),
     ...(e.symptoms||[]),...(e.tags||[])].join(' ').toLocaleLowerCase('ru').includes(q))continue;
   if(month!==date.slice(0,7)){
    month=date.slice(0,7);
    group=mugenNode('details','diary-month');
    group.open=true;
    const name=new Date(date+'T00:00:00Z').toLocaleDateString('ru-RU',{month:'long',timeZone:'UTC'});
    group.append(mugenNode('summary','diary-month-title',name[0].toUpperCase()+name.slice(1)+' '+month.slice(0,4)));
    list.append(group);
   }
   group.append(entry(date,e));
  }
  if(!group)list.append(mugenNode('p','home-muted',records.length?'Записей не найдено.':'Здесь появятся твои записи. Нажми «Новая запись», чтобы начать.'));
 }
 search.oninput=()=>{diaryQuery=search.value;draw()};draw();

}

/* Statistics use recorded dates only; forecasts never count as observations. */
function statsBoundary(today,months){
 const d=new Date(today+'T00:00:00Z'),day=d.getUTCDate();
 d.setUTCDate(1);
 d.setUTCMonth(d.getUTCMonth()-months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));
 return d.getTime()/86400000;
}
function mugenStatistics(data,months=3,today=mugenDay(),offset=0){
 if(mugenOrdinal(today)===null)return null;
 // Anchor both boundaries to the same date so February cannot shift the next window.
 const end=statsBoundary(today,offset*months),begin=statsBoundary(today,(offset+1)*months)+1;
 const entries=Object.entries(mugenEntries(data)).filter(([k,e])=>mugenOrdinal(k)!==null&&mugenOrdinal(k)<=end&&e&&typeof e==='object');
 const starts=[...new Set([data.lastStart,...(Array.isArray(data.periodStarts)?data.periodStarts:[]),...entries.filter(([,e])=>e.periodStart===true).map(([k])=>k)].map(mugenOrdinal).filter(n=>n!==null&&n<=end))].sort((a,b)=>a-b);
 const cycles=starts.slice(1).map((n,i)=>({start:starts[i],end:n,length:n-starts[i]})).filter(c=>c.end>=begin);
 const rows=entries.filter(([k,e])=>mugenOrdinal(k)>=begin&&e.updatedAt).sort((a,b)=>a[0].localeCompare(b[0]));
 const symptoms=new Map(),moods=new Map(),pain=[],bleeding=new Set();
 for(const [k,e] of entries){if(mugenOrdinal(k)<begin)continue;if(['Слабые','Средние','Обильные'].includes(e.flow))bleeding.add(k)}
 for(const [k,e] of rows){for(const s of new Set(Array.isArray(e.symptoms)?e.symptoms.filter(x=>typeof x==='string'):[]))symptoms.set(s,(symptoms.get(s)||0)+1);if(typeof e.mood==='string'&&e.mood)moods.set(e.mood,(moods.get(e.mood)||0)+1);if(typeof e.pain==='number'&&Number.isFinite(e.pain)&&e.pain>=0&&e.pain<=10)pain.push(e.pain)}
 const periods=starts.map(n=>({start:n,end:mugenPeriodEnd(data,mugenDate(n),mugenDate(end))})).filter(p=>p.end!==null&&p.end>=begin).map(p=>({...p,length:p.end-p.start+1}));
 const average=a=>a.length?a.reduce((s,n)=>s+n,0)/a.length:null;
 return {begin,end,cycles,periods,periodMean:average(periods.map(p=>p.length)),rows,starts:starts.filter(n=>n>=begin),bleeding:bleeding.size,mean:average(cycles.map(c=>c.length)),pain:average(pain),symptoms:[...symptoms].sort((a,b)=>b[1]-a[1]),moods:[...moods].sort((a,b)=>b[1]-a[1]),observations:mugenObservationStats(rows)};
}
let statsMonths=3,statsTab=0;
function mugenTenShadows(header){
 if(typeof window==='undefined'||typeof window.matchMedia!=='function'||typeof header.addEventListener!=='function')return;
 const title=header.querySelector('h2');if(!title)return;
 if(!mugenEffectsAllowed())return;
 let active=false;
 function play(){if(active||!header.isConnected||!mugenEffectsAllowed())return;active=true;const effect=mugenNode('span','ten-shadows-effect');effect.setAttribute('aria-hidden','true');effect.dataset.level=storage.read()?.appearance?.motion||'normal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 300 140');
 const dog=(x,flip,fill,stroke,eye)=>'<g transform="translate('+x+' 0) scale('+flip+' 1)"><path d="M8 106 L18 84 8 68 0 52 15 62 26 78 43 65 58 62 68 45 67 19 82 37 95 17 96 48 109 59 121 62 117 71 103 76 94 72 83 89 87 108 78 108 71 90 55 88 47 108 38 108 40 85 29 90 23 108 Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.5" stroke-linejoin="round"/><path d="M83 47 L92 53 83 58 76 53 Z" fill="#b53a55"/><path d="M97 57 L105 59 98 62 Z" fill="'+eye+'"/><path d="M67 65 L75 78 83 66" fill="none" stroke="'+stroke+'" opacity=".65"/></g>';
 svg.innerHTML='<ellipse class="shadow-pool" cx="150" cy="111" rx="136" ry="20" fill="#08050e" stroke="#9c70ed" stroke-width="2"/><g class="shadow-dogs">'+dog(13,1,'#e6e2ef','#b9a7e4','#45263f')+dog(287,-1,'#16111f','#9d83cb','#f5eaff')+'</g><g class="shadow-mist" fill="none" stroke="#9367df" stroke-width="2"><path d="M15 111 Q55 78 100 111 T185 111 T285 111"/><path d="M30 118 Q80 96 140 118 T270 118"/></g>';
 effect.append(svg);header.append(effect);setTimeout(()=>{effect.remove();active=false},1850)}
 title.tabIndex=0;title.setAttribute('role','button');title.setAttribute('aria-label',title.textContent+'. Десять теней. Удерживай для призыва.');
 mugenHold(title,play);
 title.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat&&mugenEffectsAllowed()){e.preventDefault();play()}});
}
function statsDate(day,year=false){
 return new Date(day*86400000).toLocaleDateString('ru-RU',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).replace(/\s*г\.$/,'');
}
function statsChart(panel,cycles){
 if(!cycles.length){
  panel.append(mugenNode('p','home-muted','Пока нет завершённых циклов. Для расчёта нужны две отметки начала.'));
  return;
 }
 const values=cycles.map(c=>c.length),low=Math.max(0,Math.min(...values)-1);
 const step=Math.ceil((Math.max(...values)+1-low)/4),high=low+4*step;
 const frame=mugenNode('div','cycle-plot'),axis=mugenNode('div','cycle-axis');
 for(let i=0;i<5;i++)axis.append(mugenNode('span','',String(high-step*i)));
 const scroll=mugenNode('div','cycle-scroll'),plot=mugenNode('div','cycle-graph');
 plot.style.minWidth=cycles.length*60+'px';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 100 100');
 svg.setAttribute('preserveAspectRatio','none');
 svg.setAttribute('aria-hidden','true');
 const points=values.map((n,i)=>[(i+.5)*100/values.length,(high-n)*100/(high-low)]);
 const path=points.map(p=>p.join(',')).join(' ');
 if(points.length>1){
  svg.innerHTML='<defs><linearGradient id="cycle-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+
   '<polygon fill="url(#cycle-fill)" points="'+points[0][0]+',100 '+path+' '+points.at(-1)[0]+',100"/>'+
   '<polyline points="'+path+'" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="2.5" stroke-linejoin="round" fill="none"/>';
 }
 plot.append(svg);
 const detail=mugenNode('p','cycle-readout');
 detail.setAttribute('aria-live','polite');
 let active;
 cycles.forEach((c,i)=>{
  const label=statsDate(c.start,true)+' — '+statsDate(c.end-1,true)+' · '+c.length+' дн.';
  function select(){
   active?.setAttribute('aria-pressed','false');
   active=btn;
   btn.setAttribute('aria-pressed','true');
   detail.textContent=label;
  }
  const btn=mugenButton('',select,'cycle-point');
  btn.setAttribute('aria-label',label);
  btn.setAttribute('aria-pressed','false');
  btn.style.left=points[i][0]+'%';
  btn.style.top=points[i][1]+'%';
  btn.append(mugenNode('strong','',String(c.length)));
  const tick=mugenNode('span','cycle-tick',statsDate(c.end-1));
  tick.style.left=btn.style.left;
  plot.append(btn,tick);
  if(i===cycles.length-1)select();
 });
 scroll.append(plot);frame.append(axis,scroll);panel.append(frame,detail);
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{scroll.scrollLeft=scroll.scrollWidth});
}
// Each range ends before the next recorded start. The current one stops at today.
function comparisonCycles(data,today){
 const entries=mugenEntries(data),cutoff=statsBoundary(today,6);
 const starts=mugenStarts(data,today).map(mugenOrdinal).filter(n=>n>cutoff);
 return starts.map((start,i)=>{
  const current=i===starts.length-1,end=current?mugenOrdinal(today)+1:starts[i+1];
  const periodEnd=mugenPeriodEnd(data,mugenDate(start),today);
  const days=[],symptoms=new Map(),pain=[];
  let logged=0;
  for(let n=start;n<end;n++){
   const entry=entries[mugenDate(n)];
   if(!entry?.updatedAt){days.push(null);continue}
   logged++;
   const score=Number.isInteger(entry.pain)&&entry.pain>=0&&entry.pain<=10?entry.pain:null;
   if(score!==null)pain.push(score);
   days.push({pain:score,mood:mugenSymptomName(entry.mood)});
   const seen=new Set();
   for(const name of Array.isArray(entry.symptoms)?entry.symptoms:[]){
    const id=mugenSymptomKey(name);
    if(!id||seen.has(id))continue;
    seen.add(id);
    if(!symptoms.has(id))symptoms.set(id,{name:mugenSymptomName(name),count:0});
    symptoms.get(id).count++;
   }
  }
  return {start,current,days,logged,symptoms,period:periodEnd===null?null:periodEnd-start+1,
   mean:pain.length?pain.reduce((a,b)=>a+b,0)/pain.length:null,painCount:pain.length};
 });
}
function comparisonChart(panel,pair,catalog){
 const fold=mugenNode('details','compare-fold');
 fold.open=true;
 fold.append(mugenNode('summary','','По дням цикла'));
 const tabs=mugenNode('div','stats-controls'),plot=mugenNode('div','compare-plot');
 const hint=mugenNode('p','home-muted'),readout=mugenNode('div','compare-readout');
 readout.setAttribute('aria-live','polite');
 const count=Math.max(...pair.map(c=>c.days.length));
 let selected=0,mode='pain';
 const buttons=['Боль','Настроение'].map((name,i)=>mugenButton(name,()=>{
  mode=i?'mood':'pain';draw();
 },'stats-option'));
 tabs.append(...buttons);
 function describe(c,i){
  if(i>=c.days.length)return c.current?'День ещё не наступил':'Вне цикла';
  const value=c.days[i]?.[mode];
  const label=mode==='pain'?(value==null?'Нет отметки':value+'/10'):(value||'Нет отметки');
  return statsDate(c.start+i)+' · '+label;
 }
 function choose(i){
  plot.children[selected]?.setAttribute('aria-pressed','false');
  selected=i;
  plot.children[i].setAttribute('aria-pressed','true');
  readout.replaceChildren(mugenNode('strong','',i+1+'-й день цикла'),
   ...pair.map((c,k)=>mugenNode('span','',(k?'Б':'А')+' · '+describe(c,i))));
 }
 function draw(){
  const pain=mode==='pain';
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===0?pain:!pain)));
  hint.textContent=(pain?'Боль от 0 до 10. А слева, Б справа.':'Настроение. А сверху, Б снизу.')+' Листай и нажимай на день.';
  const scroll=plot.scrollLeft;
  plot.replaceChildren();
  plot.dataset.mode=mode;
  let first=-1;
  for(let i=0;i<count;i++){
   const button=mugenButton('',()=>choose(i),'compare-day');
   button.setAttribute('aria-pressed','false');
   button.setAttribute('aria-label',(i+1)+'-й день. А · '+describe(pair[0],i)+'. Б · '+describe(pair[1],i));
   for(const c of pair){
    const value=c.days[i]?.[mode],mark=mugenNode('span','compare-mark');
    mark.setAttribute('aria-hidden','true');
    if(i>=c.days.length)mark.textContent='×';
    else if(value==null||value==='')mark.textContent='–';
    else{
     if(first<0)first=i;
     if(pain)mark.style.setProperty('--score',value+'');
     else mark.append(mugenMoodIcon(mugenMoodInfo(value,catalog)));
    }
    button.append(mark);
   }
   button.append(mugenNode('span','compare-index',String(i+1)));
   plot.append(button);
  }
  if(first<0){
   plot.replaceChildren();
   hint.textContent=pain?'Пока нет отметок боли.':'Пока нет отметок настроения.';
   readout.replaceChildren();
  }else{
   choose(selected);
   plot.scrollLeft=scroll;
   hint.textContent+=' Тире означает пропуск, × — день за пределами периода сравнения.';
  }
 }
 fold.append(tabs,hint,plot,readout);
 panel.append(fold);
 draw();
}
function renderCycleComparison(panel,data,today,catalog){
 const cycles=comparisonCycles(data,today);
 if(cycles.length<2){
  panel.append(mugenNode('p','home-muted','Для сравнения нужны две даты начала менструации за последние 6 месяцев.'));
  return;
 }
 const pickers=mugenNode('div','compare-pickers'),result=mugenNode('div','compare-result');
 const picks=['А','Б'].map((letter,i)=>{
  const label=mugenNode('label','','Цикл '+letter),select=mugenNode('select');
  for(let j=cycles.length-1;j>=0;j--){
   const option=mugenNode('option','',mugenDate(cycles[j].start).split('-').reverse().join('.'));
   option.value=String(j);select.append(option);
  }
  select.value=String(cycles.length-2+i);
  select.onchange=draw;
  label.append(select);pickers.append(label);
  return select;
 });
 panel.append(mugenNode('p','home-muted','Выбери даты начала за последние 6 месяцев.'),pickers,result);
 function draw(){
  const pair=picks.map(p=>cycles[Number(p.value)]);
  picks.forEach((p,i)=>{
   for(const option of p.children)option.disabled=option.value===picks[1-i].value;
  });
  const table=mugenNode('table','compare-table');
  function row(label,values,header=false){
   const tr=mugenNode('tr'),name=mugenNode('th','',label);
   name.setAttribute('scope',header?'col':'row');tr.append(name);
   for(const value of values)tr.append(mugenNode(header?'th':'td','',value));
   table.append(tr);
  }
  row('Показатель',['А','Б'],true);
  row('Цикл',pair.map(c=>c.current?c.days.length+'-й день':c.days.length+' дн.'));
  row('Менструация',pair.map(c=>c.period===null?'—':c.period+' дн.'));
  row('Дни с записью',pair.map(c=>String(c.logged)));
  row('Средняя боль',pair.map(c=>c.mean===null?'—':c.mean.toLocaleString('ru-RU',{maximumFractionDigits:1})+'/10'));
  row('Отметки боли',pair.map(c=>String(c.painCount)));
  result.replaceChildren(table);
  if(pair.some(c=>c.current))result.append(mugenNode('p','home-muted','Цикл '+(pair[0].current?'А':'Б')+' ещё идёт. Показаны записи по сегодняшний день.'));
  result.append(mugenNode('p','home-muted','Пропуски не входят в среднее. Длительность менструации видна после отметки окончания.'));
  comparisonChart(result,pair,catalog);
  const fold=mugenNode('details','compare-fold');
  fold.append(mugenNode('summary','','Симптомы по циклам'));
  const keys=[...new Set(pair.flatMap(c=>[...c.symptoms.keys()]))];
  const shared=id=>pair.every(c=>c.symptoms.has(id));
  keys.sort((a,b)=>Number(shared(b))-Number(shared(a)));
  if(!keys.length)fold.append(mugenNode('p','home-muted','В этих циклах нет отмеченных симптомов.'));
  else{
   fold.append(mugenNode('p','home-muted','Число дней с отметкой. Сначала показаны симптомы, отмеченные в обоих циклах.'));
   for(const id of keys){
    const line=mugenNode('div','compare-symptom');
    const items=pair.map(c=>c.symptoms.get(id));
    line.append(mugenNode('span','',(items[0]||items[1]).name));
    items.forEach((item,i)=>line.append(mugenNode('b','',(i?'Б ':'А ')+(item?.count??'—'))));
    fold.append(line);
   }
  }
  result.append(fold);
 }
 draw();
}
function renderMugenStatistics(root,heading){
 root.className='home-dashboard today-dashboard stats-dashboard';
 root.style.setProperty('--phase','var(--accent)');
 const data=storage.read()||{},today=mugenDay(),s=mugenStatistics(data,statsMonths,today);
 const prev=mugenStatistics(data,statsMonths,today,1);
 const moodCatalog=mugenMoodCatalog(data),categoryCatalog=mugenCategoryCatalog(data);
 const fmt=n=>Number(n.toFixed(1)).toLocaleString('ru-RU');
 const days=n=>n===null?'—':fmt(n)+' дн.';
 const range=period=>statsDate(period.begin,mugenDate(period.begin).slice(0,4)!==mugenDate(period.end).slice(0,4))+' — '+statsDate(period.end,true);
 const title=mugenNode('div','today-title stats-title');
 title.append(heading,mugenNode('span','',statsTab===5?'6 месяцев':range(s)));root.append(title);
 function controls(options,current,action,cls=''){
  const row=mugenNode('div','stats-controls'+cls);
  for(const [value,label] of options){
   const b=mugenButton(label,()=>{action(value);show(3)},'stats-option');
   b.setAttribute('aria-pressed',String(value===current));row.append(b);
  }
  root.append(row);
 }
 
 if(statsTab!==5)controls([[1,'1 месяц'],[3,'3 месяца'],[6,'6 месяцев']],statsMonths,v=>statsMonths=v);
 controls([[0,'Обзор'],[1,'Циклы'],[2,'Симптомы'],[3,'Настроение'],[4,'Категории'],[5,'Сравнение']],statsTab,v=>statsTab=v,' stats-tabs');
 function section(label,tab,phase){
  const block=mugenNode('section','card stats-panel'+(phase?' stats-art':'')+(phase==='luteal'?' stats-header':''));
  if(tab!=null)block.append(mugenButton(label,()=>{statsTab=tab;show(3)},'stats-link'));
  else block.append(mugenNode('h2','',label));
  if(phase){block.dataset.phase=phase;mugenDayArtwork(block,phase,true)}
  root.append(block);
  return block;
 }
 function metric(block,label,value){
  const row=mugenNode('div','stats-line');
  row.append(mugenNode('span','',label),mugenNode('strong','',String(value)));
  block.append(row);
 }
 function bars(block,items,empty,withMood=false){
  if(!items.length){block.append(mugenNode('p','home-muted',empty));return}
  for(const [label,n] of items){
   const bar=mugenNode('progress','stats-bar');
   if(withMood){
    const item=mugenMoodInfo(label,moodCatalog),row=mugenNode('div','stats-line');
    row.append(mugenMoodLabel(item),mugenNode('strong','',days(n)));block.append(row);
    bar.className+=' mood-progress';bar.style.setProperty('--mood-color',item.color);
   }else metric(block,label,days(n));
   bar.max=items[0][1];bar.value=n;bar.setAttribute('aria-label',label+': '+n);
   block.append(bar);
  }
 }
 if(statsTab===0||statsTab===1){
  const hero=section('Средняя длина цикла',null,'luteal');
  hero.append(mugenNode('strong','stats-value',days(s.mean)),
   mugenNode('span','stats-compare',prev.mean===null?'За прошлый период нет данных':'Ранее · '+days(prev.mean)),
   mugenNode('span','stats-range',range(prev)));
  mugenTenShadows(hero);
  statsChart(section('Длина циклов',statsTab===0?1:null),s.cycles);
 }
 if(statsTab===0){
  const mood=section('Настроение',3,'follicular');
  for(const [name,count] of s.moods.slice(0,2)){
   const row=mugenNode('div','stats-line');
   row.append(mugenMoodLabel(mugenMoodInfo(name,moodCatalog)),mugenNode('strong','',days(count)));mood.append(row);
  }
  if(!s.moods.length)mood.append(mugenNode('p','home-muted','Нет отметок настроения.'));
  bars(section('Симптомы',2),s.symptoms.slice(0,2),'Нет отмеченных симптомов.');
  const diary=section('Записи дневника');
  if(data.dayArtEnabled!==false)diary.prepend(calendarIcon('log','stats-fist'));
  metric(diary,'За выбранный период',s.rows.length);
  metric(diary,'За прошлый период',prev.rows.length);
 }
 if(statsTab===0||statsTab===1){
  const periods=section('Менструации',null,'period');
  periods.append(mugenNode('strong','stats-value',days(s.periodMean)),mugenNode('span','stats-compare','Средняя длительность'));
  metric(periods,'С отмеченным окончанием',s.periods.length);
  const summary=section('Отметки цикла');
  metric(summary,'Завершённые циклы',s.cycles.length);
  metric(summary,'Отмеченные начала',s.starts.length);
  metric(summary,'Дни с отметкой кровотечения',s.bleeding);
  if(s.cycles.length>=2){
   const lengths=s.cycles.map(c=>c.length);
   metric(summary,'Разброс длительности',Math.min(...lengths)+'–'+Math.max(...lengths)+' дн.');
  }
 }
 if(statsTab===5)renderCycleComparison(section('Сравнение циклов'),data,today,moodCatalog);
 if(statsTab===1){
  const history=section('История циклов');
  for(const c of s.cycles.slice().reverse())metric(history,statsDate(c.start,true)+' — '+statsDate(c.end-1,true),days(c.length));
  history.append(mugenNode('p','home-muted','Длина цикла считается от его начала до дня перед следующим началом. Цикл учитывается при отметке следующего начала.'));
 }
 if(statsTab===2){
  const pain=section('Средняя отмеченная боль',null,'ovulation');
  pain.append(mugenNode('strong','stats-value',s.pain===null?'—':fmt(s.pain)+' / 10'));
  bars(section('Симптомы по дням'),s.symptoms,'Нет отмеченных симптомов.');
 }
 if(statsTab===3){
  const mood=section('Настроение',null,'follicular');
  metric(mood,'Дни с отметками',s.moods.reduce((sum,[,n])=>sum+n,0));
  bars(section('Настроение по дням'),s.moods,'Нет записей о настроении.',true);
 }
 if(statsTab===4){
  const panel=section('Категории');
  if(!s.observations.length)panel.append(mugenNode('p','home-muted','Нет наблюдений за выбранный период. Категории можно включить в настройках.'));
  for(const [name,counts] of s.observations){
   const info=mugenCategoryInfo(name,categoryCatalog),group=mugenNode('section','category-stat'),title=mugenNode('h3','');title.append(mugenMoodLabel(info));group.append(title);
   const total=counts.reduce((sum,[,n])=>sum+n,0);
   for(const [value,n] of counts){const row=mugenNode('div','stats-line'),p=mugenNode('progress','stats-bar mood-progress');row.append(mugenNode('span','',value),mugenNode('strong','',String(n)));p.max=total;p.value=n;p.style.setProperty('--mood-color',info.color);p.setAttribute('aria-label',name+': '+value+' — '+n);group.append(row,p)}
   panel.append(group);
  }
  if(s.observations.length)panel.append(mugenNode('p','home-muted','Число дней с каждым ответом. Пропущенные дни не учитываются.'));
 }
 root.append(mugenNode('p','home-muted','Только сохранённые отметки, без прогнозов. Статистика не является диагнозом.'));
}

/* Bundled artwork is the default; user overrides stay on the device. */
const mugenArtNames={period:'Сукуна',follicular:'Годзё',ovulation:'Юта',luteal:'Мэгуми'};
const mugenArtFiles={period:'sukuna',follicular:'gojo',ovulation:'yuta',luteal:'megumi'};
function mugenArtKey(phase){return phase==='start'?'period':phase}
function mugenArtDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('mugen-local-art',1);req.onupgradeneeded=()=>req.result.createObjectStore('images');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function mugenArtAccess(key,mode,value){const db=await mugenArtDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('images',mode),store=tx.objectStore('images');const req=mode==='readonly'?store.get(key):value===null?store.delete(key):store.put(value,key);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
async function mugenOptimizeArt(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('Выбери JPEG, PNG или WebP до 15 МБ.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));if(!blob)throw Error('Не удалось обработать изображение.');return blob.type==='image/webp'?blob:file}finally{URL.revokeObjectURL(url)}}
function mugenHammerEffect(){
 const effect=mugenNode('span','nobara-resonance');effect.setAttribute('aria-hidden','true');effect.dataset.level=storage.read()?.appearance?.motion||'normal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 160 140');
 svg.innerHTML='<g class="res-nails">'+[48,80,112].map((x,i)=>'<g transform="translate('+x+' 77) rotate('+((i-1)*35)+')"><path d="M-3 -18 L3 -18 L2 12 L0 21 L-2 12 Z" fill="#c6bdcf" stroke="#f8cce1"/><rect x="-7" y="-20" width="14" height="4" rx="1" fill="#e1d4df"/></g>').join('')+'</g><g class="res-hammer"><rect x="-4" y="0" width="8" height="43" rx="2" fill="#98674e"/><rect x="-23" y="-10" width="46" height="20" rx="3" fill="#77717f" stroke="#c6b8c7"/></g><g class="res-wave" fill="none" stroke="#ff65a5">'+[20,36,53].map(r=>'<circle cx="80" cy="76" r="'+r+'" stroke-width="1.5"/>').join('')+Array.from({length:8},(_,j)=>'<path d="M80 54 L87 38 L81 33 L91 13" transform="rotate('+(j*45)+' 80 76)" stroke-width="2"/>').join('')+'</g>';
 effect.append(svg);
 return effect;
}
function mugenYutaCopy(slot,hero,img){
 if(typeof window==='undefined'||typeof window.matchMedia!=='function'||typeof slot.addEventListener!=='function')return;
 if(!mugenEffectsAllowed())return;
 const home=hero.classList?.contains?.('today-hero');
 if(!home&&!hero.classList?.contains?.('calendar-hero')&&!hero.classList?.contains?.('day-banner'))return;
 hero.dataset.rika='ready';
 let active=false;
 function play(){
  if(active||!slot.isConnected||!mugenEffectsAllowed())return;
  active=true;
  const effect=mugenNode('span','yuta-copy');
  effect.setAttribute('aria-hidden','true');
  slot.append(effect);
  mugenDiscover(mugenTechniques.find(t=>t.id==='copy'),slot.closest?.('dialog')||screen);
  setTimeout(()=>{effect.remove();active=false},1200);
 }
 const summon=()=>mugenDomainVideo(hero,'rika','./assets/yuta-rika.mp4','Призыв Рики');
 mugenPortraitDoubleTap(hero,slot,img,home,summon,'ArrowLeft','Иллюстрация Юты. Копирование. Shift + стрелка влево — Призыв Рики.',play);
}
function mugenDayArtwork(banner,phase,home=false,cache=null){
 const key=mugenArtKey(phase),file=mugenArtFiles[key];
 if(!file||(!cache&&storage.read()?.dayArtEnabled===false))return;
 const slot=mugenNode('div','day-art-slot');banner.prepend(slot);
 const fallback=file==='yuta'?'./assets/yuta-rika.webp':'./assets/day-art/'+file+'.webp';
 const render=(blob)=>{
  if(!slot.isConnected)return;
  const img=mugenNode('img','day-art-image');img.alt='';img.decoding='async';
  img.fetchPriority=cache?'low':'high';
  let url=null;
  if(typeof Blob!=='undefined'&&blob instanceof Blob){try{url=URL.createObjectURL(blob)}catch{}}
  const release=()=>{if(url){URL.revokeObjectURL(url);url=null}};
  img.onload=()=>{
   const bundled=!url;
   release();
   if(!slot.isConnected)return;
   slot.append(img);
   banner.classList.add('has-day-art');
   if(bundled&&key==='ovulation')mugenYutaCopy(slot,banner,img);
   if(bundled&&key==='period'){
    mugenDismantle(banner,img);
    mugenSukunaGaze(banner,slot,img);
    if(banner.dataset?.dismantle==='ready'){
     mugenPortraitDoubleTap(banner,slot,img,true,()=>mugenShrineScene(banner),'ArrowLeft');
    }
   }
   if(bundled&&key==='luteal')mugenMegumiDomain(banner,slot,img);
   if(bundled&&key==='follicular')mugenSixEyes(banner,slot,img);
  };
  img.onerror=()=>{const wasLocal=!!url;release();if(wasLocal&&slot.isConnected)img.src=fallback};
  img.src=url||fallback;
 };
 const source=cache?.get(key)||mugenArtAccess(key,'readonly');
 cache?.set(key,source);
 source.then(render,()=>render(null));
}
function mugenArtSettings(root){const panel=mugenNode('section','art-settings');panel.append(mugenNode('h2','','Иллюстрации карточек дня'),mugenNode('p','home-muted','Иллюстрации используются в карточках дня и на главной. Стандартные доступны офлайн. Свои изображения хранятся только на этом устройстве, не входят в резервную копию и могут исчезнуть при очистке данных сайта.'));const toggle=mugenNode('label','art-toggle','Показывать иллюстрации');const check=mugenNode('input');check.type='checkbox';check.checked=storage.read()?.dayArtEnabled!==false;const status=mugenNode('p','home-muted');status.setAttribute('role','status');check.onchange=()=>{if(!storage.write({...storage.read(),dayArtEnabled:check.checked})){check.checked=!check.checked;status.textContent='Не удалось сохранить настройку.'}};toggle.append(check);panel.append(toggle);for(const [key,name] of Object.entries(mugenArtNames)){const row=mugenNode('div','art-setting-row'),label=mugenNode('label','',name),input=mugenNode('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';label.append(input);const state=mugenNode('p','home-muted','Проверка…');const remove=mugenButton('Вернуть стандартную',async()=>{try{await mugenArtAccess(key,'readwrite',null);state.textContent='Стандартная иллюстрация';remove.disabled=true}catch{state.textContent='Не удалось удалить.'}});remove.disabled=true;input.disabled=true;mugenArtAccess(key,'readonly').then(b=>{state.textContent=b?'Своя иллюстрация':'Стандартная иллюстрация';remove.disabled=!b}).catch(()=>state.textContent='Стандартная иллюстрация · локальное хранилище недоступно').finally(()=>{input.disabled=false});input.onchange=async()=>{const file=input.files[0];if(!file)return;input.disabled=true;remove.disabled=true;try{const blob=await mugenOptimizeArt(file);await mugenArtAccess(key,'readwrite',blob);state.textContent='Своя иллюстрация · '+Math.ceil(blob.size/1024)+' КБ';remove.disabled=false}catch(e){state.textContent=e.message||'Не удалось сохранить.';try{remove.disabled=!(await mugenArtAccess(key,'readonly'))}catch{}}finally{input.disabled=false;input.value=''}};row.append(label,state,remove);panel.append(row)}panel.append(status);root.append(panel)}
