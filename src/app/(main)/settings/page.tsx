"use client";

// =============================================================================
// Impostazioni — indice a sinistra, sezione a destra.
// =============================================================================
// Su telefono si comporta come le impostazioni di iOS: prima l'elenco, poi la
// sezione, con la freccia per tornare indietro. Su schermo grande le due cose
// stanno affiancate, perché lo spazio c'è e saltare avanti e indietro fra due
// schermate su un monitor è solo fastidio.
//
// ⚠️ La sezione aperta sta nella QUERY (`?s=aspetto`), non in uno stato React.
// Serve al tasto Indietro — di sistema, e sul telefono anche lo scorrimento
// dal bordo: con uno stato interno «indietro» uscirebbe dalle impostazioni
// invece di tornare all'elenco, che è la cosa che fa imprecare.

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SETTINGS_SECTIONS } from "@/components/settings/sections";
import { Avatar } from "@/components/profile/avatar";
import { loadMyProfile, type MyProfile } from "@/lib/profile/store";
import { isLocalOnly } from "@/lib/storage/mode";
import { searchSettings, type SearchableEntry } from "@/lib/settings/search";
import { useT } from "@/lib/i18n/locale-context";

const DEFAULT_SECTION = SETTINGS_SECTIONS[0]!.id;

export default function SettingsPage() {
  // `useSearchParams` obbliga a un confine Suspense nelle pagine esportate
  // staticamente (build nativa): senza, la build fallisce.
  return (
    <React.Suspense fallback={null}>
      <SettingsShell />
    </React.Suspense>
  );
}

function SettingsShell() {
  const t = useT();
  const params = useSearchParams();
  const [query, setQuery] = React.useState("");

  const richiesta = params.get("s");
  const sezioneAperta =
    SETTINGS_SECTIONS.find((s) => s.id === richiesta) ?? null;
  // Su schermo grande il pannello di destra non è mai vuoto: senza una scelta
  // si apre la prima sezione.
  const sezioneDesktop =
    sezioneAperta ??
    SETTINGS_SECTIONS.find((s) => s.id === DEFAULT_SECTION)!;

  // Ogni singola impostazione è cercabile, non solo il nome della sezione:
  // «valuta» sta dentro «Aspetto», e nessuno lo indovina.
  const voci = React.useMemo<SearchableEntry[]>(
    () =>
      SETTINGS_SECTIONS.flatMap((s) => [
        {
          sectionId: s.id,
          title: t(s.titleKey),
          sectionTitle: t(s.titleKey),
          description: t(s.descKey),
          keywords: s.items.flatMap((i) => i.keywords),
        },
        ...s.items.map((i) => ({
          sectionId: s.id,
          title: t(i.titleKey),
          sectionTitle: t(s.titleKey),
          keywords: i.keywords,
        })),
      ]),
    [t]
  );

  const risultati = React.useMemo(
    () => searchSettings(voci, query),
    [voci, query]
  );
  const inRicerca = query.trim().length > 0;

  return (
    <div>
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {/* Il profilo sta in cima, come la scheda con la propria faccia nelle
          impostazioni di iOS: è l'unica voce che parla di CHI sei invece che di
          come funziona l'app. Sparisce quando si sta cercando — in mezzo ai
          risultati sarebbe solo rumore. */}
      {!inRicerca ? <ProfileHeader /> : null}

      {/* La lente. Sta sopra tutto e su telefono prende tutta la larghezza:
          è la via più corta verso qualunque impostazione. */}
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("settings.searchPlaceholder")}
          className="pl-9 pr-9"
          // ⚠️ `text` e non `search`: Safari e Chrome disegnano una loro ✕
          // dentro i campi `search`, e accanto alla nostra farebbero due
          // bottoni identici a un millimetro di distanza.
          type="text"
          aria-label={t("settings.searchPlaceholder")}
        />
        {inRicerca ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
            aria-label={t("common.cancel")}
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {inRicerca ? (
        <SearchResults
          risultati={risultati}
          onPick={() => setQuery("")}
          emptyText={t("settings.searchEmpty", { q: query.trim() })}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(260px,340px)_1fr] lg:items-start">
          {/* ELENCO — su telefono sparisce quando una sezione è aperta. */}
          <nav className={sezioneAperta ? "hidden lg:block" : "block"}>
            <ul className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft divide-y divide-border/50">
              {SETTINGS_SECTIONS.map((s) => {
                const attiva = sezioneDesktop.id === s.id;
                const Icon = s.icon;
                return (
                  <li key={s.id}>
                    <Link
                      href={`/settings?s=${s.id}`}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/50 ${
                        attiva ? "lg:bg-secondary/60" : ""
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {t(s.titleKey)}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {t(s.descKey)}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* SEZIONE — su telefono solo quando è stata scelta. */}
          <div className={sezioneAperta ? "block" : "hidden lg:block"}>
            {sezioneAperta ? (
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="mb-2 -ml-2 lg:hidden"
              >
                <Link href="/settings">
                  <ChevronLeft className="h-4 w-4" /> {t("settings.title")}
                </Link>
              </Button>
            ) : null}
            <h2 className="mb-3 text-lg font-semibold">
              {t(sezioneDesktop.titleKey)}
            </h2>
            <div className="grid gap-4 max-w-2xl">
              <sezioneDesktop.Body />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileHeader() {
  const t = useT();
  const [profile, setProfile] = React.useState<MyProfile | null>(null);
  const [locale, setLocale] = React.useState(false);

  React.useEffect(() => {
    setLocale(isLocalOnly());
    let vivo = true;
    (async () => {
      try {
        const p = await loadMyProfile();
        if (vivo) setProfile(p);
      } catch {
        // Senza rete resta il cerchio con le iniziali: la riga porta comunque
        // alla schermata del profilo, che è tutto ciò che deve fare.
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // Senza account non c'è nessun gruppo condiviso e quindi nessuno a cui
  // farsi riconoscere.
  if (locale) return null;

  return (
    <Link
      href="/settings?s=profilo"
      className="mb-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card px-4 py-4 shadow-soft transition-colors hover:bg-secondary/40"
    >
      <Avatar photo={profile?.photo} label={profile?.username} size={56} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">
          {profile?.username ?? t("profile.noName")}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {profile?.username ? t("profile.editHint") : t("profile.setupHint")}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function SearchResults({
  risultati,
  onPick,
  emptyText,
}: {
  risultati: ReturnType<typeof searchSettings>;
  onPick: () => void;
  emptyText: string;
}) {
  if (risultati.length === 0) {
    return (
      <p className="rounded-2xl border border-border/60 bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }
  return (
    <ul className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft divide-y divide-border/50 max-w-2xl">
      {risultati.map((r, i) => (
        <li key={`${r.sectionId}-${r.title}-${i}`}>
          <Link
            href={`/settings?s=${r.sectionId}`}
            onClick={onPick}
            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {r.title}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {r.sectionTitle}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
