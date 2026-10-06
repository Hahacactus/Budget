import { createClient } from "@/lib/supabase/client";

// Accesso ai "Gruppi" (nucleo famigliare). Le mutazioni passano da funzioni SQL
// SECURITY DEFINER (fv_*), la lettura dei gruppi/membri dalle RLS. Vale web +
// nativo (supabase-js): sono chiamate online (i gruppi non entrano nel sync
// offline-first). Vedi supabase_groups.sql.

export interface Group {
  id: string;
  name: string;
  created_by: string;
  invite_code: string;
  /** Quando il codice smette di funzionare (7 giorni, vedi
   *  `supabase_group_invite_expiry.sql`). `null` non dovrebbe più capitare —
   *  il default è sulla colonna — ma resta ammesso: una riga senza scadenza
   *  significa «non scade», ed è meglio di un invito che muore per un bug. */
  invite_expires_at: string | null;
  /** Foto del gruppo, **ancora cifrata** con la chiave di gruppo. Si apre solo
   *  quando serve (all'apertura del selettore), non a ogni caricamento: aprire
   *  la chiave di N gruppi a ogni avvio si pagherebbe sempre, per una cosa che
   *  si guarda di rado. `null` = nessuna foto, e non si mostra nessun
   *  segnaposto. */
  photo: string | null;
  created_at: string;
}

export interface GroupMember {
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
  email: string;
  /** Nome scelto dall'utente, se ne ha uno. Non arriva da `fv_group_members`:
   *  lo aggiunge `SharedScopeProvider` unendo `fv_group_profiles`, così ogni
   *  punto dell'app che mostra un membro passa da un dato solo. */
  username?: string | null;
  /** Foto già decifrata con la chiave del gruppo. Stessa provenienza. */
  photo?: string | null;
}

function client() {
  return createClient();
}

/** Gruppi di cui sono membro (RLS: vedo solo i miei).
 *
 *  ⚠️ L'ordine è quello di CREAZIONE e non si tocca: la posizione nel selettore
 *  diventa memoria muscolare, e una lista che si riordina da sé (per ultimo
 *  usato, o per nome) fa toccare il gruppo sbagliato. */
export async function listMyGroups(): Promise<Group[]> {
  const { data, error } = await client()
    .from("groups")
    .select("id,name,created_by,invite_code,invite_expires_at,photo,created_at")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Group[];
}

/** (Creatore) Rinomino il gruppo. */
export async function renameGroup(groupId: string, name: string): Promise<void> {
  const { error } = await client().rpc("fv_rename_group", {
    p_group_id: groupId,
    p_name: name,
  });
  if (error) throw new Error(error.message);
}

/** (Qualunque membro) Imposto la foto del gruppo, **già cifrata** dal chiamante
 *  con la chiave di gruppo. `null` la toglie. */
export async function setGroupPhoto(
  groupId: string,
  photoEnc: string | null
): Promise<void> {
  const { error } = await client().rpc("fv_set_group_photo", {
    p_group_id: groupId,
    p_photo: photoEnc,
  });
  if (error) throw new Error(error.message);
}

/** Membri di un gruppo, via funzione SECURITY DEFINER. Dal 6 ottobre 2026 il
 *  campo `email` porta un'etichetta neutra («#a1b2c3»), non più l'indirizzo. */
export async function listMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await client().rpc("fv_group_members", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as GroupMember[];
}

/** Crea un gruppo (io divento owner). Ritorna il gruppo. */
export async function createGroup(name: string): Promise<Group> {
  const { data, error } = await client().rpc("fv_create_group", {
    p_name: name,
  });
  if (error) throw new Error(error.message);
  return data as Group;
}

/** Mi unisco a un gruppo tramite codice invito. */
export async function joinGroup(code: string): Promise<Group> {
  const { data, error } = await client().rpc("fv_join_group", {
    p_code: code.trim(),
  });
  if (error) throw new Error(error.message);
  return data as Group;
}

/** Esco da un gruppo. */
export async function leaveGroup(groupId: string): Promise<void> {
  const { error } = await client().rpc("fv_leave_group", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
}

/** (Owner) Rimuovo un membro dal gruppo. */
export async function removeMember(
  groupId: string,
  userId: string
): Promise<void> {
  const { error } = await client().rpc("fv_remove_member", {
    p_group_id: groupId,
    p_user: userId,
  });
  if (error) throw new Error(error.message);
}

/** Segnalo il nome o la foto di un membro (`userId`) o del gruppo (`null`).
 *  Arriva per email al Titolare (supabase_legal_records.sql): App Store 1.2. */
export async function reportContent(
  groupId: string,
  userId: string | null,
  photo: string | null
): Promise<void> {
  const { error } = await client().rpc("fv_report_content", {
    p_group_id: groupId,
    p_user: userId,
    // La foto è cifrata: il Titolare la vede solo così, nell'email della
    // segnalazione (la funzione non la salva in nessuna tabella).
    p_evidence: photo,
  });
  if (error) throw new Error(error.message);
}

/** (Owner) Rigenero il codice invito (invalida il precedente). Ritorna il nuovo. */
export async function regenerateInvite(groupId: string): Promise<string> {
  const { data, error } = await client().rpc("fv_regenerate_invite", {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
