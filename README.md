# Mijn Kookboek

Persoonlijk online kookboek met recepten, kookmodus en boodschappenlijst.

**Website:** https://rikschipper798-lgtm.github.io/Mijn-kookboek/

## Weekmenu, voorraad en boodschappen

- Verplaats of kopieer een geplande maaltijd naar een andere datum (ook naar
  een andere week), inclusief receptvariant en porties. Is de datum bezet,
  dan vraagt verplaatsen om bevestiging voor wisselen en kopiëren om bevestiging
  voor vervangen. Kookhistorie blijft bij de oorspronkelijke datum.
- Werk de boodschappenlijst daarna bewust bij via het weekmenu; bestaande
  losse boodschappen blijven behouden. Verplaatsen/kopiëren wijzigt de lijst niet.
- Plan je dezelfde variant op meerdere dagen, dan blijven de porties per
  bereiding bewaard. Ingrediënten met vaste of afgeronde hoeveelheden (zoals
  eieren voor lavacake) worden apart geschaald en daarna opgeteld. Wijzig
  weekporties per dag in de planner; losse recepten blijven apart aanpasbaar.
  Een oudere samengevoegde lijstregel vraagt eenmalig bewust bijwerken als
  dezelfde variant meerdere keren in de week is gepland. Er verandert niets
  automatisch aan je bestaande persoonlijke lijst.
- Zoek op de boodschappenlijst in **Te kopen**, **Afgerond** en **Al in huis**.
  Zoeken verbergt alleen niet-passende producten; kopiëren en delen blijven de
  volledige te kopen lijst gebruiken.
- Zoek in **Mijn standaardvoorraad** en filter op in huis / niet in huis. De
  zoekopdracht blijft behouden tijdens het afvinken, zonder de opslag te wijzigen.

## Recept delen via een link

Op iedere receptpagina staat **Deel recept**, direct onder de knoppen voor koken
en boodschappen. Kies **WhatsApp** voor een bericht met de receptnaam en een
directe link, of **Kopieer link** om de link zelf te plakken. Op ondersteunde
apparaten opent **Meer deelopties** het deelmenu van het apparaat.

De ontvanger opent het openbare recept zonder account of app-installatie. De
link bewaart de gekozen variant en het aantal porties, bijvoorbeeld
`#recept/klassieke-saucijzenbroodjes?variant=poesta&porties=4`. Persoonlijke
notities, favorieten, boodschappen en accountgegevens worden niet meegenomen.
Een gedeelde link toont steeds de actuele receptversie. Bestaande receptlinks
zonder extra parameters en de oude receptaliases blijven werken.

Ontbrekende foto's of niet berekende voedingswaarden kunnen expliciet worden
vastgelegd met respectievelijk `image: null` + `imageNote` en `nutrition: null` +
`nutritionNote`. Zonder een niet-lege toelichting blijven ontbrekende gegevens
een validatiefout. De app toont de voedingswaardentoelichting en biedt voor zo'n
recept geen registratie met verzonnen calorieën aan. Dit is toegepast op het
kerstmenu, waarvoor nog geen voedingswaardenschatting beschikbaar is. Een nieuw recept mag tijdelijk zonder foto worden opgenomen, mits de ontbrekende foto expliciet is toegelicht. De kaart gebruikt dan de bestaande fallback.

Als automatisch kopiëren niet beschikbaar is, blijft de link zichtbaar en wordt
hij geselecteerd om handmatig te kopiëren. **Kopieer recept** onder **Meer acties**
blijft beschikbaar voor de volledige recepttekst.

## Dagelijks gebruik

Bij terugkeer uit een recept blijft de zoek- en filterselectie behouden en springt de receptenlijst binnen dezelfde sessie terug naar de eerder bekeken kaart. Ook de toetsenbordfocus keert terug naar die kaart. In het voedingsdagboek kun je recepten op naam en variant filteren. Kies expliciet een recept voordat je registreert; een lege zoekuitkomst kan nooit een andere maaltijd toevoegen. Directe receptlinks en de selectie na inloggen blijven werken. Er wordt geen extra persoonlijke informatie opgeslagen.

### Kookkenmerken op receptkaarten

Een optioneel `cookingCue` (één gewone tekstregel van 5–60 tekens) benoemt de belangrijkste praktische bijzonderheid van een recept. Kies bij meerdere mogelijkheden in deze volgorde: voorbereiding vooraf, verplichte wachttijd, parallelle bereiding/apparatuur, bijzondere actieve handeling. Gebruik een concrete handeling (bijvoorbeeld "Kip zelf paneren"), geen moeilijkheidsscore, algemene smaakkwalificatie of herhaling van de totaaltijd. Benoem optionele handelingen niet als verplicht. Laat het veld weg als er geen relevante bijzonderheid is. Een hoofdrecept met varianten gebruikt een kenmerk dat voor de kaart en alle varianten klopt; een variant kan een eigen korte tekst vastleggen. Wijzigingen in receptmetadata volgen de gewone revisieregels. Wijzigingsdatums blijven beschikbaar in de receptdetails en via sorteren op recent gewijzigd, niet als vervanging voor het kookkenmerk.

