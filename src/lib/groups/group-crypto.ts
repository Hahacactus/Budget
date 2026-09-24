// =============================================================================
// group-crypto.ts — come i dati di un altro membro diventano leggibili
// =============================================================================
// Senza questo file la condivisione mostra NaN: i movimenti di un co-membro
// sono cifrati con la chiave del SUO conto, incartata con la SUA chiave
// personale. Non è che arrivavano illeggibili — non esisteva proprio nessun
// percorso per aprirli.
//
// TRE LIVELLI, e ognuno risolve il problema del successivo:
//
//   1. chiave di GRUPPO   una per gruppo, incartata con la chiave pubblica RSA
//                         di ogni membro (`group_keys`). È l'unica cosa che
//                         serve consegnare a chi entra.
//   2. chiavi dei CONTI   ogni proprietario deposita le chiavi dei conti che
//                         condivide, incartate con la chiave di gruppo
//                         (`group_account_keys`). Da qui si aprono i movimenti.
//   3. il DIZIONARIO      i nomi (categorie, conti, fornitori…) cifrati con la
//                         chiave di gruppo (`group_labels`). Senza, un membro
//                         vedrebbe importi e date ma non di cosa si tratta:
//                         i nomi appartengono al proprietario e sono cifrati
//                         con la sua chiave personale, che nessuno gli darà.
//
// ⚠️ PERCHÉ LA CHIAVE DI GRUPPO E NON UN INCARTO PER OGNI MEMBRO.
// Con l'incarto per-membro, far entrare qualcuno richiede che OGNI proprietario
// torni online per incartargli le proprie chiavi: chi non apre l'app lascia il
// nuovo membro con metà dei dati e nessuna spiegazione. Così invece entrare
// costa UN solo incarto, che può fare chiunque sia già dentro. L'accesso è lo
// stesso — le condivisioni sono per gruppo — cambia solo da chi dipende.
//
// ⚠️ Tutto qui dentro è BEST-EFFORT verso l'alto: se le chiavi non ci sono si
// restituisce quello che si ha. Ma gli IMPORTI no — una decifratura fallita
// interrompe, come ovunque nel resto della cifratura: uno zero silenzioso
// falserebbe i totali di casa senza che nessuno se ne accorga.
// =============================================================================

import { createClient } from "@/lib/supabase/client";
import {
  generateDek,
  exportDek,
  importDek,
  encryptText,
  decryptText,
  decryptTextAllowingPlain,
  isEncrypted,
  wrapKeyForRecipient,
  unwrapKeyFromSender,
  importPublicKey,
} from "@/lib/crypto";
import { getKeySession } from "@/lib/crypto-session";

function sb() {
  return createClient();
}

/** Le chiavi con cui si legge un gruppo: quella di gruppo (nomi) e quelle dei
 *  conti (movimenti). `null` quando non c'è niente da aprire. */
export interface GroupKeyRing {
  groupKey: CryptoKey;
  /** entity_id (conto o portafoglio) → chiave. */
  accountKeys: Map<string, CryptoKey>;
  /** `kind:entity_id` → nome leggibile, dal dizionario condiviso. */
  labels: Map<string, string>;
}


/** La chiave di gruppo esiste, ma non è ancora stata consegnata a me.
 *
 *  Non è un guasto e non si ripara da soli: solo chi ce l'ha può incartarla
 *  per me, e lo fa da sé alla prima apertura dell'app. Merita un messaggio
 *  suo, perché «riprova» o «controlla la connessione» manderebbero l'utente a
 *  cercare un problema che non esiste. */
export class GroupKeyPendingError extends Error {
  constructor() {
    super("La chiave del gruppo non è ancora arrivata su questo dispositivo");
    this.name = "GroupKeyPendingError";
  }
}

// -----------------------------------------------------------------------------
// 1. La chiave di gruppo
// -----------------------------------------------------------------------------

