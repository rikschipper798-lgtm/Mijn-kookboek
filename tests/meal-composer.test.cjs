'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve,combinationId:makeId,partsFor,validateCatalog,fingerprint}=require('../meal-composer');
const {renderStep,validateStep}=require('../recipe-scaling');
const catalog=require('../recepten.json');
const parts=partsFor(catalog);
const combinationId=(keys,divide=false,method='auto',recipes=catalog)=>makeId(keys,divide,method,recipes);

test('Bestaande combinaties en alle paren van onderdelen openen en schalen',()=>{
 const original=parts.slice(0,5);
 const selections=[];
 for(let mask=1;mask<2**original.length;mask++)selections.push(original.filter((part,i)=>mask&(1<<i)));
 for(const [i,part] of parts.entries()){
  selections.push([part]);
  for(const other of parts.slice(i+1))selections.push([part,other]);
 }
 for(const chosen of selections){
  const id=combinationId(chosen.map(part=>part.key));
  const meal=resolve(id,catalog);
  if(chosen.filter(part=>part.type==='main').length>1){assert.equal(meal,null);continue;}
  assert.equal(meal.id,id);
  assert.ok(meal.ingredients.length);
  for(const step of meal.steps){
   assert.deepEqual(validateStep(meal,step),[],id+' / '+step.title);
   assert.ok(renderStep(meal,step,2));
  }
 }
});
test('Kipschnitzel, bonen en rösti combineren zonder vis en met de juiste porties',()=>{
 const meal=resolve('combi-schnitzel-bonen-rosti',catalog);
 assert.equal(meal.steps[0].title,'Rösti · AH-rösti bereiden');
 const steps=meal.steps.map(step=>renderStep(meal,step,2)).join(' ');
 assert.match(steps,/800 g sperziebonen/);
 assert.match(steps,/650 g kant-en-klare AH-rösti/);
 assert.doesNotMatch(steps,/pangasius|\bvis\b/i);
 assert.ok(!meal.ingredients.some(item=>item.name.includes('Pangasius')));
 for(const id of ['combi-','combi-bonen-bonen','combi-onbekend','combi-rosti-bonen'])assert.equal(resolve(id,catalog),null);
});

test('Runderburger met salade, pasta en yoghurtsaus levert alleen de gekozen bereidingen',()=>{
 const meal=resolve(combinationId(['burger','salade','pasta','yoghurtsaus']),catalog);
 const names=meal.ingredients.map(i=>i.name);
 assert.ok(names.includes('Rundergehakt')&&names.includes('IJsbergsla')&&names.includes('Griekse yoghurt (naturel)'));
 assert.ok(!names.includes('Hamburgerbroodjes')&&!names.includes('Cheddar'));
 const pasta=meal.steps.find(s=>s.title.startsWith('Pasta al dente'));
 assert.match(renderStep(meal,pasta,2),/360 g pasta/);
 assert.doesNotMatch(pasta.body+pasta.duration,/zalm|saus|pastakookwater/i);
});

test('De volledige zalmmaaltijd volgt het bronrecept en schaalt de oorspronkelijke stappen',()=>{
 const meal=resolve('combi-zalm-wortels-friet',catalog);
 const source=catalog.find(r=>r.id==='zalm');
 assert.deepEqual(meal.steps.map(s=>renderStep(meal,s,2)),source.steps.map(s=>renderStep(source,s,2)));
 assert.deepEqual(meal.steps.map(s=>s.title),source.steps.map(s=>s.title));
 for(const step of meal.steps)assert.deepEqual(validateStep(meal,step),[]);
});
test('Bij gyros met flatbread staan de koude bereidingen eerst en het opwarmen van brood als laatste',()=>{
 const meal=resolve(combinationId(['gyros','flatbread','salade','yoghurtsaus']),catalog);
 const names=meal.steps.map(s=>s.title.split(' · ')[0]);
 assert.ok(names.indexOf('Knoflook-yoghurtsaus met dille')<names.indexOf('Krokante kipgyros'));
 assert.ok(names.indexOf('Frisse salade met tomaat, komkommer en rode ui')<names.indexOf('Krokante kipgyros'));
 assert.ok(names.indexOf('Krokante kipgyros')<names.indexOf('Warm flatbread'));
});

