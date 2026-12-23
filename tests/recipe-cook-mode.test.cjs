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
 ['Bakken','3–5 min per kant',3],['Stoven','2½ uur',150],['Bakken','90 seconden',2],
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

test('Timers gebruiken het vroege controlemoment en exacte seconden',()=>{
 for(const [title,duration,seconds,maxSeconds] of [
  ['Arayes in de oven volledig garen','8–12 min',480,720],
  ['Currypasta fruiten','1–2 min',60,120],
  ['Courgette wokken','4–5 min',240,300],
  ['Gehakt bruinen','5–6 min',300,360],
  ['Flatbread opwarmen','30–60 sec per kant',30,60],
  ['Bakken','1½ min',90,90]
 ]) {
  const suggestion=C.cookStepTimerSuggestion({title,duration});
  assert.equal(suggestion.seconds,seconds,title);
  assert.equal(suggestion.maxSeconds,maxSeconds,title);
 }
 assert.equal(C.cookStepTimerSuggestion({title:'Flatbread opwarmen',duration:'30–60 sec per kant'}).perSide,true);
 assert.equal(C.cookStepTimerSuggestion({title:'Rijst koken',duration:'volgens verpakking'}),null);
 assert.equal(C.cookStepTimerSuggestion({title:'Groenten snijden',duration:'5 min'}),null);
 assert.equal(C.cookStepTimerSuggestion({title:'Krieltjes roosteren',body:'Rooster 30–35 minuten tot goudbruin.'}).seconds,1800);
 assert.equal(C.cookStepTimerSuggestion({title:'Serveren',body:'Bewaar binnen 2 uur in de koelkast.'}),null);
});
test('Gelijktijdige timers lopen onafhankelijk, ook na een vertraagde tick',()=>{
 const first=C.actionSeconds(C.emptyTimer(),30,1000).timer;
 const second=C.actionSeconds(C.emptyTimer(),90,1000).timer;
 const entries=[{id:1,timer:first},{id:2,timer:second}];
 const next=C.tickTimers(entries,32000);
 assert.equal(next.completed,1);
 assert.equal(next.timers[0].timer.finished,true);
 assert.equal(next.timers[1].timer.remainingSec,59);
 assert.equal(C.tickTimers(next.timers,33000).completed,0);
 const extended=C.extendTimer(next.timers[0].timer,60,32000);
 assert.equal(extended.running,true);assert.equal(extended.endsAt,92000);
 const paused=C.actionSeconds(next.timers[1].timer,0,32000).timer;
 assert.equal(paused.running,false);
 assert.equal(C.extendTimer(paused,60,32000).running,false);
 assert.equal(C.actionSeconds(C.emptyTimer(),1,0).timer.durationSec,1);
 assert.equal(C.actionSeconds(C.emptyTimer(),14401,0).kind,'invalid');
});
test('Regressie: bekende gemiste timers in de actuele recepten',()=>{
 const recipes=require('../recepten.json');
 const views=recipes.flatMap(r=>[r,...(r.variants||[])]);
 const cases=[
  ['Arayes in de oven volledig garen',480],['Zalm in de oven garen',720],
  ['Curry zachtjes garen',720],['Currypasta fruiten',60],
  ['Aardappelschijfjes in de airfryer',1080],['Champignons apart bruinen',300],['Gehakt bruinen',300],
  ['Komkommer inleggen',600],['Krieltjes kruiden en roosteren',1800],
  ['Courgette afzonderlijk wokken',240],['Biersaus maken',900],
  ['Paneermeel weken en kruiden toevoegen',300],['Chocolade en boter smelten',180],
  ['Flatbreads opwarmen',30]
 ];
 for(const [title,seconds] of cases){
  const step=views.flatMap(v=>v.steps||[]).find(s=>s.title===title);
  assert.ok(step,title);assert.equal(C.cookStepTimerSuggestion(step)?.seconds,seconds,title);
 }
});