/** La chiave di questo gruppo, aperta con la propria chiave privata RSA.
 *
 *  `null` se non è ancora stata depositata per me — succede a chi è entrato
 *  prima che la condivisione fosse cifrata, e si risolve quando un membro che
 *  ce l'ha esegue `shareGroupKeyWithMembers`. */
export async function loadGroupKey(groupId: string): Promise<CryptoKey | null> {
  const ks = getKeySession();
  if (!ks) return null;
  const { data, error } = await sb()
    .from("group_keys")
    .select("wrapped_key, wrapped_for_self")
    .eq("group_id", groupId)
    .maybeSingle();
  // ⚠️ Un errore NON è "nessuna chiave": trattarli uguale porterebbe a
  // generarne una nuova sopra quella buona, e i dati già cifrati con la
  // vecchia non si riaprirebbero mai più.
  if (error) throw new Error(error.message);
  const row = data as { wrapped_key: string | null; wrapped_for_self: string | null } | null;
  if (!row) return null;

  // Prima l'involucro chiuso con la PROPRIA chiave personale: è l'unico che si
  // apre anche al riavvio dell'app, quando la chiave arriva dal Keychain e la
  // coppia RSA non c'è. Senza questa strada la vista condivisa funzionava solo
  // subito dopo un accesso digitato, e al riavvio tornava a mostrare involucri.
  if (row.wrapped_for_self) {
    try {
      return await importDek(await decryptText(row.wrapped_for_self, ks.personal));
    } catch {
      // Incarto di una password precedente: si riprova dalla via RSA sotto.
    }
  }
  if (!row.wrapped_key || !ks.privateKey) return null;
  const groupKey = await unwrapKeyFromSender(row.wrapped_key, ks.privateKey);
  // Prima volta che la si apre: si lascia la copia per i riavvii futuri.
  await sb()
    .from("group_keys")
    .update({ wrapped_for_self: await encryptText(await exportDek(groupKey), ks.personal) })
    .eq("group_id", groupId)
    .eq("user_id", await currentUserId());
  return groupKey;
}

/** L'uid di chi è collegato ADESSO.
 *
 *  🔴 **Mai ricordato fra una chiamata e l'altra.** Uscendo e rientrando con un
 *  altro account l'app non si riavvia, e un uid tenuto in memoria firmava le
 *  scritture col nome del PRECEDENTE: il server le rifiutava (403) e i nomi
 *  delle categorie non arrivavano mai al gruppo. Nei log del 22 settembre, tre
 *  accessi di fila, tre volte 403.
 *
 *  `getSession()` e non `getUser()`: legge la sessione salvata sul dispositivo,
 *  senza giri di rete. `getUser()` chiama `/auth/v1/user`, e il tetto di
 *  richieste è condiviso da tutti gli utenti del progetto. */
async function currentUserId(): Promise<string> {
  const { data } = await sb().auth.getSession();
  return data.session?.user.id ?? "";
}

/** Consegna la chiave di gruppo a chi ancora non ce l'ha, incartandola con la
 *  sua chiave pubblica. Se il gruppo non ha ancora una chiave, la crea.
 *
 *  Idempotente: chi ce l'ha già viene saltato. Va chiamata all'apertura del
 *  gruppo, così un membro nuovo diventa leggibile senza che nessuno debba
 *  ricordarsi di fare niente. */
