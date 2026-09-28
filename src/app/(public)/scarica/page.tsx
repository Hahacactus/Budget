import * as React from "react";
import type { Metadata } from "next";
import {
  Wallet,
  FolderTree,
  Target,
  Landmark,
  BarChart3,
  ScanLine,
  FileSpreadsheet,
  ShieldCheck,
  Check,
  Lock,
  EyeOff,
  Trash2,
  Download,
  UserPlus,
  Sparkles,
  ArrowRight,
  Smartphone,
} from "lucide-react";
import { AppPreview } from "@/components/landing/app-preview";
import { getPublicLocale } from "@/lib/i18n/server-locale";

export function generateMetadata(): Metadata {
  const meta = {
    it: {
      title: "Scarica BudgetBase — Budget personale semplice e privato",
      description:
        "BudgetBase, l'app per iPhone, iPad e Android: traccia entrate e uscite, budget per categoria, scansione scontrini e report. Gratis, senza pubblicità, con i dati cifrati end-to-end.",
      ogTitle: "BudgetBase — Il budget personale, finalmente chiaro",
      ogDescription:
        "Traccia entrate e uscite, pianifica i budget, scansiona gli scontrini. Gratis, privata, semplice. Presto su App Store, Google Play e Microsoft Store.",
      ogLocale: "it_IT",
    },
    en: {
      title: "Download BudgetBase — Simple, private personal budgeting",
      description:
        "BudgetBase, the app for iPhone, iPad and Android: track income and expenses, budget by category, scan receipts and view reports. Free, no ads, with end-to-end encrypted data.",
      ogTitle: "BudgetBase — Personal budgeting, finally clear",
      ogDescription:
        "Track income and expenses, plan budgets, scan receipts. Free, private, simple. Coming soon to the App Store, Google Play and Microsoft Store.",
      ogLocale: "en_US",
    },
  }[getPublicLocale()];
  return {
    title: meta.title,
    description: meta.description,
    openGraph: {
      title: meta.ogTitle,
      description: meta.ogDescription,
      type: "website",
      locale: meta.ogLocale,
      siteName: "BudgetBase",
    },
  };
}

// Metadati strutturali (icone + colori) — separati dal testo, così la copia
// bilingue vive in COPY e resta allineata per indice.
const FEATURE_META = [
  { Icon: Wallet, bg: "#e6f6ee", fg: "#1f7a51" },
  { Icon: FolderTree, bg: "#eaf0ff", fg: "#3a5bbf" },
  { Icon: Target, bg: "#e7e9f3", fg: "#20284a" },
  { Icon: Landmark, bg: "#fbf2e0", fg: "#b9772a" },
  { Icon: BarChart3, bg: "#e6f6ee", fg: "#1f7a51" },
  { Icon: ScanLine, bg: "#fcebe7", fg: "#c0392b" },
  { Icon: FileSpreadsheet, bg: "#eaf0ff", fg: "#3a5bbf" },
  { Icon: ShieldCheck, bg: "#e6f6ee", fg: "#1f7a51" },
];
const PRIVACY_META = [
  { Icon: Lock },
  { Icon: EyeOff },
  { Icon: ShieldCheck },
  { Icon: Trash2 },
];
const STEP_META = [{ Icon: Download }, { Icon: UserPlus }, { Icon: Sparkles }];

