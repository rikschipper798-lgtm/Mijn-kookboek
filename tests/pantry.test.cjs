'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const CookbookPantry=require('../pantry.js');
const root=path.resolve(__dirname,'..');
const recipes=JSON.parse(fs.readFileSync(path.join(root,'recepten.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const match=html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match,'Inline kookboekscript ontbreekt');
const code=match[1];
const canonical=name=>String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),values:m};};
const create=store=>CookbookPantry.create(store,'mijn-kookboek-voorraad',canonical);
test('36 standaardvoorraadproducten uit het keukenprofiel',()=>{
 const p=create(storage()),items=p.get();
 assert.equal(items.length,36);assert.equal(items.filter(x=>x.have).length,36);
 assert.ok(items.some(x=>x.name==='Tomatenpuree'));
 assert.ok(items.some(x=>x.name==='Komijnzaad'));
 assert.ok(items.some(x=>x.name==='Zonnebloemolie'));
});
test('Verse kruiden worden niet met gedroogde kruiden verward',()=>{
 const p=create(storage());
 assert.equal(p.isHome('Gedroogde basilicum'),true);
 assert.equal(p.isHome('Verse basilicum'),false);
 assert.equal(p.isHome('Verse peterselie'),false);
 assert.equal(p.isHome('Peterselie (gedroogd)'),true);
 assert.equal(p.isHome('Komijn'),false);
 assert.equal(p.isHome('Komijnzaad'),true);
});
test('Voorraad aan- en uitzetten blijft bewaard',()=>{
 const store=storage(),p=create(store);
 assert.equal(p.set('olijfolie',false),true);
 assert.equal(p.isHome('Olijfolie'),false);
 assert.equal(create(store).isHome('Olijfolie'),false);
 assert.equal(p.set('olijfolie',true),true);
 assert.equal(create(store).isHome('Olijfolie'),true);
});
test('Zelf toevoegen, dubbele naam voorkomen en weer verwijderen',()=>{
 const store=storage(),p=create(store);
 assert.equal(p.add(' Havermout ').ok,true);
 assert.equal(p.isHome('havermout'),true);
 assert.equal(p.add('HAVERMOUT').ok,true);
 assert.equal(p.get().filter(x=>x.id==='havermout').length,1);
 assert.equal(p.remove('havermout'),true);
 assert.equal(p.isHome('Havermout'),false);
 assert.equal(create(store).isHome('Havermout'),false);
});
test('Herstellen zet oorspronkelijke voorraad terug',()=>{
 const p=create(storage());
 p.set('rijst',false);p.add('Havermout');
 const changed=p.reset();
 assert.ok(changed.includes('havermout'));
 assert.equal(p.get().length,36);assert.equal(p.isHome('Rijst'),true);
 assert.equal(p.isHome('Havermout'),false);
});
test('Beschadigde en kwaadaardige voorraaddata worden afgekeurd',()=>{
 const p=create(storage());
 const bad=p.get();bad[0].name='<script>alert(1)</script>';assert.throws(()=>p.validate(bad));
 const duplicate=p.get();duplicate.push({...duplicate[0]});assert.throws(()=>p.validate(duplicate));
 const proto=p.get();proto[0]={id:'__proto__',name:'__proto__',have:true,group:'Zelf toegevoegd'};
 assert.throws(()=>p.validate(proto));
});
test('Onleesbare opslag levert veilig de beginvoorraad',()=>{
 const store=storage();store.setItem('mijn-kookboek-voorraad','geen json');
 assert.equal(create(store).get().length,36);
});
function appBrowser(){
 const entries=new Map(),store=storage();
 function el(id){
  if(entries.has(id))return entries.get(id);
  let markup='',children=new Map();
  const x={
   id,hidden:false,checked:false,value:'',textContent:'',dataset:{},style:{},
   classList:{add(){},remove(){},toggle(){}},
   add(){},addEventListener(type,fn){this['on'+type]=fn;},setAttribute(){},removeAttribute(){},
   contains(y){return y===this;},focus(){},scrollIntoView(){},
   querySelectorAll(selector){
    if(id!=='basket'&&id!=='detail')return [];
    if(children.has(selector))return children.get(selector);
    const patterns={
     '[data-item]':[/data-item="([^"]+)"/g,'item'],
     '[data-house]':[/data-house="([^"]+)"/g,'house'],
     '[data-basket-item]':[/data-basket-item="([^"]+)"/g,'basketItem'],
     '[data-extra-remove]':[/data-extra-remove="([^"]+)"/g,'extraRemove'],
     '[data-pantry-id]':[/data-pantry-id="([^"]+)"/g,'pantryId'],
     '[data-pantry-remove]':[/data-pantry-remove="([^"]+)"/g,'pantryRemove']
    };
    const v=patterns[selector];if(!v)return [];
    const controls=[...markup.matchAll(v[0])].map(m=>({
     dataset:{[v[1]]:m[1]},checked:!!m[0].includes(' checked'),
     onclick:null,onchange:null
    }));
    children.set(selector,controls);
    return controls;
   }
  };
  Object.defineProperty(x,'innerHTML',{get:()=>markup,set:v=>{markup=String(v);children=new Map()}});
  entries.set(id,x);return x;
 }
 const document={
  getElementById:el,querySelectorAll:()=>[],querySelector:()=>el('none'),addEventListener(type,fn){this['on'+type]=fn;},
  title:'',visibilityState:'visible',
  body:{classList:{add(){},remove(){}},appendChild(){}},
  createElement:()=>({click(){},remove(){}})
 };
 const location={hash:'',href:''},clipboard=[],shared=[],navigator={onLine:true,clipboard:{writeText:async text=>clipboard.push(text)},share:async data=>shared.push(data.text)};
 const window={CookbookData:require('../account-data.js'),CookbookNutrition:require('../nutrition-entries.js'),CookbookScaling:require('../recipe-scaling.js'),CookbookSearch:require('../recipe-search.js'),CookbookBasket:require('../recipe-basket.js'),CookbookMode:require('../recipe-cook-mode.js'),location,navigator,CookbookPantry,isSecureContext:false,matchMedia:()=>({matches:false}),
  addEventListener(){},confirm:()=>true,scrollTo(){},print(){}};
 const script=new Function('document','window','navigator','localStorage','location','fetch','Option','setInterval','clearInterval','queueMicrotask','setTimeout',
  code+'\nreturn {refreshRecipeCollection,route,renderBasket,basketItems,isAlreadyHome,backupData,validBackup,getBasket:()=>basket,pantry,commitBasketState,commitBasketDemand,applyRecipeUpdate,isBasketChecked};');
 const api=script(document,window,navigator,store,location,async()=>({ok:true,json:async()=>recipes}),
  function Option(t,v){this.text=t;this.value=v;},()=>0,()=>{},cb=>cb(),()=>0);
 return {api,el,store,location,clipboard,shared,navigator,document,window,
  async ready(){await api.refreshRecipeCollection();},
  add(id){
   location.hash='#recept/'+id;api.route();el('addBasket').onclick();
   location.hash='#boodschappenlijst';api.route();
  },
  row(name){return api.basketItems().find(x=>x.name===name)}
 };
}
test('Boodschappenlijst herkent olie uit standaardvoorraad',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const olive=b.row('Olijfolie'),basil=b.row('Verse basilicum');
 assert.ok(olive);assert.ok(basil);
 assert.equal(b.api.isAlreadyHome(olive),true);
 assert.equal(b.api.isAlreadyHome(basil),false);
 assert.match(b.el('basket').innerHTML,/Mijn standaardvoorraad/);
 assert.match(b.el('basket').innerHTML,/Standaardvoorraad · controleer hoeveelheid/);
});
test('Receptnamen voor rijst en pasta worden genormaliseerd',async()=>{
 const b=appBrowser();await b.ready();b.add('piripiri');
 const rice=b.api.basketItems().find(x=>x.pantryId==='rijst');
 assert.ok(rice);assert.equal(b.api.isAlreadyHome(rice),true);
 b.add('pasta-rundergehakt-groenten');
 const pasta=b.api.basketItems().find(x=>x.pantryId==='pasta');
 assert.ok(pasta);assert.equal(b.api.isAlreadyHome(pasta),true);
});
test('Toch kopen is een expliciete uitzondering op standaardvoorraad',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const before=b.row('Olijfolie');
 const control=b.el('basket').querySelectorAll('[data-house]').find(x=>x.dataset.house===before.key);
 assert.ok(control);control.onclick();
 assert.equal(b.api.isAlreadyHome(b.row('Olijfolie')),false);
 assert.equal(JSON.parse(b.store.getItem('mijn-kookboek-boodschappenchecks'))['al-in-huis:'+before.key],false);
});
test('Voorraad aanpassen wist eerdere uitzondering en verplaatst producten automatisch',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const row=b.row('Olijfolie');
 b.el('basket').querySelectorAll('[data-house]').find(x=>x.dataset.house===row.key).onclick();
 assert.equal(b.api.isAlreadyHome(row),false);
 let input=b.el('basket').querySelectorAll('[data-pantry-id]').find(x=>x.dataset.pantryId==='olijfolie');
 input.checked=false;input.onchange();
 assert.equal(b.api.isAlreadyHome(b.row('Olijfolie')),false);
 input=b.el('basket').querySelectorAll('[data-pantry-id]').find(x=>x.dataset.pantryId==='olijfolie');
 input.checked=true;input.onchange();
 assert.equal(b.api.isAlreadyHome(b.row('Olijfolie')),true);
});
test('Boodschappen voor gekochte kruidenboter blijven los van eigen voorraad',async()=>{
 const b=appBrowser();await b.ready();b.add('gevuld-kruidenboterstokbrood-kaas-oregano');
 const entry=b.api.getBasket()['gevuld-kruidenboterstokbrood-kaas-oregano:klassiek'];
 entry.componentModes={'1':'buy'};
 b.api.renderBasket();
 assert.ok(b.row('Kruidenboter (kant-en-klaar)'));
 assert.equal(b.api.isAlreadyHome(b.row('Kruidenboter (kant-en-klaar)')),false);
});
test('Nieuwe back-up bevat voorraad en oude back-up behoudt bestaande voorraad',async()=>{
 const b=appBrowser();await b.ready();const data=b.api.backupData();
 assert.equal(data.pantry.length,36);
 const valid={app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data};
 const parsed=b.api.validBackup(valid);
 assert.equal(parsed.data.pantry.length,36);
 const old={...data};delete old.pantry;
 const legacy=b.api.validBackup({...valid,data:old});
 assert.equal(legacy.data.pantry,null);
});
test('Bewerkte voorraad wordt veilig uit nieuwe back-up gelezen',async()=>{
 const b=appBrowser();await b.ready();
 const data=b.api.backupData();data.pantry[0].have=false;
 const parsed=b.api.validBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data});
 assert.equal(parsed.data.pantry[0].have,false);
 data.pantry[0].id='ander-product';
 assert.throws(()=>b.api.validBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data}));
});


