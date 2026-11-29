'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const catalog=require('../recepten.json');
const audit=require('../docs/voedingswaarden-ronde-2.json');
const keys=['kcal','proteinG','carbsG','fatG','fiberG'];
for(const [id,entry] of Object.entries(audit.recipes)){
 test('Reproduceerbare voedingsberekening: '+id,()=>{
  const r=catalog.find(x=>x.id===id);
  assert.ok(r);assert.equal(r.servings,entry.servings);
  assert.deepEqual(r.ingredients.map(({name,qty,unit,optional})=>({name,qty,unit,...(optional?{optional:true}:{})})),entry.ingredients);
  const covered=[...entry.rows,...entry.excluded].flatMap(row=>row.indices).sort((a,b)=>a-b);
  assert.deepEqual(covered,r.ingredients.map((_,i)=>i));
  for(const row of entry.rows){
   const source=audit.sources[row.source];
   assert.ok(source&&source.grams>0&&row.grams>0&&row.assumption);
   assert.match(source.url,/^https:\/\/www\.voedingscentrum\.nl\//);
   for(const k of keys)assert.ok(Number.isFinite(source.values[k])&&source.values[k]>=0);
  }
  for(const row of entry.excluded)assert.ok(row.reason);
  for(const k of keys){
   const sum=entry.rows.reduce((total,row)=>total+row.grams/audit.sources[row.source].grams*audit.sources[row.source].values[k],0);
   const rounded=k==='kcal'?Math.round(sum/5)*5:Math.round(sum*10)/10;
   assert.equal(entry.values[k],rounded,k);
   assert.equal(r.nutrition[k],rounded,k);
  }
  assert.ok(r.nutrition.basis&&r.nutrition.portionLabel);
 });
}
