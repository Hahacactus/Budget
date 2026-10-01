// =============================================================================
// unlock.ts — il ponte fra "ho fatto l'accesso" e "posso leggere i miei dati"
// =============================================================================
// Chiamato dalle schermate di accesso e registrazione. Tutto quello che c'è
// qui dentro è **best-effort**: se la cifratura non riesce ad attivarsi,
// l'utente entra lo stesso e vede i propri dati in chiaro. È la condizione di
// ogni account esistente oggi, e non può diventare un motivo per non far
// entrare qualcuno nel proprio budget.
//
// ⚠️ SOLO NATIVO, e non per pigrizia. Sul web l'accesso passa da una POST a
// una Route Handler e da un redirect: la password esiste solo sul server, e
// dopo la navigazione il client non ce l'ha più. Senza password non si aprono
// gli involucri. Dato che la web app è destinata a sparire (resta il sito
// pubblico), la cifratura è una proprietà dell'app nativa — dove il codice è
// firmato e non sostituibile di nascosto, che è anche ciò che la rende forte
// davvero.
// =============================================================================

import { getRepository } from "./index";
import { SupabaseRepository } from "./supabase";
import { SyncRepository } from "./sync";
import { unlockFromDevice, isUnlocked } from "../crypto-session";
import { createClient } from "../supabase/client";
import { runPasswordChange, type PasswordChangeResult } from "./password-change";
import { isNative } from "../native";
import { errorMessage } from "../utils";
import { lastKnownUid } from "../onboarding/flags";

/** Il SupabaseRepository sottostante, comunque sia configurato lo storage.
 *  Nel nativo è avvolto dal SyncRepository; in modalità locale non c'è. */
function remote(): SupabaseRepository | null {
  const repo = getRepository();
  if (repo instanceof SupabaseRepository) return repo;
  if (repo instanceof SyncRepository) return repo.remoteRepository;
  return null;
}

/** Registrazione: genera le chiavi e le deposita incartate. Da chiamare PRIMA
 *  che venga scritto qualunque dato, così non nasce mai una riga in chiaro. */
export async function setUpKeysForNewUser(password: string): Promise<void> {
  if (!isNative()) return;
  const repo = remote();
  if (!repo) return;
  try {
    await repo.createKeys(password);
  } catch (e) {
    // Non blocca la registrazione: l'utente entra e i dati restano in chiaro
    // finché non riprova. Meglio un account funzionante non ancora cifrato che
    // un account che non si crea.
    console.error("[e2ee] creazione chiavi fallita", errorMessage(e));
  }
}

/** Accesso: apre gli involucri e, se ci sono ancora dati in chiaro, avvia la
 *  migrazione. Entrambe le cose in silenzio — l'utente non deve sapere che
 *  esistono, deve solo vedere i propri movimenti. */
export async function unlockKeysAfterSignIn(password: string): Promise<void> {
  if (!isNative()) return;
  const repo = remote();
  if (!repo) return;
  try {
    const had = await repo.unlockKeys(password);
    if (!had) {
      // Account creato prima della cifratura: gli si danno le chiavi ora, e la
      // migrazione sotto porterà i dati esistenti sotto chiave.
      await repo.createKeys(password);
    }
    // ⚠️ Passa dal flag invece di rileggere sempre tutto: quando non è rimasto
    // niente da cifrare — cioè a ogni accesso dopo il primo — costa zero
    // invece di una lettura completa del database prima di far entrare.
    await resumePendingMigration();
  } catch (e) {
    console.error("[e2ee] sblocco fallito", errorMessage(e));
  }
}

/** Riavvio dell'app: la chiave è nel Keychain, la password non serve.
 *
 *  ⚠️ SOLO IL KEYCHAIN — niente rete. È l'unica cosa che deve per forza
 *  succedere prima che lo store legga: senza chiave, il primo `load()` trova
 *  righe cifrate e mostra «chiavi bloccate» a chi non ha nessun problema.
 *  Tutto il resto (verifica della sessione, migrazione) è stato spostato dopo
 *  il primo pixel — vedi `resumePendingMigration`. */
export async function unlockKeysFromDevice(): Promise<boolean> {
  if (!isNative()) return false;
  if (isUnlocked()) return true;
  try {
    return await unlockFromDevice();
  } catch {
    return false;
  }
}