const COPY = {
  it: {
    badge: "Budget personale · Privacy-first",
    heroTitleA: "Il tuo budget personale, ",
    heroTitleEm: "finalmente chiaro",
    heroSub:
      "Traccia entrate e uscite, pianifica i budget per categoria, scansiona gli scontrini. Tutto in un'app che resta semplice — e con i dati che restano solo tuoi.",
    chips: ["Gratis", "Nessuna pubblicità", "Cifratura end-to-end"],
    featuresKicker: "Funzionalità",
    featuresTitle: "Tutto quello che serve, niente di superfluo",
    featuresSub:
      "Pensata per le persone, non per i contabili. Potente sotto il cofano, semplice da usare ogni giorno.",
    features: [
      { title: "Entrate e uscite", desc: "Registra ogni movimento in pochi secondi, con conto, categoria e fornitore." },
      { title: "Categorie e sotto-categorie", desc: "Organizza le spese su due livelli e capisci davvero dove vanno i soldi." },
      { title: "Budget per periodo", desc: "Pianifica budget mensili, trimestrali o annuali e segui gli scostamenti." },
      { title: "Multi-conto", desc: "Gestisci più conti insieme e tieni d'occhio il saldo complessivo." },
      { title: "Report e grafici", desc: "Cashflow, confronti tra periodi e drill-down per categoria, a colpo d'occhio." },
      { title: "Scansiona gli scontrini", desc: "L'OCR legge importo e dettagli dallo scontrino: niente inserimento manuale." },
      { title: "Import / Export Excel", desc: "Porta dentro lo storico da un foglio di calcolo o esporta tutto quando vuoi." },
      { title: "Cifrati end-to-end", desc: "Importi, nomi e note si cifrano sul telefono: sui nostri server nessuno li può leggere." },
    ],
    secKicker: "Privacy by design",
    secTitle: "I tuoi soldi sono affari tuoi. Punto.",
    secBody:
      "BudgetBase è costruita attorno alla riservatezza. Non viviamo di pubblicità: viviamo del fatto che l'app ti sia davvero utile.",
    secLink: "Leggi la Privacy Policy",
    privacy: [
      { title: "Cifratura end-to-end", desc: "La chiave nasce dalla tua password e resta sui tuoi dispositivi: né noi né chi gestisce i server possiamo leggere i tuoi movimenti." },
      { title: "Nessun tracciamento", desc: "Niente pubblicità, niente profilazione, nessuna rivendita di dati. Non ti seguiamo in giro per il web." },
      { title: "Niente cookie nell'app", desc: "L'app non usa cookie; il sito solo quelli tecnici, come quello della lingua. Nessun cookie di marketing." },
      { title: "Cancellazione quando vuoi", desc: "Sei tu il proprietario dei dati: puoi esportarli o eliminare account e dati in qualsiasi momento." },
    ],
    howKicker: "Come funziona",
    howTitle: "Pronto in meno di un minuto",
    steps: [
      { title: "Scarica l'app", desc: "Da App Store su iPhone e iPad, da Google Play su Android. Presto disponibile." },
      { title: "Crea il tuo account", desc: "Email e password, oppure solo sul telefono senza account. Categorie già pronte per iniziare." },
      { title: "Inizia a tracciare", desc: "Aggiungi movimenti, imposta i budget e guarda i report aggiornarsi da soli." },
    ],
    storeSoon: "Presto su App Store, Google Play e Microsoft Store",
    ctaTitleA: "Metti ordine nel budget, ",
    ctaTitleEm: "oggi",
    ctaSub:
      "È gratis, è privata e resta semplice. Presto su App Store, Google Play e Microsoft Store.",
  },
  en: {
    badge: "Personal budget · Privacy-first",
    heroTitleA: "Your personal budget, ",
    heroTitleEm: "finally clear",
    heroSub:
      "Track income and expenses, plan budgets by category, scan your receipts. All in an app that stays simple — with your data staying only yours.",
    chips: ["Free", "No ads", "End-to-end encryption"],
    featuresKicker: "Features",
    featuresTitle: "Everything you need, nothing you don't",
    featuresSub:
      "Built for people, not accountants. Powerful under the hood, simple to use every day.",
    features: [
      { title: "Income & expenses", desc: "Log every transaction in seconds, with account, category and vendor." },
      { title: "Categories & sub-categories", desc: "Organize spending on two levels and really see where the money goes." },
      { title: "Budgets by period", desc: "Plan monthly, quarterly or yearly budgets and track the variance." },
      { title: "Multi-account", desc: "Manage several accounts together and keep an eye on the overall balance." },
      { title: "Reports & charts", desc: "Cashflow, period comparisons and category drill-down, at a glance." },
      { title: "Scan receipts", desc: "OCR reads the amount and details from the receipt: no manual entry." },
      { title: "Excel import / export", desc: "Bring your history in from a spreadsheet, or export everything whenever you want." },
      { title: "End-to-end encrypted", desc: "Amounts, names and notes are encrypted on your phone: nobody can read them on our servers." },
    ],
    secKicker: "Privacy by design",
    secTitle: "Your money is your business. Period.",
    secBody:
      "BudgetBase is built around privacy. We don't live off ads: we live off the app actually being useful to you.",
    secLink: "Read the Privacy Policy",
    privacy: [
      { title: "End-to-end encryption", desc: "The key comes from your password and stays on your devices: neither we nor whoever runs the servers can read your transactions." },
      { title: "No tracking", desc: "No ads, no profiling, no data reselling. We don't follow you around the web." },
      { title: "No cookies in the app", desc: "The app uses no cookies; the website only technical ones, like the language one. No marketing cookies." },
      { title: "Delete whenever you want", desc: "You own your data: export it, or delete your account and data at any time." },
    ],
    howKicker: "How it works",
    howTitle: "Ready in under a minute",
    steps: [
      { title: "Get the app", desc: "From the App Store on iPhone and iPad, from Google Play on Android. Coming soon." },
      { title: "Create your account", desc: "Email and password, or on your phone only with no account. Categories ready to go." },
      { title: "Start tracking", desc: "Add transactions, set budgets, and watch the reports update themselves." },
    ],
    storeSoon: "Coming soon to the App Store, Google Play and Microsoft Store",
    ctaTitleA: "Get your budget in order, ",
    ctaTitleEm: "today",
    ctaSub:
      "It's free, it's private, and it stays simple. Coming soon to the App Store, Google Play and Microsoft Store.",
  },
} as const;

