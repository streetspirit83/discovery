/**
 * Marktüberblick in drei Bullets: USA, Europa, Asien (seit 28.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Netz.
 *
 * Seit 28.12.2026 mittags in der Ampel-Karte, je Region zwei Stichpunkte: „Themen“ (mehrere, mit Komma) und „Technik“ (Kurse, Breite, Volumen, Lage).
 * Fehlt ein Wert, entfällt nur dieser Teil.
 *   Fazit   aus Lage (alle/keine/einige Indizes über der SMA200, `turn` aus market-trend.js) und Tag (Mittel ab ±0,3 %)
 *   Themen  `regionThemes` (news-themes.js), ab 2 verschiedenen Meldungen, höchstens `MB.themes`, dazu neue Themen der Region (ohne Kennzeichen, Vorgabe David)
 * Eingabe `d` = { at, q: {Code → {close, change, day, open, hi52, m1}}, trends, us: {adv, dec, vol}, above200: {us, eu}, mood, themes, fresh }.
 * Neue Themen (`isNew`, seit 30.12.2026) stehen zusätzlich in `bold`, die App fettet sie; sonst wird nichts gefettet.
 * Dazu „Heute“ (seit 30.12.2026, Vorgabe David): die Botschaften des Tages als kurze Zeilen, `d.lines` aus day-lines.js.
 * `themes`, `fresh` und `lines` rechnet `digestNews` gleich nach dem Abruf; gespeichert wird nur dieses Ergebnis, nicht die rund 2.000 Schlagzeilen.
 */
import { MT_REGIONS, regionTrend } from './market-trend.js?v=20261229c';
import { newThemes, mergeThemes, regionThemes, REGION_RE, allThemes, isNewTheme, themeTest } from './news-themes.js?v=20261230n';
import { dayLines } from './day-lines.js?v=20261230n';
import { tradingDaysBack } from './region-notes.js?v=20261230a';

import { trendBreadth, trendPhase } from './trend-strength.js?v=20261230t';

export const MB = { day: 0.3, mood: 0.34, themes: 3 };
export const BULLET_CODES = { SPX: 'SP:SPX', NDX: 'NASDAQ:NDX', SXXP: 'TVC:SXXP', DAX: 'XETR:DAX', SX5E: 'TVC:SX5E', NI225: 'TVC:NI225', KOSPI: 'TVC:KOSPI', HSI: 'TVC:HSI', ES: 'CME_MINI:ES1!', NQ: 'CME_MINI:NQ1!' };
export const BULLET_COLS = ['close', 'change', 'time_business_day', 'current_session', 'price_52_week_high', 'Perf.1M'];
const NAME = { SPX: 'S&P 500', NDX: 'Nasdaq', SXXP: 'STOXX 600', DAX: 'DAX', NI225: 'Nikkei', KOSPI: 'KOSPI', HSI: 'Hang Seng' };

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const de1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v) => { const r = Math.round(v * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${de1.format(Math.abs(r))} %`; };
const dm = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a.at(-1)}`);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);

/** Scanner-Zeile (`BULLET_COLS`) → Kurs. */
export function bulletRow(d) {
  if (d?.[0] == null) return null;
  return { close: d[0], change: d[1] ?? null, day: fin(d[2]) ? new Date(d[2] * 1000).toISOString().slice(0, 10) : null, open: d[3] === 'market', hi52: d[4] ?? null, m1: d[5] ?? null };
}

/** Begrenzung der Ampel in Klartext (statt „Deckel: …“). Versteht auch ältere gespeicherte Tage. */
export function plainCap(raw) {
  const c = String(raw ?? '').replace(/^Deckel:\s*/, '');
  if (/drehen nach unten/.test(c)) return 'Gelb statt Grün, weil der Aufwärtstrend in den USA noch nicht bestätigt ist.';
  if (/VIX über/.test(c)) return `Rot, weil der Markt sehr nervös ist (${c}).`;
  if (/unter SMA200$/.test(c)) return 'Gelb statt Grün, weil S&P 500 und Nasdaq 100 unter ihrem 200-Tage-Schnitt liegen.';
  const m = /nur ([\d.,]+) % der US-Aktien/.exec(c);
  if (m) return `Gelb statt Grün, weil nur ${m[1]} % der US-Aktien über ihrem 200-Tage-Schnitt liegen.`;
  if (/Daten unvollständig/.test(c)) return 'Gelb statt Grün, weil Daten fehlen.';
  return `Ampel begrenzt: ${c}.`;
}
/** Ein Grund der Ampel (`reasonsOf`) für die Anzeige. */
export const plainReason = (r) => (/^Deckel:/.test(String(r)) ? plainCap(r)
  : String(r ?? '').replace(/([\d.,]+) % der volumengewichteten Bewegung nach oben/, '$1 % aufwärts (stark gehandelte Kursbewegungen zählen mehr)'));

