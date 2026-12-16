'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../recipe-scaling.js');
const C=require('../recipe-cook-mode.js');
const r=require('../recepten.json').find(r=>r.id==='runderdoner-uit-de-oven');
test('Döner houdt dezelfde laagdikte, veilige kerntemperatuur en oventijd bij 1, 2 en 4 personen',()=>{
 assert.ok(r);
 const roll=r.steps.find(s=>s.title==='Dunne gehaktrollen maken');
 const oven=r.steps.find(s=>s.title==='Döner in de oven zetten');
 const check=r.steps.find(s=>s.title==='Gaarheid controleren en döner uitrollen');
 const crisp=r.steps.find(s=>s.title==='Flatbreads verwarmen en döner krokant bakken');
 for(const servings of [1,2,4]){
   const factor=servings/r.servings;
   assert.equal(S.ingredientQty(r.ingredients[0],factor),175*servings);
   assert.equal(S.ingredientQty(r.ingredients[29],factor),servings);
   assert.match(S.renderStep(r,roll,factor),/3–4 mm dik/);
   assert.match(S.renderStep(r,check,factor),/72 °C/);
   assert.match(S.renderStep(r,crisp,factor),new RegExp(servings+' grote flatbread'));
   assert.equal(oven.timers[0].seconds,1200);
 }
 assert.ok(r.steps.indexOf(oven)<r.steps.findIndex(s=>s.title==='Salade en saus maken tijdens het ovenbakken'));
 assert.ok(r.steps.indexOf(check)<r.steps.indexOf(crisp));
 for(const step of r.steps){
   assert.deepEqual(S.validateStep(r,step),[]);
   assert.ok(step.timers.every(C.validTimerSpec),step.title);
 }
});
