# App per Mac — download dal sito

I Mac con chip Apple hanno già l'app dell'iPad dal Mac App Store. Per i **Mac
Intel** c'è la stessa app di Windows (Tauri, `src-tauri/`) in un `.dmg` da
scaricare dal sito. Il pacchetto è universale: funziona anche sui Mac con chip
Apple. Da macOS 12 (Monterey), che ha lo stesso WebKit di iOS 17.

## Perché serve la firma

Un'app scaricata da internet senza firma **e** notarizzazione non si apre:
macOS la blocca. Con l'account Apple Developer che già paghi le due cose sono
gratis. Le crei tu: certificato e chiavi non passano da Claude.

## Fase 1 — Certificato «Developer ID Application» (una volta)

1. Sul Mac: **Xcode → Settings → Accounts** → il tuo team → **Manage
   Certificates** → **+** → **Developer ID Application**. (Solo l'Account
   Holder può crearlo.)
2. **Accesso Portachiavi** → Certificati → «Developer ID Application: …» → tasto
   destro → **Esporta** → formato `.p12`, con una password che scegli tu.
3. Il nome esatto del certificato (es. `Developer ID Application: Nome Cognome
   (TEAMID)`) è l'identità di firma.

## Fase 2 — Chiave per la notarizzazione (una volta)

App Store Connect → **Utenti e accessi → Integrazioni → Chiavi API del team** →
**+** → ruolo **Developer**. Scarica il file `AuthKey_XXXX.p8` (si scarica una
volta sola) e annota **Key ID** e **Issuer ID**.

## Fase 3 — I segreti su GitHub (una volta)

Dal Terminale, nella cartella del progetto (ogni comando chiede il valore, che
non resta nella cronologia):

```bash
base64 -i certificato.p12 | gh secret set APPLE_CERTIFICATE
gh secret set APPLE_CERTIFICATE_PASSWORD
gh secret set APPLE_SIGNING_IDENTITY
gh secret set APPLE_API_ISSUER
gh secret set APPLE_API_KEY
gh secret set APPLE_API_KEY_P8 < AuthKey_XXXX.p8
```

Poi il `.p12` e il `.p8` vanno messi al sicuro fuori dal progetto.

## Fase 4 — Chiave degli aggiornamenti (una volta)

L'app si aggiorna da sola: all'avvio chiede al sito
`/download/mac/latest.json`, scarica la versione nuova e la usa dal prossimo
avvio. Accetta solo aggiornamenti firmati con una chiave tua, così nessuno può
spacciare un'app finta per un aggiornamento. Dal Terminale, nella cartella del
progetto:

```bash
npx @tauri-apps/cli@2 signer generate -w ~/budgetbase-aggiornamenti.key
```

Chiede una password. Poi:

```bash
gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/budgetbase-aggiornamenti.key
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
gh variable set TAURI_UPDATER_PUBKEY < ~/budgetbase-aggiornamenti.key.pub
```

🔴 **La chiave e la password vanno conservate** (es. nel gestore di
password): perse, le app già installate non accettano più aggiornamenti e
bisogna far riscaricare il `.dmg` a tutti.

## Fase 5 — Compilare e pubblicare

GitHub → **Actions → Mac → Run workflow**. In ~15 minuti:

- compila il pacchetto universale, lo firma e lo notarizza;
- lo avvia su un **Mac Intel** di GitHub e ne fotografa lo schermo;
- l'artefatto **BudgetBase-Mac** contiene `BudgetBase.dmg`,
  `BudgetBase.app.tar.gz` e `latest.json`.

Senza i segreti delle fasi 3 e 4 esce un pacchetto di prova (non firmato, con
una chiave degli aggiornamenti usa e getta): **non va pubblicato**.

Pubblicare = i tre file in `public/download/mac/` del sito, il bottone per i
Mac Intel in `/scarica`, poi push (lo fa Claude). Per ogni versione nuova si alza prima `version` in
`src-tauri/tauri.conf.json`: l'app si aggiorna solo se il numero sale.

## Com'è fatta

Come su Windows (`docs/windows-store-setup.md`): piattaforma Capacitor
`desktop`, chiavi della cifratura nel **Portachiavi del Mac**, export Excel con
«Salva con nome», link nel browser. Origine della pagina `tauri://localhost`,
già accettata dal server (`src/lib/cors.ts`).
