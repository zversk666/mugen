const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../home.js'),'utf8'),ctx);
const data={
 lastStart:'2024-02-29',
 periodStarts:['2023-08-29','2023-08-30','2024-01-31','2024-02-29','2024-03-01'],
 periodEnds:{'2024-01-31':'2024-02-29','2024-02-29':'2024-02-29'},
 entries:{
  '2024-01-31':{updatedAt:1,pain:0,symptoms:['Усталость',' усталость '],note:'Личное'},
  '2024-02-03':{updatedAt:1,pain:null,mood:'Спокойное'},
  '2024-02-04':{updatedAt:1,pain:11},
  '2024-02-28':{updatedAt:1,pain:7,symptoms:['УСТАЛОСТЬ']},
  '2024-02-29':{updatedAt:1,pain:10,symptoms:['Усталость']},
  '2024-03-01':{updatedAt:1,pain:0}
 }
};
const copy=JSON.stringify(data);
const cycles=ctx.comparisonCycles(data,'2024-02-29');
assert.equal(cycles.length,3);
assert.equal(ctx.mugenDate(cycles[0].start),'2023-08-30');
const [,past,now]=cycles;
assert.equal(past.days.length,29);
assert.equal(past.days[1],null);
assert.equal(past.days[3].mood,'Спокойное');
assert.equal(past.days[4].pain,null);
assert.equal(past.mean,3.5);
assert.equal(past.painCount,2);
assert.equal(past.period,null);
assert.equal(past.symptoms.get('усталость').count,2);
assert.equal(now.days.length,1);
assert.equal(now.period,1);
assert.equal(now.current,true);
assert.equal(now.mean,10);
assert.equal(now.symptoms.get('усталость').count,1);
assert.equal(JSON.stringify(cycles).includes('Личное'),false);
assert.equal(JSON.stringify(data),copy);
console.log('PASS: cycle comparison dates, leap day, symptom counts, missing data and privacy');
