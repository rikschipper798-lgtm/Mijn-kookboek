'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

// Test het echte publicatiepakket onder een subpad, zoals op GitHub Pages.
const root = path.resolve(__dirname, '..');
const url = 'http://127.0.0.1:8781/_site/';
const output = path.join(root, 'gebruikersroute-testresultaten');
const catalog = JSON.parse(fs.readFileSync(path.join(root, '_site/recepten.json'), 'utf8'));
const recipe = catalog.find(item => item.id === 'klassieke-saucijzenbroodjes');
const server = spawn('python3', ['-m', 'http.server', '8781', '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
fs.mkdirSync(output, { recursive: true });
let browser, page;
const results = [];

async function ready() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url, { method: 'HEAD' })).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Het publicatiepakket is niet bereikbaar.');
}

// Nieuwe voorbereidings- en winkelroute: geen data wijzigen door zoeken, geen automatische boodschappen.
async function testPlanTransferAndListFilters(page){
 await page.locator('#shoppingNav').click();
 const storageSnapshot=()=>page.evaluate(()=>['mijn-kookboek-boodschappen','mijn-kookboek-boodschappenchecks','mijn-kookboek-voorraad'].map(key=>localStorage.getItem(key)));
 const plan=()=>page.evaluate(()=>window.CookbookData.readPlan(localStorage)||{});
 await page.locator('#basketExtra').fill('Crème fraîche\nKeukenrol\nKoffiebonen');
 await page.locator('#basketExtraForm button[type=submit]').click();
 const search=page.locator('#basketSearch'),initial=await storageSnapshot();
 const exportBefore=await page.locator('#basketExportPreview').inputValue();
 await search.fill('creme');
 assert.equal(await page.locator('[data-list-search]:visible').count(),1);
 assert.match(await page.locator('#basketSearchStatus').innerText(),/1 resultaat/);
 assert.deepEqual(await storageSnapshot(),initial);
 assert.equal(await page.locator('#basketExportPreview').inputValue(),exportBefore);
 await page.locator('[data-list-search]:visible [data-basket-item]').check();
 assert.equal(await search.inputValue(),'creme');
 assert.equal(await page.locator('#basketDonePanel [data-list-search]:visible').count(),1);
 await search.fill('keukenrol');
 await page.locator('[data-list-search]:visible .basket-product-detail summary').click();
 await page.locator('[data-list-search]:visible [data-house]').click();
 assert.equal(await page.locator('#basketHomePanel [data-list-search]:visible').count(),1);
 await search.fill('onbekend-product-xyz');
 assert.equal(await page.locator('[data-list-search]:visible').count(),0);
 assert.match(await page.locator('#basketSearchStatus').innerText(),/0 resultaten/);
 await search.fill('');
 assert.equal(await page.locator('#basketDonePanel').evaluate(node=>node.open),false);
 assert.equal(await page.locator('#basketHomePanel').evaluate(node=>node.open),false);
 const panel=page.locator('#pantryPanel');
 await panel.locator('summary').click();
 const pantryBefore=await storageSnapshot();
 await page.locator('#pantrySearch').fill('olijfolie');
 await page.locator('#pantryFilter').selectOption('true');
 assert.equal(await panel.locator('.pantry-product:visible').count(),1);
 assert.deepEqual(await storageSnapshot(),pantryBefore);
 await panel.locator('[data-pantry-id="olijfolie"]').uncheck();
 assert.equal(await page.locator('#pantrySearch').inputValue(),'olijfolie');
 assert.equal(await panel.locator('.pantry-product:visible').count(),0);
 await page.locator('#pantryFilter').selectOption('false');
 assert.equal(await panel.locator('.pantry-product:visible').count(),1);
 await panel.locator('[data-pantry-id="olijfolie"]').check();
 assert.equal(await panel.locator('.pantry-product:visible').count(),0);
 await page.locator('#pantryFilter').selectOption('all');
 await page.locator('#pantrySearch').fill('');
 assert.equal(await panel.locator('.pantry-product:visible').count(),36);
 const beforePlan=await storageSnapshot();
 await page.locator('#weeklyPlanner summary').click();
 const days=await page.locator('.plan-day').evaluateAll(rows=>rows.map(row=>row.dataset.planDay));
 const [d1,d2,d3]=days;
 await page.locator('.plan-recipe').nth(0).selectOption('klassieke-saucijzenbroodjes:poesta');
 await page.locator('.plan-portions').nth(0).fill('3');
 await page.locator('.plan-portions').nth(0).press('Tab');
 await page.locator('.plan-recipe').nth(1).selectOption('arayes:klassiek');
 await page.locator('.plan-portions').nth(1).fill('4');
 await page.locator('.plan-portions').nth(1).press('Tab');
 const original=await plan();
 const choose=async(source,target)=>{await page.locator('#planFrom').selectOption(source);await page.locator('#planTo').fill(target);};
 await choose(d1,d2);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/wisselen/);return dialog.dismiss();});
 await page.locator('#planMove').click();assert.deepEqual(await plan(),original);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#planMove').click();
 assert.deepEqual(await plan(),{[d1]:original[d2],[d2]:original[d1]});
 await choose(d2,d1);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/vervangen/);return dialog.dismiss();});
 await page.locator('#planCopy').click();
 assert.deepEqual(await plan(),{[d1]:original[d2],[d2]:original[d1]});
 await choose(d2,d3);
 await page.locator('#planCopy').click();
 assert.deepEqual(await plan(),{[d1]:original[d2],[d2]:original[d1],[d3]:original[d1]});
 const nextWeek=await page.evaluate(day=>moveDay(day,7),d1);
 await choose(d3,nextWeek);
 await page.locator('#planMove').click();
 assert.deepEqual(await plan(),{[d1]:original[d2],[d2]:original[d1],[nextWeek]:original[d1]});
 assert.equal(await page.locator('.plan-day').first().getAttribute('data-plan-day'),nextWeek);
 assert.equal(await page.locator('.plan-recipe').first().inputValue(),'klassieke-saucijzenbroodjes:poesta');
 assert.equal(await page.locator('.plan-portions').first().inputValue(),'3');
 assert.deepEqual(await storageSnapshot(),beforePlan);
 assert.match(await page.locator('#weekPlanStatus').innerText(),/Boodschappenlijst ongewijzigd/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
}

// Verify the combined quick-choice and cooking-cue experience in a real browser.
async function testWeekAndVariant(page){
  await page.goto(url);
  const search=page.locator('#search');
  await page.locator('#cards .card').first().waitFor();
  await page.locator('#ingredientsOnly').check();
  await search.fill('kip rijst');
  assert.ok(await page.locator('#cards .card').count()>0);
  await page.locator('#ingredientsOnly').uncheck();
  await search.fill('poesta');
  const link=page.locator('#cards .card a.btn');
  assert.equal(await link.count(),1);
  assert.match(await link.getAttribute('href'),/variant=poesta$/);
  assert.match(await page.locator('#cards .meta').innerText(),/1 uur 10 min/);
  await page.locator('#timeFilter').selectOption('60');
  assert.equal(await link.count(),0);
  await page.locator('#shoppingNav').click();
  await page.locator('#basketExtra').fill('Keukenrol');
  await page.locator('#basketExtraForm button[type=submit]').click();
  const snapshot=()=>page.evaluate(()=>['mijn-kookboek-boodschappen','mijn-kookboek-boodschappenchecks'].map(key=>localStorage.getItem(key)));
  await page.locator('#weeklyPlanner summary').click();
  const select=page.locator('.plan-recipe').first(),apply=page.locator('#applyWeek');
  const firstChoice=await select.locator('option').nth(1).innerText();
  assert.notEqual(firstChoice,'Aperol Spritz');
  await select.selectOption('arayes:klassiek');
  const open=page.locator('.plan-open').first();
  assert.match(await open.getAttribute('href'),/#recept\/arayes\?variant=klassiek&porties=2&dag=\d{4}-\d{2}-\d{2}$/);
  await open.click();
  await page.locator('#startCooking').waitFor();
  assert.equal(await page.locator('#detail').getAttribute('data-current-servings'),'2');
  // Los toevoegen vóór de week wordt verwerkt: annuleren verandert niets.
  await page.locator('#addBasket').click();
  await page.locator('#shoppingNav').click();
  const removeDirect=async()=>{
    const panel=page.locator('#basketRecipesPanel');
    if(!await panel.evaluate(node=>node.open))await panel.locator('summary').click();
    const button=panel.locator('[data-remove="arayes:klassiek"]');
    await button.waitFor({state:'visible'});
    await button.click();
  };
  const directOnly=await snapshot();
  page.once('dialog',dialog=>dialog.dismiss());
  await apply.click();
  assert.deepEqual(await snapshot(),directOnly);
  page.once('dialog',dialog=>{assert.match(dialog.message(),/2 los \+ 2 weekmenu = 4 porties/);return dialog.accept();});
  await apply.click();
  const both=await snapshot();
  assert.equal(Object.keys(JSON.parse(both[0])).length,2);
  await apply.click();
  assert.deepEqual(await snapshot(),both);
  await removeDirect();
  const original=await snapshot();
  // De omgekeerde route waarschuwt eveneens, zonder mutatie bij annuleren.
  await page.locator('.plan-open').first().click();
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#addBasket').click();
  assert.deepEqual(await snapshot(),original);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#addBasket').click();
  assert.equal(Object.keys(JSON.parse((await snapshot())[0])).length,2);
  await page.locator('#shoppingNav').click();
  await removeDirect();
  assert.deepEqual(await snapshot(),original);
  await apply.click();
  assert.deepEqual(await snapshot(),original);
  assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
  const portions=page.locator('.plan-portions').first();
  await portions.fill('3');await portions.press('Tab');
  assert.match(await page.locator('#basketWeekState').innerText(),/verschillen/);
  assert.match(await page.locator('#weekPlanDifference').innerText(),/1 recept verschilt/);
  assert.deepEqual(await snapshot(),original);
  page.once('dialog',dialog=>dialog.dismiss());
  await apply.click();assert.deepEqual(await snapshot(),original);
  page.once('dialog',dialog=>{assert.match(dialog.message(),/2 → 3 porties/);return dialog.accept();});
  await apply.click();
  assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
  assert.equal(Object.values(JSON.parse((await snapshot())[0]))[0].servings,3);
  assert.match((await snapshot())[1],/keukenrol/i);
  await page.locator('#undoBasketRemoval').click();
  assert.deepEqual(await snapshot(),original);
  assert.match(await page.locator('#basketWeekState').innerText(),/verschillen/);
  await portions.fill('2');await portions.press('Tab');
  assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
  // Een bewust geleegd actief weekmenu kan verwijderd én teruggedraaid worden.
  await select.selectOption('');
  assert.match(await page.locator('#basketWeekState').innerText(),/verschillen/);
  page.once('dialog',dialog=>dialog.dismiss());
  await apply.click();assert.deepEqual(await snapshot(),original);
  page.once('dialog',dialog=>{assert.match(dialog.message(),/2 → 0 porties/);return dialog.accept();});
  await apply.click();assert.deepEqual(JSON.parse((await snapshot())[0]),{});
  assert.match((await snapshot())[1],/keukenrol/i);
  await page.locator('#undoBasketRemoval').click();
  assert.deepEqual(await snapshot(),original);
  await select.selectOption('arayes:klassiek');
  assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
  await page.locator('[data-week="7"]').click();
  assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
  await page.locator('#openShoppingWeek').click();
  assert.match(await page.locator('#weekPlanDifference').innerText(),/actueel/);
  await page.locator('[data-week="7"]').click();
  await apply.click();
  assert.match(await page.locator('#weekPlanStatus').innerText(),/week is leeg/);
  assert.deepEqual(await snapshot(),original);
  await select.selectOption('gyros:klassiek');
  page.once('dialog',dialog=>dialog.dismiss());
  await apply.click();
  assert.deepEqual(await snapshot(),original);
  let preview='';
  page.once('dialog',dialog=>{preview=dialog.message();return dialog.accept();});
  await apply.click();
  assert.match(preview,/Arayes/);
  const [basket,checks]=await snapshot();
  assert.match(basket,/gyros/);
  assert.doesNotMatch(basket,/arayes/);
  assert.match(checks,/keukenrol/i);
  await page.locator('#undoBasketRemoval').click();
  assert.deepEqual(await snapshot(),original);
  // Zelfde recept op twee dagen: voortgang is afzonderlijk en de algemene
  // receptnotities blijven aan de receptvariant gekoppeld.
  await page.locator('#openShoppingWeek').click();
  const day1=await page.locator('.plan-day').first().getAttribute('data-plan-day');
  const day2=await page.locator('.plan-day').nth(1).getAttribute('data-plan-day');
  await page.locator('.plan-recipe').nth(1).selectOption('arayes:klassiek');
  const day2Link=await page.locator('.plan-open').nth(1).getAttribute('href');
  await page.locator('.plan-open').first().click();
  await page.locator('#startCooking').click();
  await page.locator('#cookNext').click();
  assert.match(await page.locator('.cook-step-number').innerText(),/Stap 2/);
  await page.locator('#cookClose').click();
  await page.goto(url+day2Link);
  await page.locator('#startCooking').click();
  assert.match(await page.locator('.cook-step-number').innerText(),/Stap 1/);
  const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('mijn-kookboek-kookvoortgang')));
  assert.equal(progress['gepland:'+day1+':arayes:klassiek'].step,1);
  assert.equal(progress['gepland:'+day2+':arayes:klassiek'],undefined);
  await page.locator('#cookClose').click();
  await page.locator('#startCooking').click();
  for(let i=0;i<30&&await page.locator('#cookNext').count();i++)await page.locator('#cookNext').click();
  await page.locator('#finishDiary').waitFor();
  await page.locator('#finishDiary').click();
  await page.waitForURL(u=>u.pathname.endsWith('/voeding.html')&&u.searchParams.get('recept')==='arayes'&&u.searchParams.get('variant')==='klassiek');
  await page.locator('#recipeQty').waitFor();
  assert.equal(await page.locator('#recipeQty').inputValue(),'1');
}

