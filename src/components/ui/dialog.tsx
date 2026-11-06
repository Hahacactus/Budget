"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn, isCoarsePointer } from "@/lib/utils";
import { t } from "@/lib/i18n/dictionaries";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm",
      "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = "DialogOverlay";

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** Per alzare anche il velo, insieme alla finestra (`z-[80]`). */
    overlayClassName?: string;
  }
>(({ className, overlayClassName, children, onInteractOutside, onOpenAutoFocus, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay className={overlayClassName} />
    <DialogPrimitive.Content
      ref={ref}
      // Sul Duo semi-piegato la finestra va nella metà destra (globals.css).
      data-fold-aware=""
      onOpenAutoFocus={(e) => {
        // Su TOUCH non spostare il focus su un input all'apertura: farebbe
        // aprire la tastiera e il dialog centrato verrebbe spinto su (l'utente
        // doveva chiuderla per vedere il menu, ~20% delle volte). Su desktop il
        // comportamento resta invariato. Il chiamante può comunque sovrascrivere.
        if (isCoarsePointer()) e.preventDefault();
        onOpenAutoFocus?.(e);
      }}
      onInteractOutside={(e) => {
        // Non chiudere il dialog quando l'interazione (tap/focus) parte da un
        // popover/Select portato FUORI dal DOM del dialog — Radix Select, il
        // «⋯»: il loro contenuto vive in [data-radix-popper-content-wrapper].
        // Senza questa guardia un tap su una voce chiude l'intero form ("a
        // volte si chiude"). La lente invece è una finestra figlia, e non ne
        // ha bisogno.
        // 🔴 Né da un messaggio del toaster: «Categoria creata» compare sopra
        // il form, e toccarlo (o la sua ✕) chiudeva il movimento a metà.
        const target =
          (e.detail?.originalEvent?.target as Element | null) ?? null;
        if (
          target &&
          target.closest("[data-radix-popper-content-wrapper], [data-toaster]")
        ) {
          e.preventDefault();
          return;
        }
        onInteractOutside?.(e);
      }}
      className={cn(
        "fixed top-[calc(var(--vv-top)+(env(safe-area-inset-top)+var(--vv-h)-var(--vv-bottom-inset))/2)] z-50 grid max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-border bg-background p-6 shadow-soft-lg sm:rounded-2xl",
        // Centrata FRA le safe area laterali, non sullo schermo: sul Duo
        // chiuso la barra del sistema occupa 84 punti a destra, e una finestra
        // larga quanto lo schermo ci finiva sotto con la ✕ dietro la
        // fotocamera. Chi passa una larghezza sua toglie gli stessi inset.
        "left-[calc(50%+(env(safe-area-inset-left)-env(safe-area-inset-right))/2)] w-[calc(100%-env(safe-area-inset-left)-env(safe-area-inset-right))]",
        // overscroll-contain + -webkit-overflow-scrolling: il contenuto lungo
        // deve scorrere COL DITO anche nel WebView iOS (senza, il pan finiva
        // sulla pagina dietro e il dialog sembrava tagliato/non scrollabile).
        // L'altezza toglie le safe area: centrata sullo schermo intero, a 92dvh
        // una finestra alta finiva sotto la tacca in verticale e sotto la
        // barra del gesto in orizzontale, dove lo schermo è alto 390 punti.
        // Centro e altezza sono quelli della parte che la tastiera lascia
        // libera (`--vv-top`, `--vv-h`: KeyboardSync): su iOS `100dvh` non
        // sa della tastiera, e il campo in basso ci finiva sotto. Centrata
        // FRA le safe area, non sullo schermo: con la tastiera su la barra
        // del gesto non conta (`--vv-bottom-inset` = 0) e la finestra
        // arriva fino alla tastiera invece di lasciare un vuoto alto quanto
        // il margine di sopra.
        "max-h-[calc(var(--vv-h)-1.5rem-env(safe-area-inset-top)-var(--vv-bottom-inset))] overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch]",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        className
      )}
      {...props}
    >
      {children}
      {/* Come le voci della lente: il clic non toglie il cursore al campo,
          sennò la finestra si spostava sotto il mouse e la ✕ andava premuta
          due volte (Mac, 4 novembre). */}
      <DialogPrimitive.Close onMouseDown={(e) => e.preventDefault()} className="absolute right-4 top-4 rounded-md opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring transition-opacity">
        <X className="h-4 w-4" />
        <span className="sr-only">{t("common.close")}</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = "DialogContent";

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col space-y-1.5 text-left", className)}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = "DialogTitle";

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = "DialogDescription";

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
