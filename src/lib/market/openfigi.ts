import "server-only";

// OpenFIGI (https://www.openfigi.com/api) — mappatura ISIN → anagrafica per
// GLI STRUMENTI CHE NESSUN'ALTRA FONTE GRATUITA INDICIZZA: obbligazioni e
// certificati (EuroTLX/SeDeX/MOT). Keyless (25 richieste/min, ampiamente
// sufficienti: si chiama solo quando TD+EODHD+justETF non trovano l'ISIN) e
// RAGGIUNGIBILE dagli IP Vercel (verificato in produzione, Fase 1b).
// Non fornisce prezzi: serve a IDENTIFICARE il titolo (nome/tipo) così
// l'utente può comunque aggiungerlo e gestirlo col prezzo manuale.
const FIGI_URL = "https://api.openfigi.com/v3/mapping";

/** Voce della risposta /v3/mapping (solo i campi che leggiamo). */
interface FigiInstrument {
  name?: string | null;
  ticker?: string | null;
  exchCode?: string | null;
  marketSector?: string | null; // "Equity" | "Corp" | "Govt" | ...
  securityType?: string | null;
  securityType2?: string | null;
}

export interface FigiIdentity {
  name: string;
  ticker: string | null;
  exchCode: string | null;
  /** Tipo normalizzato per la UI: "BOND" per Corp/Govt (obbligazioni e
   *  certificati emessi come note), sennò il securityType di FIGI. */
  type: string | null;
}

/** Prefissi ISIN dell'area euro: per obbligazioni/certificati senza fonte
 *  prezzo assumiamo EUR come valuta di quotazione (le emissioni retail
 *  quotate su EuroTLX/SeDeX/MOT sono in EUR nella quasi totalità; l'utente
 *  può comunque correggere il prezzo/cambio a mano). */
const EURO_PREFIXES = new Set([
  "IT", "DE", "FR", "ES", "NL", "BE", "AT", "PT", "FI", "IE", "LU", "GR",
  "SI", "SK", "LT", "LV", "EE", "MT", "CY", "HR", "XS",
]);

export function guessCurrencyFromIsin(isin: string): string | null {
  return EURO_PREFIXES.has(isin.slice(0, 2).toUpperCase()) ? "EUR" : null;
}

/** Identifica un ISIN via OpenFIGI. `null` se sconosciuto/irraggiungibile. */
export async function figiByIsin(isin: string): Promise<FigiIdentity | null> {
  try {
    const res = await fetch(FIGI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([{ idType: "ID_ISIN", idValue: isin.trim().toUpperCase() }]),
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const data: FigiInstrument[] = Array.isArray(json) ? json[0]?.data ?? [] : [];
    const hit = data.find((d) => d?.name) ?? data[0];
    if (!hit?.name) return null;
    const sector = String(hit.marketSector ?? "").toLowerCase();
    const type =
      sector === "corp" || sector === "govt"
        ? "BOND"
        : hit.securityType2 ?? hit.securityType ?? null;
    return {
      name: String(hit.name),
      ticker: hit.ticker ?? null,
      exchCode: hit.exchCode ?? null,
      type,
    };
  } catch {
    return null;
  }
}
