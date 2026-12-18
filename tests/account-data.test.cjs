'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../account-data.js'),P=require('../pantry.js');global.CookbookData=D;
const Compare=require('../conflict-review.js');
const store=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
const storage=store(),pantry=P.create(storage,D.STORAGE.pantry,P.canonical);
const personal=()=>D.readPersonal(storage,pantry);
const diary=()=>({goals:{kcal:2000},days:{'2026-11-16':[{id:'lunch',title:'Lunch',nutrition:{kcal:400}}]}});
const validate=x=>{assert.ok(x?.days,'Ongeldig dagboek');return x;};
const joint=()=>({app:'mijn-kookboek-alle-gegevens',version:1,exportedAt:new Date().toISOString(),data:{diary:diary(),personal:personal()}});
test('Gezamenlijke back-up controleert beide onderdelen',()=>{const value=joint();assert.deepEqual(D.parseBackup(value,validate,pantry),value.data);});
test('Ontbrekende of ongeldige onderdelen keuren het gehele bestand af',()=>{
 for(const field of ['diary','personal']){const value=joint();delete value.data[field];assert.throws(()=>D.parseBackup(value,validate,pantry));}
 const value=joint();value.data.personal.notes={x:{rating:8}};assert.throws(()=>D.parseBackup(value,validate,pantry),/notities/);assert.equal(storage.data.size,0);
});
test('Oude losse bestanden herstellen alleen hun eigen onderdeel',()=>{
 assert.deepEqual(D.parseBackup({app:'mijn-kookboek-voedingsdagboek',version:1,data:diary()},validate,pantry),{diary:diary(),personal:undefined});
 const p=personal();assert.deepEqual(D.parseBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:p},validate,pantry),{diary:undefined,personal:p});
 delete p.pantry;assert.deepEqual(D.parseBackup({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:p},validate,pantry,storage).personal.pantry,personal().pantry);
});
test('Voorraad gebruikt dezelfde aliassen op beide pagina’s',()=>{
 assert.equal(P.canonical('Extra vierge olijfolie'),'olijfolie');const value=personal();value.pantry.push({id:'paprika',name:'Rode paprika',group:'Zelf toegevoegd',have:true});assert.equal(D.personal(value,pantry).pantry.at(-1).id,'paprika');
});
test('Opslagfout herstelt alle eerdere writes inclusief hersteljournals',()=>{
 const s=store();s.setItem('diary','old diary');s.setItem('personal','old personal');let writes=0;const original=s.setItem;s.setItem=(k,v)=>{if(++writes===3)throw Error('Quota');original(k,v);};
 assert.throws(()=>D.writeAtomic(s,[{key:'diary',value:'new diary'},{key:'journal',value:'new journal'},{key:'personal',value:'new personal'}]),/Alle oorspronkelijke gegevens zijn teruggezet/);
 assert.equal(s.getItem('diary'),'old diary');assert.equal(s.getItem('personal'),'old personal');assert.equal(s.getItem('journal'),null);
});
test('Mislukte rollback krijgt een expliciete fout',()=>{
 const s=store();s.setItem('a','old');let writes=0;const original=s.setItem;s.setItem=(k,v)=>{if(++writes>=2)throw Error('Storage blocked');original(k,v);};
 assert.throws(()=>D.writeAtomic(s,[{key:'a',value:'new'},{key:'b',value:'new'}]),/volledig terugzetten zijn mislukt/);
});
test('Verschillen tonen toevoegingen, verwijderingen, notities en voedingswaarden',()=>{
 const a=personal(),b=personal();a.favorites=['lokale-favoriet'];b.favorites=['cloud-favoriet'];a.notes={gerecht:{notes:'Meer knoflook',rating:4}};b.notes={gerecht:{notes:'Minder zout',rating:5}};
 const rows=Compare.rows('personal',a,b);assert.equal(rows.length,3);assert.ok(rows.some(r=>r.local===undefined));assert.ok(rows.some(r=>r.cloud===undefined));assert.match(Compare.display(rows.find(r=>r.label.startsWith('Kooknotitie')).local),/Meer knoflook/);
 const x=diary(),y=diary();y.days['2026-11-16'][0].nutrition.kcal=600;const changed=Compare.rows('diary',x,y);assert.equal(changed.length,1);assert.match(changed[0].label,/Lunch/);assert.match(Compare.display(changed[0].cloud),/600/);
});
test('JSON-sleutelvolgorde levert geen schijnverschil op',()=>{assert.equal(D.stable({a:1,b:{x:2,y:3}}),D.stable({b:{y:3,x:2},a:1}));});

