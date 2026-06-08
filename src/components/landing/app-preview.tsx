// Mockup statico dell'app per l'hero della landing. Pura presentazione (niente
// dati, niente client JS): ricrea il "look" della dashboard col linguaggio
// visivo reale dell'app. Colori espliciti → indipendente dal tema dark/light.
import * as React from "react";
import { ArrowUpRight, ArrowDownRight, ShoppingCart, Car, Utensils } from "lucide-react";

const rows = [
  { icon: Utensils, name: "Esselunga", cat: "Spesa alimentare", amount: "−€ 72,40", tone: "exp", dot: "#e6543f" },
  { icon: ArrowUpRight, name: "Stipendio", cat: "Entrate", amount: "+€ 2.150,00", tone: "inc", dot: "#2f9e6c" },
  { icon: Car, name: "Carburante", cat: "Trasporti", amount: "−€ 58,10", tone: "exp", dot: "#e0a23b" },
  { icon: ShoppingCart, name: "Amazon", cat: "Casa", amount: "−€ 24,99", tone: "exp", dot: "#5b7cc4" },
];

const bars = [42, 68, 30, 84, 56, 72, 48];

export function AppPreview() {
  return (
    <div className="relative w-full max-w-[420px] select-none">
      {/* finestra app */}
      <div className="overflow-hidden rounded-[26px] border border-black/[0.06] bg-white shadow-[0_30px_80px_-30px_rgba(20,28,55,0.45)]">
        {/* barra finestra */}
        <div className="flex items-center gap-1.5 border-b border-black/[0.05] bg-[#f7f8fb] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e6543f]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#e0a23b]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#2f9e6c]" />
          <span className="ml-3 text-[11px] font-medium text-[#9aa3b8]">
            FamilyVault — Giugno 2026
          </span>
        </div>

        <div className="space-y-4 p-5">
          {/* saldo */}
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#9aa3b8]">
              Saldo del mese
            </p>
            <p
              className="mt-1 text-[34px] font-semibold leading-none tracking-tight text-[#1b2238]"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              € 1.994,51
            </p>
            <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#e6f6ee] px-2 py-0.5 text-[11px] font-semibold text-[#1f7a51]">
              <ArrowUpRight className="h-3 w-3" /> +12% sul mese scorso
            </div>
          </div>

          {/* mini chart a barre */}
          <div className="flex h-20 items-end gap-1.5 rounded-2xl bg-[#f7f8fb] p-3">
            {bars.map((h, i) => (
              <div key={i} className="flex-1">
                <div
                  className="w-full rounded-full"
                  style={{
                    height: `${h}%`,
                    background:
                      i === 3
                        ? "linear-gradient(180deg,#3fae7a,#2f9e6c)"
                        : "#dbe0ec",
                  }}
                />
              </div>
            ))}
          </div>

          {/* movimenti */}
          <div className="space-y-1">
            {rows.map((r, i) => {
              const Icon = r.icon;
              return (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#f7f8fb]"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: `${r.dot}1a`, color: r.dot }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#1b2238]">
                      {r.name}
                    </p>
                    <p className="truncate text-[11px] text-[#9aa3b8]">{r.cat}</p>
                  </div>
                  <span
                    className="text-[13px] font-semibold"
                    style={{
                      color: r.tone === "inc" ? "#1f7a51" : "#c0392b",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {r.amount}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* chip flottante "budget" */}
      <div className="absolute -right-4 -top-5 hidden rotate-3 items-center gap-2 rounded-2xl border border-black/[0.06] bg-white px-3 py-2 shadow-[0_18px_40px_-18px_rgba(20,28,55,0.5)] sm:flex">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#3a5bbf]">
          <ArrowDownRight className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[10px] font-medium text-[#9aa3b8]">Budget Spesa</p>
          <p className="text-[12px] font-semibold text-[#1b2238]">78% usato</p>
        </div>
      </div>
    </div>
  );
}
