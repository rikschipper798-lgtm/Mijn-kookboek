'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const workerSource=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'recepten.json'),'utf8'));
const baseUrl='https://example.test/Mijn-kookboek/';

function createWorker(recipes=catalog,{cacheMap=new Map(),source=workerSource}={}){
 const handlers={};
 const state={data:recipes,online:true,failImages:new Set(),imageBodies:new Map(),requests:[]};
 const keyFor=input=>new URL(typeof input==='string'?input:(input.url||String(input)),baseUrl).href;
 const networkFetch=async input=>{
  const uri=keyFor(input),relative=new URL(uri).pathname.replace('/Mijn-kookboek/','');
  state.requests.push(relative);
  if(!state.online)throw new Error('Geen netwerk');
  if(relative==='recepten.json'){
   return new Response(JSON.stringify(state.data),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(relative.startsWith('images/')){
   if(state.failImages.has(relative))return new Response('Niet gevonden',{status:404});
   return new Response(state.imageBodies.get(relative)||'foto:'+relative,{status:200});
  }
  return new Response('bestand:'+relative,{status:200});
 };
 const caches={
  async open(name){
   if(!cacheMap.has(name)){
    const items=new Map();
    cacheMap.set(name,{
     items,
     async match(input){const r=items.get(keyFor(input));return r?r.clone():undefined;},
     async put(input,response){items.set(keyFor(input),response.clone());},
     async add(input){
      const response=await networkFetch(input);
      if(!response.ok)throw new Error('HTTP '+response.status);
      await this.put(input,response);
     },
     async addAll(requests){
      for(const request of requests)await this.add(request);
     },
     async keys(){return [...items.keys()].map(url=>new Request(url));},
     async delete(input){return items.delete(keyFor(input));}
    });
   }
   return cacheMap.get(name);
  },
  async keys(){return [...cacheMap.keys()];},
  async delete(name){return cacheMap.delete(name);}
 };
 const scope={
  registration:{scope:baseUrl},
  addEventListener(name,fn){handlers[name]=fn;},
  clients:{async claim(){}},
  skipWaiting(){}
 };
 vm.runInNewContext(source,{
  self:scope,caches,Request,Response,URL,fetch:networkFetch,console
 },{filename:'sw.js'});
 const dispatch=async(name,request)=>{
  const lifecycle=[];
  let responsePromise;
  const event={
   request,
   waitUntil(p){lifecycle.push(Promise.resolve(p));},
   respondWith(p){responsePromise=Promise.resolve(p);}
  };
  assert.equal(typeof handlers[name],'function','geen handler voor '+name);
  handlers[name](event);
  const response=responsePromise?await responsePromise:null;
  await Promise.all(lifecycle);
  return response;
 };
 return {
  state,caches,dispatch,cacheMap,
  async install(){await dispatch('install');},
  async activate(){await dispatch('activate');},
  async fetchRecipe(){return dispatch('fetch',new Request(baseUrl+'recepten.json'));},
  async fetchImage(rel){return dispatch('fetch',new Request(baseUrl+rel));},
  async cacheFor(kind){
   const key=(await caches.keys()).find(x=>x.startsWith('mijn-kookboek-pwa-'+kind+'-'));
   assert.ok(key,'ontbrekende '+kind+' cache');
   return caches.open(key);
  }
 };
}

test('Installatie slaat iedere basisfoto en alle variantfoto’s op',async()=>{
 const pwa=createWorker();
 await pwa.install();
 const cache=await pwa.cacheFor('images');
 const expected=new Set(catalog.flatMap(r=>[r.image,...(r.variants||[]).map(v=>v.image)].filter(Boolean)));
 // Expliciet gemarkeerde recepten zonder foto voegen geen fictief cachepad toe.
 assert.ok(catalog.every(r=>r.image||(r.image===null&&r.imageNote?.trim())));
 assert.equal(cache.items.size,expected.size);
 for(const filename of expected)assert.ok(await cache.match(baseUrl+filename),'niet opgeslagen: '+filename);
});

test('Nieuwe recepten en aparte variantafbeeldingen worden zonder serviceworkerupdate opgeslagen',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 const photos=await pwa.cacheFor('images');
 assert.equal(photos.items.size,1);
 pwa.state.data=[
  catalog[0],
  {...catalog[0],id:'voorbeeld',image:'images/voorbeeld.webp',
   variants:[{id:'anders',image:'images/voorbeeld-variant.avif'}]}
 ];
 const response=await pwa.fetchRecipe();
 assert.equal(response.status,200);
 assert.equal(photos.items.size,3);
 assert.ok(await photos.match(baseUrl+'images/voorbeeld.webp'));
 assert.ok(await photos.match(baseUrl+'images/voorbeeld-variant.avif'));
 const core=await pwa.cacheFor('core');
 const cached=await (await core.match(baseUrl+'recepten.json')).json();
 assert.equal(cached.length,2);
});

test('Ontbrekende afbeelding blokkeert installatie niet en wordt later opnieuw geprobeerd',async()=>{
 const pwa=createWorker([catalog[0]]);
 const image=catalog[0].image;
 pwa.state.failImages.add(image);
 await pwa.install();
 const photos=await pwa.cacheFor('images');
 const core=await pwa.cacheFor('core');
 assert.ok(await core.match(baseUrl+'recepten.json'));
 assert.equal(await photos.match(baseUrl+image),undefined);
 pwa.state.failImages.delete(image);
 await pwa.fetchRecipe();
 assert.ok(await photos.match(baseUrl+image));
});

test('Offline worden de vooraf opgeslagen recepten en afbeeldingen uit de cache geladen',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 await pwa.activate();
 pwa.state.online=false;
 const picture=await pwa.fetchImage(catalog[0].image);
 assert.equal(picture.status,200);
 assert.equal(await picture.text(),'foto:'+catalog[0].image);
 const recipes=await pwa.fetchRecipe();
 assert.equal(recipes.status,200);
 const data=await recipes.json();
 assert.equal(data.length,1);
});