export async function shareGroupKeyWithMembers(groupId: string): Promise<CryptoKey | null> {
  // Non serve la PROPRIA chiave privata: incartare per un altro usa la sua
  // chiave PUBBLICA. Pretenderla qui avrebbe reso la condivisione muta a ogni
  // riavvio dell'app, che è esattamente il caso normale.
  const ks = getKeySession();
  if (!ks) return null;

  let groupKey = await loadGroupKey(groupId);
  let selfWrap: string | null = null;

  // Chi sono i membri e chi ha già la chiave.
  // ⚠️ I titolari NON si leggono da `group_keys`: la sua RLS mostra a ognuno
  // la sola propria riga, quindi la risposta sarebbe sempre «nessuno» e la
  // guardia qui sotto sarebbe inerte — con due chiavi di gruppo e il gruppo
  // spaccato in due metà che non si leggono a vicenda.
  const [{ data: members }, { data: existing }] = await Promise.all([
    sb().from("group_members").select("user_id").eq("group_id", groupId),
    sb().rpc("fv_group_key_holders", { p_group_id: groupId }),
  ]);
  const memberIds = (members ?? []).map((m) => m.user_id as string);
  const served = new Set(
    ((existing ?? []) as { user_id: string }[]).map((r) => r.user_id)
  );

  // Nessuna chiave e nessuno che ce l'abbia: questo gruppo non è mai stato
  // cifrato, la creo io. Se invece qualcuno ce l'ha ma io no, NON la creo:
  // ne nascerebbe una seconda e il gruppo si spaccherebbe in due metà che non
  // si leggono a vicenda.
  if (!groupKey) {
    if (served.size > 0) return null;
    groupKey = await generateDek();
    selfWrap = await encryptText(await exportDek(groupKey), ks.personal);
  }

  const missing = memberIds.filter((id) => !served.has(id));
  if (missing.length === 0) return groupKey;

  // ⚠️ NON si legge da `user_keys`: la sua RLS e' `user_id = auth.uid()`,
  // quindi la pubblica di un altro membro non e' visibile e la consegna
  // falliva in silenzio. Non si allarga quella policy — la riga contiene anche
  // gli involucri della password. Si passa da una funzione che restituisce
  // due colonne e basta.
  const { data: keys } = await sb().rpc("fv_group_public_keys", { p_group_id: groupId });

  const me = await currentUserId();
  const rows: {
    group_id: string;
    user_id: string;
    wrapped_key: string;
    wrapped_for_self?: string;
  }[] = [];
  const wantKey = new Set(missing);
  for (const k of (keys ?? []) as { user_id: string; public_key: string | null }[]) {
    if (!wantKey.has(k.user_id)) continue;
    // Chi non ha ancora una coppia RSA (non ha mai aperto l'app aggiornata)
    // si salta: la riceverà al giro dopo, quando la sua pubblica esisterà.
    if (!k.public_key) continue;
    rows.push({
      group_id: groupId,
      user_id: k.user_id,
      wrapped_key: await wrapKeyForRecipient(groupKey, await importPublicKey(k.public_key)),
      // La copia personale vale solo per la MIA riga: apre la chiave di gruppo
      // al riavvio, quando la coppia RSA non torna dal Keychain.
      ...(k.user_id === me && selfWrap ? { wrapped_for_self: selfWrap } : {}),
    });
  }
  // ⚠️ UNA RIGA PER VOLTA, e non è pignoleria. PostgREST esegue un insert
  // multiplo come UN'UNICA istruzione: se una sola riga viene rifiutata,
  // fallisce tutto il blocco e NESSUNO riceve la chiave. È successo davvero —
  // un `upsert` che andava in conflitto sulla riga di un altro membro
  // diventava un UPDATE non permesso, 403, e la consegna moriva lì.
  //
  // `insert` e non `upsert`: per costruzione queste righe non esistono, e la
  // policy di UPDATE è ristretta alla propria (nessuno deve poter
  // sovrascrivere l'involucro di un altro).
  let delivered = 0;
  for (const row of rows) {
    const { error } = await sb().from("group_keys").insert(row);
    if (error) {
      // Chi non riceve la chiave la riceverà al prossimo giro: intanto gli
      // altri l'hanno avuta, che è meglio di nessuno.
      console.error("[e2ee] consegna chiave di gruppo fallita", row.user_id, error.message);
      continue;
    }
    delivered++;
  }
  if (rows.length > 0 && delivered === 0) {
    throw new Error(`Nessuna chiave di gruppo consegnata (${rows.length} tentativi)`);
  }
  return groupKey;
}

