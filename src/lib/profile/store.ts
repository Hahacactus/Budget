// =============================================================================
// store.ts — leggere e scrivere il profilo.
// =============================================================================
// Due dati con due regole opposte, ed è la cosa che rende questo file diverso
// da un normale CRUD:
//
//   * il NOME UTENTE viaggia IN CHIARO. L'unicità globale pretende che il
//     server possa confrontare, e non si confronta ciò che non si legge.
//   * la FOTO è CIFRATA e il server non la vede mai. Due copie dello stesso
//     blocco: una sotto la chiave PERSONALE (`profiles.photo_self`, la copia
//     con cui il proprietario la riapre e la re-incarta) e una sotto la chiave
//     del GRUPPO (`group_profiles.photo`, quella che leggono gli altri).
//
// ⚠️ La copia personale non è ridondanza. Senza, entrare in un gruppo nuovo da
// un dispositivo diverso da quello dove la foto è stata scelta significherebbe
// non avere niente da incartare per quel gruppo: la foto sparirebbe per i
// membri nuovi senza che nessuno capisca perché. È lo stesso motivo per cui
// `group_keys` tiene `wrapped_for_self`.

import { createClient } from "@/lib/supabase/client";
import { encryptText, decryptText } from "@/lib/crypto";
import { getKeySession } from "@/lib/crypto-session";
import { loadGroupKey } from "@/lib/groups/group-crypto";
import { listMyGroups } from "@/lib/groups/client";
import { validateUsername, type UsernameProblem } from "./username";

export interface MyProfile {
  username: string | null;
  /** Data URL già decifrato, pronto per un `<img src>`. */
  photo: string | null;
  /** ⚠️ «C'è una foto ma NON si è potuta aprire»: l'involucro esiste e la
   *  chiave personale non era ancora in sessione. Distinguerlo da "foto
   *  assente" è necessario, sennò una corsa con il Keychain al lancio si
   *  fissa come «non hai messo nessuna foto» per tutta la sessione — e chi
   *  legge non ha modo di sapere che invece c'è. */
  photoLocked?: boolean;
}

function client() {
  return createClient();
}

async function myUid(): Promise<string | null> {
  // `getSession` e non `getUser`: quest'ultimo è un giro di rete, e il tetto di
  // richieste del progetto è condiviso fra tutti gli utenti.
  const { data } = await client().auth.getSession();
  return data.session?.user?.id ?? null;
}

// -----------------------------------------------------------------------------
// Lettura
// -----------------------------------------------------------------------------

export async function loadMyProfile(): Promise<MyProfile | null> {
  const uid = await myUid();
  if (!uid) return null;
  const { data, error } = await client()
    .from("profiles")
    .select("username,photo_self")
    .eq("user_id", uid)
    .maybeSingle();
  // Nessun profilo = nessun errore: è lo stato normale di chi non l'ha mai
  // aperto. Un errore vero (rete, permessi) non deve però passare per "vuoto",
  // sennò la UI proporrebbe di creare un nome che esiste già.
  if (error) throw new Error(error.message);
  if (!data) return { username: null, photo: null };

  let photo: string | null = null;
  let photoLocked = false;
  const key = getKeySession()?.personal;
  if (data.photo_self) {
    if (!key) {
      // Chiave non ancora arrivata dal Keychain: non è "nessuna foto", è
      // "non ancora leggibile". Chi chiama riproverà.
      photoLocked = true;
    } else {
      try {
        photo = await decryptText(data.photo_self, key);
      } catch {
        // Chiave sbagliata o involucro rovinato: si mostrano le iniziali. Una
        // foto illeggibile non è un motivo per non far vedere il profilo.
        photo = null;
      }
    }
  }
  return { username: data.username ?? null, photo, photoLocked };
}

// -----------------------------------------------------------------------------
// Nome utente
// -----------------------------------------------------------------------------

export type SaveUsernameResult =
  | { ok: true; username: string }
  | { ok: false; problem: UsernameProblem | "taken" | "offline" };

/** `true` se il nome è libero. Corrispondenza ESATTA: non esiste da qui nessun
 *  modo di ottenere l'elenco dei nomi altrui, solo di chiedere di uno. */
export async function isUsernameFree(name: string): Promise<boolean> {
  const uid = await myUid();
  const { data, error } = await client().rpc("fv_find_profile", {
    p_name: name,
  });
  if (error) throw new Error(error.message);
  const righe = (data ?? []) as Array<{ user_id: string }>;
  // Il proprio nome non è "occupato" da qualcun altro: senza questo, salvare
  // due volte lo stesso nome darebbe «già preso» a chi ce l'ha.
  return righe.every((r) => r.user_id === uid);
}

