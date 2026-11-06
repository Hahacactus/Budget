import * as React from "react";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import type { LangParams } from "@/lib/i18n/public-locale";
import type { Locale } from "@/lib/i18n/config";
import { SOCIAL } from "@/app/(public)/social";

export function generateMetadata({ params }: LangParams): Metadata {
  const locale = params.lang;
  const meta = {
    it: {
      title: "BudgetBase — Il tuo budget personale, finalmente chiaro",
      description:
        "BudgetBase è l'app per il budget personale su iPhone, iPad, Android e computer: entrate e uscite, budget per categoria, scontrini e report. Gratis, senza pubblicità, con i dati cifrati end-to-end.",
      ogLocale: "it_IT",
    },
    en: {
      title: "BudgetBase — Your personal budget, finally clear",
      description:
        "BudgetBase is the personal budget app for iPhone, iPad, Android and computers: income and expenses, budgets by category, receipts and reports. Free, no ads, with end-to-end encrypted data.",
      ogLocale: "en_US",
    },
  }[locale];
  const url = locale === "en" ? "/en" : "/";
  return {
    title: meta.title,
    description: meta.description,
    // La pagina ha due indirizzi, uno per lingua: Google li collega così.
    alternates: {
      canonical: url,
      languages: { it: "/", en: "/en", "x-default": "/" },
    },
    openGraph: {
      title: meta.title,
      description: meta.description,
      url,
      type: "website",
      locale: meta.ogLocale,
      siteName: "BudgetBase",
      images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "BudgetBase" }],
    },
    twitter: { card: "summary", title: meta.title, description: meta.description },
  };
}

// La pagina dell'app sullo store: senza Paese nell'indirizzo, Apple apre
// quella del Paese di chi la visita.
const APP_STORE = "https://apps.apple.com/app/id6795594158";

