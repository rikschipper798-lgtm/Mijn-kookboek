/* Centrale productidentiteit, eenheden en koopprofielen. Geen opslag of DOM. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CookbookIngredients=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const legacyAliases=Object.freeze({
  "rode paprika": "paprika",
  "verse tomaat": "tomaat",
  "verse tomaten": "tomaat",
  "rijpe tomaten": "tomaat",
  "eieren": "ei",
  "gedroogde oregano": "oregano",
  "wortels": "wortel",
  "verse rode peper": "rode peper",
  "knoflookpoeder voor de saus": "knoflookpoeder",
  "zout voor de rode ui": "zout",
  "grofgemalen zwarte peper": "zwarte peper",
  "gedroogde dille": "dille",
  "gedroogde peterselie": "peterselie (gedroogd)",
  "marjoraan (gedroogd)": "marjoraan",
  "korianderblad (gedroogd)": "korianderblad",
  "olijfolie voor de pitabroodjes": "olijfolie",
  "extra vierge olijfolie": "olijfolie",
  "balsamico": "balsamicoazijn",
  "ketjap manis": "ketjap",
  "griekse yoghurt (naturel)": "griekse yoghurt",
  "witte of basmatirijst": "rijst",
  "rijst (ongekookt)": "rijst",
  "pasta (penne of fusilli)": "pasta",
  "tarwebloem": "bloem"
});
 const aliases=Object.freeze({
  "santa maria kruidenmix crispy chicken": "santa maria crispy chicken seasoning mix",
  "santa maria crispy chicken kruidenmix": "santa maria crispy chicken seasoning mix",
  "rode paprika": "paprika",
  "verse tomaat": "tomaat",
  "verse tomaten": "tomaat",
  "rijpe tomaten": "tomaat",
  "eieren": "ei",
  "gedroogde oregano": "oregano",
  "wortels": "wortel",
  "verse rode peper": "rode peper",
  "knoflookpoeder voor de saus": "knoflookpoeder",
  "zout voor de rode ui": "zout",
  "grofgemalen zwarte peper": "zwarte peper",
  "gedroogde dille": "dille",
  "gedroogde peterselie": "peterselie (gedroogd)",
  "marjoraan (gedroogd)": "marjoraan",
  "korianderblad (gedroogd)": "korianderblad",
  "olijfolie voor de pitabroodjes": "olijfolie",
  "extra vierge olijfolie": "olijfolie",
  "balsamico": "balsamicoazijn",
  "ketjap manis": "ketjap",
  "griekse yoghurt (naturel)": "griekse yoghurt",
  "witte of basmatirijst": "rijst",
  "rijst (ongekookt)": "rijst",
  "pasta (penne of fusilli)": "pasta",
  "tarwebloem": "bloem",
  "verse knoflook": "knoflook",
  "verse platte peterselie": "verse peterselie",
  "rode paprika (schoongemaakt)": "paprika",
  "tomaten": "tomaat",
  "tomaat (zonder zaadlijsten)": "tomaat",
  "ui (gepeld)": "ui",
  "uien (gepeld gewicht)": "ui",
  "uien": "ui",
  "winterwortel (schoongemaakt gewicht)": "wortel",
  "schoongemaakte sperziebonen": "sperziebonen",
  "zalmfilet zonder graat": "zalmfilets",
  "zalmfilet": "zalmfilets",
  "grof gemalen zwarte peper": "zwarte peper",
  "fijn zout": "zout",
  "extra zout": "zout",
  "gedroogde rozemarijn": "rozemarijn",
  "gedroogde tijm": "tijm",
  "komijnpoeder": "komijn",
  "gemalen komijn": "komijn",
  "zoet paprikapoeder": "paprikapoeder",
  "fijn paneermeel": "paneermeel",
  "extra balsamico": "balsamicoazijn",
  "extra chilipoeder": "chilipoeder",
  "extra franse mosterd": "franse mosterd",
  "extra grove mosterd naar smaak": "grove mosterd",
  "extra kastanjechampignons voor de saus": "kastanjechampignons",
  "extra melk naar behoefte": "melk",
  "extra pure chocolade voor garnering": "pure chocolade",
  "extra rucola voor carpaccio": "rucola",
  "kaneel voor de appelmoes": "kaneel",
  "olijfolie (alleen als het spek weinig vet afgeeft)": "olijfolie",
  "olijfolie (voor bakken)": "olijfolie",
  "zonnebloemolie (voor bakken)": "zonnebloemolie",
  "zonnebloemolie (voor marinade)": "zonnebloemolie",
  "zonnebloemolie voor optionele extra champignons": "zonnebloemolie",
  "sojasaus (voor marinade)": "sojasaus",
  "sojasaus (voor woksaus)": "sojasaus",
  "slagroom voor chocoladebasis": "slagroom",
  "slagroom voor opkloppen": "slagroom",
  "suiker voor het eiwit": "suiker",
  "suiker voor het karamelliseren": "suiker",
  "ongezoet cacaopoeder voor de vormpjes": "ongezoet cacaopoeder",
  "ongezouten roomboter om in te vetten": "ongezouten roomboter",
  "ei (om te bestrijken; ongeveer de helft nodig)": "ei",
  "jasmijnrijst (ongekookt)": "jasmijnrijst",
  "gewassen krieltjes": "krieltjes",
  "krieltjes, vastkokend en met schil": "krieltjes",
  "mais (uitgelekt)": "mais (uitgelekt)",
  "verse frambozen": "frambozen",
  "rode paprika's": "paprika",
  "courgettes": "courgette",
  "komkommers": "komkommer",
  "sjalotten": "sjalot",
  "bosuitjes": "bosui",
  "citroen (voor rasp en sap)": "citroen",
  "geraspte jong belegen kaas": "jong belegen kaas",
  "geraspte cheddar": "cheddar",
  "geraspte mozzarella": "mozzarella",
  "gezeefde tomaten": "passata",
  "tomaten passata": "passata",
  "extra glutenvrije truffelmayonaise voor carpaccio": "glutenvrije truffelmayonaise",
  "glutenvrije kant-en-klare champignonroomsaus (bijvoorbeeld 5 verpakkingen van 190 ml)": "glutenvrije kant-en-klare champignonroomsaus"
});
 const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 const lookup=(table,key)=>own(table,key)?table[key]:key;
function normalizedUnit(u){
 return ({stuk:'stuks',teentje:'teentjes',plantje:'plantjes',blaadje:'blaadjes',plak:'plakken',snee:'sneetjes',blad:'bladen'})[u]||u||'';
}
function basketName(name){
 return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('nl-NL');
}
function basketConversion(u){
 const unit=normalizedUnit(u).toLowerCase();
 const units={g:['gewicht','g',1],kg:['gewicht','g',1000],ml:['volume','ml',1],l:['volume','ml',1000],tl:['volume','ml',5],el:['volume','ml',15]};
 if(units[unit]){const [group,base,factor]=units[unit];return {group,unit:base,factor,sourceUnit:unit}}
 return {group:'eenheid:'+unit,unit:normalizedUnit(u),factor:1,sourceUnit:unit};
}

const SHOP_PIECE_WEIGHTS={paprika:160,courgette:300,ui:130,'gele ui':130,'rode ui':120,sjalot:45,tomaat:120,wortel:100,komkommer:350,'rode peper':20,ei:55};
const BREAD_SLICE_GRAMS=35;
const SHOP_SPICES=new Set('witte peper|gemberpoeder|gemalen karwijzaad|gemalen piment|cayennepeper|italiaanse kruiden|dille|gerookt paprikapoeder|gedroogde basilicum|knoflookpoeder|uienpoeder|komijn|komijnzaad|korianderblad|kaneel|kerrie|kurkuma|laurierblad|marjoraan|oregano|paprikapoeder|peterselie (gedroogd)|rozemarijn|tijm|zwarte peper|zout'.split('|'));

// De maten zijn gangbare supermarktverpakkingen, geen exacte merkvoorschriften.
const SHOP_PACKS={
 'witte snelkookrijst':['pak',400,'g'],
 'mascarpone':['bakje',250,'g'],'witte chocolade':['reep',100,'g'],
 'ongezouten gepelde pistachenoten':['zakje',70,'g'],
 'passata':['pak',500,'g'], 'tomatenpuree':['blikje',70,'g'], "grand'italia basilico pastasaus":['pot',400,'g'],
 'satésaus (bereid)':['pot',350,'g'],'instantgist':['zakje',7,'g'],
 'appelstroop':['pot',350,'ml'],'honing':['pot',350,'ml'],
 'mayonaise':['pot',450,'ml'],'mosterd':['pot',200,'ml'],
 'franse mosterd':['pot',200,'ml'],'dijonmosterd':['pot',200,'ml'],
 'glutenvrije dijonmosterd':['pot',200,'ml'],
 'sriracha':['fles',200,'ml'],'citroensap':['fles',200,'ml'],
 'balsamicoazijn':['fles',250,'ml'],'sojasaus':['fles',250,'ml'],
 'ketjap':['fles',250,'ml'],'olijfolie':['fles',500,'ml'],
 'zonnebloemolie':['fles',1000,'ml'],'olie':['fles',500,'ml'],
 'kookroom':['pakje',200,'ml'],'melk':['pak',1000,'ml'],
 'slagroom':['bekertje',250,'ml'],'runderbouillon':['pak',500,'ml'],
 'santa maria crispy chicken seasoning mix':['zakje',50,'g'],
 'chipotlepepers in adobosaus':['blikje',230,'g'], 'zure room':['bekertje',125,'g'],
 'la trappe dubbel':['fles',330,'ml'],
 'bruin brood':['brood',20,'sneetjes'],'cheddar':['pak',8,'plakken']
};
// Indicatieve keukenmaten voor koopadvies: 5 g mosterd per tl, 14 g mayonaise
// per el (USDA); 1 tl = 5 ml, 1 el = 15 ml. Geen alias voor dieetvereisten.
const CONDIMENT_DENSITIES=Object.freeze({'dijonmosterd':1,'glutenvrije dijonmosterd':1,'mayonaise':14/15});
// v3: eerdere gewicht- en volumerijen hadden verschillende sleutels.
const RECHECK_CONDIMENTS=new Set(['dijonmosterd','mayonaise']);
const SHOP_PLURALS={potje:'potjes',pot:'potten',blikje:'blikjes',fles:'flessen',pakje:'pakjes',pak:'pakken',bekertje:'bekertjes',zakje:'zakjes',bol:'bollen',bosje:'bosjes',plantje:'plantjes',krop:'kroppen',brood:'broden'};


 const legacyCanonical=name=>lookup(legacyAliases,basketName(name));
 const canonical=name=>lookup(aliases,basketName(name));
 const registered=new Set([
  "bastognekoeken",
  "mascarpone",
  "ongezouten gepelde pistachenoten",
  "verse munt",
  "witte chocolade",
  "haricots verts",
  "pijnboompitten",
  "glutenvrije truffelmayonaise",
  "rundercarpaccio (alleen vlees)",
  "achterham",
  "afbakstokbrood",
  "ah rosti (kant-en-klaar, bijvoorbeeld rosti-rondjes)",
  "aperol",
  "appelazijn",
  "appelmoes (of pruimencompote)",
  "appelstroop",
  "balsamicoazijn",
  "basilico pastasaus",
  "basilicum",
  "basmatirijst",
  "bavette",
  "biefstuk",
  "ossenhaas",
  "bintje- of agria-aardappelen",
  "bloem",
  "bosui",
  "boter",
  "briochebollen (of andere zachte broodjes)",
  "bruin brood",
  "bruine suiker",
  "bruiswater",
  "champignons",
  "grote vulchampignons",
  "belegen goudse kaas",
  "extra belegen boerenkaas",
  "cheddar",
  "chipotlepepers in adobosaus",
  "cherrytomaten",
  "chilipoeder",
  "chilivlokken",
  "citroen",
  "citroenrasp",
  "citroensap",
  "complete glutenvrije rundercarpaccioporties, inclusief kaas, dressing en pitten (ca. 50–70 g vlees per persoon)",
  "courgette",
  "diepvrieskrulfriet",
  "dijonmosterd",
  "glutenvrije dijonmosterd",
  "dille",
  "donkere rum om rozijnen in te weken",
  "ei",
  "extra glutenvrije truffelmayonaise voor carpaccio",
  "feta",
  "fijn zeezout",
  "flatbread",
  "frambozen",
  "franse mosterd",
  "gebakken uitjes",
  "gedroogde basilicum",
  "gele ui",
  "gemalen korianderzaad",
  "witte peper",
  "gemberpoeder",
  "gemalen karwijzaad",
  "gemalen piment",
  "cayennepeper",
  "gemengde sla",
  "gepasteuriseerde eidooier",
  "geraffineerde zonnebloemolie om te frituren (niet volledig opgenomen)",
  "geraspte kaas",
  "gerookt paprikapoeder",
  "gerookte spekreepjes",
  "geroosterde ongezouten pinda's",
  "gestoomde eiernoedels",
  "glutenvrije kant-en-klare champignonroomsaus",
  "glutenvrije kant-en-klare rodewijnsaus of rodewijnjus",
  "gnocchi",
  "grand'italia basilico pastasaus",
  "griekse yoghurt",
  "griekse yoghurt 2% vet",
  "groene pesto",
  "grote flatbreads",
  "grote libanese platbroden of dunne wraps",
  "grote pitabroodjes (ca. 18 cm)",
  "grote wraps",
  "grove mosterd",
  "half-om-halfgehakt",
  "hamburgerbroodjes",
  "heet water voor stoom",
  "honing",
  "ijsbergsla",
  "ijsblokjes",
  "instantgist",
  "italiaanse kruiden",
  "jasmijnrijst",
  "jong belegen kaas",
  "kaneel",
  "kastanjechampignons",
  "kerrie",
  "ketjap",
  "kipdijfilet",
  "kipfilet",
  "kipgyros",
  "kippenbouillon (bereid)",
  "knoflook",
  "knoflook-kruidenboter (zelfgemaakt of kant-en-klaar)",
  "knoflookpoeder",
  "komijn",
  "komijnzaad",
  "komkommer",
  "kookroom",
  "kookroom 15% vet",
  "korianderblad",
  "koude roomboter voor extra glans in de jus",
  "krieltjes",
  "kruidenboter (kant-en-klaar)",
  "kruimige aardappelen (geschild gewicht)",
  "krulfriet",
  "kurkuma",
  "la trappe dubbel",
  "lamb weston rustic fries",
  "laurierblad",
  "limoensap",
  "mager rundergehakt (circa 10% vet)",
  "mais (uitgelekt)",
  "maizena",
  "makrut-limoenblaadjes",
  "marjoraan",
  "mayonaise",
  "melk",
  "melkchocolade",
  "middelfijne mosterd",
  "middelgrote tortilla's",
  "mini tortilla's",
  "middelgrote wraps",
  "mosterd",
  "mozzarella",
  "naturel roomkaas",
  "paturain knoflook en fijne kruiden",
  "speklap naturel zonder zwoerd",
  "nootmuskaat",
  "oestersaus",
  "olie",
  "olie uit de pot zongedroogde tomaten",
  "olijfolie",
  "ongezoet cacaopoeder",
  "ongezouten roomboter",
  "oploskoffie",
  "oregano",
  "paneermeel",
  "pangasiusfilets (naturel, ontdooid)",
  "panko",
  "paprika",
  "paprikapoeder",
  "parmezaanse kaas",
  "passata",
  "pasta",
  "pasta (rigatoni of penne)",
  "pastakookwater (bewaren)",
  "peper en zout",
  "perzisch flatbread (25–30 cm)",
  "peterselie (gedroogd)",
  "poedersuiker",
  "prosecco (bij voorkeur brut)",
  "pure chocolade",
  "pure chocolade (65–70% cacao)",
  "pure chocolade 60–70% cacao, glutenvrij",
  "rijst",
  "witte snelkookrijst",
  "rijstazijn",
  "rode peper",
  "rode ui",
  "rookworst",
  "roomboter",
  "roomboterbladerdeeg (diepvries, circa 10 × 10 cm)",
  "rosti rondjes",
  "rozemarijn",
  "rozijnen",
  "rucola",
  "runderbouillon",
  "rundergehakt",
  "rundergehakt (bij voorkeur circa 15% vet)",
  "runderriblappen",
  "runderstoofvlees",
  "salami",
  "santa maria crispy chicken seasoning mix",
  "sambal oelek",
  "satesaus (bereid)",
  "sesamolie",
  "sinaasappel",
  "sjalot",
  "sla",
  "slagroom",
  "sojasaus",
  "sperziebonen",
  "sriracha",
  "stokbrood",
  "suiker",
  "sumak",
  "tagliatelle (droog)",
  "thaise basilicum",
  "thaise rode currypasta",
  "tijm",
  "tomaat",
  "tomatenpuree",
  "ui",
  "uienpoeder",
  "vanille-extract",
  "vanille-ijs",
  "vanillesuiker",
  "varkenshaas",
  "verse basilicum",
  "verse gember",
  "verse koriander",
  "verse peterselie",
  "verse spinazie",
  "verse tijm",
  "vissaus",
  "volle kokosmelk",
  "volle melk",
  "voorgekookte aardappelschijfjes",
  "warme runderbouillon",
  "water",
  "wortel",
  "zalmfilets",
  "zelfrijzend bakmeel",
  "zongedroogde tomaten op olie (uitgelekt)",
  "zonnebloemolie",
  "zout",
  "zout en peper",
  "zure room",
  "zwarte peper"
]);
 const supportedUnits=Object.freeze('g|kg|ml|l|tl|el|stuk|stuks|teentje|teentjes|snee|snufje|klein snufje|plakken|plakjes|blad|blaadjes|plantje|schijfjes|bolletjes|grote|porties|takjes|naar smaak'.split('|'));
 function registeredName(name){return registered.has(canonical(name));}
 // Keep the original key algorithm for legacy saved shopping checks.
function legacyProfile(item){
 const name=legacyCanonical(item.name);
 if(name==='water'||name==='heet water voor stoom')return null; // Kraanwater is geen boodschap.
 const label=name.charAt(0).toLocaleUpperCase('nl-NL')+name.slice(1);
 if(SHOP_SPICES.has(name)){
  const size=name==='zout'?200:(name==='paprikapoeder'||name==='gerookt paprikapoeder'||name==='kerrie'?90:60);
  return {id:name,name:label,type:'pack',base:'ml',size,unit:'potje'};
 }
 if(Object.prototype.hasOwnProperty.call(SHOP_PIECE_WEIGHTS,name)){
  return {id:name,name:label,type:'pieces',base:'pieces',weight:SHOP_PIECE_WEIGHTS[name]};
 }
 if(name==='knoflook')return {id:name,name:label,type:'pack',base:'cloves',size:9,unit:'bol'};
 if(name==='verse basilicum'||name==='verse peterselie'){
  return {id:name,name:label,type:'pack',base:'freshHerbs',size:25,unit:name==='verse basilicum'?'plantje':'bosje'};
 }
 if(name==='sla'||name==='ijsbergsla')return {id:name,name:label,type:'pack',base:'lettuce',size:12,unit:'krop'};
 if(name==='bloem'||name==='tarwebloem'||name==='suiker'){
  return {id:name,name:label,type:'weight',base:'g',spoonGrams:name==='suiker'?12:10};
 }
 if(Object.prototype.hasOwnProperty.call(SHOP_PACKS,name)){
  const [unit,size,base]=SHOP_PACKS[name];
  return {id:name,name:label,type:'pack',unit,size,base};
 }
 const c=basketConversion(item.unit);
 if(c.group==='eenheid:stuks'||c.group==='eenheid:plantjes')return {id:name,name:label,type:'pieces',base:'pieces'};
 return {id:name+'|'+c.group,name:item.name,type:'raw',base:c.unit,group:c.group};
}

 function legacyShopKey(item){
  const p=legacyProfile(item);
  return p?'winkel:'+p.id+(p.type==='raw'?'|'+p.group:''):null;
 }
 // Approximate edible/unit weights for planning only; no automatic conversion without a profile.
 const PIECE_WEIGHTS=Object.freeze({...SHOP_PIECE_WEIGHTS,bosui:20,citroen:120});
 const affected=new Set([...Object.keys(aliases).filter(key=>lookup(legacyAliases,key)!==aliases[key]).map(key=>aliases[key]),
  'bosui','citroen','tomaat','griekse yoghurt','honing','knoflook','verse basilicum','verse peterselie','sla','ijsbergsla','tomatenpuree','zout']);
 function conversion(item){
  // 'grote' is a count in the existing tomato recipe; preserve its literal recipe text.
  if(canonical(item.name)==='tomaat'&&item.unit==='grote')return basketConversion('stuks');
  return basketConversion(item.unit);
 }
 function profile(item){
  const name=canonical(item.name),c=conversion(item);
  if(['water','heet water voor stoom','pastakookwater (bewaren)','olie uit de pot zongedroogde tomaten'].includes(name))return null;
  const label=name.charAt(0).toLocaleUpperCase('nl-NL')+name.slice(1);
  const piece=c.group==='eenheid:stuks',weight=c.group==='gewicht',volume=c.group==='volume';
  const rough=['naar smaak','snufje','klein snufje'].includes(c.sourceUnit);
  if(own(PIECE_WEIGHTS,name)&&(piece||weight))return {id:name,name:label,type:'pieces',base:'pieces',weight:PIECE_WEIGHTS[name]};
  if(name==='knoflook'&&(c.sourceUnit==='teentjes'||rough))return {id:name,name:label,type:'pack',base:'cloves',size:9,unit:'bol'};
  if((name==='verse basilicum'||name==='verse peterselie'||name==='verse koriander')&&(weight||['plantjes','blaadjes','el','tl'].includes(c.sourceUnit)))
   return {id:name,name:label,type:'pack',base:'freshHerbs',size:25,unit:name==='verse basilicum'?'plantje':'bosje'};
  if((name==='sla'||name==='ijsbergsla')&&(weight||['blaadjes','bladen'].includes(c.sourceUnit)))
   return {id:name,name:label,type:'pack',base:'lettuce',size:350,unit:'krop'};
  if(name==='zout'&&(weight||volume||rough))return {id:name,name:label,type:'pack',base:'g',size:500,unit:'pak',spoonGrams:18};
  if(SHOP_SPICES.has(name)&&(volume||rough)){
   const size=name==='zout'?200:(['paprikapoeder','gerookt paprikapoeder','kerrie'].includes(name)?90:60);
   return {id:name,name:label,type:'pack',base:'ml',size,unit:'potje'};
  }
  const spoonGrams=({bloem:10,suiker:12,'griekse yoghurt':15,maizena:8})[name];
  if(spoonGrams&&(weight||['el','tl'].includes(c.sourceUnit)))return {id:name,name:label,type:'weight',base:'g',spoonGrams};
  if(own(SHOP_PACKS,name)){
   const [unit,size,base]=SHOP_PACKS[name];
   if(base==='g'&&(weight||['el','tl'].includes(c.sourceUnit)&&name==='tomatenpuree'))
    return {id:name,name:label,type:'pack',unit,size,base,spoonGrams:15};
   if(base==='ml'&&(volume||weight&&(name==='honing'||own(CONDIMENT_DENSITIES,name))))
    return {id:name,name:label,type:'pack',unit,size,base,density:name==='honing'?1.4:CONDIMENT_DENSITIES[name],approximateDensity:own(CONDIMENT_DENSITIES,name)};
   if(base==='sneetjes'&&(c.sourceUnit==='sneetjes'||weight)||base==='plakken'&&c.sourceUnit==='plakken')
    return {id:name,name:label,type:'pack',unit,size,base};
  }
  if(piece||c.sourceUnit==='plantjes')return {id:name,name:label,type:'pieces',base:'pieces'};
  return {id:name+'|'+c.group,name:aliases[basketName(item.name)]?label:item.name,type:'raw',base:c.unit,group:c.group};
 }
 function sourceAmount(item,p){
  const n=Number(item.qty),c=conversion(item),u=c.sourceUnit;
  if(!Number.isFinite(n))return null;
  if(['snufje','klein snufje','naar smaak'].includes(u)&&p.type==='pack')return null;
  if(p.base==='pieces')return c.group==='gewicht'?n*c.factor/p.weight:n;
  if(p.base==='cloves')return n;
  if(p.base==='freshHerbs'){
   if(c.group==='gewicht')return n*c.factor;
   if(u==='plantjes')return n*25;
   if(u==='blaadjes')return n*.5;
   return n*(u==='el'?4:1.5);
  }
  if(p.base==='lettuce')return c.group==='gewicht'?n*c.factor:n*12;
  if(p.base==='g'){
   if(c.group==='gewicht')return n*c.factor;
   if(u==='el')return n*p.spoonGrams;
   if(u==='tl')return n*p.spoonGrams/3;
   return null;
  }
  if(p.base==='ml')return c.group==='gewicht'?n*c.factor/p.density:n*c.factor;
  if(p.base==='sneetjes')return c.group==='gewicht'?n*c.factor/BREAD_SLICE_GRAMS:n;
  if(p.base==='plakken')return n;
  return n*c.factor;
 }
 function shopKey(p,item){
  // New identity for changed groups, so one previously checked alias cannot hide an unchecked other alias.
  // Distinct incompatible measurements of the same product remain distinct rows.
  const name=canonical(item.name);
  return (RECHECK_CONDIMENTS.has(name)?'winkel:v3:':affected.has(name)?'winkel:v2:':'winkel:')+p.id+(p.type==='raw'?'|'+p.group:'');
 }
 function pieceEquivalent(item,n,unusedAliases,format){
  const name=canonical(item.name),weight=PIECE_WEIGHTS[name];
  if(!weight||name==='ei'||!Number.isFinite(n)||n<=0)return '';
  const c=conversion(item);
  if(c.sourceUnit==='stuks')return 'ca. '+Math.max(1,Math.round(n*weight))+' g';
  if(c.group!=='gewicht')return '';
  const pieces=Math.max(.1,Math.round(n*c.factor/weight*10)/10);
  return 'ca. '+format(pieces,'stuks')+' '+(pieces<=1?'stuk':'stuks');
 }
 // Explicit status wins. For a merged row, old statuses count only when all former rows were checked.
 // Explicit false on any former row prevents a false positive, including pantry overrides.
 function savedStatus(row,checks,prefix=''){
  const key=prefix+row.key;
  if(own(checks,key))return Boolean(checks[key]);
  // Een oude positieve check kan slechts één oude maateenheid betreffen.
  // Vraag opnieuw bevestiging; behoud expliciete negatieve keuzes.
  if(RECHECK_CONDIMENTS.has(row.pantryId)&&row.key==='winkel:v3:'+row.pantryId){
   const old='winkel:'+row.pantryId;
   const keys=[old,old+'|gewicht|gewicht',...row.legacyKeys];
   return keys.some(k=>own(checks,prefix+k)&&checks[prefix+k]===false)?false:undefined;
  }
  const states=[...row.legacyShopGroups].map(([shop,groups])=>{
   if(shop&&own(checks,prefix+shop))return Boolean(checks[prefix+shop]);
   const values=[...groups].map(([combined,original])=>own(checks,prefix+combined)?Boolean(checks[prefix+combined]):own(checks,prefix+original)?Boolean(checks[prefix+original]):undefined);
   return values.includes(false)?false:values.length&&values.every(v=>v===true)?true:undefined;
  });
  return states.includes(false)?false:states.length&&states.every(v=>v===true)?true:undefined;
 }
 return {aliases,legacyAliases,canonical,legacyCanonical,registeredNames:()=>[...registered],registeredName,supportedUnits,normalizedUnit,basketName,basketConversion,conversion,profile,sourceAmount,legacyShopKey,shopKey,pieceEquivalent,savedStatus,PIECE_WEIGHTS,BREAD_SLICE_GRAMS,SHOP_PLURALS};
});