test('Varianten met hetzelfde pad veroorzaken geen dubbele downloads',async()=>{
 const recipe={...catalog[0],variants:[{id:'zelfde-foto',image:catalog[0].image}]};
 const pwa=createWorker([recipe]);
 await pwa.install();
 const photos=await pwa.cacheFor('images');
 assert.equal(photos.items.size,1);
 assert.equal(pwa.state.requests.filter(p=>p===catalog[0].image).length,1);
});

test('Onveilige afbeeldingen uit JSON worden niet door de serviceworker opgevraagd',async()=>{
 const recipe={...catalog[0],image:'images/../../extern.png',
  variants:[{id:'veilig',image:'images/veilig.avif'},{id:'verkeerd',image:'https://example.test/other.png'}]};
 const pwa=createWorker([recipe]);
 await pwa.install();
 const photos=await pwa.cacheFor('images');
 assert.equal(photos.items.size,1);
 assert.ok(await photos.match(baseUrl+'images/veilig.avif'));
 assert.equal(pwa.state.requests.some(p=>p.includes('extern.png')),false);
});

test('Bij activeren worden oudere serviceworkercaches opgeruimd',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.caches.open('mijn-kookboek-pwa-images-oud');
 await pwa.install();
 await pwa.activate();
 assert.equal((await pwa.caches.keys()).includes('mijn-kookboek-pwa-images-oud'),false);
});

test('Voorraadmodule is offline beschikbaar na de eerste installatie',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 const core=await pwa.cacheFor('core');
 const script=await core.match(baseUrl+'pantry.js');
 assert.ok(script,'pantry.js moet in de basisbestanden-cache staan');
 pwa.state.online=false;
 const response=await pwa.dispatch('fetch',new Request(baseUrl+'pantry.js'));
 assert.equal(response.status,200);
 assert.match(await response.text(),/pantry\.js/);
});

test('Inlogbibliotheek is offline beschikbaar na een online PWA-installatie',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 const cache=await pwa.cacheFor('core');
 assert.ok(await cache.match('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0'),
   'De externe inlogbibliotheek moet worden opgeslagen voor offline herstel');
 pwa.state.online=false;
 const request=new Request('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0',{mode:'no-cors'});
 const response=await pwa.dispatch('fetch',request);
 assert.equal(response.status,200);
 assert.match(await response.text(),/supabase-js@2\.119\.0/);
});

