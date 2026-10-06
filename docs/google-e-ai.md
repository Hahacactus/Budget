# Farsi trovare su Google e nelle AI

Obiettivo: chi cerca «budgetbase» trova per primo **budgetbase.it**, anche nel
riassunto AI di Google (Gemini), in ChatGPT e in Claude.

Da dove leggono:
- **Google, riassunto AI e Gemini**: l'indice di Google;
- **ChatGPT, Copilot, DuckDuckGo**: Bing;
- **Claude**: Brave.

Il nome è usato anche da altri (budgetbase.eu, budgetbase.org, thebudgetbase.com,
budgetbase.app chiuso): si vince essendo il BudgetBase più presente e citato.

## 1. OVH (una volta)

- Scheda **Reindirizzamento**: cancellare il rimando di budgetbase.it verso www.
- DNS e DNSSEC non stanno più su OVH: dal 5 ottobre li gestisce Cloudflare
  (`docs/cloudflare.md`).

## 2. Google Search Console (search.google.com/search-console)

1. Aggiungi proprietà → **Dominio** → `budgetbase.it`.
2. Google dà un record `TXT` (`google-site-verification=…`): su OVH, Zona DNS →
   record TXT con sottodominio vuoto e quel valore. Poi «Verifica» (se non
   passa subito, riprova dopo un'ora).
3. **Sitemap** → `https://budgetbase.it/sitemap.xml` → Invia.
4. **Controllo URL** → `https://budgetbase.it/` → «Richiedi indicizzazione»; poi
   lo stesso per `https://budgetbase.it/en`.

## 3. Bing Webmaster Tools (bing.com/webmasters)

Accedi → **Importa da Google Search Console** → conferma. Fatto: sitemap e sito
passano a Bing (quindi a ChatGPT e Copilot).

## 4. Schede degli store

App Store Connect, Google Play e Microsoft Store: sito, supporto e marketing
`https://budgetbase.it`, privacy `https://budgetbase.it/privacy`, eliminazione
`https://budgetbase.it/delete-account` (dettagli nelle guide degli store).

## 5. Profili col nome BudgetBase

Instagram, TikTok, X, LinkedIn (pagina aziendale), YouTube, Reddit: stesso nome,
link a budgetbase.it. Quando esistono, Claude li aggiunge ai dati strutturati del
sito (`sameAs`).

## 6. Dopo l'uscita sugli store

- Product Hunt; AlternativeTo (come alternativa a YNAB, Spendee, Wallet).
- Post veri, non pubblicità, su r/ItaliaPersonalFinance, r/iosapps,
  r/androidapps, rispettando le regole di ognuno.
- Scrivere ai siti italiani di tecnologia per entrare negli articoli «migliori
  app per gestire le spese»: sono le fonti che le AI citano di più.
- Chiedere una recensione a chi usa l'app.
- Più avanti, con articoli indipendenti che ne parlano: una voce su Wikidata.

## Cosa aspettarsi

- Google indicizza un dominio nuovo in giorni o poche settimane; si controlla
  in Search Console → Rendimento, cercando la query «budgetbase».
- Il riassunto AI e Gemini seguono Google; ChatGPT segue Bing; Claude segue Brave.
- Le AI che rispondono senza cercare online impareranno l'app solo nelle
  versioni future: mesi.
