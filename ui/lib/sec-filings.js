/**
 * SEC-Pflichtmeldungen (8-K, 6-K) – reine Logik, ohne Netz.
 *
 * Quelle: SEC EDGAR, kostenlos und ohne Schlüssel (seit 19.12.2026 im Monitor-Lauf,
 * Vorschlag aus Jonas' Quellen-Radar). Abgerufen wird in der GitHub Action
 * (`tools/monitor-report/sec.mjs`), weil data.sec.gov kein CORS sendet:
 *   - Ticker → CIK:  https://www.sec.gov/files/company_tickers.json
 *                    {"0":{"cik_str":320193,"ticker":"AAPL","title":"Apple Inc."},…}
 *   - Meldungen:     https://data.sec.gov/submissions/CIK##########.json
 *                    filings.recent = Spalten-Arrays: accessionNumber, filingDate,
 *                    acceptanceDateTime, form, items ("2.02,9.01"), primaryDocument, …
 *                    (live geprüft am 19.12.2026 mit AAPL)
 * Regeln der SEC: User-Agent mit Kontakt Pflicht (sonst 403), höchstens 10 Abrufe/s.
 * Nur US-Emittenten mit SEC-Meldepflicht; ausländische Firmen melden 6-K ohne Items.
 */

/** 8-K-Items mit deutscher Kurzbeschreibung. tone: key = wichtig, neg = Warnzeichen. */
export const SEC_ITEMS = {
  '1.01': { label: 'Wesentlicher Vertrag', tone: 'key' },
  '1.02': { label: 'Wesentlicher Vertrag beendet', tone: 'neg' },
  '1.03': { label: 'Insolvenz', tone: 'neg' },
  '1.04': { label: 'Bergbau-Sicherheit', tone: null },
  '1.05': { label: 'Cybersicherheitsvorfall', tone: 'neg' },
  '2.01': { label: 'Kauf oder Verkauf von Vermögen', tone: 'key' },
  '2.02': { label: 'Geschäftszahlen', tone: 'key' },
  '2.03': { label: 'Neue Verbindlichkeit', tone: null },
  '2.04': { label: 'Fälligstellung von Schulden', tone: 'neg' },
  '2.05': { label: 'Restrukturierung', tone: 'neg' },
  '2.06': { label: 'Wertminderung', tone: 'neg' },
  '3.01': { label: 'Börsennotiz gefährdet', tone: 'neg' },
  '3.02': { label: 'Aktien ohne Registrierung ausgegeben', tone: null },
  '3.03': { label: 'Rechte der Aktionäre geändert', tone: null },
  '4.01': { label: 'Prüferwechsel', tone: 'neg' },
  '4.02': { label: 'Frühere Abschlüsse nicht verlässlich', tone: 'neg' },
  '5.01': { label: 'Kontrollwechsel', tone: 'key' },
  '5.02': { label: 'Wechsel in Vorstand oder Aufsichtsrat', tone: null },
  '5.03': { label: 'Satzung geändert', tone: null },
  '5.05': { label: 'Ethikkodex geändert', tone: null },
  '5.07': { label: 'Abstimmung der Hauptversammlung', tone: null },
  '5.08': { label: 'Aktionärsvorschläge', tone: null },
  '7.01': { label: 'Präsentation / Reg FD', tone: null },
  '8.01': { label: 'Sonstige Ereignisse', tone: null },
  '9.01': { label: 'Anlagen', tone: null },
};

export const SEC_FORMS = new Set(['8-K', '8-K/A', '6-K', '6-K/A']);
export const SEC_US_EXCHANGES = new Set(['NASDAQ', 'NYSE', 'AMEX', 'NYSE ARCA', 'NYSEARCA', 'BATS', 'CBOE']);

/** TradingView schreibt Aktiengattungen mit Punkt (BRK.B), die SEC mit Bindestrich (BRK-B). */
export const secTicker = (symbol) => String(symbol ?? '').toUpperCase().replace(/\./g, '-');

/** company_tickers.json → Map TICKER → CIK (10 Stellen). */
export function cikMap(tickersJson) {
  const m = new Map();
  for (const r of Object.values(tickersJson ?? {})) {
    if (!r?.ticker || r.cik_str == null) continue;
    const t = String(r.ticker).toUpperCase();
    if (!m.has(t)) m.set(t, String(r.cik_str).padStart(10, '0'));
  }
  return m;
}

export const secDocUrl = (cik, accession, doc) =>
  `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${String(accession).replace(/-/g, '')}/${doc ?? ''}`;

/**
 * Meldungen aus einer submissions-Antwort, neueste zuerst.
 * since = ISO-Datum (JJJJ-MM-TT), ältere fallen weg; max = höchstens so viele.
 */
export function filingsFrom(sub, { since = null, max = 8 } = {}) {
  const r = sub?.filings?.recent;
  if (!r?.form) return [];
  const cik = String(sub.cik ?? '').padStart(10, '0');
  const out = [];
  for (let i = 0; i < r.form.length && out.length < max; i++) {
    const form = r.form[i];
    if (!SEC_FORMS.has(form)) continue;
    const date = r.filingDate?.[i] ?? null;
    if (since && date && date < since) break;          // die Liste ist absteigend sortiert
    const items = String(r.items?.[i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    out.push({
      form, date,
      at: r.acceptanceDateTime?.[i] ?? null,
      items,
      url: secDocUrl(cik, r.accessionNumber?.[i], r.primaryDocument?.[i]),
    });
  }
  return out;
}

/** Deutsche Zusammenfassung einer Meldung: Items ohne „Anlagen“, sonst die Form. */
export function filingLabel(f) {
  const its = (f?.items ?? []).filter((i) => i !== '9.01').map((i) => SEC_ITEMS[i]?.label ?? `Item ${i}`);
  if (its.length) return its.join(' · ');
  return String(f?.form ?? '').startsWith('6-K') ? 'Meldung ausländischer Emittent (6-K)' : 'Meldung ohne Angabe';
}

/** Gewichtigster Ton einer Meldung: neg vor key vor null. */
export function filingTone(f) {
  const tones = (f?.items ?? []).map((i) => SEC_ITEMS[i]?.tone);
  return tones.includes('neg') ? 'neg' : tones.includes('key') ? 'key' : null;
}
