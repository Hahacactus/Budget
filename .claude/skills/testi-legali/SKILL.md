---
name: testi-legali
description: Privacy, Cookie, Termini e registro dei trattamenti di BudgetBase — dove stanno, quando vanno aggiornati, data e avviso di cambio importante, età minima. Usala quando un lavoro tocca dati raccolti, permessi, servizi terzi, piattaforme o store, e prima di cambiare un testo legale.
---

# Testi legali

## Dove stanno

- `src/components/legal/privacy-body.tsx`, `cookie-body.tsx`, `terms-body.tsx`:
  IT ed EN nello stesso file. Si aprono **dentro l'app** (`legal-modal.tsx`, e
  nelle Impostazioni), non su un URL esterno; il sito li mostra in `/privacy`,
  `/cookie`, `/termini`.
- `src/components/legal/legal-meta.ts`: `LEGAL_UPDATED` (data mostrata),
  `SIGNIFICANT_UPDATE`, `LEGAL_PUBLISHER`.
- Testi di consenso: la riga sotto i bottoni del benvenuto
  (`onboarding.welcome.consent*` nei dizionari).
- `docs/registro-trattamenti.md`: registro art. 30 GDPR e delle violazioni.
- `BudgetBase-Policy-TXT/` (fuori da git, per l'utente, con una **seconda copia in
  `~/Desktop/BudgetBase-Policy-TXT/`**, che è quella che guarda: aggiornarle tutte e due): copia in testo semplice
  di privacy, termini, cookie ed eliminazione account, IT ed EN. **Va
  rigenerata a ogni modifica dei testi**: `npm run build`, `next start`, si
  scarica ogni pagina con il cookie `fv-locale=it|en` e si estrae l'`<article>`
  (titoli e paragrafi separati da una riga vuota, voci con «- », tabelle con
  «| »); data in `LEGGIMI.txt`.

- **Licenze open source**: `public/licenses.txt`, generato da
  `scripts/build-licenses.mjs` (dipendenze npm di produzione + elenco a mano di
  font, modelli OCR, ML Kit, AndroidX, Rust; testo OFL in `scripts/OFL-1.1.txt`),
  mostrato in Impostazioni › Info e legale › Licenze open source. Rilanciarlo
  quando cambiano le dipendenze o i componenti nativi.
- **Ogni destinazione di rete sta nella privacy** (§ 2, 4, 5, 6) **col suo
  ruolo**: responsabili ex art. 28 solo con un DPA che copre il piano usato
  (Supabase, Resend, OVH, Cloudflare per il sito); Vercel senza (Hobby), solo
  per il vecchio indirizzo finché non va in pausa; titolari autonomi (HIBP, jsDelivr, ML Kit, store); Gmail
  consumer per l'assistenza. Un servizio nuovo va aggiunto lì e nella matrice
  del registro (§ E). Mai «nessun dato lascia il dispositivo» in assoluto.
- **Procedure** (segnalazioni entro 24 ore, richieste degli interessati,
  violazioni, pulizie mensili): `docs/procedure-privacy.md`.
- **Revisione legale esterna** (3 ottobre 2026): `BudgetBase-Policy-TXT/
  seguito-revisione.md` dice cosa è fatto e cosa è aperto; l'accordo
  Lorenzo/Alessio è `accordo-distribuzione.md`.

## Quando

Allinearli **senza aspettare che l'utente lo chieda**, e dirlo, se il lavoro
tocca: dati raccolti o dove finiscono, permessi, servizi terzi (hosting,
email, OCR, store), piattaforme nuove, funzioni che cambiano cosa si conserva.
Allineare anche il registro dei trattamenti.

## Come

- Correzione di forma o allineamento: basta aggiornare `LEGAL_UPDATED` (IT ed EN).
- 🔴 **Cambio sostanziale dei Termini** (diritti, obblighi, responsabilità,
  età): `TERMS_VERSION` nuova in `legal-meta.ts`. Ogni account se li vede
  riproporre una volta (`TermsGate` in `terms-consent.tsx`) e la riga va in
  `terms_acceptances` (sola aggiunta; alla registrazione la scrive il trigger
  `fv_record_signup_terms` dai metadati di `signUp`). I numeri delle clausole
  del § 16 sono gemelli della frase `legal.clauses` nei dizionari.
- 🔴 **Cambio importante** (dati raccolti o loro uso, classificazione per età,
  funzioni nuove, pubblicità, pagamenti): `SIGNIFICANT_UPDATE` con `id` nuovo e
  due frasi. Dove una legge USA lo chiede l'app mostra UNA volta l'avviso di
  sistema di Apple (`AgeGate` → `AgeRangePlugin.acknowledgeUpdate`).
- Scrivere solo cose vere alla lettera (es. «gli importi sono cifrati: nemmeno
  noi possiamo vederli»).

## Età e paesi

- **18 anni ovunque** (3 ottobre 2026, su parere legale: i 14 anni dell'art.
  2-quinquies valgono per il consenso privacy, non per firmare un contratto).
  Casella nella registrazione; rating App Store **18+ con override**, Google
  Play solo adulti. Niente minori, quindi niente consensi dei genitori.
- **ML Kit su Android solo col consenso** (art. 122: il codice per
  installazione serve alle statistiche di Google, non alla lettura): domanda
  alla prima scansione (`askChoice`), scelta in `familyvault.scan.mlkit`,
  interruttore in Impostazioni › Scansione; `MlKitInitProvider` tolto dal
  manifest e `MlKit.initialize` nel plugin.
- 🔴 Il 18+ dello store non esonera dal Texas (SB2420: ogni app verifica con i
  dati dello store). `AgeRangePlugin` + `native/age-gate.tsx`: solo store USA e
  solo se iOS risponde `declaredAgeRangeRequired`; errore di Apple = non blocca.
  Le leggi USA sugli store valgono solo per i **dispositivi mobili**: su Windows
  e Mac gli USA sono inclusi. Su Android: Play Age Signals, o USA esclusi.
- Paesi esclusi dappertutto: Cina continentale, Regno Unito (rappresentante art.
  27), Russia, Bielorussia, Turchia, Arabia Saudita, Vietnam, Indonesia e, fino al
  francese, Canada.
