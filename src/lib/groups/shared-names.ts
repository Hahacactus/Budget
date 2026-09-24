// =============================================================================
// shared-names.ts — come si chiama una cosa di qualcun altro.
// =============================================================================
// I nomi delle entità ALTRUI (categorie, fornitori, conti…) sono chiusi con la
// chiave PERSONALE del proprietario, che non ci verrà mai data. L'unico modo di
// conoscerli è il dizionario di gruppo (`group_labels`), che il proprietario
// pubblica dal SUO dispositivo.
//
// 🔴 Ne segue una cosa che va trattata come normale e non come impossibile:
// **l'etichetta può mancare.** Basta che l'altro membro abbia creato una
// categoria e non abbia più aperto l'app. In quel caso il nome che abbiamo in
// mano è ancora un involucro, e restituirlo significa stamparlo a schermo — è
// successo il 19 agosto, con «⊠fvenc1:b3mMiOFBjOi…» in mezzo ai Report al posto
// di una categoria, e il 10 agosto nel modulo dei movimenti condivisi.
//
// Un modulo tutto suo, e non tre righe dentro `shared-data.ts`, per un motivo
// solo: così si può provare senza tirarsi dietro Supabase. Vedi
// `scripts/test-shared-names.sh`.

import { isEncrypted } from "@/lib/crypto";

/** Il nome da mostrare, oppure `null` quando non ne esiste nessuno di
 *  mostrabile e chi disegna deve usare un segnaposto. */
export function sharedDisplayName(
  rawName: string,
  label: string | undefined | null
): string | null {
  // Il dizionario vince sempre: è l'unico che conosce il nome vero. Purché sia
  // un nome — un'etichetta pubblicata a sua volta cifrata (un nome chiuso due
  // volte) sarebbe di nuovo un involucro a schermo.
  if (label && !isEncrypted(label)) return label;
  // Senza etichetta e senza nome: una categoria creata da un co-membro, che
  // aspetta di essere «adottata» dal telefono del proprietario. Un nome vuoto
  // in un elenco è una riga bianca che non si sa cosa sia.
  if (!rawName) return null;
  // Nessuna etichetta ma nome in chiaro: è un gruppo mai cifrato (o una riga
  // non ancora migrata), e quel nome è buono così com'è.
  if (!isEncrypted(rawName)) return rawName;
  // Nessuna etichetta e nome cifrato: da qui non lo sapremo mai. Mai
  // restituirlo — un involucro a schermo non è un nome brutto, è un difetto
  // che fa sembrare rotta la app.
  return null;
}

/** Le entità altrui da cui si SCEGLIE (le categorie del modulo di un movimento
 *  condiviso), ognuna col suo nome, e quante non ne hanno ancora uno.
 *
 *  Chi non ha nome non entra, nemmeno col segnaposto: da un elenco di
 *  «Categoria condivisa» tutte uguali non si sceglie niente. Si contano, per
 *  poter dire che arrivano quando il proprietario apre l'app. */
export function namedForPicking<T extends { id: string; name: string }>(
  kind: string,
  items: readonly T[],
  labels: ReadonlyMap<string, string>
): { named: T[]; unnamed: number } {
  const named: T[] = [];
  let unnamed = 0;
  for (const it of items) {
    const name = sharedDisplayName(it.name, labels.get(`${kind}:${it.id}`));
    if (name === null) unnamed++;
    else named.push({ ...it, name });
  }
  return { named, unnamed };
}
