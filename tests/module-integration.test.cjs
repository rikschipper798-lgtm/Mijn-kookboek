'use strict';
// Integrated contracts: actual modules, no reimplemented application logic.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../meal-composer.js'),B=require('../recipe-basket.js'),P=require('../pantry.js');
const S=require('../recipe-scaling.js'),C=require('../recipe-cook-mode.js');
const N=require('../nutrition-entries.js'),D=require('../nutrition-diary.js'),A=require('../account-data.js');
const Q=require('../recipe-search.js');
const catalog=require('../recepten.json');
const clone=x=>JSON.parse(JSON.stringify(x));
const allIngredients=r=>[...r.ingredients,...(r.herbs||[])];
const viewFor=(r,v)=>{const variant=r.variants?.find(x=>x.id===v);return variant?{...r,...variant,title:r.title+' — '+variant.label}:r;};
const key=(id,variant='klassiek')=>id+':'+variant;
const amount=(i,m)=>i.qty===null?'naar smaak':S.formatQty(S.ingredientQty(i,m),i.unit)+' '+i.unit;
const find=(data,id)=>data.find(r=>r.id===id||r.aliases?.includes(id))||M.resolve(id,data);
const engine=(data,basket,checked={},manualChecks={})=>B.create({recipes:data,basket,checked,manualChecks,findRecipe:id=>find(data,id),allIngredients,viewFor,portions:r=>r.servings,listKey:key,scaledIngredientQty:S.ingredientQty,fmtQty:S.formatQty,amount,title:r=>r.title,number:x=>Number(x)||0});
const entry=(r,servings,variant='klassiek')=>({id:r.id,variantId:variant,servings,includeOptional:false});
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const pantry=store=>P.create(store,A.STORAGE.pantry,P.canonical);
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-8,label+': '+actual+' != '+expected);
const query=Q.create({title:r=>r.title,description:r=>r.subtitle||'',allIngredients,recipeTypeLabel:r=>r.recipeType,minutesFor:r=>r.composed?(M.timeEstimate(r,2).minutes??Infinity):r.minutes,latestRevisionDate:r=>r.updatedAt||r.date||'',personalLastCooked:()=>'',personalCardRating:()=>0});
function checkCook(view,n){
 const steps=C.cookSteps(view,n/view.servings,S.renderStep);
 assert.equal(steps.length,view.steps.length);
 for(const step of steps){
  assert.ok(step.body&&step.title,view.id);
  const items=allIngredients(view);
  const expected=step.ingredientIndices===null?items:step.ingredientIndices.map(i=>items[i]);
  assert.ok(expected.every(Boolean),view.id+' invalid step index');
  assert.deepEqual(C.relevantIngredients(items,step,false),expected);
  assert.deepEqual(C.relevantIngredients(items,step,true),items);
 }
 assert.equal(C.resumeIndex(steps.length,C.progress(1,false)),Math.min(1,steps.length-1));
}
function checkBasket(data,r,variant,n){
 const view=viewFor(r,variant),e=entry(r,n,variant),k=key(r.id,variant),basket={[k]:e};
 const b=engine(data,basket),rows=b.basketItems();
 assert.ok(rows.length,r.id+' empty basket');
 assert.equal(new Set(rows.map(x=>x.key)).size,rows.length);
 for(const row of rows){
  assert.ok(row.pantryId&&row.name&&b.basketAmount(row),r.id+' invalid shop row');
  assert.ok(Number.isFinite(row.qty)&&row.qty>=0&&Number.isFinite(row.grams)&&row.grams>=0);
  assert.ok([...row.recipeNeeds.values()].every(x=>Number.isFinite(x)&&x>0));
  assert.equal(row.optional,false,'optional ingredient leaked: '+r.id);
 }
 const expanded=b.basketIngredients(e,view,r.id);
 assert.ok(expanded.every(x=>!x.item.optional&&Number.isFinite(x.mult)&&x.mult>0));
 const chosen=allIngredients(view).findIndex(i=>!i.optional);
 if(chosen>=0){
  const confirmation=B.setIngredientCheck(allIngredients(view),n/view.servings,undefined,chosen,true,S.ingredientQty);
  const checked=engine(data,basket,{[k]:confirmation});
  assert.equal(checked.alreadyHomeFromRecipes()[0].name,allIngredients(view)[chosen].name);
  assert.equal(checked.alreadyHomeFromRecipes()[0].quantity,amount(allIngredients(view)[chosen],n/view.servings));
 }
 return rows;
}
function checkDiary(r,variant){
 const view=viewFor(r,variant),option=D.buildRecipeOptions([r]).find(x=>x.variant===variant);
 if(view.nutrition===null){assert.equal(option,undefined);return;}
 assert.ok(option,r.id);
 const e=N.fromRecipe(option,.5,'integratie-'+variant);
 assert.equal(e.recipe.id,r.id);assert.equal(e.recipe.variantId,variant);
 assert.equal(e.recipe.version,view.version);assert.equal(e.recipe.baseVersion,r.version);
 assert.equal(e.portion.label,view.nutrition.portionLabel);
 for(const name of N.KEYS)close(e.nutrition[name],Math.round(view.nutrition[name]*.5*10)/10,r.id+' '+name);
 assert.deepEqual(N.cleanEntry(clone(e)),e);
 const edited=N.adjustedEntry(e,{quantity:1.5});
 for(const name of N.KEYS)close(edited.nutrition[name],Math.round(view.nutrition[name]*1.5*10)/10,r.id+' '+name);
}
test('Ketencontract: ieder basisrecept en iedere variant van zoeken naar koken, boodschappen en dagboek',()=>{
 const original=JSON.stringify(catalog);let views=0;
 for(const r of catalog){
  assert.ok(query.select(catalog,{search:r.title}).some(x=>x.id===r.id),r.id);
  for(const variant of ['klassiek',...(r.variants||[]).map(v=>v.id)]){
   const view=viewFor(r,variant);
   for(const n of [1,2,4]){checkCook(view,n);checkBasket(catalog,r,variant,n);}
   checkDiary(r,variant);views++;
  }
 }
 assert.equal(JSON.stringify(catalog),original,'a module mutated source recipes');
 console.log('Ketencontract: '+views+' receptweergaven, '+views*3+' portiescenario’s.');
});
test('Ketencontract: alle losse onderdelen en geldige paren plus meervoudige combinaties',()=>{
 const parts=M.partsFor(catalog),ids=new Set();
 const add=(keys,divide=false,method='auto')=>ids.add(M.combinationId(keys,divide,method,catalog));
 for(const [i,p] of parts.entries()){
  add([p.key]);
  for(const q of parts.slice(i+1)){
   if(p.type==='main'&&q.type==='main')continue;
   add([p.key,q.key]);
   if(p.type==='veg'&&q.type==='veg')add([p.key,q.key],true);
  }
 }
 const vegs=parts.filter(p=>p.type==='veg'),sides=parts.filter(p=>p.type==='side'),extras=parts.filter(p=>p.type==='extra');
 for(const [i,p] of parts.filter(p=>p.type==='main').entries()){
  const keys=[p.key,vegs[i%vegs.length].key,vegs[(i+1)%vegs.length].key,sides[i%sides.length].key,extras[i%extras.length].key];
  add(keys);add(keys,true);
 }
 for(const keys of [['zalm','wortels','friet'],['pangasius','bonen','rosti'],['zalm','traybake','rosti','friet'],['schnitzel','courgetterbak','yoghurtsaus']]){
  add(keys);if(keys.includes('rosti')){add(keys,false,'oven');add(keys,false,'airfryer');}
 }
 for(const id of ids){
  const r=M.resolve(id,catalog);
  assert.ok(r,id);assert.equal(M.combinationId(r.partKeys,r.divideVegetables,r.rostiMethod,catalog),id);
  assert.ok(query.select([r],{favoriteOnly:true,favorites:new Set([id])}).length);
  for(const n of [1,2,4]){checkCook(r,n);checkBasket(catalog,r,'klassiek',n);}
  checkDiary(r,'klassiek');
  const estimate=M.timeEstimate(r,2);
  if(estimate.minutes!==null)assert.ok(estimate.minutes>0);
  assert.equal(M.timeEstimate(r,4).minutes,null);
  assert.ok(M.planningView(r,4).phases.length);
 }
 console.log('Ketencontract: '+ids.size+' maaltijdcombinaties, '+ids.size*3+' portiescenario’s.');
});
test('Nieuwe bron, wijziging en herbeoordeling werken door zonder historische registratie te wijzigen',()=>{
 const original=catalog.find(r=>r.id==='roerbak-courgette-paprika-rode-ui-citroen');
 const added=clone(original);added.id='test-nieuw-onderdeel';added.title='Test nieuwe courgettegroente';
 added.composerParts[0].key='testgroente';added.composerParts[0].order=10000;
 const expanded=[...catalog,added];
 assert.deepEqual(M.validateCatalog(expanded),[]);
 const id=M.combinationId(['schnitzel','testgroente'],false,'auto',expanded);
 const meal=M.resolve(id,expanded);
 const option=D.buildRecipeOptions([meal])[0],logged=N.fromRecipe(option,.5,'snapshot-test');
 const initial=clone(logged);
 const changed=clone(added);changed.version++;
 changed.ingredients[0].qty+=100;changed.nutrition.kcal+=50;
 const changedData=[...catalog,changed],revised=M.resolve(id,changedData);
 assert.equal(revised.id,id);assert.equal(revised.version,meal.version+1);
 assert.equal(revised.planning.kind,'profiel','stale timing must not be estimated');
 assert.equal(revised.nutrition.kcal,meal.nutrition.kcal+50);
 const before=checkBasket(expanded,meal,'klassiek',4).find(x=>x.pantryId==='courgette');
 const after=checkBasket(changedData,revised,'klassiek',4).find(x=>x.pantryId==='courgette');
 close(after.grams-before.grams,200,'updated recipe quantity');
 changed.composerParts[0].planning.basis=M.fingerprint(changed);
 const reviewed=M.resolve(id,changedData);assert.equal(reviewed.planning.kind,'planning');
 assert.deepEqual(N.cleanEntry(clone(logged)),initial);
 const next=N.fromRecipe(D.buildRecipeOptions([reviewed])[0],.5,'nieuwe-registratie');
 assert.equal(next.nutrition.kcal,initial.nutrition.kcal+25);
 assert.equal(N.adjustedEntry(logged,{quantity:1}).nutrition.kcal,initial.portion.nutrition.kcal);
 const partial=catalog.find(r=>r.id==='zalm'),stale=clone(partial);stale.steps[1].body+=' Controleer opnieuw.';
 const staleData=catalog.map(r=>r===partial?stale:r);
 assert.ok(M.validateCatalog(staleData).length);
 assert.equal(M.resolve('combi-zalm-wortels-friet',staleData),null);
});
test('Samenstelling, aliasvoorraad, boodschappenstatus, kookvoortgang en voedingssnapshot overleven gezamenlijke back-up',()=>{
 const store=storage(),p=pantry(store),id=M.combinationId(['schnitzel','courgetterbak','rosti'],false,'auto',catalog),meal=M.resolve(id,catalog),k=key(id);
 const brus=catalog.find(r=>r.id==='bruschetta'),bk=key(brus.id),basket={[k]:entry(meal,4),[bk]:entry(brus,2)};
 const rows=engine(catalog,basket).basketItems(),garlic=rows.filter(x=>x.pantryId==='knoflook');
 assert.equal(garlic.length,1);assert.ok(garlic[0].legacyShopGroups.size>=2);
 assert.equal(rows.find(x=>x.pantryId==='courgette').grams,500);
 assert.ok(p.add('Verse knoflook').ok);assert.equal(p.isHome('Knoflook'),true);
 const checks={[garlic[0].key]:true,['al-in-huis:'+garlic[0].key]:false};
 assert.equal(B.savedStatus(garlic[0],checks),true);assert.equal(B.savedStatus(garlic[0],checks,'al-in-huis:'),false);
 const personal={favorites:[id],ingredientChecks:{},basket,basketChecks:checks,notes:{[k]:{rating:4,feedback:'Integratiecontrole',lastCookedOn:'2026-12-06',savedServings:4}},cookProgress:{[k]:{...C.progress(2,false),mealOrder:2}},pantry:p.get()};
 const diary=D.newState();diary.days['2026-12-06']=[N.fromRecipe(D.buildRecipeOptions([meal])[0],.5,'test-dagboek')];
 const payload={app:'mijn-kookboek-alle-gegevens',version:1,exportedAt:'2026-12-06T09:00:00Z',data:{personal,diary}};
 const restored=A.parseBackup(clone(payload),D.cleanData,p,store);
 A.writeAtomic(store,A.personalWrites(restored.personal));
 const reloaded=A.readPersonal(store,pantry(store));
 assert.deepEqual(reloaded,personal);
 assert.deepEqual(restored.diary,diary);
 const savedRows=engine(catalog,reloaded.basket,reloaded.ingredientChecks).basketItems();
 const savedGarlic=savedRows.find(x=>x.pantryId==='knoflook');
 assert.equal(B.savedStatus(savedGarlic,reloaded.basketChecks),true);
 assert.equal(B.savedStatus(savedGarlic,reloaded.basketChecks,'al-in-huis:'),false);
 assert.equal(pantry(store).isHome('knoflook'),true);
 assert.equal(C.resumeIndex(meal.steps.length,reloaded.cookProgress[k]),2);
 assert.equal(reloaded.basket[k].servings,4);
 assert.equal(restored.diary.days['2026-12-06'][0].portion.quantity,.5);
});

