/* Privégegevens van Mijn Kookboek: opt-in accountkoppeling zonder stil verlies van lokale data.
   De bestaande browseropslag blijft leidend totdat de gebruiker de eerste overname kiest. */
(function(root){
 'use strict';
 const cfg=root.COOKBOOK_CLOUD_CONFIG||{};
 const enabled=cfg.active===true&&/^https:\/\/[a-z0-9.-]+\.supabase\.co\/?$/i.test(cfg.url||'')&&
  typeof cfg.publishableKey==='string'&&cfg.publishableKey.length>20;
 const el=id=>document.getElementById(id);
 const KEY='mijn-kookboek-persoonlijk-account-v1';
 const JOURNAL='mijn-kookboek-persoonlijk-herstel-v1:';
 const clone=x=>JSON.parse(JSON.stringify(x));
 // Detecteer ook wijzigingen die gemaakt zijn terwijl de inlogdienst niet
 // beschikbaar was en waarvoor nog geen cloud-herstelkopie bestond.
 function fingerprint(value){
  const text=JSON.stringify(value);let a=2166136261,b=0x9e3779b9;
  for(let i=0;i<text.length;i++){
   const char=text.charCodeAt(i);
   a=Math.imul(a^char,16777619);
   b=Math.imul(b+char,2246822519);
  }
  return text.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);
 }
 const validRevision=n=>Number.isSafeInteger(n)&&n>=0;
 let hooks=null,client=null,user=null,revision=0,pending=null,active=false,conflict=false;
 let sending=false,refreshing=false,loading=false,dirtyBeforeReady=false,applying=false;
 let timer=null,epoch=0,edits=0,cloudRow=null,reviewing=false,lastMessage="",lastError=false;
 const bound=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(error){return null;}};
 let pageOwner=bound()?.userId||'lokaal',applyingOwner=null;
 const journalKey=id=>JOURNAL+id;
 const compare=(a,b)=>root.CookbookData.stable(a)===root.CookbookData.stable(b);
 const ownsBinding=()=>!!user&&bound()?.userId===user.id&&pageOwner===user.id;
 function canWriteLocal(){
  if(!enabled||applying)return true;
  if(pageOwner===(bound()?.userId||'lokaal'))return true;
  active=false;dirtyBeforeReady=true;
  conflictNotice('De lokale accountkoppeling is in een ander tabblad gewijzigd. Herlaad deze pagina voordat je gegevens wijzigt.');return false;
 }
 const readJournal=id=>{
  const raw=localStorage.getItem(journalKey(id));
  if(raw===null)return null;
  const value=JSON.parse(raw);
  if(!value||value.version!==1||value.userId!==id||!validRevision(value.baseRevision)||
    !value.nonce||typeof value.nonce!=='string'||!value.data)throw Error('Lokale herstelkopie is ongeldig; er wordt niets overschreven.');
  return {...value,data:hooks.validate(value.data)};
 };
 const nonce=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 function message(text,bad=false){
  lastMessage=text;lastError=bad;
  if(hooks?.onStatus)hooks.onStatus({...snapshot(),error:bad,message:text});
  const node=el('personalCloudStatus');
  if(node){node.textContent=text;node.classList.toggle('is-error',bad);}
  const badge=el('personalCloudShort');
  if(badge){
   badge.textContent=!user?'Persoonlijke gegevens: alleen dit apparaat':
    conflict?'Persoonlijke gegevens: conflict':
    pending?'Persoonlijke gegevens: upload in behandeling':
    active?'Persoonlijke gegevens: account gekoppeld':'Persoonlijke gegevens: koppeling kiezen';
  }
  const choices=el('personalCloudChoices');
  if(choices)choices.hidden=!user||active&&!conflict&&!pending;
  const info=el('personalCloudAccount');
  if(info)info.textContent=user?'Ingelogd als '+String(user.email||'account'):'Nog niet ingelogd';
  const signin=el('personalCloudSignIn');
  if(signin)signin.hidden=Boolean(user);
  const sync=el('personalCloudSync');
  if(sync)sync.disabled=!user||!active||sending||loading;
  const load=el('personalCloudLoad');
  if(load)load.hidden=!user||!(cloudRow&&cloudRow.data);
  const upload=el('personalCloudUpload');
  if(upload)upload.hidden=!user;
  const recovery=el('personalCloudRecovery');
  if(recovery){try{recovery.hidden=!user||!readJournal(user.id);}catch{recovery.hidden=true;}}
 }
 function schedule(ms=750){
  if(timer!==null)clearTimeout(timer);
  timer=setTimeout(()=>{timer=null;void flush();},ms);
 }
 function clearJournal(value){
  const old=readJournal(value.userId);
  if(!old||old.nonce!==value.nonce)throw Error('Een ander tabblad heeft een recentere herstelkopie opgeslagen.');
  localStorage.removeItem(journalKey(value.userId));
 }
 function bindingWrite(id,rev,data){
  return {key:KEY,value:JSON.stringify({userId:id,revision:rev,version:1,fingerprint:fingerprint(hooks.validate(data))})};
 }
 function bindAccount(id,rev,data){
  root.CookbookData.writeAtomic(localStorage,[bindingWrite(id,rev,data)]);
 }
 // Een expliciete lokale keuze neemt de lokale planner mee naar de nieuwe
 // eigenaar; een oude planning onder die eigenaar wordt niet stil samengevoegd.
 function localTransfer(id,data){
  return bound()?.userId!==id&&data.weekPlan===undefined?{...data,weekPlan:{}}:data;
 }
 function stageLocal(id,rev,data){
  data=hooks.validate(localTransfer(id,data));
  const record={version:1,userId:id,baseRevision:rev,nonce:nonce(),data,savedAt:new Date().toISOString()};
  const writes=[{key:journalKey(id),value:JSON.stringify(record)},bindingWrite(id,rev,data)];
  if(bound()?.userId!==id)writes.push({key:root.CookbookData.planKey(id),value:JSON.stringify(data.weekPlan)});
  root.CookbookData.writeAtomic(localStorage,writes);
  pageOwner=id;pending=record;revision=rev;active=true;conflict=false;dirtyBeforeReady=false;edits++;
  return record;
 }
 function rememberDraft(){
  const data=hooks.validate(hooks.getLocal());
  const previous=readJournal(user.id);
  if(previous&&(!pending||previous.nonce!==pending.nonce)){
   conflict=true;message('Een ander tabblad heeft je herstelkopie veranderd. Bewaar eerst een back-up en laad de pagina opnieuw.',true);
   return false;
  }
  const record={version:1,userId:user.id,baseRevision:pending?pending.baseRevision:revision,
   nonce:nonce(),data,savedAt:new Date().toISOString()};
  try{localStorage.setItem(journalKey(user.id),JSON.stringify(record));}
  catch(error){
   message('Lokale wijziging bestaat, maar een veilige cloud-herstelkopie kon niet worden opgeslagen. Maak eerst een JSON-back-up.',true);
   return false;
  }
  pending=record;edits++;
  message('Wijziging lokaal bewaard; synchronisatie volgt.');
  schedule();
  return true;
 }
 function changed(){
  if(applying)return;
  if(!canWriteLocal())return;
  if(!hooks||!active||!user){dirtyBeforeReady=true;return;}
  if(!ownsBinding()){active=false;dirtyBeforeReady=true;conflictNotice('De lokale accountkoppeling is in een ander tabblad gewijzigd.');return;}
  try{rememberDraft();}
  catch(error){conflictNotice('Lokale herstelkopie kon niet worden bijgewerkt: '+error.message);}
 }
 async function fetchRow(id){
  const r=await client.from('cookbook_personal_data').select('data,revision').eq('user_id',id).maybeSingle();
  if(r.error)throw r.error;
  if(r.data&&(!validRevision(r.data.revision)||r.data.revision<1))
   throw Error('Onbekende cloudversie. Er wordt niets overgenomen.');
  return r.data;
 }
 function safeApply(remote,id=user?.id){
  if(!remote||!id)return;
  if(!hooks.canApply())throw Error('Sluit eerst een open kookmodus of bewerking voordat je de accountgegevens laadt.');
  let data=hooks.validate(remote.data);
  if(data.weekPlan===undefined){
   // Een oude cloudversie zonder planner behoudt uitsluitend de planning
   // van hetzelfde gekoppelde account. Bij een andere eigenaar: leeg.
   const plan=bound()?.userId===id?root.CookbookData.readPlan(localStorage):{};
   if(plan!==undefined)data=hooks.validate({...data,weekPlan:plan});
  }
  applying=true;applyingOwner=id;
  // De gegevens en accountbinding moeten in één lokale transactie landen.
  try{hooks.apply(data,{owner:id,binding:bindingWrite(id,remote.revision,data)});pageOwner=id;}
  finally{applying=false;applyingOwner=null;}
 }
 function conflictNotice(text){
  conflict=true;message(text+' De lokale versie blijft behouden. Download je back-up en kies daarna bewust welke versie je wilt gebruiken.',true);
 }
 async function flush(){
  if(!active||!user||!pending||conflict||sending||loading||reviewing)return;
  if(!ownsBinding()){active=false;conflictNotice('De lokale accountkoppeling is gewijzigd.');return;}
  sending=true;const id=user.id,token=epoch;
  try{
   while(active&&pending&&!conflict&&epoch===token&&user?.id===id&&ownsBinding()){
    const sent=pending;
    let response;
    if(sent.baseRevision===0){
     response=await client.from('cookbook_personal_data')
      .insert({user_id:id,data:sent.data,revision:1}).select('revision').single();
    }else{
     response=await client.from('cookbook_personal_data')
      .update({data:sent.data,revision:sent.baseRevision+1,updated_at:new Date().toISOString()})
      .eq('user_id',id).eq('revision',sent.baseRevision).select('revision').maybeSingle();
    }
    if(epoch!==token||user?.id!==id)return;
    if(response.error||!response.data){
     let latest;
     try{latest=await fetchRow(id);}
     catch(error){message('Cloudantwoord onzeker. Je gegevens blijven lokaal opgeslagen. Probeer later opnieuw.',true);return;}
     if(epoch!==token||user?.id!==id)return;
     if(latest&&compare(hooks.validate(latest.data),sent.data)){
      response={data:{revision:latest.revision}};
     }else if((latest?.revision||0)!==sent.baseRevision){
      cloudRow=latest;
      conflictNotice('Een ander apparaat heeft een recentere versie opgeslagen.');
      return;
     }else{
      message('Upload mislukt. De lokale herstelkopie blijft beschikbaar; probeer opnieuw bij verbinding.',true);
      return;
     }
    }
    if(!ownsBinding()){active=false;conflictNotice('De lokale accountkoppeling is tijdens de upload gewijzigd.');return;}
    revision=response.data.revision;
    bindAccount(id,revision,sent.data);
    const stored=readJournal(id);
    if(!stored||stored.nonce!==pending?.nonce){
     conflictNotice('Een ander tabblad heeft ondertussen gegevens gewijzigd.');
     return;
    }
    if(pending.nonce===sent.nonce){
     clearJournal(sent);pending=null;
    }else{
     const next={...pending,baseRevision:revision};
     localStorage.setItem(journalKey(id),JSON.stringify(next));
     pending=next;
    }
    cloudRow={data:clone(sent.data),revision};
   }
   if(epoch===token&&!pending&&!conflict)message('Gesynchroniseerd met je persoonlijke account.');
  }catch(error){
   if(epoch===token)message('Synchronisatie is tijdelijk mislukt. Je wijzigingen en herstelkopie blijven op dit apparaat.',true);
  }finally{
   if(epoch===token){sending=false;message(lastMessage,lastError);}
  }
 }
 async function refresh(){
  if(!active||!user||pending||sending||conflict||loading||refreshing||dirtyBeforeReady||reviewing||!hooks.canApply())return;
  if(!ownsBinding()){active=false;conflictNotice('De lokale accountkoppeling is gewijzigd.');return;}
  const id=user.id,token=epoch,mark=edits;
  refreshing=true;
  try{
   const row=await fetchRow(id);
   if(token!==epoch||!active||user?.id!==id||!ownsBinding()||pending||edits!==mark)return;
   if(!row&&revision>0)throw Error('Cloudgegevens ontbreken; lokale gegevens blijven behouden.');
   if(row&&row.revision!==revision){
    safeApply(row);
    revision=row.revision;cloudRow=row;
    message('Nieuwste persoonlijke gegevens van je account geladen.');
   }
  }catch(error){if(token===epoch)message('Accountgegevens ophalen mislukt; lokale gegevens zijn niet overschreven: '+error.message,true);}
  finally{if(token===epoch)refreshing=false;}
 }
 function reset(){
  hooks?.cancelReview?.();reviewing=false;
  epoch++;user=null;revision=0;pending=null;active=false;conflict=false;
  sending=false;refreshing=false;loading=false;cloudRow=null;
  if(timer!==null){clearTimeout(timer);timer=null;}
  message('Log in via Mijn account en gegevens om je persoonlijke kookboekgegevens op andere apparaten te gebruiken.');
 }
 async function loadSession(session){
  const next=session?.user;
  if(!next){reset();return;}
  if(user?.id===next.id&&(loading||active))return;
  if(!canWriteLocal())return;
  hooks?.cancelReview?.();reviewing=false;
  epoch++;const token=epoch;
  user=next;active=false;conflict=false;pending=null;loading=true;sending=false;refreshing=false;revision=0;cloudRow=null;
  if(timer!==null){clearTimeout(timer);timer=null;}
  message('Accountgegevens en lokale herstelkopie controleren…');
  try{
   const row=await fetchRow(next.id);
   if(token!==epoch)return;
   cloudRow=row;
   const stored=bound(),own=stored?.userId===next.id&&validRevision(stored.revision);
   if(!own){
    message(row?'Kies eenmalig: accountgegevens laden of de gegevens van dit apparaat gebruiken. Maak eerst een lokale back-up.':
     'Je account bevat nog geen persoonlijke kookboekgegevens. Je kunt de lokale gegevens veilig overnemen.');
    return;
   }
   revision=stored.revision;
   const draft=readJournal(next.id);
   if(draft){
    pending=draft;
    const local=hooks.validate(hooks.getLocal());
    if(dirtyBeforeReady||!compare(local,draft.data)||!hooks.canApply()){
     active=false;conflictNotice('De lokale gegevens wijken af van de herstelkopie of worden bewerkt.');return;
    }
    active=true;
    if(row&&compare(hooks.validate(row.data),draft.data)){
     // Pas eerst veilig lokaal toe; behoud het journal bij elke opslagfout.
     safeApply(row);revision=row.revision;
     clearJournal(draft);pending=null;
     message('Vorige upload was al veilig opgeslagen in je account.');
    }else if((row?.revision||0)!==draft.baseRevision){
     conflictNotice('Tijdens het offline werken is het account op een ander apparaat gewijzigd.');
    }else{
     message('Lokale herstelkopie teruggevonden. Synchronisatie wordt hervat.');
     schedule(150);
    }
    return;
   }
   const localData=hooks.validate(hooks.getLocal());
   // Controleer de volledige laatst bekende lokale stand, niet alleen
   // wijzigingen die in de huidige paginasesie zijn gedaan.
   if(!stored.fingerprint||stored.fingerprint!==fingerprint(localData))
    dirtyBeforeReady=true;
   if(dirtyBeforeReady&&row&&hooks.canApply()&&compare(localData,hooks.validate(row.data)))
    dirtyBeforeReady=false;
   if(dirtyBeforeReady||!hooks.canApply()){
    message('De lokale gegevens zijn gewijzigd of worden bewerkt. Kies bewust een versie voordat je synchroniseert.');
    return;
   }
   if(!row&&revision>0){
    conflictNotice('De eerder gekoppelde accountgegevens ontbreken.');
    return;
   }
   if(row)safeApply(row);
   else if(revision===0){
    // Nieuwe lege accountkoppeling: pas upload bij de eerstvolgende wijziging.
   }
   revision=row?.revision||0;if(!row)bindAccount(next.id,revision,hooks.getLocal());
   active=true;
   message('Persoonlijke kookboekgegevens zijn gekoppeld en actueel.');
  }catch(error){
   if(token!==epoch)return;
   try{
    const binding=bound(),saved=readJournal(next.id);
    if(binding?.userId===next.id&&saved&&compare(hooks.validate(hooks.getLocal()),saved.data)){
     pending=saved;revision=saved.baseRevision;active=true;conflict=false;dirtyBeforeReady=false;
     message('Geen cloudverbinding. Je lokale herstelkopie blijft beschikbaar; synchronisatie hervat bij verbinding.',true);return;
    }
   }catch(recoveryError){/* Keep unreadable or divergent browser data untouched. */}
   message('Persoonlijke cloudgegevens konden niet worden geladen. Je lokale gegevens blijven staan: '+error.message,true);
  }finally{if(token===epoch){loading=false;message(lastMessage,lastError);}}
 }
 async function chooseCloud(){
  if(hooks.review)return reviewVersions();
  if(!user||loading||sending||!canWriteLocal())return;
  const id=user.id,token=epoch;loading=true;
  try{
   const row=await fetchRow(id);
   if(token!==epoch)return;
   cloudRow=row;
   if(!row){message('Er staan nog geen persoonlijke gegevens in je account. Gebruik “Dit apparaat naar account”.');return;}
   if(!hooks.canApply()){message('Sluit eerst je kookmodus of een open bewerking.',true);return;}
   if(!window.confirm('Dit vervangt de huidige persoonlijke gegevens op dit apparaat door de accountversie. Download eerst een back-up als je die wilt bewaren. Doorgaan?'))return;
   // Bij een openstaande lokale wijziging is een expliciet tweede akkoord verplicht.
   if((pending||conflict)&&root.prompt('Er zijn niet-gesynchroniseerde lokale wijzigingen. Typ VERVANG om deze na je eigen back-up te vervangen.')!=='VERVANG')return;
   safeApply(row);
   if(pending)clearJournal(pending);
   pending=null;conflict=false;revision=row.revision;
   active=true;dirtyBeforeReady=false;
   message('Accountgegevens geladen. Toekomstige wijzigingen worden gesynchroniseerd.');
  }catch(error){message('Accountgegevens laden mislukt; de lokale versie blijft behouden: '+error.message,true);}
  finally{loading=false;}
 }
 async function chooseLocal(){
  if(hooks.review)return reviewVersions();
  if(!user||sending||loading||reviewing||!canWriteLocal())return;
  if(!hooks.canApply()){message('Sluit eerst je kookmodus of een open bewerking.',true);return;}
  const id=user.id,token=epoch;loading=true;
  try{
   const row=await fetchRow(id);
   if(token!==epoch)return;
   cloudRow=row;
   if(row){
    if(root.prompt('Je account bevat al persoonlijke gegevens. Dit apparaat vervangt die accountversie. Download eerst zo nodig je bestaande back-ups. Typ OVERSCHRIJF om door te gaan.')!=='OVERSCHRIJF')return;
   }else if(!window.confirm('Persoonlijke favorieten, boodschappen, voorraad en notities van dit apparaat voor het eerst opslaan in je account?'))return;
   // Een oude herstelkopie wordt uitsluitend na expliciete keuze vervangen,
   // tegelijk met de accountbinding en de eventuele planner-overdracht.
   readJournal(id);
   stageLocal(id,row?.revision||0,hooks.getLocal());
   schedule(0);
  }catch(error){message('Lokale gegevens konden niet naar je account: '+error.message,true);}
  finally{loading=false;}
 }
 function snapshot(){
  return {userId:user?.id||null,boundUserId:bound()?.userId||null,localOwner:applyingOwner||pageOwner,ready:active,
   loggedIn:Boolean(user),pending:Boolean(pending),conflict,revision,
   busy:sending||loading||refreshing||reviewing};
 }
 async function reviewVersions(){
  if(!hooks.review||!user||loading||sending||refreshing||reviewing||!canWriteLocal())return;
  const id=user.id,token=epoch;reviewing=true;
  if(timer!==null){clearTimeout(timer);timer=null;}
  try{
   if(!hooks.canApply())throw Error('Sluit eerst de open bewerking.');
   const local=hooks.validate(hooks.getLocal());
   const savedDraft=readJournal(id);
   const original=JSON.stringify(local),journal=savedDraft?.nonce||null,originalOwner=bound()?.userId||null;
   if(savedDraft&&!compare(savedDraft.data,local)&&!root.confirm('De herstelkopie bevat andere gegevens dan de huidige lokale versie. Download eerst de afzonderlijke herstelkopie om deze te bewaren. Toch doorgaan met het vergelijken van lokaal en account?'))return;
   if(active&&journal!==(pending?.nonce||null))throw Error('Een ander tabblad heeft gegevens gewijzigd. Herlaad eerst.');
   const row=await fetchRow(id);
   if(token!==epoch||user?.id!==id)return;
   const remote=row?hooks.validate(row.data):null;
   const choice=await hooks.review(local,remote);
   if(!choice||token!==epoch||user?.id!==id)return;
   const latest=await fetchRow(id);
   if(token!==epoch||user?.id!==id)return;
   if((latest?.revision||0)!==(row?.revision||0)||
      JSON.stringify(hooks.validate(hooks.getLocal()))!==original||
      (readJournal(id)?.nonce||null)!==journal||(bound()?.userId||null)!==originalOwner||!hooks.canApply())
    throw Error('De gegevens zijn intussen gewijzigd. Bekijk de verschillen opnieuw voordat je kiest.');
   if(choice==='cloud'){
    if(!latest)throw Error('Er zijn geen accountgegevens om te laden.');
    safeApply(latest);
    const saved=readJournal(id);if(saved)clearJournal(saved);
    pending=null;revision=latest.revision;active=true;conflict=false;dirtyBeforeReady=false;
    cloudRow=latest;
    message('Accountgegevens gecontroleerd en op dit apparaat opgeslagen.');
   }else if(choice==='local'){
    stageLocal(id,latest?.revision||0,local);
    message('Je gekozen versie is lokaal bewaard; synchronisatie volgt.');
   }
  }catch(error){message('Keuze niet toegepast: '+error.message,true);}
  finally{if(token===epoch){reviewing=false;message(lastMessage,lastError);if(pending&&!conflict)schedule(0);}}
 }
 function prepareRestore(data){
  if(!active||!user||!canWriteLocal()||!ownsBinding()||conflict||sending||loading||refreshing||reviewing)throw Error('Los eerst de synchronisatie van je kookboekgegevens op.');
  const current=readJournal(user.id);
  if((current?.nonce||null)!==(pending?.nonce||null))throw Error('Een ander tabblad heeft de kookboekgegevens gewijzigd. Herlaad eerst.');
  const record={version:1,userId:user.id,baseRevision:pending?pending.baseRevision:revision,
   nonce:nonce(),data:hooks.validate(data),savedAt:new Date().toISOString()};
  return {writes:[{key:journalKey(user.id),value:JSON.stringify(record)}],commit(){
   pending=record;edits++;dirtyBeforeReady=false;
   message('Kookboekgegevens hersteld op dit apparaat; synchronisatie volgt.');schedule();
  }};
 }
 function start(callbacks){
  hooks=callbacks;
  if(!enabled){message('Persoonlijke cloudsynchronisatie is niet actief; lokale gegevens blijven beschikbaar.');return;}
  const load=el('personalCloudLoad'),upload=el('personalCloudUpload'),sync=el('personalCloudSync');
  if(load)load.addEventListener('click',()=>{void chooseCloud();});
  if(upload)upload.addEventListener('click',()=>{void chooseLocal();});
  if(sync)sync.addEventListener('click',()=>{if(conflict)void reviewVersions();else if(pending)void flush();else void refresh();});
  const download=el('personalCloudBackup');
  if(download)download.addEventListener('click',()=>hooks.download());
  const recovery=el('personalCloudRecovery');
  if(recovery)recovery.addEventListener('click',()=>{
   try{
    const record=user&&readJournal(user.id);if(!record)return;
    const payload={app:'mijn-kookboek',version:1,exportedAt:record.savedAt||new Date().toISOString(),data:record.data};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download='mijn-kookboek-herstelkopie.json';
    document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch(error){message('Herstelkopie downloaden mislukt: '+error.message,true);}
  });
  message('Bestaande accounts en persoonlijke gegevens controleren…');
  void (async()=>{
   try{
    if(!root.CookbookClient)throw Error('De gedeelde inlogdienst is niet beschikbaar. Herlaad de pagina.');
    client=await root.CookbookClient.get();
    client.auth.onAuthStateChange((event,session)=>{
     setTimeout(()=>{
      if(event==='SIGNED_OUT')reset();
      else if(event==='SIGNED_IN'||event==='INITIAL_SESSION')void loadSession(session);
     },0);
    });
    const r=await client.auth.getSession();
    if(r.error)throw r.error;
    await loadSession(r.data.session);
    root.addEventListener('online',()=>{if(active&&pending&&!conflict)void flush();else void refresh();});
    document.addEventListener('visibilitychange',()=>{
     if(document.visibilityState!=='visible')return;
     if(active&&pending&&!conflict)void flush();else void refresh();
    });
    root.addEventListener('storage',event=>{
     if(event.key===KEY&&!canWriteLocal())return;
     if(!user)return;
     if(event.key!==journalKey(user.id))return;
     try{
      const latest=readJournal(user.id);
      if((latest?.nonce||null)!==(pending?.nonce||null)){
       conflictNotice('Een ander tabblad heeft een lokale wijziging gemaakt.');
      }
     }catch(error){conflictNotice('De lokale herstelkopie kan niet veilig worden gelezen.');}
    });
    root.setInterval(()=>{
     if(document.visibilityState!=='visible'||!active)return;
     if(pending&&!conflict)void flush();else void refresh();
    },60000);
   }catch(error){message('Inloggen voor persoonlijke gegevens niet beschikbaar. Je bestaande gegevens blijven lokaal: '+error.message,true);}
  })();
 }
 root.CookbookPersonalCloud={start,changed,enabled,snapshot,canWriteLocal,prepareRestore,review:reviewVersions};
})(window);
