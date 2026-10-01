// Mentre i dati non ci sono ancora (primo accesso sul dispositivo, o i pochi
// istanti prima che arrivino quelli salvati): la sagoma di una pagina che
// pulsa, invece di saldi a zero e liste vuote che sembrano dati veri. Una sola
// sagoma per tutte le pagine: titolo, due bottoni, tre riquadri.
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2.5">
        <div className="skeleton h-8 w-48 max-w-full" />
        <div className="skeleton h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="skeleton h-11 w-40 max-w-full rounded-xl" />
        <div className="skeleton h-11 w-44 max-w-full rounded-xl" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-border/60 bg-card p-5">
          <div className="skeleton h-3.5 w-28" />
          <div className="skeleton h-9 w-40 max-w-full" />
          <div className="skeleton h-3.5 w-56 max-w-full" />
        </div>
      ))}
    </div>
  );
}
