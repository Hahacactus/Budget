import * as React from "react";
import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import type { LangParams } from "@/lib/i18n/public-locale";
import type { Locale } from "@/lib/i18n/config";
import { APP_STORE, SOCIAL } from "@/app/(public)/social";
import { IPhone } from "@/components/landing/iphone";
import { BudgetDemo, PrivacyFlip, ScreenTour } from "@/components/landing/site-demos";
import "../landing.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["opsz", "wdth"],
  display: "swap",
});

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

// Una frase e una cosa da guardare o toccare per ogni sezione: il sito di prima
// si perdeva nel testo (8 novembre).
const COPY = {
  it: {
    heroTitle: "Sai dove finiscono i tuoi soldi?",
    heroSub: "Segna le spese, dai un limite a ogni categoria e guarda come va il mese.",
    heroNote: "Gratis e senza pubblicità. Per iPhone e iPad.",
    badgeTop: "Scarica su",
    heroAlt: "BudgetBase su iPhone: saldo, entrate e uscite del mese",
    tryTitle: "Quanto ti resta a fine mese?",
    tryLine: "Scegli le spese e scoprilo.",
    demoItems: ["Spesa", "Benzina", "Cena fuori", "Scarpe", "Caffè", "Cinema"],
    demoLabels: { budget: "il budget del mese", left: "Ti restano", over: "Hai sforato di", of: "su" },
    tour: [
      { title: "Ogni spesa in pochi secondi.", line: "Quelle fisse si ripetono da sole.", key: "2-movimenti", alt: "L'elenco dei movimenti" },
      { title: "Un limite per ogni categoria.", line: "Al mese, al trimestre o all'anno.", key: "3-budget", alt: "La pagina dei budget" },
      { title: "Il mese a colpo d'occhio.", line: "Entrate, uscite e confronti, senza fare conti.", key: "4-report", alt: "Il report del mese" },
      { title: "Tutti i conti, un solo totale.", line: "Banca, carta e contanti insieme.", key: "5-conti", alt: "L'elenco dei conti" },
    ],
    privTitle: "Nemmeno noi possiamo leggere i tuoi importi.",
    privLine: "Si cifrano sul telefono, prima di partire.",
    privMine: "Tu vedi",
    privTheirs: "Noi vediamo",
    privRows: [
      { name: "Esselunga", amount: "−58,40 €", date: "26 set" },
      { name: "Osteria del Borgo", amount: "−46,50 €", date: "21 set" },
      { name: "Stipendio", amount: "+1850,00 €", date: "10 set" },
    ],
    privLink: "Leggi la privacy",
    billTitle: "Il conto è presto fatto.",
    billLine: "Niente abbonamenti e niente acquisti nell'app. Se vuoi, anche niente account.",
    billHead: "Scontrino n. 1",
    bill: ["Movimenti e ricorrenti", "Budget per categoria", "Report e grafici", "Più conti", "Lettura degli scontrini", "Conti condivisi", "Import ed export Excel", "Sincronizzazione", "Pubblicità"],
    billZero: "0,00",
    billTotal: "Totale",
    billTotalValue: "0,00 €",
    billThanks: "Grazie, e buoni risparmi",
    faqTitle: "Domande",
    faq: [
      { q: "Cos'è BudgetBase?", a: "BudgetBase è un'app italiana per il budget personale: registri entrate e uscite, dai un limite a ogni categoria, leggi gli scontrini con la fotocamera e guardi report chiari. Il sito ufficiale è budgetbase.it." },
      { q: "Quanto costa?", a: "Niente. È gratuita: niente abbonamenti, niente acquisti nell'app e nessuna pubblicità." },
      { q: "Serve un account?", a: "No. Puoi usarla solo sul telefono, senza account. Con un account i dati si sincronizzano fra i tuoi dispositivi e puoi condividere un conto con chi vive con te." },
      { q: "Chi può vedere i miei dati?", a: "Solo tu, e chi condivide un conto con te. Importi, nomi e note vengono cifrati sul tuo dispositivo prima di arrivare al server." },
      { q: "Posso portare dentro i dati che ho già?", a: "Sì: importi lo storico da un file Excel, ed esporti tutto quando vuoi." },
      { q: "Su quali dispositivi funziona?", a: "Oggi su iPhone e iPad, dall'App Store. Presto anche su Android, Windows e Mac." },
    ],
    igTitle: "Seguici su Instagram.",
    endTitle: "Scaricala. Costa zero.",
    endNote: "Presto anche su Android, Windows e Mac.",
  },
  en: {
    heroTitle: "Do you know where your money goes?",
    heroSub: "Log what you spend, give each category a limit and see how the month is going.",
    heroNote: "Free, with no ads. For iPhone and iPad.",
    badgeTop: "Download on the",
    heroAlt: "BudgetBase on iPhone: balance, income and expenses for the month",
    tryTitle: "What's left at the end of the month?",
    tryLine: "Pick your expenses and find out.",
    demoItems: ["Groceries", "Fuel", "Dinner out", "Shoes", "Coffee", "Cinema"],
    demoLabels: { budget: "this month's budget", left: "You have left", over: "You're over by", of: "of" },
    tour: [
      { title: "Every expense in seconds.", line: "Fixed costs repeat on their own.", key: "2-movimenti", alt: "The list of transactions" },
      { title: "A limit for every category.", line: "Monthly, quarterly or yearly.", key: "3-budget", alt: "The budgets page" },
      { title: "The month at a glance.", line: "Income, expenses and comparisons, no maths.", key: "4-report", alt: "The monthly report" },
      { title: "All your accounts, one total.", line: "Bank, card and cash together.", key: "5-conti", alt: "The list of accounts" },
    ],
    privTitle: "Not even we can read your amounts.",
    privLine: "They're encrypted on your phone before they leave it.",
    privMine: "You see",
    privTheirs: "We see",
    privRows: [
      { name: "Groceries", amount: "−€58.40", date: "26 Sep" },
      { name: "Osteria del Borgo", amount: "−€46.50", date: "21 Sep" },
      { name: "Salary", amount: "+€1,850.00", date: "10 Sep" },
    ],
    privLink: "Read the privacy policy",
    billTitle: "Here's the bill.",
    billLine: "No subscriptions and no in-app purchases. No account either, if you prefer.",
    billHead: "Receipt no. 1",
    bill: ["Transactions and recurring", "Budgets by category", "Reports and charts", "Multiple accounts", "Receipt scanning", "Shared accounts", "Excel import and export", "Sync", "Ads"],
    billZero: "0.00",
    billTotal: "Total",
    billTotalValue: "€0.00",
    billThanks: "Thank you, and happy saving",
    faqTitle: "Questions",
    faq: [
      { q: "What is BudgetBase?", a: "BudgetBase is an Italian personal budget app: log income and expenses, give every category a limit, read receipts with the camera and look at clear reports. The official website is budgetbase.it." },
      { q: "How much does it cost?", a: "Nothing. It's free: no subscriptions, no in-app purchases and no ads." },
      { q: "Do I need an account?", a: "No. You can use it on your phone only, without an account. With an account your data syncs across your devices and you can share an account with the people you live with." },
      { q: "Who can see my data?", a: "Only you, and whoever shares an account with you. Amounts, names and notes are encrypted on your device before they reach the server." },
      { q: "Can I bring in the data I already have?", a: "Yes: import your history from an Excel file, and export everything whenever you like." },
      { q: "Which devices does it work on?", a: "Today on iPhone and iPad, from the App Store. Android, Windows and Mac are coming soon." },
    ],
    igTitle: "Follow us on Instagram.",
    endTitle: "Get it. It costs nothing.",
    endNote: "Android, Windows and Mac coming soon.",
  },
} as const;

