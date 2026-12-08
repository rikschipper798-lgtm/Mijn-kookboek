'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../recipe-search.js');
const catalog=require('../recepten.json');
const labels={maaltijd:'Maaltijd',onderdeel:'Basisrecept / onderdeel',overig:'Overig recept'};
const cooked=new Map([['b','2026-11-28'],['c','2026-11-27']]),ratings=new Map([['a',2],['c',5]]);
const search=S.create({
 title:r=>r.title,description:r=>r.description||r.subtitle||'',allIngredients:r=>[...(r.ingredients||[]),...(r.herbs||[])],
 recipeTypeLabel:r=>labels[r.recipeType],minutesFor:r=>r.minutes,
 latestRevisionDate:r=>[r.date,r.updatedAt,...(r.variants||[]).map(v=>v.updatedAt)].filter(Boolean).sort().at(-1)||'',
 personalLastCooked:r=>cooked.get(r.id)||'',personalCardRating:r=>ratings.get(r.id)||0
});
const sample=[
 {id:'a',title:'Kip met rijst',category:'Kip',minutes:30,date:'2026-11-01',recipeType:'maaltijd',tags:['rijst'],ingredients:[{name:'Paprika'}]},
 {id:'b',title:'Goulash',category:'Rundvlees',minutes:120,date:'2026-11-02',recipeType:'maaltijd',variants:[{label:'Romig',updatedAt:'2026-11-29',ingredients:[{name:'Crème fraîche'}]}]},
 {id:'c',title:'Knoflookboter',category:'Brood & basis',minutes:5,date:'2026-11-03',recipeType:'onderdeel',ingredients:[{name:'Kip'}]},
 {id:'d',title:'Appeltaart',category:'Desserts',minutes:60,date:'2026-11-04',recipeType:'overig',tags:['Kip']}
];
const ids=opts=>search.select(sample,opts).map(r=>r.id);
test('Zoeken normaliseert accenten, hoofdletters en scheidingstekens en vereist alle termen',()=>{
 assert.equal(S.normalizeSearch('  CRÈME-fraîche / A_B '),'creme fraiche a b');
 assert.deepEqual(ids({search:'creme-fraiche romig'}),['b']);
 assert.deepEqual(ids({search:'kip paprika'}),['a']);
 assert.deepEqual(ids({search:'kip nergens'}),[]);
});
test('Zoekscore geeft titel, tags en ingrediënten hun bestaande volgorde',()=>{
 assert.deepEqual(ids({search:'kip'}),['a','d','c']);
 assert.deepEqual(ids({}),['a','b','c','d']);
});
test('Categorie, recepttype, favorieten, gekookt en tijd combineren zonder het origineel te wijzigen',()=>{
 assert.deepEqual(ids({category:'Kip',recipeTypeFilter:'maaltijd',favoriteOnly:true,favorites:new Set(['a']),time:'40'}),['a']);
 assert.deepEqual(ids({cookedOnly:true,time:'long'}),['b']);
 assert.deepEqual(ids({time:'60'}),['a','c','d']);
 assert.deepEqual(ids({time:'long'}),['b']);
 assert.deepEqual(sample.map(r=>r.id),['a','b','c','d']);
});
test('Alle bestaande sorteerkeuzes behouden de juiste volgorde',()=>{
 assert.deepEqual(ids({sort:'newest'}),['d','c','b','a']);
 assert.deepEqual(ids({sort:'recently-updated'}),['b','d','c','a']);
 assert.deepEqual(ids({sort:'last-cooked'}),['b','c','d','a']);
 assert.deepEqual(ids({sort:'my-rating'}),['c','a','d','b']);
 assert.deepEqual(ids({sort:'fastest'}),['c','a','d','b']);
 assert.deepEqual(ids({sort:'alphabetical'}),['d','b','a','c']);
});
test('Actieve filters en lege catalogus werken onafhankelijk van het scherm',()=>{
 assert.equal(S.hasActiveFilters({search:'  '}),false);
 for(const opts of [{search:'kip'},{category:'Kip'},{time:'40'},{sort:'newest'},{recipeTypeFilter:'maaltijd'},{favoriteOnly:true},{cookedOnly:true}])assert.equal(S.hasActiveFilters(opts),true);
 assert.deepEqual(search.select([],{}),[]);
 assert.deepEqual(search.select(catalog,{}).map(r=>r.id),catalog.map(r=>r.id));
});
test('Ingrediënten per variant onderscheiden verse paprika van poeder en benoemen optionele matches',()=>{
 const {canonical}=require('../ingredients.js');
 const match=(items,terms)=>search.ingredientMatches({ingredients:items},terms,canonical);
 assert.equal(match([{name:'Gerookt paprikapoeder'}],['paprika']),null);
 assert.equal(match([{name:'Zout voor de rode ui'}],['ui']),null);
 const pepper={name:'Rode paprika (schoongemaakt)'},feta={name:'Feta',optional:true};
 assert.deepEqual(match([pepper,feta],['rode','paprika','feta']),[pepper,feta]);
 assert.equal(match([pepper],['courgette','paprika']),null);
});
test('Brede ingrediënttermen vinden vleessoorten en rijstsoorten zonder bijproducten',()=>{
 const {canonical}=require('../ingredients.js');
 const match=(name,term)=>Boolean(search.ingredientMatches({ingredients:[{name}]},[term],canonical));
 for(const name of ['Kipfilet','Kipdijfilet'])assert.ok(match(name,'kip'));
 for(const name of ['Jasmijnrijst','Basmatirijst'])assert.ok(match(name,'rijst'));
 assert.equal(match('Kippenbouillon','kip'),false);
 assert.equal(match('Rijstazijn','rijst'),false);
 assert.equal(match('Kipdijfilet','kipfilet'),false);
});
