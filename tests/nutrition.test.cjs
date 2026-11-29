'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const recipes=JSON.parse(fs.readFileSync(path.join(root,'recepten.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=html.indexOf('function nutritionPanel(');
const end=html.indexOf('// Versies vanaf november 2026',start);
assert.ok(start>=0&&end>start,'Voedingswaardenfunctie ontbreekt in de website');
const source=html.slice(start,end);
const show=new Function('safe','portionsLabel','window',source+'\nreturn nutritionPanel;')(
 value=>String(value),
 (recipe,n)=>n+' '+(recipe.servingUnit==='stokbroden'?'stokbroden':'personen'),
 {CookbookNutrition:require('../nutrition-entries.js')}
);

test('Alle actuele recepten en varianten bevatten voedingswaarden of een expliciete toelichting',()=>{
 assert.ok(recipes.length>=30);
 const all=recipes.flatMap(r=>[r,...r.variants||[]]);
 assert.equal(all.length,recipes.length+recipes.reduce((n,r)=>n+(r.variants||[]).length,0));
 for(const recipe of all){
  if(recipe.nutrition===null){assert.ok(recipe.nutritionNote?.trim(),recipe.id+': toelichting ontbreekt');continue;}
  assert.equal(recipe.nutrition.per,'portie');
  assert.equal(recipe.nutrition.estimated,true);
  for(const name of ['kcal','proteinG','carbsG','fatG','fiberG'])
   assert.ok(Number.isFinite(recipe.nutrition[name])&&recipe.nutrition[name]>=0,recipe.id+': '+name);
  assert.ok(recipe.nutrition.kcal>0);
 }
});

test('Niet berekende voedingswaarden worden toegelicht zonder nulwaarden te verzinnen',()=>{
 const out=show({nutrition:null,nutritionNote:'Niet berekend: merk en portie zijn onbekend.'},18);
 assert.match(out,/Niet berekend/);
 assert.doesNotMatch(out,/0 kcal/);
});

test('Detail toont alle vijf voedingswaarden en schaalt alleen het recepttotaal',()=>{
 const r=recipes.find(x=>x.id==='gnocchi');
 const base=show(r,4),scaled=show(r,6);
 for(const name of ['Energie','Eiwitten','Koolhydraten','Vetten','Vezels'])assert.match(base,new RegExp(name));
 const kcal=r.nutrition.kcal;
 assert.ok(base.includes(`${kcal} kcal`));
 assert.ok(base.includes(`${(kcal*4).toLocaleString('nl-NL')} kcal in totaal`));
 assert.ok(scaled.includes(`${kcal} kcal`));
 assert.ok(scaled.includes(`${(kcal*6).toLocaleString('nl-NL')} kcal in totaal`));
});

test('Eigen voedingswaarden van een variant worden zichtbaar',()=>{
 const r=recipes.find(x=>x.id==='pasta-rundergehakt-groenten');
 assert.match(show(r,4),/760 kcal/);
 const variant={...r,...r.variants[0]};
 assert.match(show(variant,4),/855 kcal/);
});

test('Bij stokbrood worden de waarden per stokbrood getoond',()=>{
 const bread=recipes.find(x=>x.id==='stokbrood');
 assert.match(show(bread,2),/Schatting per stokbrood/);
});

test('De toelichting maakt de onzekerheid en optionele ingrediënten duidelijk',()=>{
 const r=recipes[0];const {basis,...nutrition}=r.nutrition;
 const out=show({...r,nutrition},2);
 assert.match(out,/standaardingrediënten/);
 assert.match(out,/optionele ingrediënten/);
 assert.match(out,/bakolie/);
});


test('Receptspecifieke berekeningsbasis wordt getoond in plaats van generieke toelichting',()=>{
 const r=recipes.find(x=>x.id==='vlaamse-friet-kruidenzout-mayonaise');
 assert.match(show(r,2),/820 kcal/);
 assert.match(show(r,2),/30 g geschat opgenomen zonnebloemolie/);
 assert.match(show(r,2),/30 g mayonaise/);
 assert.doesNotMatch(show(r,2),/nog niet afzonderlijk per ingrediënt gecontroleerd/);
});
test('Een bestaande schatting zonder berekeningsbasis is herkenbaar als nog niet gecontroleerd',()=>{
 const r=recipes.find(x=>x.id==='gnocchi');
 const {basis,...nutrition}=r.nutrition;
 assert.match(show({...r,nutrition},4),/nog niet afzonderlijk per ingrediënt gecontroleerd/);
 assert.doesNotMatch(show(r,4),/nog niet afzonderlijk per ingrediënt gecontroleerd/);
});
test('Afwijkende portiedefinities blijven identiek in receptdetail en dagboek',()=>{
 const N=require('../nutrition-entries.js');
 for(const id of ['hamburgers','bruschetta','kruidenboter','chocolademelk','aperol-spritz','vlaamse-friet-kruidenzout-mayonaise']){
  const r=recipes.find(x=>x.id===id);
  assert.equal(N.portionLabel(r),r.nutrition.portionLabel);
  assert.ok(show(r,r.servings).includes(r.nutrition.portionLabel));
 }
});
test('Berekeningsbasis mag niet leeg, te lang of ongestructureerd zijn',()=>{
 const {validateRecipes}=require('../scripts/validate-recipes.cjs');
 for(const basis of ['',{},'x'.repeat(601)]){
  const copy=JSON.parse(JSON.stringify(recipes));copy[0].nutrition.basis=basis;
  assert.ok(validateRecipes(copy,{rootDir:root}).errors.some(x=>x.includes('.nutrition.basis')));
 }
});