// -----------------------------------------------------------------------------
// 2. Le chiavi dei conti condivisi
// -----------------------------------------------------------------------------

/** Deposita, incartate con la chiave di gruppo, le chiavi dei conti e dei
 *  portafogli che io condivido in questo gruppo. Senza questo passaggio gli
 *  altri membri vedono le righe ma non possono aprirle.
 *
 *  Idempotente: riscrive gli stessi involucri, che è innocuo (la chiave dentro
 *  è la stessa) e ripara il caso in cui la chiave di gruppo sia cambiata. */
export async function depositMyAccountKeys(
  groupId: string,
  groupKey: CryptoKey
): Promise<number> {
  const ks = getKeySession();
  if (!ks) return 0;
  // ⚠️ Filtrato sul proprietario. Senza, bastava che UN ALTRO membro
  // condividesse "tutto" perche' io depositassi le chiavi di conti che non ho
  // mai condiviso — e con la revoca non retroattiva, quelle chiavi restano
  // fuori per sempre.
  const me = await currentUserId();
  if (!me) return 0;
  const { data: shares } = await sb()
    .from("group_shares")
    .select("scope, account_id, portfolio_id")
    .eq("group_id", groupId)
    .eq("owner_user_id", me);
  if (!shares || shares.length === 0) return 0;

  const rows = shares as {
    scope: string;
    account_id: string | null;
    portfolio_id: string | null;
  }[];
  // `scope = 'all'` condivide tutto quello che ho, presente e futuro: vanno
  // depositate le chiavi di ogni conto e portafoglio, non solo di quelli
  // elencati. È il motivo per cui questa funzione rilegge le tabelle invece di
  // fidarsi delle righe di condivisione.
  const shareAll = rows.some((r) => r.scope === "all");
  const wanted: { id: string; kind: "account" | "portfolio" }[] = [];

  const [{ data: accounts }, { data: portfolios }] = await Promise.all([
    sb().from("accounts").select("id, wrapped_key"),
    sb().from("investment_portfolios").select("id, wrapped_key"),
  ]);
  const accById = new Map(
    ((accounts ?? []) as { id: string; wrapped_key: string | null }[]).map((a) => [a.id, a])
  );
  const pfById = new Map(
    ((portfolios ?? []) as { id: string; wrapped_key: string | null }[]).map((p) => [p.id, p])
  );

  if (shareAll) {
    for (const id of accById.keys()) wanted.push({ id, kind: "account" });
    for (const id of pfById.keys()) wanted.push({ id, kind: "portfolio" });
  } else {
    for (const r of rows) {
      if (r.account_id) wanted.push({ id: r.account_id, kind: "account" });
      if (r.portfolio_id) wanted.push({ id: r.portfolio_id, kind: "portfolio" });
    }
  }

  const out: {
    group_id: string;
    entity_id: string;
    kind: string;
    key_enc: string;
  }[] = [];
  for (const w of wanted) {
    const wrapped = (w.kind === "account" ? accById.get(w.id) : pfById.get(w.id))?.wrapped_key;
    // Nessun involucro = conto nato prima delle chiavi per conto. Si salta: i
    // suoi contenuti sono ancora in chiaro e si leggono comunque.
    if (!wrapped) continue;
    const key = await importDek(await decryptText(wrapped, ks.personal));
    out.push({
      group_id: groupId,
      entity_id: w.id,
      kind: w.kind,
      key_enc: await encryptText(await exportDek(key), groupKey),
    });
  }
  if (out.length === 0) return 0;
  const { error } = await sb()
    .from("group_account_keys")
    .upsert(out, { onConflict: "group_id,entity_id" });
  if (error) throw new Error(error.message);
  return out.length;
}