/** La migrazione rimasta indietro, se ne è rimasta.
 *
 *  ⚠️ VA ATTESA, e non è una svista: un account che ha le chiavi ma ha ancora
 *  righe in chiaro **non riesce a caricare** finché non è migrato, perché in
 *  lettura un valore in chiaro è un errore. Farla in secondo piano
 *  riaprirebbe quel buco.
 *
 *  Ciò che si può togliere è il suo COSTO nel caso normale, che è il 99% degli
 *  avvii: prima si guarda il flag — lettura locale, istantanea — e solo se
 *  c'è davvero da lavorare si legge il database. Prima invece ogni singolo
 *  accesso rileggeva TUTTE le tabelle per scoprire che non c'era niente da
 *  fare, ed è metà dell'attesa che si vedeva a ogni avvio.
 *
 *  Senza rete si rinuncia subito: non c'è niente da migrare quando il server
 *  non si raggiunge, e provarci significherebbe aspettare che una catena di
 *  richieste fallisca una per una. */
export async function resumePendingMigration(): Promise<void> {
  if (!isNative()) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    const repo = remote();
    if (!repo || !isUnlocked()) return;
    if (await alreadyMigrated(repo)) return;
    await migrateQuietly(repo);
  } catch (e) {
    console.error("[e2ee] ripresa migrazione fallita", errorMessage(e));
  }
}

/** Cambio password dalle Impostazioni — la strada sicura, e l'unica che
 *  funzioni anche su un dispositivo appena installato.
 *
 *  ⚠️ CHIEDE LA VECCHIA PASSWORD e non si fida della sessione attiva. Non è
 *  un fastidio da togliere: è ciò che permette di riaprire gli involucri con
 *  la certezza di richiuderli sugli stessi dati. Fidandosi della sessione,
 *  chi cambia password da un dispositivo dove le chiavi non sono sbloccate
 *  renderebbe i propri dati illeggibili senza nessun avviso.
 *
 *  L'ordine dei passi e il ripristino stanno in `password-change.ts`, dove si
 *  possono provare senza cambiare la password di un account vero. */
export async function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<PasswordChangeResult> {
  const repo = remote();
  if (!repo) return "failed";
  return runPasswordChange(
    {
      rewrap: (o, n) => repo.rewrapKeysWithOldPassword(o, n),
      setPassword: async (n) => {
        const { error } = await createClient().auth.updateUser({ password: n });
        if (error) console.error("[e2ee] cambio password rifiutato", error.message);
        return !error;
      },
      restore: (prev) => repo.restoreKeys(prev),
    },
    oldPassword,
    newPassword
  );
}

/** Genera il codice di recupero. Torna una volta sola: chi chiama deve
 *  mostrarlo subito, perché non esiste nessun modo di rileggerlo. */
export async function createRecoveryCodeNow(): Promise<string> {
  const repo = remote();
  if (!repo) throw new Error("Nessun account: non c'è niente da recuperare");
  return repo.createRecoveryCode();
}

/** Se c'è un codice di recupero da poter usare. `false` anche quando la
 *  domanda non si può fare (nessun account, rete assente): meglio non offrire
 *  un rimedio che non c'è. */
export async function hasRecoveryCode(): Promise<boolean> {
  const repo = remote();
  if (!repo) return false;
  try {
    return await repo.hasRecoveryCode();
  } catch {
    return false;
  }
}

/** Usa il codice di recupero e riporta le chiavi sotto la password attuale.
 *  Serve anche la password perché il codice apre, ma non deve restare l'unica
 *  strada: dopo questa operazione si rientra normalmente con la password. */
export async function redeemRecoveryCode(code: string, currentPassword: string): Promise<void> {
  const repo = remote();
  if (!repo) throw new Error("Nessun account: non c'è niente da recuperare");
  await repo.unlockWithRecovery(code, currentPassword);
}

/** Reimpostazione password: porta le chiavi sotto la password NUOVA.
 *
 *  ⚠️ Va chiamata PRIMA di cambiare la password su Supabase. Se fallisce, il
 *  chiamante deve fermarsi senza cambiare niente: uno stato dove la password
 *  d'accesso è cambiata ma l'involucro no lascia l'utente a guardare i propri
 *  dati senza poterli aprire, ed è irrimediabile. Fallire prima significa
 *  invece che non è successo niente e si può riprovare.
 *
 *  Restituisce `false` quando non c'è niente da fare — sul web, o su un
 *  account che non ha ancora chiavi. Non è un errore: è la condizione di chi
 *  non ha mai cifrato nulla, e per lui una password nuova non rompe niente. */
