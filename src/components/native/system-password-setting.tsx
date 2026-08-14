"use client";

// =============================================================================
// system-password-setting.tsx — «salva la password nell'app Password».
// =============================================================================
// L'app salva la password nel gestore di sistema al primo accesso, e se quel
// tentativo fallisce non lo dice a nessuno: il risultato, dal di fuori, è che
// «la password non si salva mai» — segnalato su iPad il 13 agosto.
//
// Le cause stanno tutte FUORI dal nostro codice: Portachiavi iCloud spento,
// il file di associazione al dominio non ancora propagato dalla CDN di Apple,
// il profilo di firma senza la capability Associated Domains. Non possiamo
// aggiustarle da qui, ma possiamo smettere di nasconderle: un bottone che
// riprova e dice esattamente com'è andata vale più di dieci tentativi muti.

import * as React from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { saveSharedCredential, diagnoseCredentials } from "@/lib/native-credentials";
import { isNative } from "@/lib/native";
import { useT } from "@/lib/i18n/locale-context";

export function SystemPasswordSetting() {
  const t = useT();
  const [nativo, setNativo] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [inCorso, setInCorso] = React.useState(false);
  const [esito, setEsito] = React.useState<
    { ok: true } | { ok: false; testo: string } | null
  >(null);

  const [diagnosi, setDiagnosi] = React.useState<string | null>(null);

  React.useEffect(() => {
    setNativo(isNative());
    void (async () => {
      const d = await diagnoseCredentials();
      if (!d) return;
      // Il collegamento al dominio è arrivato fino all'app installata? È la
      // domanda che separa «accendi il Portachiavi iCloud» da «va rifatta la
      // firma». Senza profilo (simulatore, o build da App Store) non si può
      // dire: meglio ammetterlo che dare un falso allarme.
      setDiagnosi(
        !d.profilePresent
          ? `? ${d.bundleId} → ${d.expectedDomain} (nessun profilo: simulatore o build App Store)`
          : d.domainInProfile
            ? `✓ ${d.bundleId} → ${d.expectedDomain}`
            : `✗ ${d.bundleId}: il profilo di firma NON contiene webcredentials:${d.expectedDomain}`
      );
    })();
  }, []);
  if (!nativo) return null;

  const salva = async () => {
    setInCorso(true);
    setEsito(null);
    try {
      const {
        data: { session },
      } = await createClient().auth.getSession();
      const email = session?.user?.email;
      if (!email) {
        setEsito({ ok: false, testo: t("syspwd.noSession") });
        return;
      }
      // ⚠️ La password NON ce l'abbiamo da nessuna parte — la verifica il
      // server e sul dispositivo non ne esiste copia. Va ridigitata, ed è
      // corretto che sia così.
      const res = await saveSharedCredential(email, password, true);
      if (res.ok) {
        setPassword("");
        setEsito({ ok: true });
      } else {
        setEsito({
          ok: false,
          testo: res.detail ? `${t("syspwd.failed")} — ${res.detail}` : t("syspwd.failed"),
        });
      }
    } finally {
      setInCorso(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> {t("syspwd.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("syspwd.desc")}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="syspwd">{t("syspwd.password")}</Label>
          <div className="flex gap-2">
            <Input
              id="syspwd"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />
            <Button onClick={salva} disabled={inCorso || !password}>
              {inCorso ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("syspwd.save")}
            </Button>
          </div>
        </div>
        {esito ? (
          <p
            className={`text-xs ${esito.ok ? "text-income" : "text-expense"} break-words`}
          >
            {esito.ok ? t("syspwd.done") : esito.testo}
          </p>
        ) : null}
        <p className="rounded-xl bg-secondary/60 px-3 py-2 text-xs text-muted-foreground leading-relaxed">
          {t("syspwd.hint")}
        </p>
        {diagnosi ? (
          <p className="font-mono text-[10px] text-muted-foreground break-all">
            {diagnosi}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
