'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const {chromium}=require('playwright');
const host='http://127.0.0.1:8777',output='mobile-touch-audit';
const steps=[],delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
fs.mkdirSync(output,{recursive:true});
const server=spawn('python3',['-m','http.server','8777','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
async function scan(page,label,viewport){
 const items=await page.evaluate(()=>{
  const selectors='button, header a, a.btn, a.primary-nav-link, .pill, input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="file"]), textarea, select, summary, .shop label, .basket-product-row label, .pantry-product label, .recipe-ingredient-list label';
  const nodes=[...new Set([...document.querySelectorAll(selectors)])];
  return nodes.filter(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect();
   return r.width>=5&&r.height>=5&&s.visibility!=='hidden'&&s.display!=='none'&&
    r.left<innerWidth&&r.right>0&&r.bottom>0&&r.top<innerHeight*12&&
    !e.closest('[hidden]')&&!e.disabled;
  }).map(e=>{
   const r=e.getBoundingClientRect();
   return {
    id:e.id||null,tag:e.tagName.toLowerCase(),
    selector:e.className&&typeof e.className==='string'?e.className.slice(0,80):'',
    text:(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||'').trim().replace(/\s+/g,' ').slice(0,55),
    w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10,
    min:Math.round(Math.min(r.width,r.height)*10)/10
   };
  });
 });
 const small=items.filter(x=>x.w<44||x.h<44);
 const scroll=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
 const row={label,viewport,targets:items.length,small,scroll};
 steps.push(row);
 console.log('SCHERM '+label+' '+viewport+'px: '+items.length+' controls, '+small.length+' klein, horizontale overflow '+(scroll.scrollWidth-scroll.width));
 for(const obj of small.slice(0,30))console.log('  KLEIN '+JSON.stringify(obj));
 await page.screenshot({path:output+'/'+label+'-'+viewport+'.png',fullPage:false});
}
async function withPage(width,fn){
 const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:'nl-NL',serviceWorkers:'block'});
 await ctx.route('**/cloud-config.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:'window.COOKBOOK_CLOUD_CONFIG={active:false};'}));
 const page=await ctx.newPage();
 try{await fn(page);}finally{await ctx.close();}
}
async function scanRecipeWidths(){
 const cases=require('../recepten.json').flatMap(recipe=>
  ['klassiek',...(recipe.variants||[]).map(v=>v.id)].flatMap(variant=>
   [...new Set([recipe.servings,1])].map(servings=>({id:recipe.id,variant,servings}))));
 const measurements=[];
 for(const width of [320,360,390,412]){
  await withPage(width,async page=>{
   await page.goto(host+'/index.html',{waitUntil:'domcontentloaded'});
   await page.locator('#cards .card').first().waitFor();
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   for(const {id,variant,servings} of cases){
    const params=new URLSearchParams({porties:servings});
    if(variant!=='klassiek')params.set('variant',variant);
    await page.evaluate(hash=>{location.hash=hash;},'#recept/'+encodeURIComponent(id)+'?'+params);
    const detail=page.locator('#detail[data-recipe-id="'+id+'"][data-variant-id="'+variant+'"][data-current-servings="'+servings+'"]');
    await detail.locator('#startCooking').waitFor({state:'visible'});
    const scrollWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
    measurements.push({id,variant,servings,width,scrollWidth});
   }
  });
 }
 fs.writeFileSync(output+'/receptbreedtes.json',JSON.stringify(measurements,null,2));
 const failures=measurements.filter(m=>m.scrollWidth>m.width);
 console.log('RECEPTDETAILS '+measurements.length+' metingen, '+failures.length+' te breed');
 if(!measurements.length||failures.length){
  console.log(JSON.stringify(failures));
  process.exitCode=1;
 }
}
(async()=>{
 try{
  for(let i=0;i<50;i++){try{if((await fetch(host+'/index.html',{method:'HEAD'})).ok)break;}catch(error){}if(i===49)throw Error('Server niet bereikbaar');await delay(200);}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  await scanRecipeWidths();
  for(const width of [390,320]){
   await withPage(width,async page=>{
    await page.goto(host+'/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#cards .card').first().waitFor();
    await scan(page,'receptoverzicht',width);
    await page.goto(host+'/index.html#recept/bruschetta',{waitUntil:'domcontentloaded'});
    await page.locator('#startCooking').waitFor();
    await scan(page,'receptdetail',width);
    await page.locator('#startCooking').click();
    await page.locator('#cookOverlay').waitFor({state:'visible'});
    await scan(page,'kookmodus',width);
   });
   await withPage(width,async page=>{
    await page.goto(host+'/index.html#recept/bruschetta',{waitUntil:'domcontentloaded'});
    await page.locator('#addBasket').waitFor({state:'visible'});
    await page.locator('#addBasket').click();
    await page.locator('#goBasket').click();
    await page.locator('#basket .basket-product-row').first().waitFor();
    await page.locator('#basketExtra').fill('200 g kip');
    await page.locator('#basketSuggestions button').first().waitFor();
    await scan(page,'boodschappen',width);
    // End text entry as a shopper would before scrolling the fixed toolbar.
    await page.locator('#basketExtra').press('Tab');
    const exportIds=['copyBasket','shareBasket','basketExportSettings'];
    async function toolbarTargets(){
     const results=await page.evaluate(ids=>ids.map(id=>{
      const button=document.getElementById(id),r=button.getBoundingClientRect();
      const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
      return {id,x,y,inside:r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1,
       hit:button.contains(hit),hitTag:hit?.tagName,hitId:hit?.id,
       scrollY,viewport:{width:innerWidth,height:innerHeight,visualTop:visualViewport?.offsetTop,visualLeft:visualViewport?.offsetLeft,scale:visualViewport?.scale}};
     }),exportIds);
     if(!results.every(r=>r.inside&&r.hit))throw Error('Exportacties moeten binnen het scherm liggen en aanklikbaar zijn: '+JSON.stringify(results));
     return results;
    }
    await page.evaluate(()=>window.scrollTo(0,0));await toolbarTargets();
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await toolbarTargets();
    // A real touchscreen action on the verified viewport coordinate avoids
    // locator.click's automatic scrolling of fixed elements in mobile Chromium.
    const settings=(await toolbarTargets()).find(r=>r.id==='basketExportSettings');
    console.log('EXPORT-TIK '+JSON.stringify(settings));
    await page.touchscreen.tap(settings.x,settings.y);
    await page.waitForFunction(()=>document.getElementById('basketExportPanel').open===true,{},{timeout:5000});
    if(!await page.locator('#basketExportFormat').isVisible())throw Error('Een tik op exportinstellingen moet de indeling openen.');
    await scan(page,'boodschappen-exportinstellingen',width);
    await page.locator('#basketExportPanel>summary').click();
    await page.locator('#basketWakePanel>summary').click();
    await scan(page,'boodschappen-scherm-aanhouden',width);
    await page.locator('#basketWakePanel>summary').click();
    await page.locator('#basketExtra').fill('');
    await page.locator('#basketOrderPanel>summary').click();
    await scan(page,'boodschappen-winkelvolgorde',width);
    await page.locator('#basketOrderPanel>summary').click();
    const first=page.locator('.basket-primary .basket-product-row').first();
    await first.locator('.basket-product-detail>summary').click();
    await scan(page,'boodschappen-productbewerking',width);
    await first.locator('.basket-product-detail>summary').click();
    const checkbox=first.locator('input[type="checkbox"]');
    const key=await checkbox.getAttribute('data-basket-item');
    const activeBefore=await page.locator('.basket-primary [data-basket-item]').count();
    await checkbox.click();
    const completed=page.locator('#basketDonePanel [data-basket-item]');
    if(await completed.count()!==1||await completed.getAttribute('data-basket-item')!==key||!await completed.isChecked())throw Error('Het aangeklikte product moet afgevinkt naar Afgerond verhuizen');
    if(await page.locator('.basket-primary [data-basket-item]').count()!==activeBefore-1)throw Error('Afvinken moet precies één actieve regel verwijderen');
    await page.locator('#basketDonePanel>summary').click();
    await scan(page,'boodschappen-afgerond',width);
    await page.locator('#basketDonePanel>summary').click();
    await page.locator('#pantryPanel>summary').click();
    await scan(page,'voorraad',width);
   });
   await withPage(width,async page=>{
    await page.goto(host+'/voeding.html',{waitUntil:'domcontentloaded'});
    await page.locator('#diaryContent').waitFor({state:'visible'});
    await scan(page,'voedingsdagboek',width);
    const p=page.locator('#settingsMenu>summary');
    if(await p.count()){await p.click();await scan(page,'dagboekinstellingen',width);}
   });
   await withPage(width,async page=>{
    await page.goto(host+'/instellen-vaste-maaltijden.html',{waitUntil:'domcontentloaded'});
    await scan(page,'standaardmaaltijden',width);
   });
  }
 }catch(error){console.log('AUDITFOUT '+error.stack);process.exitCode=2;}
 finally{
  if(browser)await browser.close();
  server.kill();
  fs.writeFileSync(output+'/metingen.json',JSON.stringify(steps,null,2));
  console.log('AUDIT '+steps.length+' schermen, totaal '+steps.reduce((n,s)=>n+s.small.length,0)+' kleine targets');
  if(steps.length!==26||steps.some(s=>s.small.length||s.scroll.scrollWidth>s.scroll.width+2))process.exitCode=1;
 }
})().catch(e=>{console.log(e.stack);process.exitCode=2;server.kill();});
