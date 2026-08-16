/** Lunghezza massima del nome di un gruppo.
 *
 *  ⚠️ **Gemello del vincolo in `fv_rename_group`** (`supabase_group_identity.sql`):
 *  se cambia uno cambia l'altro, sennò il client accetta un nome che il server
 *  rifiuta e l'utente si vede un errore senza sapere quale sia il limite.
 *  Quaranta è la misura oltre la quale il nome non ci sta nel selettore e viene
 *  troncato con i puntini, cioè smette di servire a distinguere i gruppi. */
export const GROUP_NAME_MAX = 40;