// Dezelfde variant op meerdere dagen kan andere koophoeveelheden hebben bij
// hetzelfde aantal porties. Verifieer de echte winkelrij, status, extra's,
// herladen, keuzes en undo in plaats van alleen de totalen in opslag.
async function testWeekBatches(page){
 await page.locator('#shoppingNav').click();
 await page.locator('#basketExtra').fill('2 eieren\nKeukenrol');
 await page.locator('#basketExtraForm button[type=submit]').click();
 await page.locator('[aria-label="Keukenrol afvinken"]').check();
 await page.locator('#weeklyPlanner summary').click();
 const recipe='chocolade-lavacake-pure-chocolade',classic=recipe+':klassiek',variant=recipe+':melkchocolade';
 const planRows=page.locator('.plan-day'),apply=page.locator('#applyWeek');
 const choose=async(index,key,servings)=>{
  const row=planRows.nth(index);
  await row.locator('.plan-recipe').selectOption(key);
  await row.locator('.plan-portions').fill(String(servings));
  await row.locator('.plan-portions').press('Tab');
 };
 const snapshot=()=>page.evaluate(()=>['mijn-kookboek-boodschappen','mijn-kookboek-boodschappenchecks'].map(key=>localStorage.getItem(key)));
 const eggs=page.locator('.basket-product-row').filter({has:page.locator('[aria-label="Ei afvinken"]')});
 await choose(0,classic,2);await choose(1,classic,2);await choose(2,variant,1);
 await apply.click();
 const key=Object.keys(JSON.parse((await snapshot())[0])).find(k=>k.endsWith(classic));
 const variantKey=Object.keys(JSON.parse((await snapshot())[0])).find(k=>k.endsWith(variant));
 assert.deepEqual(JSON.parse((await snapshot())[0])[key].weekBatches,[2,2]);
 assert.match(await eggs.innerText(),/8 stuks/);
 const recipesPanel=page.locator('#basketRecipesPanel');
 await recipesPanel.locator('summary').click();
 assert.match(await recipesPanel.innerText(),/Bereidingen: 2 \+ 2 porties/);
 assert.equal(await recipesPanel.locator('[data-portion-key]').count(),0);
 await recipesPanel.locator('[data-optional="'+key+'"]').check();
 assert.equal(JSON.parse((await snapshot())[0])[key].includeOptional,true);
 // Afvinken verplaatst de regel direct naar het (ingeklapte) onderdeel Afgerond.
 // Een role-locator ziet de nieuwe checkbox dan niet meer; verifieer de
 // verplaatsing en de opgeslagen vink op de nieuwe DOM-regel.
 await eggs.getByRole('checkbox').click();
 assert.equal(await page.locator('.basket-primary [aria-label="Ei afvinken"]').count(),0);
 const doneEgg=page.locator('#basketDonePanel [aria-label="Ei afvinken"]');
 assert.equal(await doneEgg.count(),1);
 assert.equal(await doneEgg.isChecked(),true);
 const before=await snapshot();
 // Een ontbrekende portie mag geen stille terugval naar twee veroorzaken.
 await planRows.nth(1).locator('.plan-portions').fill('');
 await planRows.nth(1).locator('.plan-portions').press('Tab');
 await apply.click();
 assert.deepEqual(await snapshot(),before);
 assert.equal(await planRows.nth(1).locator('.plan-portions').evaluate(el=>el.validity.valueMissing),true);
 await choose(0,classic,1);await choose(1,classic,3);
 assert.match(await page.locator('#basketWeekState').innerText(),/verschillen/);
 page.once('dialog',dialog=>{assert.match(dialog.message(),/4 → 4 porties; bereidingsporties 2 \+ 2 → 1 \+ 3/);return dialog.dismiss();});
 await apply.click();assert.deepEqual(await snapshot(),before);
 page.once('dialog',dialog=>dialog.accept());
 await apply.click();
 const updated=JSON.parse((await snapshot())[0]);
 assert.deepEqual(updated[key].weekBatches,[1,3]);
 assert.equal(updated[key].includeOptional,true);
 assert.equal(updated[variantKey].servings,1);
 assert.match(await eggs.innerText(),/10 stuks/);
 assert.equal(await eggs.getByRole('checkbox').isChecked(),false);
 assert.equal(await page.locator('[aria-label="Keukenrol afvinken"]').isChecked(),true);
 await page.locator('#undoBasketRemoval').click();
 assert.deepEqual(await snapshot(),before);
 assert.match(await page.locator('#basketWeekState').innerText(),/verschillen/);
 page.once('dialog',dialog=>dialog.accept());await apply.click();
 const after=await snapshot();
 await page.reload();
 await page.locator('#basketWeekState').waitFor();
 assert.deepEqual(await snapshot(),after);
 assert.match(await page.locator('#basketWeekState').innerText(),/Actueel/);
 assert.match(await eggs.innerText(),/10 stuks/);
 assert.match(await page.locator('#basketExportPreview').inputValue(),/Ei — 10 stuks/);
 const validated=await page.evaluate(()=>window.CookbookData.readPersonal(localStorage,pantry).basket);
 assert.deepEqual(validated[key].weekBatches,[1,3]);
}

async function testCookContinuity(page){
 const id='crispy-chicken-cheese-wraps',original=catalog.find(r=>r.id===id).title;
 let latest=catalog;
 await page.route('**/recepten.json',route=>route.fulfill({json:latest}));
 await page.goto(url+'#recept/'+id);
 await page.locator('#startCooking').click();
 await page.locator('#cookNext').click();
 const saved=()=>page.evaluate(()=>localStorage.getItem(STORAGE.cook));
 const before=await saved();
 assert.ok(before);
 await page.evaluate(()=>{
  const write=Storage.prototype.setItem;
  window.restoreStorage=()=>{Storage.prototype.setItem=write;};
  Storage.prototype.setItem=function(key,value){
   if(key===STORAGE.cook||key===cookTimerStorageKey(activeCook))throw new DOMException('Vol','QuotaExceededError');
   return write.call(this,key,value);
  };
 });
 await page.locator('#cookTimerStart').click();
 await page.locator('#cookNext').click();
 assert.match(await page.locator('#cookOverlay').innerText(),/Kookvoortgang kon niet worden bewaard/);
 assert.equal(await page.locator('#cookTimerStorageStatus').isVisible(),true);
 assert.equal(await saved(),before);
 await page.evaluate(()=>window.restoreStorage());
 await page.locator('#cookPrev').click();
 await page.locator('#cookTimerStart').click();
 await page.locator('#cookNext').click();
 assert.notEqual(await saved(),before);
 assert.equal(await page.locator('#cookTimerStorageStatus').isVisible(),false);
 page.once('dialog',dialog=>dialog.accept());
 await page.reload();
 page.removeAllListeners('dialog');
 await page.locator('#startCooking').click();
 const timers=page.locator('#cookActiveTimers [data-timer-id]');
 assert.equal(await timers.count(),2);
 // Simuleer een al aangevraagde app-update die pas tijdens het koken activeert.
 await page.evaluate(()=>{
  pwaState.reloadOnControllerChange=true;
  navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
 });
 assert.equal(await page.evaluate(()=>pwaState.reloadOnControllerChange),false);
 const refresh=async data=>{
  latest=data;
  await page.evaluate(()=>refreshRecipeCollection(true));
 };
 const changed=catalog.map(r=>r.id===id?{...r,title:'Testversie'}:r);
 await refresh(changed);
 assert.equal(await page.evaluate(()=>!!deferredRecipeUpdate),true);
 await refresh(catalog);
 assert.equal(await page.evaluate(()=>!!deferredRecipeUpdate),false,'Teruggetrokken update mag niet meer worden toegepast');
 await refresh(changed);
 assert.equal(await page.evaluate(id=>recipes.find(r=>r.id===id).title,id),original);
 assert.match(await page.locator('.cook-step-number').innerText(),/Stap 3/);
 assert.equal(await timers.count(),2);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#cookClose').click();
 await page.waitForFunction(id=>recipes.find(r=>r.id===id).title==='Testversie',id);
}