test('Oude voorraad-ID blijft geldig en nieuwe alias herkent dezelfde voorraad',()=>{
 const store=storage();
 const old=[{id:'verse knoflook',name:'Verse knoflook',group:'Zelf toegevoegd',have:true},{id:'verse platte peterselie',name:'Verse platte peterselie',group:'Zelf toegevoegd',have:false}];
 store.setItem('mijn-kookboek-voorraad',JSON.stringify(old));
 const p=CookbookPantry.create(store,'mijn-kookboek-voorraad',CookbookPantry.canonical);
 assert.deepEqual(p.get(),old);
 assert.equal(p.isHome('Knoflook'),true);
 assert.equal(p.isHome('Verse peterselie'),false);
 p.add('Knoflook');assert.equal(p.get().length,2);
 assert.equal(p.set('verse knoflook',false),true);assert.equal(p.isHome('Knoflook'),false);
 assert.equal(p.isHome('Gedroogde peterselie'),false);
});
test('Tegenstrijdige oude aliasvoorraad leidt niet ongemerkt tot in huis',()=>{
 const store=storage();
 const old=[{id:'verse knoflook',name:'Verse knoflook',group:'Zelf toegevoegd',have:true},{id:'knoflook',name:'Knoflook',group:'Zelf toegevoegd',have:false}];
 store.setItem('mijn-kookboek-voorraad',JSON.stringify(old));
 const p=CookbookPantry.create(store,'mijn-kookboek-voorraad',CookbookPantry.canonical);
 assert.equal(p.isHome('knoflook'),false);
 p.set('verse knoflook',true);assert.ok(p.get().every(x=>x.have));
});

