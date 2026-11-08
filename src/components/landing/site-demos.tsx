"use client";

import * as React from "react";
import type { Locale } from "@/lib/i18n/config";
import { IPhone } from "./iphone";

// Le tre parti della home che rispondono a chi le tocca. I testi arrivano dalla
// pagina (COPY), qui solo il comportamento.

const money = (locale: Locale, n: number) =>
  new Intl.NumberFormat(locale === "en" ? "en-IE" : "it-IT", {
    style: "currency",
    currency: "EUR",
  }).format(n);

// ---- Prova del budget: si toccano le spese, la barra si riempie.
const LIMIT = 250;

export function BudgetDemo({
  locale,
  items,
  labels,
}: {
  locale: Locale;
  items: readonly { name: string; amount: number; color: string }[];
  labels: { budget: string; left: string; over: string; of: string };
}) {
  const [on, setOn] = React.useState<ReadonlySet<number>>(() => new Set([0, 4]));
  const toggle = (i: number) =>
    setOn((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  const total = items.reduce((sum, it, i) => (on.has(i) ? sum + it.amount : sum), 0);
  const over = total > LIMIT;
  const scale = Math.max(total, LIMIT);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
      <div className="flex flex-wrap gap-2.5">
        {items.map((it, i) => (
          <button
            key={it.name}
            type="button"
            aria-pressed={on.has(i)}
            onClick={() => toggle(i)}
            className={
              "flex min-h-14 max-w-full items-center gap-2.5 rounded-full border-2 px-5 text-[17px] font-semibold transition-colors " +
              (on.has(i)
                ? "border-[#12281F] bg-[#12281F] text-white dark:border-[#EAF3EC] dark:bg-[#EAF3EC] dark:text-[#12281F]"
                : "border-[#12281F]/20 text-[#12281F] hover:border-[#12281F]/60 dark:border-white/25 dark:text-[#EAF3EC] dark:hover:border-white/60")
            }
          >
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: it.color }} />
            <span className="min-w-0 truncate">{it.name}</span>
            <span className="shrink-0 tabular-nums opacity-70">{money(locale, it.amount)}</span>
          </button>
        ))}
      </div>

      <div className="min-w-0">
        <p className="text-[17px] font-semibold text-[#566B60] dark:text-[#A5B8AD]">
          {over ? labels.over : labels.left}
        </p>
        <p
          aria-live="polite"
          className={
            "bb-display mt-1 break-words text-[clamp(3.25rem,9vw,6.5rem)] tabular-nums " +
            (over ? "text-[#D4382C] dark:text-[#FF7A6B]" : "text-[#08694C] dark:text-[#6FE0AE]")
          }
        >
          {money(locale, Math.abs(LIMIT - total))}
        </p>

        <div className="relative mt-7">
          <div className="flex h-7 overflow-hidden rounded-full bg-[#12281F]/10 dark:bg-white/10">
            {items.map((it, i) => (
              <span
                key={it.name}
                className="block h-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{ width: on.has(i) ? `${(it.amount / scale) * 100}%` : 0, background: it.color }}
              />
            ))}
          </div>
          {over && (
            <span
              aria-hidden
              className="absolute -bottom-1.5 -top-1.5 w-[3px] rounded-full bg-[#12281F] dark:bg-white"
              style={{ left: `${(LIMIT / scale) * 100}%` }}
            />
          )}
        </div>
        <p className="mt-4 text-[15px] tabular-nums text-[#566B60] dark:text-[#A5B8AD]">
          {money(locale, total)} {labels.of} {money(locale, LIMIT)}, {labels.budget}
        </p>
      </div>
    </div>
  );
}

// ---- Giro delle funzioni: scorrendo le frasi cambia la schermata nell'iPhone.
// Sul telefono ogni frase ha la sua schermata sotto.
export function ScreenTour({
  steps,
}: {
  steps: readonly { title: string; line: string; shot: string; alt: string }[];
}) {
  const [active, setActive] = React.useState(0);
  const refs = React.useRef<(HTMLLIElement | null)[]>([]);

  React.useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(refs.current.indexOf(e.target as HTMLLIElement));
        }
      },
      // Conta chi attraversa la fascia al centro dello schermo.
      { rootMargin: "-48% 0px -48% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-20">
      <ol className="min-w-0">
        {steps.map((s, i) => (
          <li
            key={s.title}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={
              "pb-16 transition-opacity duration-300 last:pb-0 motion-reduce:transition-none lg:flex lg:min-h-[78vh] lg:flex-col lg:justify-center lg:pb-0 " +
              (i === active ? "" : "lg:opacity-25")
            }
          >
            <h2 className="bb-display text-[clamp(2.5rem,6vw,4.75rem)] text-[#12281F] dark:text-[#EAF3EC]">
              {s.title}
            </h2>
            <p className="mt-4 max-w-md text-[19px] leading-snug text-[#566B60] dark:text-[#A5B8AD]">
              {s.line}
            </p>
            {/* Il telefono si taglia in basso: basta la parte alta. */}
            <div className="mt-9 flex h-[27rem] justify-center overflow-hidden lg:hidden">
              <IPhone shots={[s.shot]} alt={s.alt} width="min(72vw, 290px)" />
            </div>
          </li>
        ))}
      </ol>
      <div className="hidden lg:block">
        <div className="bb-tour-phone">
          <IPhone
            shots={steps.map((s) => s.shot)}
            alt={steps[active]?.alt ?? ""}
            active={active}
            width="340px"
          />
        </div>
      </div>
    </div>
  );
}

// ---- Lo stesso elenco visto da te e visto dal server.
export function PrivacyFlip({
  rows,
  mine,
  theirs,
}: {
  rows: readonly { name: string; amount: string; date: string; cipherName: string; cipherAmount: string }[];
  mine: string;
  theirs: string;
}) {
  const [server, setServer] = React.useState(false);
  const tab = (active: boolean) =>
    "min-h-11 flex-1 rounded-full px-4 text-[16px] font-semibold transition-colors " +
    (active ? "bg-white text-[#1f2d57]" : "text-white/75 hover:text-white");
  return (
    <div className="min-w-0">
      <div className="flex gap-1 rounded-full bg-white/10 p-1">
        <button type="button" aria-pressed={!server} onClick={() => setServer(false)} className={tab(!server)}>
          {mine}
        </button>
        <button type="button" aria-pressed={server} onClick={() => setServer(true)} className={tab(server)}>
          {theirs}
        </button>
      </div>
      <ul className="mt-6">
        {rows.map((r) => (
          <li key={r.name} className="flex items-baseline gap-4 border-b border-white/15 py-5">
            <div className="min-w-0 flex-1">
              <p
                className={
                  "truncate " +
                  (server ? "font-mono text-[15px] text-[#9fb3ea]" : "text-[20px] font-semibold text-white")
                }
              >
                {server ? r.cipherName : r.name}
              </p>
              <p className="mt-0.5 text-[14px] text-white/60">{r.date}</p>
            </div>
            <p
              className={
                "max-w-[42%] shrink-0 truncate tabular-nums " +
                (server ? "font-mono text-[15px] text-[#9fb3ea]" : "text-[20px] font-semibold text-white")
              }
            >
              {server ? r.cipherAmount : r.amount}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
