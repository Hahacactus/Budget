# Fase 4 — Tutorial & Onboarding — Design

> Spec della Fase 4 della roadmap "app completa e pubblicata". Prerequisiti:
> Fasi 1–3 chiuse (investimenti, scansione, collegamenti famiglia). Approvata
> dall'utente il 2026-07-06 (brainstorming). Il piano esecutivo verrà scritto
> con la skill writing-plans dopo la revisione di questa spec.

## 1. Obiettivo

Un utente che apre iVault per la prima volta deve: (a) capire cos'è l'app e
accettare termini/cookie prima di entrare; (b) essere guidato **facendo davvero**
le azioni fondamentali (aggiungere un movimento, capire conti e categorie/fornitori,
provare la scansione); (c) ricevere, nelle altre pagine, un suggerimento breve la
prima volta che le apre. Tutto in IT/EN, tutto rifacibile dalle Impostazioni.

## 2. Decisioni fissate (dal brainstorming)

1. **Benvenuto (2-3 slide + accettazione termini/cookie + invito a registrarsi):
   SOLO app nativa**, primo avvio, una volta sola. Il web tiene la landing
   `/scarica` esistente (nessuna modifica al sito pubblico).
2. **Tutorial al primo accesso: interattivo e OBBLIGATORIO** (web + nativo), non
   saltabile passo-per-passo, **riprende** se l'app si chiude a metà. Con un'unica
   **uscita di sicurezza discreta** ("Esci dal tutorial") per non intrappolare mai
   nessuno, e ripetibile dalle Impostazioni.
3. **Ordine dei 4 passi**: Conti → Categorie & fornitori → Aggiungi il primo
   movimento → Scansiona.
