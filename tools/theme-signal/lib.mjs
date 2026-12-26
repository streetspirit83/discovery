/**
 * Themen-Signal (seit 23.12.2026, Viktor/Jonas/Greta) — reine Logik, ohne I/O.
 *
 * Misst je Thema aus Business Focus (`FOCUS_THEMES`, Schlüssel stabil), ob Kurs und Geschäft eines Titelkorbs vom Markt abweichen.
 * Kein Kaufsignal und nicht im Score: Der Rückblick vom 23.12.2026 zeigte keinen verlässlichen Vorsprung (docs/THEMEN_SIGNAL.md).
 *
 *  - Korb: Titel aus passenden ETFs zählen voll (1). Ohne ETF zählt das Hauptthema eines Titels voll, ein Nebenthema halb;
 *    liefert ein ETF mindestens `etfMin` Titel, zählt jeder Titel nur aus der Textsuche halb.
 *  - Kurs: 1M ±1 · 3M ±2 · 6M ±3 Punkte gegen den Markt-Median, Anteil über SMA200 ±5 → ab ±2 Stimmen stark/schwach.
 *  - Geschäft: Umsatzwachstum 12M ±2 · Beschleunigung (letztes Quartal minus 12M) ±1 · Umsatzüberraschung ±0,5 → Mehrheit.
 *  - Zeichen: up · down · biz (Kurs schwach, Geschäft stark) · px (Kurs stark, Geschäft schwach) · flat.
 *  - Stabilität: Anteil der Zufallsstichproben des Korbs mit demselben Zeichen.
 */

export const TS = {
  minWeight: 8, boot: 400, stable: 80, keep: 60, checkMax: 8, checkPerSub: 2, etfMin: 10, horizons: [21, 63],
  px: { p1: 1, p3: 2, p6: 3, br: 5 }, biz: { g: 2, acc: 1, su: 0.5 },
};
export const TS_LABEL = { up: 'Rückenwind', down: 'Gegenwind', biz: 'Kurs schwach, Geschäft stark', px: 'Kurs stark, Geschäft schwach', flat: 'neutral' };

const ok = (v) => v != null && Number.isFinite(v);
const r1 = (v) => (ok(v) ? Math.round(v * 10) / 10 : null);

/** Gewichteter Median über [Wert, Gewicht]; Lücken zählen nicht. */
export function wmedian(pairs) {
  const a = pairs.filter(([v, w]) => ok(v) && w > 0).sort((x, y) => x[0] - y[0]);
  if (!a.length) return null;
  const half = a.reduce((s, [, w]) => s + w, 0) / 2;
  let c = 0;
  for (let i = 0; i < a.length; i++) {
    c += a[i][1];
    if (Math.abs(c - half) < 1e-9 && i + 1 < a.length) return (a[i][0] + a[i + 1][0]) / 2;
    if (c > half) return a[i][0];
  }
  return a.at(-1)[0];
}
function wmean(pairs) {
  let s = 0, w = 0;
  for (const [v, k] of pairs) if (ok(v)) { s += v * k; w += k; }
  return w ? s / w : null;
}

/** Scanner-Zeile → Kennzahlen. */
export function toTitle(r) {
  const n = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const close = n(r.close), sma = n(r.sma200), g = n(r.g), gq = n(r.gq);
  return { s: r.s, name: r.name, isin: r.isin || null, sector: r.sector ?? null, sub: r.sub ?? null, cap: n(r.cap), close,
    p1: n(r.p1), p3: n(r.p3), p6: n(r.p6), br: close > 0 && sma > 0 ? (close > sma ? 100 : 0) : null,
    g, acc: g != null && gq != null ? gq - g : null, su: n(r.su) };
}

/**
 * Körbe je Thema: Map key → [{t, w, etf}]. `focusOf(t)` = Themen-Schlüssel des Titels, stärkster zuerst;
 * `etf` = {key: Set der Scanner-Symbole}.
 */
export function buildBaskets(titles, focusOf, etf = {}) {
  const out = new Map();
  const add = (k, t, w, e) => { if (!out.has(k)) out.set(k, []); out.get(k).push({ t, w, etf: e }); };
  for (const t of titles) {
    const f = focusOf(t);
    for (const [k, set] of Object.entries(etf)) if (set.has(t.s)) add(k, t, 1, true);
    f.forEach((k, i) => { if (!etf[k]?.has(t.s)) add(k, t, (etf[k]?.size ?? 0) >= TS.etfMin || i ? 0.5 : 1, false); });
  }
  return out;
}

const col = (b, k) => b.map((x) => [x.t[k], x.w]);
export function marketOf(titles) {
  const all = titles.map((t) => ({ t, w: 1 }));
  return Object.fromEntries(['p1', 'p3', 'p6', 'g', 'acc', 'su'].map((k) => [k, wmedian(col(all, k))]).concat([['br', wmean(col(all, 'br'))]]));
}
const vote = (v, m, lim) => (!ok(v) || !ok(m) ? 0 : v - m >= lim ? 1 : v - m <= -lim ? -1 : 0);

