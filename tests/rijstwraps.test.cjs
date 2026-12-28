'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../recepten.json').find(x=>x.id==='rijstwraps');
const I=require('../ingredients.js');
const {renderStep}=require('../recipe-scaling.js');
const {fingerprint}=require('../meal-composer.js');

test('Rijstwraps schalen droog gewicht, gekookt gewicht en water zonder de diameter te wijzigen',()=>{
  assert.equal(I.profile(r.ingredients[0]).base,'g');
  assert.equal(r.ingredients[0].qty/r.servings,50);
  assert.deepEqual(I.profile(r.ingredients[4]),I.profile(r.ingredients[8]));
  for(const factor of [0.5,2]){
    const steps=r.steps.map(s=>renderStep(r,s,factor));
    assert.ok(steps[0].includes(250*factor+' g gekookte rijst'));
    assert.ok(steps[1].includes(60*factor+' ml'));
    assert.ok(steps[2].includes(100*factor+' ml'));
    assert.ok(steps[3].includes(4*factor+' gelijke porties'));
    assert.match(steps[3],/18 cm/);
  }
});
test('Rijstwraps plannen rusttijd en twee bakzijden per wrap',()=>{
  assert.deepEqual(r.steps.flatMap(s=>s.timers.map(t=>t.seconds)),[300,60,300,120,60,180]);
  assert.equal(r.composerParts[0].planning.basis,fingerprint(r));
  assert.equal(r.composerParts[0].type,'side');
});