test('Boodschappen eindcontract: combinatie, losse toevoegingen, voorraad, voorkeuren en gezamenlijke back-up',()=>{
 const store=storage(),p=pantry(store),id=M.combinationId(['schnitzel','courgetterbak','rosti'],false,'auto',catalog),meal=M.resolve(id,catalog),k=key(id);
 const brus=catalog.find(r=>r.id==='bruschetta'),basket={[k]:entry(meal,4),[key(brus.id)]:entry(brus,2)};
 const original=JSON.stringify(catalog);
 const base=engine(catalog,basket).basketItems().find(r=>r.pantryId==='courgette');
 let checks={'extra-boodschap:1 courgette':false,'extra-boodschap:Tandpasta':false};
 const b=engine(catalog,basket,{},checks),rows=b.basketItems(),courgette=rows.find(r=>r.pantryId==='courgette'),garlic=rows.find(r=>r.pantryId==='knoflook');
 close(courgette.qty,base.qty+1,'manual and meal demand');
 assert.equal(courgette.manualQty,1);
 assert.equal(rows.filter(r=>r.pantryId==='knoflook').length,1);
 const adjustment={unit:B.adjustmentUnit(courgette),stock:1};
 checks={...checks,[B.adjustmentKey(courgette)]:adjustment,[garlic.key]:true,[B.prefsKey]:{...B.remember(B.preferences({}),'Tandpasta'),exportFormat:'plain',order:[...B.departments].reverse(),categories:{'tekst:tandpasta':'Voorraad en overige'}}};
 close(B.purchaseRow(courgette,checks).purchaseQty,base.qty,'partial stock');
 const personal={favorites:[id],ingredientChecks:{},basket,basketChecks:checks,notes:{},cookProgress:{},pantry:p.get()};
 const diary=D.newState();
 const restored=A.parseBackup(clone({app:'mijn-kookboek-alle-gegevens',version:1,exportedAt:'2026-12-08T06:00:00Z',data:{personal,diary}}),D.cleanData,p,store);
 A.writeAtomic(store,A.personalWrites(restored.personal));
 const loaded=A.readPersonal(store,pantry(store));
 assert.deepEqual(loaded,personal);
 const restoredEngine=engine(catalog,loaded.basket,loaded.ingredientChecks,loaded.basketChecks);
 const restoredRows=restoredEngine.basketItems(),restoredCourgette=restoredRows.find(r=>r.pantryId==='courgette');
 close(restoredCourgette.qty,courgette.qty,'restore exact demand');
 const shopping=[...restoredRows,...B.manualRows(loaded.basketChecks).filter(r=>!B.parseManual(r.name))];
 const text=B.exportList(shopping,r=>restoredEngine.basketAmount(B.purchaseRow(r,loaded.basketChecks)),r=>r.manual?r.checked:B.savedStatus(r,loaded.basketChecks)===true,B.preferences(loaded.basketChecks));
 assert.match(text,/Tandpasta/);assert.doesNotMatch(text,/^Knoflook —|^GROENTE EN FRUIT$|^EXTRA BOODSCHAPPEN$/m);
 assert.equal(text.split('\n').filter(l=>l.startsWith('Courgette')).length,1);
 const more={...loaded.basket,[k]:{...loaded.basket[k],servings:6}};
 const increased=engine(catalog,more,{},checks).basketItems();
 const next=B.revalidateChecks(restoredRows,increased,checks);
 assert.deepEqual(next[B.adjustmentKey(courgette)],adjustment);
 assert.deepEqual(next[B.prefsKey],checks[B.prefsKey]);
 assert.equal(B.savedStatus(increased.find(r=>r.pantryId==='knoflook'),next),false);
 const cleared=B.clearList(next);assert.equal(B.manualRows(cleared).length,0);assert.deepEqual(cleared[B.prefsKey],checks[B.prefsKey]);
 assert.equal(JSON.stringify(catalog),original);
});