/** Zeichen eines Korbs gegen den Markt. */
export function signOf(basket, mkt) {
  const v = Object.fromEntries(['p1', 'p3', 'p6', 'g', 'acc', 'su'].map((k) => [k, wmedian(col(basket, k))]));
  v.br = wmean(col(basket, 'br'));
  const K = Object.entries(TS.px).reduce((s, [k, l]) => s + vote(v[k], mkt[k], l), 0);
  const G = Object.entries(TS.biz).reduce((s, [k, l]) => s + vote(v[k], mkt[k], l), 0);
  const k = K >= 2 ? 1 : K <= -2 ? -1 : 0, g = Math.sign(G);
  return { v, K, G, sign: k === 1 ? (g < 0 ? 'px' : 'up') : k === -1 ? (g > 0 ? 'biz' : 'down') : 'flat' };
}

/** Kleiner Zufallsgenerator mit festem Startwert: gleiche Daten, gleiches Ergebnis. */
function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function stabilityOf(basket, mkt, sign, n = TS.boot) {
  const rnd = rngOf(basket.length * 7919 + 17);
  let hit = 0;
  for (let i = 0; i < n; i++) if (signOf(basket.map(() => basket[Math.floor(rnd() * basket.length)]), mkt).sign === sign) hit++;
  return Math.round((hit / n) * 100);
}
const weightWith = (b, k) => b.reduce((s, x) => s + (ok(x.t[k]) ? x.w : 0), 0);

/** Alle Themen messen. `excluded` = Set ausgeschlossener Sub-Sektoren (Auto-Rotation). */
export function measureThemes({ titles, baskets, labels, excluded = new Set() }) {
  const market = marketOf(titles);
  const items = []; const small = [];
  for (const [key, label] of labels) {
    const b = baskets.get(key) ?? [];
    if (Math.min(weightWith(b, 'p3'), weightWith(b, 'g'), weightWith(b, 'acc')) < TS.minWeight) { small.push(key); continue; }
    const { v, K, G, sign } = signOf(b, market);
    const subs = new Map(); let ex = 0, w = 0;
    for (const x of b) { w += x.w; if (excluded.has(x.t.sub)) ex += x.w; const s = `${x.t.sector}\u0001${x.t.sub}`; subs.set(s, (subs.get(s) ?? 0) + x.w); }
    const [top, tw] = [...subs].sort((a, c) => c[1] - a[1])[0];
    const [sector, sub_sector] = top.split('\u0001');
    items.push({ key, label, sign, K, G, stab: stabilityOf(b, market, sign), n: b.length, weight: w, etf: b.filter((x) => x.etf).length,
      rel: { p1: r1(v.p1 - market.p1), p3: r1(v.p3 - market.p3), p6: r1(v.p6 - market.p6), br200: r1(v.br - market.br) },
      biz: { growth: r1(v.g), growth_rel: r1(v.g - market.g), accel_rel: r1(v.acc - market.acc), surprise: r1(v.su) },
      sector, sub_sector, sub_share: Math.round((tw / w) * 100), excluded: ex / w > 0.5,
      titles: b.filter((x) => x.w === 1).sort((a, c) => (c.t.cap ?? 0) - (a.t.cap ?? 0)).slice(0, 6).map((x) => ({ symbol: x.t.s, name: x.t.name })) });
  }
  return { market: Object.fromEntries(Object.entries(market).map(([k, v]) => [k, r1(v)])), items, small };
}

/** Rendite je Korb seit dem Vorlauf, minus Median aller Titel. Nutzt nur den damals gespeicherten Korb. */
export function sinceLast(last, titles) {
  if (!last?.closes || !last?.baskets) return null;
  const now = new Map(titles.map((t) => [t.s, t.close]));
  const ret = last.closes.map(([s, c]) => { const x = now.get(s); const r = x > 0 && c > 0 ? (x / c - 1) * 100 : null; return ok(r) && r < 300 && r > -80 ? r : null; });
  const m = wmedian(ret.map((r) => [r, 1]));
  if (!ok(m)) return null;
  const out = {};
  for (const [k, list] of Object.entries(last.baskets)) { const v = wmedian(list.map(([i, w]) => [ret[i], w])); if (ok(v)) out[k] = Math.round((v - m) * 100) / 100; }
  return { from: last.day, covered: ret.filter(ok).length, n: ret.length, r: out };
}

/** Gespeicherter Vergleichsstand für den nächsten Lauf. */
export function lastOf(day, titles, baskets, items) {
  const idx = new Map(titles.map((t, i) => [t.s, i]));
  return { day, closes: titles.map((t) => [t.s, t.close]),
    baskets: Object.fromEntries(items.map(({ key }) => [key, baskets.get(key).map((x) => [idx.get(x.t.s), x.w])])) };
}

export function addEntry(journal, day, items, since) {
  const e = { day, since: since?.from ?? null, covered: since ? Math.round((since.covered / since.n) * 100) : null,
    t: Object.fromEntries(items.map((x) => [x.key, [x.sign, x.stab]])), r: since?.r ?? {} };
  return [e, ...(journal ?? []).filter((x) => x.day !== day)].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, TS.keep);
}