/** Le chiavi dei conti condivisi nel gruppo, aperte con la chiave di gruppo. */
export async function loadSharedAccountKeys(
  groupId: string,
  groupKey: CryptoKey
): Promise<Map<string, CryptoKey>> {
  const out = new Map<string, CryptoKey>();
  const { data, error } = await sb()
    .from("group_account_keys")
    .select("entity_id, key_enc")
    .eq("group_id", groupId);
  if (error) throw new Error(error.message);
  for (const r of (data ?? []) as { entity_id: string; key_enc: string }[]) {
    try {
      out.set(r.entity_id, await importDek(await decryptText(r.key_enc, groupKey)));
    } catch {
      // Involucro fatto con un'altra chiave di gruppo (o danneggiato): si
      // salta questo conto invece di far cadere tutto il gruppo.
    }
  }
  return out;
}

/** Tutto il necessario per leggere un gruppo, in una chiamata. Prima consegna
 *  la chiave a chi manca e deposita le proprie, poi raccoglie. */
export async function buildGroupKeyRing(groupId: string): Promise<GroupKeyRing | null> {
  const groupKey = await shareGroupKeyWithMembers(groupId);
  if (!groupKey) return null;
  // Il dizionario si legge PRIMA di pubblicare il proprio: serve a sapere cosa
  // c'è già, e a non riscrivere 270 etichette identiche a ogni apertura della
  // vista condivisa. Su rete mobile la differenza si sente.
  const labels = await loadGroupLabels(groupId, groupKey);
  // Le mie chiavi e le mie etichette, prima di leggere: così chi guarda dopo
  // di me trova già tutto, senza che io debba fare niente di esplicito.
  //
  // ⚠️ Best-effort, e la distinzione conta: DEPOSITARE serve agli altri,
  // LEGGERE serve a me. Un problema in scrittura non deve chiudermi fuori dai
  // dati condivisi — successo il 9 agosto, quando un insert rifiutato faceva
  // comparire «serve la connessione» al posto di tutto il gruppo.
  // 🔴 **Non si ASPETTA il deposito.** Sono due scritture che servono agli
  // ALTRI — mettono a disposizione le mie chiavi e i miei nomi — e finché le si
  // attendeva l'utente guardava una schermata vuota per il beneficio di
  // qualcun altro. Sono la parte più lenta dell'apertura di un gruppo (una
  // insert per conto, più il dizionario delle etichette) e non servono a
  // NIENTE di ciò che si sta per disegnare. Partono e basta; se falliscono, il
  // giro dopo riprova.
  void (async () => {
    try {
      await depositMyAccountKeys(groupId, groupKey);
      await publishMyLabels(groupId, groupKey, labels);
    } catch (e) {
      console.error("[e2ee] deposito chiavi/etichette di gruppo fallito", e);
    }
  })();
  return {
    groupKey,
    accountKeys: await loadSharedAccountKeys(groupId, groupKey),
    labels,
  };
}

// -----------------------------------------------------------------------------
// 3. Il dizionario delle etichette
// -----------------------------------------------------------------------------

type LabelKind = "category" | "vendor" | "account" | "portfolio" | "asset";

/** Le MIE righe con l'id in `ids`, a pezzi da 100: un filtro `in` lungo
 *  allunga l'indirizzo, e PostgREST non restituisce mai più di 1000 righe —
 *  tagliando senza dirlo. */
async function selectByIds<T>(
  table: string,
  columns: string,
  ids: string[] | undefined
): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ids && i < ids.length; i += 100) {
    const { data, error } = await sb()
      .from(table)
      .select(columns)
      .in("id", ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
  }
  return out;
}

/** Pubblica i nomi delle MIE entità, cifrati con la chiave di gruppo, così i
 *  co-membri sappiano di cosa parlano le righe che vedono.
 *
 *  Solo i nomi: non è una seconda copia dei dati, è il minimo che rende
 *  leggibile ciò che è già condiviso. */
