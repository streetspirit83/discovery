/**
 * Markttag-Ampel (seit 21.12.2026, Ziel 4 „Ist heute ein guter Einstiegstag?“) — reine Logik, kein DOM, kein Netz.
 *
 * Läuft vor der US-Eröffnung (`tools/market-day/run.mjs`, New York 8:45) und urteilt regelbasiert, ohne KI, aus
 * Daten, die ohnehin anfallen: Watchlist + Archiv (TV-Daten vom Bucket-Refresh), Leitindizes samt VIX und US-Futures
 * aus dem TV-Scanner, Momentum-Einstieg (ME) der Watchlist.
 *
 * Sechs Bausteine (Punkte, Summe 100; fehlt ein Baustein, wird auf die vorhandenen normiert):
 *   trend    30  S&P 500 und Nasdaq 100 über SMA20 / SMA50 / SMA200 (je 5)
 *   breadth  25  Anteil des Bestands über SMA50 (35 % → 0, 65 % → 15) und Gewinner/Verlierer am Vortag (0,6 → 0, 1,6 → 10)
 *   vix      15  VIX ≤ 15 voll, 25 → 0; Tagesanstieg ab +10 % halbiert
 *   futures  15  Mittel aus ES und NQ: −0,6 % → 0, +0,4 % → voll
 *   volume    5  Unter den Titeln mit V/Ø30d > 100 %: Anteil Gewinner (40 % → 0, 65 % → voll; Verteilungstage zählen gegen)
 *   setups   10  ME-Titel der Watchlist in Stufe stark/gut: 0 → 0, 6 → voll
 *
 * Ampel: grün ≥ 65 („Einstiegstag“) · gelb ≥ 45 („selektiv“) · rot darunter („abwarten“); unter 50 von 100 möglichen
 * Punkten an Bausteinen keine Ampel.
 * Harte Deckel: VIX ≥ 30 → rot; S&P 500 und Nasdaq 100 beide unter SMA200 → höchstens gelb.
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
 */

export const MD = {
  green: 65, yellow: 45,
  breadth50: [35, 65], advDecl: [0.6, 1.6],
  vix: [15, 25], vixJump: 10, vixCap: 30,
  fut: [-0.6, 0.4],
  session: [-1, 0.5],
  hyst: 3,
  volUp: [40, 65],
  setups: 6,
  earnDays: 5,
};

