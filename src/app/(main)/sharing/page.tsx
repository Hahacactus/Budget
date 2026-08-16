"use client";

// =============================================================================
// CONDIVISIONE — l'ELENCO dei gruppi, e i due moduli per averne uno in più.
// =============================================================================
// Il dettaglio di ciascuno sta su `/sharing/gruppo`: elenco compatto → scheda,
// lo stesso schema delle nuove Impostazioni. Con un gruppo solo la pagina si
// legge come prima; con quattro non diventa un rotolo.
//
// I DATI condivisi non si guardano qui: si vedono nelle pagine normali
// (Dashboard/Movimenti/Report/Investimenti) col selettore [I miei | … |
// Insieme], e il gruppo lo si sceglie con l'icona alla sua sinistra.
//
// ⚠️ **«Crea» e «unisciti» stanno SEMPRE in fondo.** Prima erano in
// alternativa alla scheda del gruppo: appena si era dentro a uno, il modulo per
// entrare in un altro spariva — e un secondo gruppo non si poteva proprio
// creare.

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Link as LinkIcon, Loader2, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { UsernamePrompt } from "@/components/profile/username-prompt";
import { loadMyProfile, depositPhotoInGroups } from "@/lib/profile/store";
import { createGroup, joinGroup } from "@/lib/groups/client";
import { decryptGroupPhotos } from "@/lib/groups/group-crypto";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useStore } from "@/lib/store";
import { JoinSharePrompt } from "@/components/sharing/join-share-prompt";
import { codeForGroupError, groupErrorKey } from "@/lib/groups/group-errors";

