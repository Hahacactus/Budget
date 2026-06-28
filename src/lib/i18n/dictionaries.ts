// =============================================================================
// i18n — dizionari IT/EN + funzione t()
// =============================================================================
// Chiavi flat con namespace a punti. La lingua di default è l'italiano: ogni
// chiave EN mancante fa fallback sull'italiano (mai sulla chiave grezza), quindi
// la traduzione può essere completata in modo incrementale senza rompere nulla.
//
// Uso: `t("nav.dashboard")`. Con interpolazione: `t("x", { n: 3 })` sostituisce
// i segnaposto `{n}`.
// =============================================================================

import { getLocale } from "./runtime";
import type { Locale } from "./config";

type Dict = Record<string, string>;

const it: Dict = {
  // --- comune --------------------------------------------------------------
  "common.cancel": "Annulla",
  "common.save": "Salva",
  "common.delete": "Elimina",
  "common.edit": "Modifica",
  "common.close": "Chiudi",
  "common.add": "Aggiungi",
  "common.create": "Crea",
  "common.export": "Esporta",
  "common.import": "Importa",
  "common.search": "Cerca",
  "common.selectAll": "Seleziona tutte",
  "common.deselectAll": "Deseleziona tutte",
  "common.loading": "Caricamento…",
  "common.downloadTemplate": "Scarica template",

  // --- navigazione ---------------------------------------------------------
  "nav.dashboard": "Dashboard",
  "nav.transactions": "Movimenti",
  "nav.scan": "Scansiona",
  "nav.reports": "Report",
  "nav.budget": "Budget",
  "nav.accounts": "Conti",
  "nav.categories": "Categorie",
  "nav.vendors": "Fornitori",
  "nav.import": "Importa",
  "nav.settings": "Impostazioni",

  // --- chrome (sidebar/topbar) ---------------------------------------------
  "app.tagline": "Budget personale",
  "chrome.synced": "Sincronizzato (Supabase)",
  "chrome.local": "Locale (questo dispositivo)",

  // --- impostazioni --------------------------------------------------------
  "settings.title": "Impostazioni",
  "settings.description": "Account, aspetto, dati e informazioni dell'app.",
  "settings.account": "Account",
  "settings.connectedAs": "Sei connesso come {email}.",
  "settings.loadingAccount": "Caricamento account…",
  "settings.signOut": "Esci",
  "settings.signingOut": "Esco…",
  "settings.appearance": "Aspetto",
  "settings.appearanceDesc": "Tema chiaro, scuro o automatico (di sistema).",
  "settings.language": "Lingua",
  "settings.languageDesc": "La lingua dell'interfaccia dell'app.",
  "settings.currency": "Valuta",
  "settings.currencyDesc": "La valuta usata per mostrare tutti gli importi nell'app.",
  "settings.example": "Esempio",
  "settings.data": "Dati",
  "settings.exportExcel": "Esporta Excel",
  "settings.reloadData": "Ricarica dati",
  "settings.reloading": "Ricarico…",
  "settings.dataRemote": "I dati sono sincronizzati su Supabase (cloud).",
  "settings.dataLocal": "I dati sono salvati solo su questo dispositivo.",
  "settings.dataCounts":
    "{tx} movimenti, {cat} categorie, {ven} fornitori.",
  "settings.accounts": "Conti",
  "settings.accountsDesc": "Gestisci i tuoi conti, i saldi iniziali e i colori.",
  "settings.manageAccounts": "Gestisci conti",
  "settings.app": "App",
  "settings.appDesc":
    "Installa iVault sul telefono o sul desktop per aprirla come un'app.",
  "settings.howToInstall": "Come installare l'app",
  "settings.infoLegal": "Info & Legale",
  "settings.privacy": "Privacy",
  "settings.cookie": "Cookie",
  "settings.terms": "Termini",
  "settings.personalProject":
    "iVault — progetto personale, senza scopo di lucro. I tuoi dati restano tuoi.",

  // --- plurali comuni ------------------------------------------------------
  "common.account_one": "conto",
  "common.account_other": "conti",
  "common.transaction_one": "movimento",
  "common.transaction_other": "movimenti",
  "common.seeAll": "Vedi tutti →",
  "common.vsLastMonth": "vs mese scorso",
  "common.seeReport": "Vedi report",

  // --- dashboard -----------------------------------------------------------
  "dashboard.overviewFor": "Panoramica del budget personale per “{label}”.",
  "dashboard.scanReceipt": "Scansiona scontrino",
  "dashboard.newTransaction": "Nuovo movimento",
  "dashboard.balanceYear": "Saldo {year} — {label}",
  "dashboard.balanceHintAccount": "Saldo iniziale {bal} + flussi del {year}",
  "dashboard.balanceHintAll": "Somma dei saldi iniziali + flussi del {year}",
  "dashboard.incomeOf": "Entrate {p}",
  "dashboard.expensesOf": "Uscite {p}",
  "dashboard.balanceOf": "Saldo {p}",
  "dashboard.netMonth": "Saldo netto del mese",
  "dashboard.yearTotal": "Totale annuo",
  "dashboard.savings": "Risparmio {pct}%",
  "dashboard.trend": "Andamento {year}",
  "dashboard.trendSub": "Entrate e uscite mese per mese — {label}",
  "dashboard.activeMonths": "{n} mesi attivi",
  "dashboard.expensesByCategory": "Spese per categoria",
  "dashboard.totalExpenses": "Totale uscite",
  "dashboard.balanceByAccount": "Saldo per conto",
  "dashboard.forYear": "Per il {year}",
  "dashboard.recentTransactions": "Movimenti recenti",
  "dashboard.emptyTitle": "Nessun movimento ancora",
  "dashboard.emptyDesc":
    "Aggiungi il tuo primo movimento o scansiona uno scontrino per iniziare.",

  // --- comune (tab/azioni) -------------------------------------------------
  "common.all": "Tutte",
  "common.expenses": "Uscite",
  "common.incomes": "Entrate",
  "common.importExcel": "Importa Excel/CSV",
  "common.select": "Seleziona",
  "common.exit": "Esci",
  "common.bulkEditFailed": "Modifica in blocco non riuscita",
  "common.importFailed": "Importazione non riuscita",
  "common.saveFailed": "Salvataggio non riuscito",
  "common.deleteFailed": "Eliminazione non riuscita",
  "common.category_one": "categoria",
  "common.category_other": "categorie",
  "common.vendor_one": "fornitore",
  "common.vendor_other": "fornitori",

  // --- categorie -----------------------------------------------------------
  "categories.title": "Tipologie e categorie",
  "categories.description":
    "Le categorie alimentano i menu di movimenti e budget. Organizzale in padri e sotto-categorie per analisi più dettagliate.",
  "categories.new": "Nuova categoria",
  "categories.selected_one": "selezionata",
  "categories.selected_other": "selezionate",
  "categories.clickRowHint":
    "· clicca su qualunque punto della riga per (de)selezionare",
  "categories.selectAllVisible": "Seleziona tutto",
  "categories.deselectAllVisible": "Deseleziona tutto",
  "categories.deleteSelected": "Elimina selezionate",
  "categories.searchPlaceholder": "Cerca categoria...",
  "categories.editTitle": "Modifica categoria",
  "categories.newChildOf": "Nuova sotto-categoria di {name}",
  "categories.dialogDesc":
    "Le categorie compaiono nei menu di movimenti e budget. Una sotto-categoria eredita il tipo (entrata/uscita) dal padre.",
  "categories.formatTitle": "Formato file accettato",
  "categories.formatIntro":
    "Carica un file Excel (.xlsx) o CSV con queste colonne (qualsiasi ordine, nomi case-insensitive). Scarica il template col bottone in alto per partire da uno schema corretto.",
  "categories.colCategory": "Categoria",
  "categories.colType": "Tipo",
  "categories.colColor": "Colore",
  "categories.colParent": "Padre",
  "categories.previewTitle": "Anteprima importazione",
  "categories.previewDesc":
    "{n} categorie pronte all'importazione. I duplicati (stesso nome e tipologia) saranno ignorati.",
  "categories.imported": "{n} categorie importate",
  "categories.duplicatesIgnored": "{n} duplicati ignorati",
  "categories.deletedN": "{n} categorie eliminate",
  "categories.deletedOne": "Categoria eliminata",
  "categories.updated": "Categoria aggiornata",
  "categories.created": "Categoria creata",
  "categories.childCreated": "Sotto-categoria creata",
  "categories.bulkUpdated": "{n} categorie aggiornate",
  "categories.confirmBulkDelete":
    "Eliminare {n} categorie? I movimenti collegati resteranno senza categoria, le sotto-categorie diventeranno top-level. Operazione irreversibile.",
  "categories.confirmDelete":
    "Eliminare la categoria “{name}”? Eventuali sotto-categorie verranno promosse a top-level e i movimenti collegati restano senza categoria.",
  "categories.confirmDeleteShort": "Eliminare “{name}”?",
  "categories.emptyFile": "File vuoto",
  "categories.emptyFileDesc":
    "Non sono state trovate righe valide. Controlla le intestazioni del file.",
  "categories.nothingToExport": "Nessuna categoria da esportare",
  "categories.bulletName": "Categoria (o Nome) — obbligatorio: il nome",
  "categories.bulletType": "Tipo (o Tipologia) — obbligatorio: “Entrata” o “Uscita”",
  "categories.bulletColor":
    "Colore — opzionale, hex (es. #ef4444). Se vuoto su una sotto-categoria, eredita il colore del padre.",
  "categories.bulletParent":
    "Padre (o Parent) — opzionale: nome della categoria padre per creare una sotto-categoria. Deve già esistere o essere creato da un'altra riga dello stesso file.",
  "common.typeIncome": "Entrata",
  "common.typeExpense": "Uscita",
  "categories.inherits": "eredita",

  // --- fornitori -----------------------------------------------------------
  "vendors.title": "Fornitori",
  "vendors.description":
    "Esercizi e controparti dove fai i tuoi pagamenti o da cui ricevi entrate. Compaiono nei menu di nuovo movimento.",
  "vendors.new": "Nuovo fornitore",
  "vendors.searchPlaceholder": "Cerca fornitore...",
  "vendors.selectAll": "Seleziona tutti",
  "vendors.deselectAll": "Deseleziona tutti",
  "vendors.selected_one": "selezionato",
  "vendors.selected_other": "selezionati",
  "vendors.deselect": "Deseleziona",
  "vendors.deleteSelected": "Elimina selezionati",
  "vendors.system": "sistema",
  "vendors.orphanHint": "Movimenti orfani da pulire — usa il pulsante a destra.",
  "vendors.formatTitle": "Formato file accettato per import",
  "vendors.formatIntro":
    "Carica un file Excel (.xlsx) o CSV con queste colonne (in qualsiasi ordine, nomi case-insensitive):",
  "vendors.bulletName": "Fornitore (o Nome) — il nome del fornitore",
  "vendors.bulletColor": "Colore — opzionale, codice esadecimale (#RRGGBB)",
  "vendors.bulletNotes": "Note (o Descrizione) — opzionale, testo libero",
  "vendors.formatNote":
    "I fornitori già esistenti (stesso nome case-insensitive) vengono ignorati: nessun rischio di duplicati.",
  "vendors.editTitle": "Modifica fornitore",
  "vendors.dialogDesc":
    "I fornitori sono le entità da cui spendi (es. Esselunga, Enel) o da cui ricevi entrate (es. Datore di lavoro). Ogni movimento ne richiede uno.",
  "vendors.previewTitle": "Anteprima importazione fornitori",
  "vendors.previewDesc":
    "{n} fornitori pronti all'importazione. I duplicati (stesso nome case-insensitive) saranno ignorati.",
  "vendors.imported": "{n} fornitori importati",
  "vendors.bulkUpdated": "{n} fornitori aggiornati",
  "vendors.deletedN": "{n} fornitori eliminati",
  "vendors.deletedSome": "{ok} eliminati, {fail} falliti",
  "vendors.deletedSomeDesc": "Alcuni fornitori (sistema) non sono eliminabili.",
  "vendors.updated": "Fornitore aggiornato",
  "vendors.created": "“{name}” creato",
  "vendors.deletedOne": "Fornitore eliminato",
  "vendors.txDeleted": "{n} movimenti eliminati",
  "vendors.txDeletedDesc": "Tutti i movimenti di “{name}” sono stati rimossi.",
  "vendors.confirmBulkDelete":
    "Eliminare {n} fornitori? I movimenti collegati passeranno al fornitore “Sconosciuto”. Operazione irreversibile.",
  "vendors.confirmDelete":
    "Eliminare il fornitore “{name}”? I {count} movimenti collegati passeranno al fornitore “Sconosciuto”.",
  "vendors.confirmDeleteTx":
    "Eliminare TUTTI i {count} movimenti collegati a “{name}”? Il fornitore resta. Operazione irreversibile.",
  "vendors.txDeleteFailed": "Eliminazione movimenti non riuscita",
  "vendors.emptyFile": "File vuoto",
  "vendors.emptyFileDesc":
    "Non sono stati trovati fornitori validi. Controlla l'intestazione del file.",
  "vendors.nothingToExport": "Nessun fornitore da esportare",
  "vendors.emptyMatchTitle": "Nessun fornitore corrispondente",
  "vendors.emptyTitle": "Nessun fornitore registrato",
  "vendors.emptyMatchDesc": "Prova a cambiare i criteri di ricerca.",
  "vendors.emptyDesc": "Aggiungi il primo fornitore o importa un Excel.",

  // --- budget --------------------------------------------------------------
  "budget.title": "Budget",
  "budget.description":
    "Pianificato vs reale ({kind}) per “{label}” — periodo {period}.",
  "budget.period_monthly": "Mensile",
  "budget.period_quarterly": "Trimestrale",
  "budget.period_yearly": "Annuale",
  "budget.copy_monthly": "Copia mese precedente",
  "budget.copy_quarterly": "Copia trimestre precedente",
  "budget.copy_yearly": "Copia anno precedente",
  "budget.derive_monthly": "mensile",
  "budget.derive_quarterly": "trimestrale",
  "budget.derive_yearly": "annuale",
  "budget.prev_monthly": "mese",
  "budget.prev_quarterly": "trimestre",
  "budget.prev_yearly": "anno",
  "budget.writingOn": "Stai scrivendo i budget su:",
  "budget.overall": "Complessivo (tutti i conti)",
  "budget.overallShort": "Complessivo",
  "budget.overallNote": "Vale come tetto cross-conto, indipendente dal conto.",
  "budget.accountNote": "Vale solo per questo conto.",
  "budget.targetIncome": "Obiettivo entrate",
  "budget.totalBudget": "Budget totale",
  "budget.received": "Incassato",
  "budget.spent": "Speso",
  "budget.toReceive": "Ancora da incassare",
  "budget.available": "Disponibile",
  "budget.targetExceeded": "Obiettivo superato (+{x})",
  "budget.pctOfTarget": "{pct}% dell'obiettivo",
  "budget.noTarget": "Nessun obiettivo impostato",
  "budget.pctRemaining": "{pct}% rimanente",
  "budget.noBudget": "Nessun budget impostato",
  "budget.byCategory": "Budget per categoria — {period}",
  "budget.emptyTitle": "Crea prima le categorie",
  "budget.emptyDesc":
    "Per impostare un budget servono categorie di {kind}. Vai alla sezione Categorie.",
  "budget.removed": "Budget rimosso",
  "budget.saved": "Budget salvato",
  "budget.savedDetail": "{amount} {derive} per “{account}”",
  "budget.copyNone": "Nessun budget nel {period} precedente per “{account}”",
  "budget.copied": "{n} voci copiate dal periodo precedente",
  "budget.copyFailed": "Copia non riuscita",
  "budget.subcatsBadge": "{n} sotto-cat.",
  "budget.spentWord": "Speso",
  "budget.ofWord": "di",
  "budget.derivedNote": "Alcuni valori derivano da budget periodo più ampio",
  "budget.derivedSmall": "Deriva da budget periodo più ampio",
  "budget.effective": "Budget effettivo",
  "budget.directLabel": "Diretto:",
  "budget.subcatLabel": "Sotto-cat:",
  "budget.totalLabel": "Totale:",

  // --- conti ---------------------------------------------------------------
  "accounts.title": "Gestisci conti",
  "accounts.description":
    "Crea i tuoi conti, dai a ognuno un colore identificativo e un saldo iniziale. Il colore tinge l'interfaccia quando il conto è selezionato.",
  "accounts.new": "Nuovo conto",
  "accounts.active": "Attivo",
  "accounts.balance": "Saldo",
  "accounts.transactions": "Movimenti",
  "accounts.startingBalanceShort": "Saldo iniziale {x}",
  "accounts.view": "Visualizza",
  "accounts.overall": "Complessivo",
  "accounts.overallDesc":
    "Vista aggregata di tutti i conti. Si attiva automaticamente quando vuoi vedere il quadro generale.",
  "accounts.singleHint":
    "Hai un solo conto. Crea un secondo conto (es. Risparmio, Spese comuni, Lavoro…) per vedere il theming dinamico in azione e separare i flussi.",
  "accounts.editTitle": "Modifica conto",
  "accounts.dialogDesc":
    "Nome, colore identificativo e saldo iniziale. Il colore tinge l'interfaccia quando il conto è selezionato.",
  "accounts.name": "Nome",
  "accounts.namePlaceholder": "es. Risparmio, Conto comune, Lavoro…",
  "accounts.color": "Colore",
  "accounts.startingBalanceLabel": "Saldo iniziale",
  "accounts.startingHint":
    "Il saldo a oggi è calcolato come: saldo iniziale + (entrate − uscite).",
  "accounts.create": "Crea conto",
  "accounts.update": "Aggiorna conto",
  "accounts.updated": "Conto aggiornato",
  "accounts.created": "Conto «{name}» creato",
  "accounts.minOne": "Devi avere almeno un conto",
  "accounts.confirmDelete":
    "Eliminare il conto «{name}»? I movimenti e budget verranno spostati sul primo conto rimanente.",
  "accounts.deleted": "Conto eliminato",

  // --- importa -------------------------------------------------------------
  "import.title": "Importa movimenti",
  "import.description":
    "Carica un file Excel/CSV con il formato esatto qui sotto. L'import è rigoroso: solo dati esistenti vengono accettati. Errori di battitura sono correggibili con un click.",
  "import.loadFile": "Carica file",
  "import.formatTitle": "Formato richiesto",
  "import.formatIntro":
    "Il file deve avere ESATTAMENTE queste colonne (l'header è case-insensitive). Le righe con errori non bloccano: puoi importare solo quelle valide o correggere errori di battitura.",
  "import.bulletDate":
    "Data: gg/mm/aaaa o aaaa-mm-gg (anche cella formattata come data Excel).",
  "import.bulletType": "Tipo: «Entrata» o «Uscita».",
  "import.bulletEntities":
    "Conto / Categoria / Fornitore: devono corrispondere a uno già esistente. Se sbagli capitalizzazione o hai un typo (es. «Esslunga» invece di «Esselunga»), ti propongo la correzione.",
  "import.bulletAmount":
    "Importo: numero positivo. La natura entrata/uscita è data dalla colonna Tipo.",
  "import.bulletParent":
    "Categoria padre (opzionale): serve solo se hai una categoria top-level e una sotto-categoria con lo stesso nome. Puoi anche scrivere «Animali > Vario» nella colonna Categoria.",
  "import.bulletSafe":
    "Niente viene creato in automatico: zero rischio di duplicati.",
  "import.missingHeaders": "Header mancanti nel file",
  "import.missingHeadersList": "Mancano: {list}",
  "import.missingHeadersHint":
    "Aggiungi queste colonne all'intestazione: {list}. Scarica il template per partire da uno schema corretto.",
  "import.emptyTitle": "Carica un file con il formato corretto",
  "import.emptyDesc":
    "Suggerimento: scarica prima il template, riempilo e ricarica. Così le intestazioni sono garantite corrette.",
  "import.chooseFile": "Scegli file",
  "import.validBadge": "{n} valide",
  "import.errorBadge": "{n} con errori",
  "import.correctableBadge": "{n} correggibili",
  "import.totalRows": "{n} righe totali",
  "import.reviewAll": "Rivedi e correggi tutto",
  "import.importing": "Importazione...",
  "import.importOnlyValid": "Importa solo {n} valide",
  "import.importN": "Importa {n} movimenti",
  "import.colDate": "Data",
  "import.colType": "Tipo",
  "import.colAccount": "Conto",
  "import.colCategory": "Categoria",
  "import.colVendor": "Fornitore",
  "import.colAmount": "Importo",
  "import.colStatus": "Stato / Errori",
  "import.kindIncomeShort": "Entr.",
  "import.kindExpenseShort": "Usc.",
  "import.statusOk": "ok",
  // toast
  "import.emptyFile": "File vuoto",
  "import.emptyFileDesc": "Nessuna riga di dati trovata sotto l'intestazione.",
  "import.someValid": "{ok} righe valide, {ko} con errori",
  "import.someValidDesc":
    "Puoi importare solo le valide oppure correggere quelle con errori (suggerimenti su ogni riga).",
  "import.fileValid": "File valido",
  "import.fileValidDesc": "{n} righe pronte all'import.",
  "import.readFailed": "Lettura file non riuscita",
  "import.noCorrections": "Nessuna correzione disponibile",
  "import.noCorrectionsApply": "Nessuna correzione da applicare",
  "import.correctionsApplied": "{n} correzioni applicate",
  "import.correctionsAppliedDesc":
    "Le righe corrispondenti dovrebbero essere ora valide.",
  "import.partialDone": "Import parziale completato",
  "import.partialDoneDesc": "{created} importate, {skipped} saltate.",
  "import.done": "Import completato",
  "import.doneDesc": "{created} movimenti aggiunti correttamente.",
  "import.failed": "Import fallito",
  "import.noRows": "Nessuna riga da importare",
  "import.noImportable": "Nessuna riga importabile",
  "import.allDuplicates": "Tutti i movimenti erano duplicati: niente da importare.",
  // numbers dialog
  "import.numbersTitle": "File Apple Numbers",
  "import.numbersDesc":
    "I file .numbers sono in formato proprietario Apple e non possono essere letti direttamente da un browser. In due passaggi puoi convertirlo in un formato compatibile (Excel o CSV) senza perdere nulla.",
  "import.numbersStep1": "Apri il file in Numbers sul Mac o su iCloud.",
  "import.numbersStep2":
    "Vai su File → Esporta in → Excel… (oppure CSV… per la massima compatibilità).",
  "import.numbersStep3": "Salva il file convertito sul desktop (.xlsx o .csv).",
  "import.numbersStep4":
    "Torna qui, click su «Carica file» e seleziona il file appena esportato.",
  "import.numbersTip":
    "Tip: il template scaricabile è già un .xlsx pronto. Se Numbers ti chiede il formato, tieni quello di default.",
  "import.gotIt": "OK ho capito",
  // corrections dialog
  "import.correctionsTitle": "Conferma correzioni",
  "import.correctionsDesc":
    "Stai per applicare le seguenti modifiche al file caricato. Niente viene salvato finché non clicchi «Conferma». Ricontrolla la lista qui sotto.",
  "import.correctionsEmpty":
    "Hai rimosso tutte le correzioni. Clicca Annulla per tornare indietro o lascia vuoto e Conferma per non applicare nulla.",
  "import.rowN": "riga {n}",
  "import.confirmN": "Conferma {n} correzioni",
  // duplicates dialog
  "import.dupTitle": "Trovati movimenti duplicati",
  "import.dupDesc":
    "Alcuni movimenti del file combaciano con altri (stessa data, importo, conto, categoria e fornitore). Scegli come procedere.",
  "import.dupExisting": "Già presenti nel DB",
  "import.dupBatch": "Duplicati interni al file (dopo il primo)",
  "import.dupUnique": "Movimenti unici da importare",
  "import.dupErrorSkipped": "Righe scartate per errori",
  "import.dupExplain":
    "«Salta duplicati» aggiunge solo i {unique} movimenti unici (consigliato). «Importa tutto comunque» aggiunge tutti i {total} movimenti, anche se duplicati di esistenti.",
  "import.importAllAnyway": "Importa tutto comunque ({n})",
  "import.skipDupImport": "Salta duplicati e importa {n}",

  // --- scansiona -----------------------------------------------------------
  "scan.title": "Scansiona scontrino",
  "scan.description":
    "Cattura uno scontrino con la fotocamera, controlla l'anteprima e conferma. I campi del movimento si pre-compileranno in automatico.",
  "scan.readError": "Impossibile leggere l'immagine. Riprova con un'altra foto.",
  "scan.ocrError":
    "Riconoscimento OCR non riuscito. Puoi comunque inserire i dati manualmente.",
  "scan.saved": "Movimento salvato",
  "scan.catCreated": "Categoria creata",
  "scan.catCreatedDesc": "«{name}» aggiunta e selezionata.",
  "scan.catFailed": "Creazione categoria fallita",
  "scan.venCreated": "Fornitore creato",
  "scan.venCreatedDesc": "«{name}» aggiunto e selezionato.",
  "scan.venFailed": "Creazione fornitore fallita",
  "scan.captureTitle": "Pronto a catturare uno scontrino",
  "scan.captureDesc":
    "Usa la fotocamera del telefono oppure carica un'immagine dalla galleria. Riconosceremo importo, data e fornitore in pochi secondi.",
  "scan.openCamera": "Apri fotocamera",
  "scan.fromGallery": "Da galleria",
  "scan.onDevice": "L'elaborazione avviene direttamente sul tuo dispositivo.",
  "scan.recognizing": "Riconoscimento in corso",
  "scan.recognizingDesc": "Stiamo leggendo il tuo scontrino...",
  "scan.discardRetry": "Scarta e rifai",
  "scan.confirmRead": "Conferma e leggi",
  "scan.totalBadge": "Totale {x}",
  "scan.amountNotFound": "Importo non rilevato",
  "scan.dateBadge": "Data {x}",
  "scan.vendorUnrecognized":
    "Fornitore OCR non riconosciuto: clicca + nel form per crearlo",
  "scan.vendorRecognized": "Fornitore riconosciuto",
  "scan.toCreate": " · da creare",
  "scan.retake": "Scatta di nuovo",
  "scan.saveTransaction": "Salva movimento",
  "scan.savedTitle": "Salvato!",
  "scan.savedDesc":
    "Il movimento è stato aggiunto al registro. Vuoi scansionare un altro scontrino o andare ai movimenti?",
  "scan.newScan": "Nuova scansione",
  "scan.goTransactions": "Vai ai movimenti",
};

