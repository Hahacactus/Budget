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

## Fase 4 — Compilare e pubblicare

GitHub → **Actions → Mac → Run workflow**. In ~15 minuti:

- compila il pacchetto universale, lo firma e lo notarizza (se ci sono i
  segreti; senza, esce un pacchetto di prova che macOS blocca);
- lo avvia su un **Mac Intel** di GitHub e ne fotografa lo schermo;
- l'artefatto **BudgetBase-Mac** contiene `BudgetBase.dmg`.

Il `.dmg` firmato va nel sito (`public/`) e nella pagina `/scarica` si aggiunge
il bottone per i Mac Intel: lo fa Claude quando il primo `.dmg` firmato esiste.

## Aggiornamenti

⚠️ Un'app scaricata dal sito **non si aggiorna da sola**: chi l'ha installata
tiene la sua versione finché non riscarica il `.dmg`. Per l'aggiornamento
automatico serve il modulo di Tauri e una chiave di firma degli aggiornamenti
che crea l'utente: da fare prima della pubblicazione.

## Com'è fatta

Come su Windows (`docs/windows-store-setup.md`): piattaforma Capacitor
`desktop`, chiavi della cifratura nel **Portachiavi del Mac**, export Excel con
«Salva con nome», link nel browser. Origine della pagina `tauri://localhost`,
già accettata dal server (`src/lib/cors.ts`).