4. **Passo Scansione = "mostra + prova ora o salta"**: gli altri 3 passi sono
   obbligatori-interattivi (si avanzano solo compiendo l'azione reale); il passo
   scansione mostra la funzione e offre "Prova ora" / "Salta questo passo".
5. **Suggerimenti sulle altre pagine = solo tip automatico la prima volta**
   (poi mai più; reimpostabili dalle Impostazioni).
6. **Implementazione = coach-mark custom** (non una libreria): overlay che oscura
   lo sfondo, evidenzia l'elemento target, mostra il fumetto con l'istruzione, e
   avanza solo quando l'azione richiesta è completata. Motivazione: il requisito
   "deve completare l'azione", lo stile coerente con l'app e l'i18n IT/EN non sono
   coperti bene dalle librerie (driver.js ecc.).

## 3. Architettura

Quattro sottosistemi indipendenti + i loro flag di stato. Ognuno è isolabile e
comprensibile da solo.

```
src/lib/onboarding/
  flags.ts   — storage dei flag (Capacitor Preferences nel nativo, localStorage
               sul web); chiavi per-utente dove serve. API async. Web-safe.
  steps.ts   — modello dati PURO del tour: tipo TourStep, registro TOUR_STEPS,
               funzioni pure nextStepId()/initialStepId(), event-bus azioni.
src/components/onboarding/
  welcome-gate.tsx    — gate SOLO-nativo del benvenuto (usato in /login)
  welcome-slides.tsx  — le 2-3 slide + accettazione termini/cookie + CTA
  tour-provider.tsx    — Context + macchina a stati del tour + persistenza + trigger
  coach-mark.tsx       — overlay spotlight + fumetto (presentazione pura)
  page-tip.tsx         — suggerimento "prima visita" per singola pagina
  tutorial-setting.tsx — sezione Impostazioni (rivedi tutorial / reimposta tip)
```

### 3.1 Flag di stato (`src/lib/onboarding/flags.ts`)

Segue il pattern di `app-lock.ts`/`native.ts`: `isNative()` decide il backend
(Preferences vs localStorage), tutte le funzioni sono async e no-op-safe. L'uid
si ricava dalla sessione supabase (come `prefKey()` in `app-lock.ts`).

| Flag | Chiave | Scope | Significato |
|---|---|---|---|
| Welcome visto | `fv.welcome.seen` | dispositivo | Le slide di benvenuto sono già state viste (pre-auth: non c'è ancora uid). |
| Consenso | `fv.welcome.consent` | dispositivo | JSON `{ acceptedAt: ISO, terms: "v1", cookie: "v1" }` registrato all'accettazione. |
| Tutorial completato | `fv.tutorial.completed.<uid>` | utente | Il tour forzato è finito (o saltato via uscita). |
| Passo corrente | `fv.tutorial.step.<uid>` | utente | Id del passo in corso, per la ripresa. Assente = mai iniziato o completato. |
| Tip pagina visti | `fv.pagetips.<uid>` | utente | JSON: set di pageKey già mostrati (`["budget","reports",…]`). |

Funzioni esportate (async): `getWelcomeSeen()/setWelcomeSeen()`,
`recordConsent(versions)`, `getTutorialState()` → `{ completed, step }`,
`setTutorialStep(id|null)`, `setTutorialCompleted()`, `resetTutorial()`,
`getSeenTips()`, `markTipSeen(key)`, `resetTips()`. Il web usa localStorage per
tutte tranne welcome/consent, che restano rilevanti solo nel nativo.

### 3.2 Benvenuto nativo (`welcome-gate.tsx` + `welcome-slides.tsx`)

- **Gate**: montato in cima a `src/app/login/page.tsx`. Su web o quando
  `welcome.seen` è già true → passthrough (rende solo `children`). Nel nativo al
  primo avvio (`isNative() && !welcome.seen`) → mostra `WelcomeSlides` come
  overlay a schermo intero (`fixed inset-0 z-50 bg-background`) SOPRA il login.
- **Slides**: 2-3 pannelli scorrevoli (swipe + puntini + "Avanti"). Contenuti
  (i18n): (1) "Tieni tutto sotto controllo" — spese, entrate, budget; (2)
  "Scansiona gli scontrini e investi" — OCR + investimenti; (3) "Condividi con la
  famiglia, in sicurezza" — gruppi + Face ID. L'ultima slide contiene:
  - checkbox **"Accetto i Termini e la Privacy & Cookie"** con link ai testi;
  - i pulsanti **"Crea account"** e **"Ho già un account / Accedi"**.
- **Accettazione**: il pulsante di proseguimento è abilitato solo con la checkbox
  spuntata. Al click → `recordConsent({terms:"v1",cookie:"v1"})` + `setWelcomeSeen()`
  → l'overlay si chiude e resta il login (con la tab giusta: signup/accedi).
- **Link legali nel nativo**: le pagine `(public)` (`/privacy`, `/cookie`,
  `/termini`) NON sono nel bundle nativo (`build:native` esclude `(public)`).
  Perciò i link aprono `${REMOTE_BASE}<path>` in browser esterno/in-app (via
  `@capacitor/browser` se presente, altrimenti `window.open`). Helper: `apiUrl()`
  non serve (non è /api); si usa direttamente `REMOTE_BASE` da `native.ts`.

### 3.3 Motore del tour forzato (`tour-provider.tsx` + `coach-mark.tsx` + `steps.ts`)

**Modello dati puro (`steps.ts`)** — testabile senza DOM:

```ts
export type TourAction = "tx-created";
export interface TourStep {
  id: "accounts" | "categories" | "transaction" | "scan";
  route: string;                 // pagina del passo (il provider ci naviga)
  target: string;                // valore di data-tour da evidenziare (CTA della pagina)
  titleKey: string; bodyKey: string;
  advance:
    | { on: "action"; action: TourAction } // avanza su azione reale (movimento creato)
    | { on: "manual" };                // avanza da pulsante ("Avanti" / "Prova ora")
}
export const TOUR_STEPS: TourStep[]; // nell'ordine deciso
export function initialStepId(state:{completed:boolean; step:string|null}): TourStep["id"] | null;
export function nextStepId(current: TourStep["id"]): TourStep["id"] | null; // null = fine
// event-bus minimale (window CustomEvent) per le azioni dell'app:
export function emitTourAction(a: TourAction): void;
export function onTourAction(cb:(a:TourAction)=>void): () => void;
```

I 4 passi (il provider **naviga automaticamente** alla `route` del passo attivo,
poi il coach-mark evidenzia la **CTA principale di quella pagina**):

| id | route | target (`data-tour`) | avanza quando | testo |
|---|---|---|---|---|
| accounts | `/accounts` | `page-accounts-add` | manuale ("Avanti") | "Questi sono i tuoi **Conti**: c'è già il Principale e da qui ne aggiungi altri." |
| categories | `/categories` | `page-categories-add` | manuale ("Avanti") | "Le **Categorie** organizzano le spese: ogni categoria può avere sotto-categorie e fornitori." |
| transaction | `/transactions` | `new-transaction` | `action:tx-created` | "Aggiungi il tuo **primo movimento**: importo, categoria, conto. Salva per continuare." |
| scan | `/scan` | `page-scan-cta` | manuale ("Prova ora" / "Salta") | "Puoi anche **scansionare uno scontrino**: compila tutto in automatico. Provala ora o salta." |

**Nota di design (correzione della decisione #1).** In fase di piano è emerso che
nel **nativo (mobile)** la navigazione vive in un **drawer chiuso** (`MobileDrawer`)
→ evidenziare le voci di menu non è affidabile. Perciò: il tour **naviga da sé**
alla pagina del passo (`router.push`) e ancora lo spotlight alla **CTA della
pagina** (sempre visibile), non alle voci di nav. L'unico passo **hard-gated da
un'azione reale** resta *Aggiungi movimento* (i passi Conti/Categorie sono
guidati-informativi con "Avanti": forzare la creazione di un conto/categoria
sporcherebbe i dati dell'utente).

**Provider** (`tour-provider.tsx`): montato nel layout `(main)` dentro
`LocaleProvider` (serve `useT`, `usePathname`, gli eventi dello store), avvolge il
contenuto e sovrappone il coach-mark. Responsabilità:
- **Avvio/ripresa**: quando lo store è caricato e l'uid è noto, legge
  `getTutorialState()`. Se `completed` → non fa nulla. Se `step` presente →
  riprende da quel passo. Se né completato né iniziato → **auto-start solo se
  l'utente sembra nuovo** (`store.transactions.length === 0`); altrimenti chiama
  `setTutorialCompleted()` in silenzio (evita di infastidire account veterani
  pre-feature). Nuovo utente reale = 0 movimenti → parte.
- **Stato**: `activeStep: TourStep | null`. `advance()` → salva `nextStepId` in
  Preferences e passa oltre; alla fine `setTutorialCompleted()` + `activeStep=null`.
  `exitTour()` (uscita di sicurezza) → `setTutorialCompleted()` + `activeStep=null`.
- **Navigazione automatica**: quando un passo diventa attivo, se `pathname !==
  step.route` il provider fa `router.push(step.route)` (`next/navigation`). Così
  il target (la CTA della pagina) è sempre presente, senza dipendere dal drawer
  del nativo.
- **Trigger di avanzamento**:
  - `action`: `onTourAction()`; quando arriva `tx-created` mentre il passo attivo
    è `transaction`, avanza.
  - `manual`: pulsante "Avanti" del fumetto (Conti/Categorie); per lo scan due
    pulsanti — "Prova ora" completa lasciando l'utente su `/scan` (la CTA torna
    cliccabile), "Salta questo passo" completa senza altro. Scan è l'ultimo passo
    → entrambi terminano il tour.

**Coach-mark (`coach-mark.tsx`)** — presentazione pura, props: `targetSelector`,
`title`, `body`, `footer` (nodi pulsante), `onExit`. Comportamento:
- Trova l'elemento con `document.querySelector('[data-tour="..."]')`, ne legge
  `getBoundingClientRect()` e disegna l'overlay con un "buco" sul target (SVG mask
  o 4 rettangoli semi-trasparenti attorno) + un fumetto posizionato vicino.
- **Solo il target è cliccabile**: overlay `pointer-events:auto` (blocca il resto),
  la zona-buco `pointer-events:none` (il tap passa al target). Così l'utente è
  guidato all'unica azione. L'uscita di sicurezza è un link "Esci" nel fumetto.
- **Ri-misura** su `resize`/`scroll` (rAF) e con un **retry** breve (l'elemento può
  montarsi dopo un cambio pagina): poll ~150ms × ~20 tentativi. Se il target non
  compare (rotta diversa), **fallback**: fumetto centrato con l'istruzione (niente
  spotlight) — il trigger `navigate` funziona comunque.
