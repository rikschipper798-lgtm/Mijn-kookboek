'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renderStep}=require('../recipe-scaling.js');
const I=require('../ingredients.js');
const r=require('../recepten.json').find(x=>x.id==='kersttrifle-witte-chocolade-frambozen-bastogne');

test('Kersttrifle verdeelt alle frambozen en schaalt het aantal glazen',()=>{
  assert.equal(r.servings,2);
  assert.equal(r.minutes,15);
  for(const n of [1,2,4,8]){
    const body=r.steps.map(s=>renderStep(r,s,n/r.servings)).join(' ');
    assert.ok(body.includes(n*30+' g frambozen apart'));
    assert.ok(body.includes(n*45+' g frambozen met'));
    assert.ok(body.includes(n+(n===1?' glas.':' glazen.')));
  }
  assert.deepEqual(r.steps.flatMap(s=>s.timers.map(t=>t.seconds)),[300,120,60]);
});

test('Kersttrifle houdt fruit bij elkaar en alleen munt optioneel',()=>{
  assert.ok(r.ingredients.every(i=>I.registeredName(i.name)));
  const fruit=r.ingredients.filter(i=>I.canonical(i.name)==='frambozen');
  assert.equal(fruit.length,1);
  assert.equal(fruit[0].qty,150);
  assert.deepEqual(r.ingredients.filter(i=>i.optional).map(i=>i.name),['Verse munt']);
  for(const name of ['Mascarpone','Witte chocolade','Ongezouten gepelde pistachenoten']){
    const item=r.ingredients.find(i=>i.name===name);
    const profile=I.profile(item);
    assert.equal(profile.type,'pack');
    assert.equal(I.sourceAmount(item,profile),item.qty);
  }
});

test('Kersttrifle schaalt beide suikerporties, proeven en chocoladelagen afzonderlijk',()=>{
  assert.deepEqual(r.ingredients.slice(0,3).map(i=>i.qty),[100,150,8]);
  assert.ok(!r.ingredients.some(i=>i.name==='Citroensap'));
  const [fruit,,chocolade,,proeven]=r.steps.map(s=>renderStep(r,s,2));
  assert.match(fruit,/5 tl suiker.*met 1 tl suiker/);
  assert.match(proeven,/2 tl suiker/);
  assert.match(chocolade,/20 g witte chocolade.*40 g witte chocolade/);
});
