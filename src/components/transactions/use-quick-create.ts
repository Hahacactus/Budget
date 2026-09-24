"use client";

// Handler condivisi per la creazione al volo di categoria/fornitore dai popover
// "+" del form movimento. Erano duplicati in transactions/page.tsx e scan; qui
// sono un solo punto di verità (toast di esito + gestione schema mancante).
//
// Con `accountId` di un conto ALTRUI modificabile la categoria o il fornitore
// nascono nei dati del suo proprietario (stessi messaggi): è lì che il
// movimento li userà, e fra i miei non servirebbero a niente.

import * as React from "react";
import { useStore } from "@/lib/store";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { errorMessage } from "@/lib/utils";
import type { Category, TransactionKind, Vendor } from "@/lib/types";

interface QuickCreateHandlers {
  onCreateCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  onCreateVendor: (input: {
    name: string;
    color?: string;
    icon?: string | null;
    notes?: string;
  }) => Promise<Vendor>;
}

export function useQuickCreate(accountId?: string): QuickCreateHandlers {
  const store = useStore();
  const share = useSharedScope();
  const sharedTarget =
    accountId && share.editableAccountIds.has(accountId) ? accountId : null;
  const toast = useToast();
  const t = useT();

  const openSchemaFix = React.useCallback(
    (descKey: string) =>
      toast.error(t("tx.schemaTitle"), t(descKey), {
        label: t("tx.copySqlOpen"),
        onClick: async () => {
          const { copied } = await applySchemaFix();
          toast.info(
            copied ? t("tx.sqlCopied") : t("tx.sqlEditorOpen"),
            copied ? t("tx.sqlPaste") : t("tx.sqlManual")
          );
        },
      }),
    [toast, t]
  );

  const onCreateCategory = React.useCallback<
    QuickCreateHandlers["onCreateCategory"]
  >(
    async (input) => {
      try {
        const created = sharedTarget
          ? await share.createSharedCategory(sharedTarget, input)
          : await store.addCategory(input);
        toast.success(
          t("scan.catCreated"),
          t("scan.catCreatedDesc", { name: created.name })
        );
        return created;
      } catch (err) {
        if (isSchemaMissingError(err)) openSchemaFix("tx.schemaCatDesc");
        else toast.error(t("scan.catFailed"), errorMessage(err));
        throw err; // il form deve sapere che è fallita
      }
    },
    [store, share, sharedTarget, toast, t, openSchemaFix]
  );

  const onCreateVendor = React.useCallback<
    QuickCreateHandlers["onCreateVendor"]
  >(
    async (input) => {
      try {
        const created = sharedTarget
          ? await share.createSharedVendor(sharedTarget, input)
          : await store.addVendor(input);
        toast.success(
          t("scan.venCreated"),
          t("scan.venCreatedDesc", { name: created.name })
        );
        return created;
      } catch (err) {
        if (isSchemaMissingError(err)) openSchemaFix("tx.schemaVenDesc");
        else toast.error(t("scan.venFailed"), errorMessage(err));
        throw err;
      }
    },
    [store, share, sharedTarget, toast, t, openSchemaFix]
  );

  return { onCreateCategory, onCreateVendor };
}
