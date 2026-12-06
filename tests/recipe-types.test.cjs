'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {validateRecipes}=require('../scripts/validate-recipes.cjs');
const CookbookPantry=require('../pantry.js');
const root=path.resolve(__dirname,'..');
const recipes=JSON.parse(fs.readFileSync(path.join(root,'recepten.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const js=html.match(/<script>\s*'use strict';([\s\S]*?)<\/script>/);
assert.ok(js,'Hoofdscript ontbreekt');
const clone=()=>JSON.parse(JSON.stringify(recipes));
const check=data=>validateRecipes(data,{rootDir:root});
const groups=['maaltijd','overig','onderdeel'];

test('Alle recepten hebben één expliciet en geldig recepttype',()=>{
 assert.deepEqual(check(recipes).errors,[]);
 assert.ok(recipes.length>=30);
 const counts=Object.fromEntries(groups.map(type=>[type,recipes.filter(x=>x.recipeType===type).length]));
 assert.equal(Object.values(counts).reduce((n,v)=>n+v,0),recipes.length);
 for(const type of groups)assert.ok(counts[type]>0);
 assert.equal(new Set(recipes.map(x=>x.id)).size,recipes.length);
});
test('Basisrecepten, losse kipschnitzel en maaltijden zijn terecht onderscheiden',()=>{
 for(const id of ['kruidenboter','stokbrood','gekruide-kipschnitzel','hamburgers','klassieke-krokante-kip-cordon-bleu'])
  assert.equal(recipes.find(x=>x.id===id).recipeType,'onderdeel',id);
 for(const id of ['zalm','piripiri','italiaanse-pesto-salamipizza-flatbread'])
  assert.equal(recipes.find(x=>x.id===id).recipeType,'maaltijd',id);
 for(const id of ['chocolademelk','aperol-spritz','bruschetta','chocolade-lavacake-pure-chocolade'])
  assert.equal(recipes.find(x=>x.id===id).recipeType,'overig',id);
});
test('Hoofdcategorie, porties, receptidentiteit en varianten blijven behouden',()=>{
 const p=recipes.find(x=>x.id==='pasta-rundergehakt-groenten');
 assert.equal(p.category,'Pasta');
 assert.equal(p.variants[0].id,'romig');
 assert.equal(p.recipeType,'maaltijd');
 const base=recipes.find(x=>x.id==='kruidenboter');
 assert.equal(base.outputQty,40);
 const bread=recipes.find(x=>x.id==='gevuld-kruidenboterstokbrood-kaas-oregano');
 assert.equal(bread.ingredients.find(x=>x.componentRecipeId).componentRecipeId,'kruidenboter');
});
test('Ontbrekend en onbekend recepttype wordt afgekeurd',()=>{
 const a=clone();delete a[0].recipeType;
 assert.match(check(a).errors.join('\n'),/recipeType.*verplicht type/);
 const b=clone();b[0].recipeType='overig-type';
 assert.match(check(b).errors.join('\n'),/recipeType.*verplicht type/);
});
test('Varianten mogen niet afwijken van hoofdindeling',()=>{
 const data=clone(),p=data.find(x=>x.id==='pasta-rundergehakt-groenten');
 p.variants[0].recipeType='onderdeel';
 assert.match(check(data).errors.join('\n'),/varianten delen het type/);
});
test('Een variant mag hetzelfde expliciete type hebben als het hoofdrecept',()=>{
 const r=recipes.find(x=>x.id==='klassieke-saucijzenbroodjes');
 assert.equal(r.variants[0].recipeType,r.recipeType);
 assert.deepEqual(check(clone()).errors,[]);
});
test('Ingrediënten mogen alleen naar een gemarkeerd basisrecept verwijzen',()=>{
 const data=clone();
 data.find(x=>x.id==='kruidenboter').recipeType='maaltijd';
 assert.match(check(data).errors.join('\n'),/gekoppeld recept moet een basisrecept of onderdeel zijn/);
});
function browser(savedFavorites=[],savedNotes={}){
 const elements=new Map(),storage=new Map(),buttons=new Map(),counters=new Map();
 storage.set('mijn-kookboek-favorieten',JSON.stringify(savedFavorites));
 storage.set('mijn-kookboek-persoonlijke-notities',JSON.stringify(savedNotes));
 function element(id){
  if(elements.has(id))return elements.get(id);
  const e={id,value:'',textContent:'',hidden:false,open:false,checked:false,dataset:{},innerHTML:'',style:{},
   classList:{add(){},remove(){},toggle(){}},add(){},querySelectorAll(){return []},
   contains(x){return x===this},getAttribute(name){return this['attr_'+name]??null},setAttribute(name,value){this['attr_'+name]=String(value)},removeAttribute(name){delete this['attr_'+name]},
   addEventListener(type,listener){this['on'+type]=listener},focus(){},scrollIntoView(){}};
  elements.set(id,e);return e;
 }
 for(const type of ['',...groups]){
  const b={dataset:{recipeType:type},setAttribute(name,value){this['attr_'+name]=value},
   addEventListener(name,fn){this['on'+name]=fn}};
  buttons.set(type,b);
  counters.set(type||'all',{dataset:{recipeTypeCount:type||'all'},textContent:''});
 }
 const suggestion={dataset:{searchTerm:'kip'},addEventListener(name,fn){this['on'+name]=fn}};
 const document={
  getElementById:element,querySelector:()=>element('top'),
  querySelectorAll(selector){
   if(selector==='[data-recipe-type]')return [...buttons.values()];
   if(selector==='[data-recipe-type-count]')return [...counters.values()];
   if(selector==='[data-search-term]')return [suggestion];
   return [];
  },
  addEventListener(){},title:'Mijn Kookboek',visibilityState:'visible',
  body:{classList:{add(){},remove(){}},appendChild(){}},
  createElement:()=>({click(){},remove(){}})
 };
 const location={hash:'',href:''},navigator={onLine:true};
 const window={CookbookMeals:require('../meal-composer.js'),CookbookData:require('../account-data.js'),CookbookNutrition:require('../nutrition-entries.js'),CookbookScaling:require('../recipe-scaling.js'),CookbookSearch:require('../recipe-search.js'),CookbookBasket:require('../recipe-basket.js'),CookbookMode:require('../recipe-cook-mode.js'),location,navigator,CookbookPantry,isSecureContext:false,
  addEventListener(){},matchMedia:()=>({matches:false}),scrollTo(){},confirm:()=>true,print(){}};
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const app=new Function('document','window','navigator','localStorage','location','fetch','Option',
  'setInterval','clearInterval','queueMicrotask','setTimeout',
  "'use strict';"+js[1]+"\nreturn {refreshRecipeCollection,renderCards,renderDetail,renderBasket,route,resetBrowse,setRecipeTypeFilter,recipeTypeLabel,viewFor,basketItems,findRecipe,applyRecipeUpdate,resolvedMeals,getBasket:()=>basket};")(
   document,window,navigator,localStorage,location,
   async()=>({ok:true,json:async()=>recipes}),
   function Option(label,value){this.label=label;this.value=value},
   ()=>0,()=>{},fn=>fn(),()=>0);
 return {app,element,buttons,counters,location,storage,suggestion,
  async ready(){await app.refreshRecipeCollection()},
  select(type){const b=buttons.get(type);assert.equal(typeof b.onclick,'function');b.onclick()},
  show(id){location.hash='#recept/'+id;app.route()},
  ids(){return [...element('cards').innerHTML.matchAll(/data-recipe="([^"]+)"/g)].map(m=>m[1])}
 };
}
test('Tabbladen tonen alle groepstellingen en standaard alle recepten',async()=>{
 const b=browser();await b.ready();
 assert.equal(b.ids().length,recipes.length);
 for(const type of groups)
  assert.equal(Number(b.counters.get(type).textContent),recipes.filter(r=>r.recipeType===type).length);
 assert.equal(b.buttons.get('')['attr_aria-pressed'],'true');
});
test('Receptgroepfilter toont uitsluitend geselecteerde soort',async()=>{
 const b=browser();await b.ready();
 b.select('onderdeel');
 assert.deepEqual(b.ids().sort(),recipes.filter(r=>r.recipeType==='onderdeel').map(r=>r.id).sort());
 assert.ok(b.ids().includes('vlaamse-friet-kruidenzout-mayonaise'));
 assert.equal(b.buttons.get('onderdeel')['attr_aria-pressed'],'true');
 assert.equal(b.buttons.get('maaltijd')['attr_aria-pressed'],'false');
 assert.equal(b.element('resetFilters').hidden,false);
 b.select('maaltijd');
 assert.equal(b.ids().length,recipes.filter(r=>r.recipeType==='maaltijd').length);
 assert.ok(b.ids().includes('gnocchi'));
 assert.ok(!b.ids().includes('chocolademelk'));
 b.select('overig');
 assert.equal(b.ids().length,recipes.filter(r=>r.recipeType==='overig').length);
 assert.ok(b.ids().includes('bruschetta'));
 assert.ok(!b.ids().includes('kruidenboter'));
});
test('Recepttype combineert met bestaande categorie en tekstzoeker',async()=>{
 const b=browser();await b.ready();
 b.select('onderdeel');
 b.element('category').value='Kip';
 b.app.renderCards();
 assert.deepEqual(b.ids(),['gekruide-kipschnitzel','klassieke-krokante-kip-cordon-bleu']);
 b.element('search').value='krokant';
 b.app.renderCards();
 assert.deepEqual(b.ids(),['gekruide-kipschnitzel','klassieke-krokante-kip-cordon-bleu']);
 b.element('search').value='stokbrood';
 b.app.renderCards();
 assert.equal(b.ids().length,0);
});
test('Alle recepten en Wis filters herstellen de complete collectie',async()=>{
 const b=browser();await b.ready();
 b.select('onderdeel');b.select('');
 assert.equal(b.ids().length,recipes.length);
 b.select('overig');b.app.resetBrowse();
 assert.equal(b.ids().length,recipes.length);
 assert.equal(b.buttons.get('')['attr_aria-pressed'],'true');
});
test('Receptkaarten, details en varianten tonen het juiste type',async()=>{
 const b=browser();await b.ready();
 assert.match(b.element('cards').innerHTML,/Basisrecept \/ onderdeel/);
 b.show('kruidenboter');
 assert.match(b.element('detail').innerHTML,/Basisrecept \/ onderdeel/);
 assert.match(b.element('detail').innerHTML,/Dit is een basisrecept of gerechtsonderdeel/);
 b.show('pasta-rundergehakt-groenten');
 assert.match(b.element('detail').innerHTML,/Maaltijd/);
 b.element('detail').dataset.variantId='romig';
 b.app.renderDetail();
 assert.match(b.element('detail').innerHTML,/Maaltijd/);
});
test('Gekoppelde basisrecepten blijven werken op de boodschappenlijst',async()=>{
 const b=browser();await b.ready();
 b.show('gevuld-kruidenboterstokbrood-kaas-oregano');
 b.element('addBasket').onclick();
 b.location.hash='#boodschappenlijst';b.app.route();
 const text=b.element('basket').innerHTML;
 assert.match(text,/kruidenboter/i);
 assert.match(text,/Zelf maken/);
 assert.match(text,/Bekijk basisrecept/);
 assert.ok(b.app.basketItems().length>0);
});

test('Nieuw gerecht runderkofta is een maaltijd voor twee en heeft volledige bereidingsstappen',()=>{
 const kofta=recipes.find(r=>r.id==='runderkofta-flatbread-knoflook-yoghurtsaus');
 assert.ok(kofta,'runderkofta ontbreekt');
 assert.equal(kofta.recipeType,'maaltijd');
 assert.equal(kofta.category,'Rundvlees');
 assert.equal(kofta.servings,2);
 assert.equal(kofta.minutes,38);
 assert.equal(kofta.version,kofta.changeLog.at(-1).version);
 assert.equal(kofta.updatedAt,kofta.changeLog.at(-1).date);
 assert.equal(kofta.steps.length,6);
 const used=new Set(kofta.steps.flatMap(s=>s.ingredientIndices));
 assert.equal(used.size,kofta.ingredients.length,'alle ingrediënten moeten in de stappen terugkomen');
 assert.ok(kofta.nutrition.estimated);
});


test('Vanavond binnen 30 minuten kiest complete maaltijden en behoudt aanvullende filters',async()=>{
 const b=browser();await b.ready();
 b.element('tonight').onclick();
 assert.deepEqual(b.ids(),recipes.filter(r=>r.recipeType==='maaltijd'&&r.minutes<=30).map(r=>r.id));
 assert.ok(b.ids().includes('gyros'));
 assert.ok(!b.ids().includes('hamburgers'));
 b.element('search').value='gyros';b.app.renderCards();
 assert.deepEqual(b.ids(),['gyros']);
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 b.element('tonight').onclick();
 assert.equal(b.element('timeFilter').value,'');
 assert.equal(b.element('search').value,'gyros');
 assert.equal(b.buttons.get('maaltijd')['attr_aria-pressed'],'true');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'false');
 b.element('resetFilters').onclick();
 assert.equal(b.element('search').value,'');
 assert.equal(b.ids().length,recipes.length);
});

test('Tijdsnelkeuzes behouden zoekterm, categorie, sortering en persoonlijke filters',async()=>{
 const b=browser(['gyros']);await b.ready();
 const category=recipes.find(r=>r.id==='gyros').category;
 b.element('category').value=category;
 b.element('search').value='gyros';
 b.element('sortRecipes').value='alphabetical';
 b.element('favorites').onclick();
 b.element('cookedOnly').onclick();
 b.element('tonight').onclick();
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 assert.equal(b.element('cookedOnly').getAttribute('aria-pressed'),'true');
 b.element('cookedOnly').onclick();
 assert.deepEqual(b.ids(),['gyros']);
 b.element('quick').onclick();
 assert.equal(b.element('timeFilter').value,'40');
 assert.equal(b.element('quick').getAttribute('aria-pressed'),'true');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'false');
 b.element('tonight').onclick();
 assert.equal(b.element('timeFilter').value,'30');
 assert.equal(b.element('quick').getAttribute('aria-pressed'),'false');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 assert.equal(b.element('search').value,'gyros');
 assert.equal(b.element('category').value,category);
 assert.equal(b.element('sortRecipes').value,'alphabetical');
 assert.equal(b.element('favorites').getAttribute('aria-pressed'),'true');
 assert.deepEqual(b.ids(),['gyros']);
 b.element('tonight').onclick();
 assert.equal(b.element('timeFilter').value,'');
 assert.equal(b.element('favorites').getAttribute('aria-pressed'),'true');
 assert.deepEqual(b.ids(),['gyros']);
 b.element('resetFilters').onclick();
 assert.equal(b.element('category').value,'');
 assert.equal(b.element('sortRecipes').value,'recommended');
 assert.equal(b.element('favorites').getAttribute('aria-pressed'),'false');
 assert.equal(b.ids().length,recipes.length);
});

test('Handmatige tijd- en typefilters en zoeksuggesties blijven synchroon',async()=>{
 const b=browser();await b.ready();
 b.select('onderdeel');
 b.element('timeFilter').value='30';b.element('timeFilter').onchange();
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'false');
 b.element('tonight').onclick();
 assert.equal(b.buttons.get('maaltijd')['attr_aria-pressed'],'true');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 b.suggestion.onclick();
 assert.equal(b.element('search').value,'kip');
 assert.equal(b.element('timeFilter').value,'30');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 b.select('onderdeel');
 assert.equal(b.element('tonight').getAttribute('aria-pressed'),'false');
 b.element('timeFilter').value='40';b.element('timeFilter').onchange();
 assert.equal(b.element('quick').getAttribute('aria-pressed'),'true');
 b.element('quick').onclick();
 assert.equal(b.element('timeFilter').value,'');
 assert.equal(b.buttons.get('onderdeel')['attr_aria-pressed'],'true');
 assert.equal(b.element('search').value,'kip');
});

test('Bewaarde combinaties met bekende tijd vallen in het juiste tijdvak',async()=>{
 const known='combi-zalm-wortels-friet',unknown='combi-schnitzel-bonen-rosti';
 const b=browser([known,unknown]);await b.ready();
 assert.ok(b.ids().includes(unknown));
 b.element('timeFilter').value='40';b.app.renderCards();
 assert.ok(b.ids().includes(known));
 assert.ok(!b.ids().includes(unknown));
 b.element('tonight').onclick();
 assert.ok(!b.ids().includes(known));
 b.element('timeFilter').value='long';b.app.renderCards();
 assert.ok(!b.ids().includes(unknown));
});


test('Tijdsfilter toont richttijden en concrete aannames van geschatte recepten',async()=>{
 const b=browser();await b.ready();
 assert.equal(b.element('browseTimeGuidance').hidden,true);
 b.element('tonight').onclick();
 assert.equal(b.element('browseTimeGuidance').hidden,false);
 assert.match(b.element('browseTimeNote').textContent,/richttijd.*maximaal 30 minuten/);
 const cards=b.element('cards').innerHTML;
 for(const id of ['gyros','italiaanse-pesto-salamipizza-flatbread']){
  const card=cards.split('data-recipe="'+id+'"')[1].split('data-recipe="')[0];
  assert.match(card,/ca\. 30 min/);
  assert.match(card,/Tijdsaanname:/);
  assert.ok(recipes.find(r=>r.id===id).totalTimeEstimated);
 }
 assert.match(cards,/tweede pan/);
 assert.match(cards,/koude oven en bakplaat/);
 assert.ok(b.ids().every(id=>recipes.find(r=>r.id===id).minutes<=30));
 b.element('resetFilters').onclick();
 assert.equal(b.element('browseTimeGuidance').hidden,true);
 assert.doesNotMatch(b.element('cards').innerHTML,/Tijdsaanname:/);
});

test('Verruiming naar 40 minuten biedt alleen extra passende maaltijden en behoudt filters',async()=>{
 const b=browser();await b.ready();
 b.element('category').value='Kip';
 b.element('sortRecipes').value='alphabetical';
 b.element('tonight').onclick();
 const before=b.ids();
 assert.ok(before.includes('gyros'));
 const expected=recipes.filter(r=>r.recipeType==='maaltijd'&&r.category==='Kip'&&r.minutes<=40).length-before.length;
 const offersExtension=before.length<=2&&expected>0;
 assert.equal(b.element('extendTime').hidden,!offersExtension);
 if(offersExtension){
  assert.equal(b.element('extendTime').textContent,'Bekijk ook tot 40 min ('+expected+' extra)');
  b.element('extendTime').onclick();
 }else b.element('quick').onclick();
 assert.equal(b.element('timeFilter').value,'40');
 assert.equal(b.element('category').value,'Kip');
 assert.equal(b.element('sortRecipes').value,'alphabetical');
 assert.equal(b.buttons.get('maaltijd')['attr_aria-pressed'],'true');
 assert.equal(b.ids().length,before.length+expected);
 assert.equal(b.element('extendTime').hidden,true);
 b.element('tonight').onclick();
 b.element('search').value='onvindbaarxyz';b.app.renderCards();
 assert.equal(b.ids().length,0);
 assert.equal(b.element('extendTime').hidden,true);
 b.element('search').value='gyros';b.app.renderCards();
 assert.deepEqual(b.ids(),['gyros']);
 assert.equal(b.element('extendTime').hidden,true);
});

test('Bij nul resultaten binnen 30 minuten kan een passende 40-minutenselectie worden aangeboden',async()=>{
 const b=browser();await b.ready();
 b.element('category').value='Vis';
 b.element('tonight').onclick();
 assert.equal(b.ids().length,0);
 assert.equal(b.element('extendTime').hidden,false);
 b.element('extendTime').onclick();
 assert.ok(b.ids().includes('zalm'));
 assert.ok(b.ids().every(id=>recipes.find(r=>r.id===id).recipeType==='maaltijd'));
 assert.equal(b.element('category').value,'Vis');
});


test('Kookkenmerken en tijdsaannames blijven samen zichtbaar zonder de receptgeschiedenis te verliezen',async()=>{
 const b=browser();await b.ready();
 const getCard=id=>b.element('cards').innerHTML.split('data-recipe="'+id+'"')[1]?.split('data-recipe="')[0]||'';
 for(const id of ['gyros','italiaanse-pesto-salamipizza-flatbread','stokbrood']){
  const r=recipes.find(item=>item.id===id);
  assert.ok(r.cookingCue);
  assert.ok(getCard(id).includes(r.cookingCue));
  assert.doesNotMatch(getCard(id),/Bijgewerkt /);
 }
 b.element('tonight').onclick();
 for(const id of ['gyros','italiaanse-pesto-salamipizza-flatbread']){
  const r=recipes.find(item=>item.id===id);
  assert.ok(getCard(id).includes(r.cookingCue));
  assert.match(getCard(id),/ca\. 30 min/);
  assert.match(getCard(id),/Tijdsaanname:/);
  b.show(id);
  const detail=b.element('detail').innerHTML;
  assert.match(detail,/recipe-time-note/);
  assert.match(detail,/Receptversies en wijzigingsgeschiedenis/);
  b.location.hash='';b.app.route();
  assert.equal(b.element('timeFilter').value,'30');
  assert.equal(b.element('tonight').getAttribute('aria-pressed'),'true');
 }
 assert.ok(!b.ids().includes('hamburgers'));
 assert.ok(!b.ids().includes('klassieke-krokante-kip-cordon-bleu'));
});


test('Kookwerk staat op een vaste plek, wijzigingsdatum alleen in de receptdetails',async()=>{
 const b=browser();await b.ready();
 const getCard=id=>b.element('cards').innerHTML.split('data-recipe="'+id+'"')[1]?.split('data-recipe="')[0]||'';
 for(const r of recipes){
  const card=getCard(r.id);
  assert.doesNotMatch(card,/Bijgewerkt /,r.id);
  if(r.cookingCue){
   assert.match(card,/class="card-cooking-cue"><strong>Kookwerk:<\/strong>/,r.id);
   assert.ok(card.includes(r.cookingCue),r.id);
  }else assert.doesNotMatch(card,/class="card-cooking-cue"/,r.id);
 }
 b.show('chocolademelk');
 assert.match(b.element('detail').innerHTML,/Receptversies en wijzigingsgeschiedenis/);
});


test('Onbekende en afwijkende combinatietijden zijn zichtbaar en uitgesloten van alle tijdsfilters',async()=>{
 const known='combi-zalm-wortels-friet',fish='combi-pangasius-bonen-rosti',alternate=fish+'-airfryer',unknown='combi-schnitzel-bonen-rosti';
 const b=browser([known,fish,alternate,unknown],{[known+':klassiek']:{savedServings:4}});await b.ready();
 const getCard=id=>b.element('cards').innerHTML.split('data-recipe="'+id+'"')[1]?.split('data-recipe="')[0]||'';
 for(const id of [known,alternate,unknown])assert.match(getCard(id),/Bereidingstijd nog niet bekend/);
 assert.match(getCard(fish),/ca\. 35 min/);
 for(const time of ['30','40','60','long']){
  b.element('timeFilter').value=time;b.app.renderCards();
  for(const id of [known,alternate,unknown])assert.ok(!b.ids().includes(id),time+' '+id);
  assert.equal(b.ids().includes(fish),time==='40'||time==='60');
  assert.match(b.element('browseTimeNote').textContent,/zonder betrouwbare totaaltijd/);
 }
 b.app.resetBrowse();
 b.element('sortRecipes').value='fastest';b.app.renderCards();
 assert.ok(b.ids().indexOf(fish)<b.ids().indexOf(known));
 b.show(known);
 assert.match(b.element('detail').innerHTML,/Bereidingstijd nog niet bekend/);
 assert.match(b.element('detail').innerHTML,/Voor dit aantal porties/);
 b.show(alternate);
 assert.match(b.element('detail').innerHTML,/Voor deze apparatuurkeuze/);
 b.show(unknown);
 assert.match(b.element('detail').innerHTML,/tel de afzonderlijke tijden daarom niet zomaar op/);
 b.show(fish);
 assert.match(b.element('detail').innerHTML,/ca\. 35 min/);
 assert.match(b.element('detail').innerHTML,/overeenkomstige bronrecept/);
 b.element('plus').onclick();
 assert.match(b.element('detail').innerHTML,/Bereidingstijd nog niet bekend/);
 b.element('minus').onclick();
 assert.match(b.element('detail').innerHTML,/ca\. 35 min/);
});

test('Combinatiecache hergebruikt de berekening en vervalt bij een nieuwe receptencatalogus',async()=>{
 const b=browser();await b.ready();
 // Gebruik de canonieke ID, niet de presentatievolgorde.
 const M=require('../meal-composer.js');
 const canonical=M.combinationId(['schnitzel','courgetterbak','yoghurtsaus'],false,'auto',recipes);
 const first=b.app.findRecipe(canonical);
 assert.ok(first&&first.composed);
 for(let i=0;i<20;i++)assert.equal(b.app.findRecipe(canonical),first);
 assert.equal(b.app.resolvedMeals.size,1);
 const changed=clone();
 const source=changed.find(r=>r.id==='roerbak-courgette-paprika-rode-ui-citroen');
 source.ingredients[0].qty+=100;source.nutrition.kcal+=50;source.version++;
 b.app.applyRecipeUpdate(changed,JSON.stringify(changed));
 const next=b.app.findRecipe(canonical);
 assert.notEqual(next,first);
 assert.equal(next.ingredients.find(i=>i.name==='Courgette').qty,350);
 assert.equal(next.nutrition.kcal,first.nutrition.kcal+50);
 assert.equal(next.planning.kind,'profiel');
 assert.equal(b.app.findRecipe(canonical),next);
 assert.equal(b.app.resolvedMeals.size,1);
});