export async function saveUsername(input: string): Promise<SaveUsernameResult> {
  const check = validateUsername(input);
  if (!check.ok) return { ok: false, problem: check.problem! };

  const uid = await myUid();
  if (!uid) return { ok: false, problem: "offline" };

  try {
    if (!(await isUsernameFree(check.value))) {
      return { ok: false, problem: "taken" };
    }
  } catch {
    return { ok: false, problem: "offline" };
  }

  const { error } = await client()
    .from("profiles")
    .upsert({ user_id: uid, username: check.value }, { onConflict: "user_id" });

  if (error) {
    // ⚠️ Il controllo preventivo qui sopra è una cortesia, NON la garanzia: fra
    // la verifica e la scrittura qualcun altro può prendersi lo stesso nome.
    // A decidere è sempre l'indice unico del database, e il suo errore va
    // tradotto invece di mostrato.
    if (error.code === "23505") return { ok: false, problem: "taken" };
    if (error.code === "23514") return { ok: false, problem: "profanity" };
    return { ok: false, problem: "offline" };
  }
  return { ok: true, username: check.value };
}

export async function clearUsername(): Promise<void> {
  const uid = await myUid();
  if (!uid) return;
  const { error } = await client()
    .from("profiles")
    .upsert({ user_id: uid, username: null }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}

// -----------------------------------------------------------------------------
// Foto
// -----------------------------------------------------------------------------

/** Salva la foto (già ridimensionata) cifrandola, e la deposita in tutti i
 *  gruppi di cui faccio parte. `null` la rimuove.
 *
 *  ⚠️ Il deposito nei gruppi è BEST EFFORT: serve agli ALTRI, e un gruppo
 *  irraggiungibile non deve impedire di salvare la propria foto. Stessa regola
 *  di `group_labels`, dove il contrario faceva arrivare all'utente un «serve la
 *  connessione» per un'operazione che era andata a buon fine. */
export async function saveMyPhoto(dataUrl: string | null): Promise<void> {
  const uid = await myUid();
  const key = getKeySession()?.personal;
  if (!uid) throw new Error("no-session");
  if (!key) throw new Error("keys-locked");

  const cifrata = dataUrl ? await encryptText(dataUrl, key) : null;
  const { error } = await client()
    .from("profiles")
    .upsert({ user_id: uid, photo_self: cifrata }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);

  await depositPhotoInGroups(dataUrl, uid);
}

/** Re-incarta la foto per ogni gruppo. Da chiamare anche dopo essere entrati in
 *  un gruppo nuovo: la copia personale è lì apposta per poterlo fare. */
export async function depositPhotoInGroups(
  dataUrl: string | null,
  uid?: string
): Promise<void> {
  const me = uid ?? (await myUid());
  if (!me) return;
  let gruppi: Array<{ id: string }> = [];
  try {
    gruppi = await listMyGroups();
  } catch {
    return;
  }
  for (const g of gruppi) {
    try {
      if (!dataUrl) {
        await client()
          .from("group_profiles")
          .delete()
          .eq("group_id", g.id)
          .eq("user_id", me);
        continue;
      }
      const gk = await loadGroupKey(g.id);
      if (!gk) continue;
      const perIlGruppo = await encryptText(dataUrl, gk);
      await client()
        .from("group_profiles")
        .upsert(
          { group_id: g.id, user_id: me, photo: perIlGruppo, updated_at: new Date().toISOString() },
          { onConflict: "group_id,user_id" }
        );
    } catch {
      // Un gruppo che non si apre non deve fermare gli altri.
    }
  }
}

// -----------------------------------------------------------------------------
// I profili degli altri membri
// -----------------------------------------------------------------------------

export interface GroupProfile {
  userId: string;
  username: string | null;
  /** Data URL decifrato con la chiave del gruppo, o `null`. */
  photo: string | null;
}

export async function loadGroupProfiles(
  groupId: string
): Promise<GroupProfile[]> {
  const { data, error } = await client().rpc("fv_group_profiles", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  const righe = (data ?? []) as Array<{
    user_id: string;
    username: string | null;
    photo: string | null;
  }>;

  // La chiave del gruppo si apre UNA volta per tutte le righe: aprirla per
  // ciascuna significherebbe rifare il giro delle chiavi per ogni membro.
  let gk: CryptoKey | null = null;
  if (righe.some((r) => r.photo)) {
    try {
      gk = await loadGroupKey(groupId);
    } catch {
      gk = null;
    }
  }

  return Promise.all(
    righe.map(async (r) => {
      let photo: string | null = null;
      if (r.photo && gk) {
        try {
          photo = await decryptText(r.photo, gk);
        } catch {
          photo = null;
        }
      }
      return { userId: r.user_id, username: r.username, photo };
    })
  );
}
