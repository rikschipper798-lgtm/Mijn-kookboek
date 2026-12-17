# Mijn-kookboek — werkwijze voor wijzigingen

## Git en pull requests
- Controleer eerst de actuele `main` en bestaande open PR's. Werk één wijziging
  aan dezelfde centrale receptbestanden tegelijk af. Start de volgende branch
  pas op de nieuwe `main`, tenzij de wijzigingen aantoonbaar onafhankelijk zijn.
- Gebruik een aparte branch en pull request. Voeg bij synchronisatie de nieuwste
  `main` samen zonder nieuwe recepten, auditregels, tests of afbeeldingen uit
  andere PR's te verliezen. Gebruik geen algemene ours/theirs-vervanging.
- Voer vóór het openen en na elke synchronisatie
  `node scripts/recipe-preflight.cjs` uit vanuit een volledige Git-checkout.
  Dit haalt `origin/main` opnieuw op, controleert de basis en voert de
  bestaande receptvalidatie, revisiecontrole, syntax- en regressietests uit.
  Als ophalen of testen niet lukt, meld dat; presenteer geen gedeeltelijke
  controle als geslaagd. Bij werken via de GitHub API: verifieer de actuele
  hoofdcommit en test de exacte bestanden, daarna volledige CI op de PR.
- Controleer de PR-diff en scope opnieuw tegen main vlak voor merge.
  Vereis de vaste eindstatus **Kwaliteitscontrole**; wijzig geen branchregels,
  force-push niet en merge niet zonder toestemming van de gebruiker.

## Receptstandaard
- Behoud stabiele recept-ID's, aliases, varianten en maaltijdonderdeelcodes.
  Geef een nieuw recept versie 1; verhoog bestaande revisies eenmaal per
  inhoudelijke wijziging. Gebruik zo nodig `scripts/bump-recipe-version.cjs`.
- Registreer ingrediënten en aliassen in `ingredients.js` met passende eenheden
  en koopprofielen. Behoud schaalbare portieankers, stapindices, vaste
  temperaturen, timers, rust- en wachttijden, en een realistische kookplanning.
- Voeg een onderbouwde voedingsaudit per portie toe in
  `docs/voedingswaarden-<recept-id>.json` voor een nieuw recept. Deze bestanden
  worden automatisch ontdekt; houd één auditregistratie per recept/variant.
  Werk bestaande registraties bij waar ze al staan. Energie afronden op 5 kcal,
  macro's/vezels op 0,1 g; maak aannames en uitzonderingen expliciet.
- Gebruik een passende eigen receptfoto (bij voorkeur WebP), bestaand
  afbeeldingspad plus herkomst; controleer uiterlijk en overeenkomst met het
  gerecht. Gebruik alleen de bestaande expliciete uitzonderingsvelden wanneer
  een foto of voedingswaarde bewust ontbreekt.
- Voeg gerichte tests toe bij nieuwe bereidingslogica, porties, timers,
  boodschappen, maaltijdonderdelen en voedingsaudit. Redactionele en
  praktijkbeoordeling zijn verschillend: claim geen fysieke kooktest die niet
  is uitgevoerd. Behoud bestaande recepten en gebruikersgegevens buiten scope.
  Leg open praktijkvragen vast volgens [praktijkvalidatie](docs/praktijkvalidatie-recepten.md);
  werk ze pas bij op basis van daadwerkelijk gedeelde kookfeedback.
- Zie [kwaliteitscontrole](docs/kwaliteitscontrole.md) en de README
  voor alle appcontracten, volledige CI en publicatie.
