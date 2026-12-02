# ASTERKARMA website

Sito statico HTML/CSS/JavaScript pronto per Cloudflare Pages.

## Pubblicazione su Cloudflare Pages
1. Carica questi file nella root del repository GitHub `zio-willy/asterkarma` (sovrascrivendo le versioni precedenti).
2. Fai il commit sulla branch `main`.
3. Cloudflare Pages/Workers rileverà il commit e avvierà il nuovo deploy automaticamente.
4. Dopo il deploy, collega il dominio personalizzato `asterkarma.com` dalla sezione Domains del progetto Cloudflare.

Non serve un comando di build: il sito è statico.

Il modulo contatti apre il programma email dell'utente e prepara un messaggio indirizzato a `info@asterkarma.com`; per l'invio diretto dal sito servirà in seguito un servizio backend/form.