### Bereidingstijden van samengestelde maaltijden

Een samengestelde maaltijd krijgt alleen een geschatte totaaltijd wanneer de onderdelen exact overeenkomen met een bekend volledig bronrecept, de effectieve apparatuur overeenkomt met de standaardplanning en het aantal personen gelijk is aan de standaardporties. Een expliciete apparaatkeuze die hetzelfde apparaat oplevert als de automatische keuze verandert de tijd niet. Bij een afwijkende combinatie, porties of apparatuur wordt "Bereidingstijd nog niet bekend" getoond; de detailpagina licht de reden toe. De samensteller, bewaarde combinaties, receptkaarten en details gebruiken dezelfde beslisregel. Onbekende tijden worden uit alle tijdsfilters gehouden en bij sorteren op snelste achter bekende tijden geplaatst. Er wordt geen totaaltijd berekend door losse onderdeelduur op te tellen of proportioneel te schalen.

## Persoonlijke standaardgerechten

Op `voeding.html` kun je onder **Maaltijd toevoegen → Zelf invoeren → Mijn standaardgerechten** eerder opgeslagen maaltijden met één klik registreren. Standaardgerechten zijn een persoonlijke snelkeuzelijst in het voedingsdagboek en worden niet in het openbare `recepten.json` geplaatst. Een standaardgerecht telt pas mee voor de gekozen dag nadat je op **Registreer geselecteerd gerecht** klikt.

Via **Neem over in formulier** pas je de gegevens voor een losse dag aan. Met **Bewaar dit gerecht ook als standaardgerecht voor later** voeg je bij een handmatige registratie een nieuwe snelkeuze toe (of werk je een bestaande met dezelfde naam bij). Je kunt standaardgerechten ook verwijderen zonder eerdere dagregistraties te wissen. Er is ruimte voor maximaal 50 standaardgerechten. De bestaande automatische ontbijt- en lunchinstellingen staan hier los van.

## Vaste maaltijden op werkdagen

De optionele pagina `instellen-vaste-maaltijden.html` ondersteunt een directe
persoonlijke instellink: het fragment `#gegevens=` bevat de JSON met twee
standaardmaaltijden (geen bestand-upload vereist). Het fragment wordt niet aan
de server gestuurd. De pagina controleert de waarden en vraagt om een expliciete
klik op **Stel ontbijt en lunch in** voordat de lokale browsergegevens wijzigen.
Bij opslaan worden bestaande automatische registraties voor de huidige werkdag
bijgewerkt of hersteld, zonder de handmatige registraties en de voedingsdoelen
te verwijderen. De URL wordt daarna opgeschoond. De instelpagina zelf bevat
geen specifieke persoonlijke maaltijden in de repository.



**Correctie herimport (9 november 2026):** zowel de knop bij ‘Vast ontbijt en lunch’
als de algemene knop ‘Importeer dagboek’ herkennen nu het bestandstype
`mijn-kookboek-vaste-maaltijden`. De import actualiseert bestaande automatisch
ingevulde regels in de zichtbare week. Voor de geselecteerde werkdag worden
ontbrekende automatische regels na herimport opnieuw toegevoegd, ook als de oude
standaard eerder is verwijderd. Zelf ingevoerde maaltijden, andere dagboekgegevens
en caloriedoelen blijven behouden. De status is bij de importknop zichtbaar.



Op de voedingsdagboekpagina kun je onder **Vast ontbijt en lunch** twee persoonlijke
standaardmaaltijden instellen, zonder ze aan `recepten.json` toe te voegen.

- Per maaltijd: omschrijving, kcal en optioneel eiwitten, koolhydraten, vetten en vezels.
- Eenmaal ingeschakeld worden beide maaltijden vanaf hun insteldatum automatisch
  ingevoerd op maandag tot en met vrijdag, voor vandaag en de vorige zes dagen
  van het geselecteerde overzicht. Toekomstige werkdagen worden niet vooraf gelogd.
- Automatische registraties zijn **aannames** en worden als zodanig weergegeven.
  Ze tellen mee in de dagtotalen, maar bevestigen niet dat de maaltijd echt is gegeten.
- Via **Wissen** kan een afwijkende dag worden gecorrigeerd; voeg daarna de werkelijk
  gegeten maaltijd handmatig toe. De verwijderde standaard wordt die dag niet
  opnieuw toegevoegd.
