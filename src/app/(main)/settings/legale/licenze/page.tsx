"use client";

// Gli avvisi delle licenze open source (MIT, Apache, OFL…), che chi distribuisce
// l'app deve portare con sé. Il testo lo genera `scripts/build-licenses.mjs` in
// `public/licenses.txt`: è nel pacchetto dell'app, quindi si legge anche
// offline.

import * as React from "react";
import { BackToSettings } from "@/components/settings/section-page";
import { useT } from "@/lib/i18n/locale-context";

export default function Page() {
  const t = useT();
  const [text, setText] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    fetch("/licenses.txt")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then(setText)
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className="max-w-2xl">
      <BackToSettings href="/settings/legale" />
      <h1 className="text-2xl font-semibold tracking-tight">{t("settings.licenses")}</h1>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">{t("settings.licensesIntro")}</p>
      {failed ? (
        <p className="text-sm text-muted-foreground">{t("settings.licensesError")}</p>
      ) : (
        <pre
          aria-busy={text === null}
          className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-muted-foreground"
        >
          {text}
        </pre>
      )}
    </div>
  );
}
