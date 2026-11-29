/* Eén Supabase-client per pagina, ook wanneer beide gegevensonderdelen starten. */
(function(root){
 'use strict';let promise;
 root.CookbookClient={get(){
  if(promise)return promise;
  promise=(async()=>{
   if(typeof root.supabase?.createClient!=='function')await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0';script.async=true;
    const fail=message=>{script.remove();reject(Error(message));};
    script.onload=()=>typeof root.supabase?.createClient==='function'?resolve():fail('De inlogdienst is niet beschikbaar.');
    script.onerror=()=>fail('De inlogdienst kon niet worden geladen.');
    document.head.appendChild(script);
   });
   if(typeof root.supabase?.createClient!=='function')throw Error('De inlogdienst is niet beschikbaar.');
   const config=root.COOKBOOK_CLOUD_CONFIG;
   return root.supabase.createClient(config.url.replace(/\/$/,''),config.publishableKey,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
   });
  })().catch(error=>{promise=null;throw error;});return promise;
 }};
})(window);
