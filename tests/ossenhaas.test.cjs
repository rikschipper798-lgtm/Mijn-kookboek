'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../recepten.json').find(x=>x.id==='ossenhaas-knoflook-kruidenboter');
const I=require('../ingredients.js');
const {renderStep}=require('../recipe-scaling.js');
const {fingerprint}=require('../meal-composer.js');

test('Ossenhaas schaalt boter en vlees, met vaste dikte, kerntemperatuur en rusttijd',()=>{
  const [meat]=r.ingredients;
  assert.equal(I.profile(meat).base,'g');
  assert.equal(meat.qty/r.servings,150);
  const butter=r.ingredients.filter(i=>I.canonical(i.name)==='ongezouten roomboter');
  assert.equal(butter.reduce((sum,i)=>sum+i.qty,0),40);
  assert.deepEqual(I.profile(butter[0]),I.profile(butter[1]));
  for(const factor of [0.5,2]){
    const steps=r.steps.map(s=>renderStep(r,s,factor));
    for(const i of [0,3])assert.ok(steps[i].includes(20*factor+' g'));
    assert.match(steps[1],/150 g.*3–4 cm/);
    assert.match(steps[4],/51–52 °C/);
  }
  assert.equal(r.steps.at(-1).timers[0].seconds,r.restMinutes*60);
  assert.equal(r.composerParts[0].planning.basis,fingerprint(r));
});
