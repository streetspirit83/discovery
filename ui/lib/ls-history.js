/**
 * LS-Tageshistorie (Lang & Schwarz `series=history`, EUR, ~2 Jahre) für den Vergleich.
 * Eine Proxy-Runde je Titel (plus ISIN-Suche, wenn keine Instrument-ID bekannt ist).
 * Nur im Speicher, je Titel einmal je Sitzung; Fehlschläge sind 2 min gesperrt.
 *
 * Eigene Datei: `eur-basis.js` hat dieselbe Abfrage, wird aber von `check-alerts`
 * (Netlify) mitgebündelt – Änderungen dort lösen einen Backend-Deploy aus.
 */

import { resolveInstrumentId } from './ls-intraday.js?v=20261026a';

const cache = new Map();   // key → {t, c} | {failedAt}
const FAIL_MS = 2 * 60 * 1000;
const keyOf = (c) => `${c.symbol}:${c.exchange ?? ''}`;
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Bereits geladene Reihe (oder null). */
export function cachedLsHistory(c) {
  const v = cache.get(keyOf(c));
  return v?.t ? v : null;
}

async function proxyJson(url, { backendUrl, secret }) {
  try {
    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
      body: JSON.stringify({ url, method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0' } }),
    });
    const w = await res.json();
    if (!w?.ok || w.status !== 200) return null;
    return JSON.parse(w.body);
  } catch {
    return null;
  }
}

/** → {t:[YYYY-MM-DD], c:[EUR]} oder null. */
export async function fetchLsHistory(c, auth) {
  const k = keyOf(c);
  const hit = cache.get(k);
  if (hit?.t) return hit;
  if (hit?.failedAt && Date.now() - hit.failedAt < FAIL_MS) return null;
  let out = null;
  try {
    const id = await resolveInstrumentId(c, auth);
    if (id != null) {
      const j = await proxyJson(`https://www.ls-tc.de/_rpc/json/instrument/chart/dataForInstrument?instrumentId=${encodeURIComponent(id)}&series=history`, auth);
      const pts = j?.series?.history?.data;
      if (Array.isArray(pts)) {
        const m = new Map();
        for (const p of pts) if (Array.isArray(p) && p[1] > 0) m.set(day(p[0]), +p[1]);
        const t = [...m.keys()].sort();
        if (t.length >= 15) out = { t, c: t.map((d) => m.get(d)) };
      }
    }
  } catch { out = null; }
  cache.set(k, out ?? { failedAt: Date.now() });
  return out;
}