export async function publishMyLabels(
  groupId: string,
  groupKey: CryptoKey,
  existing: Map<string, string> = new Map()
): Promise<number> {
  const ks = getKeySession();
  if (!ks) return 0;

  // ⚠️ SOLO le entita' che il gruppo puo' gia' vedere. Pubblicare tutte le
  // proprie categorie regalava i nomi anche di quelle usate in conti mai
  // condivisi — «Terapia», «Avvocato»: esattamente i nomi che uno non
  // condivide. La funzione SQL restituisce l'elenco esatto.
  const { data: allowed, error: allowErr } = await sb().rpc("fv_my_shared_label_ids", {
    p_group_id: groupId,
  });
  if (allowErr) throw new Error(allowErr.message);
  // Si leggono SOLO le entità dell'elenco: le altre non si pubblicano, e non
  // c'è motivo di scaricarle e aprirle.
  const idsOf = new Map<LabelKind, string[]>();
  for (const r of (allowed ?? []) as { kind: LabelKind; entity_id: string }[]) {
    idsOf.set(r.kind, [...(idsOf.get(r.kind) ?? []), r.entity_id]);
  }
  if (idsOf.size === 0) return 0;

  // ⚠️ `owner_user_id` e' NOT NULL e — al contrario di `group_account_keys` —
  // NON ha `default auth.uid()`. Ometterlo faceva fallire l'insert, e l'errore
  // arrivava all'utente travestito da «serve la connessione».
  const me = await currentUserId();
  if (!me) return 0;

  type Named = { id: string; name: string | null };
  type Keyed = Named & { wrapped_key: string | null };
  const [cats, vends, assets, accs, pfs] = await Promise.all([
    selectByIds<Named>("categories", "id, name", idsOf.get("category")),
    selectByIds<Named>("vendors", "id, name", idsOf.get("vendor")),
    selectByIds<Named>("investment_assets", "id, name", idsOf.get("asset")),
    selectByIds<Keyed>("accounts", "id, name, wrapped_key", idsOf.get("account")),
    selectByIds<Keyed>("investment_portfolios", "id, name, wrapped_key", idsOf.get("portfolio")),
  ]);
  const rows: {
    group_id: string;
    kind: LabelKind;
    entity_id: string;
    owner_user_id: string;
    label_enc: string;
  }[] = [];

  /** Aggiunge un'etichetta solo se non c'è già identica: gli involucri hanno
   *  un IV casuale, quindi due cifrati dello stesso nome sono diversi e non si
   *  possono confrontare — si confronta il testo in chiaro. */
  const add = async (kind: LabelKind, id: string, encName: string, key: CryptoKey) => {
    // `AllowingPlain`: sono i nomi delle MIE entità, e finché la migrazione non
    // è passata sono ancora in chiaro. Le sto per richiudere con la chiave di
    // gruppo, quindi non c'è niente da guadagnare a declassarle.
    const plain = await decryptTextAllowingPlain(encName, key);
    // Ancora un involucro dopo averlo aperto = un nome chiuso due volte. Mai
    // pubblicarlo: il gruppo lo mostrerebbe come se fosse il nome.
    if (isEncrypted(plain)) return;
    if (existing.get(`${kind}:${id}`) === plain) return;
    rows.push({
      group_id: groupId,
      kind,
      entity_id: id,
      owner_user_id: me,
      // È l'unico punto in cui un contenuto cambia chiave: si apre con quella
      // del proprietario e si richiude con quella di gruppo.
      label_enc: await encryptText(plain, groupKey),
    });
  };

  /** 🔴 Un nome che non si apre salta SOLO lui. Prima un'eccezione su una
   *  riga buttava via tutto il giro, e con lei i nomi di tutte le altre. */
  const safely = async (kind: LabelKind, id: string, publish: () => Promise<void>) => {
    try {
      await publish();
    } catch (e) {
      console.warn("[e2ee] nome non pubblicato nel gruppo", kind, id, e);
    }
  };

  for (const [kind, list] of [
    ["category", cats],
    ["vendor", vends],
    ["asset", assets],
  ] as const) {
    for (const r of list) {
      const name = r.name;
      if (name) await safely(kind, r.id, () => add(kind, r.id, name, ks.personal));
    }
  }

  // ⚠️ Conti e portafogli hanno il nome sotto la chiave DEL CONTO, non la
  // personale (è ciò che permette a un membro di vedere a quale conto
  // appartiene un movimento). Aprirli con la personale fallirebbe.
  for (const [kind, list] of [
    ["account", accs],
    ["portfolio", pfs],
  ] as const) {
    for (const r of list) {
      const { name, wrapped_key } = r;
      if (!name || !wrapped_key) continue;
      await safely(kind, r.id, async () => {
        const own = await importDek(await decryptText(wrapped_key, ks.personal));
        await add(kind, r.id, name, own);
      });
    }
  }

  if (rows.length === 0) return 0;
  const { error } = await sb()
    .from("group_labels")
    .upsert(rows, { onConflict: "group_id,kind,entity_id" });
  if (error) throw new Error(error.message);
  return rows.length;
}

