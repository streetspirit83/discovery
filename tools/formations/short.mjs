/**
 * Leerverkaufsbestand der US-Aktien (FINRA, kostenlos, zweimal im Monat, rund 9 Handelstage nach dem Stichtag) → Rang unter den großen US-Aktien.
 * Rang wie im Rückblick (tools/backtest/shorts): Bestand ÷ mittlerer Tagesumsatz, verglichen mit den 2.400 größten Hauptlistings von NASDAQ und NYSE.
 */
/** FINRA schreibt Aktienklassen ohne Trenner (BRKB), TradingView mit Punkt (BRK.B). */
export const keyOf = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Mögliche Stichtage, neueste zuerst: letzter Werktag bis zum 15. und bis zum Monatsende, je mit drei Tagen Reserve für Feiertage. */
export function settlementDays(now = new Date()) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), out = [];
  for (let k = 0; k < 3; k++) for (const end of [Date.UTC(y, m - k + 1, 0), Date.UTC(y, m - k, 15)]) {
    let n = 0; for (let d = new Date(end); n < 4; d = new Date(+d - 864e5)) if (d.getUTCDay() % 6) { n++; if (d < now) out.push(d.toISOString().slice(0, 10)); }
  }
  return out;
}
/** CSV mit „|“, Werte mit oder ohne Anführungszeichen → Map(Symbol → Tage zur Eindeckung). */
export function parseShort(text) {
  const cell = (s) => s.replace(/^"|"\s*$/g, ''), [head, ...rows] = String(text).trim().split(/\r?\n/), h = head.split('|').map(cell), I = (n) => h.indexOf(n);
  const s = I('symbolCode'), q = I('currentShortPositionQuantity'), v = I('averageDailyVolumeQuantity'), out = new Map(); if (s < 0 || q < 0 || v < 0) return out;
  for (const r of rows) { const x = r.split('|').map(cell); if (Number(x[v]) > 1e4 && x[q] !== '' && !out.has(keyOf(x[s]))) out.set(keyOf(x[s]), Number(x[q]) / Number(x[v])); }
  return out;
}
/** Rang jedes Symbols gegen die Vergleichsliste. */
export function rankShort(dtc, ref, date) {
  const g = ref.map((s) => dtc.get(keyOf(s))).filter((v) => v != null).sort((a, b) => a - b); if (g.length < 1000) return new Map();
  const below = (v) => { let a = 0, b = g.length; while (a < b) { const m = (a + b) >> 1; if (g[m] < v) a = m + 1; else b = m; } return a; };
  return new Map([...dtc].map(([k, v]) => [k, { pct: Math.round((100 * below(v)) / g.length), dtc: Number(v.toFixed(1)), date }]));
}
export async function loadShort({ now = new Date(), get = fetch } = {}) {
  const r = await get('https://scanner.tradingview.com/america/scan', { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify({ columns: ['name', 'exchange'], filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }], sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 2400] }), signal: AbortSignal.timeout(20000) });
  const ref = (await r.json()).data.filter((x) => /NASDAQ|NYSE/.test(x.d[1])).map((x) => x.d[0]);
  for (const day of settlementDays(now)) {
    const f = await get(`https://cdn.finra.org/equity/otcmarket/biweekly/shrt${day.replace(/-/g, '')}.csv`, { signal: AbortSignal.timeout(30000) });
    if (!f.ok) { await f.body?.cancel?.(); continue; }
    const m = rankShort(parseShort(await f.text()), ref, day); if (m.size) return m;
  }
  return new Map();
}
