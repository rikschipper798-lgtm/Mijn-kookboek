'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {validateRecipes}=require('../scripts/validate-recipes.cjs');
const root=path.resolve(__dirname,'..');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'recepten.json'),'utf8'));
const clone=()=>JSON.parse(JSON.stringify(catalog));
const check=(data)=>validateRecipes(data,{rootDir:root});
function rejects(name,change,expected){
 test(name,()=>{
  const data=clone();
  change(data);
  assert.match(check(data).errors.join('\n'),expected);
 });
}
test('Actuele kookboekcollectie bevat geen blokkerende fouten',()=>{
 const result=check(catalog);
 assert.deepEqual(result.errors,[]);
 assert.equal(result.stats.recipes,catalog.length);
 assert.ok(result.stats.variants>=2);
});
test('Afbeeldingen bestaan of ontbreken met een expliciete toelichting',()=>{
 const result=check(catalog);
 const entries=catalog; // Varianten mogen de afbeelding van hun hoofdrecept erven.
 const withImage=entries.filter(entry=>typeof entry.image==='string');
 assert.ok(result.stats.images>=withImage.length);
 assert.ok(entries.every(entry=>typeof entry.image==='string'||(entry.image===null&&typeof entry.imageNote==='string'&&entry.imageNote.trim().length>0)));
 assert.equal(result.errors.filter(x=>x.includes('.image')).length,0);
});
test('Los ingrediënt zonder stapverwijzing is waarschuwing',()=>{
 const data=clone();
 const name='Chilivlokken';
 const index=data[0].ingredients.length;
 data[0].ingredients.push({name,qty:null,unit:'naar smaak',group:'Testgroep'});
 const result=check(data);
 assert.deepEqual(result.errors,[]);
 assert.ok(result.warnings.some(x=>x.includes(name+' niet gekoppeld aan een stap')));
 data[0].steps[0].ingredientIndices.push(index);
 assert.ok(!check(data).warnings.some(x=>x.includes(name)));
});
test('Null is toegestaan bij kruiden naar smaak',()=>{
 const data=clone();
 data[0].ingredients.push({name:'Extra zout',qty:null,unit:'naar smaak',group:'Kruiden'});
 assert.equal(check(data).errors.length,0);
});
test('Tips ondersteunen tekst en een lijst',()=>{
 const data=clone();
 data[0].tips=['Kruid de kip goed.'];
 assert.equal(check(data).errors.length,0);
});
rejects('Dubbele recept-ID wordt afgekeurd',data=>data.push({...data[0],id:data[1].id}),/dubbele ID/);
rejects('Alias die een ander recept overschrijft wordt afgekeurd',data=>{data[0].aliases=[data[1].id];},/dubbele ID/);
rejects('Lege titel wordt afgekeurd',data=>{data[0].title='';},/verplicht niet-leeg/);
rejects('Ongeldige datum wordt afgekeurd',data=>{data[0].date='2026-02-31';},/ongeldige datum/);
rejects('Ontbrekende voedingswaarden worden afgekeurd',data=>{delete data[0].nutrition;},/voedingswaarden per portie ontbreken/);
rejects('Null voedingswaarden zonder reden worden afgekeurd',data=>{data[0].nutrition=null;delete data[0].nutritionNote;},/voedingswaarden per portie ontbreken/);
rejects('Null afbeelding zonder reden wordt afgekeurd',data=>{data[0].image=null;delete data[0].imageNote;},/afbeelding ontbreekt/);
test('Bewust niet beschikbare foto en voedingswaarden vereisen een expliciete reden',()=>{
 const data=clone();
 data[0].image=null;data[0].imageNote='Nog geen passende foto beschikbaar.';
 data[0].nutrition=null;data[0].nutritionNote='Niet berekend: merk en portie zijn onbekend.';
 assert.deepEqual(check(data).errors,[]);
 assert.equal(check(data).stats.images,check(catalog).stats.images-1);
});
rejects('Een negatieve voedingswaarde wordt afgekeurd',data=>{data[0].nutrition.proteinG=-5;},/voedingswaarde moet een niet-negatief getal zijn/);
rejects('Elke variant moet eigen voedingswaarden hebben',data=>{
 const r=data.find(x=>x.variants?.length);delete r.variants[0].nutrition;
},/voedingswaarden per portie ontbreken/);
rejects('Negatieve hoeveelheid wordt afgekeurd',data=>{data[0].ingredients[0].qty=-1;},/positief getal/);
rejects('Onbekende eenheid wordt afgekeurd',data=>{data[0].ingredients[0].unit='bananen';},/onbekende eenheid/);
rejects('Null met standaardmaat wordt afgekeurd',data=>{data[0].ingredients[0].qty=null;},/null alleen/);
rejects('Onbestaande afbeelding wordt afgekeurd',data=>{data[0].image='images/niet-bestaand.webp';},/afbeelding bestaat niet/);
rejects('Onveilig afbeeldingspad wordt afgekeurd',data=>{data[0].image='images\/..\/images\/test.webp';},/ongeldig afbeeldingspad/);
rejects('Ingrediëntindex buiten lijst wordt afgekeurd',data=>{data[0].steps[0].ingredientIndices=[999];},/ongeldige ingrediëntindex/);
rejects('Dubbele stapverwijzing wordt afgekeurd',data=>{data[0].steps[0].ingredientIndices=[0,0];},/dubbele ingrediëntverwijzing/);
rejects('Ontbrekende stappen worden afgekeurd',data=>{data[0].steps=[];},/minimaal één bereidingsstap/);
rejects('Te korte totale tijd wordt afgekeurd',data=>{data[0].prep=999;},/totaal korter/);
rejects('Ongeldig marinadeschema wordt afgekeurd',data=>{data.find(r=>r.id==='piripiri').marinateTiming='overlap';},/kies included/);
rejects('Onjuiste rijsverdeling wordt afgekeurd',data=>{data.find(r=>r.id==='stokbrood').minutes=1200;},/rijs- en rusttijden/);
rejects('Onlogische optionele wachttijd wordt afgekeurd',data=>{
 const r=data.find(x=>x.id==='arayes');
 r.optionalWaitMinMinutes=40;r.optionalWaitMaxMinutes=10;
},/maximum kleiner/);
rejects('Dubbele variant-ID wordt afgekeurd',data=>{
 const r=data.find(x=>x.variants);
 r.variants.push(JSON.parse(JSON.stringify(r.variants[0])));
},/dubbele variant-ID/);
rejects('Onjuiste afrondstap voor eieren wordt afgekeurd',data=>{
 data.find(x=>x.id==='chocolade-lavacake-pure-chocolade').ingredients.find(x=>x.scaleRoundTo).qty=3;
},/niet deelbaar/);