test('Versleutelde back-upmodule blijft offline beschikbaar in de PWA',async()=>{
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 const core=await pwa.cacheFor('core');
 const cached=await core.match(baseUrl+'voeding-backup.js');
 assert.ok(cached,'De back-upmodule moet gecachet zijn.');
 pwa.state.online=false;
 const response=await pwa.dispatch('fetch',new Request(baseUrl+'voeding-backup.js'));
 assert.equal(response.status,200);
 assert.match(await response.text(),/voeding-backup\.js/);
});

test('Porties en historische voedingswaarden blijven offline beschikbaar',async()=>{
 const pwa=createWorker([catalog[0]]);await pwa.install();pwa.state.online=false;
 const response=await pwa.dispatch('fetch',new Request(baseUrl+'nutrition-entries.js'));
 assert.equal(response.status,200);assert.match(await response.text(),/nutrition-entries\.js/);
});

test('Cloudmodule blijft actueel en werkt na de installatie ook offline',async()=>{
 const html=fs.readFileSync(path.join(root,'voeding.html'),'utf8');
 const match=html.match(/<script src="\.{1}\/voeding-cloud\.js\?v=([\w-]+)"><\/script>/);
 assert.ok(match,'De pagina moet een versiequery voor de cloudmodule gebruiken');
 const pwa=createWorker([catalog[0]]);
 await pwa.install();
 const scriptPath='voeding-cloud.js?v='+match[1],request=new Request(baseUrl+scriptPath);
 const first=await pwa.dispatch('fetch',request);
 assert.equal(first.status,200);
 assert.match(await first.text(),/bestand:voeding-cloud\.js/);
 assert.ok(pwa.state.requests.includes('voeding-cloud.js'),'De huidige code wordt online opgehaald');
 pwa.state.online=false;
 const offlineResponse=await pwa.dispatch('fetch',request);
 assert.equal(offlineResponse.status,200);
 assert.match(await offlineResponse.text(),/voeding-cloud\.js/);
 // Nog niet eerder bezochte versiequery moet via het basisbestand offline kunnen starten.
 const offlineUnknown=await pwa.dispatch('fetch',new Request(baseUrl+'voeding-cloud.js?v=niet-eerder-gebruikt'));
 assert.equal(offlineUnknown.status,200);
 assert.match(await offlineUnknown.text(),/bestand:voeding-cloud\.js/);
});

test('Offline navigatie met een query behoudt de juiste vooraf opgeslagen pagina',async()=>{
 const pwa=createWorker([catalog[0]]);await pwa.install();pwa.state.online=false;
 for(const page of ['index.html','voeding.html','privacy.html','instellen-vaste-maaltijden.html']){
  const response=await pwa.dispatch('fetch',{url:baseUrl+page+'?test=1',method:'GET',mode:'navigate'});
  assert.equal(response.status,200,page);assert.equal(await response.text(),'bestand:'+page);
 }
 const home=await pwa.dispatch('fetch',{url:baseUrl+'?test=1',method:'GET',mode:'navigate'});
 assert.equal(await home.text(),'bestand:index.html');
 const unknown=await pwa.dispatch('fetch',{url:baseUrl+'niet-bestaand.html',method:'GET',mode:'navigate'});
 assert.equal(unknown.status,503);
});
test('Elke lokale script- en linkafhankelijkheid van een offline pagina is gepubliceerd en offline bereikbaar',async()=>{
 const {PUBLIC_FILES}=require('../scripts/build-site.cjs');
 const pwa=createWorker([catalog[0]]);await pwa.install();pwa.state.online=false;
 for(const page of ['index.html','voeding.html','privacy.html','instellen-vaste-maaltijden.html']){
  const html=fs.readFileSync(path.join(root,page),'utf8');
  for(const match of html.matchAll(/<(?:script\b[^>]*\bsrc|link\b[^>]*\bhref)=["']([^"']+)["']/gi)){
   const url=new URL(match[1],baseUrl+page);
   if(url.origin!==new URL(baseUrl).origin)continue;
   const asset=url.pathname.slice(new URL(baseUrl).pathname.length);
   assert.ok(PUBLIC_FILES.includes(asset)||asset.startsWith('icons/'),page+': niet gepubliceerd '+asset);
   const response=await pwa.dispatch('fetch',new Request(url.href));
   assert.ok(response&&response.ok,page+': offline niet bereikbaar '+asset);
  }
 }
 const core=await pwa.cacheFor('core');
 for(const url of core.items.keys()){
  const entry=new URL(url);
  if(entry.origin!==new URL(baseUrl).origin)continue;
  const asset=entry.pathname.slice(new URL(baseUrl).pathname.length);
  assert.ok(PUBLIC_FILES.includes(asset)||asset.startsWith('icons/'),'offline bestand niet gepubliceerd: '+asset);
 }
});
test('Eén cloudclientlader en de serviceworker gebruiken dezelfde vastgepinde SDK',()=>{
 const urls=['cloud-client.js','sw.js'].map(file=>{
  const source=fs.readFileSync(path.join(root,file),'utf8');
  const match=source.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@\d+\.\d+\.\d+/);
  assert.ok(match,file+': SDK-versie ontbreekt');return match[0];
 });
 assert.equal(new Set(urls).size,1);
});

