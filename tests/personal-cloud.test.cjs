'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../personal-cloud.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
const schema=fs.readFileSync(path.join(__dirname,'../supabase/cookbook-personal-data.sql'),'utf8');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const clone=x=>JSON.parse(JSON.stringify(x));
const data=(fav=[])=>({
 favorites:fav,ingredientChecks:{},basket:{},basketChecks:{},notes:{},cookProgress:{},
 pantry:[{id:'rijst',name:'Rijst',group:'Droge voorraad en basisproducten',have:true}]
});
class FakeDatabase{
 constructor(){this.records=new Map();this.online=true;this.failReads=false;this.failWrites=false;}
 query(table,identity){
  assert.equal(table,'cookbook_personal_data');
  let mode='read',body=null,filters={};
  const obj={
   select(){return this;},eq(field,value){filters[field]=value;return this;},
   insert(value){mode='insert';body=value;return this;},
   update(value){mode='update';body=value;return this;},
   async maybeSingle(){
    if(!thisDb.online||thisDb.failReads&&mode==='read'||thisDb.failWrites&&mode!=='read')
     return {data:null,error:{message:'Simulated network error'}};
    if(filters.user_id!==identity&&mode!=='insert')return {data:null,error:{message:'RLS violation'}};
    const row=thisDb.records.get(identity);
    if(mode==='read')return {data:row?clone(row):null,error:null};
    if(mode==='insert'){
     if(body.user_id!==identity)return {data:null,error:{message:'RLS violation'}};
     if(row)return {data:null,error:{message:'Duplicate row'}};
     thisDb.records.set(identity,{data:clone(body.data),revision:body.revision});
     return {data:{revision:body.revision},error:null};
    }
    if(!row||row.revision!==filters.revision)return {data:null,error:null};
    thisDb.records.set(identity,{data:clone(body.data),revision:body.revision});
    return {data:{revision:body.revision},error:null};
   },
   async single(){return this.maybeSingle();}
  };
  const thisDb=this;
  return obj;
 }
}
function storage(initial){
 const map=new Map(initial||[]);
 return {
  map,
  getItem:key=>map.has(key)?map.get(key):null,
  setItem:(key,value)=>map.set(key,value),
  removeItem:key=>map.delete(key)
 };
}
function harness(db,id='user-1',{local=data(),store=storage(),signedIn=true,review=undefined}={}){
 let current=clone(local),canApply=true;
 const nodes=new Map(),logs=[];
 function node(key){
  if(nodes.has(key))return nodes.get(key);
  const callbacks={};
  const x={
   id:key,textContent:'',disabled:false,hidden:key==='personalCloudChoices',classList:{toggle(){}},
   callbacks,addEventListener(type,fn){callbacks[type]=fn;},
   click(){callbacks.click?.();}
  };
  nodes.set(key,x);return x;
 }
 const document={getElementById:node,visibilityState:'visible',addEventListener(){}};
 const user=signedIn?{id,email:id+'@example.invalid'}:null;
 const events={};
 const context={
  window:{
   COOKBOOK_CLOUD_CONFIG:{active:true,url:'https://test-cookbook.supabase.co',
    publishableKey:'sb_publishable_mock_test_account_key_123'},
   localStorage:store,prompt:()=> 'OVERSCHRIJF',confirm:()=>true,
   addEventListener(type,fn){events[type]=fn;},
   setInterval(){return 1;},
   supabase:{createClient:()=>({
    auth:{
     async getSession(){return {data:{session:user?{user}:null},error:null};},
     onAuthStateChange(){return {};}
    },
    from:table=>db.query(table,id)
   })}
  },
  document,localStorage:store,
  setTimeout:(fn,delay)=>setTimeout(fn,Math.min(delay,2)),
  clearTimeout,Date,Math,JSON,Error,Promise
 };
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cloud-client.js'),'utf8'),context,{filename:'cloud-client.js',timeout:1000});
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../account-data.js'),'utf8'),context,{filename:'account-data.js',timeout:1000});
 vm.runInNewContext(code,context,{filename:'personal-cloud.js',timeout:1000});
 const cloud=context.window.CookbookPersonalCloud;
 cloud.start({
  review,
  getLocal:()=>{const plan=context.window.CookbookData.readPlan(store);return clone(plan===undefined?current:{...current,weekPlan:plan});},
  validate:value=>{
   assert.ok(value&&Array.isArray(value.favorites)&&Array.isArray(value.pantry),'Invalid test data');
   return clone(value);
  },
  apply:(value,options={})=>{const writes=[];if(value.weekPlan!==undefined)writes.push({key:context.window.CookbookData.planKey(options.owner),value:JSON.stringify(value.weekPlan)});if(options.binding)writes.push(options.binding);context.window.CookbookData.writeAtomic(store,writes);current=clone(value);logs.push('remote-applied');},
  canApply:()=>canApply,
  download:()=>{logs.push('download');return true;}
 });
 return {
  cloud,node,store,events,logs,
  ready:()=>pause(45),wait:()=>pause(70),
  local:()=>{const plan=context.window.CookbookData.readPlan(store);return clone(plan===undefined?current:{...current,weekPlan:plan});},
  setLocal(value){current=clone(value);if(value.weekPlan!==undefined)store.setItem(context.window.CookbookData.planKey(),JSON.stringify(value.weekPlan));cloud.changed();},
  setApplyAllowed(value){canApply=value;},
  chooseCloud(){node('personalCloudLoad').click();},
  chooseLocal(){node('personalCloudUpload').click();},
  sync(){node('personalCloudSync').click();}
 };
}
test('Accountkoppeling slaat niets op zonder expliciete keuze',async()=>{
 const db=new FakeDatabase(),h=harness(db,'a');
 await h.ready();
 assert.equal(db.records.size,0);
 assert.equal(h.local().favorites.length,0);
 assert.match(h.node('personalCloudStatus').textContent,/nog geen persoonlijke kookboekgegevens/i);
});
test('Eerste upload en nieuw apparaat: gegevens worden bewust overgenomen',async()=>{
 const db=new FakeDatabase(),first=harness(db,'a',{local:data(['bruschetta'])});
 await first.ready();first.chooseLocal();await first.wait();
 assert.deepEqual(db.records.get('a').data.favorites,['bruschetta']);
 assert.equal(db.records.get('a').revision,1);
 const second=harness(db,'a',{local:data([])});await second.ready();
 assert.deepEqual(second.local().favorites,[]);
 assert.ok(second.node('personalCloudChoices').hidden===false);
 second.chooseCloud();await second.wait();
 assert.deepEqual(second.local().favorites,['bruschetta']);
 assert.equal(second.store.getItem('mijn-kookboek-persoonlijk-account-v1')!==null,true);
});
test('Gebonden apparaten synchroniseren latere wijzigingen in beide richtingen',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['start']),revision:1});
 const s1=storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]);
 const s2=storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]);
 const first=harness(db,'a',{store:s1,local:data(['start'])});
 const second=harness(db,'a',{store:s2,local:data(['start'])});
 await first.ready();await second.ready();
 first.setLocal(data(['start','hutspot']));await first.wait();
 assert.equal(db.records.get('a').revision,2);
 second.sync();await second.wait();
 assert.deepEqual(second.local().favorites,['start','hutspot']);
 second.setLocal(data(['start','hutspot','arayes']));await second.wait();
 first.sync();await first.wait();
 assert.deepEqual(first.local().favorites,['start','hutspot','arayes']);
});
test('Gelijktijdige bewerkingen geven een conflict zonder verlies van het tweede apparaat',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['start']),revision:1});
 const h1=harness(db,'a',{store:storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]),local:data(['start'])});
 const h2=harness(db,'a',{store:storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]),local:data(['start'])});
 await h1.ready();await h2.ready();
 h1.setLocal(data(['start','telefoon']));await h1.wait();
 h2.setLocal(data(['start','laptop']));await h2.wait();
 assert.deepEqual(db.records.get('a').data.favorites,['start','telefoon']);
 assert.equal(db.records.get('a').revision,2);
 assert.match(h2.node('personalCloudStatus').textContent,/recentere versie|conflict|ander apparaat/i);
 const journal=h2.store.getItem('mijn-kookboek-persoonlijk-herstel-v1:a');
 assert.ok(journal);
 assert.deepEqual(JSON.parse(journal).data.favorites,['start','laptop']);
});
test('Offline wijziging blijft in herstelkopie en uploadt na herstelde verbinding',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['start']),revision:1});
 const h=harness(db,'a',{store:storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]),local:data(['start'])});
 await h.ready();
 db.online=false;h.setLocal(data(['start','offline']));await h.wait();
 assert.equal(db.records.get('a').revision,1);
 assert.ok(h.store.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'));
 db.online=true;h.sync();await h.wait();
 assert.equal(db.records.get('a').revision,2);
 assert.equal(h.store.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),null);
});
test('Een ander account erft geen privégegevens van het vorige account',async()=>{
 const db=new FakeDatabase();db.records.set('ander',{data:data(['ander geheim']),revision:1});
 const st=storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'oud',revision:3,version:1})]]);
 const h=harness(db,'ander',{store:st,local:data(['lokaal-oud'])});await h.ready();
 assert.deepEqual(h.local().favorites,['lokaal-oud']);
 assert.equal(h.node('personalCloudChoices').hidden,false);
 assert.equal(h.store.getItem('mijn-kookboek-persoonlijk-account-v1')!==null,true);
});
test('Ongeldige cloudgegevens vervangen lokale gegevens niet',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:{unexpected:true},revision:2});
 const h=harness(db,'a',{store:storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]),
  local:data(['lokale versie'])});
 await h.ready();
 assert.deepEqual(h.local().favorites,['lokale versie']);
 assert.match(h.node('personalCloudStatus').textContent,/niet worden geladen|niet worden overgenomen|ongeldig/i);
});
test('Open kook- of notitiebewerking blokkeert ongevraagde cloudvervanging',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['nieuwe-cloud']),revision:2});
 const h=harness(db,'a',{store:storage([['mijn-kookboek-persoonlijk-account-v1',JSON.stringify({userId:'a',revision:1,version:1})]]),
  local:data(['oude-lokale-versie'])});
 h.setApplyAllowed(false);await h.ready();
 assert.deepEqual(h.local().favorites,['oude-lokale-versie']);
 assert.match(h.node('personalCloudStatus').textContent,/bewerkt|bewerking|kies bewust/i);
});
test('Na herstart wordt offline gewijzigde browserdata niet stilzwijgend door cloud overschreven',async()=>{
 const db=new FakeDatabase(),store=storage();
 const first=harness(db,'a',{local:data(['begin']),store});
 await first.ready();first.chooseLocal();await first.wait();
 assert.equal(db.records.get('a').revision,1);
 const changed=data(['begin','offline gewijzigd']);
 const disconnected=harness(db,'a',{store,local:changed,signedIn:false});
 await disconnected.ready();
 const reopened=harness(db,'a',{store,local:changed});
 await reopened.ready();
 assert.deepEqual(reopened.local().favorites,['begin','offline gewijzigd']);
 assert.equal(reopened.node('personalCloudChoices').hidden,false);
 assert.equal(db.records.get('a').revision,1);
});

