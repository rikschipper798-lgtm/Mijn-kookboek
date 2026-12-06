# Technische architectuur en onderhoudbaarheid

## Uitgangssituatie (29 november 2026)

De applicatie is een statische PWA met GitHub Pages, een JSON-receptencatalogus,
lokale browseropslag en optionele Supabase-synchronisatie. Het publicatiepakket
werkt met een expliciete allowlist. Een verplichte kwaliteitscontrole toetst
regressies, recepten, revisies en elf browseronderdelen voordat publicatie kan
plaatsvinden. Er is geen framework of bundler nodig om de app te gebruiken.

De meting op main (commit 408af649) laat twee grote HTML-bestanden zien:
index.html circa 2.999 regels, waarvan circa 2.085 inline JavaScript;
voeding.html circa 1.382 regels, waarvan circa 800 inline JavaScript.
De afzonderlijke modules voor porties, voeding, voorraad, accountdata en
cloudclients zijn een goede basis, maar de pagina's combineren nog steeds
presentatie, toestand, eventhandlers en bedrijfslogica. Verschillende bestaande
regressietests lezen rechtstreeks de inline scripts of delen daarvan.

## Prioriteiten en aanpak

1. **Offline/publicatiecontract.** De serviceworker en de publicatie-allowlist
   moeten overeenkomen; iedere lokale afhankelijkheid van een offline pagina
   moet worden geleverd én offline bereikbaar zijn. Een query op een offline
   pagina moet naar de eigen gecachte pagina terugvallen, niet naar de homepage.
   Nieuwe automatische tests borgen dit en de gelijke SDK-versie in de vier
   betrokken bestanden. De sleutelgenerator is geen verplichte offline pagina.
2. **Modularisering in kleine stappen.** Eerst afgebakende pure functies voor
   receptzoek/filterlogica of formattering extraheren; daarna eventueel
   boodschappen, kookmodus en voedingsdagboek. Per stap de bestaande
   testharnassen aanpassen en regressies draaien. Geen big-bang migratie.
3. **Cloudcontract.** Er is al één gedeelde client per pagina. De twee
   cloudmodules hebben daarnaast nog compatibiliteitsladers. De SDK-pins zijn
   nu gelijk; ruim de duplicatie pas op nadat de losse testharnassen en
   foutafhandeling aantoonbaar dezelfde werking ondersteunen. Geen wijziging
   aan synchronisatiejournal, accountisolatie of databaseschema in deze stap.
4. **Prestaties.** De afbeeldingenmap bevat circa 7,9 MB aan bestanden, inclusief
   oudere assets. Niet alle bestanden worden door recepten gebruikt of vooraf
   gecachet. Meet eerst daadwerkelijke netwerk-, cache- en laadtijden; verwijder
   geen bestanden op basis van grootte alleen. De HTML-bestanden bevatten
   samen circa 74 KB inline CSS; splits gedeelde stijlen alleen als dat
   aantoonbaar nuttig is en de offline/visuele tests groen blijven.
5. **Documentatie.** Leg het modulecontract en de testaanpak vast bij iedere
   extractie. Actualiseer de kwaliteitscontroledocumentatie waar tellingen
   achterlopen (elf browseronderdelen in de huidige matrix).

## Acceptatiegrenzen

Behoud publieke receptlinks, opslagkeys, gebruikersgegevens, recepten en
databasecontracten. Geen frameworkmigratie, geen wijziging aan productiegegevens,
geen volledige databasehersteltest en geen omzeiling van branchbeveiliging.
Test desktop en mobiel, offline routes, accountwissels en delen bij iedere
wijziging. De architectuuraudit is geen onafhankelijke beveiligingsaudit of
gemeten prestatiebenchmark.

## Eerste module-extractie: receptzoeker

`recipe-search.js` bevat zoeknormalisatie, doorzoekbare receptvelden (inclusief
varianten en ingrediënten), filters, zoekscore en sortering. De module heeft
geen DOM- of opslagafhankelijkheden. `index.html` levert alleen de huidige
filterwaarden, bestaande recepthelpers en persoonlijke statusaccessors en
rendert de geselecteerde recepten. De module is expliciet gepubliceerd en
opgenomen in de offline cache; bestaande tests gebruiken dezelfde module.
De zoekrangschikking en bediening blijven gelijk. Volgende mogelijke extractie:
boodschappenlijst, te beginnen met pure eenheidsconversie en aggregatie.

## Tweede module-extractie: boodschappenlijst