const COPY = {
  it: {
    heroTitle: "Il tuo budget personale, finalmente chiaro.",
    heroSub:
      "Registri entrate e uscite, dai un limite a ogni categoria e a fine mese vedi com'è andata. Gratis, senza pubblicità, e cifrata: i tuoi importi li leggi solo tu.",
    heroStore: "Scarica su App Store",
    heroSoon: "Per iPhone e iPad. Presto anche su Google Play e Microsoft Store.",
    shotAlt: ["La dashboard di BudgetBase", "L'elenco dei movimenti"],
    facts: [
      { big: "Gratis", small: "Nessun abbonamento, nessun acquisto nell'app." },
      { big: "Zero pubblicità", small: "E nessun tracciamento: non vendiamo niente di te." },
      { big: "Cifrata", small: "Importi, nomi e note si cifrano sul tuo telefono." },
      { big: "Ovunque", small: "iPhone, iPad, Android, Windows e Mac, sincronizzati." },
    ],
    featuresTitle: "Cosa fa",
    featuresSub:
      "Le cose che servono per tenere i conti di casa, fatte bene. Niente di più.",
    features: [
      { title: "Movimenti", desc: "Ogni entrata e uscita in pochi secondi, con conto, categoria e fornitore. Le spese fisse si ripetono da sole." },
      { title: "Categorie", desc: "Su due livelli, come Casa › Bollette: capisci dove vanno i soldi senza perderti nei dettagli." },
      { title: "Budget", desc: "Un limite per categoria, al mese, al trimestre o all'anno. Vedi subito quanto ti resta." },
      { title: "Più conti", desc: "Conto corrente, contanti, carta: ognuno col suo saldo, e il totale sempre sotto gli occhi." },
      { title: "Report", desc: "Entrate e uscite nel tempo, confronti fra periodi, e il dettaglio di ogni categoria." },
      { title: "Scontrini", desc: "Fotografi lo scontrino e l'app legge l'importo. La foto resta sul telefono." },
      { title: "Condivisione", desc: "Un conto in comune con chi vive con te: ognuno col suo account, i dati sempre cifrati." },
      { title: "Excel", desc: "Porti dentro lo storico da un foglio di calcolo, ed esporti tutto quando vuoi." },
    ],
    privTitle: "Nemmeno noi possiamo leggere i tuoi importi.",
    privBody:
      "La chiave che apre i tuoi dati nasce dalla tua password e resta sui tuoi dispositivi. Sul server arriva solo testo cifrato: chi lo gestisce sa che un movimento esiste e quando, non cosa sia né quanto valga.",
    privPhone: "Sul tuo telefono",
    privServer: "Sul nostro server",
    privRow: { name: "Osteria del Borgo", amount: "−46,50 €" },
    privPoints: [
      "Niente pubblicità, niente profilazione, nessun dato venduto.",
      "Se vuoi, niente account: tutto resta solo sul telefono.",
      "Esporti o cancelli tutto quando vuoi, dall'app.",
    ],
    privLink: "Leggi l'informativa sulla privacy",
    availTitle: "Disponibilità",
    availSub: "Su iPhone e iPad c'è già. Gli altri link arrivano qui appena sono pronti.",
    platforms: [
      { name: "iPhone e iPad", where: "App Store", url: APP_STORE },
      { name: "Android", where: "Google Play" },
      { name: "Windows", where: "Microsoft Store" },
      { name: "Mac", where: "Da questo sito" },
    ],
    soon: "Presto",
    get: "Scarica",
    faqTitle: "Domande frequenti",
    faq: [
      { q: "Cos'è BudgetBase?", a: "BudgetBase è un'app italiana per il budget personale: registri entrate e uscite, dai un limite a ogni categoria, leggi gli scontrini con la fotocamera e guardi report chiari. Funziona su iPhone, iPad, Android, Windows e Mac. Il sito ufficiale è budgetbase.it." },
      { q: "Quanto costa?", a: "Niente. È gratuita: niente abbonamenti, niente acquisti nell'app e nessuna pubblicità." },
      { q: "Serve un account?", a: "No. Puoi usarla solo sul telefono, senza account. Con un account i dati si sincronizzano fra i tuoi dispositivi e puoi condividere un conto con chi vive con te." },
      { q: "Chi può vedere i miei dati?", a: "Solo tu, e chi condivide un conto con te. Importi, nomi e note vengono cifrati sul tuo dispositivo prima di arrivare al server." },
      { q: "Posso portare dentro i dati che ho già?", a: "Sì: importi lo storico da un file Excel, ed esporti tutto quando vuoi." },
    ],
  },
  en: {
    heroTitle: "Your personal budget, finally clear.",
    heroSub:
      "Log income and expenses, give every category a limit, and see how the month went. Free, no ads, and encrypted: only you can read your amounts.",
    heroStore: "Download on the App Store",
    heroSoon: "For iPhone and iPad. Google Play and Microsoft Store coming soon.",
    shotAlt: ["The BudgetBase dashboard", "The list of transactions"],
    facts: [
      { big: "Free", small: "No subscription, no in-app purchases." },
      { big: "Zero ads", small: "And no tracking: we don't sell anything about you." },
      { big: "Encrypted", small: "Amounts, names and notes are encrypted on your phone." },
      { big: "Everywhere", small: "iPhone, iPad, Android, Windows and Mac, in sync." },
    ],
    featuresTitle: "What it does",
    featuresSub:
      "What you need to keep track of household money, done well. Nothing more.",
    features: [
      { title: "Transactions", desc: "Every income and expense in seconds, with account, category and vendor. Fixed costs repeat on their own." },
      { title: "Categories", desc: "On two levels, like Home › Utilities: see where the money goes without drowning in detail." },
      { title: "Budgets", desc: "A limit per category, monthly, quarterly or yearly. See at once how much is left." },
      { title: "Accounts", desc: "Checking, cash, card: each with its own balance, and the total always in view." },
      { title: "Reports", desc: "Income and expenses over time, period comparisons, and the detail of every category." },
      { title: "Receipts", desc: "Snap a receipt and the app reads the amount. The photo stays on your phone." },
      { title: "Sharing", desc: "A shared account with the people you live with: everyone with their own login, data always encrypted." },
      { title: "Excel", desc: "Bring in your history from a spreadsheet, and export everything whenever you like." },
    ],
    privTitle: "Not even we can read your amounts.",
    privBody:
      "The key that opens your data comes from your password and stays on your devices. The server only receives ciphertext: whoever runs it knows a transaction exists and when, not what it is or how much.",
    privPhone: "On your phone",
    privServer: "On our server",
    privRow: { name: "Osteria del Borgo", amount: "−€46.50" },
    privPoints: [
      "No ads, no profiling, no data sold.",
      "If you like, no account: everything stays on your phone.",
      "Export or delete everything whenever you want, from the app.",
    ],
    privLink: "Read the privacy policy",
    availTitle: "Availability",
    availSub: "It's already out on iPhone and iPad. The other links will appear here as soon as they're ready.",
    platforms: [
      { name: "iPhone and iPad", where: "App Store", url: APP_STORE },
      { name: "Android", where: "Google Play" },
      { name: "Windows", where: "Microsoft Store" },
      { name: "Mac", where: "From this website" },
    ],
    soon: "Soon",
    get: "Download",
    faqTitle: "Frequently asked questions",
    faq: [
      { q: "What is BudgetBase?", a: "BudgetBase is an Italian personal budget app: log income and expenses, give every category a limit, read receipts with the camera and look at clear reports. It works on iPhone, iPad, Android, Windows and Mac. The official website is budgetbase.it." },
      { q: "How much does it cost?", a: "Nothing. It's free: no subscriptions, no in-app purchases and no ads." },
      { q: "Do I need an account?", a: "No. You can use it on your phone only, without an account. With an account your data syncs across your devices and you can share an account with the people you live with." },
      { q: "Who can see my data?", a: "Only you, and whoever shares an account with you. Amounts, names and notes are encrypted on your device before they reach the server." },
      { q: "Can I bring in the data I already have?", a: "Yes: import your history from an Excel file, and export everything whenever you like." },
    ],
  },
} as const;

