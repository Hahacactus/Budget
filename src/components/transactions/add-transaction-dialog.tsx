"use client";

// Dialog "Nuovo movimento" RIUSABILE e in-place: apre il form dovunque sia
// montato (es. dashboard) senza navigare alla pagina Movimenti — così dopo il
// salvataggio l'utente resta dove si trovava. La pagina Movimenti mantiene il
// suo dialog più ricco (modifica, conti condivisi, elimina-serie); questo copre
// il caso "aggiungi al volo".

import * as React from "react";
import { v4 as uuid } from "uuid";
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
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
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
  const { selectedAccountId, accounts } = useAccount();
  const toast = useToast();
  const t = useT();
  const { onCreateCategory, onCreateVendor } = useQuickCreate();
  const [open, setOpen] = React.useState(false);

  const defaultAccountId =
    selectedAccountId ?? accounts[0]?.id ?? store.defaultAccountId();

  const handleSubmit = async (values: TransactionFormValues) => {
    try {
      await store.addTransaction(values);
      toast.success(t("tx.added"));
      setOpen(false);
      onCreated?.();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  const handleSubmitPlanned = async (
    values: TransactionFormValues,
    occurrenceDates: string[]
  ) => {
    const seriesId = occurrenceDates.length > 1 ? uuid() : null;
    try {
      const n = await store.bulkAddTransactions(
        occurrenceDates.map((date) => ({
          date,
          kind: values.kind,
          accountId: values.accountId,
          categoryId: values.categoryId,
          vendorId: values.vendorId,
          vendor: values.vendor,
          amount: values.amount,
          notes: values.notes,
          checked: values.checked,
          planned: true,
          seriesId,
        }))
      );
      toast.success(
        t(n === 1 ? "tx.plannedCreated_one" : "tx.plannedCreated_other", { n })
      );
      setOpen(false);
      onCreated?.();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("dashboard.newTransaction")}</DialogTitle>
          <DialogDescription>{t("tx.dialogDesc")}</DialogDescription>
        </DialogHeader>
        <TransactionForm
          categories={store.categories}
          accounts={accounts}
          vendors={store.vendors}
          defaultAccountId={defaultAccountId}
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
