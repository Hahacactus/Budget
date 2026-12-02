---
name: test
description: I test di BudgetBase (fixture Node senza framework, in `scripts/`) — quale lanciare per ogni area del codice e come si scrive un test nuovo. Usala dopo aver toccato logica non banale, prima di consegnare.
---

# Test

Nessun framework: script in `scripts/`, eseguiti con Node (`--experimental-strip-types`)
o con `sh`/`bash` (compilano i moduli veri in una cartella `.tmp-*`, ignorata da git).
Un test nuovo segue lo stesso stile: poche asserzioni che falliscono se la logica
si rompe, sul modulo reale.

Sempre, prima del push: `node_modules/.bin/tsc --noEmit -p .` e `npm run build`
(lint compreso).

| Area toccata | Test |
|---|---|
| cifratura (nucleo) | `node --experimental-strip-types scripts/test-crypto.ts` |
| chiavi, sessione | `sh scripts/test-crypto-session.sh` |
| quali campi si cifrano | `sh scripts/test-crypto-rows.sh` |
| quale chiave apre quale riga | `sh scripts/test-key-ring.sh` |
| migrazione E2EE (4482 righe) | `sh scripts/test-migrate-e2ee.sh` |
| cambio password | `sh scripts/test-password-change.sh` |
| spostare righe fra conti | `sh scripts/test-move-account.sh` |
| gruppi: chiavi, errori, nomi, etichette | `sh scripts/test-group-crypto.sh`, `test-group-errors.sh`, `test-shared-names.sh`, `test-label-publish.sh` |
| nomi utente | `sh scripts/test-username.sh` |
| modalità senza account | `node --experimental-strip-types scripts/test-storage-mode.ts` |
| errori di accesso | `sh scripts/test-auth-errors.sh` |
| password compromesse | `node --experimental-strip-types scripts/test-pwned-password.ts` |
| finestra del movimento (larghezza, «+», importo) | `npm run build:native` poi `node scripts/test-tx-dialog.mjs` |
| ricorrenti | `node --experimental-strip-types scripts/test-recurrence.ts`, `bash scripts/test-recurring-rules.sh`, `sh scripts/test-recurring-materialize.sh` |
| date e fusi orari | `bash scripts/test-date-helpers.sh` |
| saldo e storico | `sh scripts/test-balance-history.sh` |
| budget contro speso (report, widget, notifiche) | `sh scripts/test-budget-tree.sh` |
| spese per categoria (torte) | `sh scripts/test-category-breakdown.sh` |
| assi dei grafici | `sh scripts/test-axis-tick.sh` |
| notifiche | `sh scripts/test-notification-plan.sh` |
| widget iOS | `sh scripts/test-widget-snapshot.sh`, `sh scripts/render-widgets.sh` (PNG da guardare) |
| OCR scontrini | `node --experimental-strip-types scripts/test-ocr-parse.ts` |
| memoria scansioni | `node --experimental-strip-types scripts/test-scan-memory.ts` |
| Apple Intelligence (Mac con AI) | `sh scripts/eval-receipt-ai.sh` |
| import Excel | `node --experimental-strip-types scripts/test-import-amount.ts` |
| import dalla banca | `sh scripts/test-bank-csv.sh`, `sh scripts/test-bank-categorize.sh` |
| ricerca impostazioni | `sh scripts/test-settings-search.sh` |
| colore del conto | `sh scripts/test-account-theme.sh` |
| tutorial | `node --experimental-strip-types scripts/test-onboarding-steps.ts` |
| prezzi (investimenti) | `node --experimental-strip-types scripts/test-search-price.ts` |

Interfaccia: skill `prove-browser`. Screenshot degli store:
`node scripts/store-screenshots.mjs` dopo `npm run build:native`. Account demo per
la revisione: `node scripts/seed-demo-account.mjs` (`--en`, `--delete`).