test('Tijdens herstart wordt een nog niet bevestigde herstelkopie bewaard',async()=>{
 const db=new FakeDatabase(),store=storage(),first=harness(db,'a',{store,local:data(['begin'])});
 await first.ready();first.chooseLocal();await first.wait();
 db.online=false;
 first.setLocal(data(['begin','zonder verbinding']));
 await first.wait();
 assert.ok(store.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'));
 db.online=true;
 const reopened=harness(db,'a',{store,local:data(['begin','zonder verbinding'])});
 await reopened.ready();await reopened.wait();
 assert.deepEqual(db.records.get('a').data.favorites,['begin','zonder verbinding']);
 assert.equal(store.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),null);
});

test('Koppeling is geïntegreerd met dezelfde lokale sleutels, back-up en PWA',()=>{
 assert.match(html,/id="personalCloudPanel"/);
 assert.match(html,/CookbookPersonalCloud\.start\(/);
 assert.match(html,/CookbookPersonalCloud\.changed\(\)/);
 assert.match(html,/function applyPersonalCloudData\(/);
 assert.match(html,/const BACKUP_FIELDS=\['favorites','ingredientChecks','basket','basketChecks','notes','cookProgress'\]/);
 assert.match(sw,/personal-cloud\.js/);
 assert.match(schema,/alter table public\.cookbook_personal_data enable row level security/i);
 assert.match(schema,/user_id = \(select auth\.uid\(\)\)/i);
});

test('Vergelijking wijzigt niets voordat de gebruiker kiest en weigert een verouderde cloudversie',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['cloud']),revision:1});let choose,shown;
 const h=harness(db,'a',{local:data(['local']),review:(local,cloud)=>{shown={local,cloud};return new Promise(r=>choose=r);}});
 await h.ready();const task=h.cloud.review();await pause(10);
 assert.deepEqual(clone(shown.local.favorites),['local']);assert.deepEqual(clone(shown.cloud.favorites),['cloud']);assert.equal(db.records.get('a').revision,1);
 db.records.set('a',{data:data(['nieuwere-cloud']),revision:2});choose('cloud');await task;
 assert.deepEqual(h.local().favorites,['local']);assert.match(h.node('personalCloudStatus').textContent,/intussen gewijzigd/);
});
test('Gecontroleerde lokale keuze gebruikt revision check en slaat dezelfde gegevens op',async()=>{
 const db=new FakeDatabase();db.records.set('a',{data:data(['cloud']),revision:1});
 const h=harness(db,'a',{local:data(['local']),review:async()=> 'local'});await h.ready();await h.cloud.review();await h.wait();
 assert.equal(db.records.get('a').revision,2);assert.deepEqual(db.records.get('a').data.favorites,['local']);
});

