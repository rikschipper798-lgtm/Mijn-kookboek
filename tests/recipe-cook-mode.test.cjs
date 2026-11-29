'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../recipe-cook-mode.js');
test('Kookstappen behouden schaaltekst, volgorde en ingrediëntindices, ook bij oude recepten',()=>{
 const view={steps:[{title:'Bakken',duration:'5 min',body:'100 g kip',ingredientIndices:[0]},'Serveer',{body:'Rust',ingredientIndices:[]}]};
 const steps=C.cookSteps(view,2,(r,s,m)=>typeof s==='string'?s:s.body.replace('100',String(100*m)));
 assert.deepEqual(steps,[
 {index:0,title:'Bakken',duration:'5 min',body:'200 g kip',ingredientIndices:[0]},
 {index:1,title:'Stap 2',duration:'',body:'Serveer',ingredientIndices:null},
 {index:2,title:'Stap 3',duration:'',body:'Rust',ingredientIndices:[]}]);
 const items=['kip','rijst'];
 assert.deepEqual(C.relevantIngredients(items,steps[0],false),['kip']);
 assert.deepEqual(C.relevantIngredients(items,steps[1],false),items);
 assert.deepEqual(C.relevantIngredients(items,steps[2],false),[]);
 assert.deepEqual(C.relevantIngredients(items,steps[0],true),items);
});
test('Timersuggesties behouden bereiken, minuten, uren, seconden en bovengrens',()=>{
 for(const [title,duration,expected] of [
 ['Bakken','3–5 min per kant',5],['Stoven','2½ uur',150],['Bakken','90 seconden',2],
 ['Rusten','12 uur',null],['Snijden','5 min',null],['Bakken','volgens verpakking',null],
 ['Bakken','laatste 2 minuten',null],['Bakken','',null]
 ])assert.equal(C.cookStepTimerMinutes({title,duration}),expected,title+' '+duration);
});
test('Timer start, pauzeert en hervat op absolute tijd zonder mutatie',()=>{
 const empty=C.emptyTimer();const start=C.action(empty,2,1000);
 assert.equal(start.kind,'start');assert.equal(start.timer.endsAt,121000);
 assert.equal(empty.durationSec,0);assert.equal(C.currentSeconds(start.timer,31500),90);
 const pause=C.action(start.timer,0,31500);assert.equal(pause.kind,'pause');assert.equal(pause.timer.remainingSec,90);
 assert.equal(C.currentSeconds(pause.timer,999999),90);
 const resume=C.action(pause.timer,0,100000);assert.equal(resume.kind,'resume');assert.equal(resume.timer.endsAt,190000);
 assert.equal(C.currentSeconds(resume.timer,101001),89);
});
test('Vertraagde achtergrondtick eindigt timer eenmaal; reset en opnieuw starten werken',()=>{
 const running=C.action(C.emptyTimer(),1,1000).timer;
 const ended=C.tick(running,120000);
 assert.deepEqual(ended,{durationSec:60,remainingSec:0,running:false,endsAt:61000,finished:true});
 assert.equal(C.tick(ended,130000),ended);
 assert.equal(C.action(ended,3,200000).timer.durationSec,180);
 assert.equal(C.emptyTimer().finished,false);
 assert.equal(C.cookTimerText(61.1),'01:02');assert.equal(C.cookTimerText(-1),'00:00');
});
test('Ongeldige timerwaarden en bestaande voortgangsstructuur blijven gelijk',()=>{
 for(const v of [0,241,1.5,NaN])assert.equal(C.action(C.emptyTimer(),v,0).kind,'invalid');
 assert.equal(C.validMinutes(1),true);assert.equal(C.validMinutes(240),true);
 assert.equal(C.resumeIndex(5,{step:3}),3);assert.equal(C.resumeIndex(5,{step:9}),4);
 assert.equal(C.resumeIndex(5,{step:-1}),0);assert.equal(C.resumeIndex(5,{step:4,done:true}),0);
 assert.deepEqual(C.progress(3,false),{step:3,done:false});assert.deepEqual(C.progress(4,true),{step:4,done:true});
});
