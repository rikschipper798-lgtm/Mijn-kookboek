'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve,combinationId,parts}=require('../meal-composer');
const {renderStep,validateStep}=require('../recipe-scaling');
const catalog=require('../recepten.json');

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
 assert.deepEqual(meal.steps.map(s=>s.title.split(' · ')[0]),[
  'Knoflook-yoghurtsaus met dille','Frisse salade met tomaat, komkommer en rode ui','Krokante kipgyros','Warm flatbread'
 ]);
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
 for(const part of parts){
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


test('Tijdsindicatie vereist dezelfde complete combinatie, apparatuur en twee porties',()=>{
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
  assert.equal(meal.plannedMinutes,null,id);
  assert.deepEqual(timeEstimate(meal,2),{minutes:null,reason:'combinatie'});
 }
 const noTime=catalog.map(r=>r.id==='zalm'?{...r,minutes:null}:r);
 assert.equal(resolve(salmon.id,noTime).plannedMinutes,null);
});