test('Boodschappen UX: losse boodschappen zonder recepten, kopiëren, delen en back-up',async()=>{
 const b=appBrowser();await b.ready();
 b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='Tandpasta';
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 assert.match(b.el('basket').innerHTML,/Extra boodschappen/);
 assert.match(b.el('basket').innerHTML,/Tandpasta/);
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Tandpasta'],false);
 const valid=b.api.validBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:b.api.backupData()});
 assert.equal(valid.data.basketChecks['extra-boodschap:Tandpasta'],false);
 await b.el('copyBasket').onclick();
 assert.equal(b.clipboard.at(-1),'EXTRA BOODSCHAPPEN\nTandpasta');
 await b.el('shareBasket').onclick();
 assert.equal(b.shared.at(-1),b.clipboard.at(-1));
 b.el('basketExtra').value=' TANDPASTA ';
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 assert.equal(Object.keys(b.api.backupData().basketChecks).filter(k=>k.startsWith('extra-boodschap:')).length,1);
 assert.match(b.el('basket').innerHTML,/basket-unified/);
 assert.doesNotMatch(b.el('basket').innerHTML,/id="basketShop"/);
 const [check]=b.el('basket').querySelectorAll('[data-basket-item]');
 check.checked=true;check.onchange();
 assert.match(b.el('basket').innerHTML,/id="basketDonePanel"/);
 assert.match(b.el('basket').innerHTML,/id="copyBasket" type="button" disabled/);
 await b.el('copyBasket').onclick();
 assert.equal(b.clipboard.length,1);
 const [checked]=b.el('basket').querySelectorAll('[data-basket-item]');
 checked.checked=false;checked.onchange();
 b.el('clearBasket').onclick();
 assert.deepEqual(Object.keys(b.api.backupData().basketChecks).filter(k=>k!=='boodschappen-voorkeuren'),[]);
 b.el('undoBasket').onclick();
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Tandpasta'],false);
 const [remove]=b.el('basket').querySelectorAll('[data-extra-remove]');
 remove.onclick();
 assert.deepEqual(Object.keys(b.api.backupData().basketChecks).filter(k=>k!=='boodschappen-voorkeuren'),[]);
 b.el('undoBasketRemoval').onclick();
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Tandpasta'],false);
});
test('Boodschappen UX: recept en losse boodschappen delen één export, zonder voorraad',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 b.el('basketExtra').value='Tandpasta';
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 await b.el('copyBasket').onclick();
 const text=b.clipboard.at(-1);
 assert.match(text,/GROENTE EN FRUIT/);
 assert.match(text,/EXTRA BOODSCHAPPEN\nTandpasta/);
 assert.doesNotMatch(text,/Olijfolie/i);
 assert.doesNotMatch(text,/\([^)]*nodig\)/);
});
test('Boodschappen UX: winkelafdelingen en compacte hoeveelheden',()=>{
 const basket=require('../recipe-basket.js');
 assert.equal(basket.department({pantryId:'paprikapoeder'}),'Voorraad en overige');
 assert.equal(basket.department({pantryId:'paprika'}),'Groente en fruit');
 assert.equal(basket.department({pantryId:'kipfilet'}),'Vlees en vis');
 assert.equal(basket.department({pantryId:'volle melk'}),'Zuivel en eieren');
 assert.equal(basket.department({pantryId:'roomboterbladerdeeg (diepvries)'}),'Diepvries');
 assert.equal(basket.compactAmount('ca. 2 stuks (250 g nodig)'),'ca. 2 stuks');
 assert.equal(basket.compactAmount('1 potje (3 tl nodig)'),'1 potje');
 assert.equal(basket.compactAmount('300 g'),'300 g');
 assert.equal(basket.manualKey('',{}),null);
 assert.equal(basket.manualKey('a'.repeat(121),{}),null);
});

