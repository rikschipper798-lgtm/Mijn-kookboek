'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const source=read('cloud-client.js');
function harness(){
 const scripts=[],calls=[],client={auth:{}};
 const window={COOKBOOK_CLOUD_CONFIG:{url:'https://test.example/',publishableKey:'public-test-key'}};
 const document={createElement(){return {removed:false,remove(){this.removed=true;}}},head:{appendChild(script){scripts.push(script);}}};
 vm.runInNewContext(source,{window,document,Promise,Error});
 const enableSdk=()=>{window.supabase={createClient(...args){calls.push(args);return client;}}};
 return {window,scripts,calls,client,enableSdk,get:()=>window.CookbookClient.get()};
}
test('Twee gelijktijdige cloudstarters delen één SDK-load, promise en client',async()=>{
 const h=harness();const a=h.get(),b=h.get();
 assert.equal(a,b);assert.equal(h.scripts.length,1);
 h.enableSdk();h.scripts[0].onload();
 assert.equal(await a,h.client);assert.equal(await b,h.client);assert.equal(await h.get(),h.client);
 assert.equal(h.calls.length,1);assert.equal(h.calls[0][0],'https://test.example');
 assert.equal(h.calls[0][1],'public-test-key');assert.equal(JSON.stringify(h.calls[0][2]),JSON.stringify({auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}));
});
test('Een mislukte SDK-download wordt opgeruimd en een volgende poging kan slagen',async()=>{
 const h=harness();const first=h.get();h.scripts[0].onerror();
 await assert.rejects(first,/kon niet worden geladen/);assert.equal(h.scripts[0].removed,true);
 const next=h.get();assert.equal(h.scripts.length,2);
 h.enableSdk();h.scripts[1].onload();assert.equal(await next,h.client);
});
test('Een SDK-script zonder createClient wordt afgekeurd en kan opnieuw worden geladen',async()=>{
 const h=harness();const first=h.get();h.scripts[0].onload();
 await assert.rejects(first,/niet beschikbaar/);assert.equal(h.scripts[0].removed,true);
 const next=h.get();h.enableSdk();h.scripts[1].onload();assert.equal(await next,h.client);
});
test('Beide cloudmodules gebruiken de gedeelde client; pagina’s laden deze vooraf',()=>{
 for(const file of ['personal-cloud.js','voeding-cloud.js']){
  const code=read(file);assert.match(code,/CookbookClient\.get\(\)/);
  assert.doesNotMatch(code,/function loadSdk\(|\.createClient\(|cdn\.jsdelivr/);
 }
 for(const page of ['index.html','voeding.html']){
  const html=read(page),client=html.indexOf('src="./cloud-client.js"');
  assert.ok(client>=0,page);
  for(const name of ['personal-cloud.js','voeding-cloud.js']){
   const i=html.indexOf('src="./'+name);if(i>=0)assert.ok(client<i,page+' '+name);
  }
 }
});