/** Pubblica le MIE etichette senza leggere niente d'altro.
 *
 *  🔴 **Serve perché il dizionario si aggiornava solo aprendo la vista
 *  condivisa.** I nomi delle mie categorie li può pubblicare solo il MIO
 *  dispositivo — sono cifrati con la mia chiave personale — e finché l'unico
 *  innesco era `buildGroupKeyRing`, chi non apriva mai la scheda del gruppo non
 *  li pubblicava mai. Dall'altra parte il co-membro vedeva un involucro al
 *  posto del nome (segnalato il 19 agosto, con lo screenshot di una categoria
 *  scritta `fvenc1:…` dentro i Report).
 *
 *  Si chiama all'avvio, in sottofondo, per ogni gruppo: `publishMyLabels`
 *  confronta con ciò che c'è già e non scrive niente quando nulla è cambiato,
 *  quindi il costo normale sono tre letture e nessuna scrittura. */
export async function refreshMyGroupLabels(groupId: string): Promise<void> {
  const groupKey = await shareGroupKeyWithMembers(groupId);
  if (!groupKey) return;
  await publishMyLabels(groupId, groupKey, await loadGroupLabels(groupId, groupKey));
}

/** Adotta le categorie e i fornitori che un co-membro ha creato nei MIEI dati.
 *
 *  Chi ha il permesso di modifica su un mio conto può crearne al volo
 *  (`fv_group_create_*`), ma non ha la mia chiave personale: la riga nasce col
 *  nome VUOTO, e il nome sta nel dizionario di gruppo, cifrato con la chiave di
 *  gruppo. Qui lo si prende e lo si richiude con la mia chiave, come se l'avessi
 *  creata io. Torna quante righe ha adottato.
 *
 *  ⚠️ `.eq("name", "")` nella scrittura: se nel frattempo l'ho rinominata io,
 *  il nome che ho scelto vince e questa scrittura non tocca niente. */