const en: Dict = {
  // --- common --------------------------------------------------------------
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.close": "Close",
  "common.add": "Add",
  "common.create": "Create",
  "common.export": "Export",
  "common.import": "Import",
  "common.search": "Search",
  "common.selectAll": "Select all",
  "common.deselectAll": "Deselect all",
  "common.loading": "Loading…",
  "common.downloadTemplate": "Download template",

  // --- navigation ----------------------------------------------------------
  "nav.dashboard": "Dashboard",
  "nav.transactions": "Transactions",
  "nav.scan": "Scan",
  "nav.reports": "Reports",
  "nav.budget": "Budget",
  "nav.accounts": "Accounts",
  "nav.categories": "Categories",
  "nav.vendors": "Vendors",
  "nav.import": "Import",
  "nav.settings": "Settings",

  // --- chrome --------------------------------------------------------------
  "app.tagline": "Personal budget",
  "chrome.synced": "Synced (Supabase)",
  "chrome.local": "Local (this device)",

  // --- settings ------------------------------------------------------------
  "settings.title": "Settings",
  "settings.description": "Account, appearance, data and app information.",
  "settings.account": "Account",
  "settings.connectedAs": "Signed in as {email}.",
  "settings.loadingAccount": "Loading account…",
  "settings.signOut": "Sign out",
  "settings.signingOut": "Signing out…",
  "settings.appearance": "Appearance",
  "settings.appearanceDesc": "Light, dark or automatic (system) theme.",
  "settings.language": "Language",
  "settings.languageDesc": "The language of the app interface.",
  "settings.currency": "Currency",
  "settings.currencyDesc": "The currency used to show all amounts in the app.",
  "settings.example": "Example",
  "settings.data": "Data",
  "settings.exportExcel": "Export Excel",
  "settings.reloadData": "Reload data",
  "settings.reloading": "Reloading…",
  "settings.dataRemote": "Your data is synced to Supabase (cloud).",
  "settings.dataLocal": "Your data is stored only on this device.",
  "settings.dataCounts": "{tx} transactions, {cat} categories, {ven} vendors.",
  "settings.accounts": "Accounts",
  "settings.accountsDesc": "Manage your accounts, starting balances and colors.",
  "settings.manageAccounts": "Manage accounts",
  "settings.app": "App",
  "settings.appDesc":
    "Install iVault on your phone or desktop to open it like an app.",
  "settings.howToInstall": "How to install the app",
  "settings.infoLegal": "Info & Legal",
  "settings.privacy": "Privacy",
  "settings.cookie": "Cookie",
  "settings.terms": "Terms",
  "settings.personalProject":
    "iVault — a personal, non-profit project. Your data stays yours.",

  // --- common plurals ------------------------------------------------------
  "common.account_one": "account",
  "common.account_other": "accounts",
  "common.transaction_one": "transaction",
  "common.transaction_other": "transactions",
  "common.seeAll": "See all →",
  "common.vsLastMonth": "vs last month",
  "common.seeReport": "See report",

  // --- dashboard -----------------------------------------------------------
  "dashboard.overviewFor": "Personal budget overview for “{label}”.",
  "dashboard.scanReceipt": "Scan receipt",
  "dashboard.newTransaction": "New transaction",
  "dashboard.balanceYear": "Balance {year} — {label}",
  "dashboard.balanceHintAccount": "Starting balance {bal} + {year} flows",
  "dashboard.balanceHintAll": "Sum of starting balances + {year} flows",
  "dashboard.incomeOf": "Income {p}",
  "dashboard.expensesOf": "Expenses {p}",
  "dashboard.balanceOf": "Balance {p}",
  "dashboard.netMonth": "Net balance for the month",
  "dashboard.yearTotal": "Annual total",
  "dashboard.savings": "Savings {pct}%",
  "dashboard.trend": "Trends {year}",
  "dashboard.trendSub": "Income and expenses month by month — {label}",
  "dashboard.activeMonths": "{n} active months",
  "dashboard.expensesByCategory": "Expenses by category",
  "dashboard.totalExpenses": "Total expenses",
  "dashboard.balanceByAccount": "Balance by account",
  "dashboard.forYear": "For {year}",
  "dashboard.recentTransactions": "Recent transactions",
  "dashboard.emptyTitle": "No transactions yet",
  "dashboard.emptyDesc":
    "Add your first transaction or scan a receipt to get started.",

  // --- common (tabs/actions) -----------------------------------------------
  "common.all": "All",
  "common.expenses": "Expenses",
  "common.incomes": "Income",
  "common.importExcel": "Import Excel/CSV",
  "common.select": "Select",
  "common.exit": "Exit",
  "common.bulkEditFailed": "Bulk edit failed",
  "common.importFailed": "Import failed",
  "common.saveFailed": "Save failed",
  "common.deleteFailed": "Delete failed",
  "common.category_one": "category",
  "common.category_other": "categories",
  "common.vendor_one": "vendor",
  "common.vendor_other": "vendors",

  // --- categories ----------------------------------------------------------
  "categories.title": "Types and categories",
  "categories.description":
    "Categories power the transaction and budget menus. Organize them into parents and sub-categories for more detailed analysis.",
  "categories.new": "New category",
  "categories.selected_one": "selected",
  "categories.selected_other": "selected",
  "categories.clickRowHint": "· click anywhere on the row to (de)select",
  "categories.selectAllVisible": "Select all",
  "categories.deselectAllVisible": "Deselect all",
  "categories.deleteSelected": "Delete selected",
  "categories.searchPlaceholder": "Search category...",
  "categories.editTitle": "Edit category",
  "categories.newChildOf": "New sub-category of {name}",
  "categories.dialogDesc":
    "Categories appear in the transaction and budget menus. A sub-category inherits its type (income/expense) from the parent.",
  "categories.formatTitle": "Accepted file format",
  "categories.formatIntro":
    "Upload an Excel (.xlsx) or CSV file with these columns (any order, case-insensitive names). Download the template with the button above to start from a correct schema.",
  "categories.colCategory": "Category",
  "categories.colType": "Type",
  "categories.colColor": "Color",
  "categories.colParent": "Parent",
  "categories.previewTitle": "Import preview",
  "categories.previewDesc":
    "{n} categories ready to import. Duplicates (same name and type) will be ignored.",
  "categories.imported": "{n} categories imported",
  "categories.duplicatesIgnored": "{n} duplicates ignored",
  "categories.deletedN": "{n} categories deleted",
  "categories.deletedOne": "Category deleted",
  "categories.updated": "Category updated",
  "categories.created": "Category created",
  "categories.childCreated": "Sub-category created",
  "categories.bulkUpdated": "{n} categories updated",
  "categories.confirmBulkDelete":
    "Delete {n} categories? Linked transactions will be left uncategorized, sub-categories will become top-level. This cannot be undone.",
  "categories.confirmDelete":
    "Delete the category “{name}”? Any sub-categories will be promoted to top-level and linked transactions left uncategorized.",
  "categories.confirmDeleteShort": "Delete “{name}”?",
  "categories.emptyFile": "Empty file",
  "categories.emptyFileDesc":
    "No valid rows found. Check the file headers.",
  "categories.nothingToExport": "No categories to export",
  "categories.bulletName": "Category (or Name) — required: the name",
  "categories.bulletType": "Type — required: “Income” or “Expense”",
  "categories.bulletColor":
    "Color — optional, hex (e.g. #ef4444). If empty on a sub-category, it inherits the parent's color.",
  "categories.bulletParent":
    "Parent — optional: name of the parent category to create a sub-category. It must already exist or be created by another row in the same file.",
  "common.typeIncome": "Income",
  "common.typeExpense": "Expense",
  "categories.inherits": "inherits",

  // --- vendors -------------------------------------------------------------
  "vendors.title": "Vendors",
  "vendors.description":
    "Businesses and counterparties where you make payments or receive income. They appear in the new transaction menus.",
  "vendors.new": "New vendor",
  "vendors.searchPlaceholder": "Search vendor...",
  "vendors.selectAll": "Select all",
  "vendors.deselectAll": "Deselect all",
  "vendors.selected_one": "selected",
  "vendors.selected_other": "selected",
  "vendors.deselect": "Deselect",
  "vendors.deleteSelected": "Delete selected",
  "vendors.system": "system",
  "vendors.orphanHint": "Orphan transactions to clean up — use the button on the right.",
  "vendors.formatTitle": "Accepted file format for import",
  "vendors.formatIntro":
    "Upload an Excel (.xlsx) or CSV file with these columns (any order, case-insensitive names):",
  "vendors.bulletName": "Vendor (or Name) — the vendor name",
  "vendors.bulletColor": "Color — optional, hex code (#RRGGBB)",
  "vendors.bulletNotes": "Notes (or Description) — optional, free text",
  "vendors.formatNote":
    "Existing vendors (same name, case-insensitive) are ignored: no risk of duplicates.",
  "vendors.editTitle": "Edit vendor",
  "vendors.dialogDesc":
    "Vendors are the entities you spend with (e.g. a supermarket, a utility) or receive income from (e.g. an employer). Every transaction requires one.",
  "vendors.previewTitle": "Vendors import preview",
  "vendors.previewDesc":
    "{n} vendors ready to import. Duplicates (same name, case-insensitive) will be ignored.",
  "vendors.imported": "{n} vendors imported",
  "vendors.bulkUpdated": "{n} vendors updated",
  "vendors.deletedN": "{n} vendors deleted",
  "vendors.deletedSome": "{ok} deleted, {fail} failed",
  "vendors.deletedSomeDesc": "Some (system) vendors cannot be deleted.",
  "vendors.updated": "Vendor updated",
  "vendors.created": "“{name}” created",
  "vendors.deletedOne": "Vendor deleted",
  "vendors.txDeleted": "{n} transactions deleted",
  "vendors.txDeletedDesc": "All transactions of “{name}” have been removed.",
  "vendors.confirmBulkDelete":
    "Delete {n} vendors? Linked transactions will move to the “Unknown” vendor. This cannot be undone.",
  "vendors.confirmDelete":
    "Delete the vendor “{name}”? The {count} linked transactions will move to the “Unknown” vendor.",
  "vendors.confirmDeleteTx":
    "Delete ALL {count} transactions linked to “{name}”? The vendor stays. This cannot be undone.",
  "vendors.txDeleteFailed": "Failed to delete transactions",
  "vendors.emptyFile": "Empty file",
  "vendors.emptyFileDesc":
    "No valid vendors found. Check the file header.",
  "vendors.nothingToExport": "No vendors to export",
  "vendors.emptyMatchTitle": "No matching vendor",
  "vendors.emptyTitle": "No vendors yet",
  "vendors.emptyMatchDesc": "Try changing your search criteria.",
  "vendors.emptyDesc": "Add your first vendor or import an Excel file.",

  // --- budget --------------------------------------------------------------
  "budget.title": "Budget",
  "budget.description":
    "Planned vs actual ({kind}) for “{label}” — {period} period.",
  "budget.period_monthly": "Monthly",
  "budget.period_quarterly": "Quarterly",
  "budget.period_yearly": "Yearly",
  "budget.copy_monthly": "Copy previous month",
  "budget.copy_quarterly": "Copy previous quarter",
  "budget.copy_yearly": "Copy previous year",
  "budget.derive_monthly": "monthly",
  "budget.derive_quarterly": "quarterly",
  "budget.derive_yearly": "yearly",
  "budget.prev_monthly": "month",
  "budget.prev_quarterly": "quarter",
  "budget.prev_yearly": "year",
  "budget.writingOn": "You are setting budgets on:",
  "budget.overall": "Overall (all accounts)",
  "budget.overallShort": "Overall",
  "budget.overallNote": "Acts as a cross-account cap, independent of the account.",
  "budget.accountNote": "Applies only to this account.",
  "budget.targetIncome": "Income target",
  "budget.totalBudget": "Total budget",
  "budget.received": "Received",
  "budget.spent": "Spent",
  "budget.toReceive": "Still to receive",
  "budget.available": "Available",
  "budget.targetExceeded": "Target exceeded (+{x})",
  "budget.pctOfTarget": "{pct}% of target",
  "budget.noTarget": "No target set",
  "budget.pctRemaining": "{pct}% remaining",
  "budget.noBudget": "No budget set",
  "budget.byCategory": "Budget by category — {period}",
  "budget.emptyTitle": "Create categories first",
  "budget.emptyDesc":
    "To set a budget you need {kind} categories. Go to the Categories section.",
  "budget.removed": "Budget removed",
  "budget.saved": "Budget saved",
  "budget.savedDetail": "{amount} {derive} for “{account}”",
  "budget.copyNone": "No budget in the previous {period} for “{account}”",
  "budget.copied": "{n} items copied from the previous period",
  "budget.copyFailed": "Copy failed",
  "budget.subcatsBadge": "{n} sub-cat.",
  "budget.spentWord": "Spent",
  "budget.ofWord": "of",
  "budget.derivedNote": "Some values derive from a wider-period budget",
  "budget.derivedSmall": "Derives from a wider-period budget",
  "budget.effective": "Effective budget",
  "budget.directLabel": "Direct:",
  "budget.subcatLabel": "Sub-cat:",
  "budget.totalLabel": "Total:",

  // --- accounts ------------------------------------------------------------
  "accounts.title": "Manage accounts",
  "accounts.description":
    "Create your accounts, give each one an identifying color and a starting balance. The color tints the interface when the account is selected.",
  "accounts.new": "New account",
  "accounts.active": "Active",
  "accounts.balance": "Balance",
  "accounts.transactions": "Transactions",
  "accounts.startingBalanceShort": "Starting balance {x}",
  "accounts.view": "View",
  "accounts.overall": "Overall",
  "accounts.overallDesc":
    "Aggregated view of all accounts. It activates automatically when you want the big picture.",
  "accounts.singleHint":
    "You have a single account. Create a second account (e.g. Savings, Shared expenses, Work…) to see the dynamic theming in action and separate your flows.",
  "accounts.editTitle": "Edit account",
  "accounts.dialogDesc":
    "Name, identifying color and starting balance. The color tints the interface when the account is selected.",
  "accounts.name": "Name",
  "accounts.namePlaceholder": "e.g. Savings, Shared account, Work…",
  "accounts.color": "Color",
  "accounts.startingBalanceLabel": "Starting balance",
  "accounts.startingHint":
    "Today's balance is computed as: starting balance + (income − expenses).",
  "accounts.create": "Create account",
  "accounts.update": "Update account",
  "accounts.updated": "Account updated",
  "accounts.created": "Account «{name}» created",
  "accounts.minOne": "You must have at least one account",
  "accounts.confirmDelete":
    "Delete the account «{name}»? Transactions and budgets will be moved to the first remaining account.",
  "accounts.deleted": "Account deleted",

  // --- import --------------------------------------------------------------
  "import.title": "Import transactions",
  "import.description":
    "Upload an Excel/CSV file with the exact format below. The import is strict: only existing data is accepted. Typos are fixable with one click.",
  "import.loadFile": "Load file",
  "import.formatTitle": "Required format",
  "import.formatIntro":
    "The file must have EXACTLY these columns (the header is case-insensitive). Rows with errors don't block: you can import only the valid ones or fix typos.",
  "import.bulletDate":
    "Data: dd/mm/yyyy or yyyy-mm-dd (also a cell formatted as an Excel date).",
  "import.bulletType": "Tipo: “Entrata” (income) or “Uscita” (expense).",
  "import.bulletEntities":
    "Conto / Categoria / Fornitore: must match an existing one. If you mistype capitalization or have a typo, I'll suggest the fix.",
  "import.bulletAmount":
    "Importo: positive number. Income/expense nature comes from the Tipo column.",
  "import.bulletParent":
    "Categoria padre (optional): only needed if you have a top-level category and a sub-category with the same name. You can also write “Animali > Vario” in the Categoria column.",
  "import.bulletSafe": "Nothing is created automatically: zero risk of duplicates.",
  "import.missingHeaders": "Missing headers in the file",
  "import.missingHeadersList": "Missing: {list}",
  "import.missingHeadersHint":
    "Add these columns to the header: {list}. Download the template to start from a correct schema.",
  "import.emptyTitle": "Upload a file with the correct format",
  "import.emptyDesc":
    "Tip: download the template first, fill it in and re-upload. That way the headers are guaranteed correct.",
  "import.chooseFile": "Choose file",
  "import.validBadge": "{n} valid",
  "import.errorBadge": "{n} with errors",
  "import.correctableBadge": "{n} fixable",
  "import.totalRows": "{n} total rows",
  "import.reviewAll": "Review and fix all",
  "import.importing": "Importing...",
  "import.importOnlyValid": "Import only {n} valid",
  "import.importN": "Import {n} transactions",
  "import.colDate": "Date",
  "import.colType": "Type",
  "import.colAccount": "Account",
  "import.colCategory": "Category",
  "import.colVendor": "Vendor",
  "import.colAmount": "Amount",
  "import.colStatus": "Status / Errors",
  "import.kindIncomeShort": "Inc.",
  "import.kindExpenseShort": "Exp.",
  "import.statusOk": "ok",
  "import.emptyFile": "Empty file",
  "import.emptyFileDesc": "No data rows found below the header.",
  "import.someValid": "{ok} valid rows, {ko} with errors",
  "import.someValidDesc":
    "You can import only the valid ones or fix those with errors (suggestions on each row).",
  "import.fileValid": "Valid file",
  "import.fileValidDesc": "{n} rows ready to import.",
  "import.readFailed": "Failed to read file",
  "import.noCorrections": "No corrections available",
  "import.noCorrectionsApply": "No corrections to apply",
  "import.correctionsApplied": "{n} corrections applied",
  "import.correctionsAppliedDesc": "The matching rows should now be valid.",
  "import.partialDone": "Partial import completed",
  "import.partialDoneDesc": "{created} imported, {skipped} skipped.",
  "import.done": "Import completed",
  "import.doneDesc": "{created} transactions added successfully.",
  "import.failed": "Import failed",
  "import.noRows": "No rows to import",
  "import.noImportable": "No importable rows",
  "import.allDuplicates": "All transactions were duplicates: nothing to import.",
  "import.numbersTitle": "Apple Numbers file",
  "import.numbersDesc":
    ".numbers files are in Apple's proprietary format and can't be read directly by a browser. In two steps you can convert it to a compatible format (Excel or CSV) without losing anything.",
  "import.numbersStep1": "Open the file in Numbers on your Mac or on iCloud.",
  "import.numbersStep2":
    "Go to File → Export to → Excel… (or CSV… for maximum compatibility).",
  "import.numbersStep3": "Save the converted file to your desktop (.xlsx or .csv).",
  "import.numbersStep4":
    "Come back here, click “Load file” and select the file you just exported.",
  "import.numbersTip":
    "Tip: the downloadable template is already a ready .xlsx. If Numbers asks for a format, keep the default.",
  "import.gotIt": "OK got it",
  "import.correctionsTitle": "Confirm corrections",
  "import.correctionsDesc":
    "You're about to apply the following changes to the uploaded file. Nothing is saved until you click “Confirm”. Review the list below.",
  "import.correctionsEmpty":
    "You removed all corrections. Click Cancel to go back, or leave empty and Confirm to apply nothing.",
  "import.rowN": "row {n}",
  "import.confirmN": "Confirm {n} corrections",
  "import.dupTitle": "Duplicate transactions found",
  "import.dupDesc":
    "Some transactions in the file match others (same date, amount, account, category and vendor). Choose how to proceed.",
  "import.dupExisting": "Already in the DB",
  "import.dupBatch": "Duplicates within the file (after the first)",
  "import.dupUnique": "Unique transactions to import",
  "import.dupErrorSkipped": "Rows discarded for errors",
  "import.dupExplain":
    "“Skip duplicates” adds only the {unique} unique transactions (recommended). “Import all anyway” adds all {total} transactions, even duplicates of existing ones.",
  "import.importAllAnyway": "Import all anyway ({n})",
  "import.skipDupImport": "Skip duplicates and import {n}",

  // --- scan ----------------------------------------------------------------
  "scan.title": "Scan receipt",
  "scan.description":
    "Capture a receipt with the camera, check the preview and confirm. The transaction fields will be pre-filled automatically.",
  "scan.readError": "Couldn't read the image. Try again with another photo.",
  "scan.ocrError":
    "OCR recognition failed. You can still enter the data manually.",
  "scan.saved": "Transaction saved",
  "scan.catCreated": "Category created",
  "scan.catCreatedDesc": "“{name}” added and selected.",
  "scan.catFailed": "Failed to create category",
  "scan.venCreated": "Vendor created",
  "scan.venCreatedDesc": "“{name}” added and selected.",
  "scan.venFailed": "Failed to create vendor",
  "scan.captureTitle": "Ready to capture a receipt",
  "scan.captureDesc":
    "Use your phone camera or upload an image from the gallery. We'll recognize amount, date and vendor in a few seconds.",
  "scan.openCamera": "Open camera",
  "scan.fromGallery": "From gallery",
  "scan.onDevice": "Processing happens directly on your device.",
  "scan.recognizing": "Recognizing",
  "scan.recognizingDesc": "Reading your receipt...",
  "scan.discardRetry": "Discard and retry",
  "scan.confirmRead": "Confirm and read",
  "scan.totalBadge": "Total {x}",
  "scan.amountNotFound": "Amount not detected",
  "scan.dateBadge": "Date {x}",
  "scan.vendorUnrecognized":
    "OCR vendor not recognized: click + in the form to create it",
  "scan.vendorRecognized": "Vendor recognized",
  "scan.toCreate": " · to create",
  "scan.retake": "Take again",
  "scan.saveTransaction": "Save transaction",
  "scan.savedTitle": "Saved!",
  "scan.savedDesc":
    "The transaction has been added to the ledger. Do you want to scan another receipt or go to transactions?",
  "scan.newScan": "New scan",
  "scan.goTransactions": "Go to transactions",
};

const DICTIONARIES: Record<Locale, Dict> = { it, en };

/** Traduce `key` nella lingua corrente. Fallback: EN mancante → IT → key.
 *  `vars` interpola i segnaposto `{nome}`. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const locale = getLocale();
  let s = DICTIONARIES[locale]?.[key] ?? it[key] ?? key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      s = s.replace(new RegExp(`\\{${k}\\}`, "g"), String(vars[k]));
    }
  }
  return s;
}
