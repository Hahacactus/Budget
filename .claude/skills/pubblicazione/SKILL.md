---
name: pubblicazione
description: Pubblicare BudgetBase sugli store e sul sito — App Store (revisione, scheda, account demo), Google Play, Microsoft Store, Mac dal sito, dominio ed email con Resend, Cloudflare (sito) e Vercel. Usala quando si prepara una candidatura, si risponde ad Apple o Google, si pubblica un pacchetto per computer o si collega il dominio.
---

# Pubblicazione

## App Store

- Tutto ciò che va scritto nella scheda (testi, screenshot, credenziali demo,
  risposte ai moduli di privacy, età, conformità, DSA) sta in
  `docs/app-store-listing.md`. Build e TestFlight: `docs/come-fare-una-build.md`.
- Nome sullo store: `BudgetBase · Personal Budget` / `· Budget personale`. **Un
  solo record app per nome**: mai crearne un secondo «per riprovare».
- Account demo: `node scripts/seed-demo-account.mjs` (`--en`, `--delete`).
- Stato DSA «non operatore» (app gratis) dall'Account Holder, sennò l'app sparisce
  dai 27 store dell'UE.
- Non spuntare «Larger Text» nelle funzioni di accessibilità (Apple vuole il
  200%, noi arriviamo al 135%).
- **Guideline 4.2** (guscio WebView): la risposta pronta elenca ciò che è nativo
  davvero — bundle offline, OCR con Apple Vision, Apple Intelligence sul
  telefono, widget, Siri, coda di sincronizzazione locale, Portachiavi.
- **Eliminazione dell'account** in app (Impostazioni → Zona pericolosa) più la
  pagina pubblica `/delete-account`: Apple la controlla.
- Sign in with Apple non serve finché non c'è un accesso social (ed è fermato).
- `ITSAppUsesNonExemptEncryption = false` è giusto finché la cifratura passa da
  WebCrypto.
- Storia della revisione di agosto (5.6, appello accolto): `git log` e la lettera
  del Board conservata dall'utente. 🔴 Mai ricandidare il binario del 28 luglio.

## Google Play

`docs/play-store-setup.md`: account (prima quello gratuito a distribuzione
limitata, poi a pagamento), chiave di release creata dall'utente, AAB, moduli,
test chiuso 12 tester × 14 giorni. Account intestato ad Alessio Filipetta come
quello Apple (anche Microsoft). Nome sviluppatore: «BudgetBase»; Play mostra
comunque nome legale, paese ed email dello sviluppatore. `targetSdk` da
ricontrollare ogni anno (scadenza 31 agosto). Età: Play Age Signals o USA esclusi.

## Computer

- Windows: `docs/windows-store-setup.md` (Partner Center, variabili
  `MSIX_*` su GitHub, workflow `windows.yml`, pacchetto `.msix`).
- Mac Intel: `docs/mac-setup.md` (Developer ID, notarizzazione, chiave degli
  aggiornamenti, workflow `mac.yml`). Pubblicare = `BudgetBase.dmg`,
  `BudgetBase.app.tar.gz` e `latest.json` in `public/download/mac/`, bottone per i
  Mac Intel in `/scarica`, push. Ogni versione nuova alza prima `version` in
  `src-tauri/tauri.conf.json`. 🔴 Mai pubblicare un pacchetto di prova (senza
  segreti: non firmato e con chiave degli aggiornamenti usa e getta).

## Dominio ed email (in sospeso, lato utente)

- `budgetbase.it` comprato su OVH con **i DNS di OVH** e il loro DNSSEC (incluso,
  un interruttore). Niente Cloudflare: con DNS esterni OVH non accetta le chiavi
  DNSSEC sui `.it`.
- 🔴 **I DNS si controllano via DoH**, non con `dig`: la rete dell'utente
  intercetta la porta 53 e risponde da una cache vecchia anche a
  `dig @1.1.1.1` o ai server di OVH. `curl -s
  'https://dns.google/resolve?name=budgetbase.it&type=A'` (`type=DS` per il
  DNSSEC: `"AD": true`).
