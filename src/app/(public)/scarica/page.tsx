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
} from "lucide-react";
import { DownloadCta } from "@/components/landing/download-cta";
import { AppPreview } from "@/components/landing/app-preview";

export const metadata: Metadata = {
  title: "Scarica iVault — Budget personale semplice e privato",
  description:
    "Installa iVault su Mac e Windows: traccia entrate e uscite, budget per categoria, scansione scontrini e report. Gratis, senza pubblicità, con i dati isolati per utente.",
  openGraph: {
    title: "iVault — Il budget personale, finalmente chiaro",
    description:
      "Traccia entrate e uscite, pianifica i budget, scansiona gli scontrini. Gratis, privata, semplice. Installala su Mac e Windows.",
    type: "website",
    locale: "it_IT",
    siteName: "iVault",
  },
};

const features = [
  {
    Icon: Wallet,
    title: "Entrate e uscite",
    desc: "Registra ogni movimento in pochi secondi, con conto, categoria e fornitore.",
    bg: "#e6f6ee",
    fg: "#1f7a51",
  },
  {
    Icon: FolderTree,
    title: "Categorie e sotto-categorie",
    desc: "Organizza le spese su due livelli e capisci davvero dove vanno i soldi.",
    bg: "#eaf0ff",
    fg: "#3a5bbf",
  },
  {
    Icon: Target,
    title: "Budget per periodo",
    desc: "Pianifica budget mensili, trimestrali o annuali e segui gli scostamenti.",
    bg: "#e7e9f3",
    fg: "#20284a",
  },
  {
    Icon: Landmark,
    title: "Multi-conto",
    desc: "Gestisci più conti insieme e tieni d'occhio il saldo complessivo.",
    bg: "#fbf2e0",
    fg: "#b9772a",
  },
  {
    Icon: BarChart3,
    title: "Report e grafici",
    desc: "Cashflow, confronti tra periodi e drill-down per categoria, a colpo d'occhio.",
    bg: "#e6f6ee",
    fg: "#1f7a51",
  },
  {
    Icon: ScanLine,
    title: "Scansiona gli scontrini",
    desc: "L'OCR legge importo e dettagli dallo scontrino: niente inserimento manuale.",
    bg: "#fcebe7",
    fg: "#c0392b",
  },
  {
    Icon: FileSpreadsheet,
    title: "Import / Export Excel",
    desc: "Porta dentro lo storico da un foglio di calcolo o esporta tutto quando vuoi.",
    bg: "#eaf0ff",
    fg: "#3a5bbf",
  },
  {
    Icon: ShieldCheck,
    title: "Dati isolati per utente",
    desc: "Ogni utente vede solo i propri dati. Isolamento garantito a livello di database.",
    bg: "#e6f6ee",
    fg: "#1f7a51",
  },
];

const privacyPoints = [
  {
    Icon: Lock,
    title: "Isolamento totale dei dati",
    desc: "Le regole di sicurezza del database (RLS) garantiscono che nessuno — nemmeno un altro utente — possa leggere i tuoi movimenti.",
  },
  {
    Icon: EyeOff,
    title: "Nessun tracciamento",
    desc: "Niente pubblicità, niente profilazione, nessuna rivendita di dati. Non ti seguiamo in giro per il web.",
  },
  {
    Icon: ShieldCheck,
    title: "Solo cookie essenziali",
    desc: "Usiamo unicamente i cookie tecnici necessari a tenerti connesso in modo sicuro. Nessun cookie di marketing.",
  },
  {
    Icon: Trash2,
    title: "Cancellazione quando vuoi",
    desc: "Sei tu il proprietario dei dati: puoi esportarli o eliminare account e dati in qualsiasi momento.",
  },
];

const steps = [
  {
    Icon: Download,
    title: "Installa l'app",
    desc: "Un clic dal browser su Mac o Windows. Niente file da scaricare, niente configurazioni.",
  },
  {
    Icon: UserPlus,
    title: "Crea il tuo account",
    desc: "Email e password. Lo spazio è solo tuo, con categorie già pronte per iniziare.",
  },
  {
    Icon: Sparkles,
    title: "Inizia a tracciare",
    desc: "Aggiungi movimenti, imposta i budget e guarda i report aggiornarsi da soli.",
  },
];