test('Een geldige persoonlijke herstelkopie blijft na offline herladen beschikbaar',async()=>{
 const db=new FakeDatabase(),s=storage();const first=harness(db,'a',{store:s,local:data(['start'])});await first.ready();first.chooseLocal();await first.wait();
 db.online=false;first.setLocal(data(['offline']));await first.wait();
 const second=harness(db,'a',{store:s,local:data(['offline'])});await second.ready();
 assert.equal(second.cloud.snapshot().ready,true);assert.equal(second.cloud.snapshot().pending,true);assert.deepEqual(second.local().favorites,['offline']);
 db.online=true;second.sync();await second.wait();assert.deepEqual(db.records.get('a').data.favorites,['offline']);
});
test('Offline herstel overschrijft geen afwijkende lokale persoonlijke gegevens',async()=>{
 const db=new FakeDatabase(),s=storage();const first=harness(db,'a',{store:s,local:data(['start'])});await first.ready();first.chooseLocal();await first.wait();
 db.online=false;first.setLocal(data(['journal']));await first.wait();
 const second=harness(db,'a',{store:s,local:data(['nieuwe lokale invoer'])});await second.ready();
 assert.equal(second.cloud.snapshot().ready,false);assert.deepEqual(second.local().favorites,['nieuwe lokale invoer']);
});

