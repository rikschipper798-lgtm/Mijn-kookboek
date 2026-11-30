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