- **Z-index**: overlay `z-40`, fumetto `z-[45]` — **sotto** i Dialog/Popover Radix
  (`z-50`) così il dialog "Nuovo movimento" appare sopra e l'utente lo compila, e
  **sotto** `AppLockGate` (`z-100`) così un eventuale lock biometrico copre tutto.

**Emissione dell'azione `tx-created`**: nel punto di successo della creazione
movimento (submit di `TransactionForm` andato a buon fine, sia via store che via
scan) si chiama `emitTourAction("tx-created")`. Nessun accoppiamento col provider:
passa dall'event-bus `window`.

### 3.4 Suggerimenti per-pagina (`page-tip.tsx`)

- Componente `<PageTip pageKey="budget" titleKey="…" bodyKey="…" />` posto in cima
  alle pagine: budget, reports, investments, vendors, import, family.
- Al mount: se `pageKey ∉ getSeenTips()` **e** non c'è un tour attivo (per non
  sovrapporre), mostra un banner/callout dismissibile (stile card soft, icona
  info) con il testo. Al "Ho capito"/chiusura → `markTipSeen(pageKey)`.
- Reimpostabili in blocco da Impostazioni (`resetTips()`).

### 3.5 Sezione Impostazioni (`tutorial-setting.tsx`)

Nuova Card "Tutorial e suggerimenti" nella pagina Impostazioni (accanto ad
`AppLockSetting`): due azioni — **"Rivedi il tutorial"** (`resetTutorial()` +
avvia subito il tour) e **"Reimposta i suggerimenti"** (`resetTips()` + toast di
conferma). i18n via `useT`.