export async function adoptPendingNames(groupId: string): Promise<number> {
  const ks = getKeySession();
  if (!ks) return 0;
  const me = await currentUserId();
  if (!me) return 0;
  const [cats, vens] = await Promise.all([
    sb().from("categories").select("id").eq("user_id", me).eq("name", ""),
    sb().from("vendors").select("id").eq("user_id", me).eq("name", ""),
  ]);
  if (cats.error) throw new Error(cats.error.message);
  if (vens.error) throw new Error(vens.error.message);
  const pending: Array<[LabelKind, "categories" | "vendors", string]> = [
    ...((cats.data ?? []) as { id: string }[]).map(
      (r) => ["category", "categories", r.id] as [LabelKind, "categories", string]
    ),
    ...((vens.data ?? []) as { id: string }[]).map(
      (r) => ["vendor", "vendors", r.id] as [LabelKind, "vendors", string]
    ),
  ];
  // Il caso di tutti i giorni: niente da adottare, e nessun'altra lettura.
  if (pending.length === 0) return 0;
  const groupKey = await loadGroupKey(groupId);
  if (!groupKey) return 0;
  const labels = await loadGroupLabels(groupId, groupKey);
  let adopted = 0;
  for (const [kind, table, id] of pending) {
    const name = labels.get(`${kind}:${id}`);
    // Etichetta assente (creata in un altro gruppo) o illeggibile: la riga
    // resta in attesa, e il gruppo giusto la adotterà al suo giro.
    if (!name || isEncrypted(name)) continue;
    const { data, error } = await sb()
      .from(table)
      .update({
        name: await encryptText(name, ks.personal),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("name", "")
      .select("id");
    if (error) {
      console.warn("[e2ee] nome non adottato", kind, id, error.message);
      continue;
    }
    adopted += (data ?? []).length;
  }
  return adopted;
}

/** Il dizionario del gruppo, decifrato: `kind:entity_id` → nome. */
export async function loadGroupLabels(
  groupId: string,
  groupKey: CryptoKey
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const { data, error } = await sb()
    .from("group_labels")
    .select("kind, entity_id, label_enc")
    .eq("group_id", groupId);
  if (error) throw new Error(error.message);
  for (const r of (data ?? []) as { kind: string; entity_id: string; label_enc: string }[]) {
    try {
      out.set(`${r.kind}:${r.entity_id}`, await decryptText(r.label_enc, groupKey));
    } catch {
      // Etichetta di una chiave di gruppo precedente: si ignora, il nome
      // resterà quello di ripiego. Un nome mancante è brutto, non pericoloso.
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// 4. La faccia del gruppo
// -----------------------------------------------------------------------------
// Serve al selettore, quando i gruppi sono più d'uno: il nome da solo non basta
// a riconoscerli al volo. Sta a parte dal resto perché ha un ciclo di vita
// diverso — si legge PIGRAMENTE, all'apertura del selettore, non a ogni
// caricamento dei dati.

/** Cifra una foto (data URL) con la chiave del gruppo, pronta per
 *  `setGroupPhoto`. `null` per toglierla.
 *
 *  ⚠️ La chiave di GRUPPO e non la personale: così la aprono tutti i membri, e
 *  chi entra domani la vede appena riceve la chiave — senza che nessuno debba
 *  tornare online a re-incartarla. È la ragione per cui qui non serve la copia
 *  `_self` che hanno `group_keys` e `profiles`: quelle dipendono da una
 *  password, la chiave di gruppo no. */
export async function encryptGroupPhoto(
  groupId: string,
  dataUrl: string | null
): Promise<string | null> {
  if (!dataUrl) return null;
  const gk = await loadGroupKey(groupId);
  if (!gk) throw new GroupKeyPendingError();
  return encryptText(dataUrl, gk);
}

/** Le foto dei gruppi indicati, aperte. Solo quelle che si aprono davvero.
 *
 *  ⚠️ Best effort per gruppo: se la chiave di uno non c'è ancora, o l'involucro
 *  è stato fatto con una chiave diversa, quel gruppo resta **senza foto** —
 *  che è esattamente ciò che si mostra a chi non ne ha messa una. Un gruppo
 *  senza faccia si sceglie lo stesso, per nome; un errore a schermo no. */
export async function decryptGroupPhotos(
  gruppi: { id: string; photo: string | null }[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const g of gruppi) {
    if (!g.photo) continue;
    try {
      const gk = await loadGroupKey(g.id);
      if (!gk) continue;
      out.set(g.id, await decryptText(g.photo, gk));
    } catch {
      /* niente foto per questo gruppo: si mostra il solo nome */
    }
  }
  return out;
}
