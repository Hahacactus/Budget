# Il sito su Cloudflare (al posto di Vercel)

> Perché: Vercel gratuito non dà il contratto sui dati (DPA, art. 28 GDPR),
> Cloudflare sì, anche gratis. Il sito diventa un insieme di file già pronti
> (`npm run build:site`) più un piccolo programma che li serve
> (`worker/index.mjs`). Nessuna chiave segreta su Cloudflare: l'eliminazione
> dell'account la fa il database.
>
> Ultimo aggiornamento: **4 ottobre 2026**

Passi in ordine. Quelli con 👤 li fai tu (account e chiavi sono tuoi), quelli
con 🤖 li fa Claude.

## A. Subito, mentre il sito è ancora su Vercel

1. 👤 **Supabase → Authentication → URL Configuration**
   - **Site URL**: `https://budgetbase.it`
   - **Redirect URLs**: aggiungi `https://budgetbase.it/login/confirmed` e
     `https://budgetbase.it/login/reset` (quelle di `vercel.app` lasciale per
     ora: servono alle email già partite).
2. 👤 **Supabase → Authentication → Emails → Templates → «Confirm sign up»**:
   nei **due** punti dove c'è `https://budget-sooty-theta.vercel.app/login/confirmed`
   metti `https://budgetbase.it/login/confirmed` (il resto uguale). Il testo
   completo aggiornato è in `docs/supabase-email-setup.md` § 2.

budgetbase.it oggi è già servito da Vercel con le stesse pagine: questi
cambi funzionano da subito.

## B. Cloudflare (10 minuti)

1. 👤 Entra in **dash.cloudflare.com** (account gratuito).
2. 👤 **Chiave per GitHub**: in alto a destra l'icona del profilo →
   **Profile** → **API Tokens** → **Create Token** → modello **«Edit
   Cloudflare Workers»** → *Use template*.
   - *Account Resources*: Include → il tuo account.
   - *Zone Resources*: Include → **All zones**.
   - **Continue to summary** → **Create Token** → copia il token col
     pulsante di copia accanto (si vede una volta sola): è **una sola riga**
     di una quarantina di lettere e numeri. Non copiare il comando `curl` di
     prova che Cloudflare mostra sotto, né la parola `Bearer`.
3. 👤 **GitHub** → repository `Hahacactus/Budget` → **Settings** → **Secrets
   and variables** → **Actions** → **New repository secret**, due volte:
   - Nome `CLOUDFLARE_API_TOKEN`, valore: il token del punto 2.
   - Nome `CLOUDFLARE_ACCOUNT_ID`, valore: l'**Account ID** (Cloudflare →
     **Workers & Pages**, colonna a destra; oppure il codice lungo
     nell'indirizzo della dashboard, subito dopo `dash.cloudflare.com/`).
4. 👤 **Aggiungi il dominio**: menu a sinistra **Domains** → **Overview** →
   pulsante **Onboard a domain** (link diretto:
   `https://dash.cloudflare.com/?to=/:account/domains/overview`). Scrivi
   `budgetbase.it` (senza `www` né `https://`), lascia **Quick scan for DNS
   records** → **Continue** → scegli il piano **Free** (in fondo alla
   pagina, 0 $) → **Continue**. Se il menu non ha «Domains», il pulsante è
   **+ Add** in alto → **Connect a domain**.
5. 👤 Controlla che l'elenco dei record contenga questi (aggiungi a mano quelli
   che mancano) e che **tutti** abbiano la nuvola **grigia** («DNS only»): con
   quella arancione Cloudflare si metterebbe davanti a Vercel e il sito
   potrebbe finire in un giro di rimandi.

   | Tipo | Nome | Contenuto |
   |---|---|---|
   | A | `budgetbase.it` | `76.76.21.21` |
   | CNAME | `www` | `cname.vercel-dns.com` |
   | MX | `budgetbase.it` | `mx1.mail.ovh.net` priorità 1 |
   | MX | `budgetbase.it` | `mx2.mail.ovh.net` priorità 5 |
   | MX | `budgetbase.it` | `mx3.mail.ovh.net` priorità 100 |
   | TXT | `budgetbase.it` | `v=spf1 include:mx.ovh.com -all` |
   | TXT | `budgetbase.it` | `google-site-verification=Q8kRv0NM3ekhLk7ImRziK7_3IOb5pD69xSc0FTMpazI` |
   | MX | `send` | `feedback-smtp.eu-west-1.amazonses.com` priorità 10 |
   | TXT | `send` | `v=spf1 include:amazonses.com ~all` |
   | TXT | `resend._domainkey` | la chiave lunga `p=MIGf…` (copiala da Resend → Domains → budgetbase.it, o dalla zona OVH) |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` |

   Il record `ftp` si può togliere. I primi due li sostituisce Claude al
   passo D.
6. 👤 Cloudflare mostra **due nameserver** (tipo `xxx.ns.cloudflare.com`):
   tienili, servono al passo C.
7. Niente da spegnere a mano: il Worker manda `Cache-Control: no-transform`,
   e Cloudflare non modifica le pagine (non nasconde `support@budgetbase.it`,
   non aggiunge script di statistiche). Unico controllo: **Security →
   Settings**, **Bot Fight Mode** deve restare **Off** (lo è di partenza;
   acceso metterebbe un cookie).

## C. OVH (due momenti)

1. 👤 **Prima**: OVH → Domini → `budgetbase.it` → scheda **DNSSEC** →
   **disattiva**. Il DNSSEC firmato da OVH non vale più quando i DNS passano a
   Cloudflare: lasciato acceso, il dominio smetterebbe di funzionare. Si
   riaccende al passo D4 con la firma di Cloudflare: resta spento solo per il
   passaggio (tenerlo sempre acceso richiederebbe che OVH accettasse anche le
   chiavi di Cloudflare nella sua zona, e OVH non lo prevede).
2. 👤 **Aspetta che sparisca**: apri
   `https://dns.google/resolve?name=budgetbase.it&type=DS` — quando non c'è
   più la parola `"Answer"`, aspetta ancora **un'ora**.
