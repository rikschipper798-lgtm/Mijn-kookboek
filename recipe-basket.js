/* Boodschappenberekeningen zonder DOM, browseropslag of cloudschrijfacties. */
(function(root,factory){
 'use strict';
 const api=factory(typeof module==='object'&&module.exports?require('./ingredients.js'):root.CookbookIngredients);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CookbookBasket=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Ingredients){
 'use strict';
const {normalizedUnit,basketName,basketConversion,conversion,profile:basketProfile,sourceAmount:basketSourceAmount,shopKey,legacyShopKey,pieceEquivalent,savedStatus,PIECE_WEIGHTS:SHOP_PIECE_WEIGHTS,BREAD_SLICE_GRAMS,SHOP_PLURALS}=Ingredients;
// Exact recipe-line identity, not the shopping alias: fresh/dried, groups,
 // units and linked preparations must not silently inherit one another's check.
function ingredientKeys(items){
 const base=items.map(i=>JSON.stringify([i.name,i.unit,i.group||'',i.componentRecipeId||'',i.readyMadeName||'']));
 const counts=new Map(),seen=new Map();
 for(const k of base)counts.set(k,(counts.get(k)||0)+1);
 return base.map((k,i)=>{
  if(counts.get(k)===1)return k;
  // Ambiguous repeated rows are separated by their original quantity and
  // occurrence. A change to an ambiguous row requires reconfirmation.
  const part=JSON.stringify([k,items[i].qty]);
  const n=seen.get(part)||0;seen.set(part,n+1);
  return JSON.stringify([part,n]);
 });
}
function neededQty(item,mult,scale){
 return item.qty===null||item.qty===undefined?null:scale(item,mult);
}
function ingredientCheckStatus(items,mult,state,scale){
 const keys=ingredientKeys(items);
 const records=state?.format===2&&Array.isArray(state.entries)?state.entries:[];
 const byKey=new Map(records.filter(r=>r&&typeof r.key==='string').map(r=>[r.key,r.qty]));
 const indices=[];
 for(const [index,item] of items.entries()){
  const key=keys[index],needed=neededQty(item,mult,scale);
  if(!byKey.has(key))continue;
  const have=byKey.get(key);
  if(needed===null?have===null:Number.isFinite(needed)&&Number.isFinite(have)&&have>=needed-1e-8)indices.push(index);
 }
 return {indices,review:(Array.isArray(state)&&state.length>0)||records.length>indices.length};
}
function setIngredientCheck(items,mult,state,index,marked,scale){
 const keys=ingredientKeys(items);
 if(!Number.isInteger(index)||index<0||index>=items.length)return state;
 const entries=new Map((state?.format===2&&Array.isArray(state.entries)?state.entries:[])
  .filter(r=>r&&keys.includes(r.key)).map(r=>[r.key,r.qty]));
 if(marked)entries.set(keys[index],neededQty(items[index],mult,scale));
 else entries.delete(keys[index]);
 return {format:2,entries:[...entries].map(([key,qty])=>({key,qty}))};
}
// Een weekrecept blijft één winkelbron, maar de bereidingen hebben elk hun
// eigen schaalronde. Oude lijstregels zonder verdeling blijven één bereiding
// tot de gebruiker het weekmenu bewust opnieuw verwerkt.
function entryBatches(entry){
 const b=entry.weekBatches;
 return Array.isArray(b)&&b.length>=2&&b.length<=7&&b.every(n=>Number.isInteger(n)&&n>=1)&&
  b.reduce((sum,n)=>sum+n,0)===entry.servings?[...b].sort((a,b)=>a-b):[entry.servings];
}
function create({aliases,recipes,findRecipe=id=>recipes.find(r=>r.id===id),basket,checked,allIngredients,viewFor,portions,listKey,scaledIngredientQty,fmtQty,amount,title,number,manualChecks={}}){
// Een basisrecept kan als kant-en-klaar product worden gekocht of worden
// uitgesplitst in grondstoffen op basis van de werkelijke opbrengst.
function componentRecipe(item){
 if(!item||!item.componentRecipeId)return null;
 const base=recipes.find(r=>r.id===item.componentRecipeId);
 return base&&Number(base.outputQty)>0&&base.outputUnit===item.unit?base:null;
}
function componentMode(entry,index){
 return entry.componentModes&&entry.componentModes[index]==='buy'?'buy':'make';
}
function hasOptionalIngredients(view,entry,visited=new Set()){
 return allIngredients(view).some((item,index)=>{
  if(item.optional)return true;
  const component=componentRecipe(item);
  if(!component||visited.has(component.id))return false;
  if(!visited.size&&componentMode(entry,index)==='buy')return false;
  return hasOptionalIngredients(component,entry,new Set([...visited,component.id]));
 });
}
// Een bevestigde receptregel is een eindige voorraad, niet opnieuw beschikbaar
// voor iedere vermelding van hetzelfde recept. Verdeel per exacte receptvariant
// en regel; dek alleen volledige regels af (bestaande veilige opschaalregel).
const multipliers=(entry,view)=>entryBatches(entry).map(n=>Math.max(1,number(n))/portions(view));
const entryScale=(entry,view)=>(item)=>multipliers(entry,view).reduce((sum,m)=>sum+scaledIngredientQty(item,m),0);
function entryAmount(item,entry,view){
 if(item.qty===null||item.qty===undefined)return amount(item,1);
 return amount({...item,qty:entryScale(entry,view)(item),scaleFixed:false,scaleRoundTo:0},1);
}
let allocatedChecks;
function allocateChecks(){
 const groups=new Map(),result=new Map();
 for(const [key,entry] of Object.entries(basket)){
  if(!entry?.id)continue;
  const recipe=findRecipe(entry.id);
  if(!recipe)continue;
  const variant=entry.variantId||'klassiek',identity=listKey(recipe.id,variant);
  if(!groups.has(identity))groups.set(identity,[]);
  groups.get(identity).push({key,entry,recipe,variant});
 }
 for(const [identity,entries] of groups){
  if(entries.length<2)continue;
  const state=checked[identity],records=state?.format===2&&Array.isArray(state.entries)?state.entries:[];
  const remaining=new Map(records.map(record=>[record.key,record.qty]));
  // Kleine behoeften eerst; gelijke behoeften op stabiele bronsleutel.
  entries.sort((a,b)=>a.entry.servings-b.entry.servings||a.key.localeCompare(b.key,'nl'));
  for(const {entry,recipe,variant} of entries){
   const view=viewFor(recipe,variant),items=allIngredients(view),keys=ingredientKeys(items);
   const mult=Math.max(1,number(entry.servings))/portions(view),indices=[];
   const scale=entryScale(entry,view),status=ingredientCheckStatus(items,mult,state,scale);
   for(const index of status.indices){
    const item=items[index],key=keys[index];
    if(item.optional&&entry.includeOptional===false)continue;
    if(!remaining.has(key))continue;
    const have=remaining.get(key),need=neededQty(item,mult,scale);
    if(need===null&&have===null){indices.push(index);remaining.delete(key);}
    else if(Number.isFinite(need)&&Number.isFinite(have)&&have>=need-1e-8){
     indices.push(index);remaining.set(key,Math.max(0,have-need));
    }
   }
   result.set(entry,{indices,review:status.review||status.indices.some(i=>!(items[i].optional&&entry.includeOptional===false)&&!indices.includes(i))});
  }
 }
 return result;
}
function basketEntryCheckStatus(entry,view,recipeId){
 if(!allocatedChecks)allocatedChecks=allocateChecks();
 return allocatedChecks.get(entry)||ingredientCheckStatus(allIngredients(view),Math.max(1,number(entry.servings))/portions(view),checked[listKey(recipeId,entry.variantId||'klassiek')],entryScale(entry,view));
}
function basketIngredients(entry,view,recipeId){
 const available=new Set(basketEntryCheckStatus(entry,view,recipeId).indices);
 const rows=[];
 function expand(item,factor,mode,visited){
  if(item.optional&&entry.includeOptional===false)return;
  const component=componentRecipe(item);
  if(component&&mode!=='buy'&&!visited.has(component.id)){
   const next=scaledIngredientQty(item,factor)/Number(component.outputQty);
   for(const sub of allIngredients(component))expand(sub,next,'make',new Set([...visited,component.id]));
   return;
  }
  rows.push({item:component&&mode==='buy'?{...item,name:item.readyMadeName||item.name}:item,mult:factor});
 }
 allIngredients(view).forEach((item,index)=>{
  if(!available.has(index))for(const mult of multipliers(entry,view))expand(item,mult,componentMode(entry,index),new Set([recipeId]));
 });
 return rows;
}
function basketItems(){
 const combined=new Map();
 const inputs=[];
 for(const entry of Object.values(basket)){
  if(!entry||!entry.id)continue;
  const recipe=findRecipe(entry.id);
  if(!recipe)continue;
  const view=viewFor(recipe,entry.variantId);
  for(const {item,mult} of basketIngredients(entry,view,recipe.id))inputs.push({item,mult,source:title(view)});
 }
 for(const manual of manualRows(manualChecks)){
  const item=parseManual(manual.name);
  if(item)inputs.push({item,mult:1,manual});
 }
 for(const {item,mult,source,manual} of inputs){
   const split=['peper en zout','zout en peper'].includes(basketName(item.name))
    ?[{...item,name:'Zout'},{...item,name:'Zwarte peper'}]:[item];
   split.forEach(ingredient=>{
    const p=basketProfile(ingredient);
    if(!p)return;
    const key=shopKey(p,ingredient);
    const oldKey=ingredient.name.trim().toLowerCase()+'|'+normalizedUnit(ingredient.unit);
    const oldCombinedKey=basketName(ingredient.name)+'|'+basketConversion(ingredient.unit).group;
    if(!combined.has(key))combined.set(key,{
     key,name:p.name,pantryId:Ingredients.canonical(ingredient.name),unit:p.unit||p.base,qty:0,numeric:false,text:false,optional:true,
     type:p.type,base:p.base,size:p.size,grams:0,gratedGrams:0,originalUnits:new Set(),legacyKeys:new Set(),legacyGroups:new Map(),legacyShopGroups:new Map(),recipeNeeds:new Map(),recipeSources:new Set(),manualSources:[],manualQty:0,recipeQty:0,approxWeight:false,approxVolume:false
    });
    const row=combined.get(key);
    if(manual)row.manualSources.push(manual);else row.recipeSources.add(source);
    row.legacyKeys.add(oldKey);row.legacyKeys.add(oldCombinedKey);row.legacyGroups.set(oldCombinedKey,oldKey);
    const oldShop=legacyShopKey(ingredient);
    if(!row.legacyShopGroups.has(oldShop))row.legacyShopGroups.set(oldShop,new Map());
    row.legacyShopGroups.get(oldShop).set(oldCombinedKey,oldKey);
    row.originalUnits.add(normalizedUnit(ingredient.unit).toLowerCase());
    row.optional=row.optional&&Boolean(ingredient.optional);
    if(p.id==='paprika'&&basketName(ingredient.name).startsWith('rode paprika'))row.name='Paprika (rood)';
    if(ingredient.qty===null||ingredient.qty===undefined){row.text=true;return}
    const scaled=ingredient.scaleRoundTo||ingredient.scaleFixed;
    const measure=conversion(ingredient);
    const needed=scaledIngredientQty(ingredient,mult);
    // Exact source need remains available separately from indicative shop conversion.
    const normalizedNeed=measure.group==='gewicht'?'g':measure.group==='volume'&&p.base==='ml'?'ml':measure.sourceUnit;
    const need=needed*(normalizedNeed==='g'&&measure.group==='gewicht'||normalizedNeed==='ml'&&measure.group==='volume'?measure.factor:1);
    if(Number.isFinite(need))row.recipeNeeds.set(normalizedNeed,(row.recipeNeeds.get(normalizedNeed)||0)+need);
    if(p.type==='weight'&&['tl','el'].includes(measure.sourceUnit))row.approxWeight=true;
    if(p.approximateDensity&&measure.group==='gewicht')row.approxVolume=true;
    const qty=basketSourceAmount(scaled?{...ingredient,qty:scaledIngredientQty(ingredient,mult)}:ingredient,p);
    if(qty!==null){
     const contribution=scaled?qty:qty*mult;
     row.qty+=contribution;
     if(manual)row.manualQty+=contribution;else row.recipeQty+=contribution;
     if(measure.group==='gewicht'){
      row.grams+=needed*measure.factor;
      // Preserve the combined stock/check key while retaining the form in the shopping list.
      if(['mozzarella','jong belegen kaas','cheddar'].includes(row.pantryId)&&basketName(ingredient.name).startsWith('geraspte ')){
       row.gratedGrams+=needed*measure.factor;
      }
     }
     row.numeric=true;
    }
    else row.text=true;
   });
 }
 for(const row of combined.values()){
  if(row.gratedGrams>0&&Math.abs(row.gratedGrams-row.qty)<1e-8)row.name='Geraspte '+row.pantryId;
 }
 return [...combined.values()].sort((a,b)=>a.name.localeCompare(b.name,'nl'));
}
function spoonHint(item){
 if(item.adjusted||item.text||item.base!=='ml'||!(item.qty>0&&item.qty<5)||
    !item.originalUnits?.size||![...item.originalUnits].every(u=>u==='tl'||u==='el'))return '';
 const teaspoons=item.qty/5;
 const label=fmtQty(teaspoons,'tl');
 return label==='0'?'':label+' tl';
}
function recipeNeedText(item){
 const singular={stuks:'stuk',teentjes:'teentje',plantjes:'plantje',blaadjes:'blaadje',bladen:'blad',plakken:'plak',plakjes:'plakje',sneetjes:'snee',snufjes:'snufje'};
 return [...item.recipeNeeds].map(([unit,qty])=>fmtQty(qty,unit)+' '+(qty<=1?(singular[unit]||unit):unit)).join(' + ');
}
function basketAmount(item){
 if(item.type==='pieces'){
  const n=item.numeric?Math.max(1,Math.ceil(item.qty-1e-8)):1;
  const buy=n+' '+(n===1?'stuk':'stuks');
  const grams=item.grams||0;
  if(grams>0&&SHOP_PIECE_WEIGHTS[item.pantryId]){
   const pieces=item.qty-grams/SHOP_PIECE_WEIGHTS[item.pantryId];
   const counted=pieces>1e-8?fmtQty(pieces,'stuks')+' '+(pieces<=1?'stuk':'stuks')+' + ':'';
   return 'ca. '+buy+' ('+counted+fmtQty(grams,'g')+' g nodig)';
  }
  if(item.numeric&&Math.abs(n-item.qty)>1e-8)return buy+' ('+fmtQty(item.qty,'stuks')+' '+(item.qty<=1?'stuk':'stuks')+' nodig)';
  return buy;
 }
 if(item.type==='pack'){
  const n=item.numeric?Math.max(1,Math.ceil(item.qty/item.size-1e-8)):1;
  const buy=(item.approxVolume?'ca. ':'')+n+' '+(n===1?item.unit:(SHOP_PLURALS[item.unit]||item.unit));
  if(item.base==='sneetjes'&&item.grams>0){
   const slices=item.qty-item.grams/BREAD_SLICE_GRAMS;
   const counted=slices>1e-8?fmtQty(slices,'sneetjes')+' '+(slices<=1?'snee':'sneetjes')+' + ':'';
   return buy+' ('+counted+fmtQty(item.grams,'g')+' g nodig)';
  }
  const spoon=spoonHint(item);
  const need=recipeNeedText(item)+(spoon?' ≈ '+spoon:'');
  return need?buy+' ('+need+' nodig)':buy;
 }
 if(!item.numeric)return item.text?(item.unit==='naar smaak'?'naar smaak':item.unit):'';
 if(item.type==='weight'||item.unit==='g'){
  const weight=item.qty>=1000?fmtQty(item.qty/1000,'kg')+' kg':fmtQty(item.qty,'g')+' g';
  if(!item.adjusted&&item.gratedGrams>0&&item.qty-item.gratedGrams>1e-8){
   return weight+' ('+fmtQty(item.qty-item.gratedGrams,'g')+' g ongeraspt + '+fmtQty(item.gratedGrams,'g')+' g geraspt)';
  }
  return item.approxWeight?'ca. '+weight+' ('+recipeNeedText(item)+' nodig)':weight;
 }
 if(item.unit==='ml'){
  const spoon=spoonHint(item);
  return item.qty>=1000?fmtQty(item.qty/1000,'l')+' l':fmtQty(item.qty,'ml')+' ml'+(spoon?' ('+spoon+')':'');
 }
 // Ook onbekende stukseenheden worden op hele winkelproducten afgerond.
 if(item.unit==='stuks'){
  const n=Math.max(1,Math.ceil(item.qty-1e-8));
  return n+' '+(n===1?'stuk':'stuks');
 }
 return amount({qty:item.qty,unit:item.unit},1);
}

function alreadyHomeFromRecipes(){
 const result=[];
 for(const entry of Object.values(basket)){
  if(!entry||!entry.id)continue;
  const recipe=findRecipe(entry.id);
  if(!recipe)continue;
  const view=viewFor(recipe,entry.variantId),items=allIngredients(view);
  const selected=basketEntryCheckStatus(entry,view,recipe.id).indices;
  for(const index of selected){
   if(!Number.isInteger(index)||index<0||index>=items.length)continue;
   const item=items[index];
   if(item.optional&&entry.includeOptional===false)continue;
   result.push({name:item.name,quantity:entryAmount(item,entry,view),recipe:title(view)});
  }
 }
 return result;
}

 return {componentRecipe,componentMode,entryAmount,hasOptionalIngredients,basketEntryCheckStatus,basketIngredients,basketItems,basketAmount,alreadyHomeFromRecipes};
}

// De actieve boodschappenweek volgt uit de bestaande bronvermeldingen.
// Geen tweede opslagstatus die kan afwijken na herstel of synchronisatie.
function weekSources(basket){
 return Object.entries(basket).filter(([key,entry])=>/^weekmenu:\d{4}-\d{2}-\d{2}:/.test(key)&&entry?.id)
  .map(([key,entry])=>({key,week:key.slice(9,19),recipeKey:key.slice(20),entry}));
}
function weekSelection(plan,days,basket,valid=()=>true){
 const week=days[0],sources=weekSources(basket),activeWeeks=[...new Set(sources.map(s=>s.week))].sort();
 const totals=new Map(),batches=new Map(),localSources=sources.filter(s=>s.week===week);
 const existing=new Map(localSources.map(s=>[s.recipeKey,s.entry.servings]));
 const previousBatches=new Map(localSources.map(s=>[s.recipeKey,entryBatches(s.entry)]));
 const other=sources.filter(s=>s.week!==week);
 let error='';
 for(const day of days){
  const entry=plan[day];
  if(!entry?.recipe)continue;
  if(!valid(entry.recipe)){error='Vervang eerst het ontbrekende recept in je weekmenu.';break;}
  const total=(totals.get(entry.recipe)||0)+entry.servings;
  if(!Number.isInteger(total)||total<1||total>1000){error='Kies maximaal 1000 porties per recept per week.';break;}
  totals.set(entry.recipe,total);
  const sizes=batches.get(entry.recipe)||[];
  sizes.push(entry.servings);batches.set(entry.recipe,sizes);

 }
 for(const sizes of batches.values())sizes.sort((a,b)=>a-b);
 const changes=error?[]:[...new Set([...existing.keys(),...totals.keys()])].map(recipeKey=>({
  recipeKey,before:existing.get(recipeKey)||0,after:totals.get(recipeKey)||0,
  beforeBatches:previousBatches.get(recipeKey)||[],afterBatches:batches.get(recipeKey)||[]
 })).filter(c=>c.before!==c.after||JSON.stringify(c.beforeBatches)!==JSON.stringify(c.afterBatches));
 return {week,activeWeeks,totals,batches,existing,other,changes,error,applied:existing.size>0,upToDate:!error&&existing.size>0&&!changes.length&&!other.length};
}

// Presentatie en export delen dezelfde winkelindeling; onbekende producten blijven zichtbaar.
const departments=['Groente en fruit','Vlees en vis','Zuivel en eieren','Brood en bakkerij','Diepvries','Voorraad en overige','Extra boodschappen'];
const manualPrefix='extra-boodschap:';
function manualRows(checks){
 return Object.entries(checks).filter(([key,value])=>key.startsWith(manualPrefix)&&key.length>manualPrefix.length&&typeof value==='boolean')
  .map(([key,checked])=>({key,name:key.slice(manualPrefix.length),checked,manual:true}));
}
// Only explicit numeric units or unambiguous counted produce are parsed.
 // Unknown names, ambiguous weights and mixed free text remain separate.
const countAliases={"paprika's":"paprika","paprikas":"paprika","eieren":"ei","uien":"ui","tomaten":"tomaat","wortels":"wortel","courgettes":"courgette","komkommers":"komkommer","sjalotten":"sjalot"};
function parseManual(value){
 const text=String(value||'').trim();
 const m=text.match(/^(\d+(?:[.,]\d+)?|[¼½¾]|\d+\/\d+)\s*(?:(kilogram|gram|milliliter|liter|stuks?|teentjes?|kg|ml|g|l)\s+)?(.+)$/iu);
 if(!m)return null;
 const n=m[1],fraction=n.split('/');
 const qty=({'¼':.25,'½':.5,'¾':.75})[n]??(fraction.length===2?Number(fraction[0])/Number(fraction[1]):Number(n.replace(',','.')));
 if(!Number.isFinite(qty)||qty<=0||qty>1000000)return null;
 const raw=m[3].trim().toLowerCase(),name=Object.prototype.hasOwnProperty.call(countAliases,raw)?countAliases[raw]:raw;
 if(!Ingredients.registeredName(name))return null;
 const canon=Ingredients.canonical(name);
 if(['peper en zout','zout en peper'].includes(canon))return null;
 const unit=({kilogram:'kg',gram:'g',milliliter:'ml',liter:'l',stuk:'stuks',teentje:'teentjes'})[(m[2]||'').toLowerCase()]||(m[2]||'').toLowerCase()|| (Object.prototype.hasOwnProperty.call(SHOP_PIECE_WEIGHTS,canon)?'stuks':'');
 if(!unit)return null;
 const item={name:name.charAt(0).toLocaleUpperCase('nl')+name.slice(1),qty,unit,optional:false};
 const profile= basketProfile(item);
 if(!profile||!Number.isFinite(basketSourceAmount(item,profile)))return null;
 return item;
}
const adjustmentPrefix='koop-aanpassing:';
function adjustmentKey(row){return adjustmentPrefix+row.key}
function adjustmentUnit(row){
 if(row.type==='pieces')return 'stuks';
 return ({pieces:'stuks',cloves:'teentjes',freshHerbs:'g',lettuce:'g'})[row.base]||row.base||row.unit;
}
function adjustment(row,checks){
 const data=checks[adjustmentKey(row)];
 if(!data||typeof data!=='object'||data.unit!==adjustmentUnit(row))return null;
 return data;
}
function purchaseRow(row,checks,defaultHome=false){
 const a=adjustment(row,checks);
 if(!row.numeric||row.text)return {...row,adjustment:a,purchaseQty:row.qty};
 // Explicit manual demand is a purchase request, not assumed pantry stock.
 const assumed=defaultHome?row.recipeQty:0;
 const stock=a?.stock??assumed;
 const need=Math.max(0,row.qty-stock);
 const qty=a?.fixed??need;
 const changed=Math.abs(qty-row.qty)>1e-8;
 return {...row,qty,purchaseQty:qty,stockQty:stock,adjustment:a,
  adjusted:changed,grams:changed?0:row.grams,
  recipeNeeds:changed?new Map([[adjustmentUnit(row),qty]]):row.recipeNeeds,
  approxWeight:changed?false:row.approxWeight,approxVolume:changed?false:row.approxVolume};
}
// Revalidate on increases regardless of the originating module. Preserve
// explicit partial stock, fixed purchase quantities and other preferences.
function revalidateChecks(before,after,checks){
 const previous=new Map(before.map(row=>[row.key,row])),next={...checks};
 for(const row of after){
  const old=previous.get(row.key);
  const sameForms=old&&(row.gratedGrams||0)<=(old.gratedGrams||0)+1e-8&&
   row.qty-(row.gratedGrams||0)<=old.qty-(old.gratedGrams||0)+1e-8;
  if(sameForms&&row.qty<=old.qty+1e-8&&row.manualQty<=(old.manualQty||0)+1e-8&&row.recipeQty<=(old.recipeQty||0)+1e-8&&(old.text||!row.text))continue;
  if(savedStatus(row,next)===true||row.manualSources?.some(m=>m.checked))next[row.key]=false;
  for(const manual of row.manualSources||[])if(next[manual.key]===true)next[manual.key]=false;
  if(savedStatus(row,next,'al-in-huis:')===true)next['al-in-huis:'+row.key]=false;
  if(row.manualSources?.length)delete next['al-in-huis-met-extra:'+row.key];
 }
 return next;
}
function manualKey(text,checks){
 const name=String(text||'').trim().replace(/\s+/g,' ');
 if(!name||name.length>120||/[\u0000-\u001f\u007f]/.test(name))return null;
 const existing=manualRows(checks).find(row=>row.name.toLocaleLowerCase('nl')===name.toLocaleLowerCase('nl'));
 return existing?existing.key:manualPrefix+name;
}
const prefsKey='boodschappen-voorkeuren';
const defaultPrefs=()=>({history:[],order:[...departments],categories:{},exportFormat:'categories'});
function preferences(checks={}){
 const p=checks[prefsKey];return p&&typeof p==='object'?{...defaultPrefs(),...p}:defaultPrefs();
}
function clearList(checks){return checks[prefsKey]?{[prefsKey]:checks[prefsKey]}:{}}
function remember(p,value){
 const key=basketName(value),existing=p.history.find(x=>basketName(x.text)===key);
 return {...p,history:[{text:value,count:Math.min(100000,(existing?.count||0)+1)},...p.history.filter(x=>basketName(x.text)!==key)].slice(0,60)};
}
const commonGroceries=['bananen','appels','peren','mandarijnen','druiven','aardbeien','blauwe bessen','kiwi','karnemelk','kwark','volkorenbrood','bolletjes','krentenbollen','croissants','tandpasta','toiletpapier','wasmiddel'];
function manualCategoryName(value){
 const parsed=parseManual(value);
 if(parsed)return parsed.name;
 const raw=basketName(value),stripped=raw.replace(/^\d+(?:[.,]\d+)?\s*(?:(?:kg|g|l|ml|liter|gram|stuks?|pak(?:ken)?|fles(?:sen)?|doos|zak(?:ken)?|bakje|potje)\s+)?/,'');
 return Ingredients.registeredName(stripped)||commonGroceries.includes(stripped)?stripped:raw;
}
function categoryIdentity(item){
 if(item.pantryId)return 'product:'+item.pantryId;
 const name=manualCategoryName(item.name);
 return Ingredients.registeredName(name)?'product:'+Ingredients.canonical(name):'tekst:'+basketName(name);
}
function department(item,prefs=defaultPrefs()){
 const override=prefs.categories[categoryIdentity(item)];
 if(departments.includes(override))return override;
 if(item.manual){
  const id=categoryIdentity(item);
  if(id.startsWith('product:'))return department({pantryId:id.slice(8)},prefs);
  const n=manualCategoryName(item.name);
  if(/^(bananen?|appels?|peren?|mandarijnen?|druiven|aardbeien|blauwe bessen|kiwi'?s?)$/.test(n))return departments[0];
  if(/^(melk|karnemelk|kwark|yoghurt|boter|eieren|kaas)$/.test(n))return departments[2];
  if(/^(brood|volkorenbrood|bolletjes|krentenbollen|croissants)$/.test(n))return departments[3];
  return departments[6];
 }
 const n=String(item.pantryId||item.name||'').toLowerCase();
 if(/diepvries|bladerdeeg|krulfriet|vanille-ijs|rustic fries/.test(n))return departments[4];
 if(/^(kip(dij|filet|gyros|schnitzel|pen)|runder(gehakt|rib|stoof)|biefstuk|bavette|varkens|half-om-half|achterham|salami|rookworst|pangasius|zalm|gerookte spek|spek|complete glutenvrije rundercarpaccio)/.test(n)&&!/bouillon|saus/.test(n))return departments[1];
 if(/^(ei$|eieren$|gepasteuriseerde eidooier|.*kaas|cheddar|mozzarella|feta|.*yoghurt|volle melk|melk$|slagroom|zure room|kookroom|.*roomboter|boter$|kruidenboter)/.test(n)&&!/chocolade|bladerdeeg/.test(n))return departments[2];
 if(/brood|flatbread|platbrood|wraps|tortilla|brioche/.test(n)&&!/paneermeel|kruim/.test(n))return departments[3];
 if(/^(.*aardappelen|.*aardappelschijfjes|krieltjes|paprika(?: \(rood\))?$|courgette|.*ui$|sjalot|tomaat$|cherrytomaten|wortel|komkommer|rode peper|knoflook$|.*champignons|verse (?!.*saus)|thaise basilicum|sla$|.*sla$|rucola|sperziebonen|citroen$|sinaasappel|frambozen|banaan|appel$|avocado|citroenrasp)/.test(n))return departments[0];
 return departments[5];
}
function grouped(rows,prefs=defaultPrefs()){
 return prefs.order.map(name=>({name,items:rows.filter(row=>department(row,prefs)===name)})).filter(group=>group.items.length);
}
function moveDepartment(p,name,delta){
 const order=[...p.order],i=order.indexOf(name),j=i+delta;
 if(i<0||j<0||j>=order.length||![-1,1].includes(delta))return p;
 [order[i],order[j]]=[order[j],order[i]];return {...p,order};
}
function suggestions(query,checks,limit=6){
 const p=preferences(checks),q=basketName(query);
 const existing=new Set(manualRows(checks).map(m=>basketName(m.name)));
 const available=text=>!existing.has(basketName(text));
 const history=p.history.filter(x=>available(x.text)&&(!q||basketName(x.text).includes(q))).sort((a,b)=>b.count-a.count).map(x=>x.text);
 if(!q)return history.slice(0,limit);
 const match=q.match(/^(\d+(?:[.,]\d+)?\s*(?:(?:kg|g|ml|l|liter|gram|stuks?)\s+)?)?(.+)$/);
 const prefix=match?.[1]||'',term=match?.[2]||q;
 const names=[...new Set([...Ingredients.registeredNames(),...commonGroceries])].filter(n=>basketName(n).startsWith(term)&&!['water','zout en peper','peper en zout'].includes(n)).sort((a,b)=>a.localeCompare(b,'nl'));
 const values=[...history,...names.map(n=>prefix+n)].filter(available);
 return [...new Map(values.map(v=>[basketName(v),v])).values()].slice(0,limit);
}
function bulkLines(value){
 const raw=String(value||'');
 if(raw.length>6000)return {error:'Maximaal 6000 tekens per invoer.'};
 const lines=raw.split(/\r?\n/).map(s=>s.trim().replace(/^(?:[-•]\s+|\[[ xX]\]\s*)/,'').trim()).filter(Boolean)
  .filter(s=>!departments.some(d=>s===d.toUpperCase()));
 if(!lines.length)return {error:'Vul minimaal één boodschap in.'};
 if(lines.length>50||lines.some(s=>!manualKey(s,{})))return {error:'Maximaal 50 boodschappen van elk 120 tekens. Er is niets toegevoegd.'};
 return {lines:lines.map(s=>{const m=s.match(/^(.+?)\s+—\s+(.+)$/);return m&&parseManual(m[2]+' '+m[1])?m[2]+' '+m[1]:s})};
}
function compactAmount(value){
 return String(value||'').replace(/\s+\([^()]*\bnodig\)$/u,'');
}
function exportList(rows,amount,isChecked,prefs=defaultPrefs()){
 const groups=grouped(rows.filter(row=>!isChecked(row)),prefs);
 const line=row=>{
  if(row.manual)return row.name;
  const quantity=compactAmount(amount(row));
  return row.name+(quantity?' — '+quantity:'')+(row.optional?' (optioneel)':'');
 };
 if(prefs.exportFormat==='plain')return groups.flatMap(group=>group.items.map(line)).join('\n');
 return groups.map(group=>group.name.toLocaleUpperCase('nl')+'\n'+group.items.map(line).join('\n')).join('\n\n');
}

return {weekSources,weekSelection,entryBatches,revalidateChecks,prefsKey,preferences,clearList,remember,categoryIdentity,moveDepartment,suggestions,bulkLines,parseManual,adjustmentKey,adjustmentUnit,adjustment,purchaseRow,departments,manualRows,manualKey,department,grouped,compactAmount,exportList,create,pieceEquivalent,normalizedUnit,basketName,basketConversion,savedStatus,ingredientCheckStatus,setIngredientCheck};
});
