import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Applichiamo il middleware a TUTTO tranne asset statici, immagini, manifest
  // PWA e service worker. Sennò rallenteremmo inutilmente il static delivery
  // e ogni icona richiederebbe una chiamata di refresh sessione.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|robots.txt|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
