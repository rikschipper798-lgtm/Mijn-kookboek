# Automatische controles en veilige publicatie

De workflow **Kwaliteitscontrole en publicatie** draait bij iedere pull request,
iedere push naar `main` en na een handmatige start. Er zijn geen padfilters die
controles op bijvoorbeeld een wijziging aan HTML of recepten overslaan.

## Wat wordt gecontroleerd?

- Eén gedeelde recept-preflight: eerst receptgegevens, afbeeldingen en revisies,
  daarna JavaScript-syntax en alle `tests/*.test.cjs`, inclusief de voedingsaudit,
  porties, boodschappen en maaltijdplanning. Nieuwe testbestanden worden automatisch
  meegenomen. Verlies van een recept of variant uit de geteste basis blokkeert
  de revisiecontrole; een bewuste verwijdering vraagt een compatibiliteitsmigratie.
- Elf browseronderdelen: de volledige gebruikersroute, receptlinks delen, schaalbare porties en
  offline gebruik, persoonlijke gegevens, synchronisatie tussen apparaten,
  back-upherstel, automatische maaltijden, voedingsregistraties aanpassen,
  account en gezamenlijke back-up, toegankelijkheid en mobiele bediening.
- Het websitepakket bevat alleen de expliciet geselecteerde publieke appbestanden
  en afbeeldingen. Ontwikkelbestanden, databasescripts en back-ups gaan niet mee.

De volledige gebruikersroute test het websitepakket onder een subpad op 390 en
1280 pixels breed: zoeken, vier porties kiezen, boodschappen opslaan en afvinken,
koken afronden, feedback bewaren en een halve portie in het dagboek registreren.
De cloudtests gebruiken gesimuleerde accounts en storingen. Ze veranderen geen
productiegegevens en vervangen geen test van echte e-mailaanmelding of een echte
database-restore.

De vaste eindstatus heet **Kwaliteitscontrole**. Deze slaagt uitsluitend wanneer
de regressietests, alle browseronderdelen en het websitepakket zijn geslaagd.
Een mislukte, ontbrekende, afgebroken of overgeslagen controle blokkeert die status.
Browserrapporten blijven zeven dagen beschikbaar bij de workflowuitvoering.

## Eenmalige activering in GitHub

**De workflowcode stelt onderstaande repository-instellingen niet zelf in.**
Totdat de publicatiebron is omgezet, kan de bestaande publicatie vanaf de branch
nog steeds buiten deze controles om plaatsvinden. Zolang branchbeveiliging niet
is ingesteld, kunnen wijzigingen bovendien rechtstreeks naar `main`.

