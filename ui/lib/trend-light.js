/**
 * Trend-Ampel („Ampel“, seit 25.12.2026, Vorgabe David) — reine Logik plus SVG. Fünf Zustände für den Trend über einige Wochen:
 *
 *   up        grüner Kreis          SMA20 über SMA50, SMA50 steigt
 *   up_risk   grünes Dreieck unten  dasselbe, aber Kurs unter der SMA50 oder unter der fallenden SMA20
 *   side      grauer Kreis          alles andere: Linie flach oder Linien widersprechen sich
 *   down_turn rotes Dreieck oben    Abwärtstrend, aber Kurs über der SMA50 oder über der steigenden SMA20
 *   down      roter Kreis           SMA20 unter SMA50, SMA50 fällt
 *
 * „Steigt/fällt“ = Änderung der SMA50 über 10 Handelstage ab ±0,8 %, SMA20 über 5 Handelstage. `fresh` (lila Rand) = in den letzten
 * 4 Handelstagen galt noch ein anderer Zustand. Schneller als der 200er-Trend (`trend200.js`), kann ihm also widersprechen.
 * Quelle: Tageskerzen, ab dem letzten Kerzentag die täglichen TV-Werte (`tv_data.sma_hist`, Spalte 6 = Schlusskurs, ältere Zeilen über `snapshot`).
 * Rückblick `tools/backtest/trend-light.mjs`: Dreiecke kündigen den Farbwechsel der Ampel an, aber keine bessere oder schlechtere Rendite.
 * **Reine Anzeige**, zählt nicht in Score, ME, Rotation oder Alarmen.
 */
export const TL = { slope: 10, minSlope: 5, fast: 5, band: 0.8, fresh: 4, barDays: 10 };
export const TL_STATE = {
  up:        { rank: 5, color: '--pos',   shape: 'dot',  label: 'Aufwärtstrend',                      text: 'SMA20 über SMA50, die SMA50 steigt.' },
  up_risk:   { rank: 4, color: '--pos',   shape: 'down', label: 'Aufwärtstrend, droht zu kippen',     text: '' },
  side:      { rank: 3, color: '--muted', shape: 'dot',  label: 'Seitwärts',                          text: '' },
  down_turn: { rank: 2, color: '--neg',   shape: 'up',   label: 'Abwärtstrend, könnte nach oben drehen', text: '' },
  down:      { rank: 1, color: '--neg',   shape: 'dot',  label: 'Abwärtstrend',                       text: 'SMA20 unter SMA50, die SMA50 fällt.' },
};
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const r5 = (v) => Number(v.toPrecision(5));

/** Zustand am Tag i der Reihe [{c, s20, s50}] (älteste zuerst) oder null. `band` = Schwelle der SMA50-Steigung (Indizes ruhiger, `market-trend.js`). */
export function lightAt(p, i = p.length - 1, band = TL.band) {
  const x = p[i], k = Math.min(TL.slope, i);
  if (!x || !num(x.c) || !num(x.s20) || !num(x.s50) || k < TL.minSlope || !num(p[i - k].s50) || !num(p[i - TL.fast].s20)) return null;
  const d50 = ((x.s50 / p[i - k].s50) ** (TL.slope / k) - 1) * 100, d20 = (x.s20 / p[i - TL.fast].s20 - 1) * 100;
  const up = x.s20 > x.s50 && d50 > band, down = x.s20 < x.s50 && d50 < -band;
  const key = up ? (x.c < x.s50 || (x.c < x.s20 && d20 < 0) ? 'up_risk' : 'up')
    : down ? (x.c > x.s50 || (x.c > x.s20 && d20 > 0) ? 'down_turn' : 'down') : 'side';
  return { key, d50, d20, above50: x.c > x.s50 };
}

