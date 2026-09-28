"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BANK_IMPORT_ENABLED } from "@/lib/features";

// Finché l'import dalla banca è spento nessun link porta qui; questo copre chi
// ci arriva lo stesso (un indirizzo rimasto, il ripristino della pagina).
export default function BankImportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  React.useEffect(() => {
    if (!BANK_IMPORT_ENABLED) router.replace("/import");
  }, [router]);
  return BANK_IMPORT_ENABLED ? <>{children}</> : null;
}
