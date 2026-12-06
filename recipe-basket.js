/* Boodschappenberekeningen zonder DOM, browseropslag of cloudschrijfacties. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CookbookBasket=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
function normalizedUnit(u){
 return ({stuk:'stuks',teentje:'teentjes',plantje:'plantjes',blaadje:'blaadjes',plak:'plakken',snee:'sneetjes',blad:'bladen'})[u]||u||'';
}
function basketName(name){
 return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('nl-NL');
}
function basketConversion(u){
 const unit=normalizedUnit(u).toLowerCase();
 const units={g:['gewicht','g',1],kg:['gewicht','g',1000],ml:['volume','ml',1],l:['volume','ml',1000],tl:['volume','ml',5],el:['volume','ml',15]};
 if(units[unit]){const [group,base,factor]=units[unit];return {group,unit:base,factor,sourceUnit:unit}}
 return {group:'eenheid:'+unit,unit:normalizedUnit(u),factor:1,sourceUnit:unit};
}

const SHOP_PIECE_WEIGHTS={paprika:160,courgette:300,ui:130,'gele ui':130,'rode ui':120,sjalot:45,tomaat:120,wortel:100,komkommer:350,'rode peper':20,ei:55};
const BREAD_SLICE_GRAMS=35;
function pieceEquivalent(item,n,aliases,format){
 const raw=basketName(item.name),name=aliases[raw]||raw;
 const weight=SHOP_PIECE_WEIGHTS[name];
 if(!weight||name==='ei'||!Number.isFinite(n)||n<=0)return '';
 const conversion=basketConversion(item.unit);
 if(conversion.sourceUnit==='stuks')return 'ca. '+Math.max(1,Math.round(n*weight))+' g';
 if(conversion.group!=='gewicht')return '';
 const pieces=Math.max(0.1,Math.round(n*conversion.factor/weight*10)/10);
 return 'ca. '+format(pieces,'stuks')+' '+(pieces<=1?'stuk':'stuks');
}
const SHOP_SPICES=new Set('chilipoeder|dille|gerookt paprikapoeder|gedroogde basilicum|knoflookpoeder|uienpoeder|komijn|komijnzaad|korianderblad|kaneel|kerrie|kurkuma|laurierblad|marjoraan|oregano|paprikapoeder|peterselie (gedroogd)|rozemarijn|tijm|zwarte peper|zout'.split('|'));

// De maten zijn gangbare supermarktverpakkingen, geen exacte merkvoorschriften.
const SHOP_PACKS={
 'tomatenpuree':['blikje',70,'g'], "grand'italia basilico pastasaus":['pot',400,'g'],
 'satésaus (bereid)':['pot',350,'g'],'instantgist':['zakje',7,'g'],
 'appelstroop':['pot',350,'ml'],'honing':['pot',350,'ml'],
 'mayonaise':['pot',450,'ml'],'mosterd':['pot',200,'ml'],
 'franse mosterd':['pot',200,'ml'],'dijonmosterd':['pot',200,'ml'],
 'sriracha':['fles',200,'ml'],'citroensap':['fles',200,'ml'],
 'balsamicoazijn':['fles',250,'ml'],'sojasaus':['fles',250,'ml'],
 'ketjap':['fles',250,'ml'],'olijfolie':['fles',500,'ml'],
 'zonnebloemolie':['fles',1000,'ml'],'olie':['fles',500,'ml'],
 'kookroom':['pakje',200,'ml'],'melk':['pak',1000,'ml'],
 'slagroom':['bekertje',250,'ml'],'runderbouillon':['pak',500,'ml'],
 'la trappe dubbel':['fles',330,'ml'],
 'bruin brood':['brood',20,'sneetjes'],'cheddar':['pak',8,'plakken']
};
const SHOP_PLURALS={potje:'potjes',pot:'potten',blikje:'blikjes',fles:'flessen',pakje:'pakjes',pak:'pakken',bekertje:'bekertjes',zakje:'zakjes',bol:'bollen',bosje:'bosjes',plantje:'plantjes',krop:'kroppen',brood:'broden'};

function create({aliases,recipes,findRecipe=id=>recipes.find(r=>r.id===id),basket,checked,allIngredients,viewFor,portions,listKey,scaledIngredientQty,fmtQty,amount,title,number}){
 const SHOP_ALIASES=aliases;
function basketProfile(item){
 const raw=basketName(item.name),name=SHOP_ALIASES[raw]||raw;
 if(name==='water'||name==='heet water voor stoom')return null; // Kraanwater is geen boodschap.
 const label=name.charAt(0).toLocaleUpperCase('nl-NL')+name.slice(1);
 if(SHOP_SPICES.has(name)){
  const size=name==='zout'?200:(name==='paprikapoeder'||name==='gerookt paprikapoeder'||name==='kerrie'?90:60);
  return {id:name,name:label,type:'pack',base:'ml',size,unit:'potje'};
 }
 if(Object.prototype.hasOwnProperty.call(SHOP_PIECE_WEIGHTS,name)){
  return {id:name,name:label,type:'pieces',base:'pieces',weight:SHOP_PIECE_WEIGHTS[name]};
 }
 if(name==='knoflook')return {id:name,name:label,type:'pack',base:'cloves',size:9,unit:'bol'};
 if(name==='verse basilicum'||name==='verse peterselie'){
  return {id:name,name:label,type:'pack',base:'freshHerbs',size:25,unit:name==='verse basilicum'?'plantje':'bosje'};
 }
 if(name==='sla'||name==='ijsbergsla')return {id:name,name:label,type:'pack',base:'lettuce',size:12,unit:'krop'};
 if(name==='bloem'||name==='tarwebloem'||name==='suiker'){
  return {id:name,name:label,type:'weight',base:'g',spoonGrams:name==='suiker'?12:10};
 }
 if(Object.prototype.hasOwnProperty.call(SHOP_PACKS,name)){
  const [unit,size,base]=SHOP_PACKS[name];
  return {id:name,name:label,type:'pack',unit,size,base};
 }
 const c=basketConversion(item.unit);
 if(c.group==='eenheid:stuks'||c.group==='eenheid:plantjes')return {id:name,name:label,type:'pieces',base:'pieces'};
 return {id:name+'|'+c.group,name:item.name,type:'raw',base:c.unit,group:c.group};
}
function basketSourceAmount(item,p){
 const n=Number(item.qty),c=basketConversion(item.unit),u=c.sourceUnit;
 if(!Number.isFinite(n))return null;
 if(p.base==='pieces'){
  if(c.group==='gewicht')return n*c.factor/(p.weight||120);
  return n;
 }
 if(p.base==='cloves')return n;
 if(p.base==='freshHerbs'){
  if(c.group==='gewicht')return n*c.factor;
  if(u==='plantjes')return n*25;
  if(u==='blaadjes')return n*0.5; // Richtgewicht per basilicumblaadje.
  if(u==='el')return n*4;
  if(u==='tl')return n*1.5;
  return n*25;
 }
 if(p.base==='lettuce'){
  if(c.group==='gewicht')return n*c.factor/12;
  return n;
 }
 if(p.base==='g'){
  if(c.group==='gewicht')return n*c.factor;
  if(u==='el')return n*(p.spoonGrams||15);
  if(u==='tl')return n*(p.spoonGrams||15)/3;
  return n;
 }
 if(p.base==='ml'){
  if(c.group==='volume')return n*c.factor;
  if(c.group==='gewicht')return n*c.factor; // Benadering: 1 g ~= 1 ml voor sauzen.
  return n;
 }
 if(p.base==='sneetjes'&&p.id==='bruin brood'&&c.group==='gewicht')return n*c.factor/BREAD_SLICE_GRAMS;
 if(p.base==='sneetjes'||p.base==='plakken')return n;
 return n*c.factor;
}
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
function basketIngredients(entry,view,recipeId){
 const mult=Math.max(1,number(entry.servings))/portions(view);
 const available=new Set(Array.isArray(checked[listKey(recipeId,entry.variantId)])?checked[listKey(recipeId,entry.variantId)]:[]);
 const rows=[];
 function expand(item,factor,mode,visited){
  if(item.optional&&entry.includeOptional===false)return;
  const component=componentRecipe(item);
  if(component&&mode!=='buy'&&!visited.has(component.id)){
   const next=factor*Number(item.qty)/Number(component.outputQty);
   for(const sub of allIngredients(component))expand(sub,next,'make',new Set([...visited,component.id]));
   return;
  }
  rows.push({item:component&&mode==='buy'?{...item,name:item.readyMadeName||item.name}:item,mult:factor});
 }
 allIngredients(view).forEach((item,index)=>{
  if(!available.has(index))expand(item,mult,componentMode(entry,index),new Set([recipeId]));
 });
 return rows;
}
function basketItems(){
 const combined=new Map();
 for(const entry of Object.values(basket)){
  if(!entry||!entry.id)continue;
  const recipe=findRecipe(entry.id);
  if(!recipe)continue;
  const view=viewFor(recipe,entry.variantId);
  for(const {item,mult} of basketIngredients(entry,view,recipe.id)){
   const split=['peper en zout','zout en peper'].includes(basketName(item.name))
    ?[{...item,name:'Zout'},{...item,name:'Zwarte peper'}]:[item];
   split.forEach(ingredient=>{
    const p=basketProfile(ingredient);
    if(!p)return;
    const key='winkel:'+p.id+(p.type==='raw'?'|'+p.group:'');
    const oldKey=ingredient.name.trim().toLowerCase()+'|'+normalizedUnit(ingredient.unit);
    const oldCombinedKey=basketName(ingredient.name)+'|'+basketConversion(ingredient.unit).group;
    if(!combined.has(key))combined.set(key,{
     key,name:p.name,pantryId:(SHOP_ALIASES[basketName(ingredient.name)]||basketName(ingredient.name)),unit:p.unit||p.base,qty:0,numeric:false,text:false,optional:true,
     type:p.type,base:p.base,size:p.size,grams:0,originalUnits:new Set(),legacyKeys:new Set(),legacyGroups:new Map()
    });
    const row=combined.get(key);
    row.legacyKeys.add(oldKey);row.legacyKeys.add(oldCombinedKey);row.legacyGroups.set(oldCombinedKey,oldKey);
    row.originalUnits.add(normalizedUnit(ingredient.unit).toLowerCase());
    row.optional=row.optional&&Boolean(ingredient.optional);
    if(p.id==='paprika'&&basketName(ingredient.name)==='rode paprika')row.name='Paprika (rood)';
    if(ingredient.qty===null||ingredient.qty===undefined){row.text=true;return}
    const scaled=ingredient.scaleRoundTo||ingredient.scaleFixed;
    const qty=basketSourceAmount(scaled?{...ingredient,qty:scaledIngredientQty(ingredient,mult)}:ingredient,p);
    if(qty!==null){
     row.qty+=scaled?qty:qty*mult;
     const conversion=basketConversion(ingredient.unit);
     if(conversion.group==='gewicht')row.grams+=scaledIngredientQty(ingredient,mult)*conversion.factor;
     row.numeric=true;
    }
    else row.text=true;
   });
  }
 }
 return [...combined.values()].sort((a,b)=>a.name.localeCompare(b.name,'nl'));
}
function basketAmount(item){
 if(item.type==='pieces'){
  const n=item.numeric?Math.max(1,Math.ceil(item.qty-1e-8)):1;
  const buy=n+' '+(n===1?'stuk':'stuks');
  const grams=item.grams||0;
  if(grams>0){
   const pieces=item.qty-grams/SHOP_PIECE_WEIGHTS[item.pantryId];
   const counted=pieces>1e-8?fmtQty(pieces,'stuks')+' '+(pieces<=1?'stuk':'stuks')+' + ':'';
   return 'ca. '+buy+' ('+counted+fmtQty(grams,'g')+' g nodig)';
  }
  if(item.numeric&&Math.abs(n-item.qty)>1e-8)return buy+' ('+fmtQty(item.qty,'stuks')+' '+(item.qty<=1?'stuk':'stuks')+' nodig)';
  return buy;
 }
 if(item.type==='pack'){
  const n=item.numeric?Math.max(1,Math.ceil(item.qty/item.size-1e-8)):1;
  const buy=n+' '+(n===1?item.unit:(SHOP_PLURALS[item.unit]||item.unit));
  if(item.base==='sneetjes'&&item.grams>0){
   const slices=item.qty-item.grams/BREAD_SLICE_GRAMS;
   const counted=slices>1e-8?fmtQty(slices,'sneetjes')+' '+(slices<=1?'snee':'sneetjes')+' + ':'';
   return buy+' ('+counted+fmtQty(item.grams,'g')+' g nodig)';
  }
  if(item.grams>0&&[...item.originalUnits].every(u=>basketConversion(u).group==='gewicht'))return buy+' ('+fmtQty(item.grams,'g')+' g nodig)';
  return buy;
 }
 if(!item.numeric)return item.text?(item.unit==='naar smaak'?'naar smaak':item.unit):'';
 if(item.type==='weight'||item.unit==='g'){
  return item.qty>=1000?fmtQty(item.qty/1000,'kg')+' kg':fmtQty(item.qty,'g')+' g';
 }
 if(item.unit==='ml')return item.qty>=1000?fmtQty(item.qty/1000,'l')+' l':fmtQty(item.qty,'ml')+' ml';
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
  const selected=checked[listKey(recipe.id,entry.variantId)];
  if(!Array.isArray(selected))continue;
  const mult=Math.max(1,number(entry.servings))/portions(view);
  for(const index of selected){
   if(!Number.isInteger(index)||index<0||index>=items.length)continue;
   const item=items[index];
   if(item.optional&&entry.includeOptional===false)continue;
   result.push({name:item.name,quantity:amount(item,mult),recipe:title(view)});
  }
 }
 return result;
}

 return {componentRecipe,componentMode,hasOptionalIngredients,basketIngredients,basketItems,basketAmount,alreadyHomeFromRecipes};
}
return {create,pieceEquivalent,normalizedUnit,basketName,basketConversion};
});