// Controleer de echte alternatieve bereidingen en dat de keuze niet
// verloren gaat bij navigatie of het herstellen van een actieve timer.
async function testCookMethodChoice(page){
 await page.goto(url+'#recept/crispy-chicken-cheese-wraps?variant=klassiek&porties=4');
 await page.locator('#startCooking').waitFor();
 assert.equal(await page.locator('#detail').getAttribute('data-current-servings'),'4');
 await page.locator('#startCooking').click();
 await page.locator('#cookTimerStart').click(); // parallelle ui-marinade
 await page.locator('#cookNext').click();
 const body=page.locator('.cook-step-body'),airfryer=page.locator('[data-cook-timer-choice="0"]'),oven=page.locator('[data-cook-timer-choice="1"]');
 const minutes=page.locator('#cookTimerMinutes'),active=page.locator('#cookActiveTimers');
 assert.match(await body.innerText(),/700 g kipfilet/);
 assert.match(await body.innerText(),/190 °C/);
 assert.match(await body.innerText(),/225 °C/);
 assert.match(await body.innerText(),/minstens 75 °C/);
 assert.match(await page.locator('#cookMethodHint').innerText(),/Kies één bereidingsmethode per ronde/);
 assert.match(await airfryer.innerText(),/10:00–14:00/);
 assert.match(await oven.innerText(),/15:00/);
 assert.equal(await airfryer.getAttribute('aria-pressed'),'true');
 assert.equal(await minutes.inputValue(),'10');
 await oven.click();
 assert.equal(await oven.getAttribute('aria-pressed'),'true');
 assert.equal(await minutes.inputValue(),'15');
 assert.equal(await active.locator('[data-timer-id]').count(),1);
 // Ook zonder de timer al te starten blijft de gekozen methode bewaard.
 await page.locator('#cookNext').click();
 assert.equal(await page.locator('#cookMethodHint').count(),0);
 await page.locator('#cookPrev').click();
 assert.equal(await oven.getAttribute('aria-pressed'),'true');
 assert.equal(await minutes.inputValue(),'15');
 await page.locator('#cookTimerStart').click();
 assert.equal(await active.locator('[data-timer-id]').count(),2);
 assert.match(await active.innerText(),/Kip in oven \(per ronde\)/);
 // Herladen herstelt beide lopende timers en selecteert de gebruikte oven.
 page.once('dialog',dialog=>dialog.accept());
 await page.reload();
 page.removeAllListeners('dialog');
 await page.locator('#startCooking').click();
 assert.match(await page.locator('.cook-step-number').innerText(),/Stap 2/);
 assert.equal(await oven.getAttribute('aria-pressed'),'true');
 assert.equal(await minutes.inputValue(),'15');
 assert.equal(await active.locator('[data-timer-id]').count(),2);
 await active.locator('[data-timer-id]').filter({hasText:'Kip in oven'}).locator('[data-action="remove"]').click();
 await airfryer.click();
 assert.equal(await minutes.inputValue(),'10');
 await page.locator('#cookTimerStart').click();
 assert.equal(await active.locator('[data-timer-id]').count(),2);
 assert.match(await active.innerText(),/Kip in airfryer \(per ronde\)/);
 assert.doesNotMatch(await active.innerText(),/Kip in oven/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#cookClose').click();
 assert.equal(await page.locator('#cookOverlay').isVisible(),false);
}

async function testBrowseJourney(page, width) {
  const cards = page.locator('#cards .card[data-recipe]');
  const ids = () => cards.evaluateAll(nodes => nodes.map(node => node.dataset.recipe));
  const card = id => cards.locator('xpath=self::*[@data-recipe="'+id+'"]');
  const pressed = selector => page.locator(selector).getAttribute('aria-pressed');
  const expected = (max, category = '') => catalog.filter(r => r.recipeType === 'maaltijd' &&
    r.minutes <= max && (!category || r.category === category)).map(r => r.id).sort();
  const reset = async () => {
    await page.locator('#resetFilters').click();
    assert.equal(await page.locator('#search').inputValue(), '');
    assert.equal(await page.locator('#timeFilter').inputValue(), '');
    assert.equal(await page.locator('#category').inputValue(), '');
    assert.equal(await page.locator('#sortRecipes').inputValue(), 'recommended');
    assert.equal(await pressed('#favorites'), 'false');
    assert.equal(await pressed('#cookedOnly'), 'false');
    assert.equal(await pressed('[data-recipe-type=""]'), 'true');
    assert.equal(await page.locator('#browseTimeGuidance').isVisible(), false);
  };
  assert.equal(await page.locator('#browseTimeGuidance').isVisible(), false);
  // PR #60: every curated cue survives in the actual rendered catalog.
  for (const r of catalog) {
    const cue = card(r.id).locator('.card-cooking-cue');
    assert.equal(await cue.count(), r.cookingCue?1:0, r.id);
    if(r.cookingCue){
      assert.equal(await cue.locator('span').innerText(),r.cookingCue,r.id);
      assert.equal(await cue.locator('strong').innerText(),'Kookwerk:',r.id);
    }
    assert.ok(!(await card(r.id).locator('.meta .tag').allTextContents()).some(t => t.startsWith('Bijgewerkt ')), r.id);
  }
  assert.equal(await page.locator('#tonight').isVisible(), true);
  await page.locator('#tonight').press('Enter');
  assert.equal(await pressed('#tonight'), 'true');
  assert.equal(await pressed('[data-recipe-type="maaltijd"]'), 'true');
  assert.equal(await page.locator('#timeFilter').inputValue(), '30');
  assert.deepEqual((await ids()).sort(), expected(30));
  assert.match(await page.locator('#browseTimeNote').innerText(), /richttijd.*maximaal 30 minuten/);
  const gyros = card('gyros'), pizza = card('italiaanse-pesto-salamipizza-flatbread');
  for (const r of [gyros, pizza]) {
    assert.ok((await r.locator('.meta .tag').allTextContents()).includes('ca. 30 min'));
    assert.equal(await r.locator('.card-time-note').isVisible(), true);
  }
  assert.match(await gyros.locator('.card-time-note').innerText(), /tweede pan/);
  assert.match(await pizza.locator('.card-time-note').innerText(), /koude oven en bakplaat/);
  assert.equal(await card('hamburgers').count(), 0);
  assert.equal(await card('klassieke-krokante-kip-cordon-bleu').count(), 0);
  const extraCount=expected(40).length-expected(30).length;
  const showExtension=expected(30).length<=2&&extraCount>0;
  assert.equal(await page.locator('#extendTime').isVisible(),showExtension);
  if(showExtension)assert.match(await page.locator('#extendTime').innerText(), new RegExp('\\('+extraCount+' extra\\)'));
  assert.equal(await card("boerenpannetje-aardappel-spek-ei").count(),0,"Boerenpannetje duurt nu 45 minuten");
  // De toegevoegde maaltijden verschijnen direct met richttijd en kookkenmerk.
  for(const id of ["aziatische-rundergehakt-rijstbowl","romige-tagliatelle-kip-champignons-spinazie","varkenshaas-mosterdroom-krieltjes-sperziebonen","woknoedels-biefstuk-knapperige-groenten","mexicaanse-quesadillas-kip-kaas-frisse-salade","thaise-rode-curry-kip-groenten"]){
    assert.equal(await card(id).count(),1,id);
    assert.ok((await card(id).locator('.meta .tag').allTextContents()).some(t=>/^ca\. (25|30) min$/.test(t)),id);
    assert.equal(await card(id).locator('.card-time-note').isVisible(),true,id);
    assert.equal(await card(id).locator('.card-cooking-cue').isVisible(),true,id);
  }
  if (width === 390) {
    for (const selector of ['#tonight', ...(showExtension?['#extendTime']:[]), '#browseTimeGuidance', '#cards .card-cooking-cue', '#cards .card-time-note']) {
      const item = page.locator(selector).first();
      await item.scrollIntoViewIfNeeded();
      const bounds = await item.boundingBox();
      assert.ok(bounds && bounds.x >= -1 && bounds.x + bounds.width <= width + 1, selector+' past op mobiel');
      assert.ok(await item.evaluate(n => n.scrollWidth <= n.clientWidth + 1), selector+' heeft geen horizontale overflow');
    }
    for(const note of await page.locator('#cards .card-time-note').all())
      assert.ok(await note.evaluate(n=>n.scrollHeight<=n.clientHeight+1),'Tijdsaanname mag niet worden afgekapt');
    if(showExtension){
      const bounds = await page.locator('#extendTime').boundingBox();
      assert.ok(bounds.height >= 44, 'Verruimingsknop is groot genoeg voor aanraking');
    }
  }
  await page.screenshot({path: path.join(output, 'snelkeuze-'+width+'.png'), fullPage:true});

  // Combineer persoonlijke en handmatige filters, wissel tijd, open en keer terug.
  await page.locator('#search').fill('gyros');
  await page.locator('#category').selectOption('Kip');
  await page.locator('#sortRecipes').selectOption('alphabetical');
  assert.deepEqual(await ids(), ['gyros']);
  await gyros.locator('[data-fav]').click();
  await page.locator('#favorites').click();
  assert.equal(await pressed('#favorites'), 'true');
  assert.equal(await pressed('#tonight'), 'true');
  assert.equal(await page.locator('#extendTime').isVisible(), false);
  await page.locator('#cookedOnly').click();
  assert.equal(await cards.count(), 0);
  assert.equal(await pressed('#tonight'), 'true');
  assert.equal(await pressed('#cookedOnly'), 'true');
  await page.locator('#cookedOnly').click();
  assert.deepEqual(await ids(), ['gyros']);
  await page.locator('#quick').click();
  assert.equal(await pressed('#quick'), 'true');
  assert.equal(await pressed('#tonight'), 'false');
  await page.locator('#tonight').click();
  assert.equal(await pressed('#tonight'), 'true');
  assert.equal(await pressed('#quick'), 'false');
  await gyros.locator('a.btn').click();
  await page.locator('#detail[data-recipe-id="gyros"]').waitFor();
  assert.match(await page.locator('.recipe-time-note').innerText(), /tweede pan/);
  await page.locator('#back').click();
  await page.locator('#overview').waitFor();
  assert.equal(await page.locator('#search').inputValue(), 'gyros');
  assert.equal(await page.locator('#category').inputValue(), 'Kip');
  assert.equal(await page.locator('#sortRecipes').inputValue(), 'alphabetical');
  assert.equal(await page.locator('#timeFilter').inputValue(), '30');
  assert.equal(await pressed('#tonight'), 'true');
  assert.equal(await pressed('#favorites'), 'true');
  assert.deepEqual(await ids(), ['gyros']);
  await page.waitForFunction(() => document.activeElement?.closest('[data-recipe]')?.dataset.recipe === 'gyros');
  await page.locator('#tonight').click();
  assert.equal(await page.locator('#timeFilter').inputValue(), '');
  assert.equal(await pressed('[data-recipe-type="maaltijd"]'), 'true');
  assert.equal(await pressed('#favorites'), 'true');
  assert.deepEqual(await ids(), ['gyros']);
  await page.locator('[data-search-term="kip"]').click();
  assert.equal(await page.locator('#search').inputValue(), 'kip');
  assert.equal(await page.locator('#category').inputValue(), 'Kip');
  assert.equal(await page.locator('#sortRecipes').inputValue(), 'alphabetical');
  assert.equal(await pressed('#favorites'), 'true');
  await reset();

  // Een lege snelle selectie is niet hetzelfde als een lege catalogus.
  await page.locator('#category').selectOption('Vis');
  await page.locator('#sortRecipes').selectOption('alphabetical');
  await page.locator('#tonight').click();
  assert.equal(await cards.count(), 0);
  assert.equal(await page.locator('#extendTime').isVisible(), true);
  if(width===390){
    const bounds=await page.locator('#extendTime').boundingBox();
    assert.ok(bounds&&bounds.height>=44,'Verruimingsknop is groot genoeg voor aanraking');
  }
  assert.match(await page.locator('#extendTime').innerText(), new RegExp('\\('+expected(40,'Vis').length+' extra\\)'));
  await page.locator('#search').fill('onvindbaarxyz');
  assert.equal(await page.locator('#extendTime').isVisible(), false);
  await page.locator('#search').fill('');
  await page.locator('#extendTime').click();
  assert.equal(await page.locator('#timeFilter').inputValue(), '40');
  assert.equal(await page.locator('#category').inputValue(), 'Vis');
  assert.equal(await page.locator('#sortRecipes').inputValue(), 'alphabetical');
  assert.equal(await pressed('[data-recipe-type="maaltijd"]'), 'true');
  assert.deepEqual((await ids()).sort(), expected(40,'Vis'));
  assert.equal(await page.locator('#extendTime').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'quick');
  await page.screenshot({path: path.join(output, 'verruimde-snelkeuze-'+width+'.png'), fullPage:true});
  await reset();

  // Gebruik geïsoleerde combinatiefavorieten, inclusief afwijkende apparatuur.
  const known = 'combi-zalm-wortels-friet', unknown = 'combi-schnitzel-bonen-rosti', alternate = 'combi-pangasius-bonen-rosti-airfryer';
  await page.evaluate(favs => localStorage.setItem('mijn-kookboek-favorieten', JSON.stringify(favs)), [known,unknown,alternate]);
  await page.reload();
  await card(known).waitFor();
  assert.equal(await card(unknown).count(), 1);
  assert.ok((await card(known).locator('.meta .tag').allTextContents()).includes('ca. 35 min'));
  for(const id of [unknown,alternate])
    assert.ok((await card(id).locator('.meta .tag').allTextContents()).includes('Bereidingstijd nog niet bekend'));
  await page.locator('#tonight').click();
  assert.equal(await card(known).count(), 0);
  assert.equal(await card(unknown).count(), 0);
  await page.locator('#quick').click();
  assert.equal(await card(known).count(), 1);
  assert.equal(await card(unknown).count(), 0);
  await page.locator('#timeFilter').selectOption('long');
  assert.equal(await card(unknown).count(), 0);
  await reset();
  assert.equal(await card(unknown).count(), 1);
  await card(known).locator('a.btn').click();
  await page.locator('#detail[data-recipe-id="'+known+'"]').waitFor();
  assert.match(await page.locator('.recipe-key-facts').innerText(),/ca\. 35 min/);
  await page.locator('#plus').click();
  assert.match(await page.locator('.recipe-key-facts').innerText(),/Bereidingstijd nog niet bekend/);
  assert.match(await page.locator('.recipe-time-note').innerText(),/Voor dit aantal porties/);
  await page.locator('#recipesNav').click();
  await page.locator('#overview').waitFor();
  assert.ok((await card(known).locator('.meta .tag').allTextContents()).includes('Bereidingstijd nog niet bekend'));
  await page.locator('#quick').click();
  assert.equal(await card(known).count(),0);
  assert.equal(await card(alternate).count(),0);
  await reset();
  await card(known).locator('a.btn').click();
  await page.locator('#detail[data-recipe-id="'+known+'"]').waitFor();
  await page.locator('#minus').click();
  assert.match(await page.locator('.recipe-key-facts').innerText(),/ca\. 35 min/);
  await page.locator('#editMeal').click();
  await page.locator('#composeTime').waitFor();
  assert.match(await page.locator('#composeTime').innerText(),/ca\. 35 min/);
  await page.locator('#composeServings').fill('4');
  assert.match(await page.locator('#composeTime').innerText(),/Bereidingstijd nog niet bekend/);
  // Start de overige bestaande gebruikersroutes zonder testfavorieten.
  await page.evaluate(() => {
    localStorage.removeItem('mijn-kookboek-favorieten');
    localStorage.removeItem('mijn-kookboek-persoonlijke-notities');
  });
  await page.goto(url);
  await page.reload();
  await cards.last().waitFor();
  assert.equal(await cards.count(), catalog.length);
}

// Measure real browser work under a repeatable, simulated mobile CPU profile.
// Timings are diagnostic; hard assertions are deterministic work counts and UX.
async function testMobileResponsiveness(page,width){
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:width===390?4:1});
 try{
  await page.goto(url);
  await page.locator('#cards .card').last().waitFor();
  const startup=await page.evaluate(()=>({
   navigationMs:Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||0),
   resources:performance.getEntriesByType('resource').length,
   transferBytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)
  }));
  await page.locator('#search').fill('courgette');
  const filtered=await page.locator('#cards .card').count();
  assert.ok(filtered>0&&filtered<catalog.length);
  const marker=await page.evaluate(()=>{window.__navigationMarker='same-document';return window.__navigationMarker});
  await page.locator('#overview a[href="#samenstellen"]').click();
  await page.locator('#composeGroup-main').waitFor();
  const work=await page.evaluate(()=>{
   const M=window.CookbookMeals,original=M.resolve;
   let calls=0;
   M.resolve=function(...args){calls++;return original(...args)};
   try{
    const id=M.combinationId(['schnitzel','courgetterbak','yoghurtsaus'],false,'auto',recipes);
    const start=performance.now(),first=findRecipe(id);
    for(let i=0;i<20;i++)if(findRecipe(id)!==first)throw Error('cache miss');
    const cachedMs=performance.now()-start;
    const directStart=performance.now();
    for(let i=0;i<21;i++)original(id,recipes);
    return {calls,cachedMs:Math.round(cachedMs*10)/10,directMs:Math.round((performance.now()-directStart)*10)/10};
   }finally{M.resolve=original;}
  });
  assert.equal(work.calls,1);
  await page.locator('#recipesNav').click();
  await page.locator('#overview').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>window.__navigationMarker),marker);
  assert.equal(await page.locator('#search').inputValue(),'courgette');
  assert.equal(await page.locator('#cards .card').count(),filtered);
  // A real recipe with a gram-based ingredient: confirm 250 g, then scale up.
  await page.goto(url+'#recept/roerbak-courgette-paprika-rode-ui-citroen?porties=2');
  await page.locator('#detail[data-recipe-id="roerbak-courgette-paprika-rode-ui-citroen"]').waitFor();
  const courgette=page.locator('#recipeIngredients .ingredient-row').filter({hasText:/^Courgette/});
  await courgette.getByRole('checkbox').check();
  await page.locator('#plus').click();
  await page.locator('#plus').click();
  assert.equal(await courgette.getByRole('checkbox').isChecked(),false);
  assert.equal(await page.locator('#ingredientCheckReview').isVisible(),true);
  await page.locator('#addBasket').click();await page.locator('#goBasket').click();
  await page.locator('#basketProgress').waitFor();
  assert.equal(await page.evaluate(()=>basketItems().find(row=>row.pantryId==='courgette').grams),500);
  await page.goto(url+'#recept/roerbak-courgette-paprika-rode-ui-citroen?porties=2');
  await page.reload();
  await page.locator('#startCooking').waitFor();
  assert.equal(await courgette.getByRole('checkbox').isChecked(),true);
  await page.locator('#startCooking').click();await page.locator('#cookNext').click();
  await page.keyboard.press('Escape');
  await page.locator('#plus').click();
  await page.locator('#startCooking').click();
  assert.match(await page.locator('.cook-step-number').innerText(),/1 van /);
  assert.equal(await page.locator('#cookResumeNotice').isVisible(),true);
  await page.keyboard.press('Escape');
  await page.goto(url+'#recept/bruschetta');
  await page.locator('#startCooking').waitFor();
  await page.locator('#plus').click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'plus');
  await page.locator('#minus').click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'minus');
  await page.locator('#jumpSteps').click();
  await page.locator('#jumpCook').click();
  await page.locator('#cookOverlay').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'jumpCook');
  results.push({width,passed:true,journey:'Mobiele responsiviteit en directe kooknavigatie',startup,work});
  console.log('PRESTATIE '+JSON.stringify({width,startup,work}));
 }finally{await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await cdp.detach();}
}