- Record nella zona OVH: `A @ 76.76.21.21` e `CNAME www cname.vercel-dns.com.`
  (Vercel, dominio già nel progetto `budget`); per Resend (dominio già creato,
  eu-west-1, tracciamenti spenti) i record li mostra `get-domain` dell'MCP Resend
  o la dashboard, più `TXT _dmarc "v=DMARC1; p=none;"`. La casella Zimbra di OVH usa gli MX della radice,
  Resend un sottodominio: convivono.
- Email: **Resend** col dominio (SPF, DKIM, DMARC), poi SMTP personalizzato in
  Supabase e **conferma email riaccesa**. Resend gratis: 100 email/giorno,
  3.000/mese.
- Contatto **`support@budgetbase.it`**: inoltro OVH (senza copia) verso la Gmail
  dell'utente, che risponde come alias via `smtp.resend.com:465`, utente
  `resend`, chiave API «Sending access» creata dall'utente. Va nelle schede
  degli store; nei testi sta in `LEGAL_EMAIL`.
- Dal 4 ottobre l'app usa solo `budgetbase.it` (entitlements, `REMOTE_BASE`,
  aggiornamenti del Mac); `vercel.app` resta per le build vecchie.

## Sito e ricerca (Google, Bing, Brave, AI)

- Indirizzo ufficiale **`https://budgetbase.it`**: `www` ci rimanda (308); il
  vecchio `budget-sooty-theta.vercel.app` ha il canonical verso budgetbase.it
  (`metadataBase` nel layout pubblico).
- Pagine pubbliche in `(public)/[lang]/`, già pronte per lingua: l'indirizzo
  resta senza lingua e la copia la sceglie `pickPublicLocale` (cookie, poi
  browser) nel Worker. `/` e `/en` sono la pagina principale,
  hreflang fra le due; `/scarica` rimanda a `/`.
- `public/sitemap.xml` (a mano: aggiornarla se nasce una pagina pubblica),
  `robots.txt` con la riga Sitemap, chiave IndexNow `public/<chiave>.txt`.
- Dati strutturati (WebSite, Organization, SoftwareApplication) e domande
  frequenti in `scarica/page.tsx`. Profili ufficiali in `(public)/social.ts`
  (piè di pagina + `sameAs`; oggi Instagram `@budgetbase26`); i link degli store
  in `installUrl` quando esistono.
- Dopo un cambio importante del sito: avviso IndexNow
  (`POST https://api.indexnow.org/indexnow` con host, key, keyLocation, urlList).
- Passi dell'utente (Search Console, Bing, store, profili): `docs/google-e-ai.md`.

## Cloudflare (al posto di Vercel)

Passi e stato in `docs/cloudflare.md`. Worker `budgetbase` (`wrangler.jsonc`,
`worker/index.mjs`) con i file di `npm run build:site` (`.site-out/`); pubblica
GitHub Actions «Sito» a ogni push su `main` (segreti `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`). Prova in locale: `npm run build:site` e
`npx wrangler@4 dev`.
- Le regole del sito (pagine aperte, lingua, `www`/`http`, blocco download)
  stanno solo in `worker/index.mjs`.
- 🔴 Piano gratuito: 10 ms di CPU per richiesta. Il Worker non calcola pagine,
  serve file: mai rendering lato server lì dentro.
- Header di sicurezza in `security-headers.mjs`, l'unico posto.

## Vercel (in pausa)

Progetto `budget`, team `hahacactus-projects`: **in pausa** dal 5 ottobre, non
cancellato (il nome `budget-sooty-theta` resterebbe libero per altri, e le
build vecchie lo usano come dominio delle password).
Si elimina quando le build TestFlight con `vercel.app` sono scadute (90
giorni); passi e dati residui in `docs/registro-trattamenti.md` («Dismissione
di Vercel»). Le sue variabili d'ambiente (anche la chiave segreta di Supabase)
vanno tolte subito.
