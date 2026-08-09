// =============================================================================
// password-change.ts — l'ordine dei passi, e come si torna indietro
// =============================================================================
// Cambiare password sono DUE scritture su due sistemi diversi: l'involucro
// delle chiavi (tabella `user_keys`) e la password d'accesso (Supabase Auth).
// Non esiste una transazione che le tenga insieme, quindi l'ordine e il
// ripristino sono l'unica cosa che impedisce lo stato peggiore: involucri
// chiusi con una password che non è mai entrata in vigore, cioè dati
// illeggibili per sempre su ogni dispositivo nuovo.
//
// Sta in un file a sé, senza NESSUN import, per una ragione sola: così si può
// provare davvero. Con le dipendenze vere (repository, client Supabase) questa
// sequenza si potrebbe verificare solo cambiando la password di un account
// vero e sperando che il secondo passo fallisca al momento giusto.
// =============================================================================

export type PasswordChangeResult = "ok" | "wrong-old" | "failed";

export type PasswordChangeSteps<Prev> = {
  /** Riapre gli involucri con la vecchia password e li richiude con la nuova.
   *  DEVE lanciare se la vecchia è sbagliata, e lanciare **prima** di
   *  scrivere. `null` = l'account non ha chiavi, non c'è niente da spostare. */
  rewrap: (oldPassword: string, newPassword: string) => Promise<Prev | null>;
  /** Cambia la password d'accesso. `false` se non ci è riuscita. */
  setPassword: (newPassword: string) => Promise<boolean>;
  /** Rimette gli involucri com'erano. */
  restore: (previous: Prev) => Promise<void>;
};

export async function runPasswordChange<Prev>(
  steps: PasswordChangeSteps<Prev>,
  oldPassword: string,
  newPassword: string
): Promise<PasswordChangeResult> {
  let previous: Prev | null;
  try {
    previous = await steps.rewrap(oldPassword, newPassword);
  } catch {
    // Gli involucri non si sono aperti: la vecchia password è sbagliata.
    // Nessuna scrittura è avvenuta, quindi non c'è niente da annullare.
    return "wrong-old";
  }

  if (await steps.setPassword(newPassword)) return "ok";

  // La password non è cambiata ma gli involucri sì: senza questo passo
  // resterebbero chiusi con una password che nessuno userà mai.
  if (previous !== null) {
    try {
      await steps.restore(previous);
    } catch {
      // Doppio guasto. Sul dispositivo si continua a leggere (la chiave sta
      // nel Keychain), altrove no. Chi chiama lo segnala, non lo nasconde.
    }
  }
  return "failed";
}