test('Dezelfde bevestigde receptvoorraad wordt eenmaal verrekend bij losse en weekmenuporties',()=>{
 const r={id:'voorraadtest',title:'Voorraadtest',servings:2,ingredients:[{name:'Kipfilet',qty:200,unit:'g'}]};
 const k=key(r.id),e=entry(r,2),week='weekmenu:2026-12-07:'+k;
 const confirmation=B.setIngredientCheck(r.ingredients,1,undefined,0,true,S.ingredientQty);
 for(const basket of [{[k]:e,[week]:{...e}},{[week]:{...e},[k]:e}]){
  const b=engine([r],basket,{[k]:confirmation});
  const rows=b.basketItems();
  assert.equal(rows.length,1);
  close(rows[0].qty,200,'slechts eenmaal 200 g in huis');
  assert.equal(b.alreadyHomeFromRecipes().length,1);
  assert.equal(b.basketEntryCheckStatus(basket[k],r,r.id).indices.length+b.basketEntryCheckStatus(basket[week],r,r.id).indices.length,1);
 }
 const four=B.setIngredientCheck(r.ingredients,2,undefined,0,true,S.ingredientQty);
 assert.equal(engine([r],{[k]:e,[week]:{...e}},{[k]:four}).basketItems().length,0);
 // Bij één opgeschaalde vermelding blijft de bestaande herbevestiging gelden.
 close(engine([r],{[k]:entry(r,4)},{[k]:confirmation}).basketItems()[0].qty,400,'opschalen vraagt herbevestiging');
});
test('Optioneel uitgesloten receptvoorraad verbruikt geen bevestiging; onbekende hoeveelheid is eenmalig',()=>{
 const r={id:'voorraadtest',title:'Voorraadtest',servings:2,ingredients:[{name:'Kipfilet',qty:200,unit:'g',optional:true},{name:'Zout',qty:null,unit:'naar smaak'}]};
 const k=key(r.id),e=entry(r,2),week='weekmenu:2026-12-07:'+k;
 let state=B.setIngredientCheck(r.ingredients,1,undefined,0,true,S.ingredientQty);
 state=B.setIngredientCheck(r.ingredients,1,state,1,true,S.ingredientQty);
 const b=engine([r],{[k]:e,[week]:{...e,includeOptional:true}},{[k]:state});
 const rows=b.basketItems();
 assert.equal(rows.some(x=>x.pantryId==='kipfilet'),false);
 assert.equal(rows.some(x=>x.pantryId==='zout'),true);
 assert.equal(b.alreadyHomeFromRecipes().filter(x=>x.name==='Zout').length,1);
 assert.equal(b.alreadyHomeFromRecipes().filter(x=>x.name==='Kipfilet').length,1);
});