export default function SharingPage() {
  const t = useT();
  const toast = useToast();
  const store = useStore();
  const router = useRouter();
  const {
    groups,
    group,
    setActiveGroup,
    loadingGroups,
    refreshMembership,
  } = useSharedScope();
  const [createName, setCreateName] = React.useState("");
  const [joinCode, setJoinCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [chiediNome, setChiediNome] = React.useState(false);
  const [chiediCosaCondividere, setChiediCosaCondividere] = React.useState(false);
  const [foto, setFoto] = React.useState<Map<string, string>>(new Map());

  // Le foto si aprono qui perché è l'elenco a doverle mostrare. Best effort:
  // un gruppo senza foto (o con la chiave non ancora arrivata) si sceglie
  // comunque per nome.
  React.useEffect(() => {
    let vivo = true;
    void decryptGroupPhotos(groups)
      .then((m) => vivo && setFoto(m))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [groups]);

  React.useEffect(() => {
    const j = new URLSearchParams(window.location.search).get("join");
    if (j) setJoinCode(j);
  }, []);

  /** Dopo essere entrati in un gruppo: si deposita la propria foto per quel
   *  gruppo (best effort) e, se non c'è ancora un nome utente, lo si chiede
   *  UNA volta. Chi lo salta continua a mostrare l'email, come oggi. */
  const dopoIngresso = React.useCallback(async () => {
    try {
      const p = await loadMyProfile();
      if (p?.photo) await depositPhotoInGroups(p.photo);
      if (!p?.username) setChiediNome(true);
    } catch {
      /* niente profilo, niente domanda: non è un errore da mostrare */
    }
  }, []);

  /** ⚠️ I gruppi sono l'unica parte dell'app che non funziona offline: senza
   *  questa mappa qui affiorava il messaggio grezzo del WebView. */
  const mostraErrore = React.useCallback(
    (e: unknown) => {
      const offline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      const code = codeForGroupError(e, offline);
      toast.error(t(groupErrorKey(code)), t(`${groupErrorKey(code)}Hint`));
    },
    [toast, t]
  );

  const handleCreate = async () => {
    setBusy(true);
    try {
      const nuovo = await createGroup(createName.trim());
      setCreateName("");
      // Diventa subito l'attivo: è quello a cui l'utente sta pensando, ed è di
      // lui che parla il popup «cosa condividi» un istante dopo.
      setActiveGroup(nuovo.id);
      await refreshMembership();
      await dopoIngresso();
      toast.success(t("sharing.created"));
      setChiediCosaCondividere(true);
    } catch (e) {
      mostraErrore(e);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    setBusy(true);
    try {
      const entrato = await joinGroup(joinCode.trim());
      setJoinCode("");
      setActiveGroup(entrato.id);
      await refreshMembership();
      await dopoIngresso();
      toast.success(t("sharing.joined"));
      // 🔴 La domanda va fatta ADESSO, non lasciata a un banner che si può non
      // leggere: è l'unico istante in cui si ha in mente perché si è entrati.
      setChiediCosaCondividere(true);
    } catch (e) {
      // Prima era un `catch` muto che diceva sempre «codice non valido»: un
      // codice scaduto, l'assenza di rete e un errore del server davano la
      // stessa frase, e due su tre mandavano a ricontrollare la digitazione.
      mostraErrore(e);
    } finally {
      setBusy(false);
    }
  };

  /** Aprire un gruppo lo rende anche ATTIVO: «quale sto guardando» e «quale è
   *  attivo» devono restare la stessa cosa, sennò si finisce a modificare le
   *  condivisioni di un gruppo mentre il selettore in alto ne mostra un altro. */
  const apri = (id: string) => {
    if (id !== group?.id) setActiveGroup(id);
    router.push("/sharing/gruppo");
  };

  return (
    <div>
      <PageHeader title={t("sharing.title")} description={t("sharing.description")} />
      <PageTip
        pageKey="sharing"
        titleKey="onboarding.tip.sharing.title"
        bodyKey="onboarding.tip.sharing.body"
      />

      <UsernamePrompt
        open={chiediNome}
        onClose={(salvato) => {
          setChiediNome(false);
          if (salvato) void refreshMembership();
        }}
      />

      {/* ⚠️ Dopo il nome, non insieme: due finestre sovrapposte al primo
          ingresso si chiudono entrambe senza leggerle. */}
      <JoinSharePrompt
        open={chiediCosaCondividere && !chiediNome}
        groupId={group?.id ?? null}
        groupName={group?.name ?? ""}
        accounts={store.accounts}
        onClose={() => setChiediCosaCondividere(false)}
      />

      {loadingGroups ? (
        <Card>
          <CardContent className="flex items-center justify-center p-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.length > 0 ? (
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {groups.map((g) => (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => apri(g.id)}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/50"
                      >
                        {/* La foto SOLO se c'è: niente segnaposto e niente punto
                            interrogativo, stessa regola già presa per le
                            persone nel selettore. */}
                        {foto.get(g.id) ? (
                          // eslint-disable-next-line @next/next/no-img-element -- data URL già in memoria
                          <img
                            src={foto.get(g.id)}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-full object-cover"
                          />
                        ) : null}
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {g.name}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Crea gruppo */}
            <Card>
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">
                    {t(groups.length ? "sharing.createAnother" : "sharing.createTitle")}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("sharing.createDesc")}
                </p>
                <div className="mt-4 space-y-2">
                  <Label>{t("sharing.groupName")}</Label>
                  <Input
                    value={createName}
                    placeholder={t("sharing.groupNamePlaceholder")}
                    onChange={(e) => setCreateName(e.target.value)}
                  />
                  <Button
                    className="w-full"
                    onClick={() => void handleCreate()}
                    disabled={busy}
                  >
                    {t("sharing.createBtn")}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Unisciti */}
            <Card>
              <CardContent className="p-5 md:p-6">
                <div className="flex items-center gap-2">
                  <LinkIcon className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">
                    {t(groups.length ? "sharing.joinAnother" : "sharing.joinTitle")}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("sharing.joinDesc")}
                </p>
                <div className="mt-4 space-y-2">
                  <Label>{t("sharing.inviteCode")}</Label>
                  <Input
                    value={joinCode}
                    placeholder={t("sharing.inviteCodePlaceholder")}
                    onChange={(e) => setJoinCode(e.target.value)}
                    autoComplete="off"
                  />
                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => void handleJoin()}
                    disabled={busy || !joinCode.trim()}
                  >
                    {t("sharing.joinBtn")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
