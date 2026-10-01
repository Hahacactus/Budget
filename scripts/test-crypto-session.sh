#!/bin/sh
# =============================================================================
# test-crypto-session.sh — il ciclo di vita delle chiavi E2EE.
# =============================================================================
# È la parte che decide se un utente potrà ancora leggere i propri dati domani:
# se lo sblocco sbaglia, i movimenti restano cifrati per sempre e non c'è
# assistenza possibile. Si simula quello che succede davvero — un utente si
# registra, i suoi involucri finiscono in `user_keys`, e più tardi si riaccede
# da un altro dispositivo avendo solo quella riga e la password.
#
# Compilato e non eseguito con --experimental-strip-types perché il modulo
# importa `./crypto` e `./native` senza estensione, e Node non li risolve.
# Uso: sh scripts/test-crypto-session.sh
set -e
cd "$(dirname "$0")/.."
# La dir temporanea sta DENTRO il progetto: da /tmp la risoluzione di
# node_modules (@capgo/…) non risalirebbe fin qui.
OUT="$(mktemp -d "$PWD/.tmp-cs-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/crypto-session.ts src/lib/storage/key-ring.ts

cat > "$OUT/run.cjs" <<'JS'
const {
  provisionKeys, unlockWithPassword, rewrapForNewPassword,
  rewrapWithOldPassword, createRecoveryCode, unlockWithRecoveryCode,
  getKeySession, isUnlocked, canReceiveShares, lock,
} = require("./crypto-session.js");
const { encryptText, decryptText } = require("./crypto.js");
const { createAccountKey, openAccountKey } = require("./storage/key-ring.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};
const throws = async (label, fn) => {
  try {
    await fn();
    failures++;
    console.error(`FAIL ${label}: doveva lanciare, non ha lanciato`);
  } catch {
    console.log(`ok   ${label}`);
  }
};

(async () => {
  const PWD = "password-lunga-12ch";

  // --- Registrazione ---------------------------------------------------------
  lock();
  eq("prima della registrazione: bloccato", isUnlocked(), false);

  const { stored, session } = await provisionKeys(PWD);
  eq("sbloccato dopo la registrazione", isUnlocked(), true);
  eq("puo' ricevere condivisioni", canReceiveShares(), true);
  eq("involucro personale presente", stored.wrapped_dek.length > 40, true);
  eq("chiave pubblica presente", (stored.public_key || "").length > 100, true);
  eq("chiave privata incartata", (stored.wrapped_private_key || "").length > 100, true);
  // Nulla di apribile deve finire nel deposito.
  eq("niente chiave privata in chiaro",
     JSON.stringify(stored).includes("PRIVATE KEY"), false);

  const nota = await encryptText("Bolletta luce 84,20", session.personal);

  // --- Riaccesso altrove: solo la riga del database e la password ------------
  lock();
  eq("dopo lock: bloccato", isUnlocked(), false);
  eq("nessuna sessione", getKeySession(), null);

  const r2 = await unlockWithPassword(stored, PWD);
  eq("nessun aggiornamento necessario", r2.upgrade, null);
  eq("legge il dato cifrato prima",
     await decryptText(nota, r2.session.personal), "Bolletta luce 84,20");
  eq("ha ancora la chiave pubblica", r2.session.publicKeyB64, stored.public_key);

  await throws("password sbagliata → non sblocca",
    () => unlockWithPassword(stored, "password-sbagliata1"));

  // --- Riga creata prima che la condivisione cifrata esistesse ---------------
  // Deve completarsi da sola al primo accesso, senza migrazione dedicata.
  const legacy = {
    wrapped_dek: stored.wrapped_dek,
    public_key: null,
    wrapped_private_key: null,
  };
  const r3 = await unlockWithPassword(legacy, PWD);
  eq("riga vecchia → produce un aggiornamento", r3.upgrade !== null, true);
  eq("l'aggiornamento porta la chiave pubblica",
     ((r3.upgrade || {}).public_key || "").length > 100, true);
  eq("l'aggiornamento porta la privata incartata",
     ((r3.upgrade || {}).wrapped_private_key || "").length > 100, true);
  eq("e intanto i dati si leggono",
     await decryptText(nota, r3.session.personal), "Bolletta luce 84,20");

  // --- Cambio password: i dati NON si toccano -------------------------------
  const NEW_PWD = "password-nuova-2026";
  await unlockWithPassword(stored, PWD);
  const rewrapped = await rewrapForNewPassword(NEW_PWD);
  const dopo = {
    wrapped_dek: rewrapped.wrapped_dek,
    public_key: stored.public_key,
    wrapped_private_key: rewrapped.wrapped_private_key,
  };
  const r4 = await unlockWithPassword(dopo, NEW_PWD);
  eq("dopo il cambio i dati vecchi si leggono",
     await decryptText(nota, r4.session.personal), "Bolletta luce 84,20");
  eq("e la condivisione resta possibile", canReceiveShares(), true);
  await throws("la vecchia password non apre piu'",
    () => unlockWithPassword(dopo, PWD));

  // --- Cambio password a chiavi bloccate: deve RIFIUTARE ---------------------
  // È il vincolo che rende impossibile "recuperare" i dati con un reset via
  // email: senza le chiavi aperte non c'è niente da re-incartare.
  lock();
  await throws("bloccato → niente cambio password",
    () => rewrapForNewPassword("qualunque-cosa1"));

  // --- Rete 1: la VECCHIA password, senza sessione aperta -------------------
  // E' la strada migliore: non dipende dal Keychain ne' da una sessione viva.
  lock();
  const OLD = PWD, NEXT = "password-terza-2027";
  const r5 = await rewrapWithOldPassword(stored, OLD, NEXT);
  eq("cambio a chiavi bloccate: funziona con la vecchia password",
     typeof r5.wrapped_dek, "string");
  const dopo5 = {
    wrapped_dek: r5.wrapped_dek,
    public_key: stored.public_key,
    wrapped_private_key: r5.wrapped_private_key,
  };
  const r6 = await unlockWithPassword(dopo5, NEXT);
  eq("e i dati restano leggibili",
     await decryptText(nota, r6.session.personal), "Bolletta luce 84,20");
  eq("con la condivisione intatta", canReceiveShares(), true);
  await throws("vecchia password sbagliata → rifiuta",
    () => rewrapWithOldPassword(stored, "password-sbagliata1", NEXT));

  // --- Rete 3: il codice di recupero ----------------------------------------
  await unlockWithPassword(stored, PWD);
  const rec = await createRecoveryCode();
  eq("formato del codice", /^[A-Z0-9]{4}(-[A-Z0-9]{4}){5}$/.test(rec.code), true);
  eq("niente caratteri ambigui", /[ILO01]/.test(rec.code), false);
  // Il sorteggio deve essere uniforme: con 31 simboli il modulo secco
  // favorirebbe i primi 8. Su 2000 codici la distorsione salterebbe fuori.
  {
    const freq = new Map();
    for (let i = 0; i < 2000; i++)
      for (const ch of (await createRecoveryCode()).code.replace(/-/g, ""))
        freq.set(ch, (freq.get(ch) || 0) + 1);
    const counts = [...freq.values()];
    const atteso = (2000 * 24) / 31;
    const scarto = Math.max(...counts.map((c) => Math.abs(c - atteso) / atteso));
    eq("simboli tutti presenti", freq.size, 31);
    eq(`sorteggio uniforme (scarto max ${(scarto * 100).toFixed(1)}%)`, scarto < 0.12, true);
  }
  eq("involucro di recupero presente",
     (rec.stored.recovery_wrapped_dek || "").length > 40, true);
  // Il codice NON deve finire in cio' che si deposita sul server.
  eq("il codice non e' nel deposito",
     JSON.stringify(rec.stored).includes(rec.code.replace(/-/g, "")), false);

  const conRecupero = { ...stored, ...rec.stored };
  lock();
  const s7 = await unlockWithRecoveryCode(conRecupero, rec.code);
  eq("il codice apre i dati",
     await decryptText(nota, s7.personal), "Bolletta luce 84,20");

  // Tollerante su come l'utente lo ricopia dal foglio.
  lock();
  const s8 = await unlockWithRecoveryCode(conRecupero, rec.code.toLowerCase().replace(/-/g, " "));
  eq("tollera minuscole e spazi",
     await decryptText(nota, s8.personal), "Bolletta luce 84,20");

  await throws("codice sbagliato → non apre",
    () => unlockWithRecoveryCode(conRecupero, "AAAA-BBBB-CCCC-DDDD-EEEE-FFFF"));
  await throws("nessun codice impostato → errore chiaro",
    () => unlockWithRecoveryCode(stored, rec.code));

  // --- Il percorso completo di chi ha dimenticato la password ---------------
  // Reset via email SENZA la vecchia password: cambia solo la password
  // d'accesso, gli involucri restano chiusi con quella vecchia. Si rientra con
  // la nuova, le chiavi non si aprono, si usa il codice: i dati devono tornare,
  // e dal giorno dopo deve bastare la password nuova.
  {
    const P1 = "password-di-prima-1", P2 = "password-dopo-reset-2";
    lock();
    const reg = await provisionKeys(P1);
    const conto = await createAccountKey(reg.session.personal);
    const importo = await encryptText("-58,40", conto.key);
    const nome = await encryptText("Esselunga", reg.session.personal);
    const codice = await createRecoveryCode();
    let riga = { ...reg.stored, ...codice.stored };

    lock();
    await throws("dopo il reset la password nuova non apre le chiavi",
      () => unlockWithPassword(riga, P2));
    await unlockWithRecoveryCode(riga, codice.code);
    const nuovi = await rewrapForNewPassword(P2);
    riga = { ...riga, ...nuovi };

    lock();
    const dopo = await unlockWithPassword(riga, P2);
    const chiaveConto = await openAccountKey("conto-test", conto.wrapped, dopo.session.personal);
    eq("col codice: il nome torna leggibile",
       await decryptText(nome, dopo.session.personal), "Esselunga");
    eq("col codice: l'importo del conto torna leggibile",
       await decryptText(importo, chiaveConto), "-58,40");
    eq("e la condivisione resta possibile", canReceiveShares(), true);
    await throws("la vecchia password non apre piu'",
      () => unlockWithPassword(riga, P1));
    lock();
    const ancora = await unlockWithRecoveryCode(riga, codice.code);
    eq("il codice resta valido per la volta dopo",
       await decryptText(nome, ancora.personal), "Esselunga");
  }

  lock();
  await throws("bloccato → niente codice di recupero", () => createRecoveryCode());

  console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
  process.exit(failures ? 1 : 0);
})();
JS

cd "$OUT" && node run.cjs
