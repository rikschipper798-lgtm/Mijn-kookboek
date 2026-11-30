// Een combinatie-ID bevat uitsluitend vaste onderdeelcodes en werkt ook als deellink.
(function(root){
 'use strict';
 const fishRecipe='pangasius-tuinkruiden-sperziebonen-citroen-rosti';
 const parts=[
  {key:'schnitzel',label:'Gekruide kipschnitzel',type:'main',source:'gekruide-kipschnitzel',info:'30 min · koekenpan'},
  {key:'pangasius',label:'Pangasius met tuinkruiden',type:'main',source:fishRecipe,group:'Pangasius met tuinkruiden',steps:[2,3,4,6],info:'ca. 15 min · koekenpan'},
  {key:'bonen',vegetables:['Sperziebonen'],label:'Sperziebonen met citroen-knoflookboter',type:'veg',source:fishRecipe,group:'Sperziebonen met citroen-knoflookboter',steps:[1,5,7],info:'ca. 15 min · kookpan'},
  {key:'traybake',vegetables:['Courgette', 'Paprika', 'Gele ui', 'Wortel', 'Rode peper'],label:'Kruidige groentetraybake',type:'veg',source:'kruidige-groentetraybake-courgette-paprika-wortel',info:'40 min · oven'},
  {key:'rosti',label:'Rösti',type:'side',source:fishRecipe,group:'Rösti',steps:[0],info:'tijd op verpakking · oven of airfryer'},
  {key:'zalm',label:'Ovenzalm met dille en citroen',type:'main',source:'zalm',group:'Zalm',steps:[0,2,4,7],info:'ca. 25 min · oven'},
  {key:'burger',label:'Gekruide runderburger',type:'main',source:'hamburgers',groups:['Basis','Kruiden','Bereiding'],steps:[0,1,2,3,4],info:'ca. 25 min · koekenpan of grillpan'},
  {key:'gyros',label:'Krokante kipgyros',type:'main',source:'gyros',names:['Kipgyros','Olijfolie'],steps:[2],info:'ca. 10 min · koekenpan'},
  {key:'cordonbleu',label:'Kip cordon bleu',type:'main',source:'klassieke-krokante-kip-cordon-bleu',info:'45 min · koekenpan'},
  {key:'wortels',vegetables:['Wortels'],label:'Honingwortels met citroen',type:'veg',source:'zalm',group:'Wortels',steps:[1,5,6],info:'ca. 20 min · kookpan en koekenpan'},
  {key:'salade',vegetables:['Rode ui', 'Tomaten', 'Komkommer', 'IJsbergsla'],label:'Frisse salade met tomaat, komkommer en rode ui',type:'veg',source:'shawarma',group:'Groenten',steps:[2],info:'10 min · snijplank'},
  {key:'rijst',label:'Gekookte rijst',type:'side',source:'kiprijst',names:['Rijst'],steps:[1],info:'tijd op verpakking · kookpan'},
  {key:'pasta',label:'Pasta al dente',type:'side',source:'romige-pasta-zalm-spinazie-zongedroogde-tomaat',names:['Pasta (rigatoni of penne)','Zout'],steps:[1],info:'tijd op verpakking · kookpan'},
  {key:'friet',label:'Krokante airfryerfriet',type:'side',source:'zalm',group:'Friet',steps:[3],info:'ca. 15 min · airfryer'},
  {key:'flatbread',label:'Warm flatbread',type:'side',source:'gyros',names:['Flatbread'],steps:[3],info:'ca. 5 min · droge koekenpan'},
  {key:'yoghurtsaus',label:'Knoflook-yoghurtsaus met dille',type:'extra',source:'runderkofta-flatbread-knoflook-yoghurtsaus',group:'Knoflook-yoghurtsaus',steps:[1],info:'5 min · mengkom'},
  {key:'kruidenboter',label:'Zelfgemaakte kruidenboter',type:'extra',source:'kruidenboter',info:'5 min met zachte boter · eventueel 30 min rust'}
 ];
 const vegetableSuffix='-groenteverdeeld';
 function combinationId(keys,divideVegetables=false){
  const chosen=parts.filter(p=>keys.includes(p.key));
  const split=divideVegetables&&chosen.filter(p=>p.type==='veg').length>1;
  return 'combi-'+chosen.map(p=>p.key).join('-')+(split?vegetableSuffix:'');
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
  const split=id.endsWith(vegetableSuffix);
  const baseId=split?id.slice(0,-vegetableSuffix.length):id;
  const keys=baseId.slice(6).split('-'),chosen=parts.filter(p=>keys.includes(p.key));
  if(!chosen.length||id!==combinationId(keys,split)||chosen.filter(p=>p.type==='main').length>1)return null;
  const vegetableCount=chosen.filter(p=>p.type==='veg').length;
  const ingredients=[],planned=[],sourceIndices=new Map();
  const completeSource={
   'combi-zalm-wortels-friet':'zalm',
   'combi-pangasius-bonen-rosti':fishRecipe
  }[id];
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
    planned.push({order:cookingOrder[part.key][position++]??99,step:mapped});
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
  if(id==='combi-schnitzel-bonen-rosti'){
   subtitle='Gebruik de oven of airfryer voor de rösti, een kookpan voor de bonen en een koekenpan voor de schnitzels. Paneer de kip terwijl de bonen koken. Begin ongeveer 10–12 minuten voordat de rösti klaar is met het bakken van de kip en werk intussen de bonen af.';
  }
  return {id,partKeys:chosen.map(part=>part.key),divideVegetables:split,title:chosen.map(p=>p.label).join(' + ')+(split?' (groenteportie verdeeld)':''),subtitle,ingredients,steps,servings:2,recipeType:'maaltijd',category:'Eigen combinatie',composed:true};
 }
 const api={parts,combinationId,resolve};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CookbookMeals=api;
})(globalThis);