test('Online herstart met afwijkende lokale invoer bewaart hersteljournal en cloud',async()=>{
 const db=new FakeDatabase(),s=storage(),first=harness(db,'a',{store:s,local:data(['start'])});await first.ready();first.chooseLocal();await first.wait();
 db.online=false;first.setLocal(data(['journal']));await first.wait();
 const journal=s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a');
 db.online=true;
 const second=harness(db,'a',{store:s,local:data(['nieuwer lokaal'])});await second.ready();await second.wait();
 assert.equal(second.cloud.snapshot().ready,false);assert.equal(second.cloud.snapshot().conflict,true);
 assert.equal(second.node('personalCloudRecovery').hidden,false);
 assert.deepEqual(second.local().favorites,['nieuwer lokaal']);assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),journal);
 assert.deepEqual(db.records.get('a').data.favorites,['start']);
});
test('Reeds ontvangen upload wist een afwijkend lokaal hersteljournal niet bij herstart',async()=>{
 const db=new FakeDatabase(),s=storage(),first=harness(db,'a',{store:s,local:data(['start'])});await first.ready();first.chooseLocal();await first.wait();
 db.online=false;first.setLocal(data(['journal']));await first.wait();
 const journal=s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a');
 db.records.set('a',{data:JSON.parse(journal).data,revision:2});db.online=true;
 const second=harness(db,'a',{store:s,local:data(['nieuwer lokaal'])});await second.ready();
 assert.equal(second.cloud.snapshot().ready,false);assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),journal);
 assert.deepEqual(second.local().favorites,['nieuwer lokaal']);
});
test('Bewuste accountkeuze verplaatst planning met lokale gegevens en houdt vorige bron intact',async()=>{
 const db=new FakeDatabase(),s=storage(),day='2026-12-09',plan={[day]:{recipe:'arayes:klassiek',servings:2}},remote={[day]:{recipe:'gyros:klassiek',servings:4}};
 s.setItem('mijn-kookboek-weekplanning:lokaal',JSON.stringify(plan));
 const first=harness(db,'a',{store:s,local:data(['start'])});await first.ready();
 assert.deepEqual(first.local().weekPlan,plan);
 first.chooseLocal();await first.wait();assert.deepEqual(db.records.get('a').data.weekPlan,plan);assert.deepEqual(first.local().weekPlan,plan);
 db.records.set('b',{data:{...data(['ander']),weekPlan:remote},revision:1});
 const second=harness(db,'b',{store:s,local:data(['start']),review:async()=> 'cloud'});await second.ready();
 assert.deepEqual(second.local().weekPlan,plan);await second.cloud.review();await second.wait();
 assert.deepEqual(second.local().weekPlan,remote);assert.equal(second.cloud.snapshot().boundUserId,'b');
 assert.deepEqual(JSON.parse(s.getItem('mijn-kookboek-weekplanning:a')),plan);
 // Oud tabblad mag niet opnieuw uploaden of de binding terugzetten.
 assert.equal(first.cloud.canWriteLocal(),false);
 assert.deepEqual(first.local().weekPlan,plan);
 first.setLocal(data(['oud tabblad']));await first.wait();
 assert.equal(first.cloud.snapshot().ready,false);assert.equal(first.cloud.snapshot().boundUserId,'b');assert.deepEqual(db.records.get('a').data.favorites,['start']);
});
test('Mislukte binding schrijft noch nieuwe planning noch hersteljournal',async()=>{
 const db=new FakeDatabase(),s=storage();const day='2026-12-09',plan={[day]:{recipe:'arayes:klassiek',servings:2}};
 s.setItem('mijn-kookboek-weekplanning:lokaal',JSON.stringify(plan));
 const h=harness(db,'a',{store:s,local:data(['start']),review:async()=> 'local'});await h.ready();
 const write=s.setItem;let fail=true;s.setItem=(key,value)=>{if(fail&&key==='mijn-kookboek-persoonlijk-account-v1'){fail=false;throw Error('quota');}write(key,value);};
 await h.cloud.review();await h.wait();
 assert.equal(s.getItem('mijn-kookboek-persoonlijk-account-v1'),null);
 assert.equal(s.getItem('mijn-kookboek-weekplanning:a'),null);
 assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),null);
 assert.deepEqual(h.local().weekPlan,plan);assert.equal(db.records.size,0);
});

