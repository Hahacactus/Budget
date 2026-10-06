# Procedure privacy e moderazione

> Documento interno del Titolare. Cosa fare, passo per passo, quando arriva una
> segnalazione, una richiesta di un utente o un incidente. Il registro dei
> trattamenti è `docs/registro-trattamenti.md`.
>
> Ultimo aggiornamento: **3 ottobre 2026**

Nelle query qui sotto si guardano **solo le righe che servono al caso**, mai
elenchi interi di utenti.

## 1. Segnalazioni (obiettivo interno: entro 24 ore)

Arrivano per email a `support@budgetbase.it` («Segnalazione n. …»), con il nome
utente segnalato e il nome del gruppo e, se si segnala una foto, la **copia
della foto** in allegato (`foto-segnalata.jpg`), come la vede chi segnala. Apple
chiede di intervenire in fretta: i Termini § 6 dicono «tempestivamente», qui
l'obiettivo resta **24 ore**.

1. Si decide se il nome o la foto violano i Termini § 6 (offensivi, ingannevoli
   sull'identità, finti «assistenza BudgetBase»).
2. **Nome utente** (in chiaro): si toglie nel SQL Editor di Supabase.
   ```sql
   update public.profiles set username = null where user_id = '<uuid segnalato>';
   ```
3. **Foto profilo o del gruppo**: sono cifrate; si giudica dalla copia allegata
   all'email (se manca, chi segnala non vedeva una foto). Se viola i Termini:
   ```sql
   update public.profiles set photo_self = null where user_id = '<uuid>';
   delete from public.group_profiles where user_id = '<uuid>';  -- copie per gruppo
   ```
   Foto del gruppo: `update public.groups set photo = null where id = '<gruppo>';`
4. **Nome del gruppo**: `update public.groups set name = 'Gruppo' where id = '<gruppo>';`
5. Abuso grave o ripetuto: si sospende l'account (Supabase → Authentication →
   utente → *Ban user*) e si scrive all'utente il motivo (Termini § 6).
6. Si chiude la segnalazione:
   `update public.content_reports set handled_at = now() where id = <n>;`
   e **si cancella l'email** con la copia della foto (anche dal Cestino di
   Gmail): la copia non deve restare oltre la segnalazione (Privacy § 7 e § 8).
   Non la si inoltra a nessuno, salvo richiesta di un'autorità.
7. Si risponde a chi ha segnalato solo se ha scritto anche per email.

Gli avvisi partono con la chiave di Resend nel Vault di Supabase (nome
`resend_api_key`, «Sending access» solo per `budgetbase.it`; prova consegnata
il 4 ottobre). Per cambiarla: nuova chiave in Resend, poi Supabase →
Integrations → Vault → modifica il segreto, poi si revoca la vecchia.

## 2. Richieste degli interessati (entro 1 mese)

**Chi fa cosa** (dal 6 ottobre 2026, Privacy §§ 1, 5 e 10): la richiesta arriva
a `support@` e quindi nella Gmail di Lorenzo, che la **inoltra ad Alessio**.
Alessio la esamina e risponde agli utenti, come **responsabile del
trattamento** (art. 28, addendum firmato `BudgetBase-Policy-TXT/addendum-richieste-privacy.md`).
Le segnalazioni nei gruppi (con le copie delle foto) **non** gli si girano:
restano a Lorenzo. Le operazioni sui sistemi (Supabase, export SQL, cancellazioni) le
fa **Lorenzo**: Alessio non ha accesso al database. Il termine di un mese
corre dall'arrivo a `support@`, non dall'inoltro. Lorenzo resta responsabile
della risposta.

⚠️ **Prima di tutto: verificare chi chiede** (art. 12 par. 6). Spedire lo
storico finanziario alla persona sbagliata è a sua volta una violazione di
dati. Di norma la richiesta deve arrivare dall'email dell'account; se arriva da
un altro indirizzo si chiede di riscrivere da quello registrato. Se non può
(casella persa, rappresentante, persona senza account) **non si respinge**: si
chiede una prova proporzionata, per esempio un dettaglio che solo il
titolare dell'account conosce e che sul server si legge (data di
registrazione approssimativa, nome utente, nome di un gruppo: i nomi dei conti
sono cifrati e non si possono controllare) o, per un rappresentante, una delega
firmata con copia del documento del delegante, da cancellare dopo l'uso.
Senza account, sul server non c'è nulla che lo riguardi: si risponde così.