test('Bladerdeegplakjes en vastgelegde oorspronkelijke v1-log zijn geldig',()=>{
 const data=clone();
 const saucijzen=data.find(r=>r.id==='klassieke-saucijzenbroodjes');
 assert.equal(saucijzen.ingredients[0].unit,'plakjes');
 assert.equal(saucijzen.variants[0].recipeType,saucijzen.recipeType);
 assert.equal(saucijzen.changeLog[0].version,1);
 assert.deepEqual(check(data).errors,[]);
});
rejects('Oorspronkelijke v1-log moet overeenkomen met opnamedatum',data=>{
 const r=data.find(x=>x.id==='klassieke-saucijzenbroodjes');
 r.changeLog[0].date='2026-11-09';
},/oorspronkelijke v1-opname/);
rejects('Ontbrekende revisie in v1-geschiedenis wordt afgekeurd',data=>{
 const r=data.find(x=>x.id==='klassieke-saucijzenbroodjes');
 r.changeLog.splice(1,1);
},/precies één wijzigingsregel/);



test('Kookkenmerk is verplicht en één korte concrete tekstregel',()=>{
 const data=clone();
 delete data[0].cookingCue;
 assert.match(check(data).errors.join('\n'),/cookingCue/);
 data[0].cookingCue='Kip zelf paneren';
 assert.deepEqual(check(data).errors,[]);
 const r=data.find(x=>x.variants?.length);
 r.variants[0].cookingCue='Saus laten inkoken';
 assert.deepEqual(check(data).errors,[]);
});
test('Ongeldige kookkenmerken worden op hoofdrecept en variant afgekeurd',()=>{
 for(const cue of [null,42,[],{},'', '   ','kort','x'.repeat(61),' Kip zelf paneren','Kip zelf paneren ','Kip\npaneren','<b>Paneren</b>','Kip\tpaneren']){
  const data=clone();data[0].cookingCue=cue;
  assert.match(check(data).errors.join('\n'),/recepten\[0\]\.cookingCue/);
  const variantData=clone();variantData.find(x=>x.variants?.length).variants[0].cookingCue=cue;
  assert.match(check(variantData).errors.join('\n'),/variants\[0\]\.cookingCue/);
 }
});

rejects('Nieuwe onbekende productnaam vereist centrale registratie',data=>{data[0].ingredients[0].name='Onbekend nieuw supermarktproduct';},/registreer product of alias/);

rejects('Variant vereist eigen kookkenmerk',data=>{delete data.find(r=>r.variants).variants[0].cookingCue;},/cookingCue/);
rejects('Voedingswaarden vereisen een portiedefinitie',data=>{delete data[0].nutrition.portionLabel;},/nutrition.portionLabel/);
rejects('Voedingswaarden vereisen een rekenbasis',data=>{delete data[0].nutrition.basis;},/nutrition.basis/);
rejects('Onbekende voedingswaarden vereisen een specifieke reden',data=>{data[0].nutrition=null;data[0].nutritionNote='Voedingswaarden nog niet berekend.';},/voedingswaarden per portie ontbreken/);
rejects('Langere wachttijd vereist tijdstoelichting',data=>{data[0].minutes+=30;delete data[0].timeNote;},/wachttijd zonder toelichting/);

const crispyStep=data=>data.find(r=>r.id==='crispy-chicken-cheese-wraps').steps[1];
rejects('Alternatieve timermethoden vereisen minimaal twee expliciete timers',data=>{crispyStep(data).timers.pop();},/timerAlternatives.*minimaal twee unieke/);
rejects('Alternatieve timermethoden mogen geen dubbele labels hebben',data=>{crispyStep(data).timers[1].label=crispyStep(data).timers[0].label;},/timerAlternatives.*minimaal twee unieke/);
rejects('Alternatieve timerkeuze is een expliciete boolean',data=>{crispyStep(data).timerAlternatives='ja';},/timerAlternatives.*true\/false/);
rejects('Alternatieve timermethode moet een geldige controletijd hebben',data=>{crispyStep(data).timers[1].maxSeconds=30;},/timerAlternatives.*minimaal twee unieke/);

rejects('Actieve tijd kan niet langer zijn dan het hele recept',data=>{
 data[0].activeMinutes=data[0].minutes+1;
},/activeMinutes/);
