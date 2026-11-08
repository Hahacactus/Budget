import * as React from "react";

// iPhone Pro con l'isola, disegnato in CSS (landing.css) attorno alle schermate
// vere dell'app. `active`: con più schermate, quella che si vede.
export function IPhone({
  shots,
  alt,
  active = 0,
  width,
  eager = false,
}: {
  shots: readonly string[];
  alt: string;
  active?: number;
  /** Larghezza CSS del telefono, anche con clamp(). */
  width: string;
  eager?: boolean;
}) {
  return (
    <div className="bb-phone" style={{ "--w": width } as React.CSSProperties}>
      <span className="bb-key bb-key-l" style={{ top: "25em", height: "9em" }} />
      <span className="bb-key bb-key-l" style={{ top: "39em", height: "16em" }} />
      <span className="bb-key bb-key-l" style={{ top: "58em", height: "16em" }} />
      <span className="bb-key bb-key-r" style={{ top: "42em", height: "26em" }} />
      <span className="bb-key bb-key-r" style={{ top: "128em", height: "14em" }} />
      <div className="bb-rim">
        <div className="bb-bezel">
          <div className="bb-screen">
            {shots.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt={i === active ? alt : ""}
                width={880}
                height={1912}
                loading={eager && i === 0 ? "eager" : "lazy"}
                style={{ opacity: i === active ? 1 : 0 }}
              />
            ))}
            <div className="bb-status" aria-hidden>
              <span>9:41</span>
              <StatusIcons />
            </div>
            <div className="bb-island" aria-hidden />
            <div className="bb-home" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusIcons() {
  return (
    <svg viewBox="0 0 66 12" fill="currentColor">
      {/* Campo */}
      <rect x="0" y="8" width="3" height="4" rx=".8" />
      <rect x="4.6" y="5.6" width="3" height="6.4" rx=".8" />
      <rect x="9.2" y="3" width="3" height="9" rx=".8" />
      <rect x="13.8" y="0.4" width="3" height="11.6" rx=".8" />
      {/* Wi-Fi */}
      <path d="M30 2.6c2.4 0 4.6.9 6.3 2.5l1.2-1.3A10.8 10.8 0 0 0 30 .8a10.8 10.8 0 0 0-7.5 3l1.2 1.3A9 9 0 0 1 30 2.6Zm0 4c1.3 0 2.5.5 3.5 1.3l1.2-1.3A7 7 0 0 0 30 4.8a7 7 0 0 0-4.7 1.8l1.2 1.3c1-.8 2.2-1.3 3.5-1.3Zm0 1.9c-.8 0-1.5.3-2.1.8l2.1 2.3 2.1-2.3c-.6-.5-1.3-.8-2.1-.8Z" />
      {/* Batteria */}
      <rect x="42.5" y="1" width="20" height="10" rx="3" fill="none" stroke="currentColor" strokeOpacity=".4" />
      <rect x="44" y="2.5" width="17" height="7" rx="1.8" />
      <path d="M64 4.2v3.6c.8-.3 1.4-1 1.4-1.8S64.800 4.500 64 4.200Z" fillOpacity=".5" />
    </svg>
  );
}