export default function ScaricaPage() {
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
              Budget personale · Privacy-first
            </span>

            <h1
              className="animate-rise mt-5 text-balance font-display text-[clamp(2.5rem,6vw,4.2rem)] font-semibold leading-[1.03] tracking-tight text-[#161b2e] dark:text-[#f1f4fb]"
              style={{ animationDelay: "80ms" }}
            >
              Il tuo budget personale,{" "}
              <em className="font-medium italic text-[#2f9e6c] dark:text-[#54d39a]">
                finalmente chiaro
              </em>
              .
            </h1>

            <p
              className="animate-rise mx-auto mt-5 max-w-lg text-lg leading-relaxed text-[#4f5a76] dark:text-[#bcc4d6] lg:mx-0"
              style={{ animationDelay: "160ms" }}
            >
              Traccia entrate e uscite, pianifica i budget per categoria,
              scansiona gli scontrini. Tutto in un&apos;app che resta semplice —
              e con i dati che restano <strong>solo tuoi</strong>.
            </p>

            <div
              className="animate-rise mt-8 flex justify-center lg:justify-start"
              style={{ animationDelay: "240ms" }}
            >
              <DownloadCta />
            </div>

            <div
              className="animate-rise mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-[#64708d] dark:text-[#94a0b5] lg:justify-start"
              style={{ animationDelay: "320ms" }}
            >
              {["Gratis", "Nessuna pubblicità", "Dati isolati per utente"].map(
                (t) => (
                  <span key={t} className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-[#2f9e6c] dark:text-[#54d39a]" />
                    {t}
                  </span>
                )
              )}
            </div>
          </div>

          <div
            className="animate-rise flex justify-center lg:justify-end"
            style={{ animationDelay: "200ms" }}
          >
            <div className="animate-float-soft">
              <AppPreview />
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
              Funzionalità
            </p>
            <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.8rem)] font-semibold leading-tight tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
              Tutto quello che serve, niente di superfluo
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
              Pensata per le persone, non per i contabili. Potente sotto il
              cofano, semplice da usare ogni giorno.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ Icon, title, desc, bg, fg }) => (
              <div
                key={title}
                className="group rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#f7f8fb] dark:bg-[#161b29] p-5 transition-all duration-300 hover:-translate-y-1 hover:bg-white dark:hover:bg-[#181d2c] hover:shadow-[0_22px_44px_-24px_rgba(20,28,55,0.28)]"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
                  style={{ background: bg, color: fg }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-[#1b2238] dark:text-[#e6ebf4]">
                  {title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
                  {desc}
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
                Privacy by design
              </p>
              <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.9rem)] font-semibold leading-[1.08] tracking-tight">
                I tuoi soldi sono affari tuoi. Punto.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/70">
                iVault è costruita attorno alla riservatezza. Non viviamo di
                pubblicità: viviamo del fatto che l&apos;app ti sia davvero utile.
              </p>
              <a
                href="/privacy"
                className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-[#7fe0b3] transition-colors hover:text-white"
              >
                Leggi la Privacy Policy
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {privacyPoints.map(({ Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2f9e6c]/15 text-[#7fe0b3]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-[14.5px] font-semibold">{title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/60">
                    {desc}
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
              Come funziona
            </p>
            <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.8rem)] font-semibold leading-tight tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
              Pronto in meno di un minuto
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map(({ Icon, title, desc }, i) => (
              <div key={title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#20284a] dark:bg-[#33406e] text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-2xl font-semibold text-[#dbe0ec]">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-[16px] font-semibold text-[#1b2238] dark:text-[#e6ebf4]">
                  {title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
                  {desc}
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
            Metti ordine nel budget,{" "}
            <em className="font-medium italic text-[#2f9e6c] dark:text-[#54d39a]">oggi</em>.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[15.5px] leading-relaxed text-[#4f5a76] dark:text-[#bcc4d6]">
            È gratis, è privata e resta semplice. Installala su Mac o Windows in
            un clic.
          </p>
          <div className="mt-9 flex justify-center">
            <DownloadCta />
          </div>
        </div>
      </section>
    </>
  );
}
