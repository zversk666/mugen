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
function mugenPretty(value) {
  const n=mugenOrdinal(value);
  return n===null?'Не указано':new Date(n*86400000).toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
}
function mugenCycle(data,today=mugenDay()) {
  const start=mugenOrdinal(data.lastStart), current=mugenOrdinal(today);
  const length=Number.isInteger(data.cycleLength)&&data.cycleLength>0&&data.cycleLength<=365?data.cycleLength:null;
  const period=Number.isInteger(data.periodLength)&&data.periodLength>0&&data.periodLength<=90?data.periodLength:null;
  const elapsed=start===null||current===null||current<start?null:current-start;
  const result={day:elapsed===null?null:elapsed+1,length,period,phase:'unknown',next:null,remaining:null,progress:0};
  if(elapsed===null)return result;
  if(length!==null){result.next=mugenDate(start+length);result.remaining=length-elapsed;result.progress=Math.min(100,result.day/length*100);}
  if(elapsed===0){result.phase='start';return result;}
  if(length!==null&&elapsed>=length){result.phase='overdue';return result;}
  if(period!==null&&elapsed<period&&(length===null||period<=length)){result.phase='period';return result;}
  // Use only a rough calendar estimate, not a confirmed ovulation event.
  if(length!==null&&length>=21&&length<=35&&period!==null&&period<=length-16){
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
function mugenEntries(data){return data.entries&&typeof data.entries==='object'&&!Array.isArray(data.entries)?data.entries:{}}
function renderMugenHome(root){
  const today=mugenDay(),data=storage.read()||{},cycle=mugenCycle(data,today),phase=mugenPhaseInfo[cycle.phase],entry=mugenEntries(data)[today]||{};
  root.classList.add('home-dashboard');root.style.setProperty('--phase',data.themeMode==='fixed'?'var(--accent)':phase[2]);
  const top=mugenNode('section','home-hero card');
  const date=mugenNode('p','home-date',new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}));top.append(date);
  const ring=mugenNode('div','home-orbit');ring.style.setProperty('--percentage',cycle.progress+'%');
  const center=mugenNode('div','home-orbit-center');center.append(mugenNode('span','home-ring-label',cycle.phase==='overdue'?'Дней с начала': 'День цикла'),mugenNode('strong','home-day',cycle.day===null?'—':String(cycle.day)),mugenNode('span','home-ring-label',cycle.length!==null&&cycle.phase!=='overdue'?'из '+cycle.length+' · оценка':'от последней отметки'));ring.append(center);top.append(ring,mugenNode('h2','home-phase',phase[0]),mugenNode('p','home-muted',phase[1]));
  const next=mugenNode('div','home-next');next.append(mugenNode('span','home-label','Следующая менструация'));
  const nextText=cycle.remaining===null?'Недостаточно данных':cycle.remaining<0?'Прогноз был на '+mugenPretty(cycle.next):cycle.remaining===0?'Ожидается сегодня':mugenPretty(cycle.next)+' · через '+cycle.remaining+' дн.';
  next.append(mugenNode('strong','',nextText));top.append(next);
  const legend=mugenNode('p','home-disclaimer','Прогнозы приблизительны и не подходят для определения безопасных дней или контрацепции.');top.append(legend);
  root.append(top);
  const actions=mugenNode('section','card home-actions');actions.append(mugenNode('h2','','Мой цикл'));
  const actionGrid=mugenNode('div','home-action-grid');
  const start=mugenButton(data.lastStart===today?'Начало отмечено':'Отметить начало сегодня',()=>{
    if(!confirm('Отметить сегодняшний день как первый день менструации?'))return;
    const fresh=storage.read()||{},all=mugenEntries(fresh);
    const oldStarts=Array.isArray(fresh.periodStarts)?fresh.periodStarts.filter(x=>mugenOrdinal(x)!==null):[];
    const starts=[...new Set([...oldStarts,...(mugenOrdinal(fresh.lastStart)!==null?[fresh.lastStart]:[]),today])].sort();
    const old=all[today]||{};
    if(storage.write({...fresh,lastStart:today,periodStarts:starts,entries:{...all,[today]:{...old,periodStart:true}}})){show(0);homeMessage('Начало менструации отмечено.')}else homeMessage('Не удалось сохранить отметку.',true);
  },'home-button primary');start.disabled=data.lastStart===today;
  const setup=mugenNode('details','home-details');const summary=mugenNode('summary','home-button','Параметры цикла');setup.append(summary);
  const settings=mugenNode('form','home-form');settings.noValidate=true;
  const fields={};for(const [key,label,type,min,max] of [['lastStart','Первый день последних месячных','date',null,today],['cycleLength','Длительность цикла, дни','number',1,365],['periodLength','Длительность менструации, дни','number',1,90]]){
    const wrapper=mugenNode('label','home-field',label),input=mugenNode('input');input.type=type;if(min!==null)input.min=min;if(max!==null)input.max=max;input.value=data[key]??'';if(type==='number')input.step='1';wrapper.append(input);settings.append(wrapper);fields[key]=input;
  }
  const saveConfig=mugenNode('button','home-button primary','Сохранить параметры');saveConfig.type='submit';settings.append(saveConfig);
  const configStatus=mugenNode('p','home-status');configStatus.setAttribute('role','status');settings.append(configStatus);
  settings.onsubmit=e=>{e.preventDefault();if(!settings.reportValidity())return;const start=fields.lastStart.value,n=fields.cycleLength.value===''?null:Number(fields.cycleLength.value),p=fields.periodLength.value===''?null:Number(fields.periodLength.value);if(p!==null&&n!==null&&p>n){configStatus.textContent='Длительность менструации не должна превышать длительность цикла.';return}const fresh=storage.read()||{};if(!storage.write({...fresh,lastStart:start,cycleLength:n,periodLength:p})){configStatus.textContent='Не удалось сохранить параметры.';return}show(0);homeMessage('Параметры сохранены.')};
  setup.append(settings);actionGrid.append(start,setup);actions.append(actionGrid);root.append(actions);
  const shortcut=mugenNode('section','card home-log');shortcut.append(mugenNode('h2','','Запись за сегодня'),mugenNode('p','home-muted',entry.updatedAt?'Запись сохранена.':'Отметить самочувствие'),mugenButton(entry.updatedAt?'Открыть запись':'Добавить запись',()=>show(2)));root.append(shortcut);
}
function renderMugenDiary(root,today=mugenDay()){
  const data=storage.read()||{},entry=mugenEntries(data)[today]||{};root.classList.add('home-dashboard');root.style.setProperty('--phase','#ff8c91');
  const log=mugenNode('section','card home-log');log.append(mugenNode('h2','',today===mugenDay()?'Сегодня':mugenPretty(today)));
  const form=mugenNode('form','home-form');
  const moodOptions=['Хорошее','Спокойное','Обычное','Грустное','Раздражение'];
  const flowOptions=['Нет','Слабые','Средние','Обильные'];
  function selectField(name,options,value){const label=mugenNode('label','home-field',name),select=mugenNode('select');const empty=mugenNode('option','','Не отмечено');empty.value='';select.append(empty);options.forEach(o=>{const el=mugenNode('option','',o);el.value=o;select.append(el)});select.value=options.includes(value)?value:'';label.append(select);return [label,select]}
  const [flowLabel,flow]=selectField('Кровотечение',flowOptions,entry.flow),[moodLabel,mood]=selectField('Настроение',moodOptions,entry.mood);
  const [painLabel,pain]=selectField('Боль, 0–10',Array.from({length:11},(_,i)=>String(i)),Number.isInteger(entry.pain)?String(entry.pain):'');
  const grid=mugenNode('div','home-log-grid');grid.append(flowLabel,moodLabel,painLabel);form.append(grid);
  const noteLabel=mugenNode('label','home-field','Заметка');
  const note=mugenNode('textarea');note.rows=2;note.maxLength=4000;note.placeholder='Как ты себя сегодня чувствуешь?';note.value=typeof entry.note==='string'?entry.note:'';noteLabel.append(note);form.append(noteLabel);
  const submit=mugenNode('button','home-button primary',entry.updatedAt?'Обновить запись':'Сохранить запись');submit.type='submit';form.append(submit);
  const status=mugenNode('p','home-status',entry.updatedAt?'Запись сохранена.':'');status.setAttribute('role','status');form.append(status);
  form.onsubmit=e=>{e.preventDefault();const fresh=storage.read()||{},all=mugenEntries(fresh),old=all[today]||{};const update={...old,flow:flow.value||null,mood:mood.value||null,pain:pain.value===''?null:Number(pain.value),note:note.value.trim(),updatedAt:new Date().toISOString()};if(!storage.write({...fresh,entries:{...all,[today]:update}})){status.textContent='Не удалось сохранить запись.';return}submit.textContent='Обновить запись';status.textContent='✓ Запись сохранена.';if(calendarSelected===today&&root.closest?.('.home-dashboard')&&nav.children[1]?.getAttribute('aria-current')==='page')show(1)};
  log.append(form);root.append(log);
}
function homeMessage(message,error=false){const e=mugenNode('p','home-feedback'+(error?' is-error':''),message);e.setAttribute('role','status');screen.prepend(e)}

