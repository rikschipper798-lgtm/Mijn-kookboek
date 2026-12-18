'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const I=require('../ingredients.js'), S=require('../recipe-scaling.js'), C=require('../recipe-cook-mode.js'), B=require('../recipe-basket.js');
const recipe=require('../recepten.json').find(r=>r.id==='crispy-chicken-cheese-wraps');
test('Crispy chicken & cheese wraps zijn vier wraps voor twee personen, met schaalbare productmix',()=>{
 assert.ok(recipe);
 assert.equal(recipe.servings,2);
 assert.equal(recipe.recipeType,'maaltijd');
 const get=name=>recipe.ingredients.find(i=>i.name===name);
 assert.equal(get('Kipfilet').qty,350);
 assert.equal(get('Middelgrote wraps').qty,4);
 assert.equal(get('Geraspte cheddar').qty,80);
 const mix=get('Santa Maria Crispy Chicken Seasoning Mix');
 assert.equal(mix.qty,40);assert.equal(S.ingredientQty(mix,2),80);
 assert.equal(I.canonical('Santa Maria kruidenmix crispy chicken'),I.canonical(mix.name));
 const p=I.profile(mix);
 assert.equal(p.type,'pack');assert.equal(p.base,'g');assert.equal(p.size,50);
 assert.equal(I.sourceAmount(mix,p),40);
 assert.equal(B.department({pantryId:I.canonical(mix.name)}),B.departments[5]);
});
test('Alle ingrediënten gebruikt, schaalbare stappen, geldige timers en vaste gaarheidscontrole',()=>{
 const indices=new Set(recipe.steps.flatMap(s=>s.ingredientIndices));
 for(const [index,item] of recipe.ingredients.entries()){
  assert.ok(indices.has(index),item.name);
  assert.ok(I.registeredName(item.name),item.name);
  if(item.qty!==null)assert.equal(S.ingredientQty(item,2),item.qty*2);
 }
 for(const step of recipe.steps){
  assert.deepEqual(S.validateStep(recipe,step),[]);
  assert.equal(C.cookStepTimers(step).length,step.timers.length,step.title);
 }
 assert.equal(recipe.marinateTiming,'parallel');
 assert.equal(recipe.steps[0].timers[0].seconds,900);
 assert.match(recipe.steps[1].body,/190 °C/);
 assert.match(recipe.steps[1].body,/75 °C/);
 assert.equal(recipe.steps[1].timers[0].perBatch,true);
});
test('Eigen AI-receptfoto is beschikbaar als WebP',()=>{
 const image=fs.readFileSync(path.resolve(__dirname,'..',recipe.image));
 assert.equal(image.toString('ascii',0,4),'RIFF');
 assert.equal(image.toString('ascii',8,12),'WEBP');
 assert.ok(image.length>10000);
 assert.match(recipe.image_source,/AI-afbeelding/);
});
