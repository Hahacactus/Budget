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
- **Ogni destinazione di rete sta nella privacy** (§ 2, 4, 5, 6): oggi Supabase,
  Vercel, Resend, Have I Been Pwned, jsDelivr (Tesseract), Google ML Kit
  (telemetria non disattivabile), OVH e Gmail per l'assistenza. Un servizio
  nuovo che l'app o il sito contattano va aggiunto lì e nel registro.

## Quando

Allinearli **senza aspettare che l'utente lo chieda**, e dirlo, se il lavoro
tocca: dati raccolti o dove finiscono, permessi, servizi terzi (hosting,
email, OCR, store), piattaforme nuove, funzioni che cambiano cosa si conserva.
Allineare anche il registro dei trattamenti.

## Come

- Correzione di forma o allineamento: basta aggiornare `LEGAL_UPDATED` (IT ed EN).
- 🔴 **Cambio importante** (dati raccolti o loro uso, classificazione per età,
  funzioni nuove, pubblicità, pagamenti): `SIGNIFICANT_UPDATE` con `id` nuovo e
  due frasi. Dove una legge USA lo chiede l'app mostra UNA volta l'avviso di
  sistema di Apple (`AgeGate` → `AgeRangePlugin.acknowledgeUpdate`).
- Scrivere solo cose vere alla lettera (es. «gli importi sono cifrati: nemmeno
  noi possiamo vederli»).

## Età e paesi

- Rating **4+**; Termini: 14 anni, **18 negli USA e in India** (DPDP). Niente
  minori, quindi niente consensi dei genitori.
- 🔴 Il 18+ dello store non esonera dal Texas (SB2420: ogni app verifica con i
  dati dello store). `AgeRangePlugin` + `native/age-gate.tsx`: solo store USA e
  solo se iOS risponde `declaredAgeRangeRequired`; errore di Apple = non blocca.
  Le leggi USA sugli store valgono solo per i **dispositivi mobili**: su Windows
  e Mac gli USA sono inclusi. Su Android: Play Age Signals, o USA esclusi.
- Paesi esclusi dappertutto: Cina continentale, Regno Unito (rappresentante art.
  27), Russia, Bielorussia, Turchia, Arabia Saudita, Vietnam, Indonesia e, fino al
  francese, Canada.