/**
 * Auswertung: Überrendite je Zeichen nach 21/63 Handelstagen, verkettet aus den Wochenwerten (Korb jeweils vom Vorlauf).
 * Fehlt ein Wochenwert, zählt das Thema für diesen Eintrag nicht. `stable` = nur Zeichen ab TS.stable.
 */
export function summarize(journal, daysBetween) {
  const asc = [...(journal ?? [])].reverse();
  const out = { entries: asc.length, first: asc[0]?.day ?? null, horizons: {} };
  for (const h of TS.horizons) {
    const acc = {}; let measured = 0;
    asc.forEach((e, i) => {
      const j = asc.findIndex((x, q) => q > i && daysBetween(e.day, x.day) >= h);
      if (j < 0) return;
      const chain = asc.slice(i + 1, j + 1);
      if (chain.some((x, q) => x.since !== (q ? chain[q - 1].day : e.day))) return;
      measured++;
      const day = {};
      for (const [k, [sign, stab]] of Object.entries(e.t)) {
        if (chain.some((x) => !ok(x.r[k]))) continue;
        const v = (chain.reduce((p, x) => p * (1 + x.r[k] / 100), 1) - 1) * 100;
        for (const g of stab >= TS.stable ? [sign, `${sign}_stable`] : [sign]) (day[g] ??= []).push(v);
      }
      // Erst je Lauf mitteln, dann über die Läufe: Themen eines Tages hängen zusammen.
      for (const [g, vs] of Object.entries(day)) (acc[g] ??= []).push({ m: vs.reduce((a, b) => a + b, 0) / vs.length, hit: vs.filter((x) => x > 0).length / vs.length, n: vs.length });
    });
    out.horizons[h] = { runs: measured, signs: Object.fromEntries(Object.entries(acc).map(([g, a]) => [g, { runs: a.length, themes: a.reduce((s, x) => s + x.n, 0),
      excess: Math.round((a.reduce((s, x) => s + x.m, 0) / a.length) * 100) / 100, hit: Math.round((a.reduce((s, x) => s + x.hit, 0) / a.length) * 100) }])) };
  }
  return out;
}

/** Gretas Prüfliste: stabile Themen mit schwachem Kurs und starkem Geschäft, ohne ausgeschlossene Sub-Sektoren, höchstens zwei je Sub-Sektor. */
export function checkList(items) {
  const per = {};
  return items.filter((x) => x.sign === 'biz' && x.stab >= TS.stable && !x.excluded)
    .sort((a, b) => b.G - a.G || b.stab - a.stab || a.rel.p6 - b.rel.p6)
    .filter((x) => (per[x.sub_sector] = (per[x.sub_sector] ?? 0) + 1) <= TS.checkPerSub).slice(0, TS.checkMax);
}

/** Block für „Discovery Rankings.json“ (Monitor-Lauf): Prüfliste plus geltende These des häufigsten Sub-Sektors. */
export function themeCheck(state, hypos = [], today = null) {
  const c = state?.current;
  if (!c?.day) return null;
  const age = today ? Math.round((Date.parse(today) - Date.parse(c.day)) / 864e5) : null;
  const has = (sector, sub) => (hypos ?? []).find((h) => h.sector === sector && h.sub_sector === sub && h.status !== 'verworfen') ?? null;
  return { day: c.day, age_days: age, stale: age != null && age > 10,
    note: 'Themen mit schwachem Kurs und starkem Geschäft. Prüfliste für Thesen, kein Kaufsignal; der Deckel für neue Thesen gilt weiter.',
    items: (c.check ?? []).map((x) => ({ ...x, thesis: has(x.sector, x.sub_sector)?.stance ?? null })), measure: state.summary ?? null };
}

/** Kompakter Block für die App (market-Blob, Feld `theme_signal`, wenige KB): nur stabile Themen ohne ausgeschlossene Sub-Sektoren.
 *  `lists`: check = Prüfliste (wie Greta), up/down nach 6M-Abstand. Anzeige: ui/components/theme-radar.js. */
export function appBlock(current) {
  if (!current?.day || !current.items) return null;
  const slim = (x) => ({ key: x.key, label: x.label, p1: x.rel.p1, p3: x.rel.p3, p6: x.rel.p6, growth: x.biz.growth, surprise: x.biz.surprise,
    stab: x.stab, n: x.n, sector: x.sector, sub_sector: x.sub_sector, titles: x.titles.slice(0, 4).map((t) => t.symbol.split(':').pop()) });
  const of = (sign, dir) => current.items.filter((x) => x.sign === sign && x.stab >= TS.stable && !x.excluded)
    .sort((a, b) => dir * (a.rel.p6 - b.rel.p6)).map(slim);
  return { day: current.day, at: current.at, lists: { check: (current.check ?? []).map(slim), up: of('up', -1), down: of('down', 1) } };
}