### 3.6 i18n

Nuove chiavi sotto `onboarding.*` in `src/lib/i18n/dictionaries.ts` (IT + EN):
titoli/corpo delle 3 slide, checkbox e CTA consenso, i 4 passi del tour
(title+body), i pulsanti ("Avanti", "Prova ora", "Salta questo passo", "Esci dal
tutorial", "Ho capito"), i testi dei tip per-pagina, le due voci di Impostazioni.

## 4. Flusso dati (macchine a stati)

**Benvenuto (nativo, primo avvio):**
```
avvio app → /login → WelcomeGate: welcome.seen?
  sì → login normale
  no → WelcomeSlides → (accetta termini + Crea account/Accedi)
       → recordConsent + setWelcomeSeen → login
```

**Tutorial forzato (primo accesso):**
```
(main) montato, store caricato, uid noto → getTutorialState()
  completed              → idle
  step presente          → resume(step)
  né l'uno né l'altro    → transactions.length===0 ? start(accounts) : setCompleted()
start → coach-mark su step → azione utente soddisfa advance → setStep(next)
  … → dopo 'scan' (manual) → setCompleted → idle
Esci (in qualsiasi passo) → setCompleted → idle
riavvio app a metà       → getTutorialState → resume(step)
```

**Tip per-pagina:**
```
apro pagina X → PageTip: X ∈ seenTips? sì→niente : (tour attivo? sì→niente : mostra) 
mostra → chiudo → markTipSeen(X)
```

## 5. Confini dei componenti

| Unità | Cosa fa | Dipende da |
|---|---|---|
| `flags.ts` | Persistenza flag onboarding, web-safe | Preferences, supabase (uid), native.ts |
| `steps.ts` | Modello puro del tour + event-bus | niente (puro) — window per il bus |
| `welcome-slides.tsx` | UI slide + consenso | flags, i18n, REMOTE_BASE |
| `welcome-gate.tsx` | Gating nativo del benvenuto | flags, native, welcome-slides |
| `coach-mark.tsx` | Overlay spotlight + fumetto (puro) | — (solo DOM del target) |
| `tour-provider.tsx` | Stato/trigger/persistenza tour | flags, steps, coach-mark, store, i18n, router |
| `page-tip.tsx` | Tip prima visita | flags, i18n |
| `tutorial-setting.tsx` | Voci Impostazioni | flags, tour-provider (avvio), i18n |

## 6. Gestione errori / casi limite

- **Target non trovato** (rotta non ancora montata): retry poll, poi fallback a
  fumetto centrato; il trigger `navigate` resta valido.
- **Utente veterano pre-feature** (ha già movimenti): niente tour (auto-completa in
  silenzio), niente nag. Può comunque lanciarlo da Impostazioni.
- **Web**: welcome è no-op (solo `/scarica`); il tour forzato e i tip funzionano.
- **Lock biometrico durante il tour**: `AppLockGate` (z-100) copre il coach-mark
  (z-40) — corretto: prima si sblocca, poi si continua.
- **Consenso già dato / reinstallo**: welcome è device-level → reinstallando l'app
  ricompare (Preferences resettate). Accettabile (è il primo avvio dell'installazione).
- **Cambio utente sullo stesso dispositivo**: i flag tutorial/tips sono per-uid →
  il nuovo utente ottiene il suo tour; il welcome (device-level) non si ripete.

## 7. Verifica (accettazione Fase 4)

Nessun framework di test nel progetto → si combinano fixture pure + prove manuali
(come per l'OCR).

1. **Tipi/build**: `tsc --noEmit` + `npm run build` + `npm run build:native` verdi.
2. **Fixture pure** (`steps.ts`): script che verifica `initialStepId` (completato→
   null, step salvato→quello, vuoto→accounts) e la catena `nextStepId`
   (accounts→categories→transaction→scan→null). Eseguito con `tsx`/node, come i
   test del parser OCR.
3. **Simulatore/dev**:
   - nuovo utente nativo → 3 slide → accetto termini → login;
   - dopo login → parte il tour: tocco Conti (avanza), tocco Categorie (avanza),
     aggiungo un movimento reale (avanza al salvataggio), scan mostra "Prova/Salta"
     (Salta → fine);
   - completamento persiste: riavvio l'app → nessun tutorial;
   - uccido l'app al passo 2 → riapro → riprende dal passo 2;
   - apro Budget/Report/Investimenti la prima volta → tip → chiudo → non ricompare;
   - Impostazioni → "Rivedi il tutorial" → riparte; "Reimposta i suggerimenti" → i
     tip ricompaiono.
4. **Web**: nessuna slide di benvenuto; tour + tip funzionano; `/scarica` invariata.

## 8. File toccati

Nuovi: `src/lib/onboarding/{flags.ts,steps.ts}`,
`src/components/onboarding/{welcome-gate,welcome-slides,tour-provider,coach-mark,page-tip,tutorial-setting}.tsx`,
`scripts/test-onboarding-steps.*` (fixture).
Modificati: `src/app/login/page.tsx` (WelcomeGate); `src/app/(main)/layout.tsx`
(TourProvider); le CTA delle pagine con `data-tour` — `accounts/page.tsx`
(`page-accounts-add`), `categories/page.tsx` (`page-categories-add`),
`transactions/page.tsx` (`new-transaction`), `scan/page.tsx` (`page-scan-cta`);
`src/lib/store.tsx` (emit `tx-created` dentro `addTransaction`, unico chokepoint
di creazione → copre dialog + scan); le pagine budget/reports/investments/
vendors/import/family (`<PageTip>`); `src/app/(main)/settings/page.tsx`
(`<TutorialSetting>`); `src/lib/i18n/dictionaries.ts` (chiavi `onboarding.*`);
`CLAUDE.md` (log §11 + mappa).

## 9. Fuori scope (YAGNI)

Gamification, percentuali di completamento, video, analytics di completamento,
A/B testing, tutorial di modifica dei movimenti condivisi, welcome sul web,
onboarding multi-ramo. La landing `/scarica` resta la porta d'ingresso web.