`recipe-basket.js` bevat eenheidsconversies, productaliassen, verpakkingsprofielen,
hoeveelheidsberekeningen, uitsplitsing van gekoppelde basisrecepten, optionele
ingrediënten en aggregatie. Ook de weergavehoeveelheid en de afgeleide lijst met
reeds bij recepten afgevinkte ingrediënten zijn naar deze module verhuisd.
De pagina levert de actuele recepten, mand en afvinkstatus en houdt rendering,
opslag, handmatige voorraadoverschrijvingen en eventhandlers in eigen beheer.
Bestaande product- en legacy-sleutels blijven identiek. De module heeft geen
DOM-, opslag- of cloudafhankelijkheid en is opgenomen in de publicatie/offlineketen.
Volgende extractie: kookmodus, beginnend met timer- en voortgangsberekeningen.

## Derde module-extractie: kookmodus

`recipe-cook-mode.js` bevat de vorming van schaalbare kookstappen, selectie van
relevante ingrediënten, hervatten en vastleggen van de bestaande voortgangsstructuur,
timersuggesties en de timerstatusovergangen (start, pauze, hervatten, verlopen).
Tijd wordt expliciet meegegeven, zodat de timer onafhankelijk van de klok kan
worden getest. De pagina beheert nog DOM, toetsenbordfocus, intervalplanning,
geluid/trilling, scherm aanhouden en atomair opslaan van persoonlijke feedback.
Geen wijziging aan bestaande opslagkeys of gebruikersdata. De module wordt
gepubliceerd en offline gecachet; de volgende stap is het voedingsdagboek.

## Vierde module-extractie: voedingsdagboek

`nutrition-diary.js` bevat de bestaande dagboekvalidatie, standaarddoelen,
UTF-8-opslagmeting, dagtotalen, weekoverzicht, receptopties en automatische
werkdagmaaltijden. `nutrition-entries.js` blijft verantwoordelijk voor
porties en historische voedingswaardesnapshots. De pagina beheert mutaties
van invoerformulieren, bevestigingen, de rollback rond opslag en synchronisatie.
Automatische werkdagmaaltijden ontvangen de bestaande staat, datum en ID-functie;
de module schrijft niet zelf naar opslag. De opslagkeys, validatielimieten,
accountcontracten en structuur van dagregistraties veranderen niet.

## Laatste stap: dubbele code en cacheprestaties

De beide cloudmodules gebruiken uitsluitend `cloud-client.js`; de oude
compatibiliteitsladers zijn verwijderd. De gedeelde client bewaart één promise,
laadt de vastgepinde SDK eenmaal en maakt na een laadfout een nieuwe poging
mogelijk. De bestaande authopties, accountbinding, synchronisatiejournalen en
databasecontracten blijven gelijk. De unit-testharnassen laden nu ook de
werkelijke gedeelde client. De serviceworker deelt zijn cache-first implementatie
met de publieke SDK-route; opaque responses zijn uitsluitend voor die route
expliciet toegestaan.

De fotocache behoudt onafhankelijk van de codecache zijn v26-naam. Bij
code-updates blijven reeds gecachte foto's beschikbaar en worden alleen
ontbrekende foto's geprefetcht. Een gewijzigde foto onder dezelfde naam wordt
zoals voorheen bij online bekijken vernieuwd (stale-while-revalidate). Een
expliciete volledige foto-invalidering vereist een nieuwe IMAGE_CACHE_VERSION.
Oudere apparaten zonder v26-cache laden de foto's eenmalig opnieuw. De
voorraadmodule wordt online bijgewerkt, net als de andere applicatiemodules.

Meting vóór deze wijziging: 36 unieke gerefereerde foto's, samen 4.976.070 bytes
in de repository (circa 4,98 MB); dat is de maximale bestandsomvang van de
volledige foto-prefetch die bij een code-update niet opnieuw nodig is als alle
foto's al gecachet zijn. Dit is geen gemeten netwerkwinst: HTTP-cache,
compressie, nieuwe foto's en het hernieuwen bij bekijken beïnvloeden verkeer.
De twee HTML-hoofdbestanden zijn door de eerdere extracties samen van 281.704
naar 261.684 bytes gegaan (-20.020 bytes). De totale JavaScript-grootte is niet
noodzakelijk gedaald; modulariteit en afzonderlijke tests zijn de primaire winst.
Geen afbeeldingen verwijderd en geen echte laadtijdbenchmark uitgevoerd.

## Datagedreven maaltijdsamensteller

`recepten.json` bevat optionele `composerParts`: stabiele unieke
alfanumerieke `key` (max. 24 tekens), unieke oplopende `order` (bestaande
waarden niet wijzigen), `type` (main, veg, side, extra), `label`,
`shortLabel`, `info`, `equipment` en eventueel `stepOrder`.
Groenteonderdelen noemen de zichtbare broningrediënten in `vegetables`.
Alleen recepten voor twee personen met gestructureerde stappen zijn
momenteel geschikt. Bestaande combinatiecodes en deellinks blijven gelijk.

