'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const catalog=require('../recepten.json');
const {readNutritionAudits}=require('../scripts/nutrition-audit-files.cjs');
const files=readNutritionAudits();
const historical=Object.fromEntries(files.map(({name,audit})=>[name,audit]));
const audits=files.map(({audit})=>audit);
const round2=historical['voedingswaarden-ronde-2.json'];
const round3=historical['voedingswaarden-ronde-3.json'];
const pasta=historical['voedingswaarden-pasta-bolognese.json'];
const gnocchi=historical['voedingswaarden-gnocchi.json'];
const round45=historical['voedingswaarden-ronde-4c-5.json'];
const round67=historical['voedingswaarden-ronde-6-7.json'];
const missing=historical['voedingswaarden-ontbrekende-recepten.json'];
const keys=['kcal','proteinG','carbsG','fatG','fiberG'];
function recipeView(id){
 const [baseId,variantId]=id.split('::');const base=catalog.find(x=>x.id===baseId);
 assert.ok(base,id);if(!variantId)return base;
 const variant=base.variants?.find(x=>x.id===variantId);assert.ok(variant,id);
 return {...base,...variant,id:baseId,variantId,baseVersion:base.version};
}
for(const audit of audits)for(const [id,entry] of Object.entries(audit.recipes)){
 test('Reproduceerbare voedingsberekening: '+id,()=>{
  const r=recipeView(id);
  assert.ok(r);assert.equal(r.servings,entry.servings);
  assert.deepEqual(r.ingredients.map(({name,qty,unit,optional})=>({name,qty,unit,...(optional?{optional:true}:{})})),entry.ingredients);
  const covered=[...entry.rows,...entry.excluded].flatMap(row=>row.indices).sort((a,b)=>a-b);
  assert.deepEqual(covered,r.ingredients.map((_,i)=>i));
  for(const row of entry.rows){
   const source=audit.sources[row.source];
   assert.ok(source&&source.grams>0&&row.grams>0&&row.assumption);
   assert.match(source.url,/^https:\/\/www\.(?:voedingscentrum\.nl|ah\.nl|ah\.be|granditalia\.nl|rewe\.de|camparigroup\.info|tenutezanella\.it)\//);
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

const N=require('../nutrition-entries.js');
const I=require('../ingredients.js');
test('Passata heeft een eigen productidentiteit en koopprofiel',()=>{
 for(const name of ['Passata','Gezeefde tomaten','Tomaten passata']){assert.ok(I.registeredName(name));assert.equal(I.canonical(name),'passata');}
 assert.notEqual(I.canonical('Tomatenpuree'),'passata');assert.notEqual(I.canonical('Verse tomaten'),'passata');
 const item={name:'Passata',qty:800,unit:'g'};const p=I.profile(item);assert.equal(p.type,'pack');assert.equal(p.size,500);assert.equal(p.base,'g');assert.equal(I.sourceAmount(item,p),800);
});
for(const [id,entry] of Object.entries(round3.recipes))test('Dagboek halve portie: '+id,()=>{
 const r=catalog.find(x=>x.id===id);
 const e=N.fromRecipe({id:r.id,variant:'klassiek',title:r.title,version:r.version,baseVersion:r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-'+id);
 assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.equal(e.recipe.version,r.version);assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
});

for(const [id,entry] of Object.entries(pasta.recipes))test('Dagboek halve pastaportie: '+id,()=>{
 const r=recipeView(id);
 const e=N.fromRecipe({id:r.id,variant:r.variantId||'klassiek',title:r.title,version:r.version,baseVersion:r.baseVersion||r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-'+id);
 assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.equal(e.recipe.version,r.version);assert.equal(e.recipe.baseVersion,r.baseVersion||r.version);assert.equal(e.recipe.variantId,r.variantId||'klassiek');assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
});

test('Dagboek halve gnocchiportie en optionele suiker',()=>{
 const r=recipeView('gnocchi'),audit=gnocchi,entry=audit.recipes.gnocchi;
 const e=N.fromRecipe({id:r.id,variant:'klassiek',title:r.title,version:r.version,baseVersion:r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-gnocchi');
 assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.equal(e.recipe.version,r.version);assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
 const sugarIndex=r.ingredients.findIndex(x=>x.name==='Suiker'&&x.optional);assert.ok(sugarIndex>=0);
 assert.ok(entry.excluded.some(x=>x.indices.includes(sugarIndex)));assert.ok(!entry.rows.some(x=>x.indices.includes(sugarIndex)));
 assert.ok(!r.ingredients.some(x=>x.name==='Kookroom'));
});

for(const [id,entry] of Object.entries(round45.recipes))test('Dagboek halve portie gecombineerde audit: '+id,()=>{
 const r=recipeView(id),e=N.fromRecipe({id:r.id,variant:'klassiek',title:r.title,version:r.version,baseVersion:r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-'+id);
 assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.equal(e.recipe.version,r.version);assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
 for(const row of entry.rows)assert.ok(['direct','eerdere-audit','gedeeltelijk','schatting'].includes(round45.sources[row.source].status));
});
test('Losse schnitzel en traybake hanteren dezelfde berekening voor kip en paneerlaag',()=>{
 const a=round45.recipes;assert.deepEqual(a.traybake.rows.filter(row=>row.indices[0]<15).map(({source,grams,indices})=>({source,grams,indices})),a['gekruide-kipschnitzel'].rows.map(({source,grams,indices})=>({source,grams,indices})));
});

for(const [id,entry] of Object.entries(round67.recipes))test('Dagboek halve portie laatste audit: '+id,()=>{
 const r=recipeView(id),e=N.fromRecipe({id:r.id,variant:r.variantId||'klassiek',title:r.variantId?r.label:r.title,version:r.version,baseVersion:r.baseVersion||r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-'+id);
 assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.equal(e.recipe.version,r.version);assert.equal(e.recipe.baseVersion,r.baseVersion||r.version);assert.equal(e.recipe.variantId,r.variantId||'klassiek');assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
 for(const row of entry.rows)assert.ok(['direct','eerdere-audit','afgeleid'].includes(round67.sources[row.source].status));
});
test('Alle bestaande voedingswaarden hebben een auditbasis en unieke rekenregistratie; kerstmenu blijft onbekend',()=>{
 const audited=audits.flatMap(a=>Object.keys(a.recipes));assert.equal(new Set(audited).size,audited.length);
 for(const base of catalog)for(const [id,r] of [[base.id,base],...(base.variants||[]).map(v=>[base.id+'::'+v.id,v])]){
  if(r.nutrition===null){assert.ok(r.nutritionNote&&r.nutritionNote.length>=20);continue;}
  assert.ok(r.nutrition.basis,id);assert.ok(audited.includes(id),id);
 }
});
test('Kruidenboter in gevuld stokbrood volgt de ongeronde componentberekening',()=>{
 const old=round2,entry=old.recipes.kruidenboter,component=round67.sources.herbButter;
 for(const k of keys)assert.equal(component.values[k],entry.rows.reduce((n,row)=>n+row.grams/old.sources[row.source].grams*old.sources[row.source].values[k],0)*entry.servings);
});

test('Laatste twee reguliere recepten hebben een volledige berekening en portie in het dagboek',()=>{
 for(const [id,entry] of Object.entries(missing.recipes)){
  const r=recipeView(id);const e=N.fromRecipe({id:r.id,variant:r.variantId||'klassiek',title:r.variantId?r.label:r.title,version:r.version,baseVersion:r.baseVersion||r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},0.5,'test-'+id);
  assert.equal(e.nutrition.kcal,entry.values.kcal/2);assert.equal(e.portion.label,r.nutrition.portionLabel);assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(e))),e);
 }
 assert.equal(catalog.find(r=>r.id==='kerstmenu-18-personen-ofyr-bavette-varkenshaas').nutrition,null);
 assert.ok(missing.recipes['vlaams-stoofvlees-champignons-paprika'].excluded.some(x=>x.indices.includes(19)));
});

test('Courgetteroerbak biedt twee afzonderlijke smaakprofielen met eigen voeding en ingrediënten',()=>{
 const base=recipeView('roerbak-courgette-paprika-rode-ui-citroen'),v=recipeView('roerbak-courgette-paprika-rode-ui-citroen::ketjap');
 assert.equal(base.defaultVariantLabel,'Mediterraan');assert.equal(v.label,'Indonesisch – ketjap');
 assert.ok(base.ingredients.some(i=>i.name==='Balsamico'));assert.ok(!base.ingredients.some(i=>i.name==='Ketjap manis'));
 assert.ok(v.ingredients.some(i=>i.name==='Ketjap manis'));assert.ok(!v.ingredients.some(i=>i.name==='Balsamico'));
 assert.ok(v.ingredients.find(i=>i.name==='Gemalen korianderzaad').optional);
 assert.notEqual(base.nutrition.kcal,v.nutrition.kcal);
 const e=N.fromRecipe({id:base.id,variant:v.variantId,title:v.label,version:v.version,baseVersion:base.version,nutrition:v.nutrition,portionLabel:N.portionLabel(v)},1,'ketjap-variant');
 assert.equal(e.recipe.variantId,'ketjap');assert.equal(e.nutrition.kcal,v.nutrition.kcal);
});

test('Vlaamse friet rekent per persoon alleen opgenomen olie en gegeten mayonaise',()=>{
 const id='vlaamse-friet-kruidenzout-mayonaise',r=recipeView(id);
 const entry=historical['voedingswaarden-'+id+'.json'].recipes[id];
 assert.deepEqual(entry.rows.map(x=>x.grams),[r.ingredients[0].qty/r.servings,30,30]);
 assert.equal(r.ingredients[1].scaleFixed,true);
 assert.equal(r.nutrition.carbsG,77.1);
 const half=N.fromRecipe({id,title:r.title,version:r.version,variant:'klassiek',baseVersion:r.version,nutrition:r.nutrition,portionLabel:N.portionLabel(r)},.5,'friet-half');
 assert.equal(half.nutrition.kcal,410);
 assert.equal(half.nutrition.carbsG,38.6); // Dagboek rondt 38,55 g af op één decimaal.
 assert.deepEqual(N.cleanEntry(JSON.parse(JSON.stringify(half))),half);
});
