"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { INVESTMENTS_ENABLED } from "@/lib/features";

// Finché gli investimenti sono spenti nessun link porta qui; questo copre chi
// ci arriva lo stesso (un indirizzo rimasto, il ripristino della pagina).
export default function InvestmentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  React.useEffect(() => {
    if (!INVESTMENTS_ENABLED) router.replace("/");
  }, [router]);
  return INVESTMENTS_ENABLED ? <>{children}</> : null;
}