1. Open [Settings → Branches](https://github.com/rikschipper798-lgtm/Mijn-kookboek/settings/branches)
   en voeg een branch protection rule voor exact `main` toe:
   - **Require a pull request before merging** aan; verplichte menselijke
     goedkeuringen mogen uit blijven voor dit persoonlijke project.
   - **Require status checks to pass before merging** aan, met precies
     **Kwaliteitscontrole**, afkomstig van **GitHub Actions**.
   - **Require branches to be up to date before merging** aan.
   - **Do not allow bypassing the above settings** aan, ook voor beheerders.
   - Force pushes en verwijderen van `main` niet toestaan.
2. Open [Settings → Pages](https://github.com/rikschipper798-lgtm/Mijn-kookboek/settings/pages)
   en kies bij **Build and deployment → Source** de optie **GitHub Actions**.
   Voeg geen extra voorbeeldworkflow toe: de bestaande workflow verzorgt dit al.
   Beperk de deployment environment `github-pages` tot de branch `main`.
3. Maak onder [Settings → Secrets and variables → Actions → Variables](https://github.com/rikschipper798-lgtm/Mijn-kookboek/settings/variables/actions)
   de repositoryvariabele **COOKBOOK_PAGES_ENABLED** met waarde **true** aan.
   Dit is een gewone variabele, geen secret. Deze expliciete activering voorkomt
   dat de nieuwe en oude publicatieroute tijdens de overgang door elkaar lopen.
4. Start [Kwaliteitscontrole en publicatie](https://github.com/rikschipper798-lgtm/Mijn-kookboek/actions/workflows/validate-recipes.yml)
   via **Run workflow**, met branch `main`. Controleer de groene eindstatus én
   **Publiceer website**. Controleer daarna de live website.

De vereiste status verschijnt pas in de instellingen nadat de nieuwe workflow
minstens eenmaal heeft gedraaid. De stappen zijn pas afgerond nadat de
repository-instellingen en een succesvolle nieuwe publicatie zijn gecontroleerd.

## Wat gebeurt er bij een fout?

Na activering wordt alleen het pakket uit dezelfde geslaagde workflowuitvoering
gepubliceerd. Pull requests publiceren nooit. Het publicatieonderdeel start pas
na de kwaliteitscontrole; bij een fout blijft de bestaande website beschikbaar.
Een heruitvoering van een oude commit mag de nieuwere `main` niet terugdraaien.
Uitvoeringen op `main` en publicaties worden daarom na elkaar uitgevoerd.

Los een fout op in de pull request en laat de controles opnieuw draaien. Schakel
de verplichte controle niet uit om een wijziging toch te publiceren. Bij een
publicatiestoring kun je de workflow opnieuw op de actuele `main` starten.

## Lokaal testen

Vereist: Node.js 22+, Python 3 en een volledige checkout inclusief afbeeldingen.

```bash
node scripts/recipe-preflight.cjs
node scripts/build-site.cjs
npm install --no-save playwright@1.56.1 axe-core@4.10.3
npx playwright install --with-deps chromium
node tests/cookbook-journey-browser.cjs
```

De preflight haalt standaard `origin/main` op en weigert een achterlopende
branch of onopgelost mergeconflict. Hij past je werkbestanden en branch niet aan
(alleen de remote-tracking ref wordt opgehaald). Een mislukte fetch is dus
geen toestemming om vanaf een oude basis te werken. Werk bij gedeelde
receptbestanden één PR tegelijk af en herhaal de preflight na synchronisatie.
De PR-template en [AGENTS.md](../AGENTS.md) leggen die werkwijze vast.

CI gebruikt dezelfde preflight met `--base HEAD^`: bij een PR is dat de eerste
ouder van de door GitHub geteste mergecommit. Bij push wordt de vorige
commit gecontroleerd, zoals voorheen. Voor een expliciet vastgelegde lokale
basis kan `--base <ref>` worden gebruikt; die moet een voorouder van HEAD zijn,
maar dit haalt **geen** actuele main op en is geen bewijs dat je branch actueel
is. De GitHub-branchbeveiliging en verplichte eindstatus blijven essentieel.
Deze wijziging past die instellingen niet aan. De preflight vervangt ook
niet de browser-, websitepakket- of publicatiecontroles.

### Nieuwe recepten en voedingsaudits

Gebruik voor een nieuw recept bij voorkeur een los bestand
`docs/voedingswaarden-<recept-id>.json`, met dezelfde `sources`- en
`recipes`-structuur als bestaande auditbestanden. Alle bestanden met deze
naamstructuur worden automatisch geladen in de bestaande voedingstests.
Een dubbele registratie, ontbrekende rekenbasis of afwijkende waarde blijft
een fout; nieuwe audits hoeven niet handmatig aan de testlijst te worden
toegevoegd. Bewerk bij aanpassing van een bestaand recept de bestaande
registratie. Vermijd het delen van een groot auditbestand voor onafhankelijke
nieuwe recepten. De centrale catalogus blijft gedeeld; merges kunnen dus
nog steeds conflicten opleveren.

De tien overige browserscripts staan in de matrix van de workflow. De vroegere
workflows die alleen op specifieke ontwikkelbranches draaiden zijn daarin
samengevoegd. De aparte dagelijkse databaseback-up blijft ongewijzigd.


## Integrale regressiecontrole (punt 5)

`tests/module-integration.test.cjs` gebruikt de werkelijke modules gezamenlijk:
- alle hoofdrecepten en varianten via zoeken, kookstappen, ingrediënten,
  boodschappen en voedingsdagboek bij 1, 2 en 4 receptporties;
- alle afzonderlijke maaltijdonderdelen en geldige paren, verdeelde groenten,
  een samengestelde route per hoofdonderdeel en expliciete apparaatkeuzes;
- een synthetisch nieuw onderdeel en een bronwijziging: actuele hoeveelheden,
  voedingswaarden, verouderde planning en historische voedingssnapshot;
- gezamenlijke back-up van een echte combinatie, voorraadalias, winkelstatus,
  favoriet, kookvoortgang, notitie en dagboekregistratie.

Het bestaande browseronderdeel Complete gebruikersroute krijgt een extra
route in een schone browsercontext op 390 en 1280 pixels breed. De route
doorloopt samenstellen, delen, vier porties boodschappen, aliasvoorraad,
afgevinkte winkelstatus, kookmodus hervatten en afronden en een halve
gegeten portie registreren. Geen echte account- of cloudgegevens worden
gebruikt. Zowel de modulecontracten als de browserroute zijn onderdeel
van de bestaande verplichte kwaliteitscontrole; er komt geen aparte
publicatieroute of versoepelde controle bij. De scenario's zijn niet
een volledige uitputtende test van alle mogelijke combinaties of apparaten.

## Mobiele responsiviteit en werkbudget

De volledige gebruikersroute rapporteert in Chromium voor 390 en 1280 px
de initiële DOM-laadtijd, het aantal geladen resources, transferbytes,
en de duur van 21 opvragingen van dezelfde maaltijd met en zonder cache.
Op 390 px wordt 4x CPU-vertraging gesimuleerd; dit is geen meting op een
fysieke telefoon of een mobiele netwerkverbinding. Timingwaarden zijn
diagnostisch, omdat gedeelde runners variëren. De harde regressiegrens
is één onderliggende resolutie voor 21 identieke opvragingen; een nieuwe
catalogus moet de cache ongeldig maken. De browserroute controleert ook
filterbehoud na samenstellen en terug, focus bij portieknoppen en directe
kooknavigatie. De bestaande offline-, toegankelijkheids- en mobiele
touch-targettests blijven onderdeel van de verplichte kwaliteitscontrole.

## Praktijkkwaliteit van recepten

Automatische controles bewijzen geen smaak, sappigheid of krokantheid. Zie
[praktijkvalidatie van recepten](praktijkvalidatie-recepten.md) voor de open
kookproeven, criteria, feedbackregistratie en besluitregels voor receptrevisies.

## Dieetvereisten en koopadvies (20 december 2026)

- Een expliciete dieetvereiste hoort in de ingrediëntnaam én in het register; gewone dijonmosterd en glutenvrije dijonmosterd hebben afzonderlijke productidentiteiten, voorraad- en afvinkstatussen. Controleer altijd de verpakking; de app verifieert geen individuele productlabels.
- De cataloguscontrole op gemengde gewicht- en volumematen wees mayonaise en dijonmosterd aan als nog gescheiden koopregels. Indicatieve dichtheden uitsluitend voor het koopadvies: mosterd 5 g per tl (https://www.woebermustard.com/wp-content/uploads/2016/08/supreme_dijon.pdf), mayonaise 14 g per el (https://www.ars.usda.gov/is/np/NutritiveValueofFoods/NutritiveValueofFoods.pdf). Exacte receptbehoefte blijft in oorspronkelijke eenheden zichtbaar; verpakking en merk kunnen verschillen. Niet-onderbouwde conversies blijven gescheiden.
- Voor gewone mayonaise en dijonmosterd wordt een nieuwe v3-koopsleutel gebruikt. Een oude positieve afvinkstatus of expliciete voorraadbevestiging voor slechts één eenheid wordt niet overgenomen; oude negatieve status blijft gelden. Oude specifieke koopaanpassingen worden niet automatisch omgerekend. Andere producten en persoonlijke gegevens blijven ongewijzigd.

## Weekmenu: afzonderlijke bereidingen

Een weekbron bewaart naast het totale aantal porties bij meerdere bereidingen
de gesorteerde portieverdeling (`weekBatches`, maximaal zeven positieve gehele
waarden, som gelijk aan de porties). De weekstatus vergelijkt deze verdeling
naast de totalen; een verplaatsing zonder andere verdeling houdt de lijst actueel.
Oude bronnen blijven één bereiding totdat de gebruiker de week opnieuw toepast.
De boodschappenmodule schaalt vaste en afgeronde ingrediënten en onderdelen
per bereiding, voegt daarna de winkelbehoeften samen en rekent bevestigde
receptvoorraad niet dubbel. Winkelcorrecties en optionele keuzes blijven
behouden volgens het bestaande contract; afvinkstatus wordt opnieuw beoordeeld
bij extra behoefte. Weekporties zijn uitsluitend in het weekmenu aanpasbaar.
De gegevensvalidatie accepteert alleen consistente verdelingen in weekbronnen.

De browserroute controleert klassiek en melkchocolade van lavacake, losse eieren,
losse afgevinkte Keukenrol, optionele ingrediënten, ontbrekende porties, een
verandering van 2 + 2 naar 1 + 3 met gelijk totaal, annuleren, daadwerkelijk
bijwerken (8 naar 10 eieren inclusief losse/variantbehoefte), undo, herladen,
export en back-upvalidatie op 390 en 1280 pixels.

## Kookmodus: alternatieve bereidingsmethoden

Een stap met `timerAlternatives: true` bevat minimaal twee unieke, expliciete
controletimers. De kookmodus toont dat één methode per ronde gekozen wordt;
bij gewone stappen kunnen deeltimers onafhankelijk blijven lopen. Kiezen
start geen timer. Een keuze blijft binnen de kooksessie behouden bij het
wisselen van stappen; na herladen wordt de methode van de laatst bewaarde
timer voor die stap geselecteerd. Een timer per ronde is een controlemoment,
geen bewijs van gaarheid.

Crispy chicken & cheese wraps v2: airfryer 190 °C, controle na 10 minuten
(richttijd 10–14), of oven 225 °C boven- en onderwarmte, controle na circa
15 minuten. Porties schalen ingrediënten, niet temperaturen of tijden per
ronde. De browserroute op 390 en 1280 pixels controleert beide keuzeknoppen,
de juiste timer bij vier porties, een onafhankelijke marinadetimer,
navigatie, stoppen, hervatten en wisselen. De oven- en airfryerbereiding
blijven openstaande fysieke praktijkproeven; zie praktijkvalidatie.
