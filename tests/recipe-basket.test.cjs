'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../recipe-basket.js');
const S=require('../recipe-scaling.js');
const P=require('../pantry.js');
const ing=(name,qty,unit,extra={})=>({name,qty,unit,...extra});
const recipe=(id,ingredients,extra={})=>({id,title:id,servings:2,ingredients,...extra});
const engine=(recipes,basket,checked={},manualChecks={})=>B.create({aliases:P.aliases,recipes,basket,checked,manualChecks,
 allIngredients:r=>r.ingredients||[],viewFor:(r,id)=>({...r,...r.variants?.find(v=>v.id===id)}),
 portions:r=>r.servings||2,listKey:(id,v)=>id+':'+v,scaledIngredientQty:S.ingredientQty,
 fmtQty:S.formatQty,amount:(i,m)=>S.formatQty(S.ingredientQty(i,m),i.unit)+' '+i.unit,title:r=>r.title,number:x=>Number(x)||0});
const entry=(id,extra={})=>({id,servings:2,variantId:'default',...extra});
const get=(rows,id)=>rows.find(r=>r.pantryId===id);
test('Eenheden en koophoeveelheden: gram en kg, lepels, stuks, water en zout/peper',()=>{
 const r=recipe('a',[ing('Rijst',500,'g'),ing('Rijst',.5,'kg'),ing('Olijfolie',2,'el'),ing('Olijfolie',1,'tl'),ing('Paprika',.5,'stuk'),ing('Water',1,'l'),ing('Zout en peper',null,'naar smaak')]);
 const b=engine([r],{a:entry('a')});const rows=b.basketItems();
 assert.equal(get(rows,'rijst').qty,1000);assert.equal(b.basketAmount(get(rows,'rijst')),'1 kg');
 assert.equal(get(rows,'olijfolie').qty,35);assert.equal(b.basketAmount(get(rows,'olijfolie')),'1 fles (35 ml nodig)');
 assert.equal(b.basketAmount(get(rows,'paprika')),'1 stuk (½ stuk nodig)');assert.ok(!get(rows,'water'));
 assert.ok(get(rows,'zout').text&&get(rows,'zwarte peper').text);
});
test('Porties, vaste hoeveelheden, afronden en optionele ingrediënten blijven behouden',()=>{
 const r=recipe('a',[ing('Rijst',100,'g'),ing('Zonnebloemolie',1200,'ml',{scaleFixed:true}),ing('Ei',2,'stuks',{scaleRoundTo:2}),ing('Feta',50,'g',{optional:true})]);
 const b=engine([r],{a:entry('a',{servings:3,includeOptional:false})});const rows=b.basketItems();
 assert.equal(get(rows,'rijst').qty,150);assert.equal(get(rows,'zonnebloemolie').qty,1200);assert.equal(get(rows,'ei').qty,4);assert.ok(!get(rows,'feta'));
});
test('Basisrecept zelf maken of kopen gebruikt opbrengst en behoudt originele gegevens',()=>{
 const base=recipe('basis',[ing('Ongezouten roomboter',40,'g'),ing('Oregano',1,'tl',{optional:true})],{outputQty:40,outputUnit:'g'});
 const r=recipe('a',[ing('Kruidenboter',80,'g',{componentRecipeId:'basis',readyMadeName:'Kruidenboter (kant-en-klaar)'})]);
 const original=JSON.stringify([base,r]);const make=engine([base,r],{a:entry('a')});
 assert.equal(get(make.basketItems(),'ongezouten roomboter').qty,80);
 assert.equal(make.hasOptionalIngredients(r,entry('a')),true);
 const buyEntry=entry('a',{componentModes:{0:'buy'}}),buy=engine([base,r],{a:buyEntry});
 assert.equal(buy.basketItems()[0].name,'Kruidenboter (kant-en-klaar)');assert.equal(buy.basketItems()[0].qty,80);
 assert.equal(buy.hasOptionalIngredients(r,buyEntry),false);assert.equal(JSON.stringify([base,r]),original);
});
test('Afgevinkte receptingrediënten, varianten en legacy-afvinksleutels blijven gelijk',()=>{
 const r=recipe('a',[ing('Rijst',100,'g')],{variants:[{id:'v',ingredients:[ing('Rijst',200,'g'),ing('Paprika',1,'stuk')]}]});
 const confirmed=B.setIngredientCheck(r.variants[0].ingredients,1,undefined,0,true,S.ingredientQty);
 const b=engine([r],{a:entry('a',{variantId:'v'})},{'a:v':confirmed});const rows=b.basketItems();
 assert.equal(rows.length,1);assert.equal(rows[0].key,'winkel:v2:paprika');
 assert.ok(rows[0].legacyKeys.has('paprika|stuks'));assert.equal(rows[0].legacyGroups.get('paprika|eenheid:stuks'),'paprika|stuks');
 assert.deepEqual(b.alreadyHomeFromRecipes(),[{name:'Rijst',quantity:'200 g',recipe:'a'}]);
});
test('Verplicht ingrediënt wint van optioneel bij samenvoeging van meerdere recepten',()=>{
 const a=recipe('a',[ing('Rijst',100,'g',{optional:true})]),b=recipe('b',[ing('Rijst',200,'g')]);
 const rows=engine([a,b],{a:entry('a'),b:entry('b')}).basketItems();
 assert.equal(rows.length,1);assert.equal(rows[0].qty,300);assert.equal(rows[0].optional,false);
});
test('Grammen en aantallen tellen na portiekeuze samen op vóór het koopadvies',()=>{
 const a=recipe('a',[ing('Rode paprika',.5,'stuk'),ing('Bruin brood',1,'snee')]);
 const b=recipe('b',[ing('Paprika',.16,'kg'),ing('Bruin brood',35,'g')]);
 const basket=engine([a,b],{a:entry('a'),b:entry('b',{servings:3})});
 const rows=basket.basketItems();
 assert.equal(basket.basketAmount(get(rows,'paprika')),'ca. 2 stuks (½ stuk + 240 g nodig)');
 assert.equal(basket.basketAmount(get(rows,'bruin brood')),'1 brood (1 snee + 52,5 g nodig)');
 const equivalent=(i,n)=>B.pieceEquivalent(i,n,P.aliases,S.formatQty);
 assert.equal(equivalent(a.ingredients[0],.5),'ca. 80 g');
 assert.equal(equivalent(b.ingredients[0],.24),'ca. 1½ stuks');
 assert.equal(equivalent(ing('Paprikapoeder',1,'tl'),1),'');
});
test('Losse basilicumblaadjes en grammen delen dezelfde plant',()=>{
 const r=recipe('basilicum',[ing('Verse basilicum',5,'blaadjes'),ing('Verse basilicum',15,'g')]);
 const b=engine([r],{basilicum:entry('basilicum')});
 assert.equal(b.basketAmount(b.basketItems()[0]),'1 plantje (5 blaadjes + 15 g nodig)');
});