test('Boodschappenmotor: herkenbare toevoegingen delen de receptberekening en export',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const original=b.api.basketItems().find(x=>x.pantryId==='tomaat');
 assert.ok(original);
 const add=text=>{b.el('basketExtra').value=text;b.el('basketExtraForm').onsubmit({preventDefault(){}});};
 add('2 tomaten');
 const row=b.api.basketItems().find(x=>x.pantryId==='tomaat');
 assert.equal(row.qty,original.qty+2);assert.equal(row.manualQty,2);
 assert.equal(row.recipeQty,original.qty);
 add('500 ml melk');add('1 liter melk');
 const milk=b.api.basketItems().filter(x=>x.pantryId==='melk');
 assert.equal(milk.length,1);assert.equal(milk[0].qty,1500);
 assert.equal(milk[0].manualSources.length,2);
 await b.el('copyBasket').onclick();
 assert.match(b.clipboard.at(-1),/Melk — 2 pakken/);
 assert.doesNotMatch(b.clipboard.at(-1),/500 ml melk/);
 assert.match(b.el('basket').innerHTML,/Handmatig toegevoegd/);
});
test('Boodschappenmotor: extra standaardvoorraad is een expliciete koopwens',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const previous=b.row('Olijfolie');assert.equal(b.api.isAlreadyHome(previous),true);
 b.el('basketExtra').value='500 ml olijfolie';
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 const row=b.row('Olijfolie');assert.equal(row.manualQty,500);
 assert.equal(b.api.isAlreadyHome(row),false);
 await b.el('copyBasket').onclick();
 assert.match(b.clipboard.at(-1),/Olijfolie — 1 fles/);
});
test('Boodschappenmotor: voorraadcorrectie groeit mee, vaste koophoeveelheid niet',()=>{
 const B=require('../recipe-basket.js');
 const row={key:'winkel:ui',base:'pieces',type:'pieces',qty:4,recipeQty:4,manualQty:0,numeric:true,grams:0,recipeNeeds:new Map()};
 const key=B.adjustmentKey(row);
 const partial={[key]:{unit:'stuks',stock:1}};
 assert.equal(B.purchaseRow(row,partial).purchaseQty,3);
 assert.equal(B.purchaseRow({...row,qty:6,recipeQty:6},partial).purchaseQty,5);
 assert.equal(B.purchaseRow({...row,qty:6,recipeQty:6},{[key]:{unit:'stuks',stock:1,fixed:2}}).purchaseQty,2);
 assert.equal(B.purchaseRow({...row,qty:5,manualQty:1},{},true).purchaseQty,1);
 assert.equal(B.purchaseRow(row,{[key]:{unit:'g',stock:1}}).purchaseQty,4);
 assert.equal(B.purchaseRow(row,{[key]:{unit:'stuks',stock:10}}).purchaseQty,0);
});
test('Boodschappenmotor: onzekere tekst blijft apart en productidentiteit blijft specifiek',()=>{
 const B=require('../recipe-basket.js'),I=require('../ingredients.js');
 assert.equal(B.parseManual('Tandpasta'),null);
 assert.equal(B.parseManual('een handje uien'),null);
 assert.equal(B.parseManual('2 onbekende artikelen'),null);
 assert.equal(B.parseManual('1/0 ui'),null);
 assert.equal(B.parseManual('½ paprika').qty,.5);
 assert.equal(B.parseManual('1,5 liter melk').qty,1.5);
 const key=s=>{const i=B.parseManual(s);return I.shopKey(I.profile(i),i);};
 assert.notEqual(key('200 g kipfilet'),key('200 g kipdijfilet'));
 assert.notEqual(key('10 g verse basilicum'),key('10 g gedroogde basilicum'));
});
test('Boodschappenmotor: account en back-up valideren alleen begrensde correcties',async()=>{
 const b=appBrowser();await b.ready();const data=b.api.backupData();
 const key='koop-aanpassing:winkel:ui';
 data.basketChecks[key]={unit:'stuks',stock:1,fixed:2};
 const payload={app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data};
 assert.deepEqual(b.api.validBackup(payload).data.basketChecks[key],data.basketChecks[key]);
 for(const value of [{unit:'stuks',stock:-1},{unit:'stuks',stock:1,extra:true},{unit:'stuks',fixed:Infinity},true]){
  data.basketChecks[key]=value;assert.throws(()=>b.api.validBackup(payload));
 }
});

