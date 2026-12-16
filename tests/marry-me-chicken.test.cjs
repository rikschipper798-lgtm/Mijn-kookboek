'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../recipe-scaling.js');
const C=require('../recipe-cook-mode.js');
const I=require('../ingredients.js');
const r=require('../recepten.json').find(r=>r.id==='marry-me-chicken-pasta-courgette-cherrytomaten');
test('Marry Me Chicken: porties, groenten, kerntemperatuur, timers en planning',()=>{
  assert.ok(r);
  assert.equal(r.servings,2);
  assert.ok(!r.ingredients.some(i=>/spinazie/i.test(i.name)));
  for(const n of [1,2,4,6]){
    const f=n/r.servings;
    assert.equal(S.ingredientQty(r.ingredients[0],f),150*n);
    assert.equal(S.ingredientQty(r.ingredients[8],f),100*n);
    assert.equal(S.ingredientQty(r.ingredients[9],f),75*n);
    assert.equal(S.ingredientQty(r.ingredients[10],f),75*n);
    assert.match(S.renderStep(r,r.steps[1],f),/75 °C/);
    assert.match(S.renderStep(r,r.steps[2],f),new RegExp((75*n)+' g courgette'));
    assert.match(S.renderStep(r,r.steps[3],f),new RegExp((75*n)+' ml pastawater'));
    assert.match(S.renderStep(r,r.steps[5],f),new RegExp((75*n)+' ml kippenbouillon'));
  }
  assert.ok(r.steps[1].timers.every(t=>t.perBatch));
  assert.ok(r.steps[2].timers[0].perBatch);
  assert.match(r.steps[3].duration,/parallel/);
  for(const step of r.steps){
    assert.deepEqual(S.validateStep(r,step),[]);
    assert.ok(step.timers.every(C.validTimerSpec),step.title);
  }
  for(const i of r.ingredients)assert.ok(I.registeredName(i.name),i.name);
  assert.equal(I.profile(r.ingredients[14]),null,'potolie is geen aparte boodschap');
  assert.equal(I.canonical(r.ingredients[3].name),I.canonical(r.ingredients[19].name));
});
test('Voedingswaardenschatting sluit aan op alle receptingrediënten',()=>{
 const d=require('../docs/voedingswaarden-snelle-maaltijden.json');
 const a=d.recipes[r.id];
 assert.deepEqual(a.ingredients,r.ingredients.map(({name,qty,unit})=>({name,qty,unit})));
 assert.deepEqual([...a.rows,...a.excluded].flatMap(x=>x.indices).sort((a,b)=>a-b),r.ingredients.map((_,i)=>i));
 for(const k of ['kcal','proteinG','carbsG','fatG','fiberG']){
  const sum=a.rows.reduce((s,x)=>s+d.sources[x.source].values[k]*x.grams/d.sources[x.source].grams,0);
  assert.equal(r.nutrition[k],k==='kcal'?Math.round(sum/5)*5:Math.round(sum*10)/10);
 }
});