- `mode: "whole"`: alle broningrediënten en -stappen; actuele voeding uit
  het bronrecept. De bestaande nauwkeurige audit wordt alleen gebruikt zolang
  de bronfingerprint gelijk blijft.
- `mode: "selection"`: expliciete groepen of ingrediënten en stapindices uit
  een groter recept. De voedingsaudit en `basis` (fingerprint van ingrediënten,
  stappen, porties en voeding) zijn verplicht. Bij verandering blokkeert de
  kwaliteitscontrole totdat selectie, stappen en voeding opnieuw zijn
  beoordeeld. Een foto- of versie-update alleen verandert de fingerprint niet.
  Gebruik `require('./meal-composer').fingerprint(recept)` pas na controle.
  Bestaande speciale bereidingsaanpassingen en apparatuurregels blijven behouden.

Zonder voedingswaarden kan een onderdeel worden gekookt en aan de boodschappen
worden toegevoegd; de combinatie krijgt geen onvolledig dagboektotaal.
De combinatieversie is de som van de versies van unieke bronrecepten.
Historische dagboekregistraties behouden hun bestaande voedingssnapshot.
De courgetteroerbak is het eerste nieuw aangesloten onderdeel; daarvoor
ontbreken nog voedingswaarden. Algemene tijds- en apparatuurplanning voor
willekeurige combinaties volgt in een aparte stap.

## Centrale ingrediëntenstandaard

`ingredients.js` is de gedeelde bron voor productidentiteiten, expliciete
aliassen, ondersteunde recepteenheden, koopprofielen en indicatieve
stuk-/verpakkingsgewichten. Recepten houden hun oorspronkelijke ingrediënten,
hoeveelheden, namen, indexverwijzingen en voedingsaudits. De validator
vereist dat nieuwe productnamen (ook koopalternatieven) een geregistreerde
identiteit of expliciete alias hebben. Voeg een nieuw product toe aan de
registerlijst of een gecontroleerde alias aan de aliaslijst; maak geen
generieke fuzzy koppelingen. Verschillende vetpercentages, dieetproducten,
specifieke rijstsoorten en verse versus gedroogde kruiden blijven gescheiden.

De boodschappenmodule gebruikt dezelfde identiteit als de voorraad en
rekent alleen ondersteunde eenheden samen. Gewichten per stuk en
verpakkingsgroottes zijn indicatief. Niet-converteerbare eenheden blijven
gescheiden; kraanwater, bewaard pastakookwater en olie uit een reeds
benodigde pot zijn geen losse boodschappen. De nieuwe koopprofielen
omvatten onder meer bosui, citroen, verse knoflook en verse peterselie.
Honing gebruikt een benaderde dichtheid van 1,4 g/ml; voor tomatenpuree
en yoghurt wordt 15 g per eetlepel aangenomen. Sla wordt als een
indicatieve krop van 350 g gerekend, bladgewicht 12 g.

Bestaande voorraadsleutels blijven geldig bij laden, cloud en back-up.
De nieuwe canonicalisatie wordt gebruikt bij vergelijken en toevoegen;
bij tegenstrijdige historische aliassen geldt niet in huis totdat de
gebruiker expliciet de voorraadstatus wijzigt. Gewijzigde koopprofielen
gebruiken een eigen `winkel:v2:`-sleutel. De oude winkel- en
afvinksleutels worden gelezen: een samengevoegde regel telt alleen als
afgevinkt als alle oude regels afgevinkt waren. Een expliciete oude
voorraaduitzondering 'toch kopen' blijft van toepassing. Er wordt geen
destructieve migratie van lokale opslag of cloudgegevens uitgevoerd.
`ingredients.js` wordt op beide pagina's vóór pantry.js geladen en is
opgenomen in het publicatie- en offlinepakket.

Ook bij verpakkingen toont de lijst de oorspronkelijke benodigde hoeveelheid.
Bij gemengde gram- en lepelmaten blijven de beide bronmaten zichtbaar; bij
gewichtsomrekeningen staat `ca.`. Zout gebruikt één koopprofiel met een
indicatieve 6 g per theelepel, zonder de originele receptmaten te wijzigen.

## Geïntegreerde kookplanning

De 18 actuele maaltijdonderdelen krijgen een `planning`-profiel met
`basis` (bronfingerprint), `cold` en per gekozen bronstap één taak:
`min`, `max`, `mode` (active, wait, package, optional) en `resource`.
Deze tijden zijn redactionele schattingen voor twee personen, geen gemeten
kooktijden. Bij een veranderde bron vervalt het tijdsprofiel automatisch
tot herbeoordeling; nieuwe onderdelen zonder profiel blijven kookbaar.
Verpakkingstijden hebben null-grenzen, optionele rust telt niet mee.

