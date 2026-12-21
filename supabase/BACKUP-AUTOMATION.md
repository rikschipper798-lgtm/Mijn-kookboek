# Onafhankelijke versleutelde database-back-ups

**Status 9 november 2026: dagelijkse back-upplanning geactiveerd na een
succesvolle eerste back-up.**

De repo heeft een GitHub Actions-workflow die iedere dag om **03.17 UTC**
een PostgreSQL-dump maakt van de Supabase-schema's `public`, `auth`,
`storage` en `app_private`. De eerste uitvoering met de oorspronkelijke selectie
[42685890232](https://github.com/rikschipper798-lgtm/Mijn-kookboek/actions/runs/42685890232)
is geslaagd na het corrigeren van de Session Pooler-URI; het versleutelde
artifact is aangetroffen en het archief is met `pg_restore --list` gecontroleerd.
Het herstel van een echt productiearchief in een apart Supabase-project staat nog open.
De dump wordt tijdens het streamen met AES-256-GCM versleuteld en alleen
**als versleuteld GitHub Actions-artifact** bewaard, 30 dagen lang.
De originele database en het voedingsdagboek worden niet gewijzigd.

Dit is opslag buiten Supabase. Het is geen dienst met een afzonderlijke
beschikbaarheidsgarantie en is niet hetzelfde als managed PITR of een volledige
verified restore. Een openbaar GitHub-project kan versleutelde artifacts
zichtbaar/downloadbaar maken voor mensen met toegangsrechten tot de workflows.
Zonder de geheime 256-bit sleutel zijn de inhoud en authenticatietag niet
bruikbaar. Bewaar de sleutel ook buiten GitHub, in een wachtwoordbeheerder.

## Eenmalige activatie (twee secrets)

Open het GitHub-project:

[Settings > Secrets and variables > Actions](https://github.com/rikschipper798-lgtm/Mijn-kookboek/settings/secrets/actions)

Voeg **Repository secrets** toe:

| Secret | Waarde | Waar te vinden |
| --- | --- | --- |
| `SUPABASE_BACKUP_DB_URL` | PostgreSQL-connectiestring van het Supabase-project `Mijn Kookboek`, inclusief databasewachtwoord, bij voorkeur de **Session Pooler** over TLS | Supabase Dashboard > Project > Connect |
| `BACKUP_ENCRYPTION_KEY_BASE64` | Nieuw, sterk willekeurig 32-byte encryptiegeheim in Base64-formaat | Genereer op je apparaat via de [lokale browsergenerator](../backup-sleutel.html) of op een computer met `openssl rand -base64 32` |

**Belangrijk bij deze Supabase-database:** de Session Pooler op poort
`5432` gebruikt als gebruikersnaam `postgres.usppeputwknbxayekufe`,
niet alleen `postgres`. In Supabase > **Connect** moet je de
**Session Pooler** (niet de Direct connection of Transaction Pooler)
selecteren en de volledige URI kopiëren. Vul het juiste
databasewachtwoord in voor `[YOUR-PASSWORD]`. Als het wachtwoord
speciale URL-tekens bevat, moeten die correct percent-encoded zijn
in de verbindings-URI.

De eerste test op 9 november 2026 heeft bevestigd dat beide secrets
aanwezig zijn en dat de encryptiesleutel geldig is. De verbinding werd
echter geweigerd doordat de Session Pooler gebruikersnaam `postgres`
ontving. Er is toen **geen back-upbestand opgeslagen**. De workflow geeft
voor dit foutscenario nu een specifieke foutmelding.

Gebruik voor de connection string de Session Pooler die een GitHub Actions-runner
via IPv4 kan bereiken. Een direct database-adres kan in sommige netwerken
alleen IPv6 ondersteunen. Gebruik `sslmode=require` of strengere verificatie
als de provider die ondersteunt; controleer de TLS-instellingen van je provider.

**Deel deze twee geheimen nergens in ChatGPT, openbare code, screenshots,
logbestanden of een GitHub issue.** De actie gebruikt ze alleen tijdens de
geplande runner-uitvoering.

De repository bevat geen cloud-secret, databasewachtwoord of export van
bestaande gebruikersgegevens.

### Ook mogelijk op je telefoon

Open [Back-upsleutel maken](../backup-sleutel.html) via de beveiligde
GitHub Pages-website. Klik op **Genereer veilige sleutel**, bewaar deze in
je eigen wachtwoordbeheerder en kopieer de waarde daarna rechtstreeks
naar de GitHub Secret `BACKUP_ENCRYPTION_KEY_BASE64`. De pagina gebruikt
uitsluitend `crypto.getRandomValues`; er zijn geen externe scripts of
netwerkverzoeken. Het gegenereerde geheim wordt niet in je browseropslag
bewaard. Bewaar het dus zelf veilig, buiten GitHub.

Laat `SUPABASE_BACKUP_DB_URL` uitsluitend via de geheime GitHub Secrets-
instellingen invullen; stuur de volledige connection string, het
databasewachtwoord of de encryptiesleutel niet via ChatGPT.

## Eerste back-up gelukt; herstel en controle

1. Open [Actions > Versleutelde databaseback-up](https://github.com/rikschipper798-lgtm/Mijn-kookboek/actions/workflows/backup-database.yml).
2. Kies **Run workflow**, nadat beide secrets zijn ingesteld.
3. Controleer of de job slaagt en **het versleutelde artifact** aanwezig is.
4. Download dit artifact. Het bevat een `.mkbak`-bestand, geen platte
   SQL/JSON-inhoud.
5. Bewaar de Base64-sleutel afzonderlijk en test het `.mkbak`-bestand op
   je eigen apparaat:
   ```bash
   export BACKUP_ENCRYPTION_KEY_BASE64='[je eigen sleutel uit wachtwoordbeheerder]'
   node scripts/backup-database.cjs verify mijn-kookboek-YYYYMMDDTHHMMSSZ.mkbak
   node scripts/backup-database.cjs decrypt mijn-kookboek-YYYYMMDDTHHMMSSZ.mkbak mijn-kookboek.dump
   pg_restore --list mijn-kookboek.dump
   ```
6. Verwijder na controle `mijn-kookboek.dump` van het apparaat; het is
   **niet versleuteld** en bevat mogelijk accounts en gevoelig database-inhoud.
7. Test desgewenst de herstelbaarheid in een **tijdelijk gescheiden Supabase-
   testproject**. Voer geen ongeteste `pg_restore` uit op de live database.
8. De dagelijkse planning is ingeschakeld op 9 november 2026. Controleer
   vanaf de eerste geplande uitvoering of het artifact daadwerkelijk verschijnt.
9. Controleer wekelijks of er daadwerkelijk recente artifacts zijn.
   GitHub kan geplande workflows vertragen of bij langdurige inactiviteit
   uitschakelen. Als die controle uitblijft, zijn de back-ups niet gegarandeerd.

De workflow gebruikt `postgres:17.11`, passend bij de huidige
PostgreSQL-majorversie. Update deze image indien de Supabase-database later
naar een nieuwere majorversie wordt gebracht.

## Automatische herstelproef met fictieve gegevens

Voer als gewone gebruiker met Node, OpenSSL en PostgreSQL-servertools
`PATH="$(pg_config --bindir):$PATH" bash tests/restore-database.sh` uit.
De kwaliteitscontrole doet dit ook. De proef maakt een tijdelijke lokale
cluster met een eigen wachtwoord, sleutel en twee fictieve accounts. Hij
gebruikt de SQL uit deze repo, vereenvoudigde auth- en storage-tabellen en
dezelfde dumpopties en versleuteling als de workflow.

Na herstel en herstart moeten negen rijen exact gelijk zijn, vier verwijzingen
naar gebruikers bestaan en een dagboekwijziging een historische versie maken.
De export laat rechten weg. De proef past daarom de app-SQL en benodigde
schemarechten opnieuw toe en controleert wat de ingelogde testrol kan lezen.
Controleer bij een echte proef ook Supabase-rollen, rechten, extensies, login,
bestandsopslag en de koppeling met de app.

Oudere archieven kunnen de trigger voor dagboekhistorie bevatten zonder de
bijbehorende functie in `app_private`. Controleer in de archieflijst of
`capture_previous_nutrition_diary` als functie aanwezig is. Bij een ontbrekende
functie moet de passende versie uit `supabase/history.sql` in de geïsoleerde
herstelomgeving beschikbaar zijn voordat de trigger wordt aangemaakt.
Bestaande archieven veranderen niet door deze aanpassing.

## Wat zit er in deze back-up?

Een `pg_dump --format=custom` van de schema's `auth`, `public`,
`storage` en `app_private`, inclusief de app-dagboekrecords en huidige gebruikersidentiteiten.
De dump wordt **niet** aan `recepten.json` toegevoegd of als leesbaar artifact
gepubliceerd.

Niet inbegrepen: GitHub-receptcode (die staat al in de repository),
configuraties/secret values buiten de database, fysieke Supabase Storage-
objecten en mogelijk andere niet-geselecteerde schema's. Een volledig herstel
van een Supabase-project kan aanvullende providerstappen vereisen.

De decryptiesleutel en de GitHub Actions-secrets zijn nodig voor herstel.
Bij sleutelloss of een beschadigd bestand is herstel niet mogelijk. Alleen
cryptografische integriteit controleren is niet hetzelfde als testen of alle
tabellen na restore correct werken.

## Kosten en beperkingen

- Supabase Free levert zelf geen dagelijkse automatische databaseback-ups.
- GitHub Actions-artifacts hebben een tijdelijke bewaartermijn, hier 30 dagen;
  ze zijn bedoeld als tussentijdse, onafhankelijke herstelkopie.
- Gratis gebruik is onderworpen aan GitHub Actions-opslag- en gebruikslimieten.
- De dagelijkse planning **staat aan**. De eerste succesvolle export en
  archiefcontrole zijn bevestigd. Controleer na wijziging de eerstvolgende geplande export en test
  het resulterende archief in een apart, afgeschermd Supabase-project.
- Voor langdurige en onafhankelijke dataretentie of een hogere
  herstelgarantie kies je later een externe storageprovider of Supabase Pro,
  met expliciete kosten- en privacyafspraken.

## Beveiligingskeuzes

- Geen secrets in de repository.
- Minimale GitHub-workflowrechten: `contents: read`.
- AES-256-GCM met nieuw willekeurig IV per dump, 256-bit secret in Actions.
- GCM-integriteitstest vóór het bewaren als artifact.
- Alleen versleutelde bestanden als artifact.
- Geen directe wijzigingen aan de live database.
- Ingrijpende restore alleen na aparte test en autorisatie.

De Node-tool `scripts/backup-database.cjs` bevat de verificatie en decryptie.
De 7 regressietests staan in `tests/backup-database.test.cjs`.