test('Boodschappen UX: losse boodschap tijdelijk in huis en terug',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='Tandpasta';b.el('basketExtraForm').onsubmit({preventDefault(){}});
 let [house]=b.el('basket').querySelectorAll('[data-house]');house.onclick();
 assert.equal(b.api.backupData().basketChecks['al-in-huis:extra-boodschap:Tandpasta'],true);
 assert.match(b.el('basket').innerHTML,/id="basketHomePanel"/);
 await b.el('copyBasket').onclick();assert.equal(b.clipboard.length,0);
 [house]=b.el('basket').querySelectorAll('[data-house]');house.onclick();
 await b.el('copyBasket').onclick();assert.equal(b.clipboard.at(-1),'EXTRA BOODSCHAPPEN\nTandpasta');
});
test('Boodschappen UX: ongedaan maken overschrijft geen latere wijzigingen',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 const add=value=>{b.el('basketExtra').value=value;b.el('basketExtraForm').onsubmit({preventDefault(){}});};
 add('Tandpasta');b.el('basket').querySelectorAll('[data-extra-remove]')[0].onclick();
 const oldUndo=b.el('undoBasketRemoval').onclick;
 add('Toiletpapier');oldUndo();
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Toiletpapier'],false);
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Tandpasta'],undefined);
});