De scheduler plant achterwaarts richting serveren, met één kok, één
apparaat per type, afhankelijkheden per onderdeel en gereserveerde
controlemomenten tijdens wachttaken. De laatste bak- en afwerkstappen
vormen een ononderbroken blok (finishFrom); meerdere volgordes worden
vergeleken op totale duur en hoe lang warme onderdelen moeten wachten.
De planning vermeldt eventuele wachttijd en koel bewaren van rauw vlees. Twee berekeningen geven een afgeronde
bandbreedte; het boveneinde geldt voor tijdsfilters. De kookvolgorde
en het overzicht komen uit dezelfde planning. Bij ontbrekende tijden,
gedeelde oven/airfryer of een conflicterende apparatuurkeuze toont de app
een relatieve planning zonder fictieve totaaltijd. De twee complete
bronmaaltijden houden hun oorspronkelijke stappen en richttijd.
Andere porties krijgen geen numerieke planning; extra bakrondes zijn
niet berekend. De kookmodus biedt het overzicht en een aanwijzing bij
wachttaken, maar geen automatische parallelle timers. Bestaande
combinatie-ID's en voedingswaarden blijven gelijk. Oude kookvoortgang
voor combinaties wordt eenmalig opnieuw gestart omdat de stapvolgorde
kan wijzigen (mealOrder 2).

Expliciete overlap (`overlapNext`) is uitsluitend beoordeeld bij de
ovenvoorverwarming en het voorroosteren van wortels; de erop volgende
voorbereiding mag tijdens die wachttijd beginnen, maar de volgende
afhankelijke taak wacht totdat het apparaat klaar is. De profielbasis
bewaakt ook de totale bronrecepttijd. Flatbread wordt zo laat mogelijk
opgewarmd. De tijdsband is een redactionele schatting, niet een garantie.

## Mobiele prestaties en gebruiksgemak (punt 6)

De pagina hergebruikt de resolutie van samengestelde maaltijden in een
begrensde LRU-cache van 64 geldige combinaties. De catalogusreferentie is
de levensduur van de cache: na een receptupdate worden oude berekeningen
niet meer gebruikt. Porties, favorieten, boodschappenstatus en persoonlijke
gegevens staan buiten deze cache. De pure componermodule blijft onafhankelijk
van caching; redactionele validatie mag een bronobject wijzigen.
De samensteller hergebruikt bij wijziging van uitsluitend de porties
de bestaande selectie. De boodschappenweergave gebruikt één engine en
hergebruikt de actuele productregels voor de voorraadknop. Een favoriet
wijzigen in het detail bouwt het verborgen overzicht niet meer opnieuw op.
De hero-afbeelding wordt lazy geladen; de bestaande offline fotocache
blijft behouden.

De terugkeer uit de samensteller via Recepten blijft in dezelfde pagina,
met behoud van filters en positie. De bestaande receptnavigatie biedt nu
directe toegang tot de kookmodus; afsluiten herstelt de focus op de
startknop. Bij portieaanpassing blijft de toetsenbordfocus behouden.
Geen wijziging aan receptinhoud, database, voedingshistorie of opslagformaat.

## Versiebewuste persoonlijke receptgegevens

De bestaande `ingredientChecks`-map ondersteunt naast oude indexlijsten
een record `{format:2,entries:[{key,qty}]}` per receptvariant. De identiteit
is gebaseerd op naam, eenheid, groep en gekoppeld basisrecept, met
onderscheid bij dubbele regels. Een vinkje is een bevestiging van een
receptbehoefte, geen voorraadadministratie: bij een grotere hoeveelheid
valt de hele regel terug op de boodschappenlijst tot herbevestiging.
Bij een lagere behoefte blijft de bevestiging geldig; herordenen van
unieke regels behoudt de koppeling. Oude indexlijsten zijn nog leesbaar
en exporteerbaar, maar worden niet stilzwijgend toegepast omdat portie
en herkomst onbekend zijn. De UI vraagt expliciet om hercontrole.
Kookvoortgang bevat optioneel een 64-bit fingerprint van de relevante
bereiding, ingrediënten, planning en porties. Een oude of afwijkende
basis start bij stap 1 met een toelichting; foto- of uitsluitend
voedingswijzigingen resetten de gewone receptbereiding niet. De
bestaande back-upversie en databasekolommen blijven behouden.
Er is geen automatische migratie die een onbewezen voorraadhoeveelheid
aanneemt. Kooknotities, favorieten en dagboekhistorie blijven intact.