// Isolated cross-module journey, no state from the other browser scenarios.
async function testIntegratedJourney(page,width) {
  const M=require('../meal-composer.js');
  const id=M.combinationId(['schnitzel','courgetterbak','rosti'],false,'auto',catalog);
  const meal=M.resolve(id,catalog),key=id+':klassiek';
  await page.goto(url+'#samenstellen');
  await page.locator('#composeGroup-main').waitFor();
  for(const part of ['schnitzel','courgetterbak','rosti'])await page.locator('[data-part][value="'+part+'"]').check();
  await page.locator('#composeServings').fill('4');
  await page.locator('#composeSubmit').click();
  const detail=page.locator('#detail[data-recipe-id="'+id+'"]');
  await detail.waitFor();
  assert.equal(await detail.locator('.servings strong').innerText(),'4');
  await page.locator('#favorite').click();
  await page.locator('#shareRecipe').click();
  const shared=await page.locator('#recipeShareLink').inputValue();
  assert.ok(shared.includes(id));
  await page.goto(shared);
  await page.reload();
  await detail.waitFor();
  assert.equal(await detail.locator('.servings strong').innerText(),'4');
  await page.locator('#addBasket').click();
  await page.locator('#goBasket').click();
  await page.locator('#basketProgress').waitFor();
  await page.locator('#basketExtra').fill('200 g kip');
  await page.locator('#basketSuggestions').getByRole('button',{name:'Voeg 200 g kipfilet toe',exact:true}).waitFor();
  await page.locator('#basketExtra').fill('Tandpasta\n5 bananen');
  await page.locator('#basketExtraForm button').click();
  const toothpaste=page.locator('.basket-primary .basket-product-row').filter({hasText:'Tandpasta'});
  const bananas=page.locator('.basket-primary .basket-product-row').filter({hasText:'5 bananen'});
  assert.equal(await toothpaste.count(),1);
  assert.equal(await bananas.count(),1);
  // Real export actions, without reliance on OS clipboard permissions.
  await page.evaluate(()=>{
   window.__basketExports=[];
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__basketExports.push(text)}}});
   Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__basketExports.push(data.text)}});
  });
  await page.locator('#basketExportSettings').click();
  await page.locator('#basketExportFormat').selectOption('plain');
  await page.locator('#copyBasket').click();
  const plain=await page.evaluate(()=>window.__basketExports.at(-1));
  assert.match(plain,/Tandpasta/);
  assert.doesNotMatch(plain,/GROENTE EN FRUIT|EXTRA BOODSCHAPPEN/);
  await page.locator('#shareBasket').click();
  assert.equal(await page.evaluate(()=>window.__basketExports.at(-1)),plain);
  assert.equal(await page.locator('#basketNewAfterExport').isVisible(),true);
  assert.equal(await toothpaste.count(),1);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#basketNewAfterExport').click();
  assert.equal(await toothpaste.count(),1);
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#basketNewAfterExport').click();
  assert.equal(await page.locator('.basket-primary .basket-product-row').count(),0);
  await page.locator('#undoBasket').click();
  assert.equal(await toothpaste.count(),1);
  assert.equal(await page.locator('#basketExportFormat').inputValue(),'plain');
  await page.locator('#basketExportFormat').selectOption('categories');
  await page.locator('#basketExportPanel > summary').click();
  await toothpaste.locator('summary').click();
  await toothpaste.locator('[data-category-key]').selectOption('Voorraad en overige');
  assert.match(await toothpaste.locator('xpath=ancestor::section[1]').locator('h4').innerText(),/Voorraad en overige/i);
  await page.locator('#basketOrderPanel > summary').click();
  await page.getByRole('button',{name:'Voorraad en overige omhoog',exact:true}).click();
  await page.reload();
  const order=await page.evaluate(()=>window.CookbookBasket.preferences(JSON.parse(localStorage.getItem('mijn-kookboek-boodschappenchecks'))).order);
  assert.ok(order.indexOf('Voorraad en overige')<order.indexOf('Diepvries'));
  assert.match(await toothpaste.locator('xpath=ancestor::section[1]').locator('h4').innerText(),/Voorraad en overige/i);
  await toothpaste.locator('summary').click();
  await toothpaste.getByRole('button',{name:'Verwijder Tandpasta',exact:true}).click();
  await bananas.locator('summary').click();
  await bananas.getByRole('button',{name:'Verwijder 5 bananen',exact:true}).click();
  assert.equal(await toothpaste.count(),0);
  assert.equal(await bananas.count(),0);
  await page.locator('#basketSuggestions').getByRole('button',{name:'Voeg Tandpasta toe',exact:true}).click();
  assert.equal(await toothpaste.count(),1);
  await toothpaste.locator('summary').click();
  await toothpaste.getByRole('button',{name:'Verwijder Tandpasta',exact:true}).click();
  const courgette=page.locator('.basket-shop .basket-product-row').filter({hasText:/Courgette —/});
  assert.match(await courgette.innerText(),/ca\. 2 stuks/);
  const courgetteDetails=courgette.locator('.basket-product-detail');
  await courgetteDetails.locator('summary').click();
  assert.match(await courgetteDetails.innerText(),/500 g nodig/);
  const correction=courgetteDetails.locator('.basket-adjust-form');
  await correction.locator('[name="stock"]').fill('1');
  await correction.getByRole('button',{name:'Opslaan',exact:true}).click();
  assert.match(await courgette.innerText(),/1 stuk/);
  await courgetteDetails.locator('summary').click();
  await courgetteDetails.getByRole('button',{name:'Automatische hoeveelheid herstellen'}).click();
  assert.match(await courgette.innerText(),/ca\. 2 stuks/);
  await page.locator('#basketExtra').fill('1 courgette');
  await page.locator('#basketExtraForm button').click();
  assert.equal(await courgette.count(),1);
  assert.match(await courgette.innerText(),/ca\. 3 stuks/);
  await courgetteDetails.locator('summary').click();
  await courgetteDetails.getByRole('button',{name:'Verwijder 1 courgette'}).click();
  assert.match(await courgette.innerText(),/ca\. 2 stuks/);
  await page.locator('#undoBasketRemoval').click();
  assert.match(await courgette.innerText(),/ca\. 3 stuks/);
  await courgetteDetails.locator('summary').click();
  await courgetteDetails.getByRole('button',{name:'Verwijder 1 courgette'}).click();
  assert.match(await courgette.innerText(),/ca\. 2 stuks/);
  await courgetteDetails.locator('summary').click();
  await correction.getByRole('button',{name:'Meer kopen'}).click();
  assert.ok(Number(await correction.locator('[name="fixed"]').inputValue())>2);
  await correction.locator('[name="fixed"]').fill('2');
  await correction.getByRole('button',{name:'Opslaan',exact:true}).click();
  await courgetteDetails.locator('summary').click();
  await courgetteDetails.getByRole('button',{name:'Automatische hoeveelheid herstellen'}).click();
  const garlic=page.locator('.basket-shop .basket-product-row').filter({hasText:/Knoflook —/});
  await garlic.getByRole('checkbox').click();
  assert.equal(await page.locator('.basket-primary .basket-product-row').filter({hasText:/Knoflook —/}).count(),0);
  assert.equal(await page.locator('#basketDonePanel .basket-product-row').filter({hasText:/Knoflook —/}).count(),1);
  assert.equal(await garlic.locator('input[type="checkbox"]').isChecked(),true);
  await page.locator('#pantryPanel summary').click();
  await page.locator('#pantryNew').fill('Verse knoflook');
  await page.locator('#pantryAdd').click();
  assert.equal(await garlic.count(),0);
  await page.locator('#basketHomePanel summary').click();
  const home=page.locator('.basket-stock-list .basket-home-row').filter({hasText:/Knoflook —/});
  assert.match(await home.innerText(),/Standaardvoorraad/);
  await home.getByRole('button',{name:/Zet Knoflook terug/}).click();
  assert.equal(await garlic.locator('input[type="checkbox"]').isChecked(),true);
  await page.reload();
  assert.equal(await garlic.locator('input[type="checkbox"]').isChecked(),true);
  await page.locator('#basketDonePanel > summary').click();
  await garlic.getByRole('checkbox').click();
  assert.equal(await page.locator('.basket-primary .basket-product-row').filter({hasText:/Knoflook —/}).count(),1);
  assert.equal(await garlic.locator('input[type="checkbox"]').isChecked(),false);
  await garlic.getByRole('checkbox').click();
  assert.equal(await garlic.locator('input[type="checkbox"]').isChecked(),true);
  await page.goto(shared);
  await detail.waitFor();
  await page.locator('#startCooking').click();
  await page.locator('#cookNext').click();
  assert.match(await page.locator('.cook-step-number').innerText(),/2 van /);
  await page.keyboard.press('Escape');
  await page.reload();
  await detail.waitFor();
  await page.locator('#startCooking').click();
  assert.match(await page.locator('.cook-step-number').innerText(),/2 van /);
  for(let i=1;i<meal.steps.length;i++)await page.locator('#cookNext').click();
  await page.locator('[data-finish-star="4"]').click();
  await page.locator('#finishFeedback').fill('Integrale test: maaltijd gekookt');
  await page.locator('#finishSave').click();
  await page.reload();
  assert.equal(await page.locator('#recipeRating').inputValue(),'4');
  assert.match(await page.locator('#cookDateLabel').innerText(),/Laatst gekookt:/);
  await page.getByRole('link',{name:'Registreer maaltijd',exact:true}).click();
  await page.locator('#recipeSelect option:checked').filter({hasText:'courgetteroerbak'}).waitFor({state:'attached'});
  assert.equal(await page.locator('#recipeQty').inputValue(),'1');
  await page.locator('#recipeQty').fill('0.5');
  await page.locator('#addRecipe').click();
  await page.reload();
  await page.locator('#entries > li').waitFor();
  const state=await page.evaluate(k=>{
    const read=n=>JSON.parse(localStorage.getItem('mijn-kookboek-'+n));
    return {entry:Object.values(read('voedingsdagboek').days).flat().find(e=>e.recipe?.id===k.split(':')[0]),basket:read('boodschappen')[k],notes:read('persoonlijke-notities')[k],progress:read('kookvoortgang')[k],favorites:read('favorieten'),pantry:read('voorraad')};
  },key);
  assert.equal(state.basket.servings,4);
  assert.equal(state.notes.rating,4);
  assert.equal(state.progress.done,true);
  assert.ok(state.favorites.includes(id));
  assert.ok(state.pantry.some(p=>p.id==='knoflook'&&p.have));
  assert.equal(state.entry.recipe.id,id);
  assert.equal(state.entry.recipe.version,meal.version);
  assert.equal(state.entry.portion.quantity,.5);
  assert.equal(state.entry.nutrition.kcal,meal.nutrition.kcal*.5);
  await page.screenshot({path:path.join(output,'integrale-keten-'+width+'.png'),fullPage:true});
  console.log('GESLAAGD '+width+'px: samenstellen → delen → voorraad en boodschappen → hervatten → koken → halve portie registreren.');
}