test('Boodschappen verzamelen: bulk, historie en winkelvoorkeuren blijven bewaard',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='2 tomaten\n500 ml melk\nTandpasta\n2 tomaten';
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 const B=require('../recipe-basket.js'),checks=b.api.backupData().basketChecks;
 assert.equal(B.manualRows(checks).length,3);
 assert.equal(B.preferences(checks).history.length,3);
 assert.equal(b.api.basketItems().find(x=>x.pantryId==='tomaat').manualQty,2);
 await b.el('copyBasket').onclick();
 assert.match(b.clipboard.at(-1),/GROENTE EN FRUIT/);
 assert.match(b.clipboard.at(-1),/ZUIVEL EN EIEREN/);
 b.el('clearBasket').onclick();
 const cleared=b.api.backupData().basketChecks;
 assert.equal(B.manualRows(cleared).length,0);
 assert.equal(B.preferences(cleared).history.length,3);
 assert.ok(B.suggestions('',cleared).includes('2 tomaten'));
 assert.deepEqual(b.api.validBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:b.api.backupData()}).data.basketChecks,cleared);
 b.el('undoBasket').onclick();
 assert.equal(B.manualRows(b.api.backupData().basketChecks).length,3);
});
test('Boodschappen verzamelen: veilige bulk en lokale suggesties',()=>{
 const B=require('../recipe-basket.js');
 assert.deepEqual(B.bulkLines('GROENTE EN FRUIT\n- Tomaat — 2 stuks\n[ ] Tandpasta').lines,['2 stuks Tomaat','Tandpasta']);
 assert.ok(B.bulkLines('melk\n'+'a'.repeat(121)).error);
 assert.ok(B.bulkLines(Array(51).fill('melk').join('\n')).error);
 assert.ok(B.suggestions('200 g kip',{}).some(s=>s==='200 g kipfilet'));
 assert.equal(B.department({manual:true,name:'melk'}),'Zuivel en eieren');
 assert.equal(B.department({manual:true,name:'5 bananen'}),'Groente en fruit');
 assert.equal(B.department({manual:true,name:'Tandpasta'}),'Extra boodschappen');
});
test('Boodschappen verzamelen: categoriecorrectie en winkelvolgorde gelden ook voor export',()=>{
 const B=require('../recipe-basket.js');
 const rows=[{manual:true,name:'Tandpasta'},{manual:true,name:'5 bananen'}];
 const p=B.preferences({});
 const changed={...p,categories:{[B.categoryIdentity(rows[0])]:'Voorraad en overige'}};
 let order=changed;
 for(let i=0;i<5;i++)order=B.moveDepartment(order,'Voorraad en overige',-1);
 assert.equal(B.grouped(rows,order)[0].name,'Voorraad en overige');
 assert.equal(B.exportList(rows,()=>'',()=>false,order),'VOORRAAD EN OVERIGE\nTandpasta\n\nGROENTE EN FRUIT\n5 bananen');
});
test('Boodschappen verzamelen: ongeldige invoer maakt geen halve lijst',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='Tandpasta\n'+'a'.repeat(121);
 b.el('basketExtraForm').onsubmit({preventDefault(){}});
 assert.deepEqual(b.api.backupData().basketChecks,{});
});

