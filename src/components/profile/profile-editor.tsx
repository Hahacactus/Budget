"use client";

// =============================================================================
// profile-editor.tsx — foto e nome utente.
// =============================================================================
// Serve a una cosa sola: farsi riconoscere dagli altri membri di un gruppo
// condiviso. Oggi al loro posto compare l'email, che nessuno ha scelto di
// mostrare — è la stessa esposizione annotata nel registro delle violazioni.
//
// ⚠️ Tutto è FACOLTATIVO. Chi non mette niente resta com'è adesso, e la
// schermata lo dice invece di lasciarlo intuire.

import * as React from "react";
import { Camera, Check, Loader2, Trash2, UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { Avatar } from "@/components/profile/avatar";
import {
  saveUsername,
  clearUsername,
  saveMyPhoto,
  type MyProfile,
} from "@/lib/profile/store";
import { useMyProfile, setProfileCache } from "@/lib/profile/use-profile";
import { prepareProfilePhoto } from "@/lib/profile/photo";
import { USERNAME_MAX, validateUsername } from "@/lib/profile/username";
import { isLocalOnly } from "@/lib/storage/mode";
import { errorMessage } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";

export function ProfileEditor() {
  const t = useT();
  const toast = useToast();
  // Dalla cache condivisa: cosi' l'intestazione sopra l'elenco delle
  // Impostazioni cambia nello stesso istante in cui si salva qui.
  const { profile } = useMyProfile();
  const setProfile = (f: (p: MyProfile | null) => MyProfile | null) =>
    setProfileCache(f(profile));
  const [nome, setNome] = React.useState("");
  const [salvando, setSalvando] = React.useState(false);
  const [caricandoFoto, setCaricandoFoto] = React.useState(false);
  const [locale, setLocale] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setLocale(isLocalOnly());
  }, []);

  // Il campo si riempie quando il profilo arriva, ma NON si sovrascrive dopo:
  // altrimenti ogni aggiornamento della cache cancellerebbe quello che l'utente
  // sta digitando.
  const riempito = React.useRef(false);
  React.useEffect(() => {
    if (riempito.current || !profile) return;
    riempito.current = true;
    setNome(profile.username ?? "");
  }, [profile]);

  // Il problema si mostra mentre si scrive, ma solo quando c'è qualcosa da
  // dire: segnalare «troppo corto» sulla prima lettera digitata è sgarbato.
  const check = nome.trim() ? validateUsername(nome) : null;
  const problemaLive =
    check && !check.ok && check.problem !== "tooShort" ? check.problem : null;
  const invariato = (profile?.username ?? "") === nome.trim();

  const handleSalva = async () => {
    setSalvando(true);
    try {
      if (!nome.trim()) {
        await clearUsername();
        setProfile((p) => (p ? { ...p, username: null } : p));
        toast.success(t("profile.nameRemoved"));
        return;
      }
      const esito = await saveUsername(nome);
      if (esito.ok) {
        setProfile((p) => (p ? { ...p, username: esito.username } : p));
        setNome(esito.username);
        toast.success(t("profile.nameSaved"));
      } else {
        toast.error(t(`profile.err.${esito.problem}`));
      }
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setSalvando(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // ⚠️ Si azzera SUBITO il valore: senza, riscegliere lo stesso file non
    // scatena nessun `change` e sembra che il bottone non funzioni.
    e.target.value = "";
    if (!file) return;
    setCaricandoFoto(true);
    try {
      const dataUrl = await prepareProfilePhoto(file);
      if (!dataUrl) {
        toast.error(t("profile.err.image"));
        return;
      }
      await saveMyPhoto(dataUrl);
      setProfile((p) => (p ? { ...p, photo: dataUrl } : { username: null, photo: dataUrl }));
      toast.success(t("profile.photoSaved"));
    } catch (e) {
      toast.error(
        errorMessage(e) === "keys-locked"
          ? t("profile.err.locked")
          : t("common.saveFailed"),
        errorMessage(e) === "keys-locked" ? undefined : errorMessage(e)
      );
    } finally {
      setCaricandoFoto(false);
    }
  };

  const handleRimuoviFoto = async () => {
    setCaricandoFoto(true);
    try {
      await saveMyPhoto(null);
      setProfile((p) => (p ? { ...p, photo: null } : p));
      toast.success(t("profile.photoRemoved"));
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setCaricandoFoto(false);
    }
  };

  // Senza account non esiste nessun gruppo condiviso, quindi non esiste
  // nessuno a cui farsi riconoscere: la schermata non avrebbe uno scopo.
  if (locale) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserRound className="h-4 w-4" /> {t("profile.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t("profile.localOnly")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="h-4 w-4" /> {t("profile.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("profile.desc")}
        </p>

        <div className="flex items-center gap-4">
          <Avatar photo={profile?.photo} label={profile?.username} size={64} />
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFile}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={caricandoFoto}
            >
              {caricandoFoto ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {profile?.photo ? t("profile.changePhoto") : t("profile.addPhoto")}
            </Button>
            {profile?.photo ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRimuoviFoto}
                disabled={caricandoFoto}
                className="text-expense hover:bg-expense-soft"
              >
                <Trash2 className="h-3.5 w-3.5" /> {t("common.delete")}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="username">{t("profile.name")}</Label>
          <div className="flex gap-2">
            <Input
              id="username"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder={t("profile.namePlaceholder")}
              maxLength={USERNAME_MAX}
              autoComplete="nickname"
            />
            <Button
              onClick={handleSalva}
              disabled={salvando || invariato}
              size="default"
            >
              {salvando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {t("common.save")}
            </Button>
          </div>
          {problemaLive ? (
            <p className="text-xs text-expense">
              {t(`profile.err.${problemaLive}`)}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t("profile.nameHint", { max: String(USERNAME_MAX) })}
            </p>
          )}
        </div>

        <p className="rounded-xl bg-secondary/60 px-3 py-2 text-xs text-muted-foreground leading-relaxed">
          {t("profile.privacyNote")}
        </p>
      </CardContent>
    </Card>
  );
}
