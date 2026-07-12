# Email Supabase (conferma account + reset password) — setup Dashboard

> Queste impostazioni vivono nella configurazione GoTrue del progetto Supabase
> e **non sono modificabili via SQL/API** con le chiavi che abbiamo: vanno
> fatte una volta dal Dashboard (≈5 minuti). Tutto il resto (pagine
> `/login/confirmed` e `/login/reset`, link "Password dimenticata?",
> paracadute `RecoveryRedirect`) è già nel codice.

Progetto: **Budget** (`beuixaqvebnnpeeplymx`) → https://supabase.com/dashboard/project/beuixaqvebnnpeeplymx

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

```html
<div style="font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px; color: #1a1d23;">
  <p style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #6b7280; margin: 0 0 8px;">BudgetBase</p>
  <h1 style="font-size: 22px; margin: 0 0 16px;">Conferma il tuo account</h1>
  <p style="font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
    Ciao! Per completare la registrazione a BudgetBase conferma il tuo
    indirizzo email con il bottone qui sotto.
  </p>
  <p style="margin: 0 0 24px;">
    <a href="{{ .ConfirmationURL }}"
       style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 12px 28px; border-radius: 12px;">
      Conferma l'email
    </a>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0;">
    Se non hai creato tu questo account puoi ignorare questa email:
    senza conferma l'account non si attiva.
  </p>
</div>
```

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
    <a href="{{ .SiteURL }}/login/reset?token_hash={{ .TokenHash }}&type=recovery"
       style="display: inline-block; background: #3b82f6; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 12px 28px; border-radius: 12px;">
      Imposta la nuova password
    </a>
  </p>
  <p style="font-size: 13px; line-height: 1.6; color: #6b7280; margin: 0;">
    Il link vale una sola volta e scade dopo un'ora. Se non hai richiesto tu
    il reset, ignora questa email: la tua password resta invariata.
  </p>
</div>
```

## 3. Mittente «BudgetBase» (opzionale ma consigliato)

Con l'SMTP integrato di Supabase il mittente resta `noreply@mail.app.supabase.io`
e c'è un **rate limit molto basso** (poche email/ora): per usare l'app con
utenti veri serve un SMTP custom.

`Authentication → Emails → SMTP Settings` → **Enable Custom SMTP**. Opzione
consigliata: [Resend](https://resend.com) (gratis fino a 3.000 email/mese,
setup in 10 minuti):

1. Account su Resend → verifica il **dominio** del sito (richiede i record
   DNS del dominio nuovo, vedi sotto) — finché non c'è il dominio si può
   usare il dominio di test di Resend solo verso la propria casella.
2. In Supabase: Host `smtp.resend.com`, Port `465`, User `resend`,
   Password = API key di Resend, Sender email `noreply@<tuodominio>`,
   **Sender name `BudgetBase`**.

## 4. Verifica finale

1. Registrati con un'email di prova → l'email arriva col brand BudgetBase →
   il bottone porta a `/login/confirmed` («Email confermata») → login.
2. «Password dimenticata?» dal login → email → bottone → `/login/reset` →
   nuova password → accesso con la nuova password (e dall'app iPhone il
   Face ID login si aggiorna da solo al primo accesso manuale).