- Aanpassen of uitschakelen van een standaard wijzigt **bestaande dagregistraties niet**.
- Er is een knop **Laad vaste maaltijden uit bestand** die uitsluitend ontbijt- en lunchstandaarden importeert vanuit een privé JSON-bestand van het type `mijn-kookboek-vaste-maaltijden` versie 1. De bestaande dagregistraties en caloriedoelen blijven daarbij behouden. Hierdoor hoeven persoonlijke standaardmaaltijden niet als publieke voorbeeldwaarden in de broncode te staan.
- De twee standaarden en de reeds verwerkte werkdagen worden uitsluitend lokaal
  in hetzelfde dagboek opgeslagen en zijn inbegrepen bij de afzonderlijke export/import.
  Oude dagboekback-ups blijven te importeren.

## Privacy en beveiligde back-ups

Het voedingsdagboek ondersteunt naast de bestaande JSON-export nu ook een
**versleutelde, met wachtzin beschermde back-up**. De wachtzin wordt niet
opgeslagen; je kunt het bestand met dezelfde wachtzin later importeren.
Op de dagboekpagina zie je ook de huidige gegevensomvang en een waarschuwing
als de veilige applicatielimiet nadert. Sinds 9 november 2026 is ook een
dagelijkse versleutelde databaseback-up via GitHub Actions ingepland. Zie
[Operationeel draaiboek: SMTP, back-ups en privacy](supabase/OPERATIONS.md).

## Back-ups en productie-e-mails

De dagelijkse, buiten Supabase opgeslagen en versleutelde back-upworkflow
staat **aan** in [GitHub Actions](.github/workflows/backup-database.yml).
De eerste back-up op **9 november 2026** is geslaagd, inclusief
cryptografische controle en controle van de PostgreSQL-archiefstructuur.
De eerste geplande uitvoering en een volledige testrestore naar een aparte
database moeten nog worden gecontroleerd. Zie
[BACKUP-AUTOMATION.md](supabase/BACKUP-AUTOMATION.md).

Voor inloggen door externe gebruikers is ook een eigen SMTP-provider nodig.
De Nederlandstalige e-mailtemplate en instructies staan in
[SMTP-SETUP.md](supabase/SMTP-SETUP.md); deze providerkoppeling is nog niet
actief.

## Optionele cloudaccounts voor het voedingsdagboek

De website bevat een voorbereide Supabase-koppeling voor persoonlijke
e-mailaccounts en synchronisatie van voedingsdoelen, vaste maaltijden en
dagregistraties. De Supabase-database, RLS en persoonlijke cloudlogin zijn ingericht. In het voedingsdagboek kun je nu maximaal drie eerdere cloudversies herstellen of het eigen account definitief verwijderen. De directe pagina voor vaste maaltijden gebruikt dezelfde beveiligde dagboekopslag. De code- en gesimuleerde regressietests zijn uitgebreid; de echte e-mailaanmelding, synchronisatie op twee apparaten en verwijdering zijn nog niet onafhankelijk end-to-end getest. De oude lokale dagboekgegevens worden pas na toestemming overgenomen.
Zie [instellen van accounts, RLS en migratie](supabase/README.md).
Favorieten, voorraad, boodschappen en kooknotities blijven voorlopig lokaal.
Voor de actuele groeikeuzes en het migratiepad, zie
[schaalbaar datamodel](supabase/SCALING.md). Voor het gebruik van accounts door
andere personen moet nog een eigen SMTP-provider en formele contactinformatie
voor privacyverzoeken worden ingericht.

### Herstelbare synchronisatie (9 november 2026)

Bij een wijziging in het ingelogde voedingsdagboek wordt de volledige actuele
dagboekstand **eerst synchroon als herstelkopie per account** in de lokale
browseropslag gezet. De cloudversie wordt daarna met revisiecontrole bijgewerkt. Als een upload wel op de server is verwerkt maar de bevestiging niet aankomt, vergelijkt de app de actuele serverversie met de verzonden herstelkopie.
Een nieuwere cloudversie wordt niet stilzwijgend vervangen.

Bij netwerkstoringen, een onderbroken browser of een herstart wordt de
accountgebonden herstelkopie opnieuw aangeboden. Als de server intussen is
gewijzigd, blijft de lokale versie bewaard en moet de gebruiker bewust kiezen:
eerst **Exporteer dagboek** en daarna **Cloud opnieuw laden**. Een geldige
opgeslagen inlogsessie maakt ook offline herstel van een bestaande herstelkopie
mogelijk; een serverrevisie wordt gecontroleerd vóór de volgende upload.
Na een succesvolle online installatie bewaart de PWA ook de benodigde publieke
Supabase-inlogbibliotheek voor offline gebruik. Zonder eerdere installatie,
geldige sessie of lokale herstelkopie is offline herstel niet gegarandeerd.

Als lokaal opslaan mislukt, wordt de wijziging teruggedraaid. Dit is geen
vervanging voor echte back-ups: het verwijderen van browsergegevens verwijdert
ook de herstelkopie. De oplossing maakt geen automatische samenvoeging van
verschillende apparaten. Zie [technische werking](supabase/README.md).


## Persoonlijk voedingsdagboek

