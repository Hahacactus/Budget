// =============================================================================
// desktop.ts — l'app per computer: Windows (Microsoft Store) e Mac (dal sito).
// =============================================================================
// È lo STESSO bundle di iPhone e Android (`npm run build:native`), dentro un
// contenitore Tauri (`src-tauri/`). Lo script qui sotto, nel <head> prima di
// ogni altro codice, dichiara a Capacitor la piattaforma "desktop": così
// `isNative()` è vero — accesso dal client, dati sul dispositivo, cifratura,
// benvenuto, modalità senza account, tutto come sul telefono — e i plugin
// ufficiali (Preferences, Filesystem, App) usano da soli la loro versione web
// (localStorage, IndexedDB, visibilità della pagina).
//
// Quello che il telefono fa col sistema, qui lo fa `src-tauri/src/main.rs`:
// chiavi nel Credential Manager di Windows o nel Portachiavi del Mac (`secure-store.ts`), salvataggio
// dei file Excel, link esterni nel browser. Ciò che su un computer non esiste
// (widget, Siri, notifiche programmate, Face ID, password salvate
// dell'iPhone) è spento da `isDesktop()` nei punti che lo usano.
// =============================================================================

type TauriInternals = {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

/** Chiama un comando di `src-tauri/src/main.rs`. Solo nell'app per computer. */
export function desktopInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const tauri = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals })
    .__TAURI_INTERNALS__;
  if (!tauri) return Promise.reject(new Error("not desktop"));
  return tauri.invoke<T>(cmd, args);
}

/**
 * Nel <head>, prima del bundle: Tauri inietta `__TAURI_INTERNALS__` a inizio
 * documento, Capacitor legge `CapacitorCustomPlatform` quando si carica.
 * I link verso l'esterno (siti, mailto) nel contenitore non farebbero niente
 * o sostituirebbero l'app: si aprono nel browser / nel programma di posta.
 */
export const DESKTOP_INIT_SCRIPT = `(function(){var T=window.__TAURI_INTERNALS__;if(!T)return;document.documentElement.setAttribute('data-desktop','');window.CapacitorCustomPlatform={name:'desktop',plugins:{}};function ext(u){try{var x=new URL(u,location.href);return x.protocol==='mailto:'||(x.protocol==='https:'&&x.host!==location.host);}catch(e){return false;}}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a||!ext(a.href))return;e.preventDefault();T.invoke('open_external',{url:a.href});},true);var o=window.open;window.open=function(u){if(u&&ext(String(u))){T.invoke('open_external',{url:new URL(String(u),location.href).href});return null;}return o.apply(window,arguments);};})();`;
