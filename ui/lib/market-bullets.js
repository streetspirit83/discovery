/**
 * Marktüberblick in drei Bullets: USA, Europa, Asien (seit 28.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Netz.
 *
 * Jeder Bullet: Fazit · Kurse · Hauptthema der Schlagzeilen · grössere Lage. Fehlt ein Wert, entfällt nur der jeweilige Satz.
 *   Fazit   aus Lage (alle/keine/einige Indizes über der SMA200, `turn` aus market-trend.js) und Tag (Mittel ab ±0,3 %)
 *   Thema   `regionThemes` (news-themes.js), ab 2 verschiedenen Meldungen; sonst ein neues Thema, das zur Region passt; sonst kein Satz
 * Eingabe `d` = { at, q: {Code → {close, change, day, open, hi52, m1}}, trends, us: {adv, dec, day}, above200: {us, eu}, mood, themes, fresh }.
 * `themes` und `fresh` rechnet `digestNews` gleich nach dem Abruf; gespeichert wird nur dieses Ergebnis, nicht die rund 2.000 Schlagzeilen.
 */
import { MT_REGIONS, regionTrend } from './market-trend.js?v=20261226e';
import { newThemes, regionThemes, REGION_RE, allThemes } from './news-themes.js?v=20261228b';

export const MB = { day: 0.3, near: 2, broad: 60, thin: 40, mood: 0.34 };
export const BULLET_CODES = { SPX: 'SP:SPX', NDX: 'NASDAQ:NDX', SXXP: 'TVC:SXXP', DAX: 'XETR:DAX', NI225: 'TVC:NI225', KOSPI: 'TVC:KOSPI', HSI: 'TVC:HSI', ES: 'CME_MINI:ES1!', NQ: 'CME_MINI:NQ1!' };
export const BULLET_COLS = ['close', 'change', 'time_business_day', 'current_session', 'price_52_week_high', 'Perf.1M'];
const NAME = { SPX: 'S&P 500', NDX: 'Nasdaq 100', SXXP: 'STOXX 600', DAX: 'DAX', NI225: 'Nikkei', KOSPI: 'KOSPI', HSI: 'Hang Seng' };
const ART = { SXXP: 'der', DAX: 'der', NI225: 'der', KOSPI: 'der', HSI: 'der', SPX: 'der', NDX: 'der' };

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const de1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v) => { const r = Math.round(v * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${de1.format(Math.abs(r))} %`; };
const dm = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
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
export const plainReason = (r) => (/^Deckel:/.test(String(r)) ? plainCap(r) : r);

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

/* Kurse je Handelstag zusammenfassen: „Heute: DAX +0,3 %. Zuletzt am 24.12.: …“ */
function priceText(codes, q, today) {
  const by = new Map();
  for (const c of codes) if (fin(q[c]?.change) && q[c].day) (by.get(q[c].day) ?? by.set(q[c].day, []).get(q[c].day)).push(c);
  return [...by].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([d, cs]) => {
    const vals = cs.map((c) => `${NAME[c]} ${pct(q[c].change)}`).join(', ');
    return d === today ? `${cs.some((c) => q[c].open) ? 'Aktuell' : 'Heute'}: ${vals}.` : `Letzter Schluss am ${dm(d)}: ${vals}.`;
  }).join(' ');
}

function placeText(key, codes, d) {
  const q = d.q, t = d.trends ?? {}, known = codes.filter((c) => fin(t[c]?.dist)), over = known.filter((c) => t[c].dist > 0), out = [];
  const place = !known.length ? null : !over.length ? 'weak' : over.length === known.length ? 'strong' : 'mixed';
  const gap = (c) => (q[c]?.hi52 > 0 ? (q[c].close / q[c].hi52 - 1) * 100 : null);
  if (place === 'weak') {
    const low = [...known].sort((a, b) => t[a].dist - t[b].dist)[0], n = known.length === 3 ? 'Alle drei Indizes' : known.length === 2 ? 'Beide Indizes' : cap1(`${ART[low]} ${NAME[low]}`);
    out.push(`${n} ${known.length > 1 ? 'liegen unter ihrem' : 'liegt unter seinem'} 200-Tage-Schnitt${known.length > 1 ? `, am weitesten ${ART[low]} ${NAME[low]} (${pct(t[low].dist)})` : ` (${pct(t[low].dist)})`}.`);
  } else if (place) {
    const gaps = codes.filter((c) => gap(c) != null), near = gaps.filter((c) => gap(c) > -MB.near);
    if (near.length) out.push(`${cap1(list(near.map((c) => `${ART[c]} ${NAME[c]}`)))} ${near.length > 1 ? 'stehen' : 'steht'} knapp unter ${near.length > 1 ? 'ihrem' : 'seinem'} Jahreshoch.`);
    else if (gaps.length) out.push(`${list(gaps.map((c) => NAME[c]))} liegen ${list(gaps.map((c) => `${Math.round(-gap(c))} %`))} unter ihrem Jahreshoch${regionTrend(codes.map((c) => t[c]))?.turn === 'down' && gaps.every((c) => q[c].m1 > 0) ? ', haben im letzten Monat aber zugelegt' : ''}.`);
    if (place === 'mixed') out.push(`${cap1(`${ART[over[0]]} ${list(over.map((c) => NAME[c]))}`)} ${over.length > 1 ? 'liegen' : 'liegt'} über dem 200-Tage-Schnitt, ${ART[known[0]]} ${list(known.filter((c) => !over.includes(c)).map((c) => NAME[c]))} darunter.`);
  }
  const a = d.above200?.[key];
  if (fin(a)) out.push(a >= MB.broad ? `${Math.round(a)} % der Aktien liegen über ihrem 200-Tage-Schnitt, der Aufwärtstrend ist breit getragen.` : a < MB.thin ? `Nur ${Math.round(a)} % der Aktien liegen über ihrem 200-Tage-Schnitt.` : '');
  return { place, text: out.filter(Boolean).join(' ') };
}

/**
 * @param d  Daten (siehe oben)
 * @param o  { today: JJJJ-MM-TT Berlin, usPhase: 'pre'|'live'|'post'|null, caps: string[] Begrenzungen der aktuellen Ampel }
 * @returns {{ bullets: [{ key, label, head, text, tone, titles }], fresh: [neue Themen] }}
 */
export function marketBullets(d, { today, usPhase = null, caps = [] } = {}) {
  const themes = d.themes ?? {}, fresh = d.fresh ?? [], q = d.q ?? {}, t = d.trends ?? {};
  const bullets = MT_REGIONS.map(({ key, label, codes }) => {
    const have = codes.filter((c) => fin(q[c]?.change));
    if (!have.length) return null;
    const s = [], now = have.filter((c) => q[c].day === today);
    let day = mean(now.map((c) => q[c].change));
    s.push(priceText(have, q, today));
    if (key === 'us') {
      const n = (d.us?.adv ?? 0) + (d.us?.dec ?? 0);
      if (n) { const p = Math.round((d.us.adv / n) * 100); s.push(`${p < 45 ? 'Nur ' : ''}${p} % der Aktien ${now.length && usPhase === 'live' ? 'steigen' : 'stiegen'}.`); }
      const f = ['ES', 'NQ'].filter((c) => fin(q[c]?.change));
      if (usPhase === 'pre' && !now.length && f.length) {
        day = mean(f.map((c) => q[c].change));
        s.push(`Heute deuten die Futures auf einen ${day >= MB.day ? 'freundlichen' : day <= -MB.day ? 'schwächeren' : 'ruhigen'} Start (${f.map((c) => `${c === 'ES' ? 'S&P' : 'Nasdaq'} ${pct(q[c].change)}`).join(', ')}).`);
      }
    } else if (key === 'eu' && !now.length && Math.abs(d.mood ?? 0) >= MB.mood) s.push(`Für heute deuten die Schlagzeilen auf ${d.mood > 0 ? 'Gewinne' : 'Verluste'}.`);
    const top = themes[key]?.[0], own = fresh.find((x) => x.titles.some((y) => REGION_RE[key].test(y.title)));
    if (top) s.push(`Hauptthema: ${top.label}.`); else if (own) s.push(`Auffällig oft in den Schlagzeilen: „${own.label}“.`);
    const p = placeText(key, codes, d);
    if (p.text) s.push(p.text);
    if (key === 'us' && caps.length) s.push(`Ampel: ${caps.map(plainCap).join(' ')}`);
    const turn = regionTrend(codes.map((c) => t[c]))?.turn ?? null, m1 = mean(have.map((c) => q[c].m1).filter(fin));
    return { key, label, head: headOf(p.place, turn, m1 ?? 0, day), text: s.filter(Boolean).join(' '), tone: p.place === 'weak' ? 'neg' : p.place === 'strong' && turn !== 'down' ? 'pos' : 'warn', titles: top?.titles ?? [] };
  }).filter(Boolean);
  return { bullets, fresh };
}

export const digestNews = (items, at = Date.now(), custom = []) => { const known = allThemes(custom); return { themes: regionThemes(items, at, known), fresh: newThemes(items, at, known) }; };

/** Abruf über `proxy(url, opts)`: ein Kursabruf, der US-Markt, elf Schlagzeilen-Feeds. Trends und Breite Europa kommen vom Aufrufer. */
export async function fetchBulletData(proxy, { feeds, feedItems, mergeFeeds, fetchMarketRows, marketBreadthOf, custom = [] }) {
  const quotes = proxy('https://scanner.tradingview.com/global/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: { symbols: { tickers: Object.values(BULLET_CODES), query: { types: [] } }, columns: BULLET_COLS } })
    .then((r) => { if (r.status !== 200) throw new Error(`TradingView HTTP ${r.status}`); const by = new Map((JSON.parse(r.text)?.data ?? []).map((x) => [x.s, x.d])); return Object.fromEntries(Object.entries(BULLET_CODES).map(([c, s]) => [c, bulletRow(by.get(s))]).filter(([, v]) => v)); });
  const market = fetchMarketRows(proxy).then((rows) => marketBreadthOf(rows)).catch(() => null);
  let failed = 0;
  const news = Promise.all(feeds.map(([sym, lang]) => proxy(`https://news-headlines.tradingview.com/v2/headlines?client=web&lang=${lang}&symbol=${encodeURIComponent(sym)}`)
    .then((r) => { if (r.status !== 200) throw new Error(`HTTP ${r.status}`); return feedItems(JSON.parse(r.text), lang); }).catch(() => { failed++; return []; })));
  const [q, m, lists] = await Promise.all([quotes, market, news]);
  if (!Object.keys(q).length) throw new Error('TradingView liefert keine Kurse');
  const items = mergeFeeds(lists), at = Date.now();
  return { at, q, us: m ? { adv: m.advancers, dec: m.decliners } : null, above200: { us: m?.above_sma200_pct ?? null }, ...digestNews(items, at, custom), items, feeds: { n: feeds.length, failed } };
}