test('Elke bestaande bereidingsstap heeft expliciet beoordeelde timergegevens',()=>{
 const recipes=require('../recepten.json');
 for(const view of recipes.flatMap(r=>[r,...(r.variants||[])]))for(const step of view.steps){
  assert.ok(Array.isArray(step.timers),view.id+' '+step.title);
  assert.ok(step.timers.every(C.validTimerSpec),view.id+' '+step.title);
  assert.equal(new Set(step.timers.map(t=>t.label)).size,step.timers.length,step.title);
 }
});
test('Expliciete timers gaan voor op tekstherkenning en worden niet geschaald',()=>{
 const step={title:'Bakken',duration:'5 min',body:'100 g kip',timers:[]};
 assert.equal(C.cookStepTimerSuggestion(step),null);
 const timers=[{label:'Pasta',manual:true},{label:'Kip bakken',seconds:30,maxSeconds:45,perSide:true}];
 const view={servings:2,steps:[{...step,timers}]};
 const scaled=C.cookSteps(view,2,()=> '200 g kip')[0];
 assert.deepEqual(C.cookStepTimers(scaled),timers);
 assert.equal(C.cookStepTimerSuggestion(scaled).seconds,30);
 assert.equal(C.validTimerSpec({label:'Te lang',seconds:14401,maxSeconds:14401}),false);
 assert.equal(C.validTimerSpec({label:'Omgekeerd',seconds:60,maxSeconds:30}),false);
});
test('Timer-only wijzigingen laten kookvoortgang en samensteller-broncontrole intact',()=>{
 const M=require('../meal-composer.js');
 const recipe=require('../recepten.json').find(r=>r.id==='varkenshaas');
 const stripped=JSON.parse(JSON.stringify(recipe),(key,value)=>key==='timers'?undefined:value);
 assert.equal(C.cookBasis(recipe,2),C.cookBasis(stripped,2));
 assert.equal(M.fingerprint(recipe),M.fingerprint(stripped));
});
test('Deeltimers, verpakking en nachtrijs hebben een afzonderlijke betekenis',()=>{
 const recipes=require('../recepten.json');
 const step=(id,index)=>recipes.find(r=>r.id===id).steps[index-1];
 const cordon=step('klassieke-krokante-kip-cordon-bleu',5).timers;
 assert.deepEqual(cordon.map(t=>t.seconds),[180,480,120]);
 assert.equal(cordon[0].perSide,true);
 const hutspot=step('hutspot-rookworst-spek-gebakken-ui',2).timers;
 assert.deepEqual(hutspot.map(t=>t.seconds),[1200,360]);
 assert.equal(step('aziatische-rundergehakt-rijstbowl',1).timers[0].manual,true);
 assert.equal(step('stokbrood',4).timers[0].external,true);
 assert.equal(step('vlaamse-friet-kruidenzout-mayonaise',3).timers[0].perBatch,true);
 assert.equal(step('chocolade-lavacake-pure-chocolade',5).timers[0].seconds,540);
});

test('Timeroverzicht onderscheidt verlopen, actieve en gepauzeerde timers',()=>{
 const entry=(id,seconds)=>({id,timer:C.actionSeconds(C.emptyTimer(),seconds,1000).timer});
 const first=entry(1,30),second=entry(2,90),third=entry(3,60);
 const paused={...third,timer:C.actionSeconds(third.timer,0,2000).timer};
 const overview=C.timerOverview([second,first,paused],32000);
 assert.deepEqual(overview.finished.map(e=>e.id),[1]);
 assert.deepEqual(overview.running.map(e=>e.id),[2]);
 assert.deepEqual(overview.paused.map(e=>e.id),[3]);
 assert.equal(overview.next.id,2);
 assert.equal(C.unfinishedTimers([first,second,paused],32000).length,2);
 assert.equal(C.timerOverview([],0).next,null);
});
test('Herhaal een verlopen timer met de oorspronkelijke duur, onafhankelijk van verlengingen',()=>{
 const initial=C.actionSeconds(C.emptyTimer(),30,1000).timer;
 const ended=C.tick(initial,31000);
 const extended=C.extendTimer(ended,60,32000);
 const again=C.repeatTimer(C.tick(extended,92000),100000,30);
 assert.equal(again.durationSec,30);
 assert.equal(again.endsAt,130000);
 assert.equal(again.finished,false);
 assert.equal(C.repeatTimer(ended,100000).durationSec,30);
});

