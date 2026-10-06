---
name: gruppi
description: Condivisione fra account in BudgetBase — gruppi, gruppo attivo, conti condivisi in lettura o modifica, scritture sul conto altrui, dizionario delle etichette cifrato, codici d'invito, profili e nomi utente. Usala prima di toccare `lib/groups/`, `/sharing`, il profilo o qualunque dato che appartiene a un altro membro.
---

# Gruppi e condivisione

## Regole

- 🔴 **Un gruppo ATTIVO alla volta**: un gruppo è un confine di riservatezza,
  sommarli lo affiderebbe al solo codice che filtra. Il selettore sta a sinistra
  di «I miei» e compare da 2 gruppi; il gruppo attivo si ricorda
  (`familyvault.group.active`), lo scope persona no; cambiando gruppo si torna a
  «I miei» e la cache condivisa si svuota.
- `/sharing` è l'elenco, `/sharing/gruppo` la scheda del gruppo attivo, **senza
  id nell'indirizzo** (l'export statico non conosce gli id).
- Nome del gruppo: solo il creatore (`fv_rename_group`, tetto gemello in
  `lib/groups/group-name.ts`), **in chiaro per scelta** (Privacy §8). Foto:
  qualunque membro, cifrata con la chiave di gruppo. Un gruppo nuovo diventa
  l'attivo.
- Entrando nessuno vede niente finché non si condivide un conto, e un avviso lo
  dice. `join-share-prompt.tsx` propone i conti **in sola lettura**, con «Per ora
  niente» alla pari.
- 🔴 **Col permesso di modifica, sul conto altrui si fa tutto come sul proprio**
  («uguale al mio»): fornitori e «+», verificato, pianificato, ricorrente,
  modifica, spunta, «Seleziona», Scansiona. Un solo permesso per conto; si
  nasconde per categoria o per fornitore.
- 🔴 **Le scritture sul conto altrui passano da `scope-context`**:
  `useNewTransaction` e `useScopedStore` chiamano le RPC `fv_group_*`.
  `store.addTransaction` con un conto altrui scriveva fra i MIEI dati.
- 🔴 **Ciò che scrive nel MIO repo riceve lo store NON filtrato** (`useStore`),
  mai quello dello scope. Nella vista Insieme gli id altrui sono rimappati sui
  miei: si modifica la riga ORIGINALE.
- Categoria o fornitore creati sul conto altrui nascono col **nome vuoto** nei
  suoi dati e il nome nel dizionario; il suo telefono li adotta
  (`adoptPendingNames`, `.eq("name","")`).
- I ricorrenti altrui li genera chiunque abbia la modifica
  (`materializeSharedDue`); `(series_id, date)` è unico.
- 🔴 **Nel codice di gruppo l'uid non si tiene in memoria** (`currentUserId()`):
  cambiando account l'app non si riavvia.
- **Un nome che viene da un altro utente non si stampa mai grezzo**:
  `sharedDisplayName`. Senza etichetta nel dizionario è un involucro `fvenc1:…`
  (le pubblica il dispositivo del proprietario, che può non aprire l'app da giorni).

## Chiavi

- `fv_group_*` restituisce solo le righe altrui. Le RLS di `user_keys` e
  `group_keys` non mostrano gli altri membri: chiavi pubbliche e detentori
  passano da `fv_group_public_keys` e `fv_group_key_holders` (RLS filtra righe,
  non colonne: allargare le policy non si può).
- La chiave di gruppo ha anche `wrapped_for_self`: la coppia RSA non sempre torna
  dal Portachiavi. `group_labels.owner_user_id` non ha default.
- Depositi che servono agli altri (`depositMyAccountKeys`, `publishMyLabels`):
  best effort, **mai attesi**; le etichette si ripubblicano all'avvio
  (`refreshMyGroupLabels`).
- `GroupKeyPendingError`: la chiave la incarta un altro membro quando apre
  l'app; il bottone si spegne col motivo invece di dire «riprova».

## Segnalazioni (App Store 1.2)

Bandierina accanto a ogni altro membro e «Segnala nome o foto del gruppo»
nella scheda: `fv_report_content` (solo membri, massimo 10 al giorno) scrive
in `content_reports`, che l'app non legge, e chiama `fv_send_report_email`
(`pg_net` + Resend, **solo se** c'è il segreto `resend_api_key` nel Vault).
Per una foto l'app manda anche `p_evidence`, la **copia decifrata** come la
vede chi segnala (le foto sono cifrate: il Titolare non le vedrebbe): data URL
jpeg/png/webp ≤ 600 000 caratteri, solo allegato dell'email, 🔴 **mai in una
tabella** (`supabase_audit_finale.sql`). Gestione: `docs/procedure-privacy.md`.

## Inviti

Scadono dopo 7 giorni (default sulla colonna, esplicito nella rigenerazione);
«scaduto» e «non valido» sono errori diversi; `lower(trim())`. Rigenera solo il
creatore, con un bottone scritto; gli altri leggono a chi chiederlo, per nome. I
gruppi non funzionano offline: `codeForGroupError` traduce gli errori del WebView.

## Profilo (`lib/profile/*`, `supabase_profiles.sql`)

- Nome utente 2–20 caratteri, unico, **in chiaro** (l'unicità lo pretende), mai
  elencabile. `fv_find_profile` dice solo libero/occupato (restituisce il mio
  uid o l'uuid zero, nome `null`), massimo 30 prove l'ora (`username_lookups`).
  Proposto entrando in un gruppo.
- 🔴 **Nessuna email degli altri membri**: dal 6 ottobre `fv_group_members` mette
  nella colonna `email` «#» + 6 caratteri dell'id (le build vecchie la leggono
  come etichetta di riserva).
- 🔴 **Regole in due posti gemelli**, `username.ts` e il SQL. Volgarità come
  **parola intera** (ci sono cognomi veri); la chiave di unicità toglie accenti e
  punteggiatura ma tiene lo spazio.
- Foto cifrata in due copie (personale e per gruppo), 256 px, max 48 KB; senza
  foto l'omino grigio. Nel selettore persona la foto compare solo se esiste.
- Il nome sostituisce l'etichetta in un solo punto per lato: `labelOf`, `ownerByUid`.
- Profilo e foto su disco (`familyvault.profile`, `familyvault.group.photos`),
  svuotati al logout; una foto non apribile (`photoLocked`) non sovrascrive quella
  mostrata.

## Test

`test-group-crypto.sh`, `test-group-errors.sh`, `test-shared-names.sh`,
`test-label-publish.sh`, `test-move-account.sh`, `test-username.sh`.
