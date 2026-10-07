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
  `TERMS_VERSION` (mostrata in cima ai Termini), `SIGNIFICANT_UPDATE`,
  `LEGAL_PUBLISHER`.
- Accettazione: `terms-consent.tsx`. Le due caselle (età + Termini; clausole
  1341-1342) alla registrazione e in `TermsGate`, che dal 6 ottobre vale
  **anche senza account** (salvata in `familyvault.terms.local`) e offre a chi
  rifiuta export ed eliminazione. Senza account le caselle stanno nella
  conferma di «Usa senza account» (`recordLocalTermsAcceptance`), così
  `TermsGate` non le richiede subito dopo. 🔴 Le due caselle **restano
  separate** e la seconda nomina le clausole: una sola casella non vale
  (Cass. ord. 20945/2026 dubita perfino del doppio clic). Il benvenuto (`onboarding.welcome.consent*`)
  non è un'accettazione: dice solo che i Termini verranno chiesti.
- `docs/termini-archivio/`: il testo di ogni `TERMS_VERSION` con SHA-256 (come
  si genera nel suo `LEGGIMI.md`).
- `docs/registro-trattamenti.md`: registro art. 30 GDPR e delle violazioni.
- `BudgetBase-Policy-TXT/` (fuori da git, per l'utente, con una **seconda copia in
  `~/Desktop/BudgetBase-Policy-TXT/`**, che è quella che guarda: aggiornarle tutte e due): copia in testo semplice
  di privacy, termini, cookie ed eliminazione account, IT ed EN. **Va
  rigenerata a ogni modifica dei testi**: `npm run build:site`, poi
  `python3 scripts/legal-txt.py .site-out/<it|en>/<pagina>.html <file.txt>`
  (oppure l'indirizzo del sito); data in `LEGGIMI.txt`.

- **Licenze open source**: `public/licenses.txt`, generato da
  `scripts/build-licenses.mjs` (dipendenze npm di produzione + elenco a mano di
  font, modelli OCR, ML Kit, AndroidX, Rust; testo OFL in `scripts/OFL-1.1.txt`),
  mostrato in Impostazioni › Info e legale › Licenze open source. Rilanciarlo
  quando cambiano le dipendenze o i componenti nativi.
- **Ogni destinazione di rete sta nella privacy** (§ 2, 4, 5, 6) **col suo
  ruolo**: responsabili ex art. 28 solo con un DPA che copre il piano usato
  (Supabase, Resend, OVH, Cloudflare per il sito); titolari autonomi (jsDelivr,
  ML Kit, store, Gmail consumer per l'assistenza); HIBP passa dal Worker del
  sito e non riceve dati personali. Un servizio nuovo va aggiunto lì e nella matrice
  del registro (§ E). Mai «nessun dato lascia il dispositivo» né «una sola copia» in assoluto:
BudgetBase non trasmette, ma esistono i backup di sistema (iCloud, computer).
Mai «nessun backup» per Supabase: fino a 7 copie giornaliere anche sul Free.
- **Procedure** (segnalazioni: «tempestivamente» nei Termini, 24 ore come
  obiettivo interno; richieste degli interessati,
  violazioni, pulizie mensili): `docs/procedure-privacy.md`.
- **Revisione legale esterna** (3 ottobre 2026, audit finale il 6):
  `BudgetBase-Policy-TXT/seguito-revisione.md` dice cosa è fatto e cosa è
  aperto. L'accordo Lorenzo/Alessio è **firmato** (non inviato al revisore):
  Alessio è l'Application Provider con le responsabilità che lo store gli dà.
  Le richieste privacy le gestisce lui (responsabile art. 28; addendum firmato il 7 ottobre,
  `addendum-richieste-privacy.md`); le email arrivano a Lorenzo che gliele gira;
  le operazioni sul database restano a Lorenzo. La sua casella è una Gmail
  personale: Google titolare autonomo, **non** sub-responsabile (Gmail consumer
  non ha DPA). Mai scrivere che Supabase garantisce un termine sui backup.
  Lingue di pari valore; nessun recapito postale per scelta del Titolare.

## Quando

Allinearli **senza aspettare che l'utente lo chieda**, e dirlo, se il lavoro
tocca: dati raccolti o dove finiscono, permessi, servizi terzi (hosting,
email, OCR, store), piattaforme nuove, funzioni che cambiano cosa si conserva.
Allineare anche il registro dei trattamenti.

## Come

- Correzione di forma o allineamento: basta aggiornare `LEGAL_UPDATED` (IT ed EN).
- 🔴 **Qualsiasi cambio dei Termini che non sia un refuso o un chiarimento**
  (Termini § 14): `TERMS_VERSION` nuova in `legal-meta.ts` e il testo in
  `docs/termini-archivio/`. Account e utenti senza account se li vedono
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