test('Nieuwe receptbevestigingen en kookbasis blijven behouden in gezamenlijke back-ups',()=>{
 const value=joint(),p=value.data.personal;
 p.ingredientChecks={old:[0,1],new:{format:2,entries:[{key:'courgette',qty:250},{key:'peper',qty:null}]}};
 p.cookProgress={old:{step:2,done:false},new:{step:2,done:false,basis:'1234567890abcdef'}};
 assert.deepEqual(D.parseBackup(value,validate,pantry).personal,p);
 for(const invalid of [-1,Infinity,'250']){
  const bad=JSON.parse(JSON.stringify(value));bad.data.personal.ingredientChecks.new.entries[0].qty=invalid;
  assert.throws(()=>D.parseBackup(bad,validate,pantry),/ingrediëntstatussen/);
 }
 const dup=JSON.parse(JSON.stringify(value));dup.data.personal.ingredientChecks.new.entries.push(dup.data.personal.ingredientChecks.new.entries[0]);
 assert.throws(()=>D.parseBackup(dup,validate,pantry),/ingrediëntstatussen/);
 p.cookProgress.new.basis='invalid';assert.throws(()=>D.parseBackup(value,validate,pantry),/kookvoortgang/);
});
test('Weekmenu neemt oudere dagen van dezelfde eigenaar mee in account en back-up',()=>{
 const s=store();
 s.key=i=>[...s.data.keys()][i];Object.defineProperty(s,'length',{get:()=>s.data.size});
 const day='2026-12-08',entry={recipe:'klassieke-saucijzenbroodjes:poesta',servings:4};
 s.setItem('mijn-kookboek-weekmenu-'+day+':lokaal',JSON.stringify(entry));
 s.setItem('mijn-kookboek-weekmenu-2026-12-09:iemand-anders',JSON.stringify(entry));
 const data=D.readPersonal(s,pantry);
 assert.deepEqual(data.weekPlan,{[day]:entry});
 const backup=joint();backup.data.personal=data;
 const oldBackup=joint();delete oldBackup.data.personal.weekPlan;
 assert.deepEqual(D.parseBackup(oldBackup,validate,pantry,s).personal.weekPlan,data.weekPlan);
 const restored=D.parseBackup(backup,validate,pantry,s).personal;
 const target=store();D.writeAtomic(target,D.personalWrites(restored));
 assert.deepEqual(D.readPlan(target),data.weekPlan);
 D.writeAtomic(s,D.personalWrites({...data,weekPlan:{}}));
 assert.deepEqual(D.readPlan(s),{});
 for(const plan of [{'2026-02-31':entry},{[day]:{...entry,servings:0}},{[day]:{...entry,recipe:''}}])
  assert.throws(()=>D.personal({...data,weekPlan:plan},pantry),/weekplanning/);
});

test('Planner volgt de gekoppelde eigenaar en lezen schrijft of mengt nooit dagen',()=>{
 const s=store(),day='2026-12-09',entry={recipe:'arayes:klassiek',servings:2},other={recipe:'gyros:klassiek',servings:4};
 s.setItem(D.planKey('lokaal'),JSON.stringify({[day]:entry}));
 s.setItem(D.planKey('oud'),JSON.stringify({[day]:entry}));
 s.setItem(D.planKey('nieuw'),JSON.stringify({[day]:other}));
 const original=global.CookbookPersonalCloud;
 try{
  global.CookbookPersonalCloud={snapshot:()=>({userId:'nieuw',boundUserId:null})};
  assert.deepEqual(D.readPlan(s),{[day]:entry});
  global.CookbookPersonalCloud={snapshot:()=>({userId:'nieuw',boundUserId:'oud'})};
  assert.equal(D.planKey(),D.planKey('oud'));
  assert.deepEqual(D.readPlan(s),{[day]:entry});
  assert.equal(s.data.size,3);
  assert.deepEqual(D.personalWrites({...personal(),weekPlan:{[day]:other}},'nieuw').at(-1),{key:D.planKey('nieuw'),value:JSON.stringify({[day]:other})});
  global.CookbookPersonalCloud={snapshot:()=>({userId:'nieuw',boundUserId:'nieuw'})};
  assert.deepEqual(D.readPlan(s),{[day]:other});
 }finally{if(original===undefined)delete global.CookbookPersonalCloud;else global.CookbookPersonalCloud=original;}
});

test('Weekmenu verplaatsen, wisselen en kopiëren behoudt varianten, porties en overige dagen',()=>{
 const first='2026-12-14',second='2026-12-15',third='2026-12-16',nextWeek='2026-12-21';
 const a={recipe:'klassieke-saucijzenbroodjes:poesta',servings:3},b={recipe:'arayes:klassiek',servings:4},c={recipe:'gyros:klassiek',servings:2};
 const original={[first]:a,[second]:b,[third]:c};
 const copy=D.editPlanDays(original,first,nextWeek,'copy');
 assert.deepEqual(copy,{...original,[nextWeek]:a});assert.notEqual(copy[nextWeek],a);
 assert.deepEqual(D.editPlanDays(original,first,nextWeek,'move'),{[second]:b,[third]:c,[nextWeek]:a});
 assert.deepEqual(D.editPlanDays(original,first,second,'move'),{[first]:b,[second]:a,[third]:c});
 assert.deepEqual(D.editPlanDays(original,first,second,'copy'),{[first]:a,[second]:a,[third]:c});
 assert.deepEqual(original,{[first]:a,[second]:b,[third]:c});
});
test('Weekmenu weigert een ongeldige datum, lege bron, dezelfde dag of onbekende bewerking',()=>{
 const day='2026-12-14',plan={[day]:{recipe:'arayes:klassiek',servings:2}};
 for(const args of [[day,day,'move'],[day,'2026-02-31','copy'],['2026-12-13',day,'move'],[day,'2026-12-15','delete']])
  assert.throws(()=>D.editPlanDays(plan,...args),/geldige dag/);
 assert.equal(Object.keys(plan).length,1);
});
