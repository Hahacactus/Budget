# Email Supabase (conferma account + reset password) — setup Dashboard

> Queste impostazioni vivono nella configurazione GoTrue del progetto Supabase
> e **non sono modificabili via SQL/API** con le chiavi che abbiamo: vanno
> fatte una volta dal Dashboard (≈5 minuti). Tutto il resto (pagine
> `/login/confirmed` e `/login/reset`, link "Password dimenticata?",
> paracadute `RecoveryRedirect`) è già nel codice.

Progetto: **Budget** (`beuixaqvebnnpeeplymx`) → https://supabase.com/dashboard/project/beuixaqvebnnpeeplymx

## 0. ⚠️ Il limite che blocca tutto: 2 email all'ora, per progetto

L'SMTP integrato di Supabase invia **2 email all'ora in tutto il progetto**, e
"best effort". Non è per utente e non è per indirizzo: è un rubinetto solo per
tutti. Superato, `/signup` e `/recover` rispondono **429 `email rate limit
exceeded`** e l'email semplicemente non parte.

Verificato nei log auth del 9 agosto 2026: una conferma inviata alle 13:43, poi
**quattro `/signup` di fila a 429** fra le 13:52 e le 14:21. Dal lato utente
sembra che «la mail una volta su due non arriva» — nessuno ha sbagliato niente.

Due conseguenze da tenere a mente:

- **Non si pubblica con l'SMTP integrato.** Due registrazioni nella stessa ora e
  la terza persona resta fuori. Vale anche per il revisore Apple.
- I `200` su `/recover` **non provano che l'email sia partita**: per non rivelare
  chi è iscritto, GoTrue risponde 200 anche per un indirizzo che non esiste.

**Il tetto non si alza.** Non è una questione di piano: il campo in
`Authentication → Rate Limits` è modificabile **solo** con un SMTP proprio
configurato. Col servizio integrato restano 2/ora e basta.

Quindi, deciso il 9 agosto: **conferma email spenta** finché non c'è il dominio.
`Authentication → Sign In / Providers → Email → Confirm email` **OFF**. Da
quel momento `signUp` restituisce subito una sessione, l'utente entra e non
parte nessuna email — nessun 429, nessun link da cliccare. Le email restano
solo per il reset password, che è raro: 2/ora bastano.

Si riaccende insieme a Resend (§3). Il codice non va toccato in nessuno dei due
sensi: gestisce già entrambi i casi (`if (!data.session)` → «controlla la
posta», altrimenti dentro), e senza conferma la registrazione nativa crea le
chiavi E2EE subito invece di rimandarle al primo accesso.

## 1. Redirect allowlist (OBBLIGATORIO — senza, il reset non funziona)

`Authentication → URL Configuration`:

- **Site URL**: `https://budget-sooty-theta.vercel.app`
- **Redirect URLs** — aggiungi:
  - `https://budget-sooty-theta.vercel.app/login/confirmed`
  - `https://budget-sooty-theta.vercel.app/login/reset`

Se il redirect non è in allowlist GoTrue ripiega sul Site URL: per la
conferma account l'utente finirebbe sulla landing invece che su "Email
confermata"; per il reset c'è il paracadute client (`RecoveryRedirect`),
ma è meglio non doverci contare.

## 2. Template email (brand BudgetBase)

`Authentication → Emails → Templates`. Incolla questi al posto dei default.

### «Confirm sign up»

**Subject**: `Conferma il tuo account BudgetBase`

> ⚠️ **Incollalo tutto, non modificare l'`href` a mano.** Il link deve puntare
> al NOSTRO dominio con `token_hash`, non a `supabase.co` (§ in fondo). Editare
> il solo `href` dentro il template vecchio è il modo più facile per ritrovarsi
> con un `<a>` senza indirizzo: resta il rettangolo blu, ma **non è più un
> link** — e sembra un bottone che non si clicca.

```html
<div style="font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #1a1d23;">
  <p style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #6b7280; margin: 0 0 8px;">BudgetBase</p>
  <h1 style="font-size: 22px; margin: 0 0 16px;">Conferma il tuo account</h1>
  <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
    Ciao! Per completare la registrazione a BudgetBase conferma il tuo
    indirizzo email con il bottone qui sotto.
  </p>
  <p style="margin: 0 0 24px;">
    <a href="https://budget-sooty-theta.vercel.app/login/confirmed?token_hash={{ .TokenHash }}&amp;type=signup"
       style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 12px 28px; border-radius: 12px;">
      Conferma l'email
    </a>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0 0 24px;">
    Se il bottone non funziona, copia e incolla questo indirizzo nel browser:<br>
    <span style="word-break: break-all; color: #3b82f6;">https://budget-sooty-theta.vercel.app/login/confirmed?token_hash={{ .TokenHash }}&amp;type=signup</span>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0;">
    Se non hai creato tu questo account puoi ignorare questa email:
    senza conferma l'account non si attiva.
  </p>
</div>
```