test('Boodschappen export: formaat blijft behouden, alleen open boodschappen, nieuwe lijst is expliciet',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='Tandpasta\n2 tomaten';b.el('basketExtraForm').onsubmit({preventDefault(){}});
 b.el('basketExportFormat').value='plain';b.el('basketExportFormat').onchange();
 await b.el('copyBasket').onclick();
 assert.equal(b.clipboard.at(-1),'Tomaat — 2 stuks\nTandpasta');
 assert.equal(b.el('basketNewAfterExport').hidden,false);
 const B=require('../recipe-basket.js');
 assert.equal(B.manualRows(b.api.backupData().basketChecks).length,2);
 const snapshot=b.api.backupData();
 assert.equal(b.api.validBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:snapshot}).data.basketChecks[B.prefsKey].exportFormat,'plain');
 b.el('basketNewAfterExport').onclick();
 assert.equal(B.manualRows(b.api.backupData().basketChecks).length,0);
 assert.equal(B.preferences(b.api.backupData().basketChecks).exportFormat,'plain');
 b.el('undoBasket').onclick();
 assert.equal(B.manualRows(b.api.backupData().basketChecks).length,2);
});
test('Boodschappen export: oudere voorkeuren en nieuwe formaatvalidatie',async()=>{
 const b=appBrowser();await b.ready();const B=require('../recipe-basket.js'),data=b.api.backupData();
 const old={history:[],order:[...B.departments],categories:{}};
 data.basketChecks[B.prefsKey]=old;
 const backup={app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data};
 assert.equal(B.preferences(b.api.validBackup(backup).data.basketChecks).exportFormat,'categories');
 data.basketChecks[B.prefsKey]={...old,exportFormat:'unknown'};
 assert.throws(()=>b.api.validBackup(backup));
 const rows=[{manual:true,name:'Tandpasta'},{manual:true,name:'5 bananen'},{manual:true,name:'Melk'}];
 assert.equal(B.exportList(rows,()=>'',r=>r.name==='Melk',{...B.preferences({}),exportFormat:'plain'}),'5 bananen\nTandpasta');
});
test('Boodschappen export: geweigerd klembord en geannuleerd delen wissen niets',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 b.el('basketExtra').value='Tandpasta';b.el('basketExtraForm').onsubmit({preventDefault(){}});
 b.navigator.clipboard.writeText=async()=>{throw Error('denied')};
 b.navigator.share=async()=>{const e=Error('cancel');e.name='AbortError';throw e};
 await b.el('shareBasket').onclick();
 await b.el('copyBasket').onclick();
 assert.match(b.el('basketExportStatus').textContent,/Automatisch kopiëren niet beschikbaar/);
 assert.equal(b.el('basketExportPreview').value,'EXTRA BOODSCHAPPEN\nTandpasta');
 assert.equal(b.api.backupData().basketChecks['extra-boodschap:Tandpasta'],false);
});
test('Boodschappen export: schermbeveiliging alleen op de lijst en release bij navigatie',async()=>{
 const b=appBrowser();await b.ready();b.location.hash='#boodschappenlijst';b.api.route();
 let released=0,requested=0;
 b.navigator.wakeLock={request:async()=>{requested++;return {release:async()=>{released++},addEventListener(){}}}};
 await b.el('basketStayAwake').onclick();
 assert.equal(requested,1);
 assert.match(b.el('basketWakeStatus').textContent,/Scherm blijft actief/);
 b.location.hash='';b.api.route();await Promise.resolve();
 assert.equal(released,1);
 b.location.hash='#boodschappenlijst';b.api.route();
 await b.el('basketStayAwake').onclick();
 assert.equal(requested,2);
 await b.el('basketStayAwake').onclick();await Promise.resolve();
 assert.equal(released,2);
});

