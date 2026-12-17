'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const I=require('../ingredients.js'), S=require('../recipe-scaling.js'), C=require('../recipe-cook-mode.js'), B=require('../recipe-basket.js');
const catalog=require('../recepten.json');
const recipe=catalog.find(r=>r.id==='krokante-rundertacos-honing-chipotle');
test('Nieuwe rundertaco’s zijn een complete maaltijd voor twee personen',()=>{
 assert.ok(recipe);
 assert.equal(recipe.servings,2);
 assert.equal(recipe.recipeType,'maaltijd');
 assert.equal(recipe.ingredients.find(i=>i.name==="Mini tortilla's").qty,6);
 assert.equal(recipe.ingredients.find(i=>i.name==="Rundergehakt (bij voorkeur circa 15% vet)").qty,250);
 assert.ok(recipe.ingredients.some(i=>i.name==='Chipotlepepers in adobosaus'));
});
test('Tacobereiding blijft schaalbaar: alle ingrediënten gebruikt en alle timers geldig',()=>{
 const indices=new Set(recipe.steps.flatMap(s=>s.ingredientIndices));
 for(const [index,item] of recipe.ingredients.entries()){
  assert.ok(indices.has(index),item.name);
  assert.ok(I.registeredName(item.name),item.name);
  assert.equal(S.ingredientQty(item,2),item.qty*2);
 }
 for(const step of recipe.steps){
  assert.deepEqual(S.validateStep(recipe,step),[]);
  assert.equal(C.cookStepTimers(step).length,step.timers.length,step.title);
 }
 const crisp=recipe.steps.find(s=>s.title==='Taco’s krokant bakken').timers[0];
 assert.equal(crisp.perSide,true);
 assert.equal(crisp.perBatch,true);
});
test('Nieuwe producten hebben passende koophoeveelheden en afdelingen',()=>{
 const rows=recipe.ingredients.map(item=>({item,profile:I.profile(item),department:B.department({pantryId:I.canonical(item.name)})}));
 const get=name=>rows.find(r=>r.item.name===name);
 assert.equal(get("Mini tortilla's").profile.base,'pieces');
 assert.equal(get('Zure room').profile.type,'pack');
 assert.equal(get('Zure room').department,B.departments[2]);
 assert.equal(get('Verse koriander').profile.base,'freshHerbs');
 assert.equal(get('Verse koriander').department,B.departments[0]);
 assert.equal(get('Chipotlepepers in adobosaus').profile.type,'pack');
 assert.equal(I.canonical('Geraspte cheddar'),'cheddar');
 assert.equal(I.canonical('Geraspte mozzarella'),'mozzarella');
});
test('Kookboekfoto van de taco’s is een eigen WebP-bestand',()=>{
 const data=fs.readFileSync(path.resolve(__dirname,'..',recipe.image));
 assert.equal(data.toString('ascii',0,4),'RIFF');
 assert.equal(data.toString('ascii',8,12),'WEBP');
 assert.ok(data.length>10000);
});

test('Gehaktvulling zonder bouillon blijft smaakvol, schaalbaar en buiten de boodschappenlijst voor water',()=>{
 const filling=recipe.ingredients.filter(i=>i.group==='Gehaktvulling');
 assert.ok(!recipe.ingredients.some(i=>/bouillon/i.test(i.name)));
 assert.equal(filling.find(i=>i.name==='Tomatenpuree').qty,25);
 const water=filling.find(i=>i.name==='Water');
 assert.equal(water.qty,30);
 assert.equal(water.unit,'ml');
 assert.equal(S.ingredientQty(water,2),60);
 assert.equal(I.profile(water),null);
 const step=recipe.steps.find(s=>s.title==='Gehakt op smaak brengen');
 assert.match(step.body,/water geleidelijk/);
 assert.match(step.body,/zonder vrij vocht/);
 assert.deepEqual(step.timers.map(t=>[t.seconds,t.maxSeconds]),[[60,120],[60,120]]);
 assert.ok(!recipe.cookPlan.some(p=>/bouillon inkoken/i.test(p.action)));
});
