"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => {
  const listaRef = React.useRef<HTMLDivElement | null>(null);
  const [sfumaSinistra, setSfumaSinistra] = React.useState(false);
  const [sfumaDestra, setSfumaDestra] = React.useState(false);

  const aggiornaSfumature = React.useCallback(() => {
    const el = listaRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    // 2px di tolleranza: gli arrotondamenti sub-pixel lasciavano la sfumatura
    // accesa anche a fondo corsa.
    setSfumaSinistra(el.scrollLeft > 2);
    setSfumaDestra(el.scrollLeft < max - 2);
  }, []);

  React.useEffect(() => {
    const el = listaRef.current;
    if (!el) return;
    aggiornaSfumature();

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
    const ridimensiona = new ResizeObserver(aggiornaSfumature);
    ridimensiona.observe(el);
    el.addEventListener("scroll", aggiornaSfumature, { passive: true });
    return () => {
      osservatore.disconnect();
      ridimensiona.disconnect();
      el.removeEventListener("scroll", aggiornaSfumature);
    };
  }, [aggiornaSfumature]);

  return (
    // ⚠️ Le linguette scorrono da sempre, ma non si VEDEVA: su telefono le
    // ultime due dei Report («Budget vs Reale» e «Saldo») sembravano non
    // esistere. Le due sfumature ai bordi sono il segnale che manca — e
    // compaiono solo dal lato in cui c'è davvero altro da vedere.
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
          className
        )}
        {...props}
      />
      {sfumaSinistra ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-6 rounded-l-xl bg-gradient-to-r from-secondary to-transparent"
        />
      ) : null}
      {sfumaDestra ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-xl bg-gradient-to-l from-secondary to-transparent"
        />
      ) : null}
    </div>
  );
});
TabsList.displayName = "TabsList";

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
