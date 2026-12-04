// =============================================================================
// page-skeleton.tsx — le sagome che pulsano mentre una pagina arriva.
// =============================================================================
// Ogni pagina ha la SUA sagoma, disegnata sulla pagina vera: stessi riquadri,
// stessi bottoni, stesse righe, negli stessi punti (4 dicembre, richiesta
// dell'utente: «uguali alla pagina che deve venire, non cose a caso»). Quando
// arrivano i dati niente salta: i pezzi grigi diventano i pezzi veri.
//
// Chi cambia molto una pagina aggiorna anche la sua sagoma qui sotto.
// Senza "use client" né hook: il percorso lo passa chi la usa, così la stessa
// sagoma va anche nell'HTML pre-renderizzato (AuthGate).

import { routePath } from "@/lib/utils";

type Node = React.ReactNode;

/** Un pezzo grigio che pulsa. */
const S = ({ c }: { c: string }) => <div className={`skeleton max-w-full ${c}`} />;

/** Un riquadro come `Card`. */
const C = ({ c = "p-5", children }: { c?: string; children?: Node }) => (
  <div className={`rounded-2xl border border-border/60 bg-card ${c}`}>{children}</div>
);

/** Titolo, descrizione e bottoni, come `PageHeader`. */
function Head({ t, d, a = [] }: { t: string; d: string[]; a?: string[] }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 flex-1">
        <S c={`h-7 ${t}`} />
        <div className="mt-2.5 space-y-1.5">
          {d.map((w, i) => (
            <S key={i} c={`h-3.5 ${w}`} />
          ))}
        </div>
      </div>
      {a.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {a.map((w, i) => (
            <S key={i} c={`h-10 rounded-xl ${w}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Le linguette (Tabs). */
const Tabs = ({ w }: { w: string }) => <S c={`mb-4 h-11 rounded-xl ${w}`} />;

/** Un riquadro di cifra: etichetta, numero, riga sotto, icona a destra. */
const Stat = ({ icon = true, extra }: { icon?: boolean; extra?: Node }) => (
  <C>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-3">
        <S c="h-3.5 w-36" />
        <S c="h-8 w-32" />
        {extra ?? <S c="h-5 w-40 rounded-full" />}
      </div>
      {icon ? <S c="h-10 w-10 shrink-0 rounded-xl" /> : null}
    </div>
  </C>
);

/** Riga di lista con icona colorata, nome e sottotitolo (categorie, fornitori). */
const EntityRow = ({ check }: { check?: boolean }) => (
  <C c="flex items-center gap-3 p-4">
    {check ? <S c="h-5 w-5 shrink-0 rounded-full" /> : null}
    <S c="h-10 w-10 shrink-0 rounded-xl" />
    <div className="min-w-0 flex-1 space-y-1.5">
      <S c="h-4 w-32" />
      <S c="h-3 w-20" />
    </div>
    <S c="h-4 w-6 shrink-0" />
  </C>
);

/** Ricerca dentro un riquadro (categorie, fornitori). */
const SearchBox = ({ w }: { w: string }) => (
  <C c="mb-4 space-y-3 p-3">
    <S c="h-10 w-full rounded-xl" />
    <S c={`h-8 rounded-lg ${w}`} />
  </C>
);

function Dashboard() {
  return (
    <>
      <Head t="w-52" d={["w-80"]} a={["w-48", "w-44"]} />
      <div className="space-y-4">
        <C c="border-l-4 p-5 md:p-6">
          <div className="space-y-3">
            <S c="h-3.5 w-28" />
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2.5 rounded-xl bg-muted/30 p-3">
                <S c="h-3 w-24" />
                <S c="h-8 w-40" />
              </div>
              <div className="space-y-2.5 rounded-xl bg-muted/30 p-3">
                <S c="h-3 w-28" />
                <S c="h-7 w-36" />
                <S c="h-3 w-40" />
              </div>
            </div>
            <S c="h-[50px] w-full rounded-xl" />
            <S c="h-[50px] w-full rounded-xl" />
          </div>
        </C>
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Stat key={i} />
          ))}
        </div>
      </div>
    </>
  );
}

function Transactions() {
  return (
    <>
      <Head t="w-40" d={["w-full", "w-56"]} a={["w-28", "w-32", "w-44"]} />
      <Tabs w="w-52" />
      <C c="mb-4 space-y-3 p-4">
        <div className="flex gap-2">
          <S c="h-10 flex-1 rounded-xl" />
          <S c="h-10 w-20 shrink-0 rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-2">
          {["w-36", "w-32", "w-28", "w-36"].map((w, i) => (
            <S key={i} c={`h-6 rounded-full ${w}`} />
          ))}
        </div>
      </C>
      <C c="p-4">
        {[0, 1, 2].map((g) => (
          <div key={g} className="pb-5">
            <div className="mb-4 flex justify-between">
              <S c="h-3.5 w-28" />
              <S c="h-3.5 w-14" />
            </div>
            <div className="flex gap-3">
              <S c="mt-2.5 h-5 w-5 shrink-0 rounded-full" />
              <S c="h-10 w-10 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex justify-between gap-2">
                  <S c="h-4 w-28" />
                  <S c="h-5 w-20" />
                </div>
                <S c="h-5 w-32 rounded-full" />
                <S c="h-5 w-40 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </C>
    </>
  );
}

function Budget() {
  return (
    <>
      <Head t="w-28" d={["w-full", "w-28"]} a={["w-full md:w-48", "w-56"]} />
      <Tabs w="w-36" />
      <Tabs w="w-64" />
      <div className="space-y-4">
        <C c="space-y-3 p-4">
          <S c="h-4 w-48" />
          <S c="h-10 w-60 rounded-xl" />
          <S c="h-3 w-64" />
        </C>
        <div className="grid gap-4 md:grid-cols-3">
          <Stat icon={false} extra={<S c="h-3 w-24" />} />
          <Stat icon={false} extra={<S c="h-2 w-full rounded-full" />} />
          <Stat icon={false} extra={<S c="h-3 w-24" />} />
        </div>
        <C c="space-y-4 p-5">
          <S c="h-5 w-60" />
          {[0, 1].map((i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-border/60 p-4">
              <div className="flex items-center gap-2">
                <S c="h-3 w-3 rounded-full" />
                <S c="h-4 w-24" />
              </div>
              <S c="h-3 w-40" />
              <S c="h-2 w-full rounded-full" />
              <div className="flex items-center justify-between gap-3">
                <S c="h-10 w-3/4 rounded-xl" />
                <S c="h-6 w-12 rounded-full" />
              </div>
            </div>
          ))}
        </C>
      </div>
    </>
  );
}

function Reports() {
  return (
    <>
      <Head t="w-44" d={["w-full", "w-28"]} a={["w-36"]} />
      <Tabs w="w-full" />
      <div className="mb-4 flex items-center gap-2">
        <S c="h-3.5 w-12" />
        <S c="h-10 w-52 rounded-xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <C c="space-y-3 p-5">
          <S c="h-5 w-44" />
          <S c="h-12 w-full rounded-xl" />
          <S c="h-12 w-full rounded-xl" />
          <S c="h-16 w-full rounded-xl" />
          <S c="h-3 w-32" />
        </C>
        <C c="p-5">
          <S c="h-5 w-44" />
          <div className="flex h-[260px] items-center justify-center">
            <div className="skeleton h-[184px] w-[184px] rounded-full" />
          </div>
        </C>
      </div>
    </>
  );
}

function Accounts() {
  return (
    <>
      <Head t="w-44" d={["w-full", "w-full", "w-40"]} a={["w-36"]} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1].map((i) => (
          <C key={i} c="overflow-hidden p-0">
            <div className="skeleton h-1.5 w-full rounded-none" />
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <S c="h-3 w-3 rounded-full" />
                <S c="h-5 w-36" />
              </div>
              <div className="flex justify-between">
                <S c="h-3 w-12" />
                <S c="h-3 w-20" />
              </div>
              <div className="flex justify-between">
                <S c="h-6 w-28" />
                <S c="h-6 w-10" />
              </div>
              <S c="h-12 w-full" />
              <S c="h-3 w-40" />
              <S c="h-3.5 w-36" />
              <div className="flex gap-2">
                <S c="h-8 w-20 rounded-lg" />
                <S c="h-8 w-24 rounded-lg" />
                <S c="h-8 w-20 rounded-lg" />
              </div>
            </div>
          </C>
        ))}
        <C c="space-y-3 border-dashed p-5">
          <div className="flex justify-between">
            <S c="h-5 w-32" />
            <S c="h-5 w-16 rounded-full" />
          </div>
          <S c="h-3 w-full" />
          <S c="h-3 w-3/4" />
          <S c="h-6 w-28" />
          <S c="h-12 w-full" />
        </C>
      </div>
    </>
  );
}

function Categories() {
  return (
    <>
      <Head
        t="w-56"
        d={["w-full", "w-full", "w-44"]}
        a={["w-28", "w-40", "w-28", "w-44", "w-40"]}
      />
      <SearchBox w="w-36" />
      <Tabs w="w-64" />
      <div className="space-y-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <EntityRow key={i} />
        ))}
      </div>
    </>
  );
}

function Vendors() {
  return (
    <>
      <Head t="w-36" d={["w-full", "w-full", "w-28"]} a={["w-44", "w-28", "w-44", "w-40"]} />
      <SearchBox w="w-32" />
      <div className="space-y-2">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <EntityRow key={i} check />
        ))}
      </div>
    </>
  );
}

/** Impostazioni e le sue sottopagine: un elenco di righe con icona. */
function SettingsList({ rows, search }: { rows: number; search?: boolean }) {
  return (
    <>
      <Head t="w-40" d={["w-72"]} />
      {search ? <S c="mb-4 h-10 w-full rounded-xl" /> : null}
      <C c="divide-y divide-border/60 p-0">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <S c="h-8 w-8 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <S c={`h-4 ${i % 2 ? "w-24" : "w-32"}`} />
              <S c={`h-3 ${i % 2 ? "w-52" : "w-44"}`} />
            </div>
            <S c="h-4 w-4 shrink-0" />
          </div>
        ))}
      </C>
    </>
  );
}

/** Il riquadro «crea/unisciti» di Condivisione. */
const FormCard = () => (
  <C c="space-y-3 p-5">
    <div className="flex items-center gap-2">
      <S c="h-5 w-5 rounded-md" />
      <S c="h-5 w-40" />
    </div>
    <S c="h-3.5 w-full" />
    <S c="h-3.5 w-24" />
    <S c="h-10 w-full rounded-xl" />
    <S c="h-10 w-full rounded-xl" />
  </C>
);

/** Le righe dei gruppi (foto e nome), anche per la pagina Condivisione. */
export function GroupRowsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <C c="p-0">
      <ul className="divide-y divide-border">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3.5">
            <S c="h-9 w-9 shrink-0 rounded-full" />
            <S c={`h-4 ${i % 2 ? "w-28" : "w-40"}`} />
          </li>
        ))}
      </ul>
    </C>
  );
}

function Sharing() {
  return (
    <>
      <Head t="w-44" d={["w-full", "w-52"]} />
      <div className="space-y-4">
        <GroupRowsSkeleton rows={1} />
        <div className="grid gap-4 md:grid-cols-2">
          <FormCard />
          <FormCard />
        </div>
      </div>
    </>
  );
}

function Group() {
  return (
    <>
      <S c="mb-3 h-4 w-28" />
      <Head t="w-40" d={[]} />
      <div className="space-y-4">
        <C c="flex items-center gap-4 p-5">
          <S c="h-16 w-16 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <S c="h-5 w-36" />
            <S c="h-3.5 w-24" />
          </div>
        </C>
        <C c="space-y-3 p-5">
          <S c="h-11 w-full rounded-xl" />
          <S c="h-11 w-full rounded-xl" />
          <S c="h-24 w-full rounded-xl" />
        </C>
        <GroupRowsSkeleton rows={2} />
      </div>
    </>
  );
}

function Scan() {
  return (
    <>
      <Head t="w-52" d={["w-full", "w-full", "w-40"]} />
      <C c="flex flex-col items-center gap-3 p-6 text-center">
        <S c="h-20 w-20 rounded-2xl" />
        <S c="mt-2 h-6 w-56" />
        <S c="h-6 w-32" />
        <S c="h-3.5 w-72" />
        <S c="h-3.5 w-64" />
        <S c="h-3.5 w-56" />
        <S c="mt-2 h-14 w-52 rounded-xl" />
        <S c="h-14 w-52 rounded-xl" />
        <S c="h-3 w-56" />
      </C>
    </>
  );
}

function Import() {
  return (
    <>
      <Head t="w-48" d={["w-full", "w-full", "w-full", "w-12"]} a={["w-44", "w-32"]} />
      <div className="space-y-4">
        <C c="space-y-3 p-5">
          <S c="h-5 w-40" />
          <S c="h-3.5 w-full" />
          <S c="h-3.5 w-full" />
          <S c="h-3.5 w-3/4" />
          <S c="h-36 w-full rounded-xl" />
          {["w-full", "w-40", "w-full", "w-56", "w-full"].map((w, i) => (
            <S key={i} c={`h-3 ${w}`} />
          ))}
        </C>
        <C c="p-5">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border/60 px-6 py-12">
            <S c="h-12 w-12 rounded-full" />
            <S c="h-5 w-56" />
            <S c="h-3.5 w-52" />
            <S c="h-3.5 w-44" />
            <S c="mt-2 h-10 w-28 rounded-xl" />
          </div>
        </C>
      </div>
    </>
  );
}

/** La sagoma della pagina a `path`. */
export function PageSkeleton({ path }: { path: string }) {
  const p = routePath(path);
  let body: Node;
  if (p === "/") body = <Dashboard />;
  else if (p === "/transactions") body = <Transactions />;
  else if (p === "/budget") body = <Budget />;
  else if (p === "/reports") body = <Reports />;
  else if (p === "/accounts" || p.startsWith("/accounts/")) body = <Accounts />;
  else if (p === "/categories") body = <Categories />;
  else if (p === "/vendors") body = <Vendors />;
  else if (p === "/settings") body = <SettingsList rows={10} search />;
  else if (p === "/sharing") body = <Sharing />;
  else if (p.startsWith("/sharing/")) body = <Group />;
  else if (p === "/scan") body = <Scan />;
  else if (p === "/import") body = <Import />;
  // Sottopagine delle Impostazioni e il resto: righe di un elenco.
  else body = <SettingsList rows={5} />;
  return <div className="skeleton-delayed" aria-busy="true">{body}</div>;
}

/** Le pagine dove la barra in alto mostra il conto (come in `Topbar`). */
const ACCOUNT_AWARE = ["/", "/transactions", "/budget", "/reports"];

// La sagoma dell'app INTERA, per i primi istanti dell'avvio (AuthGate): sta
// nell'HTML già pronto nel pacchetto, una per pagina, quindi il telefono la
// disegna appena apre la pagina, prima ancora di aver letto il JavaScript.
// Prima al suo posto c'era uno schermo vuoto del colore di fondo: nero col
// tema scuro, ed era «l'app più lenta ad aprirsi». Compare solo se l'apertura
// supera i 400 ms (`.skeleton-delayed` in globals.css): sotto, si passa dallo
// sfondo alla pagina senza sagome che scattano. Stesse classi del layout
// (main) e della Topbar, così quando arriva la pagina vera niente si sposta.
export function AppShellSkeleton({ path }: { path: string }) {
  const p = routePath(path);
  const sub = p.split("/").filter(Boolean).length >= 2;
  return (
    <div className="min-h-dvh flex nav-r:flex-row-reverse bg-background" aria-busy="true">
      <div className="skeleton-delayed hidden md:block md:w-[calc(16rem+env(safe-area-inset-left))] md:shrink-0 md:border-r md:border-border/60 md:bg-card/40" />
      <div className="flex-1 min-w-0 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] md:pl-8 md:pr-[calc(2rem+env(safe-area-inset-right))] nav-r:md:pl-[calc(2rem+env(safe-area-inset-left))] nav-r:md:pr-8 pt-[calc(env(safe-area-inset-top)+1.5rem)] max-w-7xl w-full mx-auto">
        {/* La barra in alto del telefono, come `Topbar`: menu (o indietro),
            «BudgetBase» e il nome della pagina, il conto, il tema. */}
        <div className="skeleton-delayed -ml-[calc(1rem+env(safe-area-inset-left))] -mr-[calc(1rem+env(safe-area-inset-right))] -mt-[calc(env(safe-area-inset-top)+1.5rem)] mb-4 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+1rem)] pb-3 md:hidden border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center -ml-1">
              <S c={sub ? "h-5 w-3 rounded-sm" : "h-4 w-5 rounded-sm"} />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <S c="h-2.5 w-20" />
              <S c="h-4 w-24" />
            </div>
            {ACCOUNT_AWARE.includes(p) ? <S c="h-8 w-32 shrink-0 rounded-full" /> : null}
            <S c="h-5 w-5 shrink-0 rounded-full" />
          </div>
        </div>
        <div className="md:pt-2">
          <PageSkeleton path={p} />
        </div>
      </div>
    </div>
  );
}
