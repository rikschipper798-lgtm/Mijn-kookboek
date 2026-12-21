# Voedingswaardenaudit – 29 november 2026

## Status en methode

36 hoofdrecepten en 3 varianten; 38 voedingswaardeschattingen. Het kerstmenu
heeft bewust geen voedingswaarden zolang etiketten en de werkelijk gegeten
hoeveelheden ontbreken. De afbeelding van het kerstmenu en pangasius ontbreekt
ook; afbeeldingen worden in een afzonderlijke stap toegevoegd.

Gebruik voor nieuwe of herberekende waarden bij voorkeur de exacte etiketten
van merkproducten, anders het Voedingscentrum/NEVO. Gebruik rauwe of bereide
waarden passend bij het opgegeven gewicht. Reken stuks en ml om met expliciete
aannames, gebruik het werkelijk gegeten deel van olie en sauzen, sluit optionele
ingrediënten uit tenzij duidelijk vermeld. Bereken energie, eiwit, koolhydraten,
vet en vezels per basisrecept en deel door de gedefinieerde porties. Rond alleen
aan het eind af. Gebruik geen 0 voor onbekende gegevens. Voedingsdagboekregels
behouden hun eerder geregistreerde historische snapshots.

Een `nutrition.basis` beschrijft de specifieke rekenbasis en onzekerheid; een
ontbrekende basis betekent dat de oude berekening nog niet per ingrediënt
is nagerekend. Een portielabel is geen bewijs dat de waarden zijn gevalideerd.

## Pilot: Vlaamse friet

Bestaande receptaannames per persoon (400 g rauwe aardappelen, 30 g opgenomen
frituurvet en 30 g mayonaise) zijn gehandhaafd. De mayonaise is een generieke
benadering, niet een analyse van het zelfgemaakte product. Kruiden buiten
beschouwing wegens kleine hoeveelheid.

| Onderdeel | Hoeveelheid | kcal | Eiwit g | KH g | Vet g | Vezels g |
|---|---:|---:|---:|---:|---:|---:|
| Aardappelen rauw | 400 g | 352 | 8 | 76 | 0 | 7,2 |
| Zonnebloemolie | 30 g | 270 | 0 | 0 | 30 | 0 |
| Mayonaise gemiddeld | 30 g | 199,5 | 0,3 | 1,05 | 21,45 | 0 |
| Totaal onafgerond | | 821,5 | 8,3 | 77,05 | 51,45 | 7,2 |
| Afgerond in kookboek | | 820 | 8,3 | 77,1 | 51,5 | 7,2 |

Sinds 21 december 2026 controleert de [automatische berekening](voedingswaarden-vlaamse-friet-kruidenzout-mayonaise.json) ook deze pilot. De som van 77,05 g koolhydraten rondt op één decimaal af naar 77,1 g. De oorspronkelijke bronnen en aannames zijn behouden.

Oude waarden: 830 kcal, 9 g eiwit, 70 g koolhydraten, 56 g vet, 7 g vezels.
Onzekerheid blijft substantieel door olieopname, aardappelgewicht na schillen
en werkelijk gegeten mayonaise. Niet alle frituurolie of bereide mayonaise
wordt geconsumeerd.

