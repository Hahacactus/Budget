// =============================================================================
// key-ring.ts — quale chiave apre quale riga
// =============================================================================
// `crypto-rows.ts` sa QUALI campi cifrare; questo modulo sa CON COSA.
//
// LA REGOLA, in una riga: i movimenti usano la chiave del loro CONTO, tutto il
// resto usa la chiave personale.
//
//   conto / portafoglio        chiave propria (`accounts.wrapped_key`)
//   movimenti, ricorrenti      la chiave del conto a cui appartengono
//   operazioni di investimento la chiave del portafoglio
//   categorie, fornitori,      chiave personale: non si condividono, e
//   budget, memoria scansioni  ciò che serve al gruppo passa da `group_labels`
//
// ⚠️ OGNI CONTO HA LA SUA CHIAVE DALLA NASCITA, condiviso o no.
// È la decisione che rende la condivisione un'operazione istantanea: si incarta
// una chiave che esiste già per il nuovo membro, e i movimenti non si toccano.
// L'alternativa — chiave personale finché il conto è privato, chiave dedicata
// quando viene condiviso — avrebbe imposto di RICIFRARE tutti i movimenti al
// momento della condivisione: migliaia di righe, un'operazione lunga che se si
// interrompe a metà lascia il conto in due forme diverse e nessuna delle due
// completa. Non vale il risparmio di una colonna.
//
// La chiave del conto è a sua volta incartata con la chiave personale del
// proprietario: sul server non compare mai in chiaro.
// =============================================================================

import {
  generateAccountKey,
  encryptText,
  decryptText,
  exportDek,
  importDek,
} from "../crypto";

/** Chiavi già aperte in questa sessione, per non ripetere la decifratura a ogni
 *  riga: un `load()` con 4482 movimenti su 3 conti farebbe 4482 aperture
 *  identiche invece di 3. Si svuota al `lock()`. */
const accountKeys = new Map<string, CryptoKey>();

export function clearKeyRing(): void {
  accountKeys.clear();
}

/** Crea la chiave di un conto nuovo e la restituisce insieme al suo involucro,
 *  da salvare in `accounts.wrapped_key`. */
export async function createAccountKey(personal: CryptoKey): Promise<{
  key: CryptoKey;
  wrapped: string;
}> {
  const key = await generateAccountKey();
  return { key, wrapped: await encryptText(await exportDek(key), personal) };
}

/** Apre la chiave di un conto partendo dal suo involucro.
 *
 *  `wrapped` null significa conto creato prima della cifratura: si usa la
 *  chiave personale, così le righe non ancora migrate restano leggibili. È lo
 *  stesso principio del passaggio in chiaro di `decryptText`, e va tolto
 *  insieme a quello quando la migrazione è finita. */
export async function openAccountKey(
  accountId: string,
  wrapped: string | null | undefined,
  personal: CryptoKey
): Promise<CryptoKey> {
  if (!wrapped) return personal;
  const cached = accountKeys.get(accountId);
  if (cached) return cached;
  const raw = await decryptText(wrapped, personal);
  const key = await importDek(raw);
  accountKeys.set(accountId, key);
  return key;
}

/** Registra una chiave già aperta — quella di un conto condiviso, arrivata
 *  incartata con la nostra chiave pubblica e aperta con la privata. */
export function rememberAccountKey(accountId: string, key: CryptoKey): void {
  accountKeys.set(accountId, key);
}

/** La chiave con cui leggere/scrivere una riga che appartiene a un conto.
 *  Senza `accountId` (o con un conto sconosciuto) si ripiega sulla personale:
 *  è il caso dei movimenti orfani e delle righe pre-migrazione. */
export function keyForAccount(
  accountId: string | null | undefined,
  personal: CryptoKey
): CryptoKey {
  if (!accountId) return personal;
  return accountKeys.get(accountId) ?? personal;
}

/** Quante chiavi di conto sono aperte. Solo per diagnostica e per i test. */
export function openKeyCount(): number {
  return accountKeys.size;
}
