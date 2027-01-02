'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const scaling=require('../recipe-scaling.js');
const {validateRecipes}=require('../scripts/validate-recipes.cjs');
const catalog=require('../recepten.json');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
const view=(id,variant)=>{const recipe=catalog.find(r=>r.id===id);return {...recipe,...recipe.variants?.find(v=>v.id===variant)};};
// Exercise the real app wrappers shared by recipe details, cook mode and export.
const slice=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to));
const source=slice('function scalingIngredients(', 'function isFixedPerServingAmount(')+
 slice('function recipeText(', 'async function copyText(')+
 slice('function cookSteps(', '/* Toon de keukentimer');
const ui=new Function('window','fmtQty','portions','allIngredients','amount','title','portionsLabel','recipeVersion','revisionDateLabel',source+'\nreturn {scaledStepBody,cookSteps,recipeText};')(
 {CookbookScaling:scaling,CookbookMode:require('../recipe-cook-mode.js')},scaling.formatQty,r=>r.servings,r=>r.ingredients,
 (i,m)=>i.qty===null?'naar smaak':scaling.formatQty(scaling.ingredientQty(i,m),i.unit)+' '+i.unit,
 r=>r.title,(r,n)=>n+' personen',r=>r.version,x=>x
);
const render=(id,step,servings,variant)=>{const v=view(id,variant);return ui.scaledStepBody(v,v.steps[step],servings/v.servings);};

