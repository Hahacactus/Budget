---
name: funzioni
description: Regole delle funzioni di BudgetBase — saldo e card della dashboard, ricorrenti, memoria delle scansioni, notifiche, widget iOS e Siri, Apple Intelligence nella scansione, impostazioni, import dalla banca (nascosto), investimenti (nascosti), storico e previsione del saldo, versione per computer. Usala prima di modificare una di queste funzioni.
---

# Funzioni

## Saldo e dashboard

- 🔴 **Il saldo conta la DATA, non il flag «pianificato»**: entra tutto ciò che
  ha `date <= oggi`. `isRealized` resta per report, budget e categorie.
- 🔴 **Il saldo si calcola in UN posto: `getAccountBalance`** (dashboard, Conti,
  dettaglio, export). Il numero della dashboard **non dipende dall'anno scelto**:
  se «cambia da solo», si cerca un filtro di periodo.
- Card del saldo (scelta dall'utente): titolo = scope; saldo di oggi e netto
  dell'anno con la percentuale di risparmio, in fila da `md:`; mese e anno
  **sotto**; la riga «saldi iniziali · movimenti fino a oggi» solo da `md:`.
  **Mai** una nota sui futuri esclusi, **mai** una terza card «Saldo netto».

## Storico e previsione (`lib/analytics/balance-history.ts`)

- 🔴 L'ultimo punto vale quanto il saldo sulla card (stesso filtro), la serie
  finisce al mese corrente; la finestra si taglia alla FINE.
- 🔴 La previsione estrapola il **flusso mensile con la mediana**, non la linea
  del saldo; servono movimenti in 6 dei 12 mesi completi precedenti; 6 mesi
  tratteggiati, mai sulla sparkline.

## Ricorrenti

Sono una **regola** (`recurring_rules`): `materializeDue` crea solo le
occorrenze scadute, all'avvio, a ogni `refresh()` e alla modifica di una regola.
🔴 **Un'occorrenza `(series_id, date)` esiste una volta sola, anche in locale**
(nel cloud l'indice unico, in locale `bulkInsertTransactions` scarta le copie;
se scarta, `materializeDue` ricarica). Mai sulla via veloce `loadFast()`.
🔴 **Il motore ricrea ogni data che manca**: un'occorrenza eliminata o spostata
a un altro giorno va segnata in `skippedDates` della regola (`withSkippedDates`)
**prima** di toccare la riga: `skipOccurrences` nello store,
`skipSharedOccurrences` per i conti altrui. Una via nuova che elimina o cambia
la data di movimenti deve passare da lì, sennò il movimento «non si elimina».

## Memoria delle scansioni (`scan_memory`)

Una riga per impronta dell'esercente (`piva:…` / `name:…`). 🔴 **In lettura
vince la più RECENTE**, mai la prima (P.IVA prima del nome serve a capire CHI è,
non QUANDO si è scelto). Test: `scripts/test-scan-memory.ts`.

## Notifiche (`lib/notifications/plan.ts` decide, `notify.ts` esegue)

- **Tre sole**, non se ne aggiungono senza chiedere: riepilogo del mese il 1°
  alle 09:00; ricorrente il giorno prima alle 09:00 con nome e importo; budget
  all'80% e al 100% alle 20:00, una volta per mese e soglia.
- Testo congelato quando si programma. Id stabili (iOS ne tiene 64); si
  riprogramma anche al ritorno in primo piano.
- 🔴 **Il permesso si chiede in due punti soli**, mai al primo avvio:
  accendendo l'interruttore, e appena finito il tutorial
  (`enableNotificationsFromTour`, da `tour-provider.tsx`), dove la finestra di
  sistema compare da sola, senza uno schermo nostro davanti, e solo se il
  telefono non l'ha mai chiesta: chi rivede il tutorial non se le ritrova
  accese (scelte dell'utente del 7 ottobre e del 4 novembre; 4.5.4, 5.6.3). Un rifiuto si cambia dalle impostazioni del telefono.
- 🔴 `allowWhileIdle: true` su ogni programmazione (guardia in
  `test-notification-plan.sh`). Spente sul computer (`isDesktop()`).

## Widget iOS e Siri

- 🔴 **Il widget non sa decifrare**: legge una fotografia (`lib/widget/snapshot.ts`)
  lasciata nell'App Group all'ultima apertura, in chiaro, quindi il minimo;
  cancellata all'uscita. App Group `group.app.iVault` in **due** `.entitlements`
  (se manca dal profilo il widget resta vuoto senza errori).
- `reloadAllTimelines()` solo se cambia il contenuto; viste su PNG con
  `sh scripts/render-widgets.sh`.
- 🔴 Siri riconosce solo le frasi elencate, alla lettera, col nome dell'app in
  ognuna; le stringhe degli App Intent devono essere **letterali**;
  `.xcstrings` unico `App/Localizable.xcstrings`. `budgetbase://`: tre
  destinazioni di sola lettura.

## Apple Intelligence nella scansione

Modello sul telefono (iOS 26+, `ReceiptReader.swift`, metodi `ai*` di
`VisionOcrPlugin`). 🔴 **Solo nome del negozio e tipo di esercente, mai importo
né data**; **aggiunge, non scavalca** (`groundedAiName`); qualunque intoppo = la
lettura di sempre. Prima di toccare le istruzioni: `sh scripts/eval-receipt-ai.sh`.
⬜ Private Cloud Compute solo se iscriversi è semplice e gratis.

## Impostazioni

`components/settings/sections.tsx` è il **registro** unico (elenco, pagine,
ricerca): un'impostazione nuova è una riga lì. Una pagina per sezione sotto
`/settings/…`; telefono e tablet una pagina alla volta. Solo sul computer con
lo schermo grande la sezione si apre accanto all'elenco (`settings/layout.tsx`,
`.settings-split` in `globals.css`: `data-desktop` + container query 68rem, niente
JavaScript che misura). L'elenco sta nel layout (`settings-index.tsx`), non nella pagina. Ricerca in `lib/settings/search.ts`.
Sezioni solo telefono (`phoneOnly`) e sicurezza senza account nascoste sul computer.

## Nascoste (non cancellate) — `lib/features.ts`

- **Import dalla banca** (`BANK_IMPORT_ENABLED`): tornerà rifatto meglio.
  `lib/bank-csv.ts` riconosce il file da solo; 🔴 `dd/mm` contro `mm/dd` si
  decide su tutta la colonna; nessuna riga sparisce in silenzio; i preset non
  sono mai stati verificati su un export vero; in `bank-categorize.ts` quando non
  si capisce si lascia vuoto.
- **Investimenti** (`INVESTMENTS_ENABLED`, gemello in `seed-demo-account.mjs`):
  le fonti gratuite non permettono di ridistribuire. Per riaccenderli: fonte con
  licenza (es. dati ritardati di 15' di Deutsche Börse, cambi BCE), poi Privacy
  e Termini. Movimento di cassa collegato escluso da spese e budget
  (`isInvestmentCash`), incluso nel saldo.

## Computer (Tauri, `src-tauri/`, `lib/desktop.ts`)

Piattaforma Capacitor `desktop`: `isNative()` vero, plugin ufficiali in versione
web; `isDesktop()` spegne notifiche, widget, Siri, Face ID, password salvate.
Comandi Rust: `secret_set/get/delete`, `save_file`, `open_external` (solo
`https:`/`mailto:`). Il Mac si aggiorna da `public/download/mac/latest.json`
(solo macOS: su Windows aggiorna lo Store). Passi: `docs/windows-store-setup.md`,
`docs/mac-setup.md`.
