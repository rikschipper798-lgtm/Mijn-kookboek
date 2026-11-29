/* Voedingsdagboek: validatie, berekeningen en automatische maaltijdplanning. Geen DOM of opslag. */
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./nutrition-entries.js'));
 else root.CookbookDiary=factory(root.CookbookNutrition);
})(typeof globalThis!=='undefined'?globalThis:this,function(Nutrition){
 'use strict';
 const DEFAULTS={kcal:2300,proteinG:160,carbsG:246,fatG:75,fiberG:37.5};
 const KEYS=['kcal','proteinG','carbsG','fatG','fiberG'];
 const MAX_DIARY_BYTES=1800000; // Conservative buffer below the 2 MiB database constraint.
 function utf8Bytes(str){
  let bytes=0;
  for(const c of str){const x=c.codePointAt(0);bytes+=x<128?1:x<2048?2:x<65536?3:4;}
  return bytes;
 }
 function diarySize(data){return utf8Bytes(JSON.stringify(data));}

 const validNum=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 const dateValid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&new Date(s+'T12:00:00').toLocaleDateString('sv-SE')===s;
 const SLOTS=['ontbijt','lunch'];
 const newState=()=>({goals:{...DEFAULTS},days:{},weekdayPresets:{},weekdayApplied:{},quickMeals:[]});

 function cleanData(data){
  if(!data||typeof data!=='object'||Array.isArray(data)||!data.goals||!data.days||typeof data.days!=='object'||Array.isArray(data.days))throw Error('Ongeldige gegevens.');
  const goals={};
  for(const key of KEYS){
   if(!validNum(data.goals[key])||data.goals[key]>(key==='kcal'?10000:1500))throw Error('Ongeldige richtwaarden.');
   goals[key]=data.goals[key];
  }
  if(goals.kcal<500)throw Error('Ongeldig caloriedoel.');
  const days={};
  const dates=Object.keys(data.days);
  if(dates.length>3650)throw Error('Te veel geregistreerde dagen.');
  for(const day of dates){
   if(!dateValid(day)||!Array.isArray(data.days[day])||data.days[day].length>100)throw Error('Ongeldige dagregistratie.');
   days[day]=data.days[day].map(item=>Nutrition.cleanEntry(item));
  }
  const weekdayPresets={};
   const raw=data.weekdayPresets===undefined?{}:data.weekdayPresets;
   if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Ongeldige standaardmaaltijden.');
   for(const slot of SLOTS){
    const p=raw[slot];if(p===undefined||p===null)continue;
    if(!p||typeof p.title!=='string'||!p.title.trim()||p.title.length>120||
       typeof p.enabled!=='boolean'||!dateValid(p.startDate)||!p.nutrition||
       !validNum(p.nutrition.kcal)||p.nutrition.kcal>10000||
       !KEYS.slice(1).every(k=>p.nutrition[k]===null||validNum(p.nutrition[k])&&p.nutrition[k]<=1000))
     throw Error('Ongeldige standaardmaaltijd.');
    weekdayPresets[slot]={title:p.title,enabled:p.enabled,startDate:p.startDate,
     nutrition:Object.fromEntries(KEYS.map(k=>[k,p.nutrition[k]]))};
   }
   const weekdayApplied={};
   const processed=data.weekdayApplied===undefined?{}:data.weekdayApplied;
   if(!processed||typeof processed!=='object'||Array.isArray(processed)||Object.keys(processed).length>3650)throw Error('Ongeldige werkdaggegevens.');
   for(const [day,slots] of Object.entries(processed)){
    if(!dateValid(day)||!Array.isArray(slots)||slots.length>2||!slots.every(slot=>SLOTS.includes(slot)))
      throw Error('Ongeldige werkdag.');
    weekdayApplied[day]=[...new Set(slots)];
   }
   const quickMeals=[];
   const storedQuick=data.quickMeals===undefined?[]:data.quickMeals;
   if(!Array.isArray(storedQuick)||storedQuick.length>50)throw Error('Ongeldige lijst standaardgerechten.');
   const quickIds=new Set();
   for(const meal of storedQuick){
    if(!meal||typeof meal.id!=='string'||!/^[a-z0-9-]{1,100}$/.test(meal.id)||quickIds.has(meal.id)||
       typeof meal.title!=='string'||!meal.title.trim()||meal.title.length>120||
       !meal.nutrition||!validNum(meal.nutrition.kcal)||meal.nutrition.kcal>10000||
       !KEYS.slice(1).every(k=>meal.nutrition[k]===null||validNum(meal.nutrition[k])&&meal.nutrition[k]<=1000))
     throw Error('Ongeldig standaardgerecht.');
    quickIds.add(meal.id);
    quickMeals.push({id:meal.id,title:meal.title.trim(),
     nutrition:Object.fromEntries(KEYS.map(k=>[k,meal.nutrition[k]]))});
   }
   return {goals,days,weekdayPresets,weekdayApplied,quickMeals};
 }

 function pendingEntry(entry){return entry.source==='preset'&&entry.confirmed===false;}
 function includedEntries(entries){return entries.filter(entry=>!pendingEntry(entry));}
 function totals(entries){
  const out={};const missing={};
  for(const key of KEYS){
   out[key]=entries.reduce((n,e)=>n+(validNum(e.nutrition[key])?e.nutrition[key]:0),0);
   missing[key]=entries.some(e=>!validNum(e.nutrition[key]));
  }
  return {out,missing};
 }

 function applyWeekdays(state,selectedDay,today,uniqueId){
  const reference=new Date(selectedDay+'T12:00:00');
  let changed=false;
  for(let i=0;i<7;i++){
   const d=new Date(reference);d.setDate(d.getDate()-i);
   const day=d.toLocaleDateString('sv-SE'),wd=d.getDay();
   if(day>today||wd<1||wd>5)continue;
   for(const slot of SLOTS){
    const preset=state.weekdayPresets[slot],done=state.weekdayApplied[day]||[];
    if(!preset||!preset.enabled||day<preset.startDate||done.includes(slot))continue;
    if(!state.days[day])state.days[day]=[];
    state.days[day].push({id:uniqueId(),source:'preset',presetSlot:slot,confirmed:false,
     title:'Standaard '+slot+': '+preset.title,nutrition:{...preset.nutrition}});
    state.weekdayApplied[day]=[...done,slot];changed=true;
   }
  }

  return changed;
 }
 function nutritionValid(n){return n&&n.per==='portie'&&KEYS.every(k=>validNum(n[k]));}
 function recipeView(r,v){
  return {title:r.title+(v?' — '+(v.label||v.title||v.id):r.variants?.length?' — '+(r.defaultVariantLabel||'Basisversie'):''),
   nutrition:v&&v.nutrition?v.nutrition:r.nutrition,
   version:v?.version||r.version||1,baseVersion:r.version||1,portionLabel:Nutrition.portionLabel({...r,...v})};
 }

 function buildRecipeOptions(recipes){
  if(!Array.isArray(recipes))throw Error('Ongeldige receptenlijst.');
   const recipeOptions=[];
   for(const r of recipes){
    if(!r||!r.id||!r.title)continue;
    if(nutritionValid(r.nutrition))recipeOptions.push({id:r.id,variant:'klassiek',...recipeView(r,null)});
    for(const v of r.variants||[]){
     if(v&&nutritionValid(v.nutrition))recipeOptions.push({id:r.id,variant:v.id,...recipeView(r,v)});
    }
   }
   recipeOptions.sort((a,b)=>a.title.localeCompare(b.title,'nl'));

  return recipeOptions;
 }
 function filterRecipeOptions(options,query=''){
  const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('nl-NL').replace(/[-_/]+/g,' ').replace(/\s+/g,' ').trim();
  const terms=normalize(query).split(' ').filter(Boolean);
  return options.map((option,index)=>({option,index})).filter(({option})=>terms.every(term=>normalize(option.title).includes(term)));
 }
 function weekOverview(state,selectedDay){
  const day=new Date(selectedDay+'T12:00:00'),rows=[];
  let sum=0,count=0;
  for(let i=0;i<7;i++){
   const d=new Date(day);d.setDate(d.getDate()-i);const iso=d.toLocaleDateString('sv-SE');
   const logged=state.days[iso]||[],confirmed=includedEntries(logged),v=totals(confirmed).out.kcal;
   if(confirmed.length){sum+=v;count++;}
   rows.push({date:iso,label:d.toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'}),kcal:v,confirmedCount:confirmed.length,loggedCount:logged.length});
  }
  return {rows,sum,count};
 }
 return {KEYS,SLOTS,MAX_DIARY_BYTES,validNum,dateValid,newState,diarySize,cleanData,pendingEntry,includedEntries,totals,applyWeekdays,buildRecipeOptions,filterRecipeOptions,weekOverview};
});
