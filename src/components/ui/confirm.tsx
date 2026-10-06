"use client";

// =============================================================================
// askConfirm / askText — le domande «sei sicuro?» e «quanto vale?» dell'app.
// =============================================================================
// Al posto di window.confirm e window.prompt: nel WebView quelle finestre le
// disegna Capacitor, che scrive «Ok» e «Cancel» a mano, in inglese, su iOS e su
// Android, qualunque sia la lingua. Un solo <ConfirmHost /> nel root layout
// risponde a tutte le domande.

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n/dictionaries";

interface Question {
  message: string;
  /** Solo per le conferme: la scritta sul bottone rosso. */
  confirmLabel?: string;
  /** Presente = serve una risposta scritta, come in window.prompt. */
  initial?: string;
  /** Solo per `askChoice`: due risposte vere, nessuna delle due distruttiva.
   *  Chiudere la finestra resta «non ho deciso» (null). */
  cancelLabel?: string;
  choice?: boolean;
  answer: (value: string | null) => void;
}

let ask: ((q: Question) => void) | null = null;

function question(q: Omit<Question, "answer">): Promise<string | null> {
  return new Promise((answer) => {
    // Senza host (non capita: sta nel root layout) meglio la finestra di
    // sistema in inglese che una domanda che non arriva mai.
    if (!ask) {
      answer(
        q.initial === undefined
          ? window.confirm(q.message)
            ? ""
            : null
          : window.prompt(q.message, q.initial)
      );
      return;
    }
    ask({ ...q, answer });
  });
}

/** Conferma di un'azione che non si annulla: il bottone è rosso e, se non si
 *  dice altro, si chiama «Elimina». */
export async function askConfirm(
  message: string,
  confirmLabel?: string
): Promise<boolean> {
  return (await question({ message, confirmLabel })) !== null;
}

/** Una domanda con due risposte (per esempio un consenso): true, false, o
 *  null se si chiude la finestra senza scegliere. */
export async function askChoice(
  message: string,
  yesLabel: string,
  noLabel: string
): Promise<boolean | null> {
  const v = await question({
    message,
    confirmLabel: yesLabel,
    cancelLabel: noLabel,
    choice: true,
  });
  return v === null ? null : v === "";
}

/** Come window.prompt: il testo scritto, o null se si annulla. */
export function askText(message: string, initial = ""): Promise<string | null> {
  return question({ message, initial });
}

export function ConfirmHost() {
  const [queue, setQueue] = React.useState<Question[]>([]);
  // L'ultima domanda resta scritta mentre la finestra si chiude: sennò
  // l'animazione d'uscita mostrerebbe una finestra vuota.
  const [shown, setShown] = React.useState<Question | null>(null);
  const [text, setText] = React.useState("");
  const current = queue[0] ?? null;

  React.useEffect(() => {
    ask = (q) => setQueue((qs) => [...qs, q]);
    return () => {
      ask = null;
    };
  }, []);

  React.useEffect(() => {
    if (!current) return;
    setShown(current);
    setText(current.initial ?? "");
  }, [current]);

  const reply = (value: string | null) => {
    if (!current) return;
    const answered = current;
    answered.answer(value);
    setQueue((qs) => qs.filter((q) => q !== answered));
  };

  const isText = shown?.initial !== undefined;
  return (
    <Dialog
      open={current !== null}
      onOpenChange={(open) => {
        if (!open) reply(null);
      }}
    >
      {/* Sopra le finestre a tutto schermo (Termini da accettare z-60,
          documenti legali z-70): la domanda è sempre l'ultima cosa toccata. */}
      <DialogContent
        overlayClassName="z-[80]"
        className="z-[80] w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-sm rounded-2xl p-5"
        aria-describedby={undefined}
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            reply(isText ? text : "");
          }}
        >
          <DialogTitle className="pr-6 text-base font-medium leading-snug">
            {shown?.message}
          </DialogTitle>
          {isText ? (
            <Input value={text} onChange={(e) => setText(e.target.value)} />
          ) : null}
          {/* Affiancati e larghi uguali, dove arriva il pollice. «Annulla»
              prima: è lui a prendere il focus, e Invio non elimina niente. */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => reply(shown?.choice ? "no" : null)}
            >
              {shown?.cancelLabel ?? t("common.cancel")}
            </Button>
            <Button
              type="submit"
              variant={isText || shown?.choice ? "default" : "destructive"}
            >
              {isText
                ? t("common.save")
                : (shown?.confirmLabel ?? t("common.delete"))}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