test('Verdelen schaalt alleen de gekozen groenten en houdt oude combinaties intact',()=>{
 const keys=['schnitzel','bonen','wortels','rosti'];
 const whole=resolve(combinationId(keys),catalog);
 const split=resolve(combinationId(keys,true),catalog);
 assert.notEqual(whole.id,split.id);
 assert.equal(combinationId(['bonen'],true),'combi-bonen');
 assert.equal(resolve('combi-bonen-groenteverdeeld',catalog),null);
 for(const [index,item] of split.ingredients.entries()){
  const original=whole.ingredients[index];
  const vegetable=['Sperziebonen met citroen-knoflookboter','Honingwortels met citroen'].includes(item.group);
  assert.equal(item.qty,vegetable&&typeof original.qty==='number'?original.qty/2:original.qty);
 }
 const steps=mult=>split.steps.map(s=>renderStep(split,s,mult)).join(' ');
 assert.match(steps(1),/200 g sperziebonen/);
 assert.match(steps(1),/200 g wortels/);
 assert.match(steps(1),/5 g boter/);
 assert.match(steps(2),/400 g wortels/);
 for(const n of [2,3,4]){
  const veggies=parts.filter(p=>p.type==='veg').slice(0,n);
  const meal=resolve(combinationId(veggies.map(p=>p.key),true),catalog);
  for(const step of meal.steps)for(const mult of [.5,1,2])assert.ok(renderStep(meal,step,mult));
  assert.equal(meal.ingredients.find(i=>i.name==='Sperziebonen').qty,400/n);
 }
});

test('Voedingswaarden per onderdeel komen uit de bijbehorende ingredientregels van de audit',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const dir=path.join(__dirname,'../docs');
 const audits=fs.readdirSync(dir).filter(name=>name.startsWith('voedingswaarden-')&&name.endsWith('.json')).map(name=>require(path.join(dir,name)));
 const keys=['kcal','proteinG','carbsG','fatG','fiberG'];
 for(const part of parts.filter(p=>p.auditedNutrition)){
  const audit=audits.find(a=>a.recipes[part.source]);
  const source=catalog.find(r=>r.id===part.source);
  const meal=resolve(combinationId([part.key]),catalog);
  const selected=new Set(meal.ingredients.map(i=>i.name));
  const indices=source.ingredients.map(i=>selected.has(i.name)&&(!part.group||i.group===part.group)&&(!part.groups||part.groups.includes(i.group)));
  for(const key of keys){
   let total=0;
   for(const row of audit.recipes[part.source].rows){
    if(!row.indices.some(i=>indices[i]))continue;
    assert.ok(row.indices.every(i=>indices[i]));
    const ref=audit.sources[row.source];
    total+=ref.values[key]*row.grams/ref.grams;
   }
   assert.equal(meal.nutrition[key],key==='kcal'?Math.round(total/5)*5:Math.round(total*10)/10,part.key+' '+key);
  }
 }
});

test('Ovenconflict wordt gepland en verdwijnt na wisselen van groente',()=>{
 const meal=resolve(combinationId(['zalm','traybake','friet']),catalog);
 assert.match(meal.equipment.messages.join(' '),/210 °C.*190 °C.*friet/);
 const finish=meal.steps.findIndex(s=>s.title.includes('Fris afwerken'));
 assert.ok(finish>=0&&finish<meal.steps.findIndex(s=>s.body.includes('Verlaag de oven naar 190')));
 assert.equal(meal.plannedMinutes,null);
 const swapped=resolve(combinationId(['zalm','wortels','friet']),catalog);
 assert.deepEqual(swapped.equipment.messages,[]);
 assert.equal(swapped.plannedMinutes,35);
});
test('Rösti onthoudt de apparaatkeuze en combineert met verdeelde groente en bestaande links',()=>{
 const keys=['rosti','bonen','traybake'];
 const automatic=resolve(combinationId(keys,true),catalog);
 assert.equal(automatic.equipment.rosti,'airfryer');
 assert.deepEqual(automatic.equipment.messages,[]);
 const oven=resolve(combinationId(keys,true,'oven'),catalog);
 assert.ok(oven.divideVegetables);
 assert.match(oven.equipment.messages[0],/verpakking/);
 assert.match(oven.steps.find(s=>s.title.startsWith('Rösti')).body,/Verwarm de oven/);
 const crowded=resolve(combinationId(['rosti','friet'],false,'airfryer'),catalog);
 assert.match(crowded.equipment.messages[0],/twee rondes/);
 assert.deepEqual(resolve(combinationId(['rosti','friet']),catalog).equipment.messages,[]);
 assert.equal(resolve('combi-zalm-oven',catalog),null);
});