export const MD_PARTS = [
  { key: 'trend',   label: 'Indextrend',   max: 30 },
  { key: 'breadth', label: 'Marktbreite',  max: 25 },
  { key: 'vix',     label: 'Volatilität',  max: 15 },
  { key: 'futures', label: 'Vorbörse',     max: 15 },
  { key: 'session', label: 'Indextag',     max: 15 },
  { key: 'volume',  label: 'Volumen',      max: 5 },
  { key: 'setups',  label: 'Einstiege',    max: 10 },
];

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
const fmtPct = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${de(Math.abs(x))} %`;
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
 * Ampel berechnen.
 * @param {{ universe: object[], indices: Record<string, {close,change,sma20,sma50,sma200}>,
 *           setups?: Array<{symbol,exchange,name,level,score}>, now?: Date, day: string }} input
 *   indices-Schlüssel: SPX, NDX, VIX, ES, NQ (fehlende sind erlaubt)
 */
/** Farbe aus dem Score; mit `prev` (Live) wechselt sie erst `MD.hyst` Punkte hinter der Schwelle. */
export function lightOf(score, prev = null) {
  if (score == null) return null;
  const rank = { red: 0, yellow: 1, green: 2 }[prev] ?? null;
  const h = rank == null ? 0 : MD.hyst;
  const g = MD.green + (rank === 2 ? -h : h);
  const y = MD.yellow + (rank != null && rank >= 1 ? -h : h);
  return score >= g ? 'green' : score >= y ? 'yellow' : 'red';
}

export function marketDay({ universe = [], indices = {}, setups = [], now = new Date(), day, session = false, prevLight = null }) {
  const parts = [];
  const notes = [];
  const b = breadthOf(universe);

  // Indextrend
  const spx = idxState(indices.SPX), ndx = idxState(indices.NDX);
  if (spx || ndx) {
    let pts = 0, n = 0;
    for (const s of [spx, ndx]) {
      if (!s) continue;
      for (const k of ['s20', 's50', 's200']) if (s[k] != null) { n++; if (s[k]) pts++; }
    }
    const share = n ? pts / n : null;
    if (share != null) {
      const lab = (s, name) => {
        if (!s) return null;
        const over = ['s20', 's50', 's200'].filter((k) => s[k]).map((k) => k.slice(1));
        return over.length ? `${name} über ${over.join('/')}` : `${name} unter allen SMA`;
      };
      parts.push({ key: 'trend', points: share * 30, max: 30,
        text: [lab(spx, 'S&P 500'), lab(ndx, 'Nasdaq 100')].filter(Boolean).join(' · ') });
    }
  }

  // Marktbreite
  if (b.above_sma50_pct != null || b.adv_decl != null) {
    let pts = 0, max = 0;
    if (b.above_sma50_pct != null) { pts += ramp(b.above_sma50_pct, ...MD.breadth50) * 15; max += 15; }
    if (b.adv_decl != null) { pts += ramp(b.adv_decl, ...MD.advDecl) * 10; max += 10; }
    parts.push({ key: 'breadth', points: (pts / max) * 25, max: 25,
      text: `${b.above_sma50_pct == null ? '–' : de(b.above_sma50_pct)} % über SMA50 · ${b.advancers} steigen, ${b.decliners} fallen` });
  }

  // VIX
  const vix = indices.VIX && num(indices.VIX.close) != null ? indices.VIX : null;
  if (vix) {
    let p = (1 - ramp(num(vix.close), ...MD.vix)) * 15;
    const jump = num(vix.change) != null && num(vix.change) >= MD.vixJump;
    if (jump) p /= 2;
    parts.push({ key: 'vix', points: p, max: 15,
      text: `VIX ${de(num(vix.close))}${num(vix.change) != null ? ` (${fmtPct(num(vix.change))})` : ''}${jump ? ' · Sprung' : ''}` });
  }

  // Futures (vor der Eröffnung) bzw. Indextag (live während des Handels)
  const fut = ['ES', 'NQ'].map((k) => num(indices[k]?.change)).filter((x) => x != null);
  const sess = ['SPX', 'NDX'].map((k) => num(indices[k]?.change)).filter((x) => x != null);
  if (session) {
    if (sess.length) {
      const m = sess.reduce((s, x) => s + x, 0) / sess.length;
      parts.push({ key: 'session', points: ramp(m, ...MD.session) * 15, max: 15,
        text: [['SPX', 'S&P 500'], ['NDX', 'Nasdaq 100']].filter(([k]) => num(indices[k]?.change) != null).map(([k, l]) => `${l} ${fmtPct(num(indices[k].change))}`).join(' · ') });
    }
  } else if (fut.length) {
    const m = fut.reduce((s, x) => s + x, 0) / fut.length;
    parts.push({ key: 'futures', points: ramp(m, ...MD.fut) * 15, max: 15,
      text: ['ES', 'NQ'].filter((k) => num(indices[k]?.change) != null).map((k) => `${k} ${fmtPct(num(indices[k].change))}`).join(' · ') });
  } else notes.push('Keine Futures-Kurse – Vorbörse fehlt in der Rechnung.');

  // Volumen
  if (b.vol_up_pct != null) {
    parts.push({ key: 'volume', points: ramp(b.vol_up_pct, ...MD.volUp) * 5, max: 5,
      text: `${b.vol_n} Titel mit erhöhtem Volumen, davon ${de(b.vol_up_pct)} % im Plus` });
  }

  // Einstiege (ME)
  const good = setups.filter((s) => s.level === 'strong' || s.level === 'good');
  if (universe.length) parts.push({ key: 'setups', points: Math.min(1, good.length / MD.setups) * 10, max: 10,
    text: `${good.length} Watchlist-Titel mit Momentum-Einstieg stark/gut` });

  const max = parts.reduce((s, p) => s + p.max, 0);
  const raw = parts.reduce((s, p) => s + p.points, 0);
  const score = max ? Math.round((raw / max) * 100) : null;
  let light = lightOf(score, session ? prevLight : null);
  const caps = [];
  if (vix && num(vix.close) >= MD.vixCap) { light = 'red'; caps.push(`VIX über ${MD.vixCap}`); }
  if (spx?.s200 === false && ndx?.s200 === false && light === 'green') { light = 'yellow'; caps.push('S&P 500 und Nasdaq 100 unter SMA200'); }
  if (max < 50) { light = null; notes.push('Weniger als die Hälfte der Bausteine verfügbar – keine Ampel.'); }

  const order = Object.fromEntries(MD_PARTS.map((p, i) => [p.key, i]));
  parts.sort((x, y) => order[x.key] - order[y.key]);
  for (const p of parts) { p.points = Math.round(p.points * 10) / 10; p.label = MD_PARTS[order[p.key]].label; }

  return {
    day,
    at: now.toISOString(),
    light, label: light ? MD_LIGHT[light].label : null, score, caps, notes,
    parts,
    breadth: b,
    indices: Object.fromEntries(Object.entries(indices).map(([k, v]) => [k, {
      close: num(v?.close), change: r1(num(v?.change)),
      ...(idxState(v) ?? {}),
    }])),
    earnings: upcomingEarnings(universe, now),
    movers: moversOf(universe),
    setups_total: good.length,
    setups: good.sort((x, y) => (y.score ?? 0) - (x.score ?? 0)).slice(0, 10),
    reasons: reasonsOf(parts, caps),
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
