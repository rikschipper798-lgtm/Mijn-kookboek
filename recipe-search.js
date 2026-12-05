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

 function create({title,description,allIngredients,recipeTypeLabel,minutesFor,latestRevisionDate,personalLastCooked,personalCardRating}){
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

 function select(recipes,{search='',category='',time='',sort='recommended',recipeTypeFilter='',favoriteOnly=false,cookedOnly=false,favorites=new Set()}={}){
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
  if(terms.length)return searchScore(b.recipe,terms)-searchScore(a.recipe,terms)||a.index-b.index;
  return a.index-b.index;
 });
 return matched.map(x=>x.recipe);

 }
 return {select,searchable,searchScore};
 }
 function hasActiveFilters({search='',category='',time='',sort='recommended',recipeTypeFilter='',favoriteOnly=false,cookedOnly=false}={}){
  return Boolean(normalizeSearch(search)||category||time||favoriteOnly||cookedOnly||recipeTypeFilter||sort!=='recommended');
 }
 return {normalizeSearch,hasActiveFilters,create};
});