test('Centrale aliassen verbinden nieuwe receptnamen, voorraad en koophoeveelheden',()=>{
 const r=recipe('a',[ing('Verse knoflook',2,'teentjes'),ing('Knoflook',1,'teentje'),ing('Rode paprika (schoongemaakt)',160,'g'),ing('Paprika',1,'stuk'),
  ing('Verse platte peterselie',3,'g'),ing('Verse peterselie',2,'tl'),ing('Gedroogde peterselie',1,'tl'),ing('Pastakookwater (bewaren)',100,'ml'),
  ing('Ui (gepeld)',130,'g'),ing('Uien (gepeld gewicht)',130,'g'),ing('Rode ui',120,'g')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems();
 assert.equal(get(rows,'knoflook').qty,3);
 assert.equal(get(rows,'paprika').qty,2);
 assert.equal(get(rows,'verse peterselie').qty,6);
 assert.ok(get(rows,'peterselie (gedroogd)'));assert.ok(!get(rows,'pastakookwater (bewaren)'));
 assert.equal(get(rows,'ui').qty,2);assert.equal(get(rows,'rode ui').qty,1);
});
test('Stuks, grammen en verschillende productsoorten worden alleen passend samengevoegd',()=>{
 const r=recipe('a',[ing('Bosui',2,'stuks'),ing('Bosui',40,'g'),ing('Verse tomaat',1,'grote'),ing('Tomaat',120,'g'),
  ing('Honing',14,'g'),ing('Honing',2,'tl'),ing('Tomatenpuree',30,'g'),ing('Tomatenpuree',1,'el'),
  ing('Griekse yoghurt',100,'g'),ing('Griekse yoghurt (naturel)',1,'el'),ing('Griekse yoghurt 2% vet',100,'g'),
  ing('Citroensap',1,'el'),ing('Citroen (voor rasp en sap)',1,'stuk'),ing('Verse tijm',1,'takjes'),ing('Tijm',1,'tl'),
  ing('Onbekend product',50,'g'),ing('Onbekend product',20,'ml')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems();
 assert.equal(get(rows,'bosui').qty,4);assert.equal(get(rows,'tomaat').qty,2);
 assert.equal(get(rows,'honing').qty,20);assert.equal(get(rows,'tomatenpuree').qty,45);
 assert.equal(get(rows,'griekse yoghurt').qty,115);assert.ok(get(rows,'griekse yoghurt 2% vet'));
 assert.ok(get(rows,'citroen')&&get(rows,'citroensap'));assert.ok(get(rows,'verse tijm')&&get(rows,'tijm'));
 assert.equal(rows.filter(x=>x.pantryId==='onbekend product').length,2);
});
test('Oude afvinkstatus en voorraaduitzonderingen van samengevoegde producten blijven veilig',()=>{
 const r=recipe('a',[ing('Verse knoflook',2,'teentjes'),ing('Knoflook',1,'teentje')]);
 const b=engine([r],{a:entry('a')}),row=get(b.basketItems(),'knoflook');
 const keys=[...row.legacyShopGroups.keys()];
 assert.equal(keys.length,2);
 assert.equal(B.savedStatus(row,{[keys[0]]:true}),undefined);
 assert.equal(B.savedStatus(row,{[keys[0]]:true,[keys[1]]:true}),true);
 assert.equal(B.savedStatus(row,{[keys[0]]:true,[keys[1]]:false}),false);
 assert.equal(B.savedStatus(row,{[row.key]:true,[keys[1]]:false}),true);
 assert.equal(B.savedStatus(row,{['al-in-huis:'+keys[0]]:false},'al-in-huis:'),false);
});

test('Koopadvies behoudt de oorspronkelijke behoefte bij verschillende maateenheden',()=>{
 const r=recipe('a',[ing('Honing',14,'g'),ing('Honing',2,'tl'),ing('Tomatenpuree',30,'g'),ing('Tomatenpuree',1,'el'),ing('Zout',6,'g'),ing('Fijn zout',1,'tl'),ing('Griekse yoghurt',100,'g'),ing('Griekse yoghurt',1,'el')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems();
 assert.equal(b.basketAmount(get(rows,'honing')),'1 pot (14 g + 10 ml nodig)');
 assert.equal(b.basketAmount(get(rows,'tomatenpuree')),'1 blikje (30 g + 1 el nodig)');
 assert.equal(rows.filter(x=>x.pantryId==='zout').length,1);
 assert.equal(get(rows,'zout').qty,12);
 assert.equal(b.basketAmount(get(rows,'zout')),'1 pak (6 g + 1 tl nodig)');
 assert.equal(b.basketAmount(get(rows,'griekse yoghurt')),'ca. 115 g (100 g + 1 el nodig)');
});

test('Mayonaise en dijonmosterd combineren gram en lepel met indicatief koopadvies',()=>{
 const r=recipe('a',[ing('Dijonmosterd',15,'g'),ing('Dijonmosterd',1,'tl'),ing('Mayonaise',14,'g'),ing('Mayonaise',1,'el')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems();
 assert.equal(rows.length,2);
 assert.equal(get(rows,'dijonmosterd').qty,20);
 assert.equal(get(rows,'mayonaise').qty,30);
 assert.equal(b.basketAmount(get(rows,'dijonmosterd')),'ca. 1 pot (15 g + 5 ml nodig)');
 assert.equal(b.basketAmount(get(rows,'mayonaise')),'ca. 1 pot (14 g + 15 ml nodig)');
});
test('Glutenvrije dijonmosterd blijft los van gewone dijonmosterd in recept, boodschappen en standaardvoorraad',()=>{
 const I=require('../ingredients.js'),catalog=require('../recepten.json');
 const kerst=catalog.find(r=>r.id==='kerstmenu-18-personen-ofyr-bavette-varkenshaas');
 assert.equal(kerst.ingredients[52].name,'Glutenvrije dijonmosterd');
 assert.ok(I.registeredName('Glutenvrije dijonmosterd'));
 assert.ok(I.canonical('Glutenvrije dijonmosterd')!==I.canonical('Dijonmosterd'));
 const r=recipe('a',[ing('Dijonmosterd',1,'tl'),ing('Glutenvrije dijonmosterd',15,'g'),ing('Glutenvrije dijonmosterd',1,'tl')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems(),ordinary=get(rows,'dijonmosterd'),gf=get(rows,'glutenvrije dijonmosterd');
 assert.equal(rows.length,2);assert.equal(gf.qty,20);
 assert.equal(gf.name,'Glutenvrije dijonmosterd');
 assert.equal(B.savedStatus(gf,{[ordinary.key]:true,'winkel:dijonmosterd':true}),undefined);
 assert.equal(B.savedStatus(gf,{['al-in-huis:'+ordinary.key]:true},'al-in-huis:'),undefined);
 const stock=P.create({getItem:()=>JSON.stringify([{id:'dijonmosterd',name:'Dijonmosterd',group:'Zelf toegevoegd',have:true}])},'stock',P.canonical);
 assert.ok(stock.isHome('Dijonmosterd'));assert.equal(stock.isHome('Glutenvrije dijonmosterd'),false);
 const actual=engine([kerst],{k:entry(kerst.id,{servings:20})}).basketItems();
 assert.equal(get(actual,'glutenvrije dijonmosterd').qty,15);
 assert.ok(!get(actual,'dijonmosterd'));
 assert.ok(B.parseManual('15 g glutenvrije dijonmosterd'));
});
test('Oude positieve afvinkstatus geldt niet voor de nieuwe gecombineerde rij',()=>{
 const r=recipe('a',[ing('Mayonaise',14,'g'),ing('Mayonaise',1,'el')]);
 const row=get(engine([r],{a:entry('a')}).basketItems(),'mayonaise');
 assert.equal(row.key,'winkel:v3:mayonaise');
 assert.equal(B.savedStatus(row,{'winkel:mayonaise':true}),undefined);
 assert.equal(B.savedStatus(row,{'winkel:mayonaise|gewicht|gewicht':true}),undefined);
 assert.equal(B.savedStatus(row,{'al-in-huis:winkel:mayonaise':false},'al-in-huis:'),false);
 assert.equal(B.savedStatus(row,{[row.key]:true}),true);
});
test('Producten zonder betrouwbare omrekening houden incompatibele eenheden gescheiden',()=>{
 const r=recipe('a',[ing('Onbekend product',30,'g'),ing('Onbekend product',15,'ml')]);
 assert.equal(engine([r],{a:entry('a')}).basketItems().length,2);
});

test('Weekmenu bewaart afzonderlijke bereidingsporties, ook bij gelijk totaal en verplaatsing',()=>{
 const key='cake:klassiek',days=['2026-12-21','2026-12-22','2026-12-23'];
 const id='weekmenu:'+days[0]+':'+key,basket={[id]:entry('cake',{variantId:'klassiek',servings:4})};
 const plan={[days[0]]:{recipe:key,servings:1},[days[1]]:{recipe:key,servings:3}};
 const state=B.weekSelection(plan,days,basket);
 assert.deepEqual(state.batches.get(key),[1,3]);
 assert.equal(state.upToDate,false);assert.deepEqual(state.changes,[{recipeKey:key,before:4,after:4,beforeBatches:[4],afterBatches:[1,3]}]);
 basket[id].weekBatches=[1,3];
 assert.equal(B.weekSelection(plan,days,basket).upToDate,true);
 const moved={[days[2]]:plan[days[0]],[days[1]]:plan[days[1]]};
 assert.equal(B.weekSelection(moved,days,basket).upToDate,true);
 assert.equal(B.weekSelection({[days[0]]:{recipe:key,servings:2},[days[1]]:{recipe:key,servings:2}},days,basket).upToDate,false);
});

test('Vaste en afgeronde ingrediënten worden per bereiding en niet per week berekend',()=>{
 const r=recipe('cake',[ing('Ei',2,'stuks',{scaleRoundTo:2}),ing('Zonnebloemolie',1200,'ml',{scaleFixed:true}),ing('Rijst',100,'g'),ing('Feta',50,'g',{optional:true})]);
 const key='weekmenu:2026-12-21:cake:klassiek';
 const basket={[key]:entry('cake',{servings:4,weekBatches:[1,3],variantId:'klassiek',includeOptional:false})};
 const rows=engine([r],basket).basketItems();
 assert.equal(get(rows,'ei').qty,6);
 assert.equal(get(rows,'zonnebloemolie').qty,2400);
 assert.equal(get(rows,'rijst').qty,200);
 assert.equal(get(rows,'feta'),undefined);
 const legacy=engine([r],{[key]:entry('cake',{servings:4,variantId:'klassiek'})}).basketItems();
 assert.equal(get(legacy,'ei').qty,4);assert.equal(get(legacy,'zonnebloemolie').qty,1200);
 const checked={'cake:klassiek':B.setIngredientCheck(r.ingredients,2,undefined,0,true,S.ingredientQty)};
 assert.equal(get(engine([r],basket,checked).basketItems(),'ei').qty,6);
 assert.equal(engine([r],basket,checked).alreadyHomeFromRecipes().length,0);
 checked['cake:klassiek']=B.setIngredientCheck(r.ingredients,3,undefined,0,true,S.ingredientQty);
 assert.equal(get(engine([r],basket,checked).basketItems(),'ei'),undefined);
 assert.equal(engine([r],basket,checked).alreadyHomeFromRecipes()[0].quantity,'6 stuks');
 const newRows=engine([r],{...basket,'cake:klassiek':entry('cake',{variantId:'klassiek'})},checked).basketItems();
 assert.equal(get(newRows,'ei').qty,6); // de zes bevestigde eieren mogen niet dubbel tellen
});

test('Gegevenscontract bewaart geldige weekbereidingen en weigert inconsistente back-ups',()=>{
 const D=require('../account-data.js'),key='weekmenu:2026-12-21:cake:klassiek',pantry=P.create({getItem:()=>null},'voorraad',P.canonical);
 const base={favorites:[],ingredientChecks:{},basket:{[key]:entry('cake',{servings:4,weekBatches:[1,3]})},basketChecks:{},notes:{},cookProgress:{},pantry:pantry.defaults()};
 assert.deepEqual(D.personal(base,pantry).basket[key].weekBatches,[1,3]);
 for(const invalid of [[1,2],[0,4],[1.5,2.5],[],[4],[1,1,1,1,1,1,1,1]]){
  assert.throws(()=>D.personal({...base,basket:{[key]:{...base.basket[key],weekBatches:invalid}}},pantry),/Ongeldige boodschappenrecepten/);
 }
 assert.throws(()=>D.personal({...base,basket:{'cake:klassiek':base.basket[key]}},pantry),/Ongeldige boodschappenrecepten/);
});

test('Werkelijke lavacake-week met twee varianten, losse eieren en afgevinkte voorraad',()=>{
 const r=require('../recepten.json').find(r=>r.id==='chocolade-lavacake-pure-chocolade');
 const key='weekmenu:2026-12-21:'+r.id+':klassiek',variantKey='weekmenu:2026-12-21:'+r.id+':melkchocolade';
 const basket={[key]:entry(r.id,{variantId:'klassiek',servings:4,weekBatches:[2,2],includeOptional:false}),
  [variantKey]:entry(r.id,{variantId:'melkchocolade',servings:1,includeOptional:false})};
 const checks={'extra-boodschap:2 eieren':true,'extra-boodschap:Keukenrol':true};
 const before=engine([r],basket,{},checks).basketItems(),egg=get(before,'ei');
 assert.equal(egg.qty,8);
 checks[egg.key]=true;
 const nextBasket={...basket,[key]:{...basket[key],weekBatches:[1,3]}};
 const nextEngine=engine([r],nextBasket,{},checks),after=nextEngine.basketItems(),newEgg=get(after,'ei');
 assert.equal(newEgg.qty,10);
 assert.equal(newEgg.manualQty,2);
 assert.equal(newEgg.recipeQty,8);
 const next=B.revalidateChecks(before,after,checks);
 assert.equal(next[egg.key],false);
 assert.equal(next['extra-boodschap:2 eieren'],false);
 assert.equal(next['extra-boodschap:Keukenrol'],true);
 assert.match(B.exportList(after,nextEngine.basketAmount,row=>B.savedStatus(row,next)===true),/Ei — 10 stuks/);
 assert.equal(basket[key].weekBatches.join('+'),'2+2');
});

test('Shawarma en flatbreadpizza behouden de behoefte bij afronden op hele broden',()=>{
 const recipes=require('../recepten.json');
 for(const [i,servings] of [1,2,3,4,6].entries()){
  const basket={wrap:entry('shawarma',{servings}),pizza:entry('italiaanse-pesto-salamipizza-flatbread',{servings})};
  const b=engine(recipes,basket),rows=b.basketItems();
  assert.equal(b.basketAmount(rows.find(r=>/libanese platbroden/i.test(r.name))),2*servings+' stuks');
  assert.equal(b.basketAmount(rows.find(r=>/Perzisch flatbread/i.test(r.name))),
   ['1 stuk (½ stuk nodig)','1 stuk','2 stuks (1½ stuks nodig)','2 stuks','3 stuks'][i]);
 }
});

test('Kaasvormen blijven zichtbaar bij samenvoegen, voorraad en export',()=>{
 const recipes=require('../recepten.json'),taco='krokante-rundertacos-honing-chipotle';
 const one=engine(recipes,{t:entry(taco)});
 const single=get(one.basketItems(),'mozzarella');
 assert.equal(single.name,'Geraspte mozzarella');
 assert.equal(get(one.basketItems(),'cheddar').name,'Geraspte cheddar');
 for(const basket of [{g:entry('gnocchi',{servings:4}),t:entry(taco)},{t:entry(taco),g:entry('gnocchi',{servings:4})}]){
  const b=engine(recipes,basket),rows=b.basketItems(),row=get(rows,'mozzarella');
  assert.equal(rows.filter(x=>x.pantryId==='mozzarella').length,1);
  assert.equal(row.key,single.key);
  assert.equal(row.qty,190);
  assert.equal(row.name,'Mozzarella');
  assert.equal(b.basketAmount(row),'190 g (150 g ongeraspt + 40 g geraspt)');
  assert.match(B.exportList(rows,b.basketAmount,()=>false),/Mozzarella — 190 g \(150 g ongeraspt \+ 40 g geraspt\)/);
  assert.equal(b.basketAmount(B.purchaseRow(row,{[B.adjustmentKey(row)]:{stock:50,unit:'g'}})),'140 g');
  assert.equal(B.revalidateChecks([single],[row],{[row.key]:true})[row.key],false);
 }
 const other=engine(recipes,{a:entry('klassieke-krokante-kip-cordon-bleu'),b:entry('gevuld-kruidenboterstokbrood-kaas-oregano')});
 assert.equal(other.basketAmount(get(other.basketItems(),'jong belegen kaas')),'90 g (60 g ongeraspt + 30 g geraspt)');
});

test('Kleine lepelmaten naast ml zonder dubbele inkoop of verouderde maat na correctie',()=>{
 const r=recipe('a',[ing('Chilipoeder',.125,'tl'),ing('Knoflookpoeder',.25,'tl'),ing('Water',1,'ml')]);
 const b=engine([r],{a:entry('a')}),rows=b.basketItems(),row=get(rows,'chilipoeder');
 assert.equal(row.qty,.625);
 assert.equal(b.basketAmount(row),'0,63 ml (⅛ tl)');
 assert.equal(b.basketAmount(get(rows,'knoflookpoeder')),'1 potje (1,25 ml ≈ ¼ tl nodig)');
 assert.equal(b.basketAmount(B.purchaseRow(row,{[B.adjustmentKey(row)]:{fixed:3,unit:'ml'}})),'3 ml');
 const mixed=engine([r],{a:entry('a')},{},{'extra-boodschap:1 ml chilipoeder':false});
 assert.equal(mixed.basketAmount(get(mixed.basketItems(),'chilipoeder')),'1,63 ml');
});

test('Een andere kaasvorm bij gelijk gewicht vereist opnieuw afvinken, ook bij handmatige invoer',()=>{
 const r=recipe('a',[ing('Mozzarella',100,'g')]);
 const before=engine([r],{a:entry('a')}).basketItems();
 const key=before[0].key,checks={[key]:true,['al-in-huis:'+key]:true};
 const next=engine([r],{a:entry('a',{servings:1})},{},{'extra-boodschap:50 g geraspte mozzarella':false});
 const rows=next.basketItems();
 assert.equal(next.basketAmount(rows[0]),'100 g (50 g ongeraspt + 50 g geraspt)');
 const changed=B.revalidateChecks(before,rows,checks);
 assert.equal(changed[key],false);
 assert.equal(changed['al-in-huis:'+key],false);
 assert.equal(B.revalidateChecks(rows,rows,checks)[key],true);
 const grated=recipe('b',[ing('Geraspte mozzarella',100,'g')]);
 const other=engine([grated],{b:entry('b')}).basketItems();
 assert.equal(B.revalidateChecks(before,other,checks)[key],false);
 assert.equal(B.revalidateChecks(other,before,checks)[key],false);
});
