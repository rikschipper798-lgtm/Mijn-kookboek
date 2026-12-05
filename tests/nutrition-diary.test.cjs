'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../nutrition-diary.js');
const N=require('../nutrition-entries.js');
const catalog=require('../recepten.json');
const nutrition={kcal:500,proteinG:25,carbsG:50,fatG:20,fiberG:null};
const meal=(id,extra={})=>({id,title:'Maaltijd '+id,source:'manual',nutrition:{...nutrition},...extra});
const clone=x=>JSON.parse(JSON.stringify(x));
test('Dagboekvalidatie bewaart oude gegevens en maakt ontbrekende optionele velden aan',()=>{
 const initial=D.newState();initial.days['2026-11-27']=[meal('a')];
 const legacy=clone(initial);delete legacy.weekdayPresets;delete legacy.weekdayApplied;delete legacy.quickMeals;
 assert.deepEqual(D.cleanData(legacy),initial);
 assert.notEqual(D.newState().goals,initial.goals);
 assert.equal(D.diarySize({x:'é🍳'}),Buffer.byteLength(JSON.stringify({x:'é🍳'}),'utf8'));
});
test('Validatie bewaakt doelen, echte datums, grenzen en dubbele standaardgerechten',()=>{
 const s=D.newState();
 for(const kcal of [499,10001,-1])assert.throws(()=>D.cleanData({...s,goals:{...s.goals,kcal}}));
 assert.equal(D.dateValid('2026-02-29'),false);assert.equal(D.dateValid('2028-02-29'),true);
 assert.throws(()=>D.cleanData({...s,days:{'2026-11-31':[]}}));
 assert.throws(()=>D.cleanData({...s,days:{'2026-11-27':Array.from({length:101},(_,i)=>meal(String(i)))}}));
 const q={id:'a',title:'Lunch',nutrition};assert.throws(()=>D.cleanData({...s,quickMeals:[q,q]}));
});
test('Dagtotalen en weekoverzicht tellen alleen bevestigde maaltijden en tonen ontbrekende waarden',()=>{
 const pending=meal('p',{source:'preset',confirmed:false,presetSlot:'lunch'});
 const s=D.newState();s.days['2026-11-27']=[meal('a'),pending];s.days['2026-11-26']=[pending];
 s.days['2026-11-25']=[meal('b',{nutrition:{...nutrition,kcal:300,fiberG:5}})];
 assert.deepEqual(D.includedEntries(s.days['2026-11-27']).map(x=>x.id),['a']);
 const t=D.totals(D.includedEntries(s.days['2026-11-27']));
 assert.equal(t.out.kcal,500);assert.equal(t.out.fiberG,0);assert.equal(t.missing.fiberG,true);
 const week=D.weekOverview(s,'2026-11-27');
 assert.equal(week.rows.length,7);assert.equal(week.sum,800);assert.equal(week.count,2);
 assert.equal(week.rows[1].confirmedCount,0);assert.equal(week.rows[1].loggedCount,1);
});
test('Automatische maaltijden alleen op werkdagen vanaf startdatum, niet in de toekomst of dubbel',()=>{
 const s=D.newState();s.weekdayPresets.lunch={title:'Lunch',enabled:true,startDate:'2026-11-25',nutrition:{...nutrition}};
 let id=0;const next=()=>String(++id);
 assert.equal(D.applyWeekdays(s,'2026-11-30','2026-11-29',next),true);
 assert.deepEqual(Object.keys(s.days).sort(),['2026-11-25','2026-11-26','2026-11-27']);
 assert.equal(D.applyWeekdays(s,'2026-11-30','2026-11-29',next),false);
 const first=s.days['2026-11-27'][0];assert.equal(first.confirmed,false);assert.equal(first.presetSlot,'lunch');
 assert.equal(first.nutrition.kcal,500);
 s.weekdayPresets.lunch.nutrition.kcal=700;assert.equal(first.nutrition.kcal,500);
 delete s.days['2026-11-27'];assert.equal(D.applyWeekdays(s,'2026-11-30','2026-11-29',next),false);
 assert.equal(s.days['2026-11-27'],undefined);
});
test('Receptopties behouden varianten, portielabel en historische versie voor nieuwe registraties',()=>{
 const options=D.buildRecipeOptions(catalog);
 const expected=catalog.flatMap(r=>[
  ...(r.nutrition?[r.id+':klassiek']:[]),
  ...(r.variants||[]).filter(v=>v.nutrition).map(v=>r.id+':'+v.id)
 ]).sort();
 assert.deepEqual(options.map(x=>x.id+':'+x.variant).sort(),expected,
  'Elke catalogusvariant met voedingswaarden komt precies eenmaal voor in het voedingsdagboek');
 const classic=options.find(x=>x.id==='klassieke-saucijzenbroodjes'&&x.variant==='klassiek');
 const poesta=options.find(x=>x.id==='klassieke-saucijzenbroodjes'&&x.variant==='poesta');
 assert.ok(classic&&poesta);assert.equal(classic.portionLabel,'2 saucijzenbroodjes');
 const registered=N.fromRecipe(poesta,1,'history');const s=D.newState();s.days['2026-11-27']=[registered];
 assert.deepEqual(D.cleanData(s).days['2026-11-27'][0],registered);
 assert.equal(registered.recipe.version,poesta.version);assert.equal(registered.recipe.baseVersion,classic.version);
 assert.equal(options.some(x=>x.id.startsWith('kerstmenu-')),false);
});

test('Zoeken behoudt oorspronkelijke index en afzonderlijke receptvarianten',()=>{
 const options=D.buildRecipeOptions(catalog);
 const results=D.filterRecipeOptions(options,'POESTA');assert.equal(results.length,1);
 assert.equal(results[0].option.variant,'poesta');assert.equal(options[results[0].index],results[0].option);
 assert.equal(D.filterRecipeOptions(options,'bestaat nergens 123').length,0);
 assert.equal(D.filterRecipeOptions(options,'').length,options.length);
 const custom=[{title:'Rösti — kip-piri'},{title:'Kip'}];
 assert.deepEqual(D.filterRecipeOptions(custom,'ROSTI piri').map(x=>x.index),[0]);
 assert.deepEqual(D.filterRecipeOptions(custom,'  kip  ').map(x=>x.index),[0,1]);
});
