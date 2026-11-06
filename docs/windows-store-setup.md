# App per Windows — Microsoft Store

> Stato (4 novembre 2026): **non avviata**. L'app compila ed è stata aperta
> da GitHub, ma accesso e chiavi non sono mai stati provati su un PC vero.
> Manca l'account sviluppatore. 🤖 = lo fa Claude · 👤 = lo fai tu.

È lo stesso codice di iPhone e Android dentro **Tauri** (`src-tauri/`). Lo
compila GitHub su una macchina Windows: sul Mac non serve installare niente.

## Perché lo Store e non il download dal sito

Un programma scaricato da internet senza firma digitale fa comparire l'avviso
«Windows ha protetto il PC», e la firma si paga (circa 10 $ al mese con il
servizio di Microsoft, di più con i certificati classici). Lo Store firma lui il
pacchetto, gratis, e lo aggiorna da sé. Dal sito si mette il link alla pagina
dello Store.

## Fase 1 — Account sviluppatore (una volta, gratis per i privati)

1. 👤 <https://storedeveloper.microsoft.com> → **Individual developer**
   (gratis dal settembre 2025). Serve un account Microsoft, intestato ad
   **Alessio Filipetta** come quello Apple, più documento e selfie per la
   verifica.
2. In **Partner Center** → **App e giochi** → **Nuovo prodotto** → **App MSIX o
   PWA** → nome **BudgetBase** (prenota il nome).
3. **Gestione prodotto → Identità del prodotto**: copia tre valori:
   - `Package/Identity/Name` (es. `12345Nome.BudgetBase`)
   - `Package/Identity/Publisher` (es. `CN=ABCD1234-…`)
   - `Package/Properties/PublisherDisplayName`

## Fase 2 — Dire a GitHub l'identità (una volta)

Su GitHub, repo `Budget` → **Settings → Secrets and variables → Actions →
scheda Variables** (non «Secrets»: questi valori non sono segreti, finiscono
scritti nel pacchetto) → **New repository variable** (non «environment»: il
workflow non usa ambienti), tre volte:

| Nome | Valore |
|---|---|
| `MSIX_NAME` | il `Package/Identity/Name` |
| `MSIX_PUBLISHER` | il `Package/Identity/Publisher` (con `CN=`) |
| `MSIX_PUBLISHER_DISPLAY` | il `PublisherDisplayName` |

Senza, il pacchetto esce con un'identità provvisoria: va bene per provarlo, lo
Store invece lo rifiuta.

## Fase 3 — Compilare

GitHub → **Actions → Windows → Run workflow**. Dopo ~15 minuti, in fondo alla
pagina dell'esecuzione, l'artefatto **BudgetBase-Windows** contiene:

- `BudgetBase.msix` — da caricare nello Store;
- `BudgetBase-setup.exe` — installatore **non firmato**, solo per provarla su
  un PC prima dello Store (Windows avvisa: «Ulteriori informazioni» →
  «Esegui comunque»).

La compilazione prova anche ad avviare l'app e controlla che resti aperta.

## Fase 3b — Provarla su un PC vero (prima dello Store) ⚠️

👤 Su un PC Windows installa `BudgetBase-setup.exe` e controlla: accesso con
la password, che i dati si aprano, l'export Excel, la chiusura e la
riapertura (la chiave deve restare). Non è mai stato fatto.

## Fase 4 — La scheda nello Store (👤, con i testi pronti)

Partner Center → BudgetBase → **Inizia l'invio**. Le sezioni sono in ordine:

- **Pacchetti**: carica `BudgetBase.msix`.
- **Mercati**: gli stessi esclusi dell'App Store (Cina, Regno Unito, Russia,
  Bielorussia, Turchia, Arabia Saudita, Vietnam, Indonesia, per ora Canada).
  **Gli Stati Uniti sì**: le leggi sull'età degli store (Texas, Utah, Louisiana)
  valgono solo per i dispositivi mobili — il Texas scrive «sistema operativo
  per dispositivi palmari» — e un PC Windows non lo è.
- **Classificazione per età**: questionario IARC, stesse risposte dell'App
  Store (nessun contenuto sensibile).
- **Privacy**: `https://budgetbase.it/privacy`.
- **Descrizione, parole chiave**: quelle di `docs/app-store-listing.md`.
- **Screenshot**: almeno uno a 1366×768 o più; quelli dell'iPad in orizzontale
  vanno bene come base (li preparo io).
- **Invia allo Store**. La certificazione di Microsoft dura di solito da poche
  ore a 3 giorni lavorativi; poi l'app compare nello Store da sola.
- 🤖 Dopo: metto il link dello Store sul sito, al posto di «Presto».

## Pubblicare un aggiornamento

1. 🤖 Alzo `version` in `src-tauri/tauri.conf.json` (es. `1.1.0`): lo Store
   rifiuta un pacchetto con un numero già usato.
2. 👤 GitHub → **Actions → Windows → Run workflow** → scarichi il nuovo
   `BudgetBase.msix`.
3. 👤 Partner Center → BudgetBase → **Aggiorna** (crea un nuovo invio, copia
   del precedente) → **Pacchetti**: togli il vecchio e carica il nuovo →
   **Invia allo Store**.

**Gli utenti non devono toccare niente**: il Microsoft Store aggiorna da sé le
app installate da lì (è il comportamento di serie di Windows).

### Farlo fare a GitHub (facoltativo)

Microsoft ha uno strumento ufficiale (`msstore`) che dal workflow di GitHub
carica il pacchetto e invia l'aggiornamento. Ti servono tre valori di
un'«app» di Microsoft Entra collegata a Partner Center (ID tenant, ID client,
segreto) più il tuo ID venditore, da mettere nei *Secrets* di GitHub. Il resto
lo scrivo io.

## Com'è fatta

- La pagina si dichiara a Capacitor come piattaforma **`desktop`**
  (`src/lib/desktop.ts`): `isNative()` è vero e tutto funziona come sul
  telefono; i plugin ufficiali usano da soli la versione web (preferenze in
  localStorage, file in IndexedDB).
- Chiavi della cifratura nel **Credential Manager** di Windows
  (`src/lib/secure-store.ts` → `src-tauri/src/main.rs`), spezzate in pezzi da
  1000 caratteri: Windows accetta al massimo 2560 byte per voce.
- Export Excel con la finestra «Salva con nome»; link esterni e mail nel
  browser.
- Spente (`isDesktop()`): notifiche programmate, Face ID, widget, Siri, password
  salvate dell'iPhone. La scansione degli scontrini legge il testo col motore
  incluso nell'app (Tesseract), come faceva il sito.
- L'account si elimina con una funzione del database
  (`fv_delete_my_account`), come sul telefono: il sito non serve.
