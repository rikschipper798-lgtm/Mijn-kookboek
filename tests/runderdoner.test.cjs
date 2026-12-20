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
   assert.equal(S.ingredientQty(r.ingredients.find(i=>i.name==='Grote flatbreads'),factor),servings);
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

test('Döner gebruikt exact de knoflooksaus van de kipshawarmawraps, geschaald zonder roosterstap',()=>{
 const I=require('../ingredients.js'),shawarma=require('../recepten.json').find(x=>x.id==='shawarma');
 const sauce=r.ingredients.filter(i=>i.group==='Knoflooksaus');
 assert.deepEqual(sauce,shawarma.ingredients.filter(i=>i.group==='Knoflooksaus'));
 assert.ok(sauce.every(i=>I.registeredName(i.name)));
 assert.equal(r.steps[0].timers.length,0);
 assert.doesNotMatch(r.steps.map(s=>s.title+' '+s.body).join(' '),/knoflook roosteren|knoflookpakket|geroosterde knoflook/);
 const mix=r.steps.find(s=>s.title==='Salade en saus maken tijdens het ovenbakken');
 for(const [servings,mayo,yogurt] of [[1,'1 el mayonaise','1½ el Griekse yoghurt'],[2,'2 el mayonaise','3 el Griekse yoghurt'],[4,'4 el mayonaise','6 el Griekse yoghurt']]){
  const body=S.renderStep(r,mix,servings/2);
  assert.ok(body.includes(mayo),body);
  assert.ok(body.includes(yogurt),body);
 }
 assert.equal(r.ingredients.filter(i=>i.name==='Knoflook').reduce((n,i)=>n+i.qty,0),3);
 assert.equal(r.ingredients.filter(i=>i.name==='Olijfolie').reduce((n,i)=>n+i.qty,0),1);
});

test('Döner koopt alleen de ingrediënten van de actuele saus en toont de nieuwe illustratie',()=>{
 const I=require('../ingredients.js');
 const garlic=r.ingredients.filter(i=>i.name==='Knoflook');
 assert.equal(garlic.reduce((n,i)=>n+I.sourceAmount(i,I.profile(i)),0),3);
 const yogurt=r.ingredients.filter(i=>I.canonical(i.name)==='griekse yoghurt');
 assert.equal(yogurt.reduce((n,i)=>n+I.sourceAmount(i,I.profile(i)),0),75);
 assert.equal(r.image,'images/runderdoner-knoflooksaus.webp');
 assert.match(r.image_source,/witte knoflooksaus/);
});