test('Een verouderd tabblad van hetzelfde account mag geen nieuw journal starten',async()=>{
 const db=new FakeDatabase(),s=storage(),first=harness(db,'a',{store:s,local:data(['start'])});
 await first.ready();first.chooseLocal();await first.wait();
 const second=harness(db,'a',{store:s,local:data(['start'])});await second.ready();
 assert.equal(second.cloud.canWriteLocal(),true);
 db.online=false;first.setLocal(data(['nieuwe lokale wijziging']));await first.wait();
 const journal=s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a');
 assert.equal(second.cloud.canWriteLocal(),false);
 assert.equal(second.cloud.canWriteLocal(),false);
 second.setLocal(data(['verouderde invoer']));await second.wait();
 assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),journal);
 db.online=true;first.sync();await first.wait();
 assert.deepEqual(db.records.get('a').data.favorites,['nieuwe lokale wijziging']);
});
test('Een tabblad detecteert ook een volledig afgeronde upload in een ander tabblad',async()=>{
 const db=new FakeDatabase(),s=storage(),first=harness(db,'a',{store:s,local:data(['start'])});
 await first.ready();first.chooseLocal();await first.wait();
 const second=harness(db,'a',{store:s,local:data(['start'])});await second.ready();
 first.setLocal(data(['nieuw']));await first.wait();
 assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),null);
 assert.equal(second.cloud.canWriteLocal(),false);
 assert.throws(()=>second.cloud.prepareRestore(data(['oud'])),/synchronisatie/);
});

test('Een voorbereid persoonlijk herstel wijzigt niets tot de lokale transactie is geslaagd',async()=>{
 const db=new FakeDatabase(),s=storage(),h=harness(db,'a',{store:s,local:data(['begin'])});
 await h.ready();h.chooseLocal();await h.wait();
 const replacement=data(['hersteld']);
 const stage=h.cloud.prepareRestore(replacement);
 assert.equal(h.cloud.snapshot().pending,false);
 assert.equal(s.getItem('mijn-kookboek-persoonlijk-herstel-v1:a'),null);
 assert.deepEqual(db.records.get('a').data.favorites,['begin']);
 // Simulate a failed write: do not activate the staged journal.
 const original=s.setItem;let fail=true;
 s.setItem=(key,value)=>{if(fail&&key==='mijn-kookboek-persoonlijk-herstel-v1:a'){fail=false;throw Error('quota');}original(key,value);};
 assert.throws(()=>s.setItem(stage.writes[0].key,stage.writes[0].value),/quota/);
 assert.equal(h.cloud.snapshot().pending,false);
 assert.equal(s.getItem(stage.writes[0].key),null);
 assert.deepEqual(db.records.get('a').data.favorites,['begin']);
});
