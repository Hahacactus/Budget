"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  MailCheck,
  HardDrive,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeNext } from "@/lib/safe-redirect";
import { isPasswordPwned, MIN_PASSWORD_LENGTH } from "@/lib/pwned-password";
import {
  isNative,
  setLoginMarker,
  hasLoginMarker,
  IS_NATIVE_BUILD,
  REMOTE_BASE,
} from "@/lib/native";
import {
  requestSavedCredential,
  saveSharedCredential,
} from "@/lib/native-credentials";
import { WelcomeGate } from "@/components/onboarding/welcome-gate";
import { createClient } from "@/lib/supabase/client";
import { codeForSupabaseError } from "@/lib/auth-errors";
import { useT } from "@/lib/i18n/locale-context";
import { TERMS_VERSION } from "@/components/legal/legal-meta";
import {
  TermsConsentFields,
  recordLocalTermsAcceptance,
} from "@/components/legal/terms-consent";
import { setStorageMode, resetRepository } from "@/lib/storage";
import { purgeLocalData } from "@/lib/storage/sync";
import {
  setUpKeysForNewUser,
  unlockKeysAfterSignIn,
} from "@/lib/storage/unlock";

export default function LoginPage() {
  // useSearchParams richiede di essere wrapped in Suspense in Next 14.
  return (
    <WelcomeGate>
      <Suspense fallback={null}>
        <LoginPageInner />
      </Suspense>
    </WelcomeGate>
  );
}

type Mode = "signin" | "signup";

/** Si è appena entrati con un account: da qui i dati sono quelli del cloud.
 *  🔴 Il 7 ottobre «Esci» in modalità senza account portava qui senza
 *  lasciarla: l'accesso riusciva (lo dicono i log), ma l'app restava locale e
 *  mostrava i dati del telefono invece di quelli dell'account. Chi entra con
 *  un account esce dalla modalità locale, sempre. E senza marcatore d'accesso
 *  quello che c'è sul dispositivo non è di questo account (resti della
 *  modalità locale o di un altro utente): si toglie, così non compare un
 *  istante e non finisce mai nella coda verso il server. */
async function enterAccount(): Promise<void> {
  if (!(await hasLoginMarker())) purgeLocalData();
  setStorageMode("cloud");
  resetRepository();
  await setLoginMarker();
}

/** Senza rete l'accesso non può riuscire, e non è un difetto da aggirare: la
 *  password la verifica il server, e sul dispositivo non ne esiste una copia
 *  con cui controllarla. L'unica cosa che si può fare è **dirlo con le parole
 *  giuste e subito**, invece di lasciar credere di aver sbagliato password. */
function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Dal codice errore alla CHIAVE di traduzione, non al testo: la schermata di
 *  accesso era l'unica dell'app con le stringhe scritte a mano in italiano,
 *  quindi un utente inglese vedeva comunque l'italiano.
 *
 *  I codici arrivano da due strade che devono dire le stesse cose: il query
 *  param `?error=` delle route handler `/api/auth/*` (web) e
 *  `codeForSupabaseError` (nativo). Messaggi volutamente generici dove
 *  servirebbe a qualcuno sapere se un'email esiste (anti-enumeration). */
function messageForError(code: string | null): string | null {
  switch (code) {
    case "offline":
      return "login.err.offline";
    case "missing":
      return "login.err.missing";
    case "invalid":
      return "login.err.invalid";
    case "unconfirmed":
      return "login.err.unconfirmed";
    case "exists":
      return "login.err.exists";
    case "weak":
      return "login.err.weak";
    case "pwned":
      return "login.err.pwned";
    case "ratelimit":
      return "login.err.ratelimit";
    case "emailratelimit":
      return "login.err.emailratelimit";
    default:
      return code ? "login.err.generic" : null;
  }
}