test('Tijdsindicatie onderscheidt bronrecept, verpakking, planning en porties',()=>{
 const {timeEstimate}=require('../meal-composer');
 const salmon=resolve('combi-zalm-wortels-friet',catalog);
 assert.deepEqual(timeEstimate(salmon,2),{minutes:35,reason:'bronrecept'});
 for(const n of [1,3,4,10])assert.deepEqual(timeEstimate(salmon,n),{minutes:null,reason:'porties'});
 const fish='combi-pangasius-bonen-rosti';
 for(const id of [fish,fish+'-oven']){
  const meal=resolve(id,catalog);
  assert.equal(meal.equipment.rosti,'oven');
  assert.deepEqual(timeEstimate(meal,2),{minutes:35,reason:'bronrecept'});
 }
 const alternate=resolve(fish+'-airfryer',catalog);
 assert.equal(alternate.plannedMinutes,null);
 assert.deepEqual(timeEstimate(alternate,2),{minutes:null,reason:'apparatuur'});
 for(const keys of [['schnitzel','bonen','rosti'],['zalm','traybake','friet'],['zalm','wortels','friet','yoghurtsaus']]){
  const id=combinationId(keys);
  const meal=resolve(id,catalog);
  assert.ok(meal,'geldige combinatie moet openen: '+id);
  if(keys.includes('rosti')||keys.includes('traybake')||keys.includes('friet'))assert.equal(meal.plannedMinutes,null,id);
  assert.ok(['verpakking','apparatuur'].includes(timeEstimate(meal,2).reason)||timeEstimate(meal,2).reason==='planning');
 }
 const noTime=catalog.map(r=>r.id==='zalm'?{...r,minutes:null}:r);
 assert.equal(resolve(salmon.id,noTime).plannedMinutes,null);
});

test('Nieuw onderdeel komt uit de catalogus, met bestaande stabiele combinatiecodes',()=>{
 assert.deepEqual(validateCatalog(catalog),[]);
 const p=parts.find(p=>p.key==='courgetterbak');
 assert.ok(p&&p.type==='veg');
 const id=combinationId(['schnitzel','courgetterbak','rosti']);
 assert.equal(id,'combi-schnitzel-rosti-courgetterbak');
 const meal=resolve(id,catalog);
 assert.ok(meal);
 assert.equal(meal.ingredients.find(i=>i.name==='Courgette').qty,250);
 assert.ok(meal.nutrition&&meal.nutrition.kcal>0);
 assert.equal(meal.nutritionNote,undefined);
 assert.ok(meal.steps.some(s=>s.title.includes('Courgette goudbruin bakken')));
 assert.equal(meal.sourceVersions[p.source],catalog.find(r=>r.id===p.source).version);
 for(const step of meal.steps)assert.deepEqual(validateStep(meal,step),[]);
 const divided=resolve(combinationId(['bonen','courgetterbak'],true),catalog);
 assert.equal(divided.ingredients.find(i=>i.name==='Courgette').qty,125);
 assert.ok(divided.nutrition&&divided.nutrition.kcal>0);
 assert.equal(divided.nutrition.kcal,Math.round((parts.find(p=>p.key==='bonen').nutrition.kcal+p.nutrition.kcal)/2/5)*5);
 const source=catalog.find(r=>r.id===p.source);
 const extra={...source,id:'nieuw-groentegerecht',composerParts:[{...source.composerParts[0],key:'nieuwgroente',order:100}]};
 const expanded=[...catalog,extra];
 assert.deepEqual(validateCatalog(expanded),[]);
 assert.ok(partsFor(expanded).some(p=>p.key==='nieuwgroente'));
 assert.ok(resolve(combinationId(['nieuwgroente'],false,'auto',expanded),expanded));
});
test('Volledige onderdelen volgen gewijzigde bronhoeveelheden, stappen, voeding en versie',()=>{
 const source=catalog.find(r=>r.id==='gekruide-kipschnitzel');
 const original=resolve('combi-schnitzel',catalog);
 const updated={...source,version:source.version+1,ingredients:source.ingredients.map((i,n)=>n===0?{...i,qty:i.qty+20}:i),
  steps:source.steps.map((s,n)=>n===0?{...s,title:'Kip voorbereiden'}:s),nutrition:{...source.nutrition,kcal:500}};
 const data=catalog.map(r=>r===source?updated:r);
 const meal=resolve('combi-schnitzel',data);
 assert.equal(meal.ingredients[0].qty,original.ingredients[0].qty+20);
 assert.equal(meal.nutrition.kcal,500);
 assert.match(meal.steps[0].title,/Kip voorbereiden/);
 assert.equal(meal.version,original.version+1);
});
test('Geselecteerd onderdeel met gewijzigde bron faalt veilig tot herbeoordeling',()=>{
 const source=catalog.find(r=>r.id==='zalm');
 const changed={...source,steps:source.steps.map((s,n)=>n===1?{...s,body:s.body+' Controleer.'}:s)};
 const data=catalog.map(r=>r===source?changed:r);
 assert.ok(validateCatalog(data).some(e=>e.includes('bron gewijzigd')));
 assert.equal(resolve('combi-zalm-wortels-friet',data),null);
 assert.notEqual(fingerprint(source),fingerprint(changed));
 const photoOnly={...source,version:source.version+1,image:'images/andere.webp'};
 assert.equal(fingerprint(source),fingerprint(photoOnly));
 assert.ok(resolve('combi-zalm-wortels-friet',catalog.map(r=>r===source?photoOnly:r)));
});
test('Ongeldige metadata en dubbele onderdeelcodes worden geweigerd',()=>{
 const source=catalog.find(r=>r.id==='roerbak-courgette-paprika-rode-ui-citroen');
 const data=[...catalog,{...source,id:'extra',composerParts:[{...source.composerParts[0],type:'onbekend'}]}];
 assert.ok(validateCatalog(data).some(e=>e.includes('dubbele onderdeelcode')));
 assert.ok(validateCatalog(data).some(e=>e.includes('categorie')));
});