export async function rewrapKeysForNewPassword(newPassword: string): Promise<boolean> {
  if (!isNative()) return false;
  // ⚠️ Se le chiavi non sono già in memoria si tenta il Keychain, e non è un
  // dettaglio: sulla pagina di reset l'app è appena stata aperta dal link
  // della mail, quindi NIENTE è ancora sbloccato. Senza questo tentativo
  // questa rete non sarebbe mai scattata — proprio nell'unico caso per cui
  // esiste.
  if (!isUnlocked() && !(await unlockFromDevice())) return false;
  const repo = remote();
  if (!repo) return false;
  return repo.rewrapKeys(newPassword);
}

/** Per QUESTO utente non è rimasto niente da cifrare. Il valore è l'uid e non
 *  un `true`: su un dispositivo con più account, il flag di uno non deve
 *  zittire la migrazione di un altro.
 *
 *  Serve solo a non rileggere tutte le tabelle a ogni avvio: se sparisce, si
 *  perde traffico, mai dati. */
const MIGRATED_KEY = "familyvault.e2ee.migrated";

async function alreadyMigrated(repo: SupabaseRepository): Promise<boolean> {
  try {
    const flag = localStorage.getItem(MIGRATED_KEY);
    if (!flag) return false;
    // ⚠️ Prima l'utente ricordato sul dispositivo, POI la sessione. Questa
    // funzione sta davanti alla prima schermata a ogni avvio, e `getSession()`
    // col token scaduto (dopo un'ora) lo rinnova in rete: era un'attesa a
    // schermo nero a quasi ogni apertura dell'app.
    return flag === ((await lastKnownUid()) ?? (await repo.userId()));
  } catch {
    return false;
  }
}

/** La migrazione, senza rumore. Un fallimento non è grave: i dati restano in
 *  chiaro e leggibili, e si riproverà al prossimo accesso. Ciò che NON deve
 *  succedere è che l'utente resti fuori dai propri dati, ed è il motivo per
 *  cui questo `catch` non rilancia. */
async function migrateQuietly(repo: SupabaseRepository): Promise<void> {
  try {
    const summary = await repo.migrateToE2EE();
    const total = summary.reduce((n, s) => n + s.migrated, 0);
    repo.lastMigrationError = null;
    await rememberMigrated(repo, true);
    if (total > 0) console.info(`[e2ee] migrate ${total} righe`);
  } catch (e) {
    // ⚠️ Un errore qui NON deve restare solo in console: sul telefono nessuno
    // la apre, e la prima volta la migrazione e' fallita in silenzio per due
    // giorni senza che se ne accorgesse nessuno. Lo si conserva, cosi' le
    // Impostazioni possono dire "la cifratura non e' attiva, ecco perche'".
    repo.lastMigrationError = errorMessage(e);
    await rememberMigrated(repo, false);
    console.error("[e2ee] migrazione interrotta", repo.lastMigrationError);
  }
}

/** Ricorda (o dimentica) che per questo utente non resta niente da cifrare.
 *  Dimenticare al primo errore è il punto: un tentativo andato male non deve
 *  lasciare in piedi un "è tutto a posto" che salta i tentativi successivi. */
async function rememberMigrated(repo: SupabaseRepository, done: boolean): Promise<void> {
  try {
    if (done) localStorage.setItem(MIGRATED_KEY, await repo.userId());
    else localStorage.removeItem(MIGRATED_KEY);
  } catch {
    // Storage pieno o non disponibile: si rileggerà al prossimo avvio. Costa
    // qualche richiesta, non correttezza.
  }
}

/** Lo stato della cifratura, per l'interfaccia. Il motivo per cui esiste: la
 *  migrazione e' best-effort e tace quando fallisce — giusto, perche' nessuno
 *  deve restare fuori dai propri dati per un errore crittografico, ma senza
 *  questo non c'e' modo di accorgersene. */
export function encryptionState(): { lastError: string | null } {
  return { lastError: remote()?.lastMigrationError ?? null };
}

/** Fa partire la migrazione a mano, e LANCIA se fallisce.
 *  Al contrario di quella automatica: qui l'utente ha chiesto esplicitamente,
 *  quindi ha diritto di sapere com'e' andata. Restituisce quante righe ha
 *  cifrato. */
export async function runMigrationNow(): Promise<number> {
  const repo = remote();
  if (!repo) throw new Error("Nessun account: non c'e' niente da cifrare");
  // Dimenticato prima di provare: se questa lancia, il flag non deve restare
  // su "fatto" e far saltare il tentativo automatico al prossimo avvio.
  await rememberMigrated(repo, false);
  const summary = await repo.migrateToE2EE();
  repo.lastMigrationError = null;
  await rememberMigrated(repo, true);
  return summary.reduce((n, s) => n + s.migrated, 0);
}
