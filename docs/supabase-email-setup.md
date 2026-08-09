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

## 3. SMTP proprio — SERVE PRIMA DI PUBBLICARE

> Non è più un abbellimento: senza, valgono le 2 email/ora del §0 e la terza
> persona che si registra nella stessa ora **non riceve niente**. In più il
> mittente resta `noreply@mail.app.supabase.io`, che i filtri antispam
> trattano peggio di un dominio verificato.

**Prima ti serve il dominio.** Per un mittente su un tuo dominio (es.
`noreply@budgetbase.it`) devi **possedere il dominio** e poter aggiungere record
DNS: Resend verifica la proprietà così. Senza un dominio, Resend ti fa inviare
solo email di test verso il tuo indirizzo di iscrizione → non usabile per utenti
veri. Quindi: **compra prima il dominio** (vedi le opzioni nel messaggio /
`CLAUDE.md`), poi torna qui.

**NON serve creare una casella di posta.** L'indirizzo mittente
(`noreply@<tuodominio>`) è solo un'intestazione "From": non deve essere una
mailbox in cui accedi. Lo autorizzano i record DKIM/SPF. Una casella reale
servirebbe solo per *ricevere* risposte — e per un `noreply@` non serve. Il tuo
contatto legale/supporto resta `lollofilipetta@gmail.com` (Gmail vera), a parte.

Quando hai il dominio: `Authentication → Emails → SMTP Settings` → **Enable
Custom SMTP**. Consigliato [Resend](https://resend.com) (gratis 3.000 email/mese):

1. Account Resend → **Add Domain** → inserisci il tuo dominio → Resend mostra
   ~3 record DNS (SPF/DKIM/DMARC): incollali dal registrar del dominio →
   attendi la verifica (di solito minuti).
2. Crea una **API key** su Resend.
3. In Supabase: Host `smtp.resend.com`, Port `465`, User `resend`,
   Password = la API key di Resend, Sender email `noreply@<tuodominio>`,
   **Sender name `BudgetBase`**.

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
