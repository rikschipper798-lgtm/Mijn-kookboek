'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const recipes=require('../recepten.json');
const {renderStep}=require('../recipe-scaling.js');
const {canonical}=require('../ingredients.js');
const mousse=recipes.find(r=>r.id==='chocolademousse-met-frambozen');

test('Chocolademousse voor vier, met één boodschappenproduct voor beide porties room',()=>{
  assert.equal(mousse.servings,4);
  const cream=mousse.ingredients.filter(i=>canonical(i.name)==='slagroom');
  assert.deepEqual(cream.map(i=>[i.qty,i.unit]),[[100,'ml'],[200,'ml']]);
  assert.equal(cream.reduce((sum,i)=>sum+i.qty,0),300);
});

test('Chocolademousse schaalt per persoon en behoudt temperatuur en koeltijd',()=>{
  for(const n of [1,2,4,8,20]){
    const body=mousse.steps.map(s=>renderStep(mousse,s,n/mousse.servings)).join(' ');
    for(const text of [n*25+' g pure chocolade',n*25+' ml slagroom',n*50+' ml koude slagroom',n*20+' g verse frambozen',n+' dessertglaasje','28–30 °C','minimaal 4 uur']) assert.ok(body.includes(text),text);
  }
  assert.ok(mousse.steps.some(s=>s.timers.some(t=>t.seconds===14400)));
});