| Richiesta | Cosa si fa |
|---|---|
| **Accesso / portabilità** (artt. 15, 20) | 1) Rimandare all'export dell'app (Impostazioni → Esporta): con la cifratura end-to-end è **l'unica via che dà dati in chiaro**. 2) Se non può accedere: `scripts/gdpr-export-user.sql` con l'uuid; esce un JSON con email, nome utente, date e struttura, i contenuti sono **involucri cifrati** e va detto. 3) Finalità, destinatari e tempi: rimandare alla Privacy Policy |
| **Cancellazione** (art. 17) | dall'app (Impostazioni → Zona pericolosa). Se non può accedere: Supabase → Authentication → utente → *Delete user*; la cascata cancella tutto il resto |
| **Rettifica** (art. 16) | email: si cambia dall'app; nome utente: dall'app o con la query del § 1 |
| **Opposizione / limitazione** (artt. 18, 21) | sicurezza e segnalazioni sono necessarie al servizio: si valuta caso per caso e si risponde con il motivo |
| **Consenso ML Kit** | si revoca da solo in Impostazioni › Scansione scontrini |

Ogni risposta parte entro un mese dalla richiesta (prorogabile di due, dicendolo
entro il primo mese). La richiesta e la risposta si cancellano entro 12 mesi
dalla chiusura (§ 4).

## 3. Violazione dei dati (entro 72 ore)

Esempi: una funzione che mostra dati altrui, una chiave segreta finita in
pubblico, un fornitore che comunica un incidente.

1. **Fermare**: correggere o spegnere la funzione; ruotare la chiave esposta
   (Supabase → Settings → API, Resend → API Keys).
2. **Capire**: quali dati, quanti interessati, da quando, se qualcuno li ha
   visti. Solo conteggi, come sempre.
3. **Valutare il rischio**: i contenuti cifrati end-to-end senza chiave sono un
   rischio basso; email, nomi utente e gruppi sono in chiaro.
4. **Garante entro 72 ore** dalla scoperta, se il rischio non è improbabile:
   modulo online su garanteprivacy.it («Notifica violazione»).
5. **Utenti**: avvisarli senza ritardo se il rischio è elevato (art. 34).
6. **Registrare sempre** nel registro delle violazioni
   (`docs/registro-trattamenti.md`), anche se non si notifica.

## 4. Pulizie periodiche (una volta al mese)

- Segnalazioni gestite da oltre 12 mesi:
  ```sql
  delete from public.content_reports where handled_at < now() - interval '12 months';
  ```
- Gmail (Lorenzo) e casella di Alessio: cancellare le richieste chiuse da
  oltre 12 mesi, anche quelle inoltrate.
- Resend e Supabase si puliscono da soli (registri e log); sul sito
  (Cloudflare) non ci sono registri.

## 5. Revisione dei fornitori (una volta l'anno, e a ogni fornitore nuovo)

- Che i DPA siano ancora quelli accettati e coprano il piano usato (il DPA di
  Vercel, per esempio, vale solo da Pro in su).
- Gli elenchi dei sub-responsabili (Supabase, Resend) e i Paesi.
- L'adesione al Data Privacy Framework su `dataprivacyframework.gov` (Resend,
  Google).
- Che privacy, registro e dichiarazioni degli store (App Privacy di Apple,
  sicurezza dei dati di Google Play) dicano ancora la stessa cosa.
- Una **nuova revisione legale** prima di aggiungere pubblicità, analitica,
  pagamenti, investimenti, open banking o intelligenza artificiale sul server.

## 6. Valutazione dei rischi (sintesi)

Una DPIA formale (art. 35) non è obbligatoria: niente profilazione sistematica,
sorveglianza su larga scala o categorie particolari volute. Il rischio vero sono
i dati finanziari di una persona identificata.

| Rischio | Misura |
|---|---|
| Lettura dei dati finanziari sul server (fornitore, attacco, errore) | cifratura end-to-end: il server ha solo involucri |
| Un utente vede i dati di un altro | RLS per utente, attacchi simulati a ogni funzione nuova |
| Condivisione: un membro conserva ciò che ha visto | detto nei Termini § 9 e nella Privacy § 8 prima di condividere |
| Furto della sessione o della password | HIBP, password minima, chiavi nel portachiavi di sistema, blocco biometrico opzionale |
| Dati in chiaro sul server (email, nomi utente, gruppi) | minimo indispensabile, dichiarati nella Privacy § 4 |
| Minori | 18+ dichiarati, verifica Apple dove la legge USA la impone |
