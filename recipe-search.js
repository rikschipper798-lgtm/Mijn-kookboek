/* Pure recipe selection; the page supplies presentation and personal-state accessors. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CookbookSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
function normalizeSearch(text){
 return String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('nl-NL').replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
}

// Alleen zoekbegrippen voor de collectie. Winkelproducten behouden hun eigen identiteit.
const ingredientFamilies={
 kip:['kipfilet','kipfilets','kipdij','kipdijen','kipdijfilet','kipdijfilets','kippendij','kippendijfilet','kippenvlees'],
 rijst:['jasmijnrijst','basmatirijst','zilvervliesrijst','risottorijst','sushirijst']
};
 function create({title,description,allIngredients,recipeTypeLabel,minutesFor,latestRevisionDate,personalLastCooked,personalCardRating}){
function ingredientMatches(recipe,terms,canonical){
 const ingredients=allIngredients(recipe).map(item=>{
  const product=canonical(item.name);
  const name=item.name.split(/\s+(?:voor|om te)\s+|\s*\(/i)[0];
  const words=normalizeSearch(product+' '+name).match(/[a-z0-9]+/g)||[];
  return {item,words:new Set(words)};
 });
 const matches=[];
 for(const term of terms){
  const key=normalizeSearch(canonical(term));
  const options=ingredients.filter(({words})=>words.has(term)||words.has(key)||(Object.hasOwn(ingredientFamilies,term)&&ingredientFamilies[term].some(word=>words.has(word))));
  const match=options.find(({item})=>!item.optional)||options[0];
  if(!match)return null;
  if(!matches.includes(match.item))matches.push(match.item);
 }
 return matches;
}
function textCandidates(recipe,terms,viewFor){
 if(!recipe.variants?.length)return [recipe];
 const variants=[{id:'klassiek',label:recipe.defaultVariantLabel||''},...recipe.variants];
 // De beschrijving en tags van de receptfamilie kunnen de andere versies noemen.
 // Als een term expliciet een versie aanwijst, hoort ook het tijdfilter daarbij.
 const familyTitle=normalizeSearch(title(recipe));
 const labelTerms=terms.filter(term=>!familyTitle.includes(term)&&variants.some(v=>normalizeSearch(v.label).includes(term)));
 return variants.filter(v=>labelTerms.every(term=>normalizeSearch(v.label).includes(term))).map(v=>({
  ...viewFor(recipe,v.id),id:recipe.id,variants:[],defaultVariantLabel:v.label,
  matchedVariant:v.id==='klassiek'?null:v.id
 }));
}
function searchable(r){
 const parts=[title(r),description(r),r.category,r.cuisine,r.kind,r.heat,r.defaultVariantLabel||'',recipeTypeLabel(r),r.recipeType||'',...(r.tags||[]),...allIngredients(r).map(i=>i.name)];
 for(const variant of r.variants||[]){
  parts.push(variant.label,description(variant),variant.cuisine,variant.kind,...(variant.tags||[]),...allIngredients(variant).map(i=>i.name));
 }
 return normalizeSearch(parts.filter(Boolean).join(' '));
}
function searchScore(r,terms){
 if(!terms.length)return 0;
 const titleText=normalizeSearch(title(r)),tags=normalizeSearch((r.tags||[]).join(' '));
 const ingredientsText=normalizeSearch(allIngredients(r).map(i=>i.name).join(' '));
 const cuisine=normalizeSearch([r.category,r.cuisine].join(' '));
 return terms.reduce((score,term)=>score+
  (titleText.includes(term)?12:0)+(tags.includes(term)?8:0)+
  (ingredientsText.includes(term)?6:0)+(cuisine.includes(term)?3:0),0);
}

 function select(recipes,{ingredientsOnly=false,search='',category='',time='',sort='recommended',recipeTypeFilter='',favoriteOnly=false,cookedOnly=false,favorites=new Set()}={}){
  const terms=normalizeSearch(search).split(' ').filter(Boolean);
 const records=recipes.map((recipe,index)=>({recipe,index,minutes:minutesFor(recipe)}));
 const matched=records.filter(({recipe,minutes})=>{
  if(category&&recipe.category!==category)return false;
  if(recipeTypeFilter&&recipe.recipeType!==recipeTypeFilter)return false;
  if(favoriteOnly&&!favorites.has(recipe.id))return false;
   if(cookedOnly&&!personalLastCooked(recipe))return false;
  if(time&&!Number.isFinite(minutes))return false;
  if(time==='long'&&minutes<=60)return false;
  if(time!==''&&time!=='long'&&minutes>Number(time))return false;
  if(ingredientsOnly&&terms.length)return Boolean(recipe.matchedIngredients);
  if(terms.length){const haystack=searchable(recipe);if(!terms.every(term=>haystack.includes(term)))return false;}
  return true;
 });
 const byName=(a,b)=>title(a.recipe).localeCompare(title(b.recipe),'nl');
 matched.sort((a,b)=>{
  if(sort==='newest')return String(b.recipe.date||'').localeCompare(String(a.recipe.date||''))||a.index-b.index;
   if(sort==='recently-updated')return String(latestRevisionDate(b.recipe)).localeCompare(String(latestRevisionDate(a.recipe)))||a.index-b.index;
  if(sort==='last-cooked')return personalLastCooked(b.recipe).localeCompare(personalLastCooked(a.recipe))||byName(a,b);
   if(sort==='my-rating')return personalCardRating(b.recipe)-personalCardRating(a.recipe)||byName(a,b);
   if(sort==='fastest')return a.minutes-b.minutes||byName(a,b);
  if(sort==='alphabetical')return byName(a,b)||a.index-b.index;
  if(ingredientsOnly&&terms.length){
   const optional=r=>r.recipe.matchedIngredients.filter(item=>item.optional).length;
   return optional(a)-optional(b)||a.index-b.index;
  }
  if(terms.length)return searchScore(b.recipe,terms)-searchScore(a.recipe,terms)||a.index-b.index;
  return a.index-b.index;
 });
 return matched.map(x=>x.recipe);

 }
 return {select,searchable,searchScore,ingredientMatches,textCandidates};
 }
 function hasActiveFilters({ingredientsOnly=false,search='',category='',time='',sort='recommended',recipeTypeFilter='',favoriteOnly=false,cookedOnly=false}={}){
  return Boolean(ingredientsOnly||normalizeSearch(search)||category||time||favoriteOnly||cookedOnly||recipeTypeFilter||sort!=='recommended');
 }
 return {normalizeSearch,hasActiveFilters,create};
});
