/**
 * Markttag-Ampel (seit 21.12.2026, Ziel 4 „Ist heute ein guter Einstiegstag?“) — reine Logik, kein DOM, kein Netz.
 *
 * Läuft vor der US-Eröffnung (`tools/market-day/run.mjs`, New York 8:45) und urteilt regelbasiert, ohne KI, aus
 * Daten, die ohnehin anfallen: Watchlist + Archiv (TV-Daten vom Bucket-Refresh), Leitindizes samt VIX und US-Futures
 * aus dem TV-Scanner, Momentum-Einstieg (ME) der Watchlist.
 *
 * Bausteine (Ampel v2 seit 21.12.2026 nach kritischer Prüfung; Punkte, Summe 100; fehlende werden auf die vorhandenen
 * normiert, ab `MD.missingCap` fehlenden Punkten aber höchstens gelb):
 *   trend    30  je Index 15: Abstand zur SMA200 (−3 % → 0, +5 % → 7) · über SMA50 3 · über SMA20 2 · SMA50-Steigung 20 T (−1 % → 0, +2 % → 3)
 *   breadth  30  ganzer US-Markt ab 2 Mrd. (`marketBreadthOf`): Anteil über SMA50 (35 % → 0, 65 % → 18) · Gewinner/Verlierer (0,6 → 0, 1,6 → 12);
 *                ohne Marktdaten ersatzweise der eigene Bestand
 *   vix      15  VIX ≤ 15 voll, 25 → 0; halbiert nur bei Sprung ≥ +10 % UND (VIX ≥ 18 oder ≥ +2 Punkte)
 *   futures  10  Mittel aus ES und NQ: −0,6 % → 0, +0,4 % → voll (live statt dessen session/Indextag)
 *   volume    5  Anteil der volumengewichteten Bewegung nach oben Σ rv·max(Δ,0)/Σ rv·|Δ| (40 % → 0, 65 % → voll)
 *   setups   10  Anteil der Watchlist im Momentum-Einstieg stark/gut (0 % → 0, 12 % → voll)
 *
 * Ampel: grün ≥ 65 („Einstiegstag“) · gelb ≥ 45 („selektiv“) · rot darunter („abwarten“); unter 50 von 100 möglichen
 * Punkten an Bausteinen keine Ampel.
 * Harte Deckel: VIX ≥ 30 → rot; S&P 500 und Nasdaq 100 beide unter SMA200 → höchstens gelb; ≥ 15 Punkte fehlen → höchstens gelb.
 * Seit 24.12.2026 zusätzlich: weniger als `MD.breadth200Cap` % der US-Aktien über SMA200 → höchstens gelb (in schwachen Märkten lohnte Momentum im Rückblick kaum).
 * Seit 26.12.2026 (Vorgabe David): Drehen S&P 500 und Nasdaq 100 nach der Trend-Ampel beide nach unten → höchstens gelb (`turnCap` in `market-trend.js`,
 * Rückblick 25 Jahre: über der SMA200 danach doppelt so oft Rückgänge über 5 %). Eine Drehung nach oben hebt die Ampel nicht an.
 * `trend` = Score gegen die Ampel vor 5 und 20 Handelstagen (`scoreTrend`), `quality` = vorhandene Punkte von 100.
 * Rückblick: Die Ampel des Vortags gilt als getroffen, wenn der S&P 500 am Folgetag grün ≥ 0 %, rot ≤ 0 %,
 * gelb innerhalb ±1 % schloss (`checkPrev`).
 *
 * Dazu `movers` (Top/Flop des Vortags) für „Gestern in Kürze“ im Briefing-Reiter „Heute“.
 * Alle Schwellen in `MD`. Keine Kauf- oder Verkaufsempfehlung, sondern eine Einordnung des Marktumfelds.
 *
 * Live-Ampel (seit 21.12.2026, `lib/market-day-live.js`, nur im Browser): Während des US-Handels rechnet die App dieselbe
 * Ampel mit `session: true` neu. Statt „Vorbörse“ zählt dann „Indextag“ (Mittel der Tagesveränderung von S&P 500 und
 * Nasdaq 100: −1 % → 0, +0,5 % → voll). `prevLight` gibt eine Hysterese von `MD.hyst` Punkten: Die Farbe wechselt erst,
 * wenn der Score die Schwelle um so viel überschreitet. Die Ampel von 14:45 Uhr bleibt die gemessene; der Live-Wert wird
 * nie gespeichert.
 *
 * Asien und Europa (seit 22.12.2026, nur im Browser): `world`/`mood` ergeben eine eigene Ampel `abroad` aus Asien 8, Europa 12
 * und DAX-Nachrichten 5 (`lib/market-world.js`), auf 0–100 normiert. Sie zählt nicht zur US-Ampel; so bleiben US-Vorbörse
 * (vorläufig wie gemessen) und US-Börse vergleichbar.
 */
