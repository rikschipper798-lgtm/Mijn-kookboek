'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../recepten.json').find(x=>x.id==='speklappen-airfryer');
const {profile}=require('../ingredients.js');
const {renderStep}=require('../recipe-scaling.js');
const {fingerprint}=require('../meal-composer.js');

test('Speklappen behouden dikte en baktemperatuur bij andere porties',()=>{
  assert.equal(r.ingredients[0].qty/r.servings,160);
  assert.equal(r.ingredients[4].name,'Fijn paneermeel');
  assert.equal(profile(r.ingredients[0]).base,'g');
  for(const item of r.ingredients.slice(7))assert.equal(profile(item).base,'ml');
  for(const factor of [0.5,2]){
    const steps=r.steps.map(s=>renderStep(r,s,factor));
    assert.match(steps[0],/150–175 g.*8–10 mm/);
    assert.match(steps[3],/165 °C/);
    assert.match(steps[5],/195 °C/);
  }
});
test('Speklappen plannen beide kanten en de korte afbakfase',()=>{
  assert.deepEqual(r.steps.flatMap(s=>s.timers.map(t=>t.seconds)),[600,300,480,420,120,120]);
  assert.equal(r.composerParts[0].planning.basis,fingerprint(r));
  assert.equal(r.composerParts[0].type,'main');
  assert.equal(r.nutrition.kcal,require('../docs/voedingswaarden-speklappen-airfryer.json').recipes[r.id].values.kcal);
});