Via **Voedingsdagboek** op de startpagina, of **Registreer maaltijd** op een receptdetail, open je [het voedingsdagboek](https://rikschipper798-lgtm.github.io/Mijn-kookboek/voeding.html).

Elke registratie heeft na openklappen een knop **Aanpassen** voor hoeveelheid en
datum. Bij eigen invoer kun je ook de omschrijving en voedingswaarden corrigeren.
Nieuwe receptregistraties bewaren hun portieomschrijving, receptversie en
voedingswaarden, zodat latere receptwijzigingen je historie niet veranderen.
Zie [voedingsregistraties aanpassen](docs/voedingsregistraties.md) voor het gedrag
van oudere registraties, het gegevensmodel en de controles.

- Persoonlijke, aanpasbare dagdoelen: 2.300 kcal, 160 g eiwit, 246 g koolhydraten, 75 g vet en 37,5 g vezels als startpunt.
- Avondmaaltijd-richtwaarden: 650–800 kcal, 40–55 g eiwit, 65–95 g koolhydraten, 18–28 g vet, minimaal 10 g vezels en 250 g groente.
- Per datum kookboekrecepten (inclusief varianten en fracties van een portie) of eigen voeding registreren.
- Dagtotaal, voortgang en overzicht van de laatste zeven dagen bekijken.
- Persoonlijke gegevens blijven in `localStorage` van de browser onder `mijn-kookboek-voedingsdagboek`. Ze worden niet naar GitHub gestuurd of automatisch tussen apparaten gedeeld.
- Het dagboek heeft **eigen export/import** onder Privacy en back-up. De algemene back-up vanuit de receptenpagina bevat het voedingsdagboek niet; maak dus afzonderlijk een export.
- Receptwaarden zijn schattingen, en handmatig ontbrekende macro's worden als onbekend behandeld. Het dagboek is bedoeld als praktisch hulpmiddel, niet als medisch meetinstrument.

De pagina is een offline basisbestand van de PWA.

## Voedingswaarden per recept

Recepten en varianten hebben een eigen `nutrition`-object in `recepten.json`, of expliciet `null` met een `nutritionNote` wanneer betrouwbare invoergegevens ontbreken.
De website toont de voedingswaarden bij het gerecht en een compact kcal-label in het overzicht.

```json
"nutrition": {
  "per": "portie",
  "kcal": 740,
  "proteinG": 41,
  "carbsG": 85,
  "fatG": 27,
  "fiberG": 9.3,
  "estimated": true
}
```

De vijf waarden gelden **per standaardportie** zoals omschreven door `servings` en
`servingUnit`. Bij het aanpassen van het aantal porties veranderen de hoeveelheden
in het recept en het geschatte **totaal** aan calorieën; de voedingswaarde **per portie**
blijft gelijk. Voor het stokbroodrecept is de eenheid één stokbrood.

De waarden zijn **benaderingen**, berekend uit de hoeveelheden in de recepten en
gangbare gemiddelde voedingswaarden per ingrediënt. Ze zijn niet individueel
laboratoriumbepaald of geverifieerd aan de hand van merkverpakkingen. Aannames:

- Optionele ingrediënten tellen niet mee; bij het toevoegen ervan moeten de waarden
  opnieuw worden bepaald.
- Gerapporteerde eetbare hoeveelheden zijn uitgangspunt; voor stuks en lepels
  worden praktische gemiddelde omrekengewichten gebruikt.
- Voor ruime hoeveelheden zonnebloemolie bij het bakken van gepaneerde kip
  wordt ongeveer 38% van de opgegeven olie als geconsumeerd meegerekend; de
  rest kan in de pan achterblijven. Overige toegevoegde bakolie telt in beginsel mee.
- Ingrediënten zoals wraps, sauzen, yoghurt, vlees en kaas verschillen per merk
  en vetpercentage. Bij gerechten met alcohol telt de energie uit alcohol mee,
  ook wanneer die niet in de getoonde macronutriënten is terug te vinden.
- Voedingswaarden worden op een praktische precisie afgerond en zijn niet
  geschikt als gegarandeerde dieet-, allergenen- of medische voedingsinformatie.

Leg waar mogelijk de concrete voedingsportie vast in `nutrition.portionLabel` en de rekenaannames in `nutrition.basis`. Een bestaande schatting zonder specifieke rekenbasis is nog niet onafhankelijk per ingrediënt gecontroleerd; de website vermeldt dit. Zie [voedingswaardenaudit](docs/voedingswaarden-audit.md) voor de eerste controleberekeningen en de werkwijze.

**Bij een nieuw of gewijzigd recept:** actualiseer ook `nutrition` (en waar
nodig de variant). Leg de inhoudelijke wijziging vast via de bestaande
`version`, `updatedAt` en `changeLog`-velden.

## Automatische receptcontrole

Bij iedere push naar `main`, iedere pull request en via `workflow_dispatch` in GitHub Actions draait de workflow [Kwaliteitscontrole en publicatie](.github/workflows/validate-recipes.yml).

De controle omvat:

1. **Alle regressietests:** `node --test tests/*.test.cjs`, inclusief persoonlijke synchronisatie, receptporties en de publicatieblokkade.
2. **Receptvalidatie:** `node scripts/validate-recipes.cjs` — controleert alle recepten en varianten in `recepten.json`, inclusief afbeeldingsbestanden.
3. **Elf browseronderdelen:** de volledige gebruikersroute, receptlinks delen, porties en offline gebruik, synchronisatie, herstel, automatische maaltijden, toegankelijkheid en mobiele bediening.
4. **Websitepakket:** alleen publieke appbestanden en afbeeldingen worden klaargezet. De volledige gebruikersroute wordt op dit pakket getest.

De validator keurt onder andere af: dubbele recept-ID's of conflicterende aliases, ontbrekende velden, ongeldige porties of hoeveelheden, onbekende eenheden, onjuiste ingrediëntverwijzingen in stappen, ontbrekende afbeeldingen, foutieve varianten, onlogische tijdsgegevens en ongeldige afrondstappen bij schaalbare ingrediënten.

Een **fout** laat de GitHub Actions-job mislukken. Een **waarschuwing** maakt een aandachtspunt zichtbaar maar blokkeert de job niet. Een ingrediënt dat niet aan een bereidingsstap is gekoppeld is bijvoorbeeld een waarschuwing.

### Zelf een controle uitvoeren

Vereist: Node.js 22 of nieuwer. Er zijn geen npm-packages nodig.

```bash
node scripts/recipe-preflight.cjs
```

De gedeelde preflight haalt de actuele main op, controleert de branchbasis, receptvalidatie (inclusief afbeeldingen), revisies, syntax en alle regressietests. Voer hem opnieuw uit na elke synchronisatie. Zie [de ontwikkelwerkwijze](AGENTS.md). CI gebruikt dezelfde controles; browser- en publicatiecontroles blijven verplicht.

### Wijzigingen veilig publiceren

Gebruik een **pull request** en vereis de vaste eindstatus **Kwaliteitscontrole**. Deze slaagt alleen als alle controles en het websitepakket zijn geslaagd; ook afgebroken of overgeslagen controles blokkeren de eindstatus.

De publicatieworkflow staat klaar, maar moet afzonderlijk worden geactiveerd: bescherm `main`, zet de Pages-publicatiebron op **GitHub Actions** en stel **COOKBOOK_PAGES_ENABLED=true** in. Tot die instellingen zijn gecontroleerd, is publicatie nog niet volledig afgeschermd. Zie [activering, foutafhandeling en testinstructies](docs/kwaliteitscontrole.md).

Als je bewust een nieuwe ingrediënteenheid introduceert, pas dan ook de ondersteunde lijst `UNITS` in de validator aan.

## Offline receptafbeeldingen

De serviceworker in `sw.js` leest bij installatie automatisch alle afbeeldingen uit `recepten.json`, inclusief afbeeldingen die alleen bij een variant horen. Er is dus geen handmatig bijgewerkte afbeeldingenlijst meer.

Bij het online ophalen van nieuwe receptgegevens worden afbeeldingen die nog niet offline opgeslagen zijn automatisch toegevoegd. Bestaande afbeeldingen worden niet opnieuw gedownload zolang ze in de afbeeldingscache staan; als een afbeelding zichtbaar wordt in de website wordt deze zoals voorheen online ververst. Een mislukte afbeeldingsdownload blokkeert de overige recepten niet en wordt bij een volgend online bezoek opnieuw geprobeerd.

Het aanmaken van de offline cache is afhankelijk van de browser, de internetverbinding en beschikbare opslagruimte. Voor offline gebruik moet de website eerst met internet geopend zijn.

**Tests:** `node --test tests/offline-images.test.cjs` controleert installatie, varianten, nieuwe afbeeldingen, ontbreken/herproberen, offline terugval, dubbele afbeeldingen en het opruimen van oude serviceworkercaches. De GitHub Actions-workflow voert deze tests automatisch uit.

## Gekoppelde basisrecepten

Een gerecht kan een ingrediënt gebruiken dat ook als zelfstandig recept in het kookboek staat. Voorbeeld: het **gevulde kruidenboterstokbrood** gebruikt het basisrecept **knoflook-kruidenboter**.

In de boodschappenlijst kun je per gekoppeld ingrediënt kiezen:

- **Zelf maken** (standaard): de benodigde hoeveelheid wordt omgerekend naar de ingrediënten van het basisrecept. De boodschappenlijst telt deze op bij ingrediënten uit andere recepten en houdt rekening met porties en optionele ingrediënten.
- **Kant-en-klaar kopen**: de grondstoffen van het basisrecept verdwijnen uit deze receptregel en worden vervangen door het kant-en-klare product. De keuze wordt lokaal bij het geselecteerde recept opgeslagen en meegenomen in back-ups.

In het recept staat een link naar het basisrecept. Een al in huis afgevinkt samengesteld ingrediënt wordt niet alsnog uitgesplitst op de boodschappenlijst.

### Een nieuw basisrecept koppelen

Vermeld bij het **basisrecept** de opbrengst in dezelfde eenheid als het gekoppelde ingrediënt:

\`\`\`json
"outputQty": 40,
"outputUnit": "g"
\`\`\`

Gebruik bij het **ingrediënt in het hoofdrecept**:

\`\`\`json
"qty": 40,
"unit": "g",
"componentRecipeId": "kruidenboter",
"readyMadeName": "Kruidenboter (kant-en-klaar)"
\`\`\`

De validator controleert of het doelrecept bestaat, of de opbrengst en eenheden overeenkomen en of er geen cirkelverwijzingen ontstaan. Receptvarianten blijven ondersteund. De regressietests staan in \`tests/component-recipes.test.cjs\`.

## Persoonlijke standaardvoorraad

Op de website staat bij de recepten een knop **Mijn voorraad**. De knop opent de boodschappenlijst met een uitklapbaar voorraadbeheer. Bij de eerste opening zijn 36 producten uit `Keukenprofiel_Rik.md` als gewoonlijk aanwezig ingesteld (kruiden, smaakmakers en droge voorraad). In het beheer kun je producten aan- of uitvinken, nieuwe producten toevoegen, eigen producten verwijderen en de oorspronkelijke lijst herstellen. Verse kruiden worden niet automatisch gelijkgesteld aan gedroogde kruiden.

De boodschappenlijst toont standaardproducten automatisch bij **Al in huis**. Dat betekent **niet** dat er genoeg voorraad voor het volledige recept is: er worden geen werkelijke hoeveelheden bijgehouden. Met **Toch kopen** voeg je een product alsnog aan de boodschappen toe. Die keuze geldt voor de huidige boodschappenlijst; bij het legen van de lijst verdwijnen de uitzonderingen. Productnamen worden waar mogelijk genormaliseerd (zoals rijst, pasta en olijfolie), zodat meerdere schrijfwijzen als hetzelfde product worden herkend.

De voorraad staat **uitsluitend lokaal in de browser** onder `mijn-kookboek-voorraad`. Nieuwe back-ups bevatten de aangepaste voorraad. Oude back-ups zonder voorraadgegevens blijven herstelbaar en laten de bestaande voorraad ongemoeid. De losse module `pantry.js` is in de serviceworker-cache opgenomen voor offline gebruik.

Testen:

```bash
node --test tests/pantry.test.cjs
node --test tests/offline-images.test.cjs
```


## Receptversies, wijzigingsdatum en geschiedenis

Alle 27 bestaande recepten en de 2 varianten zijn bij invoering van het versiebeheer gestart op **versie 1**. De eerdere `date` blijft de bestaande **opnamedatum**; eerdere bewerkingen zijn niet betrouwbaar terug te halen en worden dus niet achteraf als revisies gepresenteerd.

Per recept en variant staan deze velden in `recepten.json`:

```json
{
  "version": 1,
  "updatedAt": null,
  "changeLog": []
}
```

Bij iedere **inhoudelijke wijziging** (ingrediënten, hoeveelheden, stappen, titel, tijden, afbeelding, enz.) wordt `version` met precies één verhoogd en een logregel toegevoegd. Bijvoorbeeld:

```json
{
  "version": 2,
  "updatedAt": "2026-11-07",
  "changeLog": [
    {
      "version": 2,
      "date": "2026-11-07",
      "description": "Kruidenhoeveelheden bijgesteld en bereiding verduidelijkt."
    }
  ]
}
```

De `date` van het bestaande recept blijft ongewijzigd. **Bewaar oude logregels**; bij versie 3 komt er een nieuwe regel bij, zodat eerdere wijzigingen zichtbaar blijven. Receptvarianten hebben een **eigen versie**. Als een aanpassing in het hoofdrecept ook een variant beïnvloedt, verhoog dan ook de variantversie en voeg bij beide een passende logregel toe.

### Wijziging registreren

Werk eerst de receptinhoud in `recepten.json` bij. Daarna kun je met Node.js versie, datum en logregel laten bijwerken:

```bash
node scripts/bump-recipe-version.cjs piripiri "Kruiding aangescherpt en baktijd verduidelijkt"
node scripts/bump-recipe-version.cjs pasta-rundergehakt-groenten "Romige variant verbeterd" --variant=romig
```

De datum wordt standaard bepaald in de tijdzone **Europe/Amsterdam**. Optioneel kun je `--date=YYYY-MM-DD` toevoegen. Leg inhoud en versiemetadata vast **in dezelfde Git-commit**. Verhoog de versie niet als uitsluitend technische bestanden buiten `recepten.json` zijn aangepast.

De website toont de actuele versie en opnamedatum, een eventuele laatste wijzigingsdatum en een uitklapbare wijzigingsgeschiedenis. De sorteermogelijkheden **Recent toegevoegd** en **Recent gewijzigd** zijn apart; bij recent gewijzigd tellen wijzigingen aan varianten mee.

De workflow draait `tests/recipe-revisions.test.cjs`, de inhoudsvalidator en `scripts/check-recipe-revisions.cjs`. De laatste vergelijkt `recepten.json` met de vorige Git-commit en keurt een ontbrekende versieverhoging, weggelaten logregel of stille herschrijving van bestaande geschiedenis af. De website toont de **wijzigingssamenvattingen**, niet de volledige oude receptinhoud. Voorgaande volledige versies zijn zo nodig via de GitHub-commitgeschiedenis terug te vinden.

## Persoonlijke beoordelingen en kookervaringen

Persoonlijke informatie blijft **uitsluitend in de browser op het eigen apparaat**, onder \`mijn-kookboek-persoonlijke-notities\`. Er wordt niets naar \`recepten.json\` of GitHub geüpload.

De receptenkaart toont — **alleen als er eigen gegevens zijn ingevuld** — een blok *Mijn kookervaring* met jouw beoordeling (1–5 sterren), laatst vastgelegde kookdatum en de aanwezigheid van notities. Bij recepten met meerdere varianten wordt de **naam van de getoonde variant** vermeld. Er wordt geen gemiddelde van verschillende varianten of gebruikers verzonnen.

Op de receptpagina verschijnt direct boven de ingrediënten een samenvatting met de beoordeling, laatste kookdatum en een ingekort voorbeeld van feedback en persoonlijke aanpassingen. Via **Beoordeel dit recept** of **Bewerk mijn ervaring** ga je naar het bestaande formulier. Bewerken, automatisch opslaan en de knop **Vandaag gekookt** verversen deze samenvatting zonder de tekstvelden opnieuw op te bouwen.

In het receptenoverzicht zijn twee sorteermogelijkheden beschikbaar: **Mijn beoordeling** en **Laatst gekookt**. De knop **Eerder gekookt** toont alleen recepten met een persoonlijk vastgelegde kookdatum; een rating zonder kookdatum telt daarvoor niet mee. De filter- en sorteerfuncties werken ook als een kookervaring bij een variant hoort.

Kooknotities en persoonlijke beoordelingen blijven meegenomen worden in de bestaande lokale back-up. Er is **geen** publiek ratingsysteem, geen onzichtbare automatische kookregistratie en geen synchronisatie tussen apparaten.

Tests: `node --test tests/personal-experience.test.cjs`. Deze regressietests worden ook uitgevoerd in de workflow **Kwaliteitscontrole en publicatie**.

## Maaltijden, overige recepten en basisrecepten (punt 9)

Elk hoofdrecept heeft een verplicht veld `recipeType` in `recepten.json`. De indeling is **onafhankelijk van de bestaande categorie** (`Kip`, `Brood & basis`, `Dranken`, enz.) en de bestaande `kind`-aanduiding. Zo blijft een pizzagerecht in de categorie `Brood & basis` een maaltijd, terwijl een recept voor alleen een stokbrood een basisrecept is.

| Waarde | Websitegroep | Betekenis |
| --- | --- | --- |
| `maaltijd` | Maaltijden | Een gerecht dat bedoeld is als maaltijd, eventueel met bijgerechten |
| `overig` | Hapjes, desserts & dranken | Zelfstandig hapje, dessert of drankje; niet bedoeld als volledige maaltijd |
| `onderdeel` | Basisrecepten & onderdelen | Een onderdeel zoals kruidenboter, stokbrood of een losse kipschnitzel |

De collectie telde bij invoering **19 maaltijden, 5 overige recepten en 3 basisrecepten/onderdelen**. Met de toevoeging van runderkofta op 8 november 2026 zijn dat **20 maaltijden, 5 overige recepten en 3 basisrecepten/onderdelen**. In het overzicht staat boven de bestaande categorie- en tijdfilters een aparte rij met vier knoppen: Alle recepten, Maaltijden, Hapjes/desserts/dranken, en Basisrecepten/onderdelen. De knoppen tonen het aantal recepten, combineren met zoeken en overige filters, en worden gereset met **Wis filters**. De indeling verschijnt ook op receptkaarten en receptpagina's. Basisrecepten krijgen daar een korte uitleg dat ze een onderdeel van een maaltijd kunnen vormen.

### Nieuwe recepten en varianten

Voeg bij een nieuw hoofdrecept de passende `recipeType` toe; ontbrekende of onbekende waarden worden door `scripts/validate-recipes.cjs` afgekeurd. Een variant **erft** het type van het hoofdrecept en mag zelf geen `recipeType` vastleggen. Het verwijzen naar een ander recept met `componentRecipeId` mag uitsluitend als het doelrecept het type `onderdeel` heeft. De bestaande koppeling van gevuld kruidenboterstokbrood naar kruidenboter blijft intact.

Voor de invoering van de indeling zijn de versienummers van alle 27 recepten en de 2 varianten volgens het bestaande revisiebeleid verhoogd en van een nieuwe logregel voorzien. Inhoud, recept-ID's, porties en boodschappen blijven ongewijzigd. Toekomstige inhoudelijke aanpassingen volgen dezelfde versieregels.

Automatische tests: `node --test tests/recipe-types.test.cjs`; opgenomen in GitHub Actions, naast de bestaande tests voor recepten, varianten, offline gebruik en boodschappen.



## Betrouwbaar aanpassen van porties

De ingrediëntenlijst, bereidingsstappen, kookmodus en gekopieerde recepttekst
gebruiken dezelfde portiefactor. Sinds 11 november 2026 zijn de hoeveelheden in
alle bestaande stappen expliciet vastgelegd in `quantityRefs`. De oude
tekstherkenning is uitsluitend een terugval voor oudere opgeslagen receptdata.

Elke stap heeft een `quantityRefs`-lijst; gebruik `[]` wanneer er geen concrete
hoeveelheden in de stap staan. Een verwijzing bevat het exacte `text`-fragment
uit `body` en precies één bron:

- `ingredientIndex`: index in de ingrediëntenlijst van de gekozen receptvariant.
  Met `factor` kan een deelhoeveelheid of een expliciete eenheidsomrekening
  worden vastgelegd. Bijvoorbeeld 15 ml van 65 ml olie: `factor: 15 / 65`
  (in JSON als getal opslaan).
- `perServing`: aantal per standaardportie, bijvoorbeeld drie kofta's of één bord.
- `fixed: true`: een vaste maat, een hoeveelheid per stuk of een kleine toevoeging
  naar behoefte. Bijvoorbeeld een ramequin van 150 ml of 90 ml prosecco per glas.
- `eggMixture`: ingrediëntindex voor het bestaande lavacakebeslag met één heel ei
  en één dooier. Vereist twee eieren met `scaleRoundTo: 2` en de bijbehorende
  standaardzin. Bij halve portiefactoren worden heel ei en dooier afgewogen.

```json
{
  "body": "Meng 250 g gehakt en verdeel in 4 gelijke porties.",
  "ingredientIndices": [0],
  "quantityRefs": [
    {"text": "250 g gehakt", "ingredientIndex": 0},
    {"text": "4 gelijke porties", "perServing": 2}
  ]
}
```

Bovenstaand voorbeeld gaat uit van twee standaardporties en ingrediënt 0 met
`qty: 250` en `unit: "g"`. Gebruik bij herhaalde tekstankers `occurrence` (vanaf 0),
of maak het tekstanker uniek door de ingrediëntnaam op te nemen. Een bereik
zoals `50–60 plakjes` gebruikt de bron voor de ondergrens en behoudt de verhouding.
Een ingrediënt met `scaleFixed: true`, zoals ovenwater voor stoom, behoudt zijn
hoeveelheid in de lijst, stappen en boodschappenlijst.

Bij een receptwijziging moeten de tekstankers en eventuele deelverhoudingen
worden bijgewerkt. De validator keurt ontbrekende, overlappende of verouderde
koppelingen, ongeldige bronnen en afwijkende basishoeveelheden af. Controleer ook
gewone taal zoals 'de helft op elke mok': dat kan bij meer porties onjuist worden.
Tijden, temperaturen, diktes en hoeveelheden per persoon schalen niet automatisch.
Bij grotere hoeveelheden kunnen meer pannen of bakrondes nodig zijn.

Gerichte regressietests: `node --test tests/recipe-scaling.test.cjs`.
Deze controleert alle recepten en varianten voor 1, 2, 3, 4 en 6 porties en bevat
vaste verwachte uitkomsten voor onder meer saucijzenbroodjes, kofta, verdeelde
melk en boter, cocktails, paneerborden, stoomwater en lavacake-eieren.


### Timers in de kookmodus

Leg bij iedere bereidingsstap een `timers`-array vast. Gebruik `[]` wanneer geen timer nuttig is; alleen oudere of nog niet beoordeelde stappen zonder veld gebruiken tekstherkenning. Een concrete timer bevat `label`, `seconds` (eerste controlemoment) en `maxSeconds` (bovenkant richttijd, gelijk aan seconds bij vaste duur). Optionele booleans: `optional`, `perSide`, `perBatch`. Gebruik `{ "label": "Rijst", "manual": true }` wanneer de verpakking leidend is; gebruik `external: true` voor een verwijzing naar een extern alarm buiten het bereik van vier uur. Zet geen tijden voor opslag, voorbereiding of serveren om in kooktimers. Bij meerdere handelingen: aparte labels, start de timer pas wanneer de betreffende handeling begint. De kookmodus schaalt geen bereidingstijden met porties. Timer-only wijzigingen wijzigen de bronfingerprint van de maaltijd samensteller of hervatbasis niet.
