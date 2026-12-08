'use strict';
// Bestandsversie: verhoog deze waarde bij wijzigingen aan offline infrastructuur.
// index.html en recepten.json worden online altijd opnieuw opgehaald.
const CACHE_VERSION='2026-12-08-boodschappen-integrale-kwaliteitscontrole';
const CORE_CACHE='mijn-kookboek-pwa-core-'+CACHE_VERSION;
// Foto's hebben een eigen cacheversie. Behoud v26 zodat gewone code-updates
// niet alle bestaande foto's opnieuw downloaden. Verhoog alleen bij een
// bewuste wijziging aan het fotocachebeleid of volledige foto-invalidering.
const IMAGE_CACHE_VERSION='2026-11-29-voedingsdagboek-v26';
const IMAGE_CACHE='mijn-kookboek-pwa-images-'+IMAGE_CACHE_VERSION;
const CACHE_PREFIX='mijn-kookboek-pwa-';
const SCOPE=self.registration.scope;
const ROOT=new URL('./',SCOPE);
const CLOUD_SDK_URL='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0';
const CORE_ASSETS=['index.html','voeding.html','voeding-cloud.js','voeding-backup.js','personal-cloud.js','cloud-config.js','instellen-vaste-maaltijden.html','privacy.html','ingredients.js','pantry.js','recipe-scaling.js','recipe-search.js','recipe-basket.js', 'meal-composer.js','recipe-cook-mode.js','nutrition-entries.js','nutrition-diary.js', 'account-data.js', 'cloud-client.js', 'conflict-review.js', 'account-manager.js', 'account.css','recepten.json','manifest.webmanifest',
 'icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
// Afbeeldingen komen uit dezelfde receptenlijst die de website gebruikt.
// Zowel basisrecepten als varianten worden meegenomen. Dubbele paden slechts één keer.
function recipeImagePaths(data){
 if(!Array.isArray(data))return [];
 const unique=new Set();
 const add=path=>{
  if(typeof path!=='string'||!/^images\/[A-Za-z0-9_.\/-]+\.(?:webp|avif|png|jpe?g|svg)$/i.test(path))return;
  if(path.split('/').includes('..')||path.includes('//'))return;
  unique.add(path);
 };
 for(const recipe of data){
  if(!recipe||typeof recipe!=='object')continue;
  add(recipe.image);
  if(Array.isArray(recipe.variants)){
   for(const variant of recipe.variants)if(variant&&typeof variant==='object')add(variant.image);
  }
 }
 return [...unique];
}
// Kleine parallelle batches om de verbinding niet onnodig te belasten.
// Ontbrekende afbeeldingen blokkeren het offline beschikbaar maken van recepten nooit.
async function syncRecipeImages(data){
 const paths=recipeImagePaths(data);
 const photos=await caches.open(IMAGE_CACHE);
 let index=0,loaded=0,failed=0;
 await Promise.all(Array.from({length:Math.min(4,paths.length)},async()=>{
  while(index<paths.length){
   const path=paths[index++];
   const request=new Request(new URL(path,ROOT),{cache:'reload'});
   try{
    if(await photos.match(request))continue;
    const response=await fetch(request);
    if(!response.ok)throw new Error('HTTP '+response.status);
    await photos.put(request,response.clone());
    loaded++;
   }catch(error){failed++;}
  }
 }));
 if(failed)console.warn('Offline afbeeldingen: '+failed+' van '+paths.length+' nog niet opgeslagen; volgende online bezoek probeert opnieuw.');
 return {total:paths.length,loaded,failed};
}
async function syncRecipeImagesFromResponse(response){
 try{return await syncRecipeImages(await response.json())}
 catch(error){
  console.warn('Offline afbeeldingensynchronisatie kon niet worden uitgevoerd.',error);
  return null;
 }
}

async function cacheCloudSdk(){
 // Offline hervatten vereist ook de inlogbibliotheek. Dit is best-effort:
 // CDN-storingen mogen de installatie van de bestaande recepten-PWA niet blokkeren.
 try{
  const cache=await caches.open(CORE_CACHE);
  const request=new Request(CLOUD_SDK_URL,{mode:'no-cors'});
  const response=await fetch(request);
  if(response.ok||response.type==='opaque')await cache.put(request,response.clone());
 }catch(error){console.warn('De inlogbibliotheek is nog niet offline opgeslagen.',error);}
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  // Zonder volledig basisscherm en recepten activeren we niet als offline app.
  const core=await caches.open(CORE_CACHE);
  await core.addAll(CORE_ASSETS.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
  await cacheCloudSdk();
  // Gebruik de zojuist opgeslagen receptgegevens als bron voor alle foto's.
  // Bij een ontbrekende foto werkt het kookboek offline verder.
  const recipeResponse=await core.match(new URL('recepten.json',ROOT));
  if(recipeResponse)await syncRecipeImagesFromResponse(recipeResponse);
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keep=new Set([CORE_CACHE,IMAGE_CACHE]);
  const all=await caches.keys();
  await Promise.all(all.filter(k=>k.startsWith(CACHE_PREFIX)&&!keep.has(k)).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener('message',event=>{
 if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();
});
async function networkFirst(request,cacheName,fallbackUrl=null,onNetworkUpdate=null){
 const cache=await caches.open(cacheName);
 try{
  const response=await fetch(request);
  if(response.ok){
   try{await cache.put(request,response.clone())}catch(e){}
   if(onNetworkUpdate)onNetworkUpdate(response.clone());
   return response;
  }
  const previous=await cache.match(request)||(fallbackUrl?await cache.match(fallbackUrl):null);
  return previous||response;
 }catch(error){
  const previous=await cache.match(request)||(fallbackUrl?await cache.match(fallbackUrl):null);
  if(previous)return previous;
  return new Response('Offline en dit bestand is nog niet opgeslagen.',{
   status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 }
}
async function cacheFirst(request,cacheName,{allowOpaque=false,offlineMessage='Offline'}={}){
 const cache=await caches.open(cacheName);
 const stored=await cache.match(request);
 if(stored)return stored;
 try{
  const response=await fetch(request);
  if(response.ok||(allowOpaque&&response.type==='opaque'))try{await cache.put(request,response.clone())}catch(e){}
  return response;
 }catch(error){
  return new Response('',{status:503,statusText:offlineMessage});
 }
}
async function imageWithRefresh(event){
 const request=event.request;
 const cache=await caches.open(IMAGE_CACHE);
 const previous=await cache.match(request);
 const update=(async()=>{
  const response=await fetch(request);
  if(response.ok)try{await cache.put(request,response.clone())}catch(e){}
  return response;
 })();
 if(previous){
  event.waitUntil(update.catch(()=>{}));
  return previous;
 }
 try{return await update}catch(error){
  return new Response('',{status:503,statusText:'Offline'});
 }
}
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 // Alleen de exact gepinde, publieke inlogbibliotheek valt onder deze cross-origin cache.
 if(url.href===CLOUD_SDK_URL){
  event.respondWith(cacheFirst(request,CORE_CACHE,{allowOpaque:true,offlineMessage:'Inlogbibliotheek is offline nog niet opgeslagen'}));
  return;
 }
 if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 const pathname=url.pathname.slice(ROOT.pathname.length);
 if(request.mode==='navigate'||pathname===''||pathname==='index.html'){
  // A query string may change the route, but not the underlying cached page.
  // Unknown pages must not silently display the cookbook while offline.
  const page=pathname===''?'index.html':pathname;
  const fallback=page.endsWith('.html')&&CORE_ASSETS.includes(page)?new URL(page,ROOT):null;
  event.respondWith(networkFirst(request,CORE_CACHE,fallback));
 }else if(pathname==='recepten.json'){
  event.respondWith(networkFirst(request,CORE_CACHE,null,response=>{
   // Zodra online een gewijzigde receptenlijst binnenkomt, worden ook nieuwe
   // receptfoto's en variantfoto's offline opgeslagen, zonder nieuwe sw.js-versie.
   event.waitUntil(syncRecipeImagesFromResponse(response));
  }));
 }else if(pathname.startsWith('images/')){
  event.respondWith(imageWithRefresh(event));
 }else if(pathname==='cloud-config.js'){
  // Public client configuration must refresh when the cloud backend is enabled.
  event.respondWith(networkFirst(request,CORE_CACHE));
 }else if(['account-data.js','cloud-client.js','conflict-review.js','account-manager.js','account.css'].includes(pathname)||pathname==='ingredients.js'||pathname==='pantry.js'||pathname==='recipe-scaling.js'||pathname==='recipe-search.js'||pathname==='meal-composer.js'||pathname==='recipe-basket.js'||pathname==='recipe-cook-mode.js'||pathname==='nutrition-entries.js'||pathname==='nutrition-diary.js'||pathname==='voeding-cloud.js'||pathname==='voeding-backup.js'||pathname==='personal-cloud.js'){
  // Pagina en cloudmodule moeten dezelfde versie gebruiken. De versiequery
  // voorkomt een cachetreffer op een oudere module; fallback werkt ook offline.
  event.respondWith(networkFirst(request,CORE_CACHE,new URL(pathname,ROOT)));
 }else if(pathname==='manifest.webmanifest'||pathname.startsWith('icons/')){
  event.respondWith(cacheFirst(request,CORE_CACHE));
 }
});