import { WORLD, WORLD_RAMP, regionMean } from './market-world.js?v=20261222b';
import { turnCap } from './market-trend.js?v=20261226e';

export const MD = {
  green: 65, yellow: 45,
  breadth50: [35, 65], advDecl: [0.6, 1.6],
  d200: [-3, 5], slope50: [-1, 2],
  vix: [15, 25], vixJump: 10, vixJumpLevel: 18, vixJumpAbs: 2, vixCap: 30,
  fut: [-0.6, 0.4],
  session: [-1, 0.5],
  volUp: [40, 65], rvCap: 5,
  setupShare: 12,
  missingCap: 15,
  breadth200Cap: 40,
  hyst: 3,
  earnDays: 5,
};

/* Ampel v2 (21.12.2026, nach kritischer Prüfung): Breite 30 statt 25, Vorbörse/Indextag 10 statt 15. */
export const MD_PARTS = [
  { key: 'trend',   label: 'Indextrend',   max: 30 },
  { key: 'breadth', label: 'Marktbreite',  max: 30 },
  { key: 'vix',     label: 'Volatilität',  max: 15 },
  { key: 'futures', label: 'Vorbörse',     max: 10 },
  { key: 'session', label: 'Indextag',     max: 10 },
  { key: 'volume',  label: 'Volumen',      max: 5 },
  { key: 'setups',  label: 'Einstiege',    max: 10 },
  // Eigene Ampel `abroad` (Asien · Europa), zählt nicht zu den 100 US-Punkten
  { key: 'asia',    label: 'Asien',        max: 8, extra: true },
  { key: 'europe',  label: 'Europa',       max: 12, extra: true },
  { key: 'news',    label: 'DAX-News',     max: 5, extra: true },
];
const MAX = Object.fromEntries(MD_PARTS.map((p) => [p.key, p.max]));

/** Ampel „Asien · Europa“ aus Weltmärkten und DAX-Schlagzeilen → { score, light, parts } oder null (ohne frischen Index). */
export function abroadOf(world, mood) {
  const parts = [];
  for (const region of ['asia', 'europe']) {
    const m = regionMean(world, region);
    if (m) parts.push({ key: region, points: ramp(m.mean, ...WORLD_RAMP[region]) * MAX[region], max: MAX[region],
      text: m.codes.map((k) => `${WORLD[k].label} ${fmtPct(world[k].change)}`).join(' · ') });
  }
  if (!parts.length) return null;
  if (mood) parts.push({ key: 'news', points: ramp(mood.score, ...WORLD_RAMP.news) * MAX.news, max: MAX.news,
    text: `${mood.up} positiv, ${mood.down} negativ, ${mood.flat} neutral` });
  const score = Math.round((parts.reduce((s, p) => s + p.points, 0) / parts.reduce((s, p) => s + p.max, 0)) * 100);
  for (const p of parts) { p.points = Math.round(p.points * 10) / 10; p.label = MD_PARTS.find((x) => x.key === p.key).label; }
  return { score, light: lightOf(score), parts };
}