// Testo cifrato d'esempio: la forma è quella vera (`fvenc1:` + base64).
const CIPHER = ["fvenc1:q8RkY2t0Wm1…Jd3fTa", "fvenc1:Zp0xL7cN…4sQ="];

const kicker =
  "text-[13px] font-semibold text-[#2b3f78] dark:text-[#8aa4f0]";
const h2 =
  "text-balance text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.025em] text-[#1c2336] dark:text-[#eef1f6]";

export default function ScaricaPage({ params }: LangParams) {
  const locale = params.lang;
  const c = COPY[locale];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(locale)) }}
      />
      {/* ============================ HERO ============================ */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-14 md:pt-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:pb-24">
        <div>
          <h1 className="text-balance text-[clamp(2.4rem,6vw,4.25rem)] font-bold leading-[1.02] tracking-[-0.035em] text-[#1c2336] dark:text-[#eef1f6]">
            {c.heroTitle}
          </h1>
          <p className="mt-6 max-w-[34rem] text-[18px] leading-[1.6] text-[#5d6679] dark:text-[#a3abba]">
            {c.heroSub}
          </p>
          {/* Lo store che c'è già è il bottone; gli altri sono testo finché
              non escono. */}
          <div className="mt-9 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
            <a
              href={APP_STORE}
              className="inline-flex min-h-12 items-center gap-2 rounded-[14px] bg-[#2b3f78] dark:bg-[#3a4f8f] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#24366a] dark:hover:bg-[#45599b]"
            >
              {c.heroStore}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
            <p className="max-w-[18rem] text-[14px] leading-snug text-[#5d6679] dark:text-[#a3abba]">
              {c.heroSoon}
            </p>
          </div>
        </div>

        <Screens locale={locale} alts={c.shotAlt} />
      </section>

      {/* ========================= IN BREVE ========================= */}
      <section className="border-y border-[#e3e6ee] dark:border-[#262a33] bg-white dark:bg-[#1b1e24]">
        {/* Righe sottili fra le celle: lo spazio di 1px lascia vedere lo sfondo. */}
        <dl className="mx-auto grid max-w-6xl gap-px bg-[#e3e6ee] dark:bg-[#262a33] sm:grid-cols-2 lg:grid-cols-4">
          {c.facts.map((f) => (
            <div key={f.big} className="bg-white dark:bg-[#1b1e24] px-5 py-7 lg:py-9">
              <dt className="text-[20px] font-bold tracking-[-0.02em] text-[#1c2336] dark:text-[#eef1f6]">
                {f.big}
              </dt>
              <dd className="mt-1.5 text-[14px] leading-relaxed text-[#5d6679] dark:text-[#a3abba]">
                {f.small}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ========================= COSA FA ========================= */}
      <section id="funzioni" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className={h2}>{c.featuresTitle}</h2>
            <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-[#5d6679] dark:text-[#a3abba]">
              {c.featuresSub}
            </p>
          </div>
          <ol className="border-t border-[#d6dae4] dark:border-[#2e333d]">
            {c.features.map((f, i) => (
              <li
                key={f.title}
                className="grid gap-x-8 gap-y-1.5 border-b border-[#e3e6ee] dark:border-[#262a33] py-6 sm:grid-cols-[2.25rem_minmax(0,11rem)_minmax(0,1fr)]"
              >
                <span className="font-mono text-[13px] leading-7 text-[#8a92a3] dark:text-[#7b8394]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="text-[17px] font-semibold leading-7 text-[#1c2336] dark:text-[#eef1f6]">
                  {f.title}
                </h3>
                <p className="text-[15px] leading-7 text-[#5d6679] dark:text-[#a3abba]">
                  {f.desc}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ========================= PRIVACY ========================= */}
      <section id="privacy" className="scroll-mt-16 bg-[#1f2d57] dark:bg-[#171d2e] text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:py-28 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-balance text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.025em]">
              {c.privTitle}
            </h2>
            <p className="mt-5 max-w-lg text-[16px] leading-[1.7] text-white/75">
              {c.privBody}
            </p>
            <ul className="mt-8 space-y-3">
              {c.privPoints.map((p) => (
                <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-white/85">
                  <span aria-hidden className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-[#6fd3a2]" />
                  {p}
                </li>
              ))}
            </ul>
            <a
              href="/privacy"
              className="mt-9 inline-flex items-center gap-1.5 text-[15px] font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
            >
              {c.privLink}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </div>

          {/* Lo stesso movimento, visto dai due lati. */}
          <div className="self-center overflow-hidden rounded-2xl border border-white/15">
            <div className="bg-white px-5 py-5 text-[#1c2336] sm:px-6">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#8a92a3]">
                {c.privPhone}
              </p>
              <div className="mt-3 flex items-baseline justify-between gap-4">
                <span className="min-w-0 truncate text-[17px] font-semibold">
                  {c.privRow.name}
                </span>
                <span className="shrink-0 text-[17px] font-semibold tabular-nums text-[#d4473a]">
                  {c.privRow.amount}
                </span>
              </div>
            </div>
            <div className="border-t border-white/15 bg-[#162142] px-5 py-5 sm:px-6">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/50">
                {c.privServer}
              </p>
              <div className="mt-3 space-y-1.5 font-mono text-[13px] leading-relaxed text-[#9fb3ea]">
                {CIPHER.map((t) => (
                  <p key={t} className="break-all">
                    {t}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================= DOMANDE ========================= */}
      <section id="domande" className="scroll-mt-20 border-t border-[#e3e6ee] dark:border-[#262a33]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h2 className={h2 + " lg:sticky lg:top-28 lg:self-start"}>{c.faqTitle}</h2>
          <dl className="border-t border-[#d6dae4] dark:border-[#2e333d]">
            {c.faq.map((f) => (
              <div key={f.q} className="border-b border-[#e3e6ee] dark:border-[#262a33] py-6">
                <dt className="text-[17px] font-semibold leading-7 text-[#1c2336] dark:text-[#eef1f6]">
                  {f.q}
                </dt>
                <dd className="mt-1.5 text-[15px] leading-7 text-[#5d6679] dark:text-[#a3abba]">
                  {f.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ======================= DISPONIBILITÀ ======================= */}
      <section id="disponibilita" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <div>
            <h2 className={h2}>{c.availTitle}</h2>
            <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-[#5d6679] dark:text-[#a3abba]">
              {c.availSub}
            </p>
          </div>
          <ul className="border-t border-[#d6dae4] dark:border-[#2e333d]">
            {c.platforms.map((p) => (
              <li
                key={p.name}
                className="flex items-center justify-between gap-4 border-b border-[#e3e6ee] dark:border-[#262a33] py-5"
              >
                <div className="min-w-0">
                  <p className="text-[17px] font-semibold text-[#1c2336] dark:text-[#eef1f6]">
                    {p.name}
                  </p>
                  <p className="text-[14px] text-[#5d6679] dark:text-[#a3abba]">{p.where}</p>
                </div>
                {"url" in p ? (
                  <a
                    href={p.url}
                    className="shrink-0 rounded-[12px] bg-[#2b3f78] dark:bg-[#3a4f8f] px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#24366a] dark:hover:bg-[#45599b]"
                  >
                    {c.get}
                  </a>
                ) : (
                  <span className={kicker + " shrink-0"}>{c.soon}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

// Dati strutturati per Google (nome del sito, chi è, che app è). I profili
// social stanno in `sameAs` (gli stessi di SOCIAL nel layout); gli store che
// ci sono già in `installUrl`.
function structuredData(locale: Locale) {
  const site = "https://budgetbase.it/";
  const description =
    locale === "en"
      ? "BudgetBase is an Italian personal budget app for iPhone, iPad, Android, Windows and Mac: income and expenses, budgets by category, receipts, reports and shared accounts. Free, no ads, with end-to-end encrypted data."
      : "BudgetBase è un'app italiana per il budget personale su iPhone, iPad, Android, Windows e Mac: entrate e uscite, budget per categoria, scontrini, report e conti condivisi. Gratis, senza pubblicità, con i dati cifrati end-to-end.";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site}#website`,
        name: "BudgetBase",
        alternateName: "budgetbase.it",
        url: site,
        inLanguage: ["it", "en"],
        publisher: { "@id": `${site}#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${site}#organization`,
        name: "BudgetBase",
        url: site,
        logo: `${site}icons/icon-512.png`,
        description,
        sameAs: SOCIAL.map((p) => p.url),
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${site}#app`,
        name: "BudgetBase",
        url: site,
        description,
        applicationCategory: "FinanceApplication",
        operatingSystem: "iOS, iPadOS, Android, Windows, macOS",
        inLanguage: ["it", "en"],
        image: `${site}site/${locale}-1-dashboard.jpg`,
        screenshot: [`${site}site/${locale}-1-dashboard.jpg`, `${site}site/${locale}-2-movimenti.jpg`],
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        installUrl: [APP_STORE],
        publisher: { "@id": `${site}#organization` },
      },
    ],
  };
}

// Due schermate vere dell'app (account demo), in una cornice da telefono.
// Sul telefono una sola: la seconda starebbe stretta. Il margine negativo
// taglia la fascia vuota della barra di stato in cima allo screenshot.
function Screens({ locale, alts }: { locale: Locale; alts: readonly string[] }) {
  const frame =
    "overflow-hidden rounded-[2.2rem] border-[6px] border-[#1c2336] dark:border-[#2e333d] bg-[#f7f8fb] shadow-[0_24px_60px_-28px_rgba(28,35,54,0.45)]";
  return (
    <div className="relative mx-auto w-full max-w-[22rem] lg:mr-0 lg:max-w-[26rem]">
      <div className={"absolute right-0 top-16 hidden w-[58%] lg:block " + frame} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/site/${locale}-2-movimenti.jpg`} alt="" width={720} height={1564} className="-mt-[15%] block h-auto w-full" />
      </div>
      <div className={"relative mx-auto w-[72%] lg:mx-0 " + frame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/site/${locale}-1-dashboard.jpg`}
          alt={alts[0]}
          width={720}
          height={1564}
          className="-mt-[15%] block h-auto w-full"
        />
      </div>
    </div>
  );
}