function LoginPageInner() {
  const params = useSearchParams();
  const t = useT();
  // Le due caselle della registrazione (terms-consent.tsx).
  const [termsOk, setTermsOk] = React.useState(false);
  const [clausesOk, setClausesOk] = React.useState(false);
  const router = useRouter();
  // SEC: validiamo `next` per prevenire open-redirect. Accettiamo SOLO path
  // interni che iniziano con "/" e non "//..." (protocol-relative URL).
  const nextUrl = safeNext(params.get("next"));

  const initialMode: Mode =
    params.get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = React.useState<Mode>(initialMode);
  const [email, setEmail] = React.useState(params.get("email") ?? "");

  // NATIVO (export statico): al primo render useSearchParams può essere ancora
  // vuoto e useState congela "signin" → il bottone "Crea account" del benvenuto
  // atterrava sulla tab Accedi. Quando i param arrivano, allineiamo la tab
  // (l'utente può comunque cambiarla dopo).
  React.useEffect(() => {
    // 1) Scelta dal benvenuto nativo: arriva in localStorage (one-shot) —
    //    canale affidabile nel WebView, dove la query di una navigazione piena
    //    può perdersi con l'export statico.
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("familyvault.login.mode");
      if (stored) window.localStorage.removeItem("familyvault.login.mode");
    } catch {
      /* storage negato: restano i fallback sotto */
    }
    // 2) Fallback: query letta sia da useSearchParams (web) sia direttamente
    //    da window.location (belt-and-braces per l'export statico).
    const sp = new URLSearchParams(window.location.search);
    if (
      stored === "signup" ||
      sp.get("mode") === "signup" ||
      params.get("mode") === "signup"
    ) {
      setMode("signup");
    }
    const em = sp.get("email") ?? params.get("email");
    if (em) setEmail((cur) => cur || em);
  }, [params]);
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(() =>
    messageForError(params.get("error"))
  );

  // Vista "password dimenticata": form separato (sempre client-side, non
  // passa dalle route /api/auth/*).
  const [forgot, setForgot] = React.useState(false);
  const [forgotSent, setForgotSent] = React.useState(false);

  // NATIVO: login col GESTORE PASSWORD DI SISTEMA (app Password / iCloud
  // Keychain, associato al dominio via webcredentials). Il foglio di sistema
  // con le password salvate viene proposto UNA volta all'arrivo sul login —
  // il comportamento standard di tutte le app — e resta richiamabile col
  // bottone «Usa una password salvata».
  const autoPrompted = React.useRef(false);

  // Punto di riposo legittimo: chi resta qui e chiude l'app non e' crashato.

  const handleSavedPasswordLogin = React.useCallback(async () => {
    // ⚠️ Questo tentativo parte DA SOLO all'arrivo sul login. Senza rete non
    // può riuscire, quindi non si apre nemmeno la finestra del gestore
    // password — e si tace: mettere davanti un errore rosso per un'azione che
    // l'utente non ha chiesto lo farebbe sembrare colpevole di qualcosa. Se
    // proverà ad accedere davvero, lì il messaggio arriva.
    if (isOffline()) return;
    const cred = await requestSavedCredential();
    if (!cred) return; // annullato / niente password salvate → form manuale
    setEmail(cred.email);
    setSubmitting(true);
    setError(null);
    try {
      const { error: err } = await createClient().auth.signInWithPassword({
        email: cred.email,
        password: cred.password,
      });
      if (err) {
        setError(messageForError(codeForSupabaseError(err, isOffline())));
        setSubmitting(false);
        return;
      }
      await enterAccount();
      // Apre le chiavi E2EE e, se restano dati in chiaro, li migra. Non blocca
      // l'accesso se fallisce: si vedrebbero comunque i propri dati.
      await unlockKeysAfterSignIn(cred.password);
      router.replace(nextUrl || "/");
    } catch (e) {
      setError(messageForError(codeForSupabaseError(e, isOffline())));
      setSubmitting(false);
    }
  }, [nextUrl, router]);

  React.useEffect(() => {
    if (!isNative() || mode !== "signin" || autoPrompted.current) return;
    // Piccolo ritardo: l'effetto della modalità (benvenuto → «Crea account»)
    // può ancora spostare la tab su signup; in quel caso il cleanup annulla.
    const t = window.setTimeout(() => {
      if (autoPrompted.current) return;
      autoPrompted.current = true;
      void handleSavedPasswordLogin();
    }, 400);
    return () => window.clearTimeout(t);
  }, [mode, handleSavedPasswordLogin]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setForgot(false);
    setForgotSent(false);
  };

  /** Entra senza account, con i dati solo sul dispositivo. Nessuna chiamata di
   *  rete: si scrive la scelta, si butta via il repository memoizzato (che
   *  altrimenti resterebbe quello scelto al primo `getRepository()`) e si entra.
   *  Niente `setLoginMarker()` — non c'è nessun login di cui tenere traccia. */
  const [confirmLocal, setConfirmLocal] = React.useState(false);

  const handleLocalOnly = () => {
    // ⚠️ CONFERMA OBBLIGATORIA. Questo bottone sta sotto il form di accesso, ed
    // e' facilissimo toccarlo per sbaglio quando il login non riesce al primo
    // colpo. Chi ha gia' un account si ritrovava l'app VUOTA senza capire
    // perche', e — prima della via di ritorno nelle Impostazioni — non aveva
    // nessun modo di uscirne. Successo davvero, l'8 agosto.
    if (!confirmLocal) {
      setConfirmLocal(true);
      return;
    }
    // Le caselle stanno nel riquadro di conferma: accettati qui, i Termini non
    // si ripropongono appena dentro (TermsGate legge la stessa chiave).
    if (!termsOk || !clausesOk) return;
    recordLocalTermsAcceptance();
    setStorageMode("local");
    resetRepository();
    router.replace("/");
  };

  const action = mode === "signin" ? "/api/auth/signin" : "/api/auth/signup";

  // ---------------------------------------------------------------------------
  // Submit — DUE percorsi:
  //  - WEB: form POST NATIVA verso /api/auth/* (vedi commento sul <form>):
  //    qui NON si fa preventDefault, si segna solo lo stato "submitting".
  //  - NATIVO (Capacitor, export statico): le API routes non esistono nel
  //    bundle → auth client-side con supabase-js (sessione persistita in
  //    Capacitor Preferences, vedi src/lib/supabase/client.ts). Il problema
  //    Keychain non si pone: nel WebView nativo non c'è il password manager
  //    del browser.
  // ---------------------------------------------------------------------------
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!isNative()) {
      setSubmitting(true);
      return; // submit nativa del browser → POST /api/auth/*
    }
    e.preventDefault();
    // Senza rete non si parte nemmeno: la richiesta fallirebbe comunque, e
    // aspettare che fallisca aggiunge un'attesa a un esito già noto.
    if (isOffline()) {
      setError(messageForError("offline"));
      return;
    }
    void (async () => {
      setSubmitting(true);
      setError(null);
      const supabase = createClient();
      try {
        if (mode === "signin") {
          const { error: err } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (err) {
            setError(messageForError(codeForSupabaseError(err, isOffline())));
            setSubmitting(false);
            return;
          }
          // Proponi il salvataggio nel gestore password di sistema (app
          // Password / iCloud Keychain, associato al dominio). Fire-and-forget:
          // l'eventuale conferma di sistema sopravvive alla navigazione.
          void saveSharedCredential(email.trim(), password);
          await enterAccount();
          await unlockKeysAfterSignIn(password);
          router.replace(nextUrl || "/");
        } else {
          // ⚠️ QUESTO RAMO E' UNA SECONDA IMPLEMENTAZIONE della registrazione:
          // nel nativo non si passa da /api/auth/signup, quindi ogni controllo
          // che sta là va ripetuto qui. Ne mancavano DUE, ed erano entrambi
          // visibili solo a un utente vero (successo il 9 agosto).
          //
          // 1) La lunghezza minima. Il campo ha `minLength` e il bottone si
          //    disabilita, ma sono difese dell'interfaccia: il gestore
          //    password di sistema riempie il campo senza passare da lì, e una
          //    password troppo corta entrava. Il minimo di Supabase è 8, quindi
          //    il server non la fermava.
          if (password.length < MIN_PASSWORD_LENGTH) {
            setError(messageForError("weak"));
            setSubmitting(false);
            return;
          }
          if (!termsOk || !clausesOk) {
            setError("login.mustAccept");
            setSubmitting(false);
            return;
          }
          if (await isPasswordPwned(password)) {
            setError(messageForError("pwned"));
            setSubmitting(false);
            return;
          }
          const { data, error: err } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              // 2) Dove atterra il link di conferma. Senza, Supabase usa il
              //    Site URL del progetto: la mail portava sul sito e non c'era
              //    modo di aprire l'app.
              emailRedirectTo: `${REMOTE_BASE}/login/confirmed`,
              // 3) La prova dell'accettazione: il trigger
              //    `fv_record_signup_terms` la scrive in `terms_acceptances`
              //    con l'ora del server, anche senza sessione.
              data: { terms_version: TERMS_VERSION, clauses_approved: true },
            },
          });
          if (err) {
            setError(messageForError(codeForSupabaseError(err, isOffline())));
            setSubmitting(false);
            return;
          }
          // Anti-enumeration di Supabase: email già registrata → user "finto"
          // senza identities. Stesso messaggio della route server.
          if (data.user && (data.user.identities?.length ?? 0) === 0) {
            setError(messageForError("exists"));
            setSubmitting(false);
            return;
          }
          // Proponi il salvataggio anche se serve la conferma email: al primo
          // accesso la password sarà già nel gestore di sistema.
          void saveSharedCredential(email.trim(), password);
          if (!data.session) {
            // Email confirmation ON → invito a controllare la posta. L'indirizzo
            // viaggia con la navigazione perché la pagina lo mostra: è lì che si
            // scopre di aver sbagliato a scriverlo, prima di aspettare invano.
            router.replace(
              `/login/check-email?email=${encodeURIComponent(email.trim())}`
            );
            return;
          }
          await enterAccount();
          // Prima di qualunque dato: cosi' non nasce mai una riga in chiaro.
          await setUpKeysForNewUser(password);
          router.replace("/");
        }
      } catch (e) {
        // La rete può cadere DOPO il controllo iniziale (aereo acceso a metà,
        // ascensore): l'esito è lo stesso e il messaggio deve esserlo.
        setError(messageForError(codeForSupabaseError(e, isOffline())));
        setSubmitting(false);
      }
    })();
  };

  // Password dimenticata: sempre client-side (web e nativo). Il link della
  // mail atterra su /login/reset (pagina web), che imposta la nuova password.
  const handleForgot = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // ⚠️ Qui l'anti-enumeration inghiotte gli errori e mostra comunque «ti
    // abbiamo scritto». Senza rete quella conferma sarebbe una bugia: l'email
    // non è partita, e l'utente resterebbe ad aspettarla.
    if (isOffline()) {
      setError(messageForError("offline"));
      return;
    }
    void (async () => {
      setSubmitting(true);
      setError(null);
      try {
        const redirectTo = isNative()
          ? `${REMOTE_BASE}/login/reset`
          : `${window.location.origin}/login/reset`;
        const { error: err } = await createClient().auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo }
        );
        if (err) {
          const code = codeForSupabaseError(err, isOffline());
          // Anti-enumeration: solo il rate-limit e la rete assente meritano un
          // errore visibile — nessuno dei due dice niente su quali indirizzi
          // esistano. Per il resto si mostra comunque la conferma generica.
          if (code === "ratelimit" || code === "offline") {
            setError(messageForError(code));
            setSubmitting(false);
            return;
          }
        }
        setForgotSent(true);
      } catch (e) {
        setError(messageForError(codeForSupabaseError(e, isOffline())));
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    // Su iPad la card da 384px galleggiava in mezzo a uno schermo da 1032:
    // sembrava una schermata da telefono lasciata li'. Cresce con lo spazio
    // disponibile invece di restare fissa; sotto i 640px non cambia nulla.
    <Card className="w-full max-w-sm sm:max-w-md lg:max-w-lg shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-mark.png"
            alt="BudgetBase"
            className="h-12 w-12 rounded-2xl border border-border/60 shadow-soft object-cover"
          />
          <p className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground">
            BudgetBase
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {forgot
              ? t("login.title.forgot")
              : mode === "signin"
                ? t("login.title.signin")
                : t("login.title.signup")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {forgot
              ? t("login.sub.forgot")
              : mode === "signin"
                ? t("login.sub.signin")
                : t("login.sub.signup")}
          </p>
        </div>

        {/* Tab toggle signin/signup */}
        <div
          className={cn(
            "grid grid-cols-2 gap-1 rounded-xl bg-secondary/70 p-1 mb-5",
            forgot && "hidden"
          )}
        >
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={cn(
              "rounded-lg py-1.5 text-sm font-medium transition-colors",
              mode === "signin"
                ? "bg-card shadow-soft text-foreground"
                : "text-muted-foreground"
            )}
          >
            {t("login.tabSignin")}
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={cn(
              "rounded-lg py-1.5 text-sm font-medium transition-colors",
              mode === "signup"
                ? "bg-card shadow-soft text-foreground"
                : "text-muted-foreground"
            )}
          >
            {t("login.tabSignup")}
          </button>
        </div>

        {/*
          AUTH via NATIVE FORM POST verso /api/auth/{signin,signup} (route
          handler server-side). FONDAMENTALE per i password manager, in
          particolare Safari/Apple Keychain: il prompt "Vuoi salvare la
          password?" scatta in modo affidabile SOLO quando il browser vede una
          vera submit di form + navigazione HTTP (303). Il vecchio approccio
          (preventDefault + signIn XHR + window.location) NON veniva
          riconosciuto da Safari. NON reintrodurre onSubmit con preventDefault.

          key={mode} forza il remount del form al cambio tab così l'attributo
          autoComplete (current-password ↔ new-password) viene rivalutato.
          Niente noValidate: la validazione nativa (required, type=email,
          minLength) fa da primo filtro PRIMA della submit.

          ATTENZIONE: gli input email/password NON devono avere `disabled`.
          Un input disabled viene ESCLUSO dal body della POST nativa → le
          credenziali andrebbero perse. Disabilitiamo solo il bottone.
        */}
        {forgot ? (
          forgotSent ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-income-soft px-3 py-3 text-sm text-income-foreground">
                <MailCheck className="h-5 w-5 mt-0.5 shrink-0" />
                <p>
                  Se l&apos;indirizzo è registrato riceverai a breve un&apos;email
                  con il link per reimpostare la password. Controlla anche lo
                  spam.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setForgot(false);
                  setForgotSent(false);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                {t("login.backToLogin")}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="forgot-email">Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@dominio.com"
                  required
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className={cn(
                    "flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2.5",
                    "text-sm text-expense-foreground border border-expense/20"
                  )}
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{t(error, { n: MIN_PASSWORD_LENGTH })}</span>
                </div>
              ) : null}
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={submitting || !email.trim()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Invio in corso…
                  </>
                ) : (
                  t("login.sendReset")
                )}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setForgot(false);
                  setError(null);
                }}
                className="mx-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t("login.backToLogin")}
              </button>
            </form>
          )
        ) : null}

        <form
          key={mode}
          method="post"
          action={action}
          onSubmit={handleSubmit}
          className={cn("space-y-4", forgot && "hidden")}
        >
          <input type="hidden" name="next" value={nextUrl} />

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              // SEC/UX: "username" è il token autocomplete canonico per il
              // login (anche se il valore è un'email). I password manager
              // (Apple Keychain, Chrome, 1Password) cercano questo per
              // associare la password al "name" dell'account.
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@dominio.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "signin" ? (
                <button
                  type="button"
                  onClick={() => {
                    setForgot(true);
                    setError(null);
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {t("login.forgotLink")}
                </button>
              ) : null}
            </div>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPwd ? "text" : "password"}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "signup"
                    ? t("login.pwdPlaceholder", { n: MIN_PASSWORD_LENGTH })
                    : "••••••••"
                }
                required
                className="pr-10"
                minLength={mode === "signup" ? MIN_PASSWORD_LENGTH : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"
                aria-label={showPwd ? t("login.hidePwd") : t("login.showPwd")}
                tabIndex={-1}
              >
                {showPwd ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {mode === "signup" ? (
              <p className="text-[11px] text-muted-foreground">
                {t("login.pwdHint", { n: MIN_PASSWORD_LENGTH })}
              </p>
            ) : null}
          </div>

          {/* Le caselle stanno PRIMA del bottone: chi tocca «Crea account»
              le ha già viste. Il rimando all'informativa è qui e non solo nel
              benvenuto, che si vede una volta per dispositivo. */}
          {mode === "signup" && !forgot ? (
            <TermsConsentFields
              terms={termsOk}
              clauses={clausesOk}
              onTerms={setTermsOk}
              onClauses={setClausesOk}
            />
          ) : null}

          {error ? (
            <div
              role="alert"
              className={cn(
                "flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2.5",
                "text-sm text-expense-foreground border border-expense/20"
              )}
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{t(error, { n: MIN_PASSWORD_LENGTH })}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={
              submitting ||
              !email.trim() ||
              !password ||
              (mode === "signup" &&
                (password.length < MIN_PASSWORD_LENGTH || !termsOk || !clausesOk))
            }
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {mode === "signin" ? t("login.signingIn") : t("login.creating")}
              </>
            ) : mode === "signin" ? (
              t("login.tabSignin")
            ) : (
              t("login.tabSignup")
            )}
          </Button>
        </form>


        <p
          className={cn(
            "mt-6 text-center text-xs text-muted-foreground leading-relaxed",
            forgot && "hidden"
          )}
        >
          {mode === "signin" ? (
            <>
              {t("login.noAccount")}{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="text-primary font-medium hover:underline"
              >
                {t("login.tabSignup")}
              </button>
            </>
          ) : (
            <>
              {t("login.hasAccount")}{" "}
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="text-primary font-medium hover:underline"
              >
                {t("login.tabSignin")}
              </button>
            </>
          )}
        </p>

        {/*
          Terza via: usare l'app SENZA account, con i dati solo sul dispositivo.
          Esiste solo nella build NATIVA: sul web il gate è il middleware, che
          gira sul server e non può leggere localStorage — offrirla lì
          porterebbe a un redirect a /login in loop.
          Volutamente sotto e in tono minore: è una scelta legittima, non la
          strada consigliata (niente sincronizzazione, niente recupero).
        */}
        {IS_NATIVE_BUILD && !forgot ? (
          <div className="mt-6 border-t border-border pt-5">
            {confirmLocal ? (
              <div className="rounded-xl border border-expense/40 bg-expense/5 p-3.5 text-sm">
                <p className="font-medium text-foreground">
                  {t("login.localOnly.confirmTitle")}
                </p>
                <p className="mt-1.5 text-muted-foreground leading-relaxed">
                  {t("login.localOnly.confirmBody")}
                </p>
                <div className="mt-3">
                  <TermsConsentFields
                    terms={termsOk}
                    clauses={clausesOk}
                    onTerms={setTermsOk}
                    onClauses={setClausesOk}
                  />
                </div>
                {/* Uno sotto l'altro: affiancati, «Continua senza account»
                    andava su tre righe. */}
                <div className="mt-3 grid gap-2">
                  <Button
                    type="button"
                    disabled={!termsOk || !clausesOk}
                    onClick={handleLocalOnly}
                  >
                    {t("login.localOnly.confirmCta")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmLocal(false)}
                  >
                    {t("common.cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleLocalOnly}
                >
                  <HardDrive className="h-4 w-4" />
                  {t("login.localOnly.cta")}
                </Button>
                <p className="mt-2 text-center text-xs text-muted-foreground leading-relaxed">
                  {t("login.localOnly.hint")}
                </p>
              </>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