test('Een gewone app-update hergebruikt de v26-fotocache en laadt alleen nieuwe afbeeldingen',async()=>{
 const oldSource=workerSource.replace(/const CACHE_VERSION='[^']+';/,"const CACHE_VERSION='2026-11-29-voedingsdagboek-v26';");
 const first=createWorker([catalog[0]],{source:oldSource});await first.install();await first.activate();
 const added={...catalog[0],id:'nieuw',image:'images/nieuw.webp'};
 const next=createWorker([catalog[0],added],{cacheMap:first.cacheMap});await next.install();await next.activate();
 assert.equal(next.state.requests.filter(x=>x.startsWith('images/')).length,1);
 assert.ok(next.state.requests.includes(added.image));
 assert.ok(!(await next.caches.keys()).includes('mijn-kookboek-pwa-core-2026-11-29-voedingsdagboek-v26'));
 const photos=await next.cacheFor('images');assert.equal(photos.items.size,2);
 next.state.online=false;
 assert.equal(await (await next.fetchImage(catalog[0].image)).text(),'foto:'+catalog[0].image);
 assert.equal(await (await next.fetchImage(added.image)).text(),'foto:'+added.image);
});
test('Een bestaande foto met dezelfde naam wordt bij online bekijken vernieuwd',async()=>{
 const pwa=createWorker([catalog[0]]);await pwa.install();
 const image=catalog[0].image;pwa.state.imageBodies.set(image,'gewijzigde foto');
 assert.equal(await (await pwa.fetchImage(image)).text(),'foto:'+image);
 pwa.state.online=false;
 assert.equal(await (await pwa.fetchImage(image)).text(),'gewijzigde foto');
});
test('Voorraadmodule wordt online vernieuwd en blijft offline beschikbaar',async()=>{
 const pwa=createWorker([catalog[0]]);await pwa.install();pwa.state.requests.length=0;
 const request=new Request(baseUrl+'pantry.js');
 assert.equal((await pwa.dispatch('fetch',request)).status,200);
 assert.ok(pwa.state.requests.includes('pantry.js'));
 pwa.state.online=false;assert.equal((await pwa.dispatch('fetch',request)).status,200);
});

test('De bijgewerkte kerstdinerillustratie vervangt het receptpad zonder de fotocache te wissen',async()=>{
 const recipe=catalog.find(r=>r.id==='kerstmenu-18-personen-ofyr-bavette-varkenshaas');
 const previous='images/kerstmenu-18-personen-ofyr-bavette-varkenshaas.webp';
 const pwa=createWorker([{...recipe,image:previous}]);
 await pwa.install();
 const photos=await pwa.cacheFor('images');
 assert.ok(await photos.match(baseUrl+previous));
 assert.notEqual(recipe.image,previous);
 pwa.state.data=[recipe];
 await pwa.fetchRecipe();
 assert.ok(await photos.match(baseUrl+recipe.image));
 assert.ok(await photos.match(baseUrl+previous));
 pwa.state.online=false;
 const offlineRecipe=await (await pwa.fetchRecipe()).json();
 assert.equal(offlineRecipe[0].image,recipe.image);
 const picture=await pwa.fetchImage(recipe.image);
 assert.equal(picture.status,200);
 assert.equal(await picture.text(),'foto:'+recipe.image);
});