test('Elke hoeveelheid heeft een geldige expliciete bron; alle receptversies zijn gemigreerd',()=>{
 assert.ok(catalog.length>0);
 let versions=0;
 for(const r of catalog)for(const v of [r,...r.variants||[]]){
  const current={...r,...v};versions++;
  for(const step of current.steps)assert.deepEqual(scaling.validateStep(current,step),[],v.id+': '+step.title);
 }
 assert.equal(versions,catalog.reduce((sum,r)=>sum+1+(r.variants?.length||0),0));
});
for(const r of catalog)for(const variant of [null,...r.variants||[]]){
 const current={...r,...variant};
 test(current.id+': oorspronkelijke tekst, kookmodus en export blijven consistent voor 1, 2, 3, 4 en 6 porties',()=>{
  for(const step of current.steps)assert.equal(ui.scaledStepBody(current,step,1),step.body);
  for(const servings of [1,2,3,4,6]){
   const mult=servings/current.servings,exported=ui.recipeText(current,mult),cooking=ui.cookSteps(current,mult);
   for(const [index,step] of current.steps.entries()){
    const text=ui.scaledStepBody(current,step,mult);
    assert.equal(cooking[index].body,text);
    assert.ok(exported.includes(text));
    assert.doesNotMatch(text,/NaN|undefined|Infinity/);
    // Durations, heat settings, dimensions and fixed quantities are untouched.
    for(const match of step.body.matchAll(/\d+(?:[.,]\d+)?(?:[–-]\d+(?:[.,]\d+)?)?\s*(?:°C|cm|mm|minuten|seconden|uur)\b/g))assert.ok(text.includes(match[0]),match[0]);
    for(const ref of step.quantityRefs.filter(x=>x.fixed))assert.ok(text.includes(ref.text),ref.text);
   }
  }
 });
}
for(const variant of [undefined,'poesta'])for(const servings of [1,2,4,6]){
 test('Saucijzenbroodjes '+(variant||'klassiek')+' voor '+servings+' personen: deeg en vulling leveren hetzelfde aantal',()=>{
  const v=view('klassieke-saucijzenbroodjes',variant),doughStep=variant?4:0,shapeStep=variant?6:4;
  assert.equal(scaling.ingredientQty(v.ingredients[0],servings/2),servings*2);
  assert.match(render(v.id==='poesta'?'klassieke-saucijzenbroodjes':v.id,doughStep,servings,variant),new RegExp(servings*2+' plakjes'));
  assert.match(render('klassieke-saucijzenbroodjes',shapeStep,servings,variant),new RegExp(servings*2+' gelijke porties'));
 });
}
test('Kofta: vormen, bakken en serveren schalen samen; drie per persoon blijft vast',()=>{
 const id='runderkofta-flatbread-knoflook-yoghurtsaus';
 assert.match(render(id,0,4),/12 gelijke porties/);
 assert.match(render(id,3,4),/12 kofta's/);
 assert.match(render(id,5,4),/12 kofta's \(drie per persoon\)/);
 assert.match(render(id,3,4),/stand 7 van 9/);
});
test('Verdeelde ingrediënten behouden hun verhouding en tellen op tot het totaal',()=>{
 assert.match(render('chocolademelk',0,4),/6 el \(90 ml\)/);
 assert.match(render('chocolademelk',2,4),/910 ml melk/);
 assert.match(render('vlaams-stoofvlees',3,4),/200 ml van de 600 ml/);
 assert.match(render('vlaams-stoofvlees',3,4),/400 ml bier/);
 assert.match(render('hutspot-rookworst-spek-gebakken-ui',0,4),/500 g uien 150 g grof en de overige 350 g/);
 assert.match(render('gyros',0,4),/Rasp ½ komkommer/);
 assert.match(render('gyros',0,4),/de andere ½ in dunne plakjes/);
});
test('Aperol: totalen schalen, hoeveelheden per glas niet',()=>{
 assert.match(render('aperol-spritz',1,4),/4 grote wijnglazen.*100 g ijsblokjes/);
 assert.match(render('aperol-spritz',2,4),/360 ml prosecco.*90 ml per glas/);
 assert.match(render('aperol-spritz',3,4),/60 ml Aperol in elk glas \(240 ml in totaal\)/);
 assert.match(render('aperol-spritz',4,4),/30 ml bruiswater.*120 ml in totaal/);
});
test('Vaste maten: burgers, paneerborden, mosterd per filet, ramequins en stoomwater',()=>{
 assert.match(render('hamburgers',1,4),/4 gelijke porties van 150 g/);
 assert.match(render('klassieke-krokante-kip-cordon-bleu',2,4),/drie diepe borden/);
 assert.match(render('klassieke-krokante-kip-cordon-bleu',1,4),/iedere kipfilet eventueel met ½ tl Dijonmosterd/);
 assert.match(render('chocolade-lavacake-pure-chocolade',0,4),/4 ovenbestendige ramequins.*150 ml/);
 assert.match(render('stokbrood',8,6),/150 ml heet water/);
 assert.equal(scaling.ingredientQty(view('stokbrood').ingredients[4],3),150);
 assert.match(render('stokbrood',4,4),/4 gelijke stukken/);
});
test('Eieren voor lavacake: afgeronde inkopen en afgewogen beslag bij oneven porties',()=>{
 for(const variant of [undefined,'melkchocolade']){
  const id='chocolade-lavacake-pure-chocolade',v=view(id,variant);
  assert.equal(scaling.ingredientQty(v.ingredients[2],.5),2);
  assert.equal(scaling.ingredientQty(v.ingredients[2],1.5),4);
  assert.match(render(id,2,1,variant),/25 g af.*9 g eidooier/);
  assert.match(render(id,2,3,variant),/75 g af.*27 g eidooier/);
  assert.match(render(id,2,4,variant),/Neem 4 eieren: gebruik 2 hele eieren.*dooiers van 2 andere eieren/);
 }
});
test('Eenheden en aantallen: enkelvoud, meervoud en bereik met duizendtalscheiding',()=>{
 assert.match(render('broodje-crispy-kipschnitzel-sriracha-mayo',0,1),/1 dunne schnitzel/);
 assert.match(render('gekruide-kipschnitzel',3,4),/2 losgeklopte eieren/);
 assert.match(render('gevuld-kruidenboterstokbrood-kaas-oregano',0,4),/2 afbakstokbroden/);
 assert.match(render('bruschetta',0,10),/550 g rijpe tomaten/);
 assert.match(render('bruschetta',1,10),/25–30 plakjes/);
});
test('Ongeldige, verouderde, dubbele en overlappende koppelingen worden afgekeurd',()=>{
 const current=view('klassieke-saucijzenbroodjes');
 const check=step=>scaling.validateStep(current,step).join('\n');
 let step=clone(current.steps[0]);delete step.quantityRefs;assert.match(check(step),/quantityRefs ontbreekt/);
 step=clone(current.steps[0]);step.quantityRefs[0].ingredientIndex=999;assert.match(check(step),/ongeldige ingrediëntbron/);
 step=clone(current.steps[0]);step.body=step.body.replace('4 plakjes','5 plakjes');assert.match(check(step),/tekstanker niet gevonden/);
 step=clone(current.steps[0]);step.quantityRefs.push(clone(step.quantityRefs[0]));assert.match(check(step),/overlappende/);
 step=clone(current.steps[0]);step.quantityRefs[0].factor=2;assert.match(check(step),/basishoeveelheid/);
 step=clone(current.steps[0]);step.quantityRefs[0].perServing=2;assert.match(check(step),/precies één bron/);
 step=clone(current.steps[0]);step.body+=' Voeg 10 g boter toe.';assert.match(check(step),/zonder expliciete koppeling/);
});
test('Catalogusvalidatie wijst ontbrekende koppelingen ook voor varianten af',()=>{
 const data=clone(catalog),v=data.find(r=>r.id==='klassieke-saucijzenbroodjes').variants[0];
 delete v.steps[0].quantityRefs;
 const result=validateRecipes(data,{existsFile:()=>true});
 assert.match(result.errors.join('\n'),/variants\[0\].*quantityRefs ontbreekt/);
});
test('Nieuwe module is beschikbaar voor de app en offline',()=>{
 assert.ok(html.indexOf('src="./recipe-scaling.js')<html.indexOf('<script>'));
 const worker=fs.readFileSync(require.resolve('../sw.js'),'utf8');
 assert.match(worker,/CORE_ASSETS=.*'recipe-scaling.js'/);
 assert.match(worker,/pathname==='recipe-scaling.js'/);
});

test('Alle ingrediënten, ook smaakmakers en optionele ingrediënten, zijn aan een bereidingsstap gekoppeld',()=>{
 for(const r of catalog)for(const v of [r,...r.variants||[]]){
  const current={...r,...v},used=new Set(current.steps.flatMap(s=>s.ingredientIndices));
  for(const [index,item] of current.ingredients.entries())
   assert.ok(used.has(index),r.id+' / '+v.id+': '+item.name);
 }
});
test('Vlaamse friet: veilige vaste olievulling en beide citroensaphoeveelheden schalen correct',()=>{
 const id='vlaamse-friet-kruidenzout-mayonaise',v=view(id);
 for(const servings of [1,2,4,6]){
  assert.equal(scaling.ingredientQty(v.ingredients[1],servings/v.servings),1200);
  assert.match(render(id,1,servings),/1200 ml geraffineerde zonnebloemolie/);
 }
 assert.match(render(id,5,4),/2 tl van de 4 tl citroensap/);
 assert.match(render(id,5,4),/2 tl resterend citroensap/);
 assert.match(render(id,5,1),/½ tl van de 1 tl citroensap/);
 assert.match(render(id,5,1),/½ tl resterend citroensap/);
});

test('Kerstmenu: praktische basis voor twintig gasten, mousseverhouding en gelijke sausankers',()=>{
 const id='kerstmenu-18-personen-ofyr-bavette-varkenshaas',v=view(id);
 assert.equal(v.servings,20);
 assert.deepEqual([0,3,5,8,12,17,26,29,32,33,34,37].map(i=>scaling.ingredientQty(v.ingredients[i],1)),[1400,1100,1100,3350,3350,3600,2000,6,500,500,1000,400]);
 assert.match(render(id,0,20),/1400 g rundercarpaccio.*1100 ml.*1100 ml/);
 assert.match(render(id,1,20),/500 g pure chocolade.*500 ml slagroom.*1000 ml slagroom.*20 kleine dessertglaasjes/);
 assert.match(render(id,v.steps.findIndex(s=>s.title.includes('sauzen opwarmen')),18),/990 ml.*990 ml/);
 for(const step of v.steps)assert.deepEqual(scaling.validateStep(v,step),[]);
 assert.match(ui.recipeText(v,1),/20 personen/);
});

test('Kerstmenu: oude en nieuwe naam van champignonroomsaus verwijzen naar hetzelfde geregistreerde product',()=>{
 const I=require('../ingredients.js');
 const v=view('kerstmenu-18-personen-ofyr-bavette-varkenshaas');
 const current=v.ingredients[5];
 const old='Glutenvrije kant-en-klare champignonroomsaus (bijvoorbeeld 5 verpakkingen van 190 ml)';
 assert.ok(I.registeredName(current.name));
 assert.ok(I.registeredName(old));
 assert.equal(I.canonical(old),I.canonical(current.name));
 assert.equal(I.profile(current).base,'ml');
 assert.equal(I.sourceAmount(current,I.profile(current)),1100);
});


test('Kerstmenu: alle losse carpacciotoppings zijn verplicht en wortelen en verse salade zijn opgenomen in de bereiding',()=>{
 const id='kerstmenu-18-personen-ofyr-bavette-varkenshaas',v=view(id),I=require('../ingredients.js');
 const carpaccio=v.ingredients.filter(i=>i.group==='Voorgerecht – carpaccio');
 assert.deepEqual(carpaccio.map(i=>[i.name,i.qty,i.unit]),[
 ['Rundercarpaccio (alleen vlees)',1400,'g'],['Rucola',200,'g'],['Glutenvrije truffelmayonaise',250,'g'],
 ['Parmezaanse kaas',250,'g'],['Pijnboompitten',120,'g'],['Extra vierge olijfolie',50,'ml'],
 ['Citroen',2,'stuks'],['Grof gemalen zwarte peper',null,'naar smaak'],['Fijn zeezout',null,'naar smaak']]);
 assert.ok(carpaccio.every(i=>!i.optional&&I.registeredName(i.name)));
 assert.equal(I.canonical('Extra glutenvrije truffelmayonaise voor carpaccio'),I.canonical('Glutenvrije truffelmayonaise'));
 const vegetables=v.ingredients.slice(46,50);
 assert.deepEqual(vegetables.map(i=>[i.name,i.qty,i.unit]),[
 ['Gemengde sla',400,'g'],['Cherrytomaten',500,'g'],['Komkommer',400,'g'],['Rode ui',100,'g']]);
 assert.equal(v.ingredients[26].qty+vegetables.reduce((sum,i)=>sum+i.qty,0),3400);
 assert.deepEqual(v.ingredients.slice(50,55).map(i=>[i.name,i.qty,i.unit]),[
 ['Extra vierge olijfolie',100,'ml'],['Citroensap',45,'ml'],['Glutenvrije dijonmosterd',15,'g'],['Zout',1,'tl'],['Zwarte peper',0.5,'tl']]);
 assert.ok(v.ingredients.slice(46).every(i=>!i.optional&&I.registeredName(i.name)));
 assert.ok(!v.ingredients.some(i=>/haricots verts/i.test(i.name)));
 const prep=v.steps.findIndex(s=>s.title.includes('salade en dressing voorbereiden'));
 const toppings=v.steps.findIndex(s=>s.title.includes('carpacciotoppings voorbereiden'));
 const finish=v.steps.findIndex(s=>s.title.includes('salade afmaken'));
 const serve=v.steps.findIndex(s=>s.title.includes('hoofdgerecht uitserveren'));
 assert.match(render(id,prep,20),/400 g gemengde sla.*500 g cherrytomaten.*400 g komkommer.*100 g rode ui/);
 assert.match(render(id,prep,20),/100 ml extra vierge olijfolie.*45 ml citroensap.*15 g glutenvrije dijonmosterd/);
 assert.match(render(id,toppings,20),/120 g pijnboompitten/);
 assert.equal(v.steps[prep].timers.length,0);
 assert.equal(v.steps[toppings].timers.length,1);
 assert.match(v.steps[prep].body,/pas vlak voor het serveren/);
 assert.match(v.steps[finish].title,/19\.55/);
 assert.match(render(id,finish,20),/Serveer direct/);
 for(const i of [46,47,48,49]){
  assert.ok(v.steps[finish].ingredientIndices.includes(i));
  assert.ok(v.steps[serve].ingredientIndices.includes(i));
 }
 assert.match(render(id,serve,20),/honingwortelen, frisse salade/);
 assert.match(render(id,prep,10),/200 g gemengde sla.*250 g cherrytomaten.*200 g komkommer.*50 g rode ui/);
 assert.match(render(id,toppings,10),/60 g pijnboompitten/);
 assert.match(ui.recipeText(v,1),/Gemengde sla/i);
});

test('Kerstmenu: herbruikbare voorbeeldplanning, uitsluitend inkopen vooraf en voorbereiding op de dinerdag',()=>{
 const v=view('kerstmenu-18-personen-ofyr-bavette-varkenshaas');
 assert.equal(v.steps.filter(s=>s.title.startsWith('Dag vóór het diner')).length,1);
 assert.match(v.steps[0].title,/boodschappen/);
 assert.match(v.steps[0].body,/Verschuif alle kloktijden mee/);
 assert.match(v.steps[1].title,/Dinerdag.*12\.00/);
 assert.match(v.steps[1].body,/uiterlijk 12\.40/);
 assert.equal(v.steps[1].timers[0].seconds,14400);
 assert.match(v.timeNote,/14\.30–15\.00/);
 assert.match(v.timeNote,/19\.00 uur \(T\)/);
 assert.match(v.tips,/Dag vóór het diner: alleen boodschappen doen/);
 assert.match(v.steps[6].body,/werken parallel/);
 assert.match(v.steps[10].body,/19\.20 uur.*19\.30 uur/);
 assert.match(v.steps[14].body,/klok is een richttijd/);
 assert.ok(v.steps.findIndex(s=>s.title.includes('carpacciotoppings voorbereiden'))<v.steps.findIndex(s=>s.title.includes('salade en dressing voorbereiden')));
 const active=[v.title,v.subtitle,v.timeNote,v.tips,v.cookingCue,...v.steps.flatMap(s=>[s.title,s.body])].join(' ');
 assert.doesNotMatch(active,/vrijdag|zaterdag|18 december|19 december|2026/i);
 const copy=ui.recipeText(v,1),cooking=ui.cookSteps(v,1);
 assert.match(copy,/Verschuif alle kloktijden mee/);
 assert.match(cooking[0].body,/Verschuif alle kloktijden mee/);
 assert.equal(v.image,'images/kerstmenu-bavette-varkenshaas-salade.webp');
 assert.match(v.image_source,/AI-receptillustratie.*gemengde salade/);
 assert.doesNotMatch(v.image_source,/haricots verts|niet afgebeeld/);
});


test('Gehaktballen: aantallen, ingrediënten en vaste gaarheid voor 1–6 personen',()=>{
 const id='kruidige-gehaktballen',v=view(id);
 for(const n of [1,2,3,4,6]){
  const m=n/v.servings;
  for(const [i,q] of [[0,150],[1,7.5],[2,15],[14,37.5]])assert.equal(scaling.ingredientQty(v.ingredients[i],m),q*n);
  assert.match(render(id,1,n),new RegExp(n===2?'vier kleine gehaktballen':n*2+' kleine gehaktballen'));
  assert.match(render(id,1,n),/90 g/);
  assert.match(render(id,3,n),/71 °C/);
  assert.match(render(id,3,n),/3–4 minuten/);
  const steps=ui.cookSteps(v,m);
  assert.deepEqual(steps[2].timers,v.steps[2].timers);
  assert.deepEqual(steps[3].timers,v.steps[3].timers);
 }
});

test('Gehaktballen: week- en rusttimers, keren en herhalen per bakronde',()=>{
 const C=require('../recipe-cook-mode'),id='kruidige-gehaktballen',v=view(id);
 for(const n of [1,2,4,6]){
  const steps=ui.cookSteps(v,n/v.servings);
  assert.deepEqual(C.cookStepTimers(steps[0]),[{label:'Paneermeel weken',seconds:180,maxSeconds:180}]);
  assert.equal(steps[2].timers[0].perBatch,true);
  assert.equal(steps[3].timers[0].perBatch,true);
  assert.equal(steps[3].timers[1].seconds,180);
  assert.equal(steps[3].timers[1].maxSeconds,240);
  assert.equal(steps[4].timers[0].seconds,120);
  assert.equal(steps[4].timers[0].perBatch,true);
  assert.match(steps[1].body,/elke ronde volledig gaar/);
  assert.match(steps[1].body,/gekoeld tot het bakken/);
  assert.match(steps[2].body,new RegExp(scaling.formatQty(n/2,'tl')+' tl zonnebloemolie'));
  assert.ok(steps[3].body.includes(scaling.formatQty(n*37.5,'ml')+' ml water'));
  for(const spec of [steps[2].timers[0],...steps[3].timers,steps[4].timers[0]]){
   const initial=C.actionSeconds(C.emptyTimer(),spec.seconds,1000).timer;
   const done=C.tick(initial,1000+spec.seconds*1000);
   assert.equal(done.finished,true);
   const repeated=C.repeatTimer(done,1000+spec.seconds*1000,spec.seconds);
   assert.equal(repeated.remainingSec,spec.seconds);
   assert.equal(repeated.running,true);
  }
 }
});

test('Gehaktballen: weekboodschappen tellen porties en eenheden op zonder water of dubbel gehakt',()=>{
 const B=require('../recipe-basket'),id='kruidige-gehaktballen';
 const engine=B.create({aliases:{},recipes:catalog,basket:{
  [id]:{id,servings:2},['weekmenu:2026-12-14:'+id]:{id,servings:4}
 },checked:{},allIngredients:r=>r.ingredients,viewFor:r=>r,portions:r=>r.servings,listKey:r=>r.id,
 scaledIngredientQty:scaling.ingredientQty,fmtQty:scaling.formatQty,amount:(i,m)=>scaling.formatQty(scaling.ingredientQty(i,m),i.unit)+' '+i.unit,title:r=>r.title,number:Number});
 const rows=engine.basketItems(),row=name=>rows.find(r=>r.pantryId===name);
 assert.equal(rows.filter(r=>r.pantryId==='half-om-halfgehakt').length,1);
 assert.equal(row('half-om-halfgehakt').recipeNeeds.get('g'),900);
 assert.equal(row('paneermeel').recipeNeeds.get('g'),45);
 assert.equal(row('melk').recipeNeeds.get('ml'),90);
 assert.equal(row('ketjap').recipeNeeds.get('ml'),30);
 assert.equal(row('zonnebloemolie').recipeNeeds.get('ml'),15);
 assert.equal(row('water'),undefined);
});

for(const [id,index,ingredientIndex,expected] of [
 ['shawarma',5,1,['2 platbroden','4 platbroden','6 platbroden','8 platbroden','12 platbroden']],
 ['italiaanse-pesto-salamipizza-flatbread',1,0,['½ Perzisch flatbread','1 Perzisch flatbread','1½ Perzische flatbreads','2 Perzische flatbreads','3 Perzische flatbreads']]
]){
 test(id+': broodhoeveelheid volgt het ingrediënt in detail, kookmodus en kopie',()=>{
  const r=view(id),step=r.steps[index];
  for(const [i,n] of [1,2,3,4,6].entries()){
   const mult=n/r.servings;
   assert.ok(render(id,index,n).includes(expected[i]),expected[i]);
   assert.ok(ui.cookSteps(r,mult)[index].body.includes(expected[i]));
   assert.ok(ui.recipeText(r,mult).includes(expected[i]));
  }
  const unlinked={...step,quantityRefs:step.quantityRefs.filter(ref=>ref.ingredientIndex!==ingredientIndex)};
  assert.ok(scaling.validateStep(r,unlinked).some(msg=>msg.includes('zonder expliciete koppeling')));
 });
}

test('Kerstdiner scheidt het tijdvak tot serveren van werk en parallel koelen',()=>{
 const r=view('kerstmenu-18-personen-ofyr-bavette-varkenshaas');
 assert.equal(r.minutes,(21-12)*60);
 assert.equal(r.activeMinutes,r.prep+r.cook);
 assert.equal(r.activeMinutes,270);
 assert.match(r.timeNote,/12\.00.*21\.00/);
 assert.match(r.cookPlan.map(p=>p.action).join(' '),/16\.40/);
 assert.match(r.steps[11].title,/19\.20/);
 assert.match(r.steps[12].title,/19\.45/);
 assert.match(r.tips,/19\.20 kant-en-klare sauzen.*19\.55 met de dressing/);
 for(const n of [1,10,20]){
  const steps=ui.cookSteps(r,n/20),mousse=steps[1];
  assert.equal(mousse.timers[0].seconds,4*3600);
  assert.match(mousse.body,/uiterlijk 12\.40/);
  assert.match(steps[10].body,/8–10 minuten rusten/);
  assert.match(mousse.body,new RegExp(n===1?'1 klein dessertglaasje':n+' kleine dessertglaasjes'));
  assert.doesNotMatch(mousse.body,/\b0 tl zout/);
  if(n<=10)assert.match(mousse.body,/een klein snufje zout/);
  if(n===20)assert.match(mousse.body,/⅛ tl zout/);
  assert.ok(ui.recipeText(r,n/20).includes(mousse.body));
 }
});

test('Satékip telt de eerste tien minuten niet dubbel bij langer marineren',()=>{
 const r=view('kip-satesaus'),[start,extra]=r.steps[0].timers;
 assert.equal(r.marinateTiming,'parallel');
 assert.equal(start.seconds,r.marinateMinutes*60);
 assert.equal(extra.optional,true);
 assert.equal(extra.seconds,r.optionalWaitMinMinutes*60);
 assert.equal(extra.maxSeconds,r.optionalWaitMaxMinutes*60);
 assert.deepEqual([start.seconds+extra.seconds,start.seconds+extra.maxSeconds],[1800,3600]);
});

test('Lavacakes en pangasius lezen natuurlijk voor één persoon en blijven schaalbaar',()=>{
 for(const variant of [undefined,'melkchocolade']){
  const id='chocolade-lavacake-pure-chocolade';
  assert.match(render(id,2,1,variant),/1 heel ei los.*25 g.*1 ander ei.*9 g eidooier/);
  assert.match(render(id,2,3,variant),/2 hele eieren los.*75 g.*2 andere eieren.*27 g eidooier/);
  assert.match(render(id,4,1,variant),/1 vormpje\b/);
  assert.match(render(id,4,4,variant),/4 vormpjes\b/);
 }
 const fish='pangasius-tuinkruiden-sperziebonen-citroen-rosti';
 assert.match(render(fish,2,1),/1 pangasiusfilet .*160 g/);
 assert.match(render(fish,2,4),/4 pangasiusfilets .*640 g/);
});

test('Pangasius heeft afzonderlijke baktimers en schaalbare kruidenboter',()=>{
 const id='pangasius-tuinkruiden-sperziebonen-citroen-rosti',r=view(id);
 assert.equal(r.steps[2].timers[0].seconds,600);
 assert.deepEqual(r.steps[6].timers.map(t=>[t.seconds,t.maxSeconds]),[[120,180],[60,120],[30,60]]);
 assert.match(render(id,3,4),/50 g zachte ongezouten roomboter.*2 tl gedroogde peterselie.*1 tl gedroogde dille/);
 assert.match(render(id,4,4),/1 tl gedroogde peterselie.*½ tl gedroogde dille/);
 assert.match(render(id,6,1),/63 °C/);
 const I=require('../ingredients.js');
 assert.ok(r.ingredients.every(i=>I.registeredName(i.name)));
 assert.equal(r.ingredients.filter(i=>I.canonical(i.name)==='citroen').length,1);
});