test('Geplande kookmomenten hebben eigen voortgangsleutels, recepten behouden notitiesleutel',()=>{
 assert.equal(C.sessionKey('arayes:klassiek',null),'arayes:klassiek');
 assert.notEqual(C.sessionKey('arayes:klassiek','2026-12-09'),C.sessionKey('arayes:klassiek','2026-12-10'));
 assert.notEqual(C.timerStorageKey('a','arayes:klassiek'),C.timerStorageKey('b','arayes:klassiek'));
});
test('Herstelde timers behouden absolute tijd, pauze en verlopen melding',()=>{
 const first=C.actionSeconds(C.emptyTimer(),30,1000).timer;
 const second=C.actionSeconds(C.emptyTimer(),60,1000).timer;
 const paused=C.actionSeconds(second,0,11000).timer;
 const entry=(id,timer)=>({id,step:0,label:'Bakken',perSide:false,perBatch:false,initialSeconds:timer.durationSec,timer});
 const record={version:1,key:'gepland:2026-12-09:arayes:klassiek',basis:'basis',savedAt:11000,timers:[entry(1,first),entry(2,paused)]};
 const out=C.restoreTimers(record,record.key,'basis',3,41000);
 assert.equal(out.completed,1);assert.equal(out.timers[0].timer.finished,true);assert.equal(out.timers[1].timer.remainingSec,50);assert.equal(out.timers[1].timer.running,false);
 assert.equal(C.restoreTimers(record,record.key,'other',3,41000),null);
 assert.equal(C.restoreTimers(record,'other','basis',3,41000),null);
 assert.equal(C.restoreTimers(record,record.key,'basis',3,90000000),null);
 assert.equal(C.restoreTimers({...record,timers:[entry(1,first),entry(1,paused)]},record.key,'basis',3,41000),null);
 assert.equal(C.restoreTimers({...record,timers:[{...entry(1,first),step:4}]},record.key,'basis',3,41000),null);
});

test('Alternatieve timermethoden onthouden de expliciete keuze en herstellen de gebruikte methode',()=>{
 const step={index:1,title:'Kip bereiden',timerAlternatives:true,timers:[
  {label:'Kip in airfryer',seconds:600,maxSeconds:840,perBatch:true},
  {label:'Kip in oven',seconds:900,maxSeconds:900,perBatch:true}
 ]};
 const oven={step:1,label:C.timerEntryLabel(step,step.timers[1]),id:2};
 assert.equal(oven.label,'Kip in oven (per ronde)');
 assert.equal(C.timerChoiceForStep(step,undefined,[]),0);
 assert.equal(C.timerChoiceForStep(step,1,[]),1);
 assert.equal(C.timerChoiceForStep(step,-1,[oven]),-1);
 assert.equal(C.timerChoiceForStep(step,undefined,[{...oven,step:0},oven]),1);
 assert.equal(C.timerChoiceForStep(step,undefined,[{...oven,step:0}]),0);
 assert.equal(C.timerChoiceForStep(step,0,[oven]),0);
 // Gewone deeltimers zijn geen alternatieve methoden.
 assert.equal(C.timerChoiceForStep({...step,timerAlternatives:false},1,[oven]),0);
 assert.equal(C.timerChoiceForStep({index:2,title:'Serveren',timers:[]},undefined,[oven]),-1);
 assert.equal(C.timerChoiceForStep({...step,timers:[{label:'Verpakking',manual:true},{label:'Kip in oven',seconds:900,maxSeconds:900}]},undefined,[]),0);
});