export const MD_LIGHT = {
  green:  { label: 'Einstiegstag', tone: 'pos' },
  yellow: { label: 'selektiv',     tone: 'warn' },
  red:    { label: 'abwarten',     tone: 'neg' },
};

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, lo, hi) => clamp01((x - lo) / (hi - lo));
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
const de = (x) => String(r1(x)).replace('.', ',');
const fmtPct = (x) => { const v = r1(x); return `${v > 0 ? '+' : v < 0 ? '−' : ''}${de(Math.abs(v))} %`; };
const median = (a) => {
  const v = a.filter((x) => x != null).sort((x, y) => x - y);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const keyOf = (c) => `${String(c?.symbol ?? '').toUpperCase()}:${String(c?.exchange ?? '').toUpperCase()}`;

/** Titel einmal je Symbol+Börse, nur Aktien mit TV-Kurs. */
export function dedupeUniverse(lists) {
  const seen = new Set(), out = [];
  for (const c of lists.flat()) {
    if (!c?.tv_data || num(c.tv_data.close) == null) continue;
    if (c.asset_type === 'etf') continue;
    const k = keyOf(c);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
  }
  return out;
}

/** Marktbreite des Bestands (Vortag bei US-Titeln, laufender Tag bei Europa). */
export function breadthOf(universe) {
  let n50 = 0, a50 = 0, n200 = 0, a200 = 0, adv = 0, dec = 0, volN = 0, volUp = 0;
  const bySector = new Map();
  for (const c of universe) {
    const tv = c.tv_data, cl = num(tv.close), ch = num(tv.change_1d);
    const s50 = num(tv.sma50), s200 = num(tv.sma200);
    if (cl > 0 && s50 > 0) { n50++; if (cl > s50) a50++; }
    if (cl > 0 && s200 > 0) { n200++; if (cl > s200) a200++; }
    if (ch != null) {
      if (ch > 0) adv++; else if (ch < 0) dec++;
      const v = num(tv.volume), avg = num(tv.average_volume_30d_calc);
      if (v != null && avg > 0 && v / avg > 1) { volN++; if (ch > 0) volUp++; }
      if (c.sector) (bySector.get(c.sector) ?? bySector.set(c.sector, []).get(c.sector)).push(ch);
    }
  }
  const sectors = [...bySector.entries()].filter(([, v]) => v.length >= 5)
    .map(([sector, v]) => ({ sector, n: v.length, median_chg: r1(median(v)) }))
    .sort((a, b) => b.median_chg - a.median_chg);
  return {
    n: universe.length,
    above_sma50_pct: n50 >= 20 ? r1((a50 / n50) * 100) : null,
    above_sma200_pct: n200 >= 20 ? r1((a200 / n200) * 100) : null,
    advancers: adv, decliners: dec,
    adv_decl: dec > 0 ? Math.round((adv / dec) * 100) / 100 : (adv > 0 ? 9.99 : null),
    vol_n: volN,
    vol_up_pct: volN >= 10 ? r1((volUp / volN) * 100) : null,
    sector_best: sectors.slice(0, 3),
    sector_worst: sectors.slice(-3).reverse(),
  };
}

/** Index-Zeile → Lage zu SMA20/50/200. */
function idxState(ix) {
  if (!ix || num(ix.close) == null) return null;
  const cl = num(ix.close);
  const over = (s) => (num(s) > 0 ? cl > num(s) : null);
  return { s20: over(ix.sma20), s50: over(ix.sma50), s200: over(ix.sma200) };
}

/** Top/Flop des Vortags für „Gestern in Kürze“: je 3 Titel ab 1 Mrd. Börsenwert (ohne Börsenwert zählen alle). */
export function moversOf(universe, n = 3) {
  const rows = universe.map((c) => ({ c, ch: num(c.tv_data.change_1d), mc: num(c.tv_data.market_cap) }))
    .filter((r) => r.ch != null && (r.mc == null || r.mc >= 1e9))
    .map((r) => ({ symbol: r.c.symbol, exchange: r.c.exchange, name: r.c.tv_data.description ?? r.c.name ?? null,
      sector: r.c.sector ?? null, chg_1d: r1(r.ch), eye: !!r.c.watch_flag, star: !!r.c.in_portfolio }))
    .sort((a, b) => b.chg_1d - a.chg_1d);
  return { top: rows.slice(0, n), flop: rows.slice(-n).reverse() };
}

/** Earnings der Fokus-Titel (★, Auge) in den nächsten `MD.earnDays` Tagen. */
export function upcomingEarnings(universe, now = new Date()) {
  const out = [];
  for (const c of universe) {
    if (!(c.watch_flag || c.in_portfolio)) continue;
    const v = c.tv_data?.earnings_next_date;
    if (!v) continue;
    const ts = typeof v === 'number' ? v * 1000 : new Date(v).getTime();
    const d = (ts - now.getTime()) / 86400000;
    if (!Number.isFinite(d) || d < -0.5 || d > MD.earnDays) continue;
    out.push({ symbol: c.symbol, exchange: c.exchange, name: c.tv_data?.description ?? c.name ?? null,
      date: new Date(ts).toISOString().slice(0, 10), days: Math.max(0, Math.round(d)),
      star: !!c.in_portfolio, eye: !!c.watch_flag });
  }
  return out.sort((a, b) => a.days - b.days || String(a.symbol).localeCompare(String(b.symbol))).slice(0, 20);
}

/**
 * Marktbreite des ganzen US-Markts (seit 21.12.2026, Ampel v2): Zeilen aus dem TV-Scanner `america`, Aktien ab 2 Mrd. USD,
 * Hauptlisting; Spalten [close, SMA50, change, volume, average_volume_30d_calc] (`MARKET_COLS`). `sessionFrac` = Anteil
 * des laufenden Handelstags (live), damit das Tagesvolumen mittags nicht als „wenig“ gilt; vor der Eröffnung 1.
 * Volumen-Kennzahl: Anteil der volumengewichteten Bewegung nach oben = Σ rv·max(Δ,0) / Σ rv·|Δ| mit rv = relatives
 * Volumen (gekappt bei `MD.rvCap`). Ein Titel mit −8 % bei hohem Umsatz zählt damit viel stärker als einer mit −0,1 %.
 */
export const MARKET_COLS = ['close', 'SMA50', 'change', 'volume', 'average_volume_30d_calc', 'sector', 'market_cap_basic', 'SMA200'];
export function marketBreadthOf(rows, { sessionFrac = 1 } = {}) {
  let n50 = 0, a50 = 0, n200 = 0, a200 = 0, adv = 0, dec = 0, up = 0, all = 0;
  const frac = Math.max(0.1, Math.min(1, sessionFrac));
  const bySector = new Map();   // Sektor → [{ch, w}], seit 21.12.2026 für Rückenwind/Gegenwind aus dem ganzen Markt
  for (const d of rows ?? []) {
    const [cl, s50, ch, v, avg] = (d ?? []).slice(0, 5).map(num);
    const sec = d?.[5], cap = num(d?.[6]), s200 = num(d?.[7]);
    if (cl > 0 && s200 > 0) { n200++; if (cl > s200) a200++; }
    if (sec && ch != null && cap > 0) (bySector.get(sec) ?? bySector.set(sec, []).get(sec)).push({ ch, w: cap });
    if (cl > 0 && s50 > 0) { n50++; if (cl > s50) a50++; }
    if (ch == null) continue;
    if (ch > 0) adv++; else if (ch < 0) dec++;
    if (v != null && avg > 0) {
      const rv = Math.min(MD.rvCap, v / (avg * frac));
      up += rv * Math.max(ch, 0);
      all += rv * Math.abs(ch);
    }
  }
  return {
    n: (rows ?? []).length,
    above_sma50_pct: n50 >= 100 ? r1((a50 / n50) * 100) : null,
    above_sma200_pct: n200 >= 100 ? r1((a200 / n200) * 100) : null,
    advancers: adv, decliners: dec,
    adv_decl: dec > 0 ? Math.round((adv / dec) * 100) / 100 : (adv > 0 ? 9.99 : null),
    vol_up_pct: all > 0 ? r1((up / all) * 100) : null,
    ...sectorWind(bySector),
  };
}

/** Börsenwertgewichtete Tagesveränderung je Sektor (ab 10 Titeln, Einzelwerte auf ±15 % gekappt). */
export function sectorWind(bySector) {
  const secs = [...bySector].filter(([, v]) => v.length >= 10).map(([sector, v]) => {
    const w = v.reduce((s, x) => s + x.w, 0);
    return { sector, n: v.length, median_chg: r1(v.reduce((s, x) => s + Math.max(-15, Math.min(15, x.ch)) * x.w, 0) / w), weighted: true };
  }).sort((a, b) => b.median_chg - a.median_chg);
  return secs.length >= 6 ? { sector_best: secs.slice(0, 3), sector_worst: secs.slice(-3).reverse() } : {};
}

/** Steigung der SMA50 über 20 Handelstage in % aus Tagesschlüssen (älteste zuerst). null bei zu kurzer Reihe. */
export function smaSlope(closes, period = 50, lag = 20) {
  const c = (closes ?? []).map(num).filter((x) => x != null);
  if (c.length < period + lag) return null;
  const avg = (end) => c.slice(end - period, end).reduce((s, x) => s + x, 0) / period;
  const now = avg(c.length), then = avg(c.length - lag);
  return then > 0 ? r1((now / then - 1) * 100) : null;
}

/** Farbe aus dem Score; mit `prev` (Live) wechselt sie erst `MD.hyst` Punkte hinter der Schwelle. */
export function lightOf(score, prev = null) {
  if (score == null) return null;
  const rank = { red: 0, yellow: 1, green: 2 }[prev] ?? null;
  const h = rank == null ? 0 : MD.hyst;
  const g = MD.green + (rank === 2 ? -h : h);
  const y = MD.yellow + (rank != null && rank >= 1 ? -h : h);
  return score >= g ? 'green' : score >= y ? 'yellow' : 'red';
}

/** Veränderung des Scores gegen die Ampel vor 5 und 20 gespeicherten Handelstagen (`days` neueste zuerst, ohne heute). */
export function scoreTrend(score, days) {
  const at = (k) => {
    const d = (days ?? []).filter((x) => x?.score != null)[k - 1];
    return d && score != null ? { delta: score - d.score, day: d.day } : null;
  };
  return { d5: at(5), d20: at(20) };
}

/**
 * Ampel berechnen.
 * @param {{ universe: object[], indices: Record<string, {close,change,sma20,sma50,sma200,slope50?}>,
 *           market?: ReturnType<typeof marketBreadthOf>|null, watchN?: number,
 *           setups?: Array<{symbol,exchange,name,level,score}>, now?: Date, day: string }} input
 *   indices-Schlüssel: SPX, NDX, VIX, ES, NQ (fehlende sind erlaubt). `market` = Breite des ganzen US-Markts; fehlt sie,
 *   zählt ersatzweise die Breite des eigenen Bestands (und das steht in `notes`). `watchN` = Watchlist-Titel mit Daten.
 */
export function marketDay({ universe = [], indices = {}, market = null, watchN = null, setups = [], now = new Date(), day, session = false, prevLight = null, world = null, mood = null }) {
  const parts = [];
  const notes = [];
  const b = breadthOf(universe);
  // Rückenwind/Gegenwind: aus dem ganzen US-Markt, wenn vorhanden (Bestand bleibt Ersatz).
  if (market?.sector_best?.length) { b.sector_best = market.sector_best; b.sector_worst = market.sector_worst; b.sector_src = 'market'; }

  // Indextrend: je Index 15 = Abstand zur SMA200 (−3 % → 0, +5 % → 7) · über SMA50 3 · über SMA20 2 · SMA50-Steigung 20 T (−1 % → 0, +2 % → 3)
  const spx = idxState(indices.SPX), ndx = idxState(indices.NDX);
  if (spx || ndx) {
    let pts = 0, max = 0;
    const bits = [];
    for (const [k, name] of [['SPX', 'S&P 500'], ['NDX', 'Nasdaq 100']]) {
      const ix = indices[k], cl = num(ix?.close);
      if (cl == null) continue;
      const s200 = num(ix.sma200), s50 = num(ix.sma50), s20 = num(ix.sma20), sl = num(ix.slope50);
      const part = [];
      if (s200 > 0) { const d = (cl / s200 - 1) * 100; pts += ramp(d, ...MD.d200) * 7; max += 7; part.push(`SMA200 ${fmtPct(d)}`); }
      if (s50 > 0) { pts += cl > s50 ? 3 : 0; max += 3; part.push(cl > s50 ? 'über SMA50' : 'unter SMA50'); }
      if (s20 > 0) { pts += cl > s20 ? 2 : 0; max += 2; }
      if (sl != null) { pts += ramp(sl, ...MD.slope50) * 3; max += 3; part.push(`SMA50 ${sl >= 0 ? 'steigt' : 'fällt'} (${fmtPct(sl)})`); }
      bits.push(`${name}: ${part.join(', ')}`);
    }
    if (max) parts.push({ key: 'trend', points: (pts / max) * 30, max: 30, text: bits.join(' · ') });
  }

  // Marktbreite: ganzer US-Markt ab 2 Mrd. (Anteil über SMA50 18 + Gewinner/Verlierer 12); sonst Ersatz aus dem Bestand
  const mb = market?.above_sma50_pct != null || market?.adv_decl != null ? market : null;
  const src = mb ?? b;
  if (!mb) notes.push('Keine Marktdaten – Marktbreite aus dem eigenen Bestand.');
  if (src.above_sma50_pct != null || src.adv_decl != null) {
    let pts = 0, max = 0;
    if (src.above_sma50_pct != null) { pts += ramp(src.above_sma50_pct, ...MD.breadth50) * 18; max += 18; }
    if (src.adv_decl != null) { pts += ramp(src.adv_decl, ...MD.advDecl) * 12; max += 12; }
    parts.push({ key: 'breadth', points: (pts / max) * 30, max: 30,
      text: `${mb ? 'US-Markt' : 'Bestand'}: ${src.above_sma50_pct == null ? '–' : de(src.above_sma50_pct)} % über SMA50 · ${src.advancers} steigen, ${src.decliners} fallen` });
  }

  // VIX: ≤ 15 voll, 25 → 0; halbiert nur bei echtem Sprung (≥ +10 % UND VIX ≥ 18 oder ≥ +2 Punkte)
  const vix = indices.VIX && num(indices.VIX.close) != null ? indices.VIX : null;
  if (vix) {
    const vc = num(vix.close), vch = num(vix.change);
    let p = (1 - ramp(vc, ...MD.vix)) * 15;
    const abs = vch != null ? vc - vc / (1 + vch / 100) : null;
    const jump = vch != null && vch >= MD.vixJump && (vc >= MD.vixJumpLevel || abs >= MD.vixJumpAbs);
    if (jump) p /= 2;
    parts.push({ key: 'vix', points: p, max: 15,
      text: `VIX ${de(vc)}${vch != null ? ` (${fmtPct(vch)})` : ''}${jump ? ' · Sprung' : ''}` });
  }

  // Vorbörse (vor der Eröffnung) bzw. Indextag (live), je 10
  const fut = ['ES', 'NQ'].map((k) => num(indices[k]?.change)).filter((x) => x != null);
  const sess = ['SPX', 'NDX'].map((k) => num(indices[k]?.change)).filter((x) => x != null);
  if (session) {
    if (sess.length) {
      const m = sess.reduce((s, x) => s + x, 0) / sess.length;
      parts.push({ key: 'session', points: ramp(m, ...MD.session) * MAX.session, max: MAX.session,
        text: [['SPX', 'S&P 500'], ['NDX', 'Nasdaq 100']].filter(([k]) => num(indices[k]?.change) != null).map(([k, l]) => `${l} ${fmtPct(num(indices[k].change))}`).join(' · ') });
    }
  } else if (fut.length) {
    const m = fut.reduce((s, x) => s + x, 0) / fut.length;
    parts.push({ key: 'futures', points: ramp(m, ...MD.fut) * MAX.futures, max: MAX.futures,
      text: ['ES', 'NQ'].filter((k) => num(indices[k]?.change) != null).map((k) => `${k} ${fmtPct(num(indices[k].change))}`).join(' · ') });
  } else notes.push('Keine Futures-Kurse – Vorbörse fehlt in der Rechnung.');

  // Volumen: volumengewichteter Anteil der Bewegung nach oben (ganzer Markt; Ersatz: alte Zählung im Bestand)
  const volPct = mb?.vol_up_pct ?? b.vol_up_pct;
  if (volPct != null) {
    parts.push({ key: 'volume', points: ramp(volPct, ...MD.volUp) * 5, max: 5,
      text: mb?.vol_up_pct != null ? `${de(volPct)} % der volumengewichteten Bewegung nach oben` : `${b.vol_n} Titel mit erhöhtem Volumen, davon ${de(volPct)} % im Plus` });
  }

  // Einstiege: Anteil der Watchlist im Momentum-Einstieg stark/gut (0 % → 0, 12 % → voll)
  const good = setups.filter((s) => s.level === 'strong' || s.level === 'good');
  if (universe.length) {
    const share = watchN > 0 ? (good.length / watchN) * 100 : null;
    parts.push({ key: 'setups', points: share != null ? Math.min(1, share / MD.setupShare) * 10 : Math.min(1, good.length / 6) * 10, max: 10,
      text: share != null ? `${good.length} von ${watchN} Watchlist-Titeln (${de(share)} %) mit Momentum-Einstieg stark/gut` : `${good.length} Watchlist-Titel mit Momentum-Einstieg stark/gut` });
  }

  const max = parts.reduce((s, p) => s + p.max, 0);
  const raw = parts.reduce((s, p) => s + p.points, 0);
  const score = max ? Math.round((raw / max) * 100) : null;
  let light = lightOf(score, session ? prevLight : null);
  const caps = [];
  if (vix && num(vix.close) >= MD.vixCap) { light = 'red'; caps.push(`VIX über ${MD.vixCap}`); }
  if (spx?.s200 === false && ndx?.s200 === false && light === 'green') { light = 'yellow'; caps.push('S&P 500 und Nasdaq 100 unter SMA200'); }
  if (mb?.above_sma200_pct != null && mb.above_sma200_pct < MD.breadth200Cap && light === 'green') { light = 'yellow'; caps.push(`nur ${de(mb.above_sma200_pct)} % der US-Aktien über SMA200`); }
  const turn = turnCap(indices.SPX?.trend, indices.NDX?.trend);
  if (turn && light === 'green') { light = 'yellow'; caps.push(turn); }
  if (100 - max >= MD.missingCap && light === 'green') { light = 'yellow'; caps.push(`Daten unvollständig (${max} von 100 Punkten)`); }
  if (max < 50) { light = null; notes.push('Weniger als die Hälfte der Bausteine verfügbar – keine Ampel.'); }

  const order = Object.fromEntries(MD_PARTS.map((p, i) => [p.key, i]));
  parts.sort((x, y) => order[x.key] - order[y.key]);
  for (const p of parts) { p.points = Math.round(p.points * 10) / 10; p.label = MD_PARTS[order[p.key]].label; }

  return {
    version: 2,
    day,
    at: now.toISOString(),
    light, label: light ? MD_LIGHT[light].label : null, score, caps, notes,
    quality: max,
    parts,
    breadth: b,
    market: mb,
    indices: Object.fromEntries(Object.entries(indices).map(([k, v]) => [k, {
      close: num(v?.close), change: r1(num(v?.change)), slope50: num(v?.slope50),
      ...(v?.trend ? { regime: v.trend.regime, turn: v.trend.turn } : {}),
      d200: num(v?.close) != null && num(v?.sma200) > 0 ? r1((num(v.close) / num(v.sma200) - 1) * 100) : null,
      ...(idxState(v) ?? {}),
    }])),
    earnings: upcomingEarnings(universe, now),
    movers: moversOf(universe),
    setups_total: good.length,
    watch_n: watchN,
    setups: good.sort((x, y) => (y.score ?? 0) - (x.score ?? 0)).slice(0, 10),
    reasons: reasonsOf(parts, caps),
    ...(world ? { abroad: abroadOf(world, mood) } : {}),
  };
}

/** Drei kurze Gründe aus den Bausteinen: die zwei stärksten und der schwächste (regelbasiert, ohne KI). */
export function reasonsOf(parts, caps = []) {
  const rated = parts.filter((p) => p.max > 0).map((p) => ({ ...p, q: p.points / p.max }));
  const up = [...rated].sort((a, b) => b.q - a.q).filter((p) => p.q >= 0.6).slice(0, 2);
  const down = [...rated].sort((a, b) => a.q - b.q).filter((p) => p.q <= 0.4).slice(0, caps.length ? 1 : 2);
  const out = [
    ...caps.map((c) => `Deckel: ${c}`),
    ...up.map((p) => `+ ${p.label}: ${p.text}`),
    ...down.map((p) => `− ${p.label}: ${p.text}`),
  ];
  return out.slice(0, 3);
}

/** Hat die Ampel des Vortags gestimmt? `spxChg` = Tagesveränderung des S&P 500 am Folgetag in %. */
export function checkPrev(prev, spxChg) {
  if (!prev?.light || spxChg == null) return null;
  const hit = prev.light === 'green' ? spxChg >= 0 : prev.light === 'red' ? spxChg <= 0 : Math.abs(spxChg) <= 1;
  return { prev_day: prev.day, prev_light: prev.light, spx_chg: r1(spxChg), hit };
}

/** Trefferquote über die gespeicherten Tage (nur Einträge mit `check`). */
export function hitRate(days) {
  const c = (days ?? []).map((d) => d.check).filter((x) => x && typeof x.hit === 'boolean');
  return c.length ? { n: c.length, hits: c.filter((x) => x.hit).length, pct: Math.round((c.filter((x) => x.hit).length / c.length) * 100) } : null;
}