function headOf(place, turn, m1, day) {
  const today = day == null ? '' : day >= MB.day ? 'up' : day <= -MB.day ? 'down' : 'flat';
  if (place === 'weak') return today === 'up' ? 'Schwache Lage, heute Erholung' : today === 'down' ? 'Schwache Lage, heute weiter im Minus' : 'Schwache Lage';
  if (turn === 'down') {
    const base = m1 > 0 ? 'Erholung, noch nicht gefestigt' : 'Unter Druck';
    return today === 'down' ? `${m1 > 0 ? 'Erholung' : 'Unter Druck'}, heute ${m1 > 0 ? 'Gegenwind' : 'weiter schwach'}` : today === 'up' ? `${m1 > 0 ? 'Erholung geht weiter' : 'Unter Druck, heute Erholung'}` : base;
  }
  if (place === 'strong') return today === 'down' ? 'Robuste Lage, heute schwächer' : today === 'up' ? 'Robuste Lage, heute im Plus' : 'Robuste Lage';
  return today === 'down' ? 'Gemischte Lage, heute schwächer' : today === 'up' ? 'Gemischte Lage, heute im Plus' : 'Gemischte Lage';
}

/* Kurse je Handelstag: heutige ohne Datum, ältere mit „(24.12.)“ am Ende der Gruppe. */
function priceParts(codes, q, today) {
  const by = new Map();
  for (const c of codes) if (fin(q[c]?.change)) { const d = q[c].day ?? ''; (by.get(d) ?? by.set(d, []).get(d)).push(`${NAME[c]} ${pct(q[c].change)}`); }
  return [...by].sort((a, b) => (a[0] < b[0] ? 1 : -1)).flatMap(([d, v]) => (d && d !== today ? [...v.slice(0, -1), `${v.at(-1)} (${dm(d)})`] : v));
}

/* Lage: Abstand zum Jahreshoch und zum 200-Tage-Schnitt. */
function placeParts(key, codes, d) {
  const q = d.q, t = d.trends ?? {}, known = codes.filter((c) => fin(t[c]?.dist)), over = known.filter((c) => t[c].dist > 0), under = known.filter((c) => !over.includes(c)), out = [];
  const place = !known.length ? null : !over.length ? 'weak' : under.length ? 'mixed' : 'strong';
  const gaps = codes.filter((c) => q[c]?.hi52 > 0).map((c) => [c, (q[c].close / q[c].hi52 - 1) * 100]);
  if (place && place !== 'weak' && gaps.length) out.push(`Abstand Jahreshoch: ${gaps.map(([c, g]) => `${NAME[c]} ${Math.round(g) ? `−${Math.round(-g)}` : '0'} %`).join(', ')}`);
  if (place === 'strong') out.push(`${known.length > 1 ? 'beide ' : ''}über 200-Tage-Schnitt`);
  else if (place === 'weak') {
    const low = [...known].sort((a, b) => t[a].dist - t[b].dist)[0];
    out.push(known.length > 1 ? `${known.length === 2 ? 'beide' : 'alle'} unter 200-Tage-Schnitt (${NAME[low]} ${pct(t[low].dist)})` : `unter 200-Tage-Schnitt (${pct(t[low].dist)})`);
  } else if (place) out.push(`200-Tage-Schnitt: ${list(over.map((c) => NAME[c]))} darüber, ${list(under.map((c) => NAME[c]))} darunter`);
  return { place, parts: out };
}

/**
 * @param d  Daten (siehe oben)
 * @param o  { today: JJJJ-MM-TT Berlin, usPhase: 'pre'|'live'|'post'|null }
 * @returns {{ bullets: [{ key, label, head, themes: string[], bold: string[], tech: string[], tone }], fresh: [neue Themen] }}
 */
