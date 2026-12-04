"use client";

// =============================================================================
// Impostazioni — l'elenco (titolo, profilo, ricerca, sezioni).
// =============================================================================
// Ogni voce porta su una PAGINA SUA, con un indirizzo suo. Sul telefono e sul
// tablet l'elenco lascia il posto alla pagina.
//
// ⚠️ La prima versione (13 agosto) teneva tutto su `/settings` cambiando una
// query, e da `lg:` in su affiancava elenco e contenuto. Bocciata: «voglio che
// quando clicchi si apra una nuova pagina», esplicitamente «né su iPhone né
// su iPad». Il 4 dicembre l'utente l'ha chiesta invece SUL COMPUTER, solo se
// lo schermo è grande: la pagina si apre accanto all'elenco, sempre con un
// indirizzo suo. Lo decide il layout (`settings/layout.tsx`), qui solo la
// voce aperta evidenziata.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Search, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@/components/ui/input";
import { SETTINGS_SECTIONS } from "@/components/settings/sections";
import { Avatar } from "@/components/profile/avatar";
import { useMyProfile } from "@/lib/profile/use-profile";
import { isLocalOnly } from "@/lib/storage/mode";
import { isDesktop } from "@/lib/native";
import { searchSettings, type SearchableEntry } from "@/lib/settings/search";
import { useT } from "@/lib/i18n/locale-context";

/** Dove porta una voce dell'elenco: la sua pagina, o altrove se ha un `href`. */
function hrefOf(s: (typeof SETTINGS_SECTIONS)[number]): string {
  return s.href ?? `/settings/${s.id}`;
}

export function SettingsIndex() {
  const t = useT();
  // La sezione aperta accanto (computer, schermo grande): `/settings/legale/privacy` → `legale`.
  const aperta = usePathname().split("/").filter(Boolean)[1] ?? null;
  const [query, setQuery] = React.useState("");
  // Dopo il montaggio: la pagina è pre-renderizzata statica, e leggere la
  // piattaforma nel render darebbe un hydration mismatch.
  const [desktop, setDesktop] = React.useState(false);
  const [localOnly, setLocalOnly] = React.useState(false);
  React.useEffect(() => {
    setDesktop(isDesktop());
    setLocalOnly(isLocalOnly());
  }, []);
  const sections = React.useMemo(
    () =>
      SETTINGS_SECTIONS.filter(
        (s) =>
          (!desktop || (!s.phoneOnly && !(s.needsAccountOnDesktop && localOnly)))
      ),
    [desktop, localOnly]
  );

  const voci = React.useMemo<SearchableEntry[]>(
    () =>
      sections.flatMap((s) => [
        {
          sectionId: s.id,
          title: t(s.titleKey),
          sectionTitle: t(s.titleKey),
          description: t(s.descKey),
          keywords: s.items.flatMap((i) => i.keywords),
        },
        // Ogni singola impostazione è cercabile, non solo il nome della
        // sezione: «valuta» sta dentro «Aspetto» e nessuno lo indovina.
        ...s.items.map((i) => ({
          sectionId: s.id,
          title: t(i.titleKey),
          sectionTitle: t(s.titleKey),
          keywords: i.keywords,
        })),
      ]),
    [t, sections]
  );

  const risultati = React.useMemo(
    () => searchSettings(voci, query),
    [voci, query]
  );
  const inRicerca = query.trim().length > 0;
  const hrefById = React.useMemo(
    () => new Map(SETTINGS_SECTIONS.map((s) => [s.id, hrefOf(s)])),
    []
  );

  return (
    <div>
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {/* Il profilo in cima, come la scheda con la propria faccia nelle
          impostazioni di iOS. Sparisce mentre si cerca: fra i risultati
          sarebbe solo rumore. */}
      {!inRicerca ? <ProfileHeader /> : null}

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
        risultati.length === 0 ? (
          <p className="max-w-2xl rounded-2xl border border-border/60 bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            {t("settings.searchEmpty", { q: query.trim() })}
          </p>
        ) : (
          <ul className="max-w-2xl overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft divide-y divide-border/50">
            {risultati.map((r, i) => (
              <li key={`${r.sectionId}-${r.title}-${i}`}>
                <Link
                  href={hrefById.get(r.sectionId) ?? "/settings"}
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
        )
      ) : (
        <nav className="max-w-2xl">
          <ul className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft divide-y divide-border/50">
            {sections.map((s) => {
              const Icon = s.icon;
              return (
                <li key={s.id}>
                  <Link
                    href={hrefOf(s)}
                    aria-current={aperta === s.id ? "page" : undefined}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/50 aria-[current=page]:bg-secondary"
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
      )}
    </div>
  );
}

function ProfileHeader() {
  const t = useT();
  // Il profilo arriva da una cache condivisa: senza, cambiare la foto dentro la
  // pagina Profilo non si vedeva qui finché non si ricaricava l'app.
  const { profile } = useMyProfile();
  const [locale, setLocale] = React.useState(false);
  React.useEffect(() => setLocale(isLocalOnly()), []);

  // Senza account non c'è nessun gruppo condiviso e quindi nessuno a cui
  // farsi riconoscere.
  if (locale) return null;

  // Il profilo non c'è ancora (primo avvio dopo l'accesso, niente copia sul
  // telefono): la sagoma, invece di «non hai messo né nome né foto», che
  // sarebbe falso.
  if (!profile) {
    return (
      <div
        className="mb-4 flex max-w-2xl items-center gap-4 rounded-2xl border border-border/60 bg-card px-4 py-4 shadow-soft"
        aria-busy="true"
      >
        <div className="skeleton h-14 w-14 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="skeleton h-4 w-32 max-w-full" />
          <div className="skeleton h-3 w-44 max-w-full" />
        </div>
      </div>
    );
  }

  return (
    <Link
      href="/settings/profilo"
      className="mb-4 flex max-w-2xl items-center gap-4 rounded-2xl border border-border/60 bg-card px-4 py-4 shadow-soft transition-colors hover:bg-secondary/40"
    >
      <Avatar photo={profile?.photo} size={56} />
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