let calendarMonth=null,calendarSelected=null;
function renderMugenCalendar(root){
 const today=mugenDay(),data=storage.read()||{},entries=mugenEntries(data);
 root.className='home-dashboard';root.style.setProperty('--phase','var(--accent)');
 if(!calendarMonth)calendarMonth=today.slice(0,7);
 const first=mugenOrdinal(calendarMonth+'-01'),date=new Date(first*86400000),year=date.getUTCFullYear(),month=date.getUTCMonth();
 const panel=mugenNode('section','card calendar-panel'),head=mugenNode('div','calendar-head');
 function move(n){const d=new Date(Date.UTC(year,month+n,1));calendarMonth=d.toISOString().slice(0,7);calendarSelected=null;show(1)}
 head.append(mugenButton('‹',()=>move(-1)),mugenNode('h2','',date.toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})),mugenButton('›',()=>move(1)));panel.append(head);
 const grid=mugenNode('div','calendar-grid');for(const day of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(mugenNode('span','calendar-weekday',day));
 const offset=(date.getUTCDay()+6)%7,days=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 for(let i=0;i<offset;i++)grid.append(mugenNode('span'));
 const starts=new Set([data.lastStart,...(Array.isArray(data.periodStarts)?data.periodStarts:[])].filter(x=>mugenOrdinal(x)!==null));
 function info(key){const e=entries[key]||{},actual=starts.has(key)||e.periodStart===true||(e.flow&&e.flow!=='Нет'),logged=!!e.updatedAt;let phase=mugenCycle(data,key).phase;
 if(key>=today&&phase==='overdue'&&mugenOrdinal(data.lastStart)!==null&&Number.isInteger(data.cycleLength)&&data.cycleLength>0){const next=mugenOrdinal(data.lastStart)+data.cycleLength;if(mugenOrdinal(key)>=next&&mugenOrdinal(key)<next+data.cycleLength)phase=mugenCycle({...data,lastStart:mugenDate(next)},key).phase;}
 if(actual)phase='period';return {actual,logged,phase};}
 for(let i=1;i<=days;i++){const key=mugenDate(first+i-1),v=info(key),forecast=!v.actual&&['start','period','follicular','ovulation','luteal'].includes(v.phase);const btn=mugenButton(String(i),()=>{calendarSelected=key;show(1)},'calendar-day'+(v.actual||v.logged?' actual':forecast?' forecast':'')+(key===today?' today':'')+(key===calendarSelected?' selected':''));btn.style.setProperty('--day-color',mugenPhaseInfo[v.phase][2]);btn.setAttribute('aria-label',mugenPretty(key)+(v.actual?', отметка менструации':forecast?', прогноз: '+mugenPhaseInfo[v.phase][0]:'')+(v.logged?', есть запись':''));if(v.actual||forecast)btn.append(mugenNode('span','calendar-mark',({start:'••••',period:'••••',follicular:'◉◉',ovulation:'✦',luteal:'◇'})[v.phase]||''));if(v.logged)btn.append(mugenNode('span','calendar-log','ϟ'));grid.append(btn);}
 panel.append(grid,mugenNode('p','home-disclaimer','Сплошной контур — сохранённые отметки; пунктир — прогноз. Молния — запись. Символы временные.'),mugenButton('Сегодня',()=>{calendarMonth=today.slice(0,7);calendarSelected=today;show(1)}));root.append(panel);
 if(calendarSelected){const key=calendarSelected,v=info(key),detail=mugenNode('section','card');detail.append(mugenNode('h2','',mugenPretty(key)),mugenNode('p','',v.actual?'Отмечена менструация':mugenPhaseInfo[v.phase][0]));if(key<=today){renderMugenDiary(detail,key);}else detail.append(mugenNode('p','','Будущая дата — только прогноз.'));detail.append(mugenButton('Закрыть карточку',()=>{calendarSelected=null;show(1)}));root.append(detail);}
}