L'indirizzo ripetuto in chiaro non è un vezzo: è l'unica via d'uscita se un
client di posta rovina l'ancora, e un link di conferma vale **una volta sola**.

### «Reset password»

**Subject**: `Reimposta la password di BudgetBase`

> ⚠️ Il link usa `{{ .TokenHash }}` (non `{{ .ConfirmationURL }}`): così il
> reset funziona in **qualunque** browser, anche se richiesto dall'app
> iPhone e aperto in Safari. La pagina `/login/reset` sa gestirlo.

```html
<div style="font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #1a1d23;">
  <p style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #6b7280; margin: 0 0 8px;">BudgetBase</p>
  <h1 style="font-size: 22px; margin: 0 0 16px;">Reimposta la password</h1>
  <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
    Abbiamo ricevuto una richiesta di reimpostazione della password del tuo
    account. Se sei stato tu, imposta la nuova password da qui:
  </p>
  <p style="margin: 0 0 24px;">
    <a href="{{ .SiteURL }}/login/reset?token_hash={{ .TokenHash }}&amp;type=recovery"
       style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 12px 28px; border-radius: 12px;">
      Imposta la nuova password
    </a>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0 0 24px;">
    Se il bottone non funziona, copia e incolla questo indirizzo nel browser:<br>
    <span style="word-break: break-all; color: #3b82f6;">{{ .SiteURL }}/login/reset?token_hash={{ .TokenHash }}&amp;type=recovery</span>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0;">
    Il link vale una sola volta e scade dopo un'ora. Se non hai richiesto tu
    il reset, ignora questa email: la tua password resta invariata.
  </p>
</div>
```

## 3. SMTP proprio con Resend (dominio `budgetbase.it`)

Il dominio è su Resend (regione `eu-west-1`, tracciamenti spenti) con i record
DNS su OVH. Il mittente `noreply@budgetbase.it` non è una casella: lo
autorizzano i record DKIM/SPF.

1. **Resend → API Keys → Create API Key**: nome `supabase`, permesso **Sending
   access**, dominio **solo `budgetbase.it`**. Copiala subito: si vede una volta.
2. **Supabase → Authentication → Emails → SMTP Settings → Enable Custom SMTP**:
   - Sender email `noreply@budgetbase.it`, Sender name `BudgetBase`
   - Host `smtp.resend.com`, Port `465`, Username `resend`
   - Password = la chiave di Resend → Save.
3. **Authentication → Rate Limits → «Rate limit for sending emails»**: `30` all'ora
   (Resend gratis ne manda 100 al giorno e 3.000 al mese).
4. Prova (§4). Solo se l'email arriva:
   **Authentication → Sign In / Providers → Email → Confirm email ON**.

## 4. Verifica finale

1. Registrati con un'email di prova → l'email arriva col brand BudgetBase →
   il bottone porta a `/login/confirmed` («Email confermata») → login.
2. «Password dimenticata?» dal login → email → bottone → `/login/reset` →
   nuova password → accesso con la nuova password (e dall'app iPhone il
   Face ID login si aggiorna da solo al primo accesso manuale).

---

## ⭐ Perché i link puntano al NOSTRO dominio (e non a supabase.co)

Di serie il pulsante della mail punta a `…supabase.co/auth/v1/verify`, che poi
rimbalza sul sito. Conseguenza verificata il 9 agosto 2026: **la conferma apre
sempre Safari e mai l'app**, perché i universal link di iOS **non scattano sui
redirect** — vedono il dominio Supabase, non il nostro.

Coi template del §2 il link punta al dominio associato all'app: iOS apre
BudgetBase e la pagina `/login/confirmed` completa la verifica da sé
(`verifyOtp`). Sul web funziona identico. Stessa logica per il reset.

⚠️ **Perché il bottone poteva "non cliccarsi"** — il rovescio della medaglia,
trovato il 9 agosto: con l'app installata quel link **non apre più il browser**,
apre l'app. E se l'app era chiusa, iOS le consegnava l'URL *prima* che il
listener dei deep link esistesse: l'evento si perdeva, l'app si apriva sul login
e non succedeva altro. Nessuna richiesta arrivava a Supabase — nei log auth non
compariva **nessun** `/verify`, che è come si è capito. Chiuso in
`deep-link-handler.tsx` con `App.getLaunchUrl()`; **serve una build nuova**, non
basta il deploy del sito.

Da qui la regola per diagnosticare: se un link della mail "non fa niente",
guarda i log auth. Nessun `/verify` = il click non è mai partito (link morto o
consegnato all'app e perso); un `/verify` con errore = il token è scaduto o
già speso.
