// Stabiele onderdeelcodes uit de receptcatalogus; bestaande deellinks blijven geldig.
(function(root){
 'use strict';
 const fishRecipe='pangasius-tuinkruiden-sperziebonen-citroen-rosti';
 const NUTRIENTS=['kcal','proteinG','carbsG','fatG','fiberG'];
 const TYPES=['main','veg','side','extra'];
 const EQUIPMENT=['koekenpan','kookpan','oven','airfryer','grillpan','mengkom','snijplank','frituurpan'];
 const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])):value;
 // Review guard, not a security hash. Ignores title/photo/version-only revisions.
 function fingerprint(recipe){
  const value=JSON.stringify(stable({servings:recipe.servings,servingUnit:recipe.servingUnit,ingredients:recipe.ingredients,herbs:recipe.herbs||[],steps:recipe.steps,nutrition:recipe.nutrition}));
  let hash=2166136261;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
 }
 const isText=value=>typeof value==='string'&&value.trim().length>0;
 const validNutrition=n=>n&&NUTRIENTS.every(key=>Number.isFinite(n[key])&&n[key]>=0)&&n.kcal>0;
 function partErrors(source,p){
  const errors=[];
  if(!p||typeof p!=='object'||Array.isArray(p))return ['ongeldig onderdeel'];
  if(!/^[a-z][a-z0-9]{0,23}$/.test(p.key||'')||['oven','airfryer','groenteverdeeld','combi'].includes(p.key))errors.push('ongeldige of gereserveerde onderdeelcode');
  if(!TYPES.includes(p.type)||!isText(p.label)||!isText(p.shortLabel)||!isText(p.info))errors.push('categorie, naam of toelichting ontbreekt');
  if(!Number.isSafeInteger(p.order)||p.order<0)errors.push('ongeldige vaste volgorde');
  const ingredients=Array.isArray(source.ingredients)?source.ingredients:[];
  const steps=Array.isArray(source.steps)?source.steps:[];
  if(source.servings!==2||source.servingUnit!=='personen'||!ingredients.length||!steps.length||source.herbs?.length||steps.some(s=>!s||typeof s!=='object'||!Array.isArray(s.ingredientIndices)))errors.push('onderdeel vereist een bronrecept voor twee personen met ingrediënten en gestructureerde stappen');
  if(!Array.isArray(p.equipment)||!p.equipment.length||p.equipment.some(x=>!EQUIPMENT.includes(x)))errors.push('ongeldige apparatuur');
  if(p.type==='veg'&&(!Array.isArray(p.vegetables)||!p.vegetables.length||p.vegetables.some(x=>!ingredients.some(i=>i?.name===x))))errors.push('groentehoeveelheden verwijzen niet naar broningrediënten');
  const partial=p.mode==='selection';
  if(!partial&&p.mode!=='whole')errors.push('kies whole of selection');
  if(!partial&&(p.group!==undefined||p.groups!==undefined||p.names!==undefined||p.steps!==undefined))errors.push('volledig onderdeel mag geen selectie bevatten');
  if(partial){
   if(!Array.isArray(p.steps)||!p.steps.length||p.steps.some((x,i)=>!Number.isInteger(x)||x<0||x>=steps.length||(i>0&&x<=p.steps[i-1])))errors.push('ongeldige stapselectie');
   if([p.group!==undefined,p.groups!==undefined,p.names!==undefined].filter(Boolean).length!==1)errors.push('precies één ingrediëntselectie vereist');
   if(p.group!==undefined&&(!isText(p.group)||!ingredients.some(i=>i?.group===p.group)))errors.push('onbekende ingrediëntgroep');
   if(p.groups!==undefined&&(!Array.isArray(p.groups)||!p.groups.length||p.groups.some(g=>!ingredients.some(i=>i?.group===g))))errors.push('onbekende ingrediëntgroepen');
   if(p.names!==undefined&&(!Array.isArray(p.names)||!p.names.length||p.names.some(n=>!ingredients.some(i=>i?.name===n))))errors.push('onbekende ingrediënten');
   if(p.basis!==fingerprint(source)||!validNutrition(p.auditedNutrition))errors.push('bron gewijzigd: controleer selectie, stappen en voedingsaudit en vernieuw basis');
  }
  if(p.auditedNutrition!==undefined&&(!validNutrition(p.auditedNutrition)||!isText(p.basis)))errors.push('ongeldige voedingsaudit');
  if(p.stepOrder!==undefined&&(!Array.isArray(p.stepOrder)||p.stepOrder.some((x,i)=>!Number.isFinite(x)||x<0||x>99||(i>0&&x<p.stepOrder[i-1]))))errors.push('ongeldige stapvolgorde');
  return errors;
 }
 function validateCatalog(recipes){
  const errors=[],keys=new Set(),orders=new Set();
  for(const source of recipes){
   if(!source||source.composerParts===undefined)continue;
   if(!Array.isArray(source.composerParts)||!source.composerParts.length){errors.push(source.id+': composerParts moet een niet-lege lijst zijn');continue;}
   for(const p of source.composerParts){
    for(const error of partErrors(source,p))errors.push(source.id+' / '+(p?.key||'?')+': '+error);
    if(!p||typeof p!=='object')continue;
    if(keys.has(p.key))errors.push('dubbele onderdeelcode: '+p.key);
    if(orders.has(p.order))errors.push('dubbele onderdeelvolgorde: '+p.order);
    keys.add(p.key);orders.add(p.order);
   }
  }
  return errors;
 }
 function partsFor(recipes){
  if(!Array.isArray(recipes))return [];
  const parts=[];
  for(const source of recipes){
   if(!source||!Array.isArray(source.composerParts))continue;
   for(const p of source.composerParts){
    if(partErrors(source,p).length)continue;
    const audited=p.basis===fingerprint(source)&&validNutrition(p.auditedNutrition);
    const nutrition=audited?p.auditedNutrition:p.mode==='whole'&&validNutrition(source.nutrition)?source.nutrition:null;
    const info=p.mode==='whole'&&Number.isFinite(source.minutes)&&source.minutes>0?('ca. '+source.minutes+' min · '+p.equipment.join(' / ')):p.info;
    parts.push({...p,source:source.id,sourceVersion:source.version||1,nutrition,info});
   }
  }
  return parts.sort((a,b)=>a.order-b.order||a.key.localeCompare(b.key));
 }
 function mealNutrition(chosen,divideVegetables,vegetableCount){
  if(chosen.some(part=>!part.nutrition))return null;
  const result={per:'portie',portionLabel:'één bord voor één persoon',estimated:true,
   basis:'Schatting voor de gekozen onderdelen en groenteverdeling, inclusief de bijbehorende smaakmakers. Optionele ingrediënten zijn uitgesloten.'};
  for(const key of NUTRIENTS){
   let total=0;
   for(const part of chosen){
    const divisor=divideVegetables&&part.type==='veg'?vegetableCount:1;
    total+=part.nutrition[key]/divisor;
   }
   result[key]=key==='kcal'?Math.round(total/5)*5:Math.round(total*10)/10;
  }
  return result;
 }
 const vegetableSuffix='-groenteverdeeld';
 function equipmentPlan(keys,method='auto'){
  const has=key=>keys.includes(key);
  const usesOven=has('traybake')||has('zalm');
  const rosti=has('rosti')?(method==='auto'?(usesOven&&!has('friet')?'airfryer':'oven'):method):null;
  const messages=[];
  if(has('traybake')&&has('zalm')){
   messages.push('De traybake vraagt 210 °C hetelucht en de zalm 190 °C hetelucht. Rooster eerst de groenten en verlaag daarna de temperatuur voor de zalm.'+
    (has('friet')?' De friet kan intussen in de airfryer.':''));
  }
  if(rosti==='airfryer'&&has('friet')){
   messages.push('De rösti en friet gebruiken dezelfde airfryer. Bak in twee rondes of kies de oven voor de rösti.');
  }
  if(rosti==='oven'&&usesOven){
   const setting=has('traybake')?'210 °C hetelucht':'190 °C hetelucht';
   messages.push('Controleer de oventemperatuur op de röstiverpakking. Bij '+setting+' en voldoende ruimte kan de rösti bij de '+(has('traybake')?'traybake':'zalm')+'. Kies anders een aparte ronde of de airfryer.');
  }
  return {rosti,messages};
 }
 function combinationId(keys,divideVegetables=false,method='auto',recipes=[]){
  const chosen=partsFor(recipes).filter(p=>keys.includes(p.key));
  const split=divideVegetables&&chosen.filter(p=>p.type==='veg').length>1;
  return 'combi-'+chosen.map(p=>p.key).join('-')+(split?vegetableSuffix:'')+(keys.includes('rosti')&&['oven','airfryer'].includes(method)?'-'+method:'');
 }
 function independentStep(part,index,step){
  let body=step.body,duration=step.duration,title=step.title;
  if(part.key==='zalm'){
   if(index===0){title='Oven voorverwarmen';body=body.split(' Zet een ovenschaal')[0]+' Zet een ovenschaal klaar.';}
   if(index===4)body=body.replace(' ongeveer tegelijkertijd met de friet','');
   if(index===7)body=body.split(' Serveer direct met')[0]+' Serveer direct.';
  }
  if(part.key==='wortels')body=body.replace(' tijdens de laatste circa 5 minuten van de oventijd','');
  if(part.key==='rijst')body=body.split(' Bereid ondertussen')[0];
  if(part.key==='flatbread')body=body.replace(' ondertussen','');
  if(part.key==='salade')body+=' Schep de sla, komkommer en tomaat met de gemarineerde ui om.';
  if(part.key==='pasta'){
   duration='volgens verpakking';
   body='Breng een ruime pan water met een beetje zout aan de kook. Kook 180 g pasta volgens de aanwijzingen op de verpakking. Proef tegen het einde en giet af zodra de pasta beetgaar is.';
  }
  if(part.key==='rosti')body=body.split(' Plan de bereiding')[0];
  if(part.key==='pangasius'&&index===4)body=body.replace(/^Begin circa 9 minuten voordat de rösti klaar is\. /,'');
  if(part.key==='bonen'&&index===5){
   body=body.slice(body.indexOf('Smelt ')).replace('een tweede koekenpan','de leeggegoten kookpan');
   duration='3 minuten';
  }
  if(part.key==='bonen'&&index===7)body=body.split(' Verdeel de vis')[0];
  return {...step,title,body,duration};
 }
 // Lagere stapvolgordes beginnen eerder; volgorde binnen een onderdeel blijft intact.
 function resolve(id,recipes){
  if(typeof id!=='string'||!id.startsWith('combi-'))return null;
  const method=id.match(/-(oven|airfryer)$/)?.[1]||'auto';
  const selection=method==='auto'?id:id.slice(0,-method.length-1);
  const split=selection.endsWith(vegetableSuffix);
  const baseId=split?selection.slice(0,-vegetableSuffix.length):selection;
  const keys=baseId.slice(6).split('-'),chosen=partsFor(recipes).filter(p=>keys.includes(p.key));
  if(!chosen.length||id!==combinationId(keys,split,method,recipes)||chosen.filter(p=>p.type==='main').length>1)return null;
  const vegetableCount=chosen.filter(p=>p.type==='veg').length;
  const ingredients=[],planned=[],sourceIndices=new Map();
  const completeSource={
   'combi-zalm-wortels-friet':'zalm',
   'combi-pangasius-bonen-rosti':fishRecipe
  }[selection];
  for(const part of chosen){
   const source=recipes.find(r=>r.id===part.source);
   if(!source||source.servings!==2)return null;
   const divisor=split&&part.type==='veg'?vegetableCount:1;
   const indices=new Map();
   source.ingredients.forEach((item,i)=>{
    if(part.group&&part.group!==item.group)return;
    if(part.groups&&!part.groups.includes(item.group))return;
    if(part.names&&!part.names.includes(item.name))return;
    indices.set(i,ingredients.length);
    if(completeSource)sourceIndices.set(i,ingredients.length);
    ingredients.push({...item,qty:typeof item.qty==='number'?item.qty/divisor:item.qty,group:part.label});
   });
   let position=0;
   for(const index of part.steps||source.steps.keys()){
    if(!source.steps[index])return null;
    const step=independentStep(part,index,source.steps[index]);
    const refs=(step.quantityRefs||[]).filter(ref=>step.body.includes(ref.text));
    if(!indices.size||refs.some(ref=>'ingredientIndex' in ref&&!indices.has(ref.ingredientIndex)))return null;
    const mapped={...step,title:part.label+' · '+step.title,
     ingredientIndices:step.ingredientIndices.filter(i=>indices.has(i)).map(i=>indices.get(i)),
     quantityRefs:refs.map(ref=>'ingredientIndex' in ref?{...ref,ingredientIndex:indices.get(ref.ingredientIndex)}:ref)};
    if(divisor>1){
     mapped.dividedPortion=true;
     mapped.quantityRefs=mapped.quantityRefs.map(ref=>'perServing' in ref?{...ref,perServing:ref.perServing/divisor}:ref);
    }
    let order=part.stepOrder?.[position++]??99;
    if(keys.includes('traybake')&&keys.includes('zalm')){
     // Rond de ovenstappen van de traybake af voordat de zalm de oven nodig heeft.
     if(part.key==='traybake')order=position;
     if(part.key==='zalm'&&index===0){
      order=8;
      mapped.body='Haal de groenten uit de oven en houd ze afgedekt warm. Verlaag de oven naar 190 °C hetelucht. Zet een ovenschaal klaar.';
     }
    }
    planned.push({order,step:mapped});
   }

  }
  let steps=planned.sort((a,b)=>a.order-b.order).map(entry=>entry.step);
  let subtitle=chosen.map(p=>p.label+' ('+p.info+')').join(' · ')+'.';
  if(completeSource){
   const source=recipes.find(r=>r.id===completeSource);
   steps=source.steps.map(step=>({...step,
    ingredientIndices:step.ingredientIndices.map(i=>sourceIndices.get(i)),
    quantityRefs:step.quantityRefs.map(ref=>'ingredientIndex' in ref?{...ref,ingredientIndex:sourceIndices.get(ref.ingredientIndex)}:ref)
   }));
   subtitle=source.subtitle;
  }
  if(selection==='combi-schnitzel-bonen-rosti'){
   subtitle='Gebruik de oven of airfryer voor de rösti, een kookpan voor de bonen en een koekenpan voor de schnitzels. Paneer de kip terwijl de bonen koken. Begin ongeveer 10–12 minuten voordat de rösti klaar is met het bakken van de kip en werk intussen de bonen af.';
  }
  const equipment=equipmentPlan(keys,method);
  if(equipment.rosti){
   const rostiStep=steps.find(s=>s.body.includes('oven of airfryer'));
   if(rostiStep)rostiStep.body=rostiStep.body.replace('oven of airfryer','de '+equipment.rosti);
   subtitle=subtitle.replace('de oven of airfryer','de '+equipment.rosti).replace('oven of airfryer',equipment.rosti);
   if(rostiStep&&equipment.rosti==='oven'&&(keys.includes('zalm')||keys.includes('traybake')))
    rostiStep.body+=' Controleer of de verpakking dezelfde temperatuur voorschrijft als je andere ovengerecht. Gebruik anders een aparte ovenronde.';
   if(equipment.rosti==='airfryer'&&keys.includes('friet')){
    const fryStep=steps.find(s=>s.title.startsWith('Krokante airfryerfriet'));
    if(fryStep)fryStep.body='Haal eerst de gare rösti uit de airfryer. '+fryStep.body;
   }
  }
  // Alleen de ongewijzigde bronmaaltijd met dezelfde effectieve apparatuur
  // heeft een onderbouwde richttijd. Een afwijkend apparaat krijgt geen gok.
  const source=completeSource&&recipes.find(r=>r.id===completeSource);
  const sameEquipment=equipment.rosti===equipmentPlan(keys).rosti&&!equipment.messages.length;
  const total=source&&sameEquipment&&Number.isFinite(source.minutes)&&source.minutes>0?source.minutes:null;
  const timeReason=total!==null?'bronrecept':source&&!sameEquipment?'apparatuur':'combinatie';
  return {id,rostiMethod:method,equipment,plannedMinutes:total,timeReason,nutrition:mealNutrition(chosen,split,vegetableCount),nutritionNote:chosen.some(p=>!p.nutrition)?'Nog niet berekend voor alle gekozen onderdelen.':undefined,version:[...new Map(chosen.map(p=>[p.source,p.sourceVersion])).values()].reduce((a,b)=>a+b,0),sourceVersions:Object.fromEntries(chosen.map(p=>[p.source,p.sourceVersion])),partKeys:chosen.map(part=>part.key),divideVegetables:split,title:chosen.map(p=>p.key==='rosti'&&method!=='auto'?p.label+' ('+method+')':p.label).join(' + ')+(split?' (groenteportie verdeeld)':''),subtitle,ingredients,steps,servings:2,recipeType:'maaltijd',category:'Eigen combinatie',composed:true};
 }
 // Eén tijdsbeslissing voor samensteller, receptdetails, favorieten en filters.
 function timeEstimate(meal,servings=meal?.servings){
  if(!meal)return {minutes:null,reason:'combinatie'};
  if(!Number.isFinite(meal.plannedMinutes)||meal.plannedMinutes<=0)
   return {minutes:null,reason:meal.timeReason==='apparatuur'?'apparatuur':'combinatie'};
  if(servings!==meal.servings)return {minutes:null,reason:'porties'};
  return {minutes:meal.plannedMinutes,reason:'bronrecept'};
 }
 const api={partsFor,validateCatalog,fingerprint,combinationId,resolve,equipmentPlan,timeEstimate};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CookbookMeals=api;
})(globalThis);
