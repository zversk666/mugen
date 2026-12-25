const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const context=vm.createContext({document:{createElement:tag=>({
 tag,children:[],append(...nodes){this.children.push(...nodes)},setAttribute(){}
})}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../home.js'),'utf8'),context);
const {mugenDayPatterns:patterns,calendarPatterns:panel,mugenOrdinal:ord,mugenDate:date}=context;
const text=node=>[node.textContent,...node.children.flatMap(text)].filter(Boolean);
const today='2026-12-24',lastStart='2026-12-15';
const starts=['2026-08-15','2026-09-10','2026-10-13','2026-11-09',lastStart];
const log=fields=>({updatedAt:'2026-12-24T00:00:00Z',...fields});
const data={periodStarts:starts,lastStart,cycleLength:28,entries:{
 '2026-08-24':log({mood:'Радость',pain:0,symptoms:['Усталость',' усталость ']}),
 '2026-09-19':log({mood:'Радость',pain:2,symptoms:['усталость']}),
 '2026-10-22':log({mood:'Грусть',pain:5,symptoms:['Озноб']}),
 '2026-11-18':log({mood:'Спокойствие',pain:null,symptoms:[]}),
 '2026-11-19':log({pain:10,note:'Личное'}),
 [today]:log({mood:'Радость',pain:0,symptoms:['Усталость'],note:'Личное'})
}};
const snapshot=JSON.stringify(data);
const now=patterns(data,today,today);
assert.equal(now.day,10);
assert.equal(now.symptoms.total,3);
assert.equal(now.symptoms.items[0].count,2);
assert.equal(now.symptoms.items[0].match,true);
assert.equal(now.mood.total,4);
assert.equal(now.mood.items.length,1);
assert.equal(now.pain.current,0);
const lines=text(panel(now,false));
for(const expected of ['0–5/10','2 из 4','2 из 3','Совпадает с записью','В выбранный день · 0/10'])assert(lines.includes(expected));
assert(!JSON.stringify(now).includes('Личное'));
assert.equal(patterns(data,'2026-10-22',today).mood,null);
assert.equal(patterns(data,'2026-11-18',today).mood.total,3);
assert.equal(patterns(data,'2026-11-18',today).mood.items[0].match,false);
assert.equal(patterns({},today,today),null);
assert.equal(patterns(data,'2026-08-14',today),null);
const future=patterns(data,'2027-01-21',today);
assert.equal(future.day,10);
assert.equal(future.pain.current,null);
assert.equal(future.pain.total,3);
assert.equal(future.symptoms.items[0].match,false);
assert(text(panel(future,true)).some(value=>value.includes('приблизительно')));
assert.equal(patterns(data,'2027-02-09',today),null);
assert.equal(patterns(data,'2027-01-21','2027-01-14'),null);
assert.equal(JSON.stringify(data),snapshot);
// Day 10 of a short cycle must not borrow a record from the next cycle.
const short={...data,periodStarts:[...starts,'2026-08-20']};
assert.equal(patterns(short,today,today).pain,null);
assert.equal(patterns(short,today,today).symptoms,null);
const many={periodStarts:[],entries:{}};
for(let i=0;i<8;i++){
 const start=ord(lastStart)-28*i;
 many.periodStarts.push(date(start));
 many.entries[date(start+9)]=log({pain:i});
}
const range=patterns(many,today,today).pain;
assert.equal(range.total,6);
assert.equal(range.min,1);
assert.equal(range.max,6);
assert.equal(panel(patterns(data,'2026-12-23',today),false).open,false);
console.log('PASS: same-day comparisons, field thresholds, missing data, short cycles, forecast limits and privacy');
