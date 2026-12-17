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
  const value=JSON.stringify(stable({servings:recipe.servings,servingUnit:recipe.servingUnit,ingredients:recipe.ingredients,herbs:recipe.herbs||[],steps:recipe.steps?.map(step=>{if(typeof step!=='object'||!step)return step;const {timers,...rest}=step;return rest;}),nutrition:recipe.nutrition}));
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

 // Planning metadata is reviewed per source step. A stale whole-recipe profile
 // falls back to relative instructions; it never invents a numeric estimate.
 function planningErrors(source,p){
  if(p.planning===undefined)return [];
  const plan=p.planning,errors=[];
  if(!plan||typeof plan!=='object'||!isText(plan.basis)||typeof plan.cold!=='boolean'||!Number.isFinite(plan.sourceMinutes)||plan.sourceMinutes<=0||!Number.isInteger(plan.finishFrom)||plan.finishFrom<0||!Array.isArray(plan.tasks)||plan.finishFrom>=plan.tasks.length||plan.tasks.length!==(p.steps||source.steps||[]).length)return ['ongeldig tijdsprofiel'];
  for(const [i,task] of plan.tasks.entries()){
   if(!task||!['active','wait','package','optional'].includes(task.mode)){errors.push('ongeldige planningstaak');continue;}
   if(task.resource!==null&&!EQUIPMENT.includes(task.resource)&&!(task.resource==='rosti'&&p.key==='rosti'))errors.push('ongeldig planningsapparaat');
   if(task.mode==='wait'&&!task.resource)errors.push('wachttaak vereist apparatuur');
   if(task.checkEvery!==undefined&&(task.mode!=='wait'||!Number.isInteger(task.checkEvery)||task.checkEvery<2||task.checkEvery>60))errors.push('ongeldig controle-interval');
   if(task.overlapNext!==undefined&&(task.overlapNext!==true||task.mode!=='wait'||i+2>=plan.tasks.length||i>=plan.finishFrom||plan.tasks[i+1]?.mode!=='active'||plan.tasks[i+1]?.resource))errors.push('ongeldige expliciete overlap');
   if(task.mode==='package'){if(task.min!==null||task.max!==null||!task.resource)errors.push('verpakkingstijd moet onbekend blijven');}
   else if(!Number.isInteger(task.min)||!Number.isInteger(task.max)||task.min<0||task.max<task.min||task.max>240||(task.mode==='optional'?(task.min!==0||task.max!==0):task.min<1))errors.push('ongeldige tijdsbandbreedte');
  }
  return errors;
 }
 function currentPlanning(source,part){
  return part.planning&&part.planning.basis===fingerprint(source)&&part.planning.sourceMinutes===source.minutes&&!planningErrors(source,part).length?part.planning:null;
 }
 const resourceName={oven:'oven',airfryer:'airfryer',koekenpan:'koekenpan',kookpan:'kookpan',grillpan:'grillpan',frituurpan:'frituurpan'};
 // Conservative list scheduling, backwards from a common target. One cook,
 // one appliance of each kind; no simultaneous hands-on tasks. Oven waiting
 // still reserves brief monitoring moments. No timing is inferred from free text.
 function schedule(tasks,bound,priority='main'){
  const occupied=new Map(),placed=[];
  const busy=(resource,start,end)=>(occupied.get(resource)||[]).some(([a,b])=>start<b&&a<end);
  const reserve=(resource,start,end)=>{if(start===end)return;if(!occupied.has(resource))occupied.set(resource,[]);occupied.get(resource).push([start,end]);};
  const remaining=new Map(),endByPart=new Map();
  for(const task of tasks){if(!remaining.has(task.key))remaining.set(task.key,[]);remaining.get(task.key).push(task);}
  function attention(task,start,end){
   if(start===end)return [];
   if(task.mode!=='wait')return [[start,end]];
   // Oven needs loading, a halfway check/turn and unloading. The cook remains nearby.
   const points=new Set([start,end-1]);
   if(task.checkEvery!==undefined){
    for(let t=start+task.checkEvery;t<end;t+=task.checkEvery)points.add(t);
   }else if(end-start>=8&&!task.overlapNext)points.add(start+Math.floor((end-start)/2));
   return [...points].map(t=>[t,t+1]);
  }
  function block(list){
   const last=list.at(-1),first=last.position>=last.finishFrom?last.finishFrom:last.position;
   const group=list.filter(t=>t.position>=first);
   return {last,group,finish:last.position>=last.finishFrom};
  }
  while([...remaining.values()].some(list=>list.length)){
   const candidates=[...remaining.values()].filter(list=>list.length).map(block);
   const rank=x=>x.last.cold?-1000:x.finish?
    1000+(priority==='main'?(x.last.type==='main'?200:x.last.key==='flatbread'?100:0):priority==='oven'?(x.group.some(t=>t.mode==='wait')?250:x.last.type==='main'?100:0):x.last.key==='flatbread'?250:x.last.type==='main'?100:0):0;
   candidates.sort((a,b)=>rank(b)-rank(a)||b.last.order-a.last.order||a.last.sequence-b.last.sequence);
   const {last,group}=candidates[0],list=remaining.get(last.key);
   list.splice(list.length-group.length);
   const length=group.reduce((sum,t)=>sum+t[bound],0);
   const next=placed.find(t=>t.key===last.key&&t.position===last.position+1);
   const afterNext=placed.find(t=>t.key===last.key&&t.position===last.position+2);
   const allowOverlap=group.length===1&&last.overlapNext&&next&&afterNext;
   const priorWait=list.at(-1)?.overlapNext;
   const latest=allowOverlap?Math.min(afterNext.start,next.start+length-1):(endByPart.get(last.key)??0)-(priorWait?1:0);
   let end=latest,start=end-length;
   function segments(){
    let cursor=start;
    return group.map(t=>{const s=cursor;cursor+=t[bound];return {...t,start:s,end:cursor};});
   }
   let spans=segments(),attempts=0;
   while(spans.some(t=>(t.resource&&busy(t.resource,t.start,t.end))||attention(t,t.start,t.end).some(([a,b])=>busy('cook',a,b)))){
    if(++attempts>20000)return null;
    end--;start--;spans=segments();
   }
   for(const t of spans){
    if(t.resource)reserve(t.resource,t.start,t.end);
    for(const [a,b] of attention(t,t.start,t.end))reserve('cook',a,b);
    placed.push(t);
   }
   endByPart.set(last.key,start);
  }
  const first=Math.min(0,...placed.map(t=>t.start)),minutes=-first;
  const normalized=placed.map(t=>({...t,start:t.start-first,end:t.end-first})).sort((a,b)=>a.start-b.start||a.sequence-b.sequence);
  const delays=[...new Set(tasks.filter(t=>!t.cold).map(t=>t.key))].map(key=>{
   const last=normalized.filter(t=>t.key===key).at(-1);return {label:last.label,type:last.type,minutes:minutes-last.end};
  });
  const score=minutes+delays.reduce((sum,d)=>sum+d.minutes*(d.type==='main'?3:.35),0);
  return {minutes,tasks:normalized,delays,score};
 }
 function bestSchedule(tasks,bound){
  return (tasks.some(t=>t.key==='flatbread')?['bread']:['main','oven','bread']).map(p=>schedule(tasks,bound,p)).filter(Boolean).sort((a,b)=>a.score-b.score||a.minutes-b.minutes)[0];
 }
 function makePlanning(chosen,planned,equipment,completeSource,sourceMinutes){
  const tasks=planned.map((entry,sequence)=>{
   const part=chosen.find(p=>p.key===entry.key),profile=part?.activePlanning,task=profile?.tasks[entry.position];
   return {key:entry.key,label:part?.shortLabel||entry.key,title:entry.step.title,order:entry.order,sequence,position:entry.position,type:part?.type,finishFrom:profile?.finishFrom??0,cold:!!profile?.cold,
    ...(task||{min:null,max:null,mode:'unknown',resource:null}),resource:task?.resource==='rosti'?equipment.rosti:task?.resource||null};
  });
  const packageTasks=tasks.filter(t=>t.mode==='package'),missing=tasks.some(t=>t.mode==='unknown');
  const shared=[];
  for(const resource of ['koekenpan','kookpan','oven','airfryer']){
   const labels=[...new Set(tasks.filter(t=>t.resource===resource).map(t=>t.label))];
   if(labels.length>1)shared.push({resource,labels});
  }
  const notes=[];
  if(shared.some(r=>r.resource==='koekenpan'))notes.push('Meerdere onderdelen gebruiken de koekenpan. Gebruik twee pannen als dat past, of bak na elkaar. Houd groenten kort warm; bak vlees of vis zo laat mogelijk. Reinig de pan na rauw vlees.');
  if(shared.some(r=>r.resource==='kookpan'))notes.push('Meerdere onderdelen gebruiken een kookpan. Gebruik aparte pannen of kook eerst het onderdeel dat kort kan wachten.');
  if(packageTasks.length)notes.push('Controleer de verpakking van '+[...new Set(packageTasks.map(t=>t.label))].join(', ')+' en plan deze achteruit vanaf het serveermoment. Volg de verpakking voor voorverwarmen en gaarheid.');
  if(missing)notes.push('Niet alle onderdelen hebben een actueel tijdsprofiel. Volg de stappen en controleer de bereiding per onderdeel.');
  const ovenConflict=shared.some(r=>r.resource==='oven')||shared.some(r=>r.resource==='airfryer');
  if(ovenConflict&&!equipment.messages.length)notes.push('Meerdere onderdelen delen oven of airfryer. Controleer temperatuur en ruimte; gebruik aparte rondes als samen bereiden niet past.');
  // Original complete meals preserve their tested recipe order and source time.
  if(completeSource&&sourceMinutes&& !equipment.messages.length){
   return {kind:'bronrecept',minutes:sourceMinutes,min:sourceMinutes,max:sourceMinutes,notes,shared,tasks:[],phases:relativePhases(chosen,tasks)};
  }
  if(missing||packageTasks.length||ovenConflict||equipment.messages.length){
   return {kind:missing?'profiel':packageTasks.length?'verpakking':'apparatuur',minutes:null,min:null,max:null,notes,shared,tasks:[],phases:relativePhases(chosen,tasks)};
  }
  const low=bestSchedule(tasks,'min'),high=bestSchedule(tasks,'max');
  if(!low||!high)return {kind:'profiel',minutes:null,min:null,max:null,notes,shared,tasks:[],phases:relativePhases(chosen,tasks)};
  // Round outward to a five-minute band; the upper end is used by time filters.
  const min=Math.max(5,Math.floor(Math.min(low.minutes,high.minutes)/5)*5);
  const max=Math.max(min,Math.ceil(Math.max(low.minutes,high.minutes)/5)*5);
  const ordered=high.tasks;
  const phases=ordered.filter(t=>t.mode!=='optional').map(t=>({
   when:'Na ca. '+t.start+' min · '+(t.mode==='wait'?'wachttijd, blijf controleren':'actief'),
   action:t.title+(t.resource?' · '+(resourceName[t.resource]||t.resource):'')+(t.checkEvery?' · controleer elke '+t.checkEvery+' min':'')+' (ca. '+(t.end-t.start)+' min)'
  }));
  for(const delay of high.delays.filter(d=>d.minutes>=5))notes.push(delay.label+' kan ongeveer '+delay.minutes+' minuten eerder klaar zijn. Houd het kort warm of warm vlak voor het serveren zo nodig opnieuw op; bij krokant gebakken onderdelen niet afdekken.');
  if(chosen.some(p=>p.type==='main'))notes.push('Bewaar voorbereid rauw vlees of vis gekoeld tot het bakken en reinig snijplank en handen vóór andere bereidingen.');
  notes.push('Richtplanning voor één kok met één exemplaar per apparaat. Start wachttaken op het aangegeven moment, blijf in de keuken en controleer tussendoor; werk alleen parallel zolang dat veilig kan. Optionele rust, extra bakrondes en afwijkend kooktempo kunnen tijd toevoegen.');
  return {kind:'planning',minutes:max,min,max,notes,shared,tasks:ordered,phases};
 }
 function relativePhases(chosen,tasks){
  const early=chosen.filter(p=>p.activePlanning?.cold).map(p=>p.label);
  const prep=chosen.filter(p=>!p.activePlanning?.cold).map(p=>p.label);
  const packages=tasks.filter(t=>t.mode==='package').map(t=>t.label);
  const warm=chosen.filter(p=>!p.activePlanning?.cold&&!packages.includes(p.shortLabel)).map(p=>p.label);
  const result=[];
  if(early.length)result.push({when:'Vooraf',action:'Maak '+early.join(' en ')+'; bewaar koel waar nodig.'});
  if(prep.length)result.push({when:'Voorbereiden',action:'Zet ingrediënten en apparatuur klaar voor '+prep.join(', ')+'.'+(chosen.some(p=>p.activePlanning?.tasks.some(t=>t.overlapNext))?' Verwarm de oven terwijl je de ingrediënten voorbereidt; controleer de oven voordat je iets erin zet.':'')});
  if(packages.length)result.push({when:'Afstemmen op serveermoment',action:'Start '+[...new Set(packages)].join(' en ')+' volgens de verpakking; stem de andere onderdelen hierop af.'});
  if(warm.length)result.push({when:'Warm bereiden',action:'Volg de stappen voor '+warm.join(', ')+'. Begin met de langste bereiding en werk kort bakkende onderdelen als laatste af.'});
  result.push({when:'Serveren',action:'Controleer gaarheid en serveer de warme onderdelen samen; haal koude onderdelen pas dan uit de koelkast.'});
  return result;
 }

 function validateCatalog(recipes){
  const errors=[],keys=new Set(),orders=new Set();
  for(const source of recipes){
   if(!source||source.composerParts===undefined)continue;
   if(!Array.isArray(source.composerParts)||!source.composerParts.length){errors.push(source.id+': composerParts moet een niet-lege lijst zijn');continue;}
   for(const p of source.composerParts){
    for(const error of [...partErrors(source,p),...(p&&typeof p==='object'?planningErrors(source,p):[])])errors.push(source.id+' / '+(p?.key||'?')+': '+error);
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
    parts.push({...p,source:source.id,sourceVersion:source.version||1,nutrition,info,activePlanning:currentPlanning(source,p)});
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
 function equipmentPlan(keys,method='auto',recipes=[]){
  const has=key=>keys.includes(key);
  const selected=partsFor(recipes).filter(p=>keys.includes(p.key));
  const usesOven=has('traybake')||has('zalm')||selected.some(p=>p.key!=='rosti'&&p.equipment.includes('oven'));
  const usesAirfryer=has('friet')||selected.some(p=>p.key!=='rosti'&&p.equipment.includes('airfryer'));
  const rosti=has('rosti')?(method==='auto'?(usesOven&&!usesAirfryer?'airfryer':'oven'):method):null;
  const messages=[];
  if(has('traybake')&&has('zalm')){
   messages.push('De traybake vraagt 210 °C hetelucht en de zalm 190 °C hetelucht. Rooster eerst de groenten en verlaag daarna de temperatuur voor de zalm.'+
    (has('friet')?' De friet kan intussen in de airfryer.':''));
  }
  if(rosti==='airfryer'&&usesAirfryer){
   messages.push('De rösti en '+(has('friet')?'friet':'een ander onderdeel')+' gebruiken dezelfde airfryer. Bak in twee rondes of kies de oven voor de rösti.');
  }
  if(rosti==='oven'&&usesOven){
   const setting=has('traybake')?'210 °C hetelucht':has('zalm')?'190 °C hetelucht':'de vereiste temperatuur';
   messages.push('Controleer de oventemperatuur op de röstiverpakking. Bij '+setting+' en voldoende ruimte kan de rösti bij de '+(has('traybake')?'traybake':has('zalm')?'zalm':'andere bereiding')+'. Kies anders een aparte ronde of de airfryer.');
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
  // De losse pasta gebruikt altijd de verpakking; de bronstap kan andere tijden hebben.
  return {...step,title,body,duration,...(part.key==='pasta'?{timers:[{label:'Pasta',manual:true}]}:{})};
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
    let order=part.stepOrder?.[position]??99;
    position++;
    if(keys.includes('traybake')&&keys.includes('zalm')){
     // Rond de ovenstappen van de traybake af voordat de zalm de oven nodig heeft.
     if(part.key==='traybake')order=position;
     if(part.key==='zalm'&&index===0){
      order=8;
      mapped.body='Haal de groenten uit de oven en houd ze afgedekt warm. Verlaag de oven naar 190 °C hetelucht. Zet een ovenschaal klaar.';
     }
    }
    planned.push({order,step:mapped,key:part.key,position:position-1,sourceIndex:index});
   }

  }
  if(keys.includes('courgetterbak')&&chosen.some(p=>p.type==='main'&&p.equipment.includes('koekenpan'))){
   // Without a numeric timeline, finish vegetables before the hot main.
   const main=chosen.find(p=>p.type==='main');
   const mainStart=planned.find(e=>e.key===main.key&&e.position===(main.activePlanning?.finishFrom??0))?.order??65;
   for(const e of planned.filter(e=>e.key==='courgetterbak'))e.order=mainStart-5+e.position*.5;
  }
  let steps=[...planned].sort((a,b)=>a.order-b.order).map(entry=>entry.step);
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
  const equipment=equipmentPlan(keys,method,recipes);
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
  // Complete source recipes keep their own time and exact step order.
  const source=completeSource&&recipes.find(r=>r.id===completeSource);
  const sameEquipment=equipment.rosti===equipmentPlan(keys,'auto',recipes).rosti&&!equipment.messages.length;
  const sourceMinutes=source&&sameEquipment&&Number.isFinite(source.minutes)&&source.minutes>0?source.minutes:null;
  let planning=makePlanning(chosen,planned,equipment,Boolean(completeSource),sourceMinutes);
  if(completeSource&&!sourceMinutes){
   planning={...planning,kind:!sameEquipment?'apparatuur':'profiel',minutes:null,min:null,max:null,tasks:[],phases:relativePhases(chosen,planned.map(e=>({label:chosen.find(p=>p.key===e.key)?.shortLabel,mode:chosen.find(p=>p.key===e.key)?.activePlanning?.tasks[e.position]?.mode})))};
  }
  // The actual recipe and its cook mode use the same order as the schedule.
  // Optional steps remain visible but are excluded from the estimated duration.
  if(planning.kind==='planning'&&!completeSource){
   steps=planning.tasks.map(task=>planned[task.sequence].step);
  }
  // Context is afgeleid, niet onderdeel van receptinhoud of hervatbasis.
  // Koppel via de feitelijke stapvolgorde, niet via de volgorde van de catalogus.
  const entries=completeSource?steps.map((step,index)=>planned.find(e=>e.sourceIndex===index)):
   steps.map(step=>planned.find(e=>e.step===step));
  const timerContexts=entries.map((entry,index)=>{
   if(!entry)return null;
   const part=chosen.find(p=>p.key===entry.key);
   const task=part?.activePlanning?.tasks[entry.position];
   let resource=task?.resource==='rosti'?equipment.rosti:task?.resource||null;
   if(completeSource===fishRecipe&&entry.key==='bonen'&&entry.sourceIndex===5)resource='tweede koekenpan';
   return {key:entry.key,label:part.shortLabel,resource,mode:task?.mode||'unknown',...(entry.key==='zalm'&&entry.sourceIndex===4?{detachedTimers:['Zalm rusten']}:{})};
  });
  const total=planning.minutes;
  const timeReason=planning.kind;
  return {id,rostiMethod:method,equipment,timerContexts,plannedMinutes:total,timeReason,planning,cookPlan:planning.phases,nutrition:mealNutrition(chosen,split,vegetableCount),nutritionNote:chosen.some(p=>!p.nutrition)?'Nog niet berekend voor alle gekozen onderdelen.':undefined,version:[...new Map(chosen.map(p=>[p.source,p.sourceVersion])).values()].reduce((a,b)=>a+b,0),sourceVersions:Object.fromEntries(chosen.map(p=>[p.source,p.sourceVersion])),partKeys:chosen.map(part=>part.key),divideVegetables:split,title:chosen.map(p=>p.key==='rosti'&&method!=='auto'?p.label+' ('+method+')':p.label).join(' + ')+(split?' (groenteportie verdeeld)':''),subtitle,ingredients,steps,servings:2,recipeType:'maaltijd',category:'Eigen combinatie',composed:true};
 }
 // Eén tijdsbeslissing voor samensteller, receptdetails, favorieten en filters.
 function timeEstimate(meal,servings=meal?.servings){
  if(!meal)return {minutes:null,reason:'combinatie'};
  if(servings!==meal.servings)return {minutes:null,reason:'porties'};
  if(!Number.isFinite(meal.plannedMinutes)||meal.plannedMinutes<=0)return {minutes:null,reason:meal.timeReason||'combinatie'};
  if(meal.planning?.kind==='planning')return {minutes:meal.plannedMinutes,min:meal.planning.min,max:meal.planning.max,reason:'planning'};
  return {minutes:meal.plannedMinutes,reason:'bronrecept'};
 }
 function planningView(meal,servings=meal?.servings){
  const plan=meal?.planning;
  if(!plan)return null;
  if(servings===meal.servings)return plan;
  return {...plan,kind:'porties',minutes:null,min:null,max:null,tasks:[],phases:plan.phases.map(p=>({when:p.when.startsWith('Na ca.')?'Volgorde':p.when,action:p.action.replace(/ \(ca\. \d+ min\)$/,'')})),notes:[...plan.notes,'Bij afwijkende porties is de tijd niet doorgerekend. Gebruik grotere pannen of extra rondes en controleer de gaarheid.']};
 }
 const api={partsFor,validateCatalog,fingerprint,combinationId,resolve,equipmentPlan,timeEstimate,planningView};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CookbookMeals=api;
})(globalThis);