// Importi e colori della prova del budget, uguali nelle due lingue.
const DEMO = [
  { amount: 58.4, color: "#23A36E" },
  { amount: 60, color: "#3A63C9" },
  { amount: 46.5, color: "#E8763A" },
  { amount: 89.9, color: "#D6457E" },
  { amount: 1.5, color: "#B8873F" },
  { amount: 18, color: "#9A5BD6" },
];

// Testo cifrato d'esempio: la forma è quella vera (`fvenc1:` + base64).
const CIPHER = [
  ["fvenc1:q8RkY2t0Wm1Jd3fTaP", "fvenc1:Zp0xL7cN4s"],
  ["fvenc1:mV3bK9yHw2QeT7uXoR", "fvenc1:h2TfP9aQ1k"],
  ["fvenc1:Ax7LqZ0nGd5sUe1JcW", "fvenc1:Bn8wE3vY6r"],
];

const ink = "text-[#12281F] dark:text-[#EAF3EC]";
const muted = "text-[#566B60] dark:text-[#A5B8AD]";
const paper = "bg-[#F1F6EF] dark:bg-[#0F1C17]";

export default function ScaricaPage({ params }: LangParams) {
  const locale = params.lang;
  const c = COPY[locale];
  const shot = (key: string) => `/site/${locale}-${key}.jpg`;
  return (
    <div className={display.variable}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(locale)) }}
      />

      {/* ============================ HERO ============================ */}
      <section className="relative overflow-hidden bg-[#08694C] text-white">
        <div className="relative mx-auto grid max-w-6xl items-start gap-6 px-5 pt-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10 lg:pt-20">
          <div className="relative z-10 lg:pb-24 lg:pt-12">
            <h1 className="bb-display text-[clamp(3.25rem,8.2vw,6.75rem)]">{c.heroTitle}</h1>
            <p className="mt-7 max-w-[30rem] text-[20px] leading-snug text-white/85">{c.heroSub}</p>
            <StoreBadge top={c.badgeTop} className="mt-9" />
            <p className="mt-4 text-[15px] text-white/75">{c.heroNote}</p>
          </div>

          {/* La rosetta da banconota, col telefono nel mezzo. In basso il
              telefono esce dalla sezione: si taglia di proposito. */}
          <div className="relative mx-auto -mb-40 lg:-mb-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/site/guilloche.svg"
              alt=""
              aria-hidden
              width={1000}
              height={1000}
              className="bb-settle pointer-events-none absolute left-1/2 top-[38%] w-[min(1150px,175vw)] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-30"
            />
            <div className="bb-rise relative">
              <IPhone shots={[shot("1-dashboard")]} alt={c.heroAlt} width="clamp(270px, 33vw, 392px)" eager />
            </div>
          </div>
        </div>
      </section>

      {/* ========================= PROVA ========================= */}
      <section className={paper}>
        <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
          <h2 className={"bb-display text-[clamp(2.5rem,6vw,4.75rem)] " + ink}>{c.tryTitle}</h2>
          <p className={"mb-12 mt-4 text-[20px] leading-snug md:mb-16 " + muted}>{c.tryLine}</p>
          <BudgetDemo
            locale={locale}
            items={DEMO.map((d, i) => ({ ...d, name: c.demoItems[i] }))}
            labels={c.demoLabels}
          />
        </div>
      </section>

      {/* ========================= FUNZIONI ========================= */}
      <section id="funzioni" className="scroll-mt-20 bg-white dark:bg-[#14241D]">
        <div className="mx-auto max-w-6xl px-5 py-24 lg:py-0">
          <ScreenTour steps={c.tour.map((t) => ({ title: t.title, line: t.line, alt: t.alt, shot: shot(t.key) }))} />
        </div>
      </section>

      {/* ========================= PRIVACY ========================= */}
      <section id="privacy" className="scroll-mt-20 bg-[#1f2d57] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 md:py-32 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className="bb-display text-[clamp(2.5rem,5.4vw,4.5rem)]">{c.privTitle}</h2>
            <p className="mt-6 text-[20px] leading-snug text-white/80">{c.privLine}</p>
            <a
              href="/privacy"
              className="mt-7 inline-block text-[16px] font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white"
            >
              {c.privLink}
            </a>
          </div>
          <PrivacyFlip
            mine={c.privMine}
            theirs={c.privTheirs}
            rows={c.privRows.map((r, i) => ({ ...r, cipherName: CIPHER[i][0], cipherAmount: CIPHER[i][1] }))}
          />
        </div>
      </section>

      {/* ========================= IL CONTO ========================= */}
      <section className="bg-[#BFE8CF] dark:bg-[#143127]">
        <div className="mx-auto grid max-w-6xl items-center gap-16 px-5 py-24 md:py-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-20">
          <div>
            <h2 className={"bb-display text-[clamp(3rem,7.4vw,6rem)] " + ink}>{c.billTitle}</h2>
            <p className="mt-6 max-w-md text-[20px] leading-snug text-[#2B4A3C] dark:text-[#BFD3C7]">{c.billLine}</p>
          </div>
          <div className="bb-receipt mx-auto w-full max-w-[27rem] px-6 py-9 text-[14px] leading-6 sm:px-8 sm:text-[15px]">
            <p className="text-center text-[19px] font-bold">BudgetBase</p>
            <p className="text-center text-[13px] opacity-65">budgetbase.it</p>
            <p className="mt-5 border-b border-dashed border-black/35 pb-3 text-[13px] opacity-65">{c.billHead}</p>
            <ul className="mt-3">
              {c.bill.map((item) => (
                <li key={item} className="flex items-baseline gap-2">
                  <span className="min-w-0">{item}</span>
                  <span aria-hidden className="min-w-3 flex-1 border-b border-dotted border-black/35" />
                  <span className="shrink-0 tabular-nums">{c.billZero}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-baseline justify-between gap-3 border-t border-dashed border-black/35 pt-4 text-[22px] font-bold">
              <span>{c.billTotal}</span>
              <span className="tabular-nums">{c.billTotalValue}</span>
            </p>
            <p className="mt-6 text-center text-[13px] opacity-65">{c.billThanks}</p>
          </div>
        </div>
      </section>

      {/* ========================= DOMANDE ========================= */}
      <section id="domande" className={"scroll-mt-20 " + paper}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-24 md:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h2 className={"bb-display text-[clamp(2.5rem,5vw,4rem)] " + ink}>{c.faqTitle}</h2>
          {/* Chiuse: chi vuole apre, ma Google e le AI il testo lo leggono. */}
          <div>
            {c.faq.map((f) => (
              <details key={f.q} className="group border-b border-[#12281F]/15 dark:border-white/15">
                <summary
                  className={
                    "flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[19px] font-semibold [&::-webkit-details-marker]:hidden " +
                    ink
                  }
                >
                  {f.q}
                  <span aria-hidden className="shrink-0 text-[26px] font-normal leading-none transition-transform group-open:rotate-45 motion-reduce:transition-none">
                    +
                  </span>
                </summary>
                <p className={"max-w-2xl pb-6 text-[17px] leading-relaxed " + muted}>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ======================= INSTAGRAM ======================= */}
      <section className="bg-[#F7C6D5] dark:bg-[#4A1F33]">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-20 md:flex-row md:items-center md:justify-between md:py-24">
          <h2 className={"bb-display text-[clamp(2.5rem,6vw,4.75rem)] " + ink}>{c.igTitle}</h2>
          <a
            href={SOCIAL[0].url}
            rel="me noopener"
            target="_blank"
            className="inline-flex min-h-16 max-w-full shrink-0 items-center gap-3 rounded-full bg-[#12281F] px-7 text-[19px] font-bold text-white transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12281F] motion-reduce:transition-none dark:bg-white dark:text-[#12281F] dark:focus-visible:outline-white"
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
            </svg>
            <span className="min-w-0 truncate">@budgetbase26</span>
          </a>
        </div>
      </section>

      {/* ======================= SCARICA ======================= */}
      <section id="disponibilita" className="relative scroll-mt-20 overflow-hidden bg-[#08694C] text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/site/guilloche.svg"
          alt=""
          aria-hidden
          width={1000}
          height={1000}
          loading="lazy"
          className="pointer-events-none absolute left-1/2 top-1/2 w-[1000px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-25"
        />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-5 py-28 text-center md:py-36">
          <h2 className="bb-display text-[clamp(3rem,8vw,6.5rem)]">{c.endTitle}</h2>
          <StoreBadge top={c.badgeTop} className="mt-10" />
          <p className="mt-5 text-[16px] text-white/80">{c.endNote}</p>
        </div>
      </section>
    </div>
  );
}

// Il bottone dell'App Store, com'è fatto quello di Apple.
function StoreBadge({ top, className = "" }: { top: string; className?: string }) {
  return (
    <a
      href={APP_STORE}
      className={
        "inline-flex h-[68px] items-center gap-3 rounded-[14px] border border-white/40 bg-black pl-5 pr-7 text-white transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none " +
        className
      }
    >
      <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor" aria-hidden>
        <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
      </svg>
      <span className="flex flex-col items-start leading-none" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif" }}>
        <span className="text-[14px]">{top}</span>
        <span className="mt-1 text-[29px] font-medium tracking-[-0.02em]">App Store</span>
      </span>
    </a>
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
        screenshot: ["1-dashboard", "2-movimenti", "3-budget", "4-report", "5-conti"].map((n) => `${site}site/${locale}-${n}.jpg`),
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        installUrl: [APP_STORE],
        publisher: { "@id": `${site}#organization` },
      },
    ],
  };
}