test('Geïntegreerde planning geeft tijdsbandbreedte en reserveert actieve aandacht en apparaten',()=>{
 const {timeEstimate,planningView}=require('../meal-composer');
 const meal=resolve(combinationId(['schnitzel','courgetterbak','yoghurtsaus']),catalog);
 const estimate=timeEstimate(meal,2);
 assert.equal(estimate.reason,'planning');
 assert.ok(estimate.min>0&&estimate.max>=estimate.min);
 assert.equal(estimate.minutes,estimate.max);
 const tasks=meal.planning.tasks;
 assert.deepEqual(tasks.map(t=>t.title),meal.steps.map(s=>s.title));
 assert.ok(meal.planning.shared.some(p=>p.resource==='koekenpan'));
 const pans=tasks.filter(t=>t.resource==='koekenpan').sort((a,b)=>a.start-b.start);
 for(let i=1;i<pans.length;i++)assert.ok(pans[i-1].end<=pans[i].start);
 for(const key of meal.partKeys){
  const ordered=tasks.filter(t=>t.key===key).sort((a,b)=>a.position-b.position);
  for(let i=1;i<ordered.length;i++){
   if(ordered[i-1].overlapNext){assert.ok(ordered[i-1].start<=ordered[i].start);assert.ok(ordered[i-1].end<=ordered[i+1].start);}
   else assert.ok(ordered[i-1].end<=ordered[i].start);
   if(ordered[i-1].position>=ordered[i-1].finishFrom)assert.equal(ordered[i-1].end,ordered[i].start);
  }
 }
 assert.equal(timeEstimate(meal,4).minutes,null);
 assert.ok(planningView(meal,4).phases.every(p=>!p.when.startsWith('Na ca.')));
});
test('Ovenwachttijd kan overlappen, maar verpakkingstijden worden niet verzonnen',()=>{
 const {timeEstimate}=require('../meal-composer');
 const meal=resolve(combinationId(['traybake','yoghurtsaus']),catalog);
 assert.equal(meal.planning.kind,'planning');
 assert.ok(meal.planning.tasks.some(a=>a.mode==='wait'&&meal.planning.tasks.some(b=>b.mode==='active'&&a.start<b.start&&b.end<a.end)));
 const rice=resolve(combinationId(['schnitzel','rijst','courgetterbak']),catalog);
 assert.equal(timeEstimate(rice,2).reason,'verpakking');
 assert.equal(timeEstimate(rice,2).minutes,null);
 assert.ok(rice.planning.notes.some(n=>n.includes('verpakking')));
});
test('Gewijzigde bron met verouderd tijdsprofiel levert geen schijnprecisie',()=>{
 const source=catalog.find(r=>r.id==='roerbak-courgette-paprika-rode-ui-citroen');
 const changed={...source,steps:source.steps.map((s,i)=>i===0?{...s,body:s.body+' Extra voorbereiding.'}:s)};
 const data=catalog.map(r=>r===source?changed:r);
 const meal=resolve('combi-courgetterbak',data);
 assert.equal(meal.planning.kind,'profiel');
 assert.equal(meal.plannedMinutes,null);
});

