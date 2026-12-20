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
  ...(Array.isArray(step?.timers)?{timers:step.timers}:{}),
  ...(step?.timerAlternatives===true?{timerAlternatives:true}:{}),
  ...(view.timerContexts?.[index]?{timerContext:view.timerContexts[index]}:{}),
  // Indices verwijzen naar de ingrediënten van de gekozen receptvariant.
  ingredientIndices:typeof step==='object'&&Array.isArray(step.ingredientIndices)?step.ingredientIndices:null
 }));
}


/* Suggesties zijn controlemomenten, geen garantie op gaarheid.
   Bij ontbrekende of dubbelzinnige tijden blijft de handmatige timer beschikbaar. */
const timedAction=/(?:bak(?:ken|t)?|aanbra|braad|braden|bruin(?:en)?|rooster|verwarm|opwarm|voorkoo|kook|koken|gaar|gar(?:en|ing)|stoof|stov|pruttel|inkoo|karamell|marineer|marineren|rijz|rust|uitlek|opstij|koel|glaceer|glaceren|bind(?:en|t)?|wok|fruit|smelt|slink|week|weken|inleg|ontdooi|grill|frituur|airfryer)/i;
const fractions={'¼':.25,'½':.5,'¾':.75,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
function durationRanges(text){
 const numeric=value=>{
  const m=String(value).match(/^([0-9]+(?:[.,][0-9]+)?)([¼½¾⅛⅜⅝⅞]?)$/);
  return m?Number(m[1].replace(',','.'))+(fractions[m[2]]||0):NaN;
 };
 const rx=/(\d+(?:[.,]\d+)?[¼½¾⅛⅜⅝⅞]?)(?:\s*(?:[–—-]|tot)\s*(\d+(?:[.,]\d+)?[¼½¾⅛⅜⅝⅞]?))?\s*(uur|uren|minuten|minuut|min|seconden|seconde|sec)\b/gi;
 return [...String(text||'').matchAll(rx)].map(m=>{
  const unit=m[3].toLowerCase(),factor=/^u/.test(unit)?3600:/^s/.test(unit)?1:60;
  return {seconds:Math.round(numeric(m[1])*factor),maxSeconds:Math.round(numeric(m[2]||m[1])*factor)};
 }).filter(r=>r.seconds>0&&r.seconds<=r.maxSeconds);
}
function inferStepTimerSuggestion(step){
 const duration=String(step?.duration||'').toLowerCase();
 const title=String(step?.title||'').toLowerCase();
 const body=String(step?.body||'').toLowerCase();
 // Geen relatieve eindtijd, verpakkingstijd of samengestelde deelduur raden.
 if(/^(?:tijdens|laatste|volgens)\b/.test(duration)||/\bvolgens\b/.test(duration))return null;
 let ranges=durationRanges(duration);
 if(ranges.length===1){
  const beforeParallel=duration.split(/\b(?:tijdens|tegelijk|parallel aan|samen met)\b/)[0];
  const bodyRelevant=timedAction.test(body)&&!/\b(?:serveren|opdienen|afwerken en serveren|voorbereiden)\b/.test(title);
  if(!timedAction.test(title+' '+beforeParallel)&&!bodyRelevant)return null;
  // Een begeleidende taak (bijvoorbeeld saus maken tijdens ovenbakken) is geen oventijd.
  if(!timedAction.test(title+' '+beforeParallel)&&/\b(?:tegelijk|tijdens)\b/.test(duration))return null;
  // Een verpakkingsduur in een gecombineerde voorbereidingsstap niet invullen.
  if(/\b(?:voorbereiden|snijden)\b/.test(title)&&/\bvolgens (?:de |aanwijzingen op de )?verpakking\b/.test(body)&&!/\b(?:bak|rooster|airfryer)/.test(title))return null;
 }else if(!duration){
  // Alleen een eenduidige actieve/wachttijd uit een concrete bereidingszin.
  if(!timedAction.test(title))return null;
  const sentences=body.split(/(?<=[.!?])\s+/);
  const candidates=sentences.filter(line=>timedAction.test(line)&&!/\b(?:laatste|voordat|vóór|binnen|bewaar|koelkast bewaren|volgens|optioneel|zo nodig)\b/.test(line)&&!/\d[.:]\d{2}\s*uur/.test(line)).flatMap(durationRanges);
  if(candidates.length!==1)return null;
  ranges=candidates;
 }else return null;
 const range=ranges[0];
 return range&&validSeconds(range.seconds)&&validSeconds(range.maxSeconds)?{...range,perSide:/per kant/.test(duration||body)}:null;
}
function validTimerSpec(spec){
 if(!spec||typeof spec.label!=='string'||!spec.label.trim())return false;
 if(spec.manual===true||spec.external===true)return !(spec.manual&&spec.external)&&spec.seconds===undefined&&spec.maxSeconds===undefined;
 return validSeconds(spec.seconds)&&validSeconds(spec.maxSeconds)&&spec.maxSeconds>=spec.seconds;
}
function cookStepTimers(step){
 if(Array.isArray(step?.timers))return step.timers.filter(validTimerSpec);
 const inferred=inferStepTimerSuggestion(step);
 return inferred?[{label:step.title||'Bereiding',...inferred}]:[];
}
// Alternatieve apparaten zijn één bereiding per ronde, geen reeks verplichte
// timers. Behoud de gekozen optie binnen de sessie en herstel een gebruikte
// methode aan de hand van de laatst bewaarde timer van deze stap.
function timerEntryLabel(step,spec){
 const label=spec?.label||step.title;
 return label+(spec?.perSide?' (per kant)':spec?.perBatch?' (per ronde)':'');
}
function timerChoiceForStep(step,preferred,timers=[]){
 const options=cookStepTimers(step);
 if(step.timerAlternatives===true){
  if(preferred===-1||Number.isInteger(preferred)&&options[preferred]&&!options[preferred].external)return preferred;
  for(const entry of [...timers].reverse()){
   if(entry.step!==step.index)continue;
   const candidate=options.findIndex(spec=>!spec.external&&timerEntryLabel(step,spec)===entry.label);
   if(candidate>=0)return candidate;
  }
 }
 const first=options.findIndex(t=>!t.external&&!t.optional);
 return first>=0?first:options.findIndex(t=>!t.external);
}
function cookStepTimerSuggestion(step){
 return cookStepTimers(step).find(t=>validSeconds(t.seconds))||null;
}
function cookStepTimerMinutes(step){
 const suggestion=cookStepTimerSuggestion(step);
 return suggestion?Math.ceil(suggestion.seconds/60):null;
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
function validSeconds(value){return Number.isInteger(value)&&value>=1&&value<=14400}
function tick(timer,now){
 if(!timer.running)return timer;
 const remainingSec=currentSeconds(timer,now);
 return {...timer,remainingSec,running:remainingSec>0,finished:remainingSec<=0};
}
function action(timer,value,now){
 return actionSeconds(timer,validMinutes(value)?value*60:NaN,now);
}
function actionSeconds(timer,value,now){
 timer=tick(timer,now);
 if(timer.running)return {kind:'pause',timer:{...timer,remainingSec:currentSeconds(timer,now),running:false}};
 if(timer.durationSec&&!timer.finished)return {kind:'resume',timer:{...timer,endsAt:now+timer.remainingSec*1000,running:true}};
 if(!validSeconds(value))return {kind:'invalid',timer};
 const durationSec=value;
 return {kind:'start',timer:{durationSec,remainingSec:durationSec,running:true,endsAt:now+durationSec*1000,finished:false}};
}
function extendTimer(timer,seconds,now){
 const current=tick(timer,now);
 if(!validSeconds(seconds)||!current.durationSec)return current;
 const remaining=currentSeconds(current,now)+seconds;
 if(!validSeconds(remaining))return current;
 return {...current,durationSec:Math.max(current.durationSec,remaining),remainingSec:remaining,finished:false,running:current.running||current.finished,endsAt:now+remaining*1000};
}
function tickTimers(timers,now){
 let completed=0;
 const next=timers.map(entry=>{
  const timer=tick(entry.timer,now);
  if(!entry.timer.finished&&timer.finished)completed++;
  return {...entry,timer};
 });
 return {timers:next,completed};
}
// Een timer is een herinnering, geen bewijs van een afgeronde bereiding.
function timerEntryContext(step,spec){
 const context=step?.timerContext;
 if(!context)return null;
 return {...context,resource:context.detachedTimers?.includes(spec?.label)?null:context.resource};
}
function timerResourceConflicts(timers,step,now){
 const context=step?.timerContext;
 if(!context?.resource)return [];
 return timers.filter(e=>e.step!==step.index&&e.context?.resource===context.resource&&currentSeconds(e.timer,now)>0&&!e.timer.finished);
}
function unfinishedTimers(timers,now){
 return timers.filter(e=>!e.timer.finished&&currentSeconds(e.timer,now)>0);
}
function repeatTimer(timer,now,originalSeconds=timer.durationSec){
 return actionSeconds(emptyTimer(),originalSeconds,now).timer;
}
function timerOverview(timers,now){
 const finished=timers.filter(e=>e.timer.finished||currentSeconds(e.timer,now)===0);
 const running=unfinishedTimers(timers,now).filter(e=>e.timer.running).sort((a,b)=>a.timer.endsAt-b.timer.endsAt);
 const paused=unfinishedTimers(timers,now).filter(e=>!e.timer.running);
 return {finished,running,paused,next:running[0]||null};
}
// Een geplande maaltijd heeft een eigen voortgang, los van de receptnotities.
function sessionKey(recipeKey,day){return day?'gepland:'+day+':'+recipeKey:recipeKey;}
const timerStoragePrefix='mijn-kookboek-timers-v1:';
function timerStorageKey(owner,key){return timerStoragePrefix+encodeURIComponent(owner)+':'+encodeURIComponent(key);}
function validSavedTimer(entry,count){
 const t=entry?.timer;
 return Number.isSafeInteger(entry?.id)&&entry.id>0&&Number.isInteger(entry.step)&&entry.step>=0&&entry.step<count&&
 typeof entry.label==='string'&&entry.label.length>0&&entry.label.length<=500&&validSeconds(entry.initialSeconds)&&
 typeof entry.perSide==='boolean'&&typeof entry.perBatch==='boolean'&&
 (!entry.context||(typeof entry.context.label==='string'&&entry.context.label.length<=500&&
 (entry.context.resource===null||typeof entry.context.resource==='string'||entry.context.resource===undefined)))&&
 t&&validSeconds(t.durationSec)&&Number.isInteger(t.remainingSec)&&t.remainingSec>=0&&t.remainingSec<=14400&&
 typeof t.running==='boolean'&&typeof t.finished==='boolean'&&Number.isFinite(t.endsAt)&&t.endsAt>=0&&
 !(t.running&&t.finished)&&(t.finished?t.remainingSec===0:t.remainingSec>0);
}
function restoreTimers(record,key,basis,count,now){
 if(!record||record.version!==1||record.key!==key||record.basis!==basis||
 !Number.isFinite(record.savedAt)||record.savedAt>now||now-record.savedAt>86400000||
 !Array.isArray(record.timers)||record.timers.length>12||
 !record.timers.every(e=>validSavedTimer(e,count))||
 new Set(record.timers.map(e=>e.id)).size!==record.timers.length)return null;
 return tickTimers(record.timers,now);
}
function resumeIndex(count,state={}){
 return state.done?0:Math.max(0,Math.min(count-1,Number(state.step)||0));
}
// Compare the actual preparation and quantities, including composed steps.
 // Photos, notes and nutritional-only revisions do not invalidate cooking.
function cookBasis(view,servings){
 const value=JSON.stringify([servings,view.servings,view.servingUnit,view.ingredients,view.herbs||[],view.steps?.map(step=>{if(typeof step!=='object'||!step)return step;const {timers,...rest}=step;return rest;}),view.cookPlan||[],view.planning||null]);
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
return {sessionKey,timerStorageKey,restoreTimers,cookSteps,unfinishedTimers,repeatTimer,timerOverview,timerEntryContext,timerResourceConflicts,timerEntryLabel,timerChoiceForStep,cookStepTimerMinutes,cookStepTimerSuggestion,cookStepTimers,validTimerSpec,durationRanges,cookTimerText,emptyTimer,currentSeconds,validMinutes,validSeconds,tick,action,actionSeconds,extendTimer,tickTimers,resumeIndex,resumeStatus,cookBasis,progress,relevantIngredients};
});