export default function ScaricaPage() {
  const locale = getPublicLocale();
  const c = COPY[locale];
  return (
    <>
      {/* ============================ HERO ============================ */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(63,174,122,0.20),transparent)] blur-2xl" />
          <div className="absolute -right-32 top-0 h-[460px] w-[460px] rounded-full bg-[radial-gradient(closest-side,rgba(58,91,191,0.16),transparent)] blur-2xl" />
          <div className="absolute -left-40 top-40 h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(224,162,59,0.12),transparent)] blur-2xl" />
          <div className="absolute inset-0 bg-grain opacity-70" />
        </div>

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 md:pb-24 md:pt-20 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="text-center lg:text-left">
            <span
              className="animate-rise inline-flex items-center gap-2 rounded-full border border-[#20284a]/10 dark:border-white/15 bg-white/70 dark:bg-[#181d2c]/70 px-3 py-1 text-[12px] font-semibold text-[#1f7a51] dark:text-[#86e3b6] backdrop-blur"
              style={{ animationDelay: "0ms" }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#2f9e6c]" />
              {c.badge}
            </span>

            <h1
              className="animate-rise mt-5 text-balance font-display text-[clamp(2.5rem,6vw,4.2rem)] font-semibold leading-[1.03] tracking-tight text-[#161b2e] dark:text-[#f1f4fb]"
              style={{ animationDelay: "80ms" }}
            >
              {c.heroTitleA}
              <em className="font-medium italic text-[#2f9e6c] dark:text-[#54d39a]">
                {c.heroTitleEm}
              </em>
              .
            </h1>

            <p
              className="animate-rise mx-auto mt-5 max-w-lg text-lg leading-relaxed text-[#4f5a76] dark:text-[#bcc4d6] lg:mx-0"
              style={{ animationDelay: "160ms" }}
            >
              {c.heroSub}
            </p>

            <div
              className="animate-rise mt-8 flex justify-center lg:justify-start"
              style={{ animationDelay: "240ms" }}
            >
              <StoreSoon label={c.storeSoon} />
            </div>

            <div
              className="animate-rise mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-[#64708d] dark:text-[#94a0b5] lg:justify-start"
              style={{ animationDelay: "320ms" }}
            >
              {c.chips.map((chip) => (
                <span key={chip} className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#2f9e6c] dark:text-[#54d39a]" />
                  {chip}
                </span>
              ))}
            </div>
          </div>

          <div
            className="animate-rise flex justify-center lg:justify-end"
            style={{ animationDelay: "200ms" }}
          >
            <div className="animate-float-soft">
              <AppPreview locale={locale} />
            </div>
          </div>
        </div>
      </section>

      {/* ========================= FUNZIONALITÀ ========================= */}
      <section
        id="funzionalita"
        className="scroll-mt-20 border-t border-black/[0.05] dark:border-white/[0.07] bg-white dark:bg-[#181d2c]"
      >
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2f9e6c] dark:text-[#54d39a]">
              {c.featuresKicker}
            </p>
            <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.8rem)] font-semibold leading-tight tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
              {c.featuresTitle}
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
              {c.featuresSub}
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_META.map(({ Icon, bg, fg }, i) => (
              <div
                key={c.features[i].title}
                className="group rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#f7f8fb] dark:bg-[#161b29] p-5 transition-all duration-300 hover:-translate-y-1 hover:bg-white dark:hover:bg-[#181d2c] hover:shadow-[0_22px_44px_-24px_rgba(20,28,55,0.28)]"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                  style={{ background: bg, color: fg }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-[#1b2238] dark:text-[#e6ebf4]">
                  {c.features[i].title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
                  {c.features[i].desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================== SICUREZZA ========================== */}
      <section id="sicurezza" className="scroll-mt-20 bg-[#161b2e] dark:bg-[#0a0e18] text-white">
        <div className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -left-32 top-0 h-[380px] w-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(63,174,122,0.22),transparent)] blur-2xl" />
            <div className="absolute -right-24 bottom-0 h-[360px] w-[360px] rounded-full bg-[radial-gradient(closest-side,rgba(58,91,191,0.20),transparent)] blur-2xl" />
          </div>

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 py-20 md:py-24 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#7fe0b3]">
                {c.secKicker}
              </p>
              <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.9rem)] font-semibold leading-[1.08] tracking-tight">
                {c.secTitle}
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/70">
                {c.secBody}
              </p>
              <a
                href="/privacy"
                className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7fe0b3] transition-colors hover:text-white"
              >
                {c.secLink}
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {PRIVACY_META.map(({ Icon }, i) => (
                <div
                  key={c.privacy[i].title}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2f9e6c]/15 text-[#7fe0b3]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-[14.5px] font-semibold">
                    {c.privacy[i].title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/60">
                    {c.privacy[i].desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========================= COME FUNZIONA ========================= */}
      <section className="border-t border-black/[0.05] dark:border-white/[0.07] bg-white dark:bg-[#181d2c]">
        <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#2f9e6c] dark:text-[#54d39a]">
              {c.howKicker}
            </p>
            <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.8rem)] font-semibold leading-tight tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
              {c.howTitle}
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEP_META.map(({ Icon }, i) => (
              <div key={c.steps[i].title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#20284a] dark:bg-[#33406e] text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-2xl font-semibold text-[#dbe0ec]">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-[16px] font-semibold text-[#1b2238] dark:text-[#e6ebf4]">
                  {c.steps[i].title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
                  {c.steps[i].desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================== CTA FINALE ========================== */}
      <section className="relative overflow-hidden border-t border-black/[0.05] dark:border-white/[0.07] bg-[#f6f7fb] dark:bg-[#0f1422]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-1/2 h-[420px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(63,174,122,0.16),transparent)] blur-2xl" />
          <div className="absolute inset-0 bg-grain opacity-60" />
        </div>
        <div className="mx-auto max-w-3xl px-5 py-24 text-center">
          <h2 className="text-balance font-display text-[clamp(2rem,4.4vw,3.2rem)] font-semibold leading-[1.06] tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
            {c.ctaTitleA}
            <em className="font-medium italic text-[#2f9e6c] dark:text-[#54d39a]">{c.ctaTitleEm}</em>.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[15.5px] leading-relaxed text-[#4f5a76] dark:text-[#bcc4d6]">
            {c.ctaSub}
          </p>
          <div className="mt-9 flex justify-center">
            <StoreSoon label={c.storeSoon} />
          </div>
        </div>
      </section>
    </>
  );
}

// Finché l'app non è sugli store non c'è un link da dare: un'etichetta, non un
// bottone. Quando esce, qui vanno i badge ufficiali con i link.
function StoreSoon({ label }: { label: string }) {
  return (
    <span className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#20284a] dark:bg-[#33406e] px-6 text-base font-semibold text-white">
      <Smartphone className="h-5 w-5" />
      {label}
    </span>
  );
}
