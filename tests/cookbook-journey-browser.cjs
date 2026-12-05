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
const recipe = JSON.parse(fs.readFileSync(path.join(root, '_site/recepten.json'), 'utf8'))
  .find(item => item.id === 'klassieke-saucijzenbroodjes');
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
      page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));

      await page.goto(url);
      await page.locator('#cards .card').last().waitFor();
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
      await pastry.locator('input[type="checkbox"]').check();
      await page.reload();
      assert.equal(await pastry.locator('input[type="checkbox"]').isChecked(), true);
      assert.match(await page.locator('#basketProgress').innerText(), /^1 van /);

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
      await page.getByRole('link',{name:'Pas maaltijd aan'}).click();
      await page.reload();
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
      assert.deepEqual(await page.locator('[data-part="side"]:checked').evaluateAll(nodes=>nodes.map(n=>n.value)),['rijst']);
      assert.ok(await page.locator('#composeDivideVeg').isChecked());
      assert.equal(await page.locator(width===390?'#composePreview':'#composeSummary').innerText(),width===390?'Kipschnitzel · Sperziebonen · Honingwortels +1 · 4 personen':'4 onderdelen gekozen · 4 personen');
      await page.locator('[data-category-jump="side"]').click();
      await page.locator('[value="rosti"]').check();
      assert.ok(await page.locator('[value="rijst"]').isChecked());
      assert.equal(await page.locator('[data-part="side"]:checked').count(),2);
      assert.deepEqual(errors,[]);
      await page.goto(url+'#recept/varkenshaas');
      await page.locator('#startCooking').click();
      await page.locator('#cookTimerStart').click();
      const planToggle=page.locator('.cook-plan summary');
      await planToggle.press('Enter');
      assert.equal(await page.locator('.cook-plan[open] li').count(),5);
      await planToggle.press('Enter');
      assert.equal(await page.locator('.cook-plan[open]').count(),0);
      assert.match(await page.locator('.cook-step-number').innerText(),/1 van 9/);
      assert.match(await page.locator('#cookTimerStart').innerText(),/pauz/i);
      await page.locator('#cookNext').click();
      assert.match(await page.locator('.cook-step-number').innerText(),/2 van 9/);
      assert.match(await page.locator('#cookTimerStart').innerText(),/pauz/i);
      assert.deepEqual(errors,[]);
      await context.close();
      page = null;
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
