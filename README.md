# ASTERKARMA

Portfolio statico servito dal Worker Cloudflare `asterkarma`, con un backend D1 per gestire le schede progetto. Dominio, record DNS e route esistenti non vengono modificati da questa configurazione.

## Pannello di gestione

Con la configurazione completata, apri `https://asterkarma.com/admin.html` dopo aver effettuato l'accesso a Cloudflare Access. Il pannello ha un'interfaccia chiara e permette di creare/modificare progetti, salvarli come bozza, pubblicarli scegliendo `Progetti attivi` o `In arrivo`, e ritirarli senza cancellarli. Le copertine vengono ritagliate al centro, ridimensionate a 1200×675 WebP e adattate alle schede pubbliche.

Le bozze non vengono mostrate sul sito. L'API pubblica legge solo progetti attivi e in arrivo. Il Worker verifica la firma e le informazioni del JWT Cloudflare Access per le operazioni amministrative.

## Prima configurazione

Questi passaggi vanno completati su un'anteprima prima di distribuire la modifica in produzione.

1. In `wrangler.jsonc`, sostituisci `database_id` con l'ID del database D1 creato nell'account Cloudflare corretto.
2. Da una postazione con Wrangler autenticato, applica lo schema al database: `npx wrangler d1 execute asterkarma-projects --remote --file=migrations/0001_projects.sql`. La migrazione inserisce i sette progetti attualmente mostrati sul sito con le sezioni attuali.
3. In Cloudflare Zero Trust crea un'applicazione Access che protegga `asterkarma.com/admin.html`, `asterkarma.com/api/admin/*` e gli equivalenti `www.asterkarma.com`. La policy deve consentire solo l'email dell'amministratore. Non modificare le route Worker o i record DNS.
4. Nelle variabili runtime del Worker imposta `ACCESS_TEAM_DOMAIN` (dominio del team senza `https://`), `ACCESS_AUD` (Audience Tag dell'app Access) e `ADMIN_EMAIL` (email ammessa). Non inserire credenziali nel repository o nel browser.
5. Pubblica la branch come anteprima, controlla il sito e il pannello, poi integra in `main` solo dopo aver verificato Access e la migrazione. `main` è il ramo di produzione configurato ora.

Le copertine sono conservate in D1; non servono R2, credenziali D1 lato browser o nuove route DNS. Per evitare un'esposizione temporanea, non usare il pannello prima che Access sia configurato.

## Costi e limiti

D1 e Cloudflare Access offrono piani gratuiti adatti a un portfolio piccolo. Il piano gratuito di D1 ha quote giornaliere e di archiviazione; al superamento delle quote giornaliere le query possono essere rifiutate fino al reset. Controlla l'utilizzo nel tuo account prima di valutare qualsiasi upgrade.

## Modulo contatti

Il modulo contatti apre il programma email dell'utente e prepara un messaggio per `info@asterkarma.com`; non invia email dal server.