(async () => {
  try {
    await ready();
    browser = await chromium.launch(process.env.TEST_CHROMIUM_PATH ? { executablePath: process.env.TEST_CHROMIUM_PATH } : {});
    for (const width of [390, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', serviceWorkers: 'block', reducedMotion: 'reduce' });
      // Geen productieaccount of externe dienst nodig voor deze lokale gebruikersroute.
      await context.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin
        ? route.continue() : route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
      await context.route('**/cloud-config.js', route => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.COOKBOOK_CLOUD_CONFIG={active:false};' }));
      const continuity=await context.newPage();
      continuity.setDefaultTimeout(10000);
      await testCookContinuity(continuity);
      await continuity.evaluate(()=>localStorage.clear());
      await continuity.close();
      page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));

      await page.goto(url);
      await page.locator('#cards .card').last().waitFor();
      await testPlanTransferAndListFilters(page);
      results.push({width,passed:true,journey:'Weekmenu verplaatsen/kopiëren en voorraad- en boodschappenfilters'});
      await page.evaluate(()=>localStorage.clear());
      await page.goto(url);
      await page.reload();
      await page.locator('#cards .card').last().waitFor();
      await testWeekAndVariant(page);
      await page.evaluate(()=>localStorage.clear());
      await page.goto(url);
      await page.reload();
      await page.locator('#cards .card').last().waitFor();
      await testWeekBatches(page);
      results.push({width,passed:true,journey:'Weekbereidingen → varianten → extra boodschappen → herberekenen → undo → herladen'});
      await page.evaluate(()=>localStorage.clear());
      await page.goto(url);
      await page.reload();
      await page.locator('#cards .card').last().waitFor();
      await testCookMethodChoice(page);
      results.push({width,passed:true,journey:'Crispy chicken → airfryer/oven kiezen → parallelle timers → hervatten → wisselen'});


      await page.evaluate(()=>localStorage.clear());
      await page.goto(url);
      await page.locator('#cards .card').last().waitFor();
      // Een gecontroleerde lokale back-up mag geen wijziging na de preview wissen.
      const backupPayload=await page.evaluate(()=>({app:'mijn-kookboek',version:1,exportedAt:new Date().toISOString(),data:backupData()}));
      const backupFile=page.locator('#backupFile');
      await backupFile.setInputFiles({name:'eindcontrole.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backupPayload))});
      await page.locator('#backupPreview').waitFor({state:'attached'});
      await page.waitForFunction(()=>!document.querySelector('#backupPreview').hidden);
      await page.evaluate(()=>{favorites.add('bruschetta');save(STORAGE.fav,[...favorites]);});
      await page.evaluate(()=>restorePersonalBackup());
      assert.match(await page.locator('#backupStatus').textContent(),/intussen gewijzigd/);
      assert.equal(await page.evaluate(()=>favorites.has('bruschetta')),true);
      await page.evaluate(()=>{cancelBackupImport();favorites.delete('bruschetta');save(STORAGE.fav,[...favorites]);});
      await testBrowseJourney(page, width);
      assert.deepEqual(errors, []);
      results.push({width, passed:true, journey:'Snelkeuze → kookkenmerken → filterbehoud → recept en terug → verruimen → bewaarde combinaties'});
      console.log('GESLAAGD '+width+'px: gecombineerde snelkeuze en kookkenmerken.');
      // Terugkeren uit een recept herstelt de positie én de focus op de kaart.
      const lastCard=page.locator('#cards .card[data-recipe]').last();
      await lastCard.locator('a.btn').scrollIntoViewIfNeeded();
      const beforeScroll=await page.evaluate(()=>window.scrollY);
      assert.ok(beforeScroll>100);
      const lastId=await lastCard.getAttribute('data-recipe');
      await lastCard.locator('a.btn').click();
      await page.locator('#back').click();
      await page.waitForFunction(y=>Math.abs(window.scrollY-y)<80,beforeScroll);
      assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-recipe]')?.dataset.recipe),lastId);
      await page.locator('#search').fill('saucijzen');
      await page.locator(`#cards a[href="#recept/${recipe.id}"]`).click();
      await page.locator('#plus').click();
      await page.locator('#plus').click();
      assert.equal(await page.locator('.servings strong').innerText(), '4');
      assert.match(await page.locator('#recipeIngredients').innerText(), /8 plakjes/);
      await page.locator('#addBasket').click();
      await page.locator('#goBasket').click();
      const pastry = page.locator('.basket-product-row').filter({ hasText: 'Roomboterbladerdeeg' });
      assert.match(await pastry.innerText(), /8 plakjes/);
      assert.equal(await pastry.locator('input[type="checkbox"]').isVisible(), true);
      await pastry.locator('input[type="checkbox"]').click();
      assert.equal(await pastry.locator('input[type="checkbox"]').isChecked(),true);
      assert.equal(await page.locator('.basket-primary .basket-product-row').filter({hasText:'Roomboterbladerdeeg'}).count(),0);
      await page.reload();
      assert.equal(await pastry.locator('input[type="checkbox"]').isChecked(), true);
      assert.equal(await page.locator('#basketDonePanel').count(),1);
      assert.match(await page.locator('#basketProgress').innerText(), /· 1 afgevinkt$/);

      await page.locator('#recipesNav').click();
      await page.locator('#search').fill('saucijzen');
      await page.locator(`#cards a[href="#recept/${recipe.id}"]`).click();
      // Open het recept opnieuw en stel de te koken hoeveelheid in.
      await page.locator('#plus').click();
      await page.locator('#plus').click();
      assert.equal(await page.locator('.servings strong').innerText(), '4');
      await page.locator('#startCooking').click();
      assert.match(await page.locator('.cook-step-body').innerText(), /8 plakjes/);
      for (let step = 0; step < recipe.steps.length; step++) await page.locator('#cookNext').click();
      await page.locator('[data-finish-star="4"]').click();
      await page.locator('#finishFeedback').fill('Test: krokant en goed op smaak.');
      await page.locator('#finishSave').click();
      await page.reload();
      assert.equal(await page.locator('#recipeRating').inputValue(), '4');
      assert.equal(await page.locator('#feedbackText').inputValue(), 'Test: krokant en goed op smaak.');
      assert.match(await page.locator('#cookDateLabel').innerText(), /Laatst gekookt:/);

      await page.getByRole('link', { name: 'Registreer maaltijd', exact: true }).click();
      await page.locator('#recipeSelect option').filter({ hasText: 'Saucijzenbroodjes' }).first().waitFor({ state: 'attached' });
      assert.match(await page.locator('#recipeSelect option:checked').textContent(), /Saucijzenbroodjes/);
      // Vier gekookte porties zijn niet automatisch vier gegeten porties.
      assert.equal(await page.locator('#recipeQty').inputValue(), '1');
      await page.locator('#recipeQty').fill('0.5');
      await page.locator('#addRecipe').click();
      await page.reload();
      assert.equal(await page.locator('#entries > li').count(), 1);
      assert.match(await page.locator('#entries .entry-title').innerText(), /Saucijzenbroodjes.*0,5 portie/);
      const calories = Math.round(recipe.nutrition.kcal * 0.5).toLocaleString('nl-NL');
      assert.equal(await page.locator('#entries .entry-kcal').innerText(), `${calories} kcal`);
      assert.match(await page.locator('#calories').innerText(), new RegExp(`^${calories} `));
      // Filteren in het dagboek behoudt de variant-ID en registreert niets vanzelf.
      if(!await page.locator('#recipeSearch').isVisible())await page.locator('#addMealButton').click();
      await page.locator('#recipeSearch').fill('bestaat nergens 123');
      assert.equal(await page.locator('#recipeSelect').inputValue(),'');
      assert.equal(await page.locator('#addRecipe').isDisabled(),true);
      assert.match(await page.locator('#recipeSearchStatus').innerText(),/^0 van /);
      await page.locator('#recipeSearch').press('Enter');
      assert.equal(await page.locator('#entries > li').count(),1);
      await page.locator('#recipeSearch').fill('poesta');
      assert.equal(await page.locator('#recipeSelect option').count(),2);
      const variantOption=page.locator('#recipeSelect option').filter({hasText:'poestabroodjes'});
      await page.locator('#recipeSelect').selectOption(await variantOption.getAttribute('value'));
      assert.match(await page.locator('#recipePortion').innerText(),/2 poestabroodjes/);
      assert.equal(await page.locator('#addRecipe').isDisabled(),false);
      await page.locator('#recipeSearch').fill('');
      assert.match(await page.locator('#recipeSelect option:checked').innerText(),/poestabroodjes/);
      assert.equal(await page.locator('#entries > li').count(),1);
      assert.deepEqual(errors, []);
      await page.screenshot({ path: path.join(output, `dagboek-${width}.png`), fullPage: true });
      results.push({ width, passed: true, journey: 'Zoeken → porties → boodschappen → kookervaring → halve portie registreren' });
      console.log(`GESLAAGD ${width}px: volledige gebruikersroute met opgeslagen boodschappen, kookervaring en maaltijd.`);
      await page.goto(url+'#samenstellen');
      await page.getByRole('button',{name:'Aardappel, rijst, pasta & brood',exact:true}).waitFor();
      assert.equal(await page.locator('#composeCategories button').count(),4);
      assert.equal(await page.locator('#composeGroup-veg legend').innerText(),'Groente · Kies één of meer');
      if(width===390){
        const button=await page.locator('[data-category-jump="extra"]').boundingBox();
        assert.ok(button.y>=0&&button.y+button.height<=900);
      }
      await page.locator('[value="zalm"]').check();
      assert.equal(await page.locator(width===390?'#composePreview':'#composeSummary').innerText(),width===390?'Zalm · 2 personen':'1 onderdeel gekozen · 2 personen');
      if(width===390)await page.locator('#composeToggle').click();
      await page.locator('[data-add-category="veg"]').click();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'composeGroup-veg');
      await page.locator('[value="wortels"]').check();
      await page.locator('[data-category-jump="side"]').click();
      await page.locator('[value="friet"]').check();
      await page.locator('#composeServings').fill('4');
      assert.equal(await page.locator(width===390?'#composePreview':'#composeSummary').innerText(),width===390?'Zalm · Honingwortels · Friet · 4 personen':'3 onderdelen gekozen · 4 personen');
      if(width===390){
        await page.locator('#composeServings').scrollIntoViewIfNeeded();
        const box=await page.locator('#composeSubmit').boundingBox();
        assert.ok(box.y>=0&&box.y+box.height<=901,'Mobiele knop moet binnen het scherm blijven');
      }
      if(width===390){
        assert.equal(await page.locator('#composeList').isVisible(),false);
        await page.locator('#composeToggle').click();
      }else{
        const choices=await page.locator('#composeChoices').boundingBox();
        const summary=await page.locator('.compose-actions').boundingBox();
        assert.ok(summary.x>=choices.x+choices.width);
      }
      const edit=page.locator('[data-edit-part="wortels"]');
      await edit.click();
      assert.match(await page.locator('#swapTitle').innerText(),/Vervang Honingwortels/);
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('[value="wortels"]').isChecked());
      await edit.click();
      await page.locator('#removePart').click();
      assert.equal(await page.locator(width===390?'#composePreview':'#composeSummary').innerText(),width===390?'Zalm · Friet · 4 personen':'2 onderdelen gekozen · 4 personen');
      assert.equal(await page.locator('[value="zalm"]').isChecked(),true);
      await page.locator('[value="wortels"]').check();
      await page.locator('#composeSubmit').click();
      await page.locator('#favorite').click();
      await page.goto(url+'#samenstellen');
      await page.reload();
      await page.locator('#composeSaved a').click();
      assert.equal(await page.locator('.servings strong').innerText(),'4');
      assert.match(await page.locator('#recipeSteps').innerText(),/800 g wortels/);
      await page.locator('#plus').click();
      await page.goto(url+'#samenstellen');
      await page.locator('#composeSaved a').click();
      assert.equal(await page.locator('.servings strong').innerText(),'5');
      assert.deepEqual(errors,[]);
      await page.goto(url+'#samenstellen');
      await page.reload();
      for(const key of ['schnitzel','bonen','rosti'])await page.locator('[data-part][value="'+key+'"]').check();
      assert.equal(await page.locator('#divideVegRow').isVisible(),false);
      await page.locator('[value="wortels"]').check();
      assert.equal(await page.locator('#composeDivideVeg').isChecked(),false);
      await page.locator('#composeDivideVeg').check();
      if(width===390)await page.locator('#composeToggle').click();
      assert.match(await page.locator('[data-edit-part="bonen"]').innerText(),/200 g/);
      await page.locator('#composeSubmit').click();
      const dividedId='combi-schnitzel-bonen-rosti-wortels-groenteverdeeld';
      await page.locator('#favorite').click();
      await page.locator('#shareRecipe').click();
      const shared=await page.locator('#recipeShareLink').inputValue();
      assert.ok(shared.includes(dividedId));
      await page.goto(shared);
      await page.reload();
      assert.match(await page.locator('#recipeSteps').innerText(),/200 g wortels/);
      await page.locator('#addBasket').click();
      await page.locator('#goBasket').click();
      await page.reload();
      await page.locator('#basketProgress').waitFor();
      assert.equal(await page.evaluate(()=>basketItems().find(item=>item.name.toLowerCase()==='sperziebonen').qty),200);
      await page.goto(url+'#samenstellen');
      await page.locator('#composeSaved a[href*="groenteverdeeld"]').click();
      assert.match(await page.locator('#recipeSteps').innerText(),/200 g sperziebonen/);
      assert.deepEqual(errors,[]);
      // Een gedeelde portiekeuze kan afwijken van de bewaarde favoriet.
      const sharedFour=new URL(shared);
      sharedFour.hash=sharedFour.hash.replace('porties=2','porties=4');
      await page.goto(sharedFour.href);
      await page.reload();
      const editSharedMeal=page.getByRole('link',{name:'Pas maaltijd aan'});
      assert.match(await editSharedMeal.getAttribute('href'),/[?&]porties=4(?:&|$)/);
      await editSharedMeal.click();
      await page.waitForURL(u=>u.hash.startsWith('#samenstellen/')&&new URLSearchParams(u.hash.split('?')[1]).get('porties')==='4');
      await page.reload();
      // De statische invoer begint op 2; wacht tot de geladen maaltijd is weergegeven.
      await page.locator('#composeGroup-main').waitFor({state:'visible'});
      assert.equal(await page.locator('#composeServings').inputValue(),'4');
      assert.equal(await page.locator('#composeDivideVeg').isChecked(),true);
      for(const key of ['schnitzel','bonen','wortels','rosti'])assert.ok(await page.locator('[value="'+key+'"]').isChecked());
      await page.locator('[value="rosti"]').uncheck();
      await page.locator('[value="rijst"]').check();
      await page.locator('#composeSubmit').click();
      await page.getByRole('button',{name:/Bewaar als nieuwe combinatie/}).click();
      assert.equal(await page.locator('.servings strong').innerText(),'4');
      assert.match(await page.locator('#recipeSteps').innerText(),/400 g sperziebonen/);
      const modifiedId='combi-schnitzel-bonen-wortels-rijst-groenteverdeeld';
      assert.ok(page.url().includes(modifiedId));
      await page.goto(url+'#samenstellen');
      assert.equal(await page.locator('[data-part]:checked').count(),0);
      assert.equal(await page.locator('#composeServings').inputValue(),'2');
      assert.match(await page.locator('#composeSaved a[href$="'+modifiedId+'"]').innerText(),/4 personen/);
      assert.match(await page.locator('#composeSaved a[href$="'+dividedId+'"]').innerText(),/2 personen/);
      await page.locator('#composeSaved a[href$="'+dividedId+'"]').click();
      await page.locator('#detail[data-recipe-id="'+dividedId+'"]').waitFor();
      assert.equal(await page.locator('.servings strong').innerText(),'2');
      assert.match(await page.locator('#recipeSteps').innerText(),/rösti/i);
      assert.deepEqual(errors,[]);
      await page.goto(sharedFour.href);
      await page.getByRole('link',{name:'Registreer maaltijd'}).click();
      await page.locator('#recipeSelect option:checked').filter({hasText:'groenteportie verdeeld'}).waitFor({state:'attached'});
      assert.equal(await page.locator('#recipeQty').inputValue(),'1');
      assert.match(await page.locator('#recipePreview').innerText(),/810 kcal/);
      await page.locator('#addRecipe').click();
      await page.reload();
      const combinationEntry=page.locator('#entries > li').filter({hasText:'groenteportie verdeeld'});
      assert.match(await combinationEntry.innerText(),/810 kcal/);
      await page.goto(url+'#samenstellen');
      for(const key of ['zalm','traybake','friet'])await page.locator('[value="'+key+'"]').check();
      assert.match(await page.locator('#equipmentNotice').innerText(),/210 °C.*190 °C/);
      await page.locator('[data-plan-action="wortels"]').click();
      assert.equal(await page.locator('#equipmentNotice').isVisible(),false);
      assert.equal(await page.locator('[value="wortels"]').isChecked(),true);
      await page.locator('[value="rosti"]').check();
      await page.locator('#composeRostiMethod').selectOption('airfryer');
      assert.match(await page.locator('#equipmentNotice').innerText(),/dezelfde airfryer/);
      await page.locator('#composeSubmit').click();
      await page.reload();
      assert.match(await page.locator('#recipeSteps').innerText(),/Verwarm de airfryer/);
      await page.getByRole('link',{name:'Pas maaltijd aan'}).click();
      assert.equal(await page.locator('#composeRostiMethod').inputValue(),'airfryer');
      // De oorspronkelijke combinatie staat al voor twee personen op de lijst.
      // Een los tweede gerecht gebruikt ook rösti en moet behouden blijven.
      const otherId='combi-rosti';
      await page.goto(url+'#recept/'+otherId);
      await page.locator('#detail[data-recipe-id="'+otherId+'"] #addBasket').click();
      async function changeSide(){
        await page.goto(url+'#recept/'+dividedId+'?porties=2');
        await page.locator('#detail[data-recipe-id="'+dividedId+'"] #editMeal').click();
        await page.locator('[value="rosti"]').uncheck();
        await page.locator('[value="rijst"]').check();
        await page.locator('#composeSubmit').click();
        await page.reload();
        await page.locator('#addBasket').click();
        await page.locator('#mealBasketChoice').waitFor();
      }
      const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mijn-kookboek-boodschappen')));
      const baseKey=dividedId+':klassiek',newKey=modifiedId+':klassiek';
      const before=await stored();
      await changeSide();
      await page.locator('#cancelBasketMeal').click();
      assert.deepEqual(await stored(),before);
      await page.locator('#addBasket').click();
      await page.locator('#replaceBasketMeal').click();
      await page.locator('#goBasket').click();
      await page.reload();
      await page.locator("#basketProgress").waitFor();
      const replaced=await stored();
      assert.equal(replaced[baseKey],undefined);
      assert.equal(replaced[newKey].servings,2);
      assert.deepEqual(replaced[otherId+':klassiek'],before[otherId+':klassiek']);
      const quantities=await page.evaluate(()=>basketItems().map(i=>[i.name.toLowerCase(),i.qty]));
      assert.equal(new Map(quantities).get('sperziebonen'),200);
      assert.equal(new Map(quantities).get('kipfilet'),350);
      assert.equal(quantities.find(([name])=>name.includes('rösti'))[1],325);
      assert.ok(quantities.some(([name])=>name.includes('rijst')));
      await page.goto(url+'#recept/'+dividedId+'?porties=2');
      await page.locator('#detail[data-recipe-id="'+dividedId+'"] #addBasket').click();
      await changeSide();
      await page.locator('#extraBasketMeal').click();
      const extra=await stored();
      assert.equal(extra[baseKey].servings,2);
      assert.equal(extra[newKey].servings,4);
      assert.ok(await page.evaluate(id=>JSON.parse(localStorage.getItem('mijn-kookboek-favorieten')).includes(id),dividedId));
      assert.deepEqual(errors,[]);
      await page.goto(url+'#samenstellen');
      await page.reload();
      for(const key of ['schnitzel','bonen','wortels','rosti'])await page.locator('[value="'+key+'"]').check();
      await page.locator('#composeServings').fill('4');
      await page.locator('#composeDivideVeg').check();
      if(width===390)await page.locator('#composeToggle').click();
      await page.locator('[data-edit-part="rosti"]').click();
      assert.match(await page.locator('#swapTitle').innerText(),/Vervang Rösti/);
      await page.locator('[data-swap="rijst"]').click();
      if(width===390){
        assert.equal(await page.locator('#composeToggle').getAttribute('aria-expanded'),'false');
        assert.equal(await page.locator('#composeList').isVisible(),false);
        assert.equal(await page.evaluate(()=>document.activeElement?.dataset.categoryJump),'side');
        assert.ok(await page.locator('[data-category-jump="side"]').evaluate(button=>{
          const rect=button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
        }),'Categorieknop moet vrij aanklikbaar zijn na wisselen');
      }
      assert.deepEqual(await page.locator('[data-part="side"]:checked').evaluateAll(nodes=>nodes.map(n=>n.value)),['rijst']);
      assert.ok(await page.locator('#composeDivideVeg').isChecked());
      assert.equal(await page.locator(width===390?'#composePreview':'#composeSummary').innerText(),width===390?'Kipschnitzel · Sperziebonen · Honingwortels +1 · 4 personen':'4 onderdelen gekozen · 4 personen');
      await page.locator('[data-category-jump="side"]').click();
      await page.locator('[value="rosti"]').check();
      assert.ok(await page.locator('[value="rijst"]').isChecked());
      assert.equal(await page.locator('[data-part="side"]:checked').count(),2);
      assert.deepEqual(errors,[]);
      // Een nieuw catalogusonderdeel doorloopt dezelfde route zonder speciale UI-code.
      await page.goto(url+'#samenstellen');
      await page.reload();
      for(const key of ['schnitzel','courgetterbak','rosti'])await page.locator('[data-part][value="'+key+'"]').check();
      await page.locator('#composeServings').fill('4');
      await page.locator('#composeSubmit').click();
      const newPartId='combi-schnitzel-rosti-courgetterbak';
      await page.locator('#detail[data-recipe-id="'+newPartId+'"]').waitFor();
      assert.match(await page.locator('#recipeSteps').innerText(),/Courgette goudbruin bakken/);
      assert.match(await page.locator('#recipeIngredients').innerText(),/500 g/);
      assert.equal(await page.getByRole('link',{name:'Registreer maaltijd'}).count(),1);
      await page.locator('#favorite').click();
      await page.locator('#shareRecipe').click();
      const newPartLink=await page.locator('#recipeShareLink').inputValue();
      assert.ok(newPartLink.includes(newPartId));
      await page.goto(newPartLink);
      await page.reload();
      await page.locator('#addBasket').click();
      await page.locator('#goBasket').click();
      await page.locator('#basketProgress').waitFor();
      assert.equal(await page.evaluate(()=>basketItems().find(item=>item.name.toLowerCase()==='courgette').grams),500);
      // Cross-module: new composed part, an independent recipe, and the same garlic purchase.
      await page.goto(url+'#recept/bruschetta?porties=2');
      await page.locator('#detail[data-recipe-id="bruschetta"] #addBasket').click();
      await page.locator('#goBasket').click();
      await page.locator('#basketProgress').waitFor();
      const garlic=await page.evaluate(()=>basketItems().filter(item=>item.pantryId==='knoflook').map(item=>({key:item.key,qty:item.qty,legacy:[...item.legacyShopGroups.keys()]})));
      assert.equal(garlic.length,1);
      assert.ok(garlic[0].qty>=2&&garlic[0].legacy.length>=2);
      const garlicRow=page.locator('.basket-product-row').filter({hasText:/Knoflook —/});
      assert.equal(await garlicRow.count(),1);
      await garlicRow.getByRole('checkbox').click();
      assert.equal(await page.locator('.basket-primary .basket-product-row').filter({hasText:/Knoflook —/}).count(),0);
      assert.equal(await page.locator('#basketDonePanel .basket-product-row').filter({hasText:/Knoflook —/}).count(),1);
      assert.equal(await garlicRow.locator('input[type="checkbox"]').isChecked(),true);
      await page.reload();
      assert.equal(await garlicRow.locator('input[type="checkbox"]').isChecked(),true);
      await page.goto(newPartLink);
      await page.locator('#startCooking').click();
      assert.ok(await page.locator('.cook-step-number').isVisible());
      await page.keyboard.press('Escape');
      assert.deepEqual(errors,[]);
      // A new timed combination follows the same time range in composer, detail and cook mode.
      await page.goto(url+'#samenstellen');
      await page.reload();
      for(const key of ['schnitzel','courgetterbak','yoghurtsaus'])await page.locator('[data-part][value="'+key+'"]').check();
      const planLabel=await page.locator('#composeTime').innerText();
      assert.match(planLabel,/ca\. \d+(?:–\d+)? min/);
      assert.match(planLabel,/gedeelde pannen/);
      await page.locator('#composeSubmit').click();
      await page.locator('#detail[data-recipe-id="combi-schnitzel-yoghurtsaus-courgetterbak"]').waitFor();
      const detailPlan=page.locator('#detail .meal-planning');
      await detailPlan.locator('summary').click();
      assert.ok(await detailPlan.locator('li').count()>5);
      assert.match(await detailPlan.innerText(),/koekenpan/);
      await page.locator('#plus').click();
      assert.match(await page.locator('#detail .recipe-key-facts').innerText(),/Bereidingstijd nog niet bekend/);
      await page.locator('#minus').click();
      await page.locator('#startCooking').click();
      const cookPlan=page.locator('#cookOverlay .meal-planning');
      await cookPlan.locator('summary').click();
      assert.ok(await cookPlan.locator('li').count()>5);
      assert.match(await cookPlan.innerText(),/Richtplanning voor één kok/);
      // Start de courgettebereiding en loop door naar de volgende koekenpanstap.
      for(let i=0;i<20&&!(await page.locator('#cookOverlay h3').innerText()).includes('Courgette goudbruin bakken');i++)await page.locator('#cookNext').click();
      assert.match(await page.locator('#cookOverlay h3').innerText(),/Courgette goudbruin bakken/);
      await page.locator('#cookTimerStart').click();
      assert.match(await page.locator('#cookActiveTimers').innerText(),/Courgetteroerbak.*koekenpan/s);
      await page.locator('#cookNext').click();
      assert.match(await page.locator('#cookTimerConflict').innerText(),/koekenpan.*Courgette eerste zijde/s);
      await page.locator('#cookActiveTimers button[data-action="remove"]').first().click();
      assert.equal(await page.locator('#cookTimerConflict').isVisible(),false);
      await page.keyboard.press('Escape');
      assert.deepEqual(errors,[]);
      await page.goto(url+'#recept/varkenshaas');
      await page.locator('#startCooking').click();
      assert.equal(await page.locator('[data-cook-timer-choice="0"]').count(),1);
      assert.equal(await page.locator('[data-cook-timer-choice="1"]').count(),1);
      await page.locator('[data-cook-timer-choice="1"]').click();
      assert.equal(await page.locator('#cookTimerMinutes').inputValue(),'2');
      await page.locator('[data-cook-timer-choice="0"]').click();
      assert.equal(await page.locator('#cookTimerMinutes').inputValue(),'7');
      await page.locator('#cookTimerStart').click();
      const planToggle=page.locator('.cook-plan summary');
      await planToggle.press('Enter');
      assert.equal(await page.locator('.cook-plan[open] li').count(),5);
      await planToggle.press('Enter');
      assert.equal(await page.locator('.cook-plan[open]').count(),0);
      assert.match(await page.locator('.cook-step-number').innerText(),/1 van 9/);
      assert.match(await page.locator('#cookActiveTimers button[data-action="toggle"]').first().innerText(),/pauz/i);
      await page.locator('#cookNext').click();
      assert.match(await page.locator('.cook-step-number').innerText(),/2 van 9/);
      assert.match(await page.locator('#cookActiveTimers button[data-action="toggle"]').first().innerText(),/pauz/i);
      await page.locator('#cookTimerStart').click();
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),2);
      await page.locator('#cookActiveTimers button[data-action="toggle"]').first().click();
      assert.match(await page.locator('#cookActiveTimers button[data-action="toggle"]').first().innerText(),/hervat/i);
      assert.match(await page.locator('#cookActiveTimers button[data-action="toggle"]').last().innerText(),/pauz/i);
      assert.equal(await page.locator('#cookTimerSummary').isVisible(),true);
      // Herladen is geen bewuste stopactie: beide timers blijven bij dezelfde bereiding.
      page.once('dialog',dialog=>dialog.accept());
      await page.reload();
      // Een beforeunload-dialog is browserafhankelijk; geen losse handler laten staan.
      page.removeAllListeners('dialog');
      await page.locator('#startCooking').click();
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),2);
      assert.match(await page.locator('.cook-step-number').innerText(),/2 van 9/);
      assert.match(await page.locator('#cookActiveTimers button[data-action="toggle"]').first().innerText(),/hervat/i);
      assert.equal(await page.locator('#cookRestoredTimers').isVisible(),true);
      page.once('dialog',dialog=>dialog.dismiss());
      await page.locator('#cookClose').click();
      assert.equal(await page.locator('#cookOverlay').isVisible(),true);
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),2);
      page.once('dialog',dialog=>dialog.dismiss());
      await page.locator('#cookRestart').click();
      assert.match(await page.locator('.cook-step-number').innerText(),/2 van 9/);
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),2);
      page.once('dialog',dialog=>dialog.accept());
      await page.locator('#cookRestart').click();
      assert.match(await page.locator('.cook-step-number').innerText(),/1 van 9/);
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),0);
      await page.locator('#cookClose').click();
      await page.goto(url+'#recept/gekruide-kipschnitzel');
      await page.locator('#startCooking').click();
      await page.locator('#cookRestart').click();
      for(let i=0;i<6&&!(await page.locator('#cookOverlay h3').innerText()).includes('Schnitzels bakken');i++)await page.locator('#cookNext').click();
      assert.match(await page.locator('#cookOverlay h3').innerText(),/Schnitzels bakken/);
      // Simuleer een verborgen tabblad, zonder een fysiek mobiel alarm te claimen.
      await page.evaluate(()=>{
       window.__timerVisibility='hidden';window.__timerVibrations=0;
       Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__timerVisibility});
       Object.defineProperty(navigator,'vibrate',{configurable:true,value:()=>{window.__timerVibrations++;return true}});
      });
      await page.locator('#cookTimerMinutes').fill('0');
      await page.locator('#cookTimerSeconds').fill('1');
      await page.locator('#cookTimerStart').click();
      const repeat=page.locator('#cookActiveTimers button[data-action="repeat"]');
      await repeat.waitFor({state:'visible'});
      assert.match(await repeat.innerText(),/Volgende kant/);
      assert.match(await page.locator('#cookTimerSummaryText').innerText(),/afgelopen/);
      assert.equal(await page.evaluate(()=>window.__timerVibrations),0);
      await page.evaluate(()=>{window.__timerVisibility='visible';document.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('visibilitychange'));});
      assert.equal(await page.evaluate(()=>window.__timerVibrations),1);
      await page.evaluate(()=>{delete document.visibilityState;delete navigator.vibrate;delete window.__timerVisibility;delete window.__timerVibrations;});
      await repeat.click();
      assert.equal(await page.locator('#cookActiveTimers [data-timer-id]').count(),1);
      await repeat.waitFor({state:'visible'});
      await page.locator('#cookActiveTimers button[data-action="extend"]').click();
      await page.locator('#cookNext').click();
      page.once('dialog',dialog=>dialog.dismiss());
      await page.locator('#cookNext').click();
      assert.equal(await page.locator('#cookNext').innerText(),'Afronden');
      page.once('dialog',dialog=>dialog.accept());
      await page.locator('#cookNext').click();
      assert.equal(await page.locator('#finishSave').isVisible(),true);
      await page.locator('#finishSkip').click();
      await page.locator('#startCooking').click();
      // Een vertraagd wake-lock verzoek mag na uitschakelen geen lock achterlaten.
      await page.evaluate(()=>{
       window.__wakeReleased=0;
       Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:()=>new Promise(resolve=>{window.__resolveWake=()=>resolve({release:async()=>{window.__wakeReleased++},addEventListener:()=>{}})})}});
      });
      await page.locator('#cookStayAwake').click();
      await page.waitForFunction(()=>typeof window.__resolveWake==='function');
      await page.locator('#cookStayAwake').click();
      await page.evaluate(()=>window.__resolveWake());
      await page.waitForFunction(()=>window.__wakeReleased===1);
      assert.equal(await page.locator('#cookStayAwake').getAttribute('aria-pressed'),'false');
      await page.evaluate(()=>{delete navigator.wakeLock;delete window.__resolveWake;delete window.__wakeReleased});
      await page.locator('#cookClose').click();
      assert.deepEqual(errors,[]);
      await context.close();
      const isolated=await browser.newContext({viewport:{width,height:900},locale:'nl-NL',timezoneId:'Europe/Amsterdam',serviceWorkers:'block',reducedMotion:'reduce'});
      await isolated.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.fulfill({status:200,contentType:'application/javascript',body:''}));
      await isolated.route('**/cloud-config.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:'window.COOKBOOK_CLOUD_CONFIG={active:false};'}));
      page=await isolated.newPage();page.setDefaultTimeout(10000);
      const integratedErrors=[];page.on('pageerror',error=>integratedErrors.push(error.message));
      await testIntegratedJourney(page,width);
      assert.deepEqual(integratedErrors,[]);
      results.push({width,passed:true,journey:'Samenstellen → delen → voorraad/boodschappen → hervatten → koken → halve portie'});
      await isolated.close();
      const performanceContext=await browser.newContext({viewport:{width,height:900},locale:'nl-NL',timezoneId:'Europe/Amsterdam',serviceWorkers:'block',reducedMotion:'reduce'});
      await performanceContext.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.fulfill({status:200,contentType:'application/javascript',body:''}));
      await performanceContext.route('**/cloud-config.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:'window.COOKBOOK_CLOUD_CONFIG={active:false};'}));
      page=await performanceContext.newPage();page.setDefaultTimeout(15000);
      const performanceErrors=[];page.on('pageerror',error=>performanceErrors.push(error.message));
      await testMobileResponsiveness(page,width);
      assert.deepEqual(performanceErrors,[]);
      await performanceContext.close();
      page=null;
    }
  } catch (error) {
    results.push({ passed: false, error: error.message });
    if (page && !page.isClosed()) await page.screenshot({ path: path.join(output, 'fout.png'), fullPage: true }).catch(() => {});
    console.error(error);
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(output, 'resultaten.json'), JSON.stringify(results, null, 2));
    if (browser) await browser.close();
    server.kill();
  }
})();
