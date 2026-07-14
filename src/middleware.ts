import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Applichiamo il middleware a TUTTO tranne asset statici, immagini, manifest
  // PWA e service worker. Sennò rallenteremmo inutilmente il static delivery
  // e ogni icona richiederebbe una chiamata di refresh sessione.
  // `.well-known/` è escluso: ci vive l'apple-app-site-association (Associated
  // Domains / webcredentials) che i server Apple devono leggere senza sessione.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|robots.txt|icons/|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
