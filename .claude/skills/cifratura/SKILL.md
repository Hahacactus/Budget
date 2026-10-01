---
name: cifratura
description: Cifratura end-to-end di BudgetBase — chiavi (personale, per conto, di gruppo, RSA), campi cifrati, migrazione dal client, sblocco, cambio e reset della password, codice di recupero, link delle email nell'app. Usala prima di toccare storage, repository, sincronizzazione, crypto, login/password o qualunque scrittura su un campo cifrato.
---

# Cifratura end-to-end

L'utente non vuole poter vedere i dati degli utenti: tutto discende da lì.

## Decisioni prese (non rimetterle in discussione senza motivo)

1. **Si cifrano testi E importi.** Il server sa solo *che* esiste un movimento e
   *quando*. `amount` è testo, niente `check` né tetti numerici.
2. **La condivisione resta**, quindi le chiavi sono **per conto**. La revoca non
   è retroattiva (Termini §5).

| Chiave | Copre | Dove sta |
|---|---|---|
| coppia RSA-OAEP 3072 per utente | riceve le chiavi altrui | pubblica in chiaro, privata incartata dalla password |
| chiave personale | categorie, budget, memoria scansioni, profilo | `user_keys.wrapped_dek` (KEK da PBKDF2-SHA256 600k) |
| chiave per conto | i contenuti dei movimenti di quel conto | `accounts.wrapped_key`, più `group_account_keys` |
| chiave di gruppo | etichette condivise, foto di gruppo e profili | `group_keys`, una riga per membro |

Codice: `lib/crypto.ts` (AES-256-GCM; involucri `fvenc1:` / `fvkey1:` preceduti
da U+0001, che un testo digitato non può contenere; la versione nel prefisso
permetterà Argon2id) · `lib/crypto-session.ts` · `storage/crypto-rows.ts` (quali
campi) · `storage/key-ring.ts` (quale chiave) · `storage/migrate-e2ee.ts` ·
`storage/unlock.ts` · `groups/group-crypto.ts` · `lib/secure-store.ts`.

## Regole

- 🔴 **In lettura un valore in chiaro è un ERRORE** (`decryptText` lo rifiuta):
  un server ostile potrebbe sostituire un involucro con un importo a sua scelta.
  La tolleranza (`decryptTextAllowingPlain`, `decryptRow(…, true)`) vale solo in
  tre percorsi su dati nostri che stanno per essere cifrati: verifica della
  migrazione, `moveRowsToAccount`, `publishMyLabels`.
- **Gli importi non hanno ripiego**: una decifratura fallita interrompe il
  caricamento, mai uno zero.
- 🔴 **Ogni scrittura su un campo cifrato passa da `encryptOut`**, RPC
  `fv_group_*` comprese. Un `update` su più righe: `updateTxWithEncrypted`, che
  raggruppa per conto.
- 🔴 **Spostare una riga fra conti = ricifrarla** (movimenti e budget):
  `moveRowsToAccount`. Cambiare solo `account_id` la lascia illeggibile.
- **Ogni conto ha la sua chiave dalla nascita**: condividere è incartare una
  chiave esistente, mai ricifrare migliaia di righe.
- **Un campo cifrato con la chiave sbagliata sembra già migrato**: la migrazione
  prova la chiave che gli spetta; in lettura `decryptRowTryKeys` ripiega sulla
  personale.
- Decifratura a lotti da 200 (`CRYPTO_BATCH`), mai `Promise.all` su migliaia di
  righe; guardie in `test-crypto-rows.sh`.
- **Portachiavi / Keystore / Credential Manager** (`secure-store.ts`): la chiave
  personale E la coppia RSA, su due `server` distinti; **mai** nelle Capacitor
  Preferences (su iOS finiscono nei backup). Su Windows a pezzi da 1000
  caratteri (tetto 2560 byte per voce).
- **Chiavi bloccate**: `KeysLockedError` → `KeysLockedGate`, due vie d'uscita
  (esci e rientra · codice di recupero). La chiave dal Portachiavi va **attesa**
  prima del primo `load()`.

## Migrazione

Gira sul **client** ed è **per account**: i dati di un account restano in chiaro
finché quell'account non accede dall'app nativa. Idempotente, lotti da 200,
ogni lotto verificato riaprendolo; prima del `load()`, all'accesso e al riavvio.
Prima di indagare un «non si cifra»: `user_keys` e `auth.users.last_sign_in_at`
(solo conteggi e date); un account con le chiavi ma non migrato si ferma:
`lastMigrationError`.

## Password dimenticata: tre reti (chi non ne ha nessuna perde i dati)

1. `rewrapWithOldPassword` dal cambio password (chiede la vecchia anche a
   sessione attiva; due scritture con ripristino, `storage/password-change.ts`).
   Anche `/login/reset` chiede per prima cosa «ricordi la vecchia password?»: col
   sì passa da `changePassword`, col no mostra l'avviso rosso e la rete 2.
2. `rewrapForNewPassword` in `/login/reset`, **prima** di `updateUser`: solo se
   l'app ha le chiavi (link aperto nell'app e chiave dal Portachiavi).
3. `unlockWithRecoveryCode`: codice da 120 bit, facoltativo; usarlo ri-incarta
   tutto sotto la password attuale. Dopo, `refresh()` dello store toglie
   «chiavi bloccate» (prima i dati tornavano solo riaprendo l'app). Il
   percorso intero è in `test-crypto-session.sh`.

Altrimenti il reset via email rende i dati illeggibili: lo dicono i Termini e la
pagina di reset.

## Link delle email dentro l'app

`applinks` nell'AASA (`/login/reset*`, `/login/confirmed*`), entitlement con
`?mode=developer`, `deep-link-handler.tsx` che instrada, token anche in
`localStorage` monouso (`familyvault.deeplink`) e **`App.getLaunchUrl()`
all'avvio** (ad app chiusa `appUrlOpen` non arriva, e un link monouso si brucia).
Diagnosi dai log auth: nessun `/verify` = il click non è partito; `/verify` con
errore = token scaduto o già speso.

🔴 **Una sessione nata da un link non è un accesso**: non apre le chiavi. Se
l'`AuthGate` trova sessione senza marker e senza chiave sul dispositivo, esce e
manda al login (prima si entrava in «chiavi bloccate» e i dati sembravano
persi). Il reset ha anche «Non voglio cambiarla».

## Condivisione

Chiavi di gruppo, dizionario delle etichette, depositi best effort: skill `gruppi`.

## Note

- PBKDF2 600k = 69 ms su M-series. Una libreria crittografica nostra (es.
  Argon2id in WASM) cambierebbe la dichiarazione di esportazione
  (`ITSAppUsesNonExemptEncryption`) e vorrebbe la dichiarazione ANSSI per lo
  store francese.
- GDPR: la cifratura attiva l'esonero dell'art. 34 par. 3 lett. a in caso di
  violazione, non toglie il ruolo di Titolare.
