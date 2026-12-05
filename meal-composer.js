// Een combinatie-ID bevat uitsluitend vaste onderdeelcodes en werkt ook als deellink.
(function(root){
 'use strict';
 const fishRecipe='pangasius-tuinkruiden-sperziebonen-citroen-rosti';
 const parts=[
  {key:'schnitzel',shortLabel:'Kipschnitzel',label:'Gekruide kipschnitzel',type:'main',source:'gekruide-kipschnitzel',info:'30 min · koekenpan'},
  {key:'pangasius',shortLabel:'Pangasius',label:'Pangasius met tuinkruiden',type:'main',source:fishRecipe,group:'Pangasius met tuinkruiden',steps:[2,3,4,6],info:'ca. 15 min · koekenpan'},
  {key:'bonen',shortLabel:'Sperziebonen',vegetables:['Sperziebonen'],label:'Sperziebonen met citroen-knoflookboter',type:'veg',source:fishRecipe,group:'Sperziebonen met citroen-knoflookboter',steps:[1,5,7],info:'ca. 15 min · kookpan'},
  {key:'traybake',shortLabel:'Groentetraybake',vegetables:['Courgette', 'Paprika', 'Gele ui', 'Wortel', 'Rode peper'],label:'Kruidige groentetraybake',type:'veg',source:'kruidige-groentetraybake-courgette-paprika-wortel',info:'40 min · oven'},
  {key:'rosti',label:'Rösti',type:'side',source:fishRecipe,group:'Rösti',steps:[0],info:'tijd op verpakking · oven of airfryer'},
  {key:'zalm',shortLabel:'Zalm',label:'Ovenzalm met dille en citroen',type:'main',source:'zalm',group:'Zalm',steps:[0,2,4,7],info:'ca. 25 min · oven'},
  {key:'burger',shortLabel:'Runderburger',label:'Gekruide runderburger',type:'main',source:'hamburgers',groups:['Basis','Kruiden','Bereiding'],steps:[0,1,2,3,4],info:'ca. 25 min · koekenpan of grillpan'},
  {key:'gyros',shortLabel:'Kipgyros',label:'Krokante kipgyros',type:'main',source:'gyros',names:['Kipgyros','Olijfolie'],steps:[2],info:'ca. 10 min · koekenpan'},
  {key:'cordonbleu',shortLabel:'Cordon bleu',label:'Kip cordon bleu',type:'main',source:'klassieke-krokante-kip-cordon-bleu',info:'45 min · koekenpan'},
  {key:'wortels',shortLabel:'Honingwortels',vegetables:['Wortels'],label:'Honingwortels met citroen',type:'veg',source:'zalm',group:'Wortels',steps:[1,5,6],info:'ca. 20 min · kookpan en koekenpan'},
  {key:'salade',shortLabel:'Salade',vegetables:['Rode ui', 'Tomaten', 'Komkommer', 'IJsbergsla'],label:'Frisse salade met tomaat, komkommer en rode ui',type:'veg',source:'shawarma',group:'Groenten',steps:[2],info:'10 min · snijplank'},
  {key:'rijst',shortLabel:'Rijst',label:'Gekookte rijst',type:'side',source:'kiprijst',names:['Rijst'],steps:[1],info:'tijd op verpakking · kookpan'},
  {key:'pasta',shortLabel:'Pasta',label:'Pasta al dente',type:'side',source:'romige-pasta-zalm-spinazie-zongedroogde-tomaat',names:['Pasta (rigatoni of penne)','Zout'],steps:[1],info:'tijd op verpakking · kookpan'},
  {key:'friet',shortLabel:'Friet',label:'Krokante airfryerfriet',type:'side',source:'zalm',group:'Friet',steps:[3],info:'ca. 15 min · airfryer'},
  {key:'flatbread',shortLabel:'Flatbread',label:'Warm flatbread',type:'side',source:'gyros',names:['Flatbread'],steps:[3],info:'ca. 5 min · droge koekenpan'},
  {key:'yoghurtsaus',shortLabel:'Yoghurtsaus',label:'Knoflook-yoghurtsaus met dille',type:'extra',source:'runderkofta-flatbread-knoflook-yoghurtsaus',group:'Knoflook-yoghurtsaus',steps:[1],info:'5 min · mengkom'},
  {key:'kruidenboter',shortLabel:'Kruidenboter',label:'Zelfgemaakte kruidenboter',type:'extra',source:'kruidenboter',info:'5 min met zachte boter · eventueel 30 min rust'}
 ];
 // Geschatte bijdrage voor één persoon, uit de ingrediëntregels van de voedingswaardenaudits.
 const perPart={
  schnitzel:{kcal:443.21,proteinG:47.67,carbsG:26.445,fatG:15.907,fiberG:1.936},
  pangasius:{kcal:253.6,proteinG:26.40833,carbsG:5.04417,fatG:13.99917,fiberG:0.71},
  bonen:{kcal:131.25,proteinG:5.09167,carbsG:5.15833,fatG:8.65833,fiberG:7.45},
  traybake:{kcal:226.0418,proteinG:3.44999,carbsG:17.63132,fatG:14.27243,fiberG:6.39952},
  rosti:{kcal:245.375,proteinG:3.0875,carbsG:35.75,fatG:9.1,fiberG:3.7375},
  zalm:{kcal:412,proteinG:31.5,carbsG:1.15,fatG:31.05,fiberG:0.3},
  burger:{kcal:409.5,proteinG:28.575,carbsG:1.425,fatG:31.975,fiberG:0.9},
  gyros:{kcal:417.75,proteinG:19.25,carbsG:2.625,fatG:36.5,fiberG:1.225},
  cordonbleu:{kcal:555.46955,proteinG:58.60045,carbsG:25.93182,fatG:23.66827,fiberG:2.138},
  wortels:{kcal:115.80714,proteinG:1.85262,carbsG:14.0756,fatG:4.7256,fiberG:5.88929},
  salade:{kcal:45.4,proteinG:1.945,carbsG:5.865,fatG:0.8,fiberG:2.78},
  rijst:{kcal:299.2,proteinG:5.95,carbsG:66.3,fatG:0.85,fiberG:1.275},
  pasta:{kcal:320.4,proteinG:11.07,carbsG:64.8,fatG:1.35,fiberG:2.7},
  friet:{kcal:276,proteinG:5.2,carbsG:40,fatG:9.4,fiberG:5.6},
  flatbread:{kcal:422.8,proteinG:13.3,carbsG:67.2,fatG:10.64,fiberG:2.38},
  yoghurtsaus:{kcal:118.25,proteinG:2.9625,carbsG:3.8625,fatG:9.8125,fiberG:0.125},
  kruidenboter:{kcal:149.89583,proteinG:0.20417,carbsG:0.52917,fatG:16.27917,fiberG:0.05833},
 };
 function mealNutrition(chosen,divideVegetables,vegetableCount){
  const result={per:'portie',portionLabel:'één bord voor één persoon',
   basis:'Schatting voor de gekozen onderdelen en groenteverdeling, inclusief de bijbehorende smaakmakers. Optionele ingrediënten zijn uitgesloten.'};
  for(const key of ['kcal','proteinG','carbsG','fatG','fiberG']){
   let total=0;
   for(const part of chosen){
    const divisor=divideVegetables&&part.type==='veg'?vegetableCount:1;
    total+=perPart[part.key][key]/divisor;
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
 function combinationId(keys,divideVegetables=false,method='auto'){
  const chosen=parts.filter(p=>keys.includes(p.key));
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
 // Lagere waarden beginnen eerder. Binnen elk onderdeel blijft de receptvolgorde intact.
 const cookingOrder={
  kruidenboter:[0,1,2,3],traybake:[4,5,6,20,27,94],zalm:[4,31,62,99],
  yoghurtsaus:[9],salade:[12],burger:[14,15,16,59,67],cordonbleu:[14,15,16,17,53,98],
  rosti:[22],bonen:[28,83,95],wortels:[28,82,94],rijst:[38],pasta:[51],friet:[48],
  schnitzel:[30,31,32,33,66,98],pangasius:[31,61,67,96],gyros:[70],flatbread:[92]
 };
 function resolve(id,recipes){
  if(typeof id!=='string'||!id.startsWith('combi-'))return null;
  const method=id.match(/-(oven|airfryer)$/)?.[1]||'auto';
  const selection=method==='auto'?id:id.slice(0,-method.length-1);
  const split=selection.endsWith(vegetableSuffix);
  const baseId=split?selection.slice(0,-vegetableSuffix.length):selection;
  const keys=baseId.slice(6).split('-'),chosen=parts.filter(p=>keys.includes(p.key));
  if(!chosen.length||id!==combinationId(keys,split,method)||chosen.filter(p=>p.type==='main').length>1)return null;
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
    let order=cookingOrder[part.key][position++]??99;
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
  return {id,rostiMethod:method,equipment,plannedMinutes:total,timeReason,nutrition:mealNutrition(chosen,split,vegetableCount),partKeys:chosen.map(part=>part.key),divideVegetables:split,title:chosen.map(p=>p.key==='rosti'&&method!=='auto'?p.label+' ('+method+')':p.label).join(' + ')+(split?' (groenteportie verdeeld)':''),subtitle,ingredients,steps,servings:2,recipeType:'maaltijd',category:'Eigen combinatie',composed:true};
 }
 // Eén tijdsbeslissing voor samensteller, receptdetails, favorieten en filters.
 function timeEstimate(meal,servings=meal?.servings){
  if(!meal)return {minutes:null,reason:'combinatie'};
  if(!Number.isFinite(meal.plannedMinutes)||meal.plannedMinutes<=0)
   return {minutes:null,reason:meal.timeReason==='apparatuur'?'apparatuur':'combinatie'};
  if(servings!==meal.servings)return {minutes:null,reason:'porties'};
  return {minutes:meal.plannedMinutes,reason:'bronrecept'};
 }
 const api={parts,combinationId,resolve,equipmentPlan,timeEstimate};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CookbookMeals=api;
})(globalThis);