test('Boodschappenweek wordt afgeleid van lijstbronnen en wijzigingen in porties',()=>{
 const days=Array.from({length:7},(_,i)=>'2026-12-'+String(i+7).padStart(2,'0'));
 const k='r:klassiek',w='weekmenu:'+days[0]+':'+k;
 const basket={[w]:{id:'r',servings:3,weekBatches:[1,2]},[k]:{id:'r',servings:4}};
 const plan={[days[0]]:{recipe:k,servings:2},[days[1]]:{recipe:k,servings:1}};
 let state=B.weekSelection(plan,days,basket);
 assert.deepEqual(state.activeWeeks,[days[0]]);
 assert.equal(state.upToDate,true);
 assert.equal(state.totals.get(k),3);
 assert.deepEqual(B.weekSelection({...plan,[days[1]]:{recipe:k,servings:2}},days,basket).changes,[{recipeKey:k,before:3,after:4,beforeBatches:[1,2],afterBatches:[2,2]}]);
 assert.deepEqual(B.weekSelection({},days,basket).changes,[{recipeKey:k,before:3,after:0,beforeBatches:[1,2],afterBatches:[]}]);
 assert.equal(B.weekSelection({},days,basket).applied,true);
 assert.equal(B.weekSelection(plan,days,{[k]:basket[k]}).applied,false);
 assert.equal(B.weekSelection(plan,days,basket,()=>false).upToDate,false);
 assert.ok(B.weekSelection(plan,days,basket,()=>false).error);
 const mixed={...basket,['weekmenu:2026-12-14:'+k]:{id:'r',servings:1}};
 state=B.weekSelection(plan,days,mixed);
 assert.equal(state.upToDate,false);assert.equal(state.other.length,1);
 assert.deepEqual(state.activeWeeks,[days[0],'2026-12-14']);
});