3. 👤 **Poi**: scheda **Server DNS** → **Modifica i server DNS** → al posto di
   `dns111.ovh.net` e `ns111.ovh.net` i due nameserver di Cloudflare →
   **Applica**. Le email (inoltro di `support@`) restano su OVH: cambiano solo
   i server che rispondono.
4. 👤 Aspetta l'email di Cloudflare «budgetbase.it is now active» (da pochi
   minuti a qualche ora) e scrivi a Claude.

Durante l'attesa il sito resta su Vercel e funziona sempre: i record copiati
in Cloudflare puntano ancora lì.

## D. Il trasloco vero — ✅ fatto il 5 ottobre (manca solo il DNSSEC, punto 4)

1. 👤 In Cloudflare → DNS → Records: **elimina** l'`A budgetbase.it` e il
   `CNAME www` (i due di Vercel).
2. 🤖 Aggiunge a `wrangler.jsonc` i due domini e pubblica:
   ```jsonc
   "routes": [
     { "pattern": "budgetbase.it", "custom_domain": true },
     { "pattern": "www.budgetbase.it", "custom_domain": true }
   ],
   "workers_dev": false
   ```
3. 🤖 Controlla pagine, lingua, `www`, AASA, link delle email, blocco del
   download per Paese.
4. 👤 Cloudflare → **DNS → Settings → DNSSEC → Enable**: ti dà un record
   **DS**. OVH → `budgetbase.it` → **DNSSEC** → aggiungi quel DS (Key Tag,
   Algorithm 13, Digest type 2, Digest). Torna la protezione di prima.

## E. Dopo (🤖 + 👤)

- ✅ Privacy e registro: «Cloudflare, Inc.» al posto di Vercel (5 ottobre).
- 👤 **AI e motori di ricerca**: Cloudflare → `budgetbase.it` → **AI Crawl
  Control** (o Security → Settings → «Block AI bots»): deve essere **non
  bloccare**, altrimenti le AI non leggono il sito (`docs/google-e-ai.md`).
- 👤 Vercel → progetto `budget` → **Settings → Domains**: togli
  `budgetbase.it` e `www`. Poi **mettilo in pausa** (Settings → General →
  *Pause*), non cancellarlo: `budget-sooty-theta.vercel.app` resta così
  nostro e nessuno può riprenderlo. Le build vecchie dell'app lo usano ancora
  per eliminare l'account finché non arriva la nuova.
- 👤 Supabase → URL Configuration: togli le due Redirect URLs di `vercel.app`
  quando la nuova build è sugli store.

## Come funziona, in breve

- **Pubblicazione**: a ogni push su `main`, GitHub Actions (`Sito`) fa
  `npm run build:site` e `wrangler deploy`. Senza il token si ferma prima di
  pubblicare, senza errore.
- **Pagine**: ognuna esiste già in italiano (`/it/…`) e in inglese (`/en/…`);
  l'indirizzo resta `/privacy`, e il Worker sceglie la copia dal cookie della
  lingua o dal browser. `/` e `/en` sono la pagina principale.
- **Tutto il resto** (l'app sul web, `/login`, `/api/…`) porta a `/`.
- **App per Mac**: `/download/…`, non scaricabile dai Paesi dove l'app non è
  distribuita (`NO_DOWNLOAD` in `worker/index.mjs`).
- **Limiti gratuiti**: 100.000 richieste al giorno al Worker (i file di
  `_next/static` non contano), file fino a 25 MB.
