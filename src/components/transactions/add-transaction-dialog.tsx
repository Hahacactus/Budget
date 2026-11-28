"use client";

// Dialog "Nuovo movimento" RIUSABILE e in-place: apre il form dovunque sia
// montato (es. dashboard) senza navigare alla pagina Movimenti — così dopo il
// salvataggio l'utente resta dove si trovava. La pagina Movimenti mantiene il
// suo dialog più ricco (modifica, elimina-serie); questo copre il caso
// "aggiungi al volo", anche sul conto di un altro membro.
//
// ⚠️ Al modulo vanno SEMPRE i conti, le categorie e i fornitori MIEI (lo store
// non filtrato dallo scope): quelli condivisi modificabili li aggiunge il
// modulo da sé. Con lo store dello scope, guardando un altro membro, si
// potevano scegliere anche i suoi conti in sola lettura.

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  TransactionForm,
  type TransactionFormValues,
} from "@/components/transactions/transaction-form";
import { useQuickCreate } from "@/components/transactions/use-quick-create";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useNewTransaction } from "@/lib/groups/scope-context";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import { errorMessage } from "@/lib/utils";

interface AddTransactionDialogProps {
  /** Elemento cliccabile che apre il dialog (es. un Button). */
  trigger: React.ReactNode;
  /** Chiamato dopo un salvataggio riuscito (opzionale). */
  onCreated?: () => void;
}

export function AddTransactionDialog({
  trigger,
  onCreated,
}: AddTransactionDialogProps) {
  const store = useStore();
  const { selectedAccountId } = useAccount();
  const newTx = useNewTransaction();
  const toast = useToast();
  const t = useT();
  const { onCreateCategory, onCreateVendor } = useQuickCreate();
  const [open, setOpen] = React.useState(false);

  const handleSubmit = async (values: TransactionFormValues) => {
    try {
      const where = await newTx.add(values);
      toast.success(t(where === "shared" ? "sharing.movementAdded" : "tx.added"));
      setOpen(false);
      onCreated?.();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  // Ricorrente = REGOLA (i movimenti nascono a loro tempo); nessuna
  // ricorrenza = un solo movimento pianificato. Vedi transactions/page.tsx.
  const handleSubmitPlanned = async (
    values: TransactionFormValues,
    recurrence: {
      frequency: RecurrenceFrequency;
      endDate: string | null;
    } | null
  ) => {
    try {
      // Sul mio conto o su quello di un altro: lo decide `addPlanned`.
      const made = await newTx.addPlanned(values, recurrence);
      toast.success(t(made === "rule" ? "rec.created" : "tx.plannedCreated_one"));
      setOpen(false);
      onCreated?.();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        // 🔴 Il movimento si chiude SOLO con ✕, «Annulla» o salvando: un
        // tocco fuori dalla finestra (anche involontario, mentre si sceglieva
        // categoria o fornitore) la chiudeva e si perdeva tutto (22 novembre,
        // una volta su venti). Come per le altre finestre di Radix, l'esterno
        // al tocco arriva col «click» dopo il dito alzato, e fra le tendine e
        // le finestre figlie qualche volta il conto non tornava.
        onInteractOutside={(e) => e.preventDefault()}
        // Sul computer più larga (fissa, non secondo il nome: ogni movimento
        // si apre della stessa misura, col testo della stessa grandezza), così
        // categoria e fornitore lunghi stanno su una riga (26 novembre).
        className="md:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>{t("dashboard.newTransaction")}</DialogTitle>
          <DialogDescription>{t("tx.dialogDesc")}</DialogDescription>
        </DialogHeader>
        <TransactionForm
          categories={store.categories}
          accounts={store.accounts}
          vendors={store.vendors}
          defaultAccountId={newTx.defaultAccountFor(selectedAccountId)}
          onSubmit={handleSubmit}
          onSubmitPlanned={handleSubmitPlanned}
          onCreateCategory={onCreateCategory}
          onCreateVendor={onCreateVendor}
          onCancel={() => setOpen(false)}
          submitLabel={t("common.add")}
        />
      </DialogContent>
    </Dialog>
  );
}
