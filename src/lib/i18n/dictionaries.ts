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