test('Timercontext volgt alle enkelvoudige, dubbele en drievoudige maaltijdcombinaties, apparaten en groenteverdeling',()=>{
 const C=require('../recipe-cook-mode.js');
 const selections=[];
 for(let i=0;i<parts.length;i++){
  selections.push([parts[i]]);
  for(let j=i+1;j<parts.length;j++){
   selections.push([parts[i],parts[j]]);
   for(let k=j+1;k<parts.length;k++)selections.push([parts[i],parts[j],parts[k]]);
  }
 }
 const extras=parts.filter(p=>p.type!=='main');
 for(const main of parts.filter(p=>p.type==='main'))selections.push([main,...extras]);
 selections.push(extras);
 let count=0;
 for(const chosen of selections){
  if(chosen.filter(p=>p.type==='main').length>1)continue;
  for(const divide of chosen.filter(p=>p.type==='veg').length>1?[false,true]:[false])
   for(const method of chosen.some(p=>p.key==='rosti')?['auto','oven','airfryer']:['auto']){
    const id=combinationId(chosen.map(p=>p.key),divide,method),meal=resolve(id,catalog);
    assert.ok(meal,id);
    assert.equal(meal.timerContexts.length,meal.steps.length,id);
    for(const [i,step] of meal.steps.entries()){
     const context=meal.timerContexts[i];
     assert.ok(context&&chosen.some(p=>p.key===context.key),id+' / '+step.title);
     assert.ok(Array.isArray(step.timers)&&step.timers.every(C.validTimerSpec),id+' / '+step.title);
     if(context.key==='rosti')assert.equal(context.resource,meal.equipment.rosti,id);
     if(context.mode==='package')assert.ok(step.timers.length,id);
    }
    if(meal.planning.kind==='planning')assert.ok(meal.planning.tasks.every((t,i)=>t.key===meal.timerContexts[i].key),id);
    const scaled=C.cookSteps(meal,2,(r,s,m)=>renderStep(r,s,m));
    assert.deepEqual(scaled.map(s=>s.timers),meal.steps.map(s=>s.timers),id);
    assert.deepEqual(scaled.map(s=>s.timerContext),meal.timerContexts,id);
    count++;
   }
 }
 assert.ok(count>=1000);
});
test('Samengestelde timers volgen bronhandelingen, inclusief verpakking, aparte pan en rust buiten oven',()=>{
 const C=require('../recipe-cook-mode.js');
 const pasta=resolve('combi-pasta',catalog);
 assert.deepEqual(pasta.steps[0].timers,[{label:'Pasta',manual:true}]);
 const fish=resolve('combi-pangasius-bonen-rosti-airfryer',catalog);
 assert.equal(fish.timerContexts[0].resource,'airfryer');
 assert.equal(fish.timerContexts[5].resource,'tweede koekenpan');
 const separate=resolve('combi-bonen',catalog);
 assert.equal(separate.timerContexts[1].resource,'kookpan');
 const full=resolve('combi-zalm-wortels-friet',catalog);
 assert.deepEqual(full.steps.map(s=>s.timers),catalog.find(r=>r.id==='zalm').steps.map(s=>s.timers));
 const steps=C.cookSteps(full,1,(r,s)=>s.body);
 assert.equal(C.timerEntryContext(steps[4],steps[4].timers[0]).resource,'oven');
 assert.equal(C.timerEntryContext(steps[4],steps[4].timers[1]).resource,null);
 const oven=resolve(combinationId(['traybake','zalm']),catalog);
 assert.ok(oven.steps.findIndex(s=>s.title.includes('Fris afwerken'))<oven.steps.findIndex(s=>s.body.includes('Verlaag de oven naar 190')));
 const shared=resolve(combinationId(['rosti','friet'],false,'airfryer'),catalog);
 assert.equal(shared.timerContexts[0].resource,'airfryer');
 assert.equal(shared.timerContexts[1].resource,'airfryer');
 assert.match(shared.steps[1].body,/Haal eerst de gare rösti uit de airfryer/);
});
test('Apparaatwaarschuwing gebruikt werkelijke timerstatus, niet de theoretische planning',()=>{
 const C=require('../recipe-cook-mode.js');
 const step={index:1,timerContext:{key:'friet',resource:'airfryer'}};
 const entry={id:1,step:0,context:{key:'rosti',resource:'airfryer'},timer:C.actionSeconds(C.emptyTimer(),60,1000).timer};
 const other={...entry,id:2,context:{key:'zalm',resource:'oven'}};
 const sameStep={...entry,id:3,step:1};
 assert.deepEqual(C.timerResourceConflicts([entry,other,sameStep],step,1000),[entry]);
 assert.deepEqual(C.timerResourceConflicts([entry],step,61000),[]);
 const paused={...entry,timer:C.actionSeconds(entry.timer,0,2000).timer};
 assert.deepEqual(C.timerResourceConflicts([paused],step,100000),[paused]);
 assert.deepEqual(C.timerResourceConflicts([entry],{index:1},1000),[]);
});