/** Schlusskurse mit SMA20/SMA50 je Tag; Fenster rollierend, vor dem 50. Tag ohne SMA50. */
export function pointsOf(closes, days = []) {
  let a = 0, b = 0;
  return closes.map((c, i) => {
    a += c - (i >= 20 ? closes[i - 20] : 0); b += c - (i >= 50 ? closes[i - 50] : 0);
    return { day: days[i] ?? null, c, s20: i >= 19 ? a / 20 : null, s50: i >= 49 ? b / 50 : null };
  });
}
/** Tagesreihe [{day, c, s20, s50}], älteste zuerst; auch für Trenddauer und SMA20-Steigung (`trend-span.js`). */
export function trendSeries(c, tv, now) {
  const rows = (Array.isArray(tv.sma_hist) ? tv.sma_hist : []).filter((r) => num(r?.[1]) && num(r[2])), snap = Array.isArray(tv.snapshot) ? tv.snapshot : [];
  const close = num(tv.close) ?? num(tv.close_1m);
  // Schlusskurs älterer Zeilen über gleiche SMA-Werte im Schnappschuss: der Tag allein passt an Wochenenden und Feiertagen nicht.
  const hit = (r) => num(snap.find((s) => num(s?.sma20) && num(s.sma50) && r5(s.sma20) === r[1] && r5(s.sma50) === r[2])?.close);
  const live = rows.map((r, i) => ({ day: r[0], c: i ? num(r[5]) ?? hit(r) : close, s20: r[1], s50: r[2] })).reverse();
  const o = (c.swing_analysis?.ohlc ?? []).filter?.((b) => num(b?.c)) ?? [];
  if (o.length < 50) return live;
  const last = String(o[o.length - 1].date).slice(0, 10), ratio = close ? close / o[o.length - 1].c : 1;
  // Zu alte Kerzen oder andere Einheit (Pence gegen Pfund): nur die TV-Werte.
  if ((now - Date.parse(`${last}T00:00:00Z`)) / 864e5 > TL.barDays || ratio < 0.6 || ratio > 1.6) return live;
  const bars = pointsOf(o.map((b) => b.c), o.map((b) => String(b.date).slice(0, 10))), newer = live.filter((p) => p.day >= last);
  return newer.length ? [...bars.filter((p) => p.day < newer[0].day), ...newer] : bars;
}

const cache = new WeakMap();
/** { key, fresh, since, prev, d50, d20, above50 } oder null. `since` = Handelstage seit dem Wechsel (0 = am letzten Handelstag). */
export function trendLight(c, now = Date.now()) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === tv && hit.sw === c.swing_analysis) return hit.r;
  const p = trendSeries(c, tv, now), n = p.length - 1, cur = lightAt(p, n);
  let r = null;
  if (cur) {
    r = { ...cur, fresh: false, since: null, prev: null };
    for (let k = 1; k <= TL.fresh && n - k >= 0; k++) {
      const b = lightAt(p, n - k);
      if (b && b.key !== cur.key) { Object.assign(r, { fresh: true, since: k - 1, prev: b.key }); break; }
    }
  }
  cache.set(c, { tv, sw: c.swing_analysis, r });
  return r;
}
/** Sortierwert: grün zuerst, je Zustand die frisch gewechselten vorn. */
export function trendLightSort(c) {
  const t = trendLight(c);
  return t ? TL_STATE[t.key].rank * 10 + (t.fresh ? 1 : 0) : null;
}

/** Zeilen für Tooltip und Detail-Sheet: Zustand, Grund, Wechsel. */
export function trendLightText(t) {
  const s = TL_STATE[t.key], pc = `${t.d50 < 0 ? '−' : '+'}${Math.abs(t.d50).toFixed(1).replace('.', ',')} %`;
  const why = { up_risk: t.above50 ? 'Der Kurs steht unter der fallenden SMA20.' : 'Der Kurs steht unter der SMA50.',
    down_turn: t.above50 ? 'Der Kurs steht über der SMA50.' : 'Der Kurs steht über der steigenden SMA20.',
    side: Math.abs(t.d50) <= TL.band ? 'Die SMA50 läuft flach.' : 'SMA20 und SMA50 zeigen in verschiedene Richtungen.' }[t.key] ?? s.text;
  return [s.label, `${why} SMA50 ${pc} in ${TL.slope} Handelstagen.`,
    ...(t.fresh ? [`Neu ${t.since ? `seit ${t.since} Handelstag${t.since > 1 ? 'en' : ''}` : 'am letzten Handelstag'}, vorher: ${TL_STATE[t.prev].label}.`] : [])];
}
const SHAPE = { dot: '<circle cx="12" cy="12" r="7"/>', up: '<path d="M12 5 19.5 18.5H4.5Z"/>', down: '<path d="M12 19 4.5 5.5H19.5Z"/>' };
/** Zeichen der Ampel; lila Rand = frisch gewechselt. */
export function trendLightSVG(t) {
  const s = TL_STATE[t.key];
  return `<svg class="tl${t.fresh ? ' is-fresh' : ''}" style="--tl-c:var(${s.color})" viewBox="0 0 24 24" aria-hidden="true">${t.fresh ? `<g class="tl__ring">${SHAPE[s.shape]}</g><g class="tl__gap">${SHAPE[s.shape]}</g>` : ''}<g class="tl__fill">${SHAPE[s.shape]}</g></svg>`;
}