export function marketBullets(d, { today, usPhase = null } = {}) {
  const fresh = mergeThemes(d.fresh ?? []), q = d.q ?? {}, t = d.trends ?? {};
  const bullets = MT_REGIONS.map(({ key, label, codes }) => {
    const have = codes.filter((c) => fin(q[c]?.change));
    if (!have.length) return null;
    const now = have.filter((c) => q[c].day === today), tech = priceParts(have, q, today);
    let day = mean(now.map((c) => q[c].change));
    if (key === 'us') {
      const f = ['ES', 'NQ'].filter((c) => fin(q[c]?.change));
      if (usPhase === 'pre' && !now.length && f.length) {
        day = mean(f.map((c) => q[c].change));
        tech.push(`Futures heute: ${f.map((c) => `${c === 'ES' ? 'S&P' : 'Nasdaq'} ${pct(q[c].change)}`).join(', ')}`);
      }
      const n = (d.us?.adv ?? 0) + (d.us?.dec ?? 0);
      if (n) tech.push(`${Math.round((d.us.adv / n) * 100)} % der Aktien im Plus`);
      if (fin(d.us?.vol)) tech.push(`Volumen ${Math.round(d.us.vol)} % aufwärts`);
    } else if (key === 'eu' && !now.length && Math.abs(d.mood ?? 0) >= MB.mood) tech.push(`heute laut Schlagzeilen ${d.mood > 0 ? 'Gewinne' : 'Verluste'} erwartet`);
    const p = placeParts(key, codes, d);
    tech.push(...p.parts);
    const shown = [...(d.themes?.[key] ?? []).slice(0, MB.themes).map((x) => [x.label, x.isNew]),
      ...fresh.filter((x) => x.titles.some((y) => REGION_RE[key].test(y.title))).map((x) => [x.words.join('/'), x.isNew])];
    const themes = shown.map((x) => x[0]), bold = shown.filter((x) => x[1]).map((x) => x[0]);
    const turn = regionTrend(codes.map((c) => t[c]))?.turn ?? null, m1 = mean(have.map((c) => q[c].m1).filter(fin));
    // Trendbreite und Trendstärke des Leitindex (seit 30.12.2026, Vorgabe David); Breite gibt es nur für USA und Europa.
    const lead = codes[0], dist = t[lead]?.dist, breadth = trendBreadth(dist, d.above200?.[key]), phase = trendPhase(dist);
    return { key, label, breadth, phase, index: NAME[lead], head: headOf(p.place, turn, m1 ?? 0, day), themes, bold, tech, tone: p.place === 'weak' ? 'neg' : p.place === 'strong' && turn !== 'down' ? 'pos' : 'warn' };
  }).filter(Boolean);
  return { bullets, fresh };
}

/* Vergleichsfenster für neue Themen: `from` = Beginn des vorigen Handelstags, `base` = fünf Handelstage davor (Tagesgrenze UTC genügt). */
export function newWindow(at) {
  const day = new Date(at).toISOString().slice(0, 10), from = tradingDaysBack(day, 1);
  return { from: Date.parse(from), base: Date.parse(tradingDaysBack(from, 5)), now: at };
}
export function digestNews(items, at = Date.now(), custom = []) {
  const known = allThemes(custom), w = newWindow(at), themes = regionThemes(items, at, known), by = new Map(known.map((k) => [k.key, isNewTheme(items, (t) => k.re.test(t), w)]));
  return { lines: dayLines(items, at, known.filter((k) => custom.some((c) => c.key === k.key))), themes: Object.fromEntries(Object.entries(themes).map(([k, l]) => [k, l.map((x) => ({ ...x, isNew: by.get(x.key) }))])),
    fresh: newThemes(items, at, known).map((x) => ({ ...x, isNew: isNewTheme(items, themeTest(x), w) })) };
}

/** Kurse der Indexzeile und des Überblicks, ein Abruf → { Code: Kurs }. */
export async function fetchBulletQuotes(proxy) {
  const r = await proxy('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: { symbols: { tickers: Object.values(BULLET_CODES), query: { types: [] } }, columns: BULLET_COLS } });
  if (r.status !== 200) throw new Error(`TradingView HTTP ${r.status}`);
  const by = new Map((JSON.parse(r.text)?.data ?? []).map((x) => [x.s, x.d]));
  return Object.fromEntries(Object.entries(BULLET_CODES).map(([c, s]) => [c, bulletRow(by.get(s))]).filter(([, v]) => v));
}

/** Abruf über `proxy(url, opts)`: ein Kursabruf, der US-Markt, elf Schlagzeilen-Feeds. Trends und Breite Europa kommen vom Aufrufer. */
export async function fetchBulletData(proxy, { feeds, feedItems, mergeFeeds, fetchMarketRows, marketBreadthOf, custom = [] }) {
  const quotes = fetchBulletQuotes(proxy);
  const market = fetchMarketRows(proxy).then((rows) => marketBreadthOf(rows)).catch(() => null);
  let failed = 0;
  const news = Promise.all(feeds.map(([sym, lang]) => proxy(`https://news-headlines.tradingview.com/v2/headlines?client=web&lang=${lang}&symbol=${encodeURIComponent(sym)}`)
    .then((r) => { if (r.status !== 200) throw new Error(`HTTP ${r.status}`); return feedItems(JSON.parse(r.text), lang); }).catch(() => { failed++; return []; })));
  const [q, m, lists] = await Promise.all([quotes, market, news]);
  if (!Object.keys(q).length) throw new Error('TradingView liefert keine Kurse');
  const items = mergeFeeds(lists), at = Date.now();
  return { at, q, us: m ? { adv: m.advancers, dec: m.decliners, vol: m.vol_up_pct } : null, above200: { us: m?.above_sma200_pct ?? null }, ...digestNews(items, at, custom), items, feeds: { n: feeds.length, failed } };
}