test('Gehaktballen met sperziebonen en rösti: bewaakte panplanning en voedingswaarden',()=>{
 const meal=resolve(combinationId(['gehaktballen','bonen','rosti']),catalog);
 assert.ok(meal);
 assert.ok(meal.nutrition.kcal>420);
 const part=parts.find(p=>p.key==='gehaktballen');
 assert.equal(part.planning.tasks[3].mode,'wait');
 assert.equal(part.planning.tasks[3].checkEvery,3);
 assert.equal(part.planning.tasks[3].resource,'koekenpan');
 assert.equal(part.planning.tasks[3].min,10);
 assert.equal(part.planning.tasks[3].max,12);
 assert.ok(meal.steps.some(s=>s.body.includes('71 °C')));
 for(const step of meal.steps)assert.deepEqual(validateStep(meal,step),[]);
});

test('Gehaktballen: controle-intervallen, panconflict en rust buiten de pan',()=>{
 const C=require('../recipe-cook-mode'),{timeEstimate,planningView}=require('../meal-composer');
 const meal=resolve(combinationId(['gehaktballen','courgetterbak','yoghurtsaus']),catalog);
 assert.equal(meal.planning.kind,'planning');
 assert.ok(meal.planning.shared.some(p=>p.resource==='koekenpan'));
 const tasks=meal.planning.tasks;
 const simmer=tasks.find(t=>t.key==='gehaktballen'&&t.position===3);
 const rest=tasks.find(t=>t.key==='gehaktballen'&&t.position===4);
 assert.equal(simmer.checkEvery,3);
 assert.equal(simmer.resource,'koekenpan');
 assert.equal(rest.resource,null);
 assert.equal(rest.start,simmer.end);
 for(const other of tasks.filter(t=>t.key!=='gehaktballen')){
  if(other.resource==='koekenpan')assert.ok(other.end<=simmer.start||other.start>=simmer.end);
  if(other.mode==='active'){
   const checks=[simmer.start,simmer.end-1];
   for(let minute=simmer.start+3;minute<simmer.end;minute+=3)checks.push(minute);
   for(const minute of checks)assert.ok(other.end<=minute||other.start>=minute+1,other.title+' botst met keren');
  }
 }
 assert.ok(meal.planning.phases.some(p=>p.action.includes('controleer elke 3 min')));
 const steps=C.cookSteps(meal,1,renderStep);
 const restStep=steps.find(s=>s.title.includes('Kort rusten'));
 assert.equal(C.timerEntryContext(restStep,restStep.timers[0]).resource,null);
 const cookStep=steps.find(s=>s.title.includes('Zachtjes garen'));
 assert.equal(C.timerEntryContext(cookStep,cookStep.timers[0]).resource,'koekenpan');
 assert.equal(timeEstimate(meal,6).minutes,null);
 assert.ok(planningView(meal,6).notes.some(n=>n.includes('extra rondes')));
 // Bij onbekende verpakkingstijd blijft de courgetterbak vóór het vlees.
 const relative=resolve(combinationId(['gehaktballen','courgetterbak','rosti']),catalog);
 assert.equal(relative.plannedMinutes,null);
 assert.ok(relative.steps.findIndex(s=>s.title.includes('Fris afwerken'))<relative.steps.findIndex(s=>s.title.includes('Gehaktballen aanbraden')));
 const source=catalog.find(r=>r.id==='kruidige-gehaktballen');
 const changed=JSON.parse(JSON.stringify(source));
 changed.composerParts[0].planning.tasks[3].checkEvery=0;
 assert.ok(validateCatalog(catalog.map(r=>r===source?changed:r)).some(e=>e.includes('controle-interval')));
});
