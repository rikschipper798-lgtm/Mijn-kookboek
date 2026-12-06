/* Zuivere kookmodusberekeningen; browser, opslag, geluid en DOM blijven bij de pagina. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CookbookMode=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
function cookSteps(view,mult,scaledStepBody){
 return (view.steps||[]).map((step,index)=>({
  index:index,
  title:typeof step==='string'?'Stap '+(index+1):step.title||'Stap '+(index+1),
  duration:typeof step==='string'?'':step.duration||'',
  body:scaledStepBody(view,step,mult),
  // Indices verwijzen naar de ingrediënten van de gekozen receptvariant.
  ingredientIndices:typeof step==='object'&&Array.isArray(step.ingredientIndices)?step.ingredientIndices:null
 }));
}


/* Toon de keukentimer alleen bij een bereiding met echte bak-/wachttijd.
   De timer is beperkt tot 4 uur; voor nachtrijs gebruik je beter een alarm. */
function cookStepTimerMinutes(step){
 const duration=String(step?.duration||'').toLocaleLowerCase('nl-NL');
 const title=String(step?.title||'').toLocaleLowerCase('nl-NL');
 if(!duration||/\b(?:laatste|tijdens|volgens)\b/.test(duration))return null;
 if(!/(?:bak|aanbra|rooster|verwarm|voorkook|koken|gaar|stoof|stov|pruttel|inkook|karamell|marineer|marineren|narijz|nachtrijz|rust|uitlek|opstijf|koel|glaceer|binden|bindt|voorverwarm|\bbereiden\b)/.test(title+" "+duration))return null;
 const fractions={'¼':.25,'½':.5,'¾':.75,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
 const numeric=value=>{
  const m=String(value).match(/^([0-9]+(?:[.,][0-9]+)?)([¼½¾⅛⅜⅝⅞]?)$/);
  return m?Number(m[1].replace(',','.'))+(fractions[m[2]]||0):NaN;
 };
 const values=[];
 const rx=/(\d+(?:[.,]\d+)?[¼½¾⅛⅜⅝⅞]?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?[¼½¾⅛⅜⅝⅞]?))?\s*(uur|minuten|min|seconden|sec)\b/g;
 for(const m of duration.matchAll(rx)){
  const n=numeric(m[2]||m[1]);
  const minutes=m[3]==='uur'?n*60:(m[3]==='sec'||m[3]==='seconden'?n/60:n);
  if(Number.isFinite(minutes))values.push(Math.ceil(minutes));
 }
 const suggestion=values.length?Math.max(...values):null;
 return suggestion!==null&&suggestion>=1&&suggestion<=240?suggestion:null;
}
function cookTimerText(seconds){
 const total=Math.max(0,Math.ceil(seconds));
 return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');
}

function emptyTimer(){return {durationSec:0,remainingSec:0,running:false,endsAt:0,finished:false}}
function currentSeconds(timer,now){
 return timer.running?Math.max(0,Math.ceil((timer.endsAt-now)/1000)):timer.remainingSec;
}
function validMinutes(value){return Number.isInteger(value)&&value>=1&&value<=240}
function tick(timer,now){
 if(!timer.running)return timer;
 const remainingSec=currentSeconds(timer,now);
 return {...timer,remainingSec,running:remainingSec>0,finished:remainingSec<=0};
}
function action(timer,value,now){
 if(timer.running)return {kind:'pause',timer:{...timer,remainingSec:currentSeconds(timer,now),running:false}};
 if(timer.durationSec&&!timer.finished)return {kind:'resume',timer:{...timer,endsAt:now+timer.remainingSec*1000,running:true}};
 if(!validMinutes(value))return {kind:'invalid',timer};
 const durationSec=value*60;
 return {kind:'start',timer:{durationSec,remainingSec:durationSec,running:true,endsAt:now+durationSec*1000,finished:false}};
}
function resumeIndex(count,state={}){
 return state.done?0:Math.max(0,Math.min(count-1,Number(state.step)||0));
}
// Compare the actual preparation and quantities, including composed steps.
 // Photos, notes and nutritional-only revisions do not invalidate cooking.
function cookBasis(view,servings){
 const value=JSON.stringify([servings,view.servings,view.servingUnit,view.ingredients,view.herbs||[],view.steps,view.cookPlan||[],view.planning||null]);
 let hash=14695981039346656037n;
 for(let i=0;i<value.length;i++)hash=BigInt.asUintN(64,(hash^BigInt(value.charCodeAt(i)))*1099511628211n);
 return hash.toString(16).padStart(16,'0');
}
function resumeStatus(count,state={},basis){
 const reset=!state.done&&Number(state.step)>0&&(state.basis!==basis||state.step>=count);
 return {index:reset?0:resumeIndex(count,state),reset};
}
function progress(index,done,basis){return {step:index,done:Boolean(done),...(basis?{basis}:{})}}
function relevantIngredients(items,step,showAll){
 return showAll||step.ingredientIndices===null?items:step.ingredientIndices.map(index=>items[index]).filter(Boolean);
}
return {cookSteps,cookStepTimerMinutes,cookTimerText,emptyTimer,currentSeconds,validMinutes,tick,action,resumeIndex,resumeStatus,cookBasis,progress,relevantIngredients};
});
