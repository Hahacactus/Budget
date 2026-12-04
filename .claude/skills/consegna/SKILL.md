---
name: consegna
description: Chiusura di ogni lavoro su BudgetBase — righe di build da dire all'utente (Xcode/iPhone, TestFlight, Android, computer, sito), aggiornamento di CLAUDE.md (aggiungere E togliere), docs, testi legali, commit e push. Usala prima di dire che un lavoro è finito, e quando un hook di fine turno segnala qualcosa.
---

# Chiudere un lavoro

Due hook di fine turno (`.claude/settings.json`, agente Sonnet) controllano i
punti 1 e 2: se bloccano, il loro motivo dice cosa manca.

## 1. Righe di build nel messaggio finale

Sempre, anche quando la risposta è «no» (chiesto dall'utente l'11 agosto).
Si decide dai file toccati nel turno:

| Toccato | Xcode / iPhone | TestFlight | Android | Computer | Sito |
|---|---|---|---|---|---|
| `src/` (app) | sì | sì se si vede o si sente | sì | sì, da GitHub Actions | sì, col push |
| `src/app/(public)`, `worker/`, `wrangler.jsonc` | no | no | no | no | sì, col push |
| `ios/` | sì | sì se si vede | no | no | no |
| `android/` | no | no | sì | no | no |
| `src-tauri/`, `.github/workflows/` | no | no | no | sì | no |
| solo docs, `CLAUDE.md`, `.claude/`, `scripts/`, SQL | no | no | no | no | no |

Formato, righe secche:

- **Xcode / iPhone**: sempre questo blocco, così com'è (scelta dell'utente:
  lo incolla nel Terminale e fa tutto in uno, `cd` compreso; il percorso del
  Desktop è un collegamento alla cartella del progetto), poi Run o Archive:

  ```bash
  cd /Users/lollo/Desktop/Budget_Famiglia
  npm run build:native && npx cap sync ios
  ```

  ⚠️ `xcodebuild` da solo non copia il bundle web: si prova il JavaScript
  vecchio.
- **TestFlight**: passi in `docs/come-fare-una-build.md`. 🔴 Numero di build
  cambiato in **DUE target** (App e BudgetWidget), sennò ITMS-90473. Verifica:
  `grep CURRENT_PROJECT_VERSION ios/App/App.xcodeproj/project.pbxproj`.
- **Android**: `npm run apk` (lascia `.apk` + `.apk.zip` sul Desktop).
- **Computer**: GitHub → Actions → Windows / Mac → Run workflow.
- **Sito**: GitHub Actions («Sito») lo pubblica su Cloudflare al push su `main`.

Un turno senza modifiche ai file chiude con «Build: no».

## 2. CLAUDE.md

È ciò che serve per ripartire dopo un `/clear`, non un diario.

- **Togliere** ciò che il lavoro ha reso falso, superato o finito. Un lavoro
  finito diventa una riga o sparisce; di un difetto chiuso resta la regola che
  insegna, in poche righe.
- **Aggiungere** solo stati, decisioni dell'utente e trappole **verificate**
  che chi riparte da zero deve sapere.
- Sostituire la riga vecchia, mai accumulare. La cronologia sta in `git log`.
- Il **come si fa** va in una skill (`.claude/skills/`), non in CLAUDE.md.
- **Tetto: 600 righe** (`wc -l CLAUDE.md`). Arrivati lì si snellisce prima di
  aggiungere.

## 3. Docs, legali, memoria

- `docs/*`: stessa regola, niente cronologia.
- Testi legali: se il lavoro tocca dati, permessi o servizi terzi, allinearli
  **senza aspettare che l'utente lo chieda**, e dirlo (skill `testi-legali`).

## 4. Commit e push

- Solo quando l'utente lo chiede (o quando serve per far girare GitHub Actions
  in un lavoro che l'utente ha chiesto).
- Prima del push: `node_modules/.bin/tsc --noEmit -p .` + `npm run build` (il
  lint è un gate: se fallisce Vercel non pubblica).
- Messaggio: l'effetto per l'utente, in italiano, non il file toccato.
