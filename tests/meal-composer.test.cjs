'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve,combinationId,parts}=require('../meal-composer');
const {renderStep,validateStep}=require('../recipe-scaling');
const catalog=require('../recepten.json');

test('Elke geldige combinatie kan zelfstandig worden geopend en geschaald',()=>{
 for(let mask=1;mask<2**parts.length;mask++){
  const chosen=parts.filter((part,i)=>mask&(1<<i));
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
