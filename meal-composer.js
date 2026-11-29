// Een combinatie-ID bevat uitsluitend vaste onderdeelcodes en werkt ook als deellink.
(function(root){
 'use strict';
 const fishRecipe='pangasius-tuinkruiden-sperziebonen-citroen-rosti';
 const parts=[
  {key:'schnitzel',label:'Gekruide kipschnitzel',type:'main',source:'gekruide-kipschnitzel',info:'30 min · koekenpan'},
  {key:'pangasius',label:'Pangasius met tuinkruiden',type:'main',source:fishRecipe,group:'Pangasius met tuinkruiden',steps:[2,3,4,6],info:'ca. 15 min · koekenpan'},
  {key:'bonen',label:'Sperziebonen met citroen-knoflookboter',type:'veg',source:fishRecipe,group:'Sperziebonen met citroen-knoflookboter',steps:[1,5,7],info:'ca. 15 min · kookpan'},
  {key:'traybake',label:'Kruidige groentetraybake',type:'veg',source:'kruidige-groentetraybake-courgette-paprika-wortel',info:'40 min · oven'},
  {key:'rosti',label:'Rösti',type:'side',source:fishRecipe,group:'Rösti',steps:[0],info:'tijd op verpakking · oven of airfryer'}
 ];
 function combinationId(keys){
  return 'combi-'+parts.filter(p=>keys.includes(p.key)).map(p=>p.key).join('-');
 }
 function independentStep(part,index,step){
  let body=step.body,duration=step.duration;
  if(part.key==='rosti')body=body.split(' Plan de bereiding')[0];
  if(part.key==='pangasius'&&index===4)body=body.replace(/^Begin circa 9 minuten voordat de rösti klaar is\. /,'');
  if(part.key==='bonen'&&index===5){
   body=body.slice(body.indexOf('Smelt ')).replace('een tweede koekenpan','de leeggegoten kookpan');
   duration='3 minuten';
  }
  if(part.key==='bonen'&&index===7)body=body.split(' Verdeel de vis')[0];
  return {...step,body,duration};
 }
 function resolve(id,recipes){
  if(typeof id!=='string'||!id.startsWith('combi-'))return null;
  const keys=id.slice(6).split('-'),chosen=parts.filter(p=>keys.includes(p.key));
  if(!chosen.length||id!==combinationId(keys)||chosen.filter(p=>p.type==='main').length>1)return null;
  const ingredients=[],groups=[];
  for(const part of chosen){
   const source=recipes.find(r=>r.id===part.source);
   if(!source||source.servings!==2)return null;
   const indices=new Map();
   source.ingredients.forEach((item,i)=>{
    if(part.group&&part.group!==item.group)return;
    indices.set(i,ingredients.length);
    ingredients.push({...item,group:part.label});
   });
   const steps=[];
   for(const index of part.steps||source.steps.keys()){
    if(!source.steps[index])return null;
    const step=independentStep(part,index,source.steps[index]);
    const refs=(step.quantityRefs||[]).filter(ref=>step.body.includes(ref.text));
    if(!indices.size||refs.some(ref=>'ingredientIndex' in ref&&!indices.has(ref.ingredientIndex)))return null;
    steps.push({...step,title:part.label+' · '+step.title,
     ingredientIndices:step.ingredientIndices.filter(i=>indices.has(i)).map(i=>indices.get(i)),
     quantityRefs:refs.map(ref=>'ingredientIndex' in ref?{...ref,ingredientIndex:indices.get(ref.ingredientIndex)}:ref)});
   }
   groups.push(steps);
  }
  let steps=groups.flat(),subtitle='Bereiding per onderdeel. '+chosen.map(p=>p.label+' ('+p.info+')').join(' · ')+'.';
  if(id==='combi-schnitzel-bonen-rosti'){
   const [kip,bonen,rosti]=groups;
   steps=[...rosti,bonen[0],...kip.slice(0,-2),kip.at(-2),...bonen.slice(1),kip.at(-1)];
   subtitle='Gebruik de oven of airfryer voor de rösti, een kookpan voor de bonen en een koekenpan voor de schnitzels. Paneer de kip terwijl de bonen koken. Begin ongeveer 10–12 minuten voordat de rösti klaar is met het bakken van de kip en werk intussen de bonen af.';
  }
  return {id,title:chosen.map(p=>p.label).join(' + '),subtitle,ingredients,steps,servings:2,recipeType:'maaltijd',category:'Eigen combinatie',composed:true};
 }
 const api={parts,combinationId,resolve};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CookbookMeals=api;
})(globalThis);
