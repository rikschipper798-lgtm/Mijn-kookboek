'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renderStep}=require('../recipe-scaling.js');
const {cookStepTimers}=require('../recipe-cook-mode.js');
const {profile}=require('../ingredients.js');
const bread=require('../recepten.json').find(r=>r.id==='focaccia-knoflook-rozemarijn');
test('Focaccia wisselt gist, planning en timers binnen één recept',()=>{
 const slow=bread.variants.find(v=>v.id==='ultiem');
 assert.equal(bread.defaultVariantLabel,'Vandaag maken');
 assert.ok(slow.minutes>bread.minutes);
 for(const [view,grams,half,proof] of [[bread,5,'2,5',60],[slow,2,'1',90]]){
  const yeast=view.ingredients.find(i=>i.name==='Instantgist');
  assert.equal(yeast.qty,grams);
  assert.equal(profile(yeast).size,7);
  assert.ok(renderStep(view,view.steps[0],0.5).includes(half+' g instantgist'));
  assert.ok(renderStep(view,view.steps[0],0.5).includes('175 ml'));
  const rise=view.steps.find(s=>s.title==='Tweede rijs');
  assert.match(renderStep(view,rise,0.5),/230 °C/);
  assert.equal(cookStepTimers(rise)[0].seconds,proof*60);
  assert.equal(view.steps.flatMap(s=>cookStepTimers(s)).some(t=>t.external),view===slow);
  assert.equal(view.ingredients.filter(i=>i.name==='Extra vierge olijfolie').reduce((n,i)=>n+i.qty,0),110);
 }
});
