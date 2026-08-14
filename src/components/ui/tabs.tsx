"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => {
  const listaRef = React.useRef<HTMLDivElement | null>(null);
  const [puoSinistra, setPuoSinistra] = React.useState(false);
  const [puoDestra, setPuoDestra] = React.useState(false);

  const aggiornaFrecce = React.useCallback(() => {
    const el = listaRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    // 2px di tolleranza: gli arrotondamenti sub-pixel lasciavano la freccia
    // accesa anche a fondo corsa.
    setPuoSinistra(el.scrollLeft > 2);
    setPuoDestra(el.scrollLeft < max - 2);
  }, []);

  React.useEffect(() => {
    const el = listaRef.current;
    if (!el) return;
    aggiornaFrecce();

    // 🔴 La linguetta attiva va PORTATA IN VISTA, e a mano.
    // `scrollIntoView` sembra la scorciatoia ed è una trappola: su iOS scorre
    // anche gli antenati, quindi aprendo una scheda in fondo la PAGINA saltava.
    // Qui si tocca solo lo scorrimento della barra.
    const portaInVista = () => {
      const attiva = el.querySelector<HTMLElement>('[data-state="active"]');
      if (!attiva) return;
      const inizio = attiva.offsetLeft;
      const fine = inizio + attiva.offsetWidth;
      if (inizio < el.scrollLeft) {
        el.scrollTo({ left: Math.max(0, inizio - 8), behavior: "smooth" });
      } else if (fine > el.scrollLeft + el.clientWidth) {
        el.scrollTo({ left: fine - el.clientWidth + 8, behavior: "smooth" });
      }
    };
    portaInVista();

    // Radix cambia `data-state` sui trigger: è l'unico segnale che la scheda
    // attiva è cambiata senza far passare il valore da qui.
    const osservatore = new MutationObserver(portaInVista);
    osservatore.observe(el, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    const ridimensiona = new ResizeObserver(aggiornaFrecce);
    ridimensiona.observe(el);
    el.addEventListener("scroll", aggiornaFrecce, { passive: true });
    return () => {
      osservatore.disconnect();
      ridimensiona.disconnect();
      el.removeEventListener("scroll", aggiornaFrecce);
    };
  }, [aggiornaFrecce]);

  return (
    // ⚠️ Le linguette scorrono da sempre, ma non si VEDEVA: su telefono le
    // ultime due dei Report («Budget vs Reale» e «Saldo») sembravano non
    // esistere.
    // 🔴 Il primo tentativo era una sfumatura ai bordi, ed era invisibile per
    // costruzione: `from-secondary` sopra una barra che è già `bg-secondary`.
    // Ora ci sono FRECCE — bottoni veri, con il loro sfondo e il loro bordo —
    // che è il modo più diffuso di dirlo (le `scrollButtons` di Material UI) e
    // l'unico che non chiede all'utente di indovinare: si vedono e si toccano.
    // Compaiono solo dal lato in cui c'è davvero altro da vedere.
    <div className="relative inline-flex max-w-full">
      <TabsPrimitive.List
        ref={(node) => {
          listaRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        className={cn(
          // `max-w-full` + scorrimento orizzontale: con etichette lunghe la
          // barra sfondava lo schermo sui telefoni stretti — misurato 402px su
          // 375, con l'ultima linguetta tagliata e la pagina che scorreva di
          // lato. `justify-start` invece di `justify-center` perché con
          // l'overflow il centraggio rende irraggiungibile la prima linguetta.
          "inline-flex h-10 max-w-full items-center justify-start overflow-x-auto rounded-xl bg-secondary/70 p-1 text-muted-foreground no-scrollbar",
          // Spazio per la freccia, solo quando c'è: senza, la linguetta al
          // bordo le finisce sotto e si legge a metà.
          puoSinistra && "pl-9",
          puoDestra && "pr-9",
          className
        )}
        {...props}
      />
      {puoSinistra ? <Freccia verso="sinistra" lista={listaRef} /> : null}
      {puoDestra ? <Freccia verso="destra" lista={listaRef} /> : null}
    </div>
  );
});
TabsList.displayName = "TabsList";

/** Freccia di scorrimento a un capo della barra.
 *
 *  Sposta di poco meno di una schermata (85%): lasciare un pezzo di ciò che si
 *  vedeva prima è quello che fa capire di essersi spostati e non di essere
 *  saltati altrove. */
function Freccia({
  verso,
  lista,
}: {
  verso: "sinistra" | "destra";
  lista: React.MutableRefObject<HTMLDivElement | null>;
}) {
  const scorri = () => {
    const el = lista.current;
    if (!el) return;
    const passo = Math.max(80, el.clientWidth * 0.85);
    el.scrollBy({
      left: verso === "destra" ? passo : -passo,
      behavior: "smooth",
    });
  };
  const Icona = verso === "destra" ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      onClick={scorri}
      tabIndex={-1}
      aria-hidden
      className={cn(
        // `absolute` sopra la barra, non dentro la lista: dentro sarebbe un
        // figlio di Radix e finirebbe nella navigazione da tastiera fra le
        // linguette. Da tastiera si scorre già con le frecce, quindi qui
        // `aria-hidden` + `tabIndex -1` è corretto, non una scorciatoia.
        "absolute top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center",
        "rounded-full border border-border bg-card text-foreground shadow-soft",
        "transition-opacity hover:bg-secondary",
        verso === "destra" ? "right-0.5" : "left-0.5"
      )}
    >
      <Icona className="h-4 w-4" />
    </button>
  );
}

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      // `shrink-0`: dentro una lista che scorre le linguette non devono
      // comprimersi, altrimenti il testo va a capo invece di scorrere.
      "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ring-offset-background transition-all duration-200",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      "disabled:pointer-events-none disabled:opacity-50",
      "data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-soft",
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = "TabsTrigger";

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-4 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className
    )}
    {...props}
  />
));
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsTrigger, TabsContent };