Bronnen geraadpleegd op 29 november 2026:
- [Voedingscentrum – aardappelen, rauw](https://www.voedingscentrum.nl/nl/service/vraag-en-antwoord/gezonde-voeding-en-voedingsstoffen/hoeveel-voedingswaarden-zitten-erin/aardappelen-rauw.aspx)
- [Voedingscentrum – zonnebloemolie](https://www.voedingscentrum.nl/nl/service/vraag-en-antwoord/gezonde-voeding-en-voedingsstoffen/hoeveel-voedingswaarden-zitten-erin/zonnebloemolie.aspx)
- [Voedingscentrum – mayonaise](https://www.voedingscentrum.nl/nl/service/vraag-en-antwoord/gezonde-voeding-en-voedingsstoffen/hoeveel-voedingswaarden-zitten-erin/mayonaise.aspx)

## Pilot: hamburgers

150 g gemiddeld rundergehakt geeft circa 338 kcal; bij ongeveer 7 g opgenomen
olie komt circa 63 kcal erbij. Dat is circa 400 kcal vóór de kleine bijdrage
van kruiden; de bestaande 395 kcal is plausibel gezien variabel vetgehalte
en olieopname. Behoud de oude waarden voor nu; dit is een globale
energiecontrole, geen volledige macroberekening. Broodje en cheddar vallen
buiten de geregistreerde burgerportie.
- [Voedingscentrum – rundergehakt, 100%](https://www.voedingscentrum.nl/nl/service/vraag-en-antwoord/gezonde-voeding-en-voedingsstoffen/hoeveel-voedingswaarden-zitten-erin/rundergehakt-100-procent.aspx)

## Vervolg

Porties verduidelijkt voor kruidenboter, bruschetta, warme chocolademelk en
Aperol Spritz; de bestaande waarden zijn niet herberekend. Begin volgende
berekeningsronde bij deze recepten en calorierijke gerechten met grote
variatie in bakvet, vlees en sauzen. Voor pangasius: controleer specifiek het
etiket van de gekozen AH-rösti en de opname van bakvet. Voor kerst: noteer de
etiketwaarden van de drie kant-en-klare onderdelen en de portieverdeling
(bij voorkeur afzonderlijk per gang); behoud voor nu de expliciete null-waarde.
Geen claim van laboratoriumprecisie of volledige audit van de 38 schattingen.

## Ronde 2 – volledige ingredientberekeningen voor vier recepten

De reproduceerbare berekeningen staan in [voedingswaarden-ronde-2.json](voedingswaarden-ronde-2.json). Per bron is de door het Voedingscentrum weergegeven referentiehoeveelheid vastgelegd (geraadpleegd 29 november 2026), per recept de hoeveelheid per portie en de reden voor niet meegerekende ingrediënten. Alle vijf waarden zijn opnieuw berekend. Dit vervangt de globale hamburgercontrole hierboven en de nog niet gecontroleerde schattingen voor kruidenboter, chocolademelk en stokbrood. De bronwaarden zijn gemiddelden, afgeronde rekengegevens en geen productetiketten. Aannames voor melk, olie, kruiden en volume-gewichtsconversie staan bij de regels. Bij stokbrood is fermentatieverlies niet apart gemodelleerd.

| Recept | Oude kcal | Nieuwe kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|---:|
| Zelfgemaakte gekruide hamburgers | 395 | 410 | 28.6 | 1.4 | 32 | 0.9 |
| Zelfgemaakte knoflook-kruidenboter (40 g) | 160 | 150 | 0.2 | 0.5 | 16.3 | 0.1 |
| Zelfgemaakte warme chocolademelk | 345 | 350 | 10.9 | 21.6 | 23.8 | 3.1 |
| Zelfgebakken stokbrood met nachtrijs | 625 | 600 | 18 | 124.6 | 1.8 | 7 |

De nieuwe regressietest controleert de rekensommen, bronverwijzingen en volledige dekking van alle ingrediënten. Bij een latere wijziging aan ingrediënten of porties moeten de bijbehorende auditregels en voedingswaarden mee worden herzien. Geen wijziging aan de voedingsdagboekopslag of historische snapshots. De overige schattingen en de twee ontbrekende afbeeldingen blijven open; het kerstmenu blijft bewust zonder voedingswaarden.

Bij de broncontrole van PR #38 is voor de generieke gedroogde kruiden de rechtstreeks weergegeven referentie van 1 g overgenomen (4 kcal, 0,1 g eiwit, 0,5 g koolhydraten, 0,1 g vet en 0,2 g vezels). De afgeronde referentiewaarden en de geschatte kruidenmassa beperken de precisie. Alle overige bronwaarden van deze ronde zijn opnieuw vergeleken met de gepubliceerde waarden. De portietest controleert nu zowel het expliciete stokbroodlabel als de oorspronkelijke fallback en een historische dagboekregistratie.

## Ronde 3 – zes kipgerechten

Rekenregels en bronwaarden: [voedingswaarden-ronde-3.json](voedingswaarden-ronde-3.json). Referentiewaarden en geschatte eetbare gewichten per portie; rauwe kip, droge rijst. Olie 13,5 g/el (15 ml), 4,5 g/tl; volledige olie tenzij satémarinade (50% van alle marinade-ingrediënten behouden). Grote wrap 62 g, medium 40 g. Groentegewichten geschat indien stuks. Gedroogde kruiden 2 g/tl, naar smaak 0,25 g per recept. Rode peper benaderd met paprika, rode ui met gewone ui. Lepelgewichten geschat, bronwaarden kleine smaakmakers zijn referenties, niet alle afzonderlijk opnieuw gecontroleerd in hervatte beurt. Energie afgerond op 5 kcal; overige waarden op 0,1 g. AH-producten zijn rekenreferenties, niet noodzakelijk het werkelijk gebruikte merk. Jasmijnrijst betreft een historisch etiket van een product uit het assortiment. Historische dagboekregels blijven ongewijzigd.

| Recept | Oude kcal | Nieuwe kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|---:|
| Kip piri piri met rijst | 545 | 570 | 29.4 | 69.5 | 18.1 | 5.2 |
| Kruidige kip met rijst en groenten | 750 | 765 | 39.5 | 91.6 | 25.1 | 7.6 |
| Kruidige kipwraps met groenten | 790 | 765 | 43.2 | 80 | 27.6 | 10.6 |
| Mexicaanse kipwraps met mais en knoflooksaus | 1110 | 985 | 58.4 | 64.3 | 52.7 | 8.4 |
| Krokante kipshawarmawraps | 1025 | 1050 | 53.7 | 78.2 | 54.9 | 9.3 |
| Kruidige kipdij met satésaus, rijst en wokgroenten | 700 | 745 | 39.4 | 72 | 31.9 | 5.6 |

## Ronde 4a – klassieke Basilico-pasta en romige bolognese

Volledige berekeningen en gecontroleerde bronwaarden: [voedingswaarden-pasta-bolognese.json](voedingswaarden-pasta-bolognese.json). Alle bronwaarden in deze ronde rechtstreeks gecontroleerd op 29 november 2026. Rauwe ingrediënten, droge pasta; stuksgewicht volgens bronportie behalve courgette 250 g/stuk als aanname. Olijfolie 13,5 g per el van 15 ml bij dichtheid 0,9 g/ml, volledig gegeten aangenomen; gehaktvet blijft in de saus. Gedroogde kruiden gemiddeld 2 g/tl, peper naar smaak 0,25 g per basisrecept; gedroogde basilicum aangenomen in romige variant. Kookroom 1 g/ml aangenomen, generieke kookroom met circa 20% vet. Tomatenpuree 25 g/el volgens bron. Optionele ingrediënten uitgesloten; zout, water en verwijderd laurierblad leveren geen relevante getoonde voedingswaarden. Bronwaarden afgerond, energie op 5 kcal, overige waarden op 0,1 g.

| Variant | Oude kcal | Nieuwe kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|---:|
| Klassieke Basilico | 745 | 760 | 38.5 | 76.3 | 30.9 | 10.6 |
| Romige bolognese | 845 | 855 | 41.4 | 85.8 | 35.3 | 11.7 |

Hoofdrecept en variant afzonderlijk geversioneerd; historische dagboekregistraties blijven intact. De auditregressies ondersteunen voortaan ook varianten. Geen wijziging aan ingrediënten of bereidingswijze.

## Ronde 4b – gnocchi uit de oven met kip en mozzarella

Volledige berekening en bronwaarden: [voedingswaarden-gnocchi.json](voedingswaarden-gnocchi.json). Bronwaarden rechtstreeks gecontroleerd op 29 november 2026. AH gewone aardappelgnocchi (ook geschikt om te bakken) en AH rauwe kipdijfilet als productreferenties, overige waarden Voedingscentrum. Gewichten vóór bereiden, kaas uitgelekt; courgette 250 g/stuk aangenomen, paprika 135 g/stuk, ui 100 g/stuk, knoflook 2 g/teen, verse peper 10 g/stuk. Tomatenpuree 25 g/el. Oregano en paprikapoeder 1 g/tl, zwarte peper 2 g/tl aangenomen. Gewoon paprikapoeder als benadering voor gerookt paprikapoeder. Olijfolie 13,5 g/el (15 ml, dichtheid 0,9 g/ml), volledig geconsumeerd aangenomen. Zout en optionele kookroom uitgesloten. Energie afgerond op 5 kcal, overige waarden op 0,1 g.

| Voedingswaarde | Voorheen | Herberekend per persoon |
|---|---:|---:|
| kcal | 740 | 745 |
| proteinG | 41 | 42 |
| carbsG | 85 | 80 |
| fatG | 27 | 26.7 |
| fiberG | 9.3 | 7.9 |

Optionele kookroom: 25 g per persoon, circa 52,5 kcal, 0,5 g eiwit, 1,25 g koolhydraten, 5 g vet extra. Niet opgenomen in de standaardregistratie. AH-aardappelgnocchi is een productreferentie, geen vastgesteld merk in het recept. Andere soorten gnocchi kunnen aanzienlijk afwijken. Historische registraties en bereiding blijven ongewijzigd.

## Ronde 4c en 5 – dertien Italiaanse en vleesgerechten

Volledige rekenregistratie: [voedingswaarden-ronde-4c-5.json](voedingswaarden-ronde-4c-5.json). Reken per ingrediënt en portie; alle vijf waarden uit dezelfde bronregistratie. Direct = waarden zichtbaar bij deze ronde; eerdere-audit = overgenomen rekenreferenties (niet opnieuw volledig geverifieerd); gedeeltelijk/schatting = onvolledig toegankelijk etiket of expliciete benadering. Productreferenties zijn geen vastgestelde merken. Rauwe vleesgewichten en droge pasta/rijst. Stuksgewicht: paprika 135 g, courgette 250 g, ui 100 g, tomaat 70 g (grote tomaat 120), komkommer 350 g, teen knoflook 2 g, rode peper 15 g (paprika als proxy), sjalot 25 g (ui als proxy). Sla/mengsla via ijsbergsla; citroenrasp via citroensap als kleine benadering. Bloem 10 g/el, tomatenpuree 25 g/el, olie 13,5 g/el of 4,5 g/tl, mayo 15 g/el, pesto 15 g/el, honing 7 g/tl, overige volumes ca. 1 g/ml, melk 1,03 g/ml. Generieke kruiden 2 g/tl; peper naar smaak 0,25 g per recept. Voor gepaneerde kip: 38% opgegeven bakolie, 70% bloem/ei en 80% paneermeel/panko meegerekend; geen meting van daadwerkelijke restanten. Overige olie en vleesvet volledig gerekend, tenzij expliciet anders; optionele ingrediënten, zout, water en verwijderd laurier uitgesloten. Pastakookwater is reeds inbegrepen in droge pasta (geen dubbel tellen). Bier volledig meegeteld als bovengrens. Energie afgerond op 5 kcal; overige waarden op 0,1 g.

| Recept | Oude kcal | Nieuwe kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|---:|
| Broodje crispy kipschnitzel met sriracha-mayo | 955 | 900 | 55.4 | 70.2 | 42.8 | 5.6 |
| Krokante, kruidige kipschnitzel | 490 | 445 | 47.7 | 26.4 | 15.9 | 1.9 |
| Flatbread met gyros en frisse groenten | 930 | 970 | 36.9 | 79.6 | 54.1 | 6.8 |
| Rundergoulash met rijst | 755 | 730 | 46.2 | 73.5 | 26.2 | 5.6 |
| Arayes met kruidig rundergehakt en groenten | 930 | 955 | 48.1 | 94.1 | 40.9 | 7.9 |
| Zelfgemaakte kipschnitzel met rösti en ovengroenten | 925 | 865 | 53.8 | 78.8 | 34.9 | 11.4 |
| Varkenshaas met champignon-pepersaus | 805 | 810 | 54.6 | 63.5 | 33.2 | 14.8 |
| Vlaams stoofvlees met La Trappe Dubbel | 1350 | 1315 | 67.3 | 93.6 | 64.7 | 14.7 |
| Italiaanse pesto-salamipizza op Perzisch flatbread | 635 | 565 | 21.8 | 40 | 33.8 | 3.2 |
| Klassieke krokante kip cordon bleu | 605 | 555 | 58.6 | 25.9 | 23.7 | 2.1 |
| Kruidige runderkofta met flatbread en knoflook-yoghurtsaus | 830 | 910 | 43.4 | 61.8 | 52.3 | 6.3 |
| Hutspot met rookworst, krokant spek en gebakken ui | 845 | 890 | 33.2 | 71 | 49.6 | 14.5 |
| Romige pasta met zalm, spinazie en zongedroogde tomaat | 850 | 895 | 44.1 | 73 | 46.2 | 8.2 |

Deze ronde omvat 13 hoofdrecepten. Bronstatus is afzonderlijk vastgelegd; geen claim van volledige herverificatie van alle eerdere bronwaarden. Vooral grote pita's, flatbreadgewichten, gyros, frituur-/bakvet, kaas en alcoholretentie blijven onzeker. Historische dagboekregels, ingrediënten en bereiding blijven ongewijzigd.

## Ronde 6 en 7 – laatste elf recepten en varianten

Volledige rekenregistratie: [voedingswaarden-ronde-6-7.json](voedingswaarden-ronde-6-7.json). Per ingrediënt wordt de effectief gegeten hoeveelheid per portie vermenigvuldigd met de referentiewaarden; energie afgerond op 5 kcal, overige waarden op 0,1 g. Bronstatus direct = deze ronde uit bron of volledige zoekindex; eerdere-audit = niet opnieuw volledig extern gecontroleerd; afgeleid = ongeronde componentberekening. Gewicht rauw tenzij expliciet anders. Olie 0,9 g/ml, 13,5 g/el of 4,5 g/tl; melk 1,03 g/ml; ei 50 g eetbaar per stuk (gekookt ei als proxy), specerijen 2 g/tl en 0,25 g naar smaak, citroensap 5 g/tl, knoflook 2 g/teen, honing 7 g/tl, mosterd 5 g/tl. Rode peper als paprika-proxy. Vanille- en poedersuiker als gewone suiker. Volumes wijn/Aperol rechtstreeks in ml (historische veldnaam grams betekent in die regels ml). Optionele ingrediënten, water, ijs en zout uitgesloten. Alle olie meegerekend tenzij vermeld; paneer- en bestrijkresten expliciet. De opgegeven stuksgewichten en productkeuzes zijn aannames, geen meting. Alcoholenergie is inbegrepen in de kcal, ook als niet zichtbaar in macro's. Bronwaarden blijven schattingen en merkafhankelijk.

| Recept | Oude kcal | Nieuwe kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|---:|
| Bruschetta met tomaat en basilicum | 145 | 165 | 4.9 | 26.1 | 3.8 | 2.2 |
| Ovenzalm met citroen en dille | 855 | 805 | 38.6 | 55.2 | 45.2 | 11.8 |
| Aperol Spritz | 220 | 170 | 0.1 | 18.6 | 0.2 | 0.3 |
| Chocolade lavacake | 600 | 570 | 10.3 | 37.6 | 41.6 | 4 |
| Melkchocolade | 550 | 535 | 10.4 | 28.2 | 41.9 | 3 |
| Gevuld kruidenboterstokbrood met kaas en oregano | 540 | 520 | 13.2 | 65.8 | 21.7 | 3.7 |
| Saucijzenbroodjes | 745 | 695 | 32.8 | 42.2 | 43.3 | 3.6 |
| Kruidige poestabroodjes | 710 | 665 | 28.1 | 43.6 | 40.9 | 4.5 |
| Kaiserschmarrn uit de koekenpan | 620 | 625 | 17.9 | 81.4 | 24.6 | 3.5 |
| Kruidige groentetraybake met courgette, paprika en wortel | 230 | 225 | 3.4 | 17.6 | 14.3 | 6.4 |
| Pangasius met tuinkruiden, sperziebonen en rösti | 680 | 630 | 34.6 | 46 | 31.8 | 11.9 |

Alle 38 beschikbare schattingen zijn nu herberekend en voorzien van een specifieke rekenbasis. Eén kerstmenu blijft bewust zonder voedingswaarden. Bronkwaliteit verschilt: oudere referenties en aannames zijn geen onafhankelijk opnieuw gecontroleerde etiketten. Dit is afronding van de rekenronde, geen garantie op exacte voedingswaarden. Historische dagboekregels, ingrediënten en bereiding blijven ongewijzigd. Destijds hadden 37 schattingen een JSON-rekenregistratie. De Vlaamse friet kreeg die op 21 december 2026.

## Ronde 8 – volledigheid van receptgegevens (6 december 2026)

45 basisrecepten, 3 varianten; 44 basisrecepten en alle varianten hebben
voedingswaardeschattingen met portiedefinitie en rekenbasis. De ontbrekende
stoof en groenteroerbak zijn berekend in
[voedingswaarden-ontbrekende-recepten.json](voedingswaarden-ontbrekende-recepten.json).
De bronwaarden komen uit de eerdere audits; balsamico is aanvullend
gecontroleerd bij het Voedingscentrum. Referentiegewichten: paprika 160 g,
knoflook 3 g/teentje, olie 13,5 g/el. Volledige bierenergie is een bovengrens;
het werkelijke alcoholverlies is onbekend. Optionele friet en smaakmakers
zijn uitgesloten. Citroen: uitsluitend het werkelijk gebruikte sap en rasp.

| Recept (per portie) | kcal | Eiwit (g) | KH (g) | Vet (g) | Vezels (g) |
|---|---:|---:|---:|---:|---:|
| Vlaams stoofvlees met La Trappe Dubbel, kastanjechampignons en rode paprika | 595 | 43.4 | 19.8 | 31.6 | 7.4 |
| Goudbruin gebakken courgette met paprika, rode ui en citroen | 130 | 3 | 10.6 | 7.2 | 4.2 |

Het kerstmenu blijft bewust zonder voedingswaarden zolang etiketten en de
werkelijke portieverdeling ontbreken. Historische dagboekregels blijven
ongewijzigd. De nieuwe roerbakwaarden lopen automatisch door naar
maaltijdcombinaties, inclusief verdeelde groenten en het voedingsdagboek.
De oorspronkelijke bronstappen en ingrediënten zijn inhoudelijk behouden;
voor roerbak en stoof zijn bestaande tijden uit de staptekst als duurlabels
opgenomen en de tijdstoelichting verduidelijkt. De roerbakplanning is opnieuw
gecontroleerd en de fingerprint ververst. Alle 45 recepten en 3 varianten
hebben nu een concreet kookkenmerk. De validator vereist dit voortaan ook
bij nieuwe recepten en varianten, evenals portielabel en rekenbasis bij
voedingswaarden, een specifieke reden bij null en toelichting op meer dan
10 minuten onverklaarde wachttijd (behalve gespecificeerde nachtrijs).