test('Boodschappen keten: één mutatie levert meteen de actuele accountmomentopname',async()=>{
 const b=appBrowser();await b.ready();const snapshots=[];
 b.window.CookbookPersonalCloud={enabled:true,changed(){snapshots.push(JSON.parse(JSON.stringify(b.api.backupData())));}};
 b.add('bruschetta');
 assert.equal(snapshots.length,1);
 assert.equal(snapshots[0].basket['bruschetta:klassiek'].servings,recipes.find(r=>r.id==='bruschetta').servings);
 b.el('basketExtra').value='2 tomaten';b.el('basketExtraForm').onsubmit({preventDefault(){}});
 assert.equal(snapshots.length,2);
 assert.equal(snapshots.at(-1).basketChecks['extra-boodschap:2 tomaten'],false);
 b.el('basketExportFormat').value='plain';b.el('basketExportFormat').onchange();
 assert.equal(snapshots.length,3);
 assert.equal(snapshots.at(-1).basketChecks['boodschappen-voorkeuren'].exportFormat,'plain');
 b.el('clearBasket').onclick();
 assert.equal(snapshots.length,4);
 assert.deepEqual(snapshots.at(-1).basket,{});
 assert.equal(snapshots.at(-1).basketChecks['extra-boodschap:2 tomaten'],undefined);
 b.el('undoBasket').onclick();
 assert.equal(snapshots.length,5);
 assert.equal(snapshots.at(-1).basket['bruschetta:klassiek'].servings,recipes.find(r=>r.id==='bruschetta').servings);
 assert.equal(snapshots.at(-1).basketChecks['extra-boodschap:2 tomaten'],false);
});
test('Boodschappen keten: tweede opslagstap faalt, volledige mutatie wordt teruggedraaid',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 b.el('basketExtra').value='2 tomaten';b.el('basketExtraForm').onsubmit({preventDefault(){}});
 const before=JSON.parse(JSON.stringify(b.api.backupData()));
 const oldBasket=b.store.getItem('mijn-kookboek-boodschappen'),oldChecks=b.store.getItem('mijn-kookboek-boodschappenchecks');
 let notices=0,failed=false;
 b.window.CookbookPersonalCloud={enabled:true,changed(){notices++;}};
 const set=b.store.setItem;
 b.store.setItem=(key,value)=>{
  if(key==='mijn-kookboek-boodschappenchecks'&&!failed){failed=true;throw Error('test quota');}
  set(key,value);
 };
 assert.equal(b.api.commitBasketState({},{}),false);
 assert.equal(failed,true);
 assert.equal(notices,0);
 assert.deepEqual(b.api.backupData(),before);
 assert.equal(b.store.getItem('mijn-kookboek-boodschappen'),oldBasket);
 assert.equal(b.store.getItem('mijn-kookboek-boodschappenchecks'),oldChecks);
});
test('Boodschappen keten: receptvoorraad terugzetten heropent eerder afgevinkte koopvraag',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const recipe=recipes.find(r=>r.id==='bruschetta'),items=[...recipe.ingredients,...(recipe.herbs||[])];
 const idx=items.findIndex(i=>/tomat|tomaat/i.test(i.name));
 assert.ok(idx>=0);
 const B=require('../recipe-basket.js'),S=require('../recipe-scaling.js'),key='bruschetta:klassiek';
 const row=b.api.basketItems().find(r=>r.pantryId==='tomaat');assert.ok(row);
 assert.equal(b.api.commitBasketState(b.api.getBasket(),{[row.key]:true}),true);
 const confirmed=B.setIngredientCheck(items,b.api.getBasket()[key].servings/recipe.servings,undefined,idx,true,S.ingredientQty);
 assert.equal(b.api.commitBasketDemand(b.api.getBasket(),b.api.backupData().basketChecks,{[key]:confirmed}),true);
 const undone=B.setIngredientCheck(items,b.api.getBasket()[key].servings/recipe.servings,confirmed,idx,false,S.ingredientQty);
 assert.equal(b.api.commitBasketDemand(b.api.getBasket(),b.api.backupData().basketChecks,{[key]:undone}),true);
 assert.equal(b.api.isBasketChecked(b.api.basketItems().find(r=>r.pantryId==='tomaat')),false);
});
test('Boodschappen keten: receptupdate verhoogt behoefte zonder handmatige voorraadcorrectie te verliezen',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const B=require('../recipe-basket.js'),row=b.api.basketItems().find(r=>r.pantryId==='tomaat');
 const key=B.adjustmentKey(row),adjustment={unit:B.adjustmentUnit(row),stock:1};
 assert.equal(b.api.commitBasketState(b.api.getBasket(),{[row.key]:true,[key]:adjustment}),true);
 const next=JSON.parse(JSON.stringify(recipes)),recipe=next.find(r=>r.id==='bruschetta');
 const ingredient=recipe.ingredients.find(i=>/tomat|tomaat/i.test(i.name));
 ingredient.qty*=2;
 assert.equal(b.api.applyRecipeUpdate(next,JSON.stringify(next)),true);
 assert.equal(b.api.isBasketChecked(b.api.basketItems().find(r=>r.pantryId==='tomaat')),false);
 assert.deepEqual(b.api.backupData().basketChecks[key],adjustment);
});

test('Boodschappen keten: voorraad en lijstuitzondering worden samen opgeslagen of samen teruggedraaid',async()=>{
 const b=appBrowser();await b.ready();b.add('bruschetta');
 const row=b.row('Olijfolie'),key='al-in-huis:'+row.key;
 assert.equal(b.api.commitBasketState(b.api.getBasket(),{[key]:false}),true);
 assert.equal(b.api.isAlreadyHome(row),false);
 const before=JSON.parse(JSON.stringify(b.api.backupData())),snapshots=[];
 b.window.CookbookPersonalCloud={enabled:true,changed(){snapshots.push(JSON.parse(JSON.stringify(b.api.backupData())));}};
 const set=b.store.setItem;let fail=true;
 b.store.setItem=(k,v)=>{if(k==='mijn-kookboek-boodschappenchecks'&&fail){fail=false;throw Error('test quota');}set(k,v);};
 assert.equal(b.api.pantry.set('olijfolie',false),false);
 assert.deepEqual(b.api.backupData(),before);assert.equal(snapshots.length,0);
 assert.equal(b.api.pantry.set('olijfolie',true),true);
 assert.equal(b.api.isAlreadyHome(row),true);
 assert.equal(snapshots.length,1);assert.equal(snapshots[0].basketChecks[key],undefined);
 assert.ok(snapshots[0].pantry.find(x=>x.id==='olijfolie').have);
});
