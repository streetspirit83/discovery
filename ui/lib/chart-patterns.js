/**
 * Chartformationen (seit 30.12.2026, Vorgabe David nach einem Trendfolge-Buch) — reine Logik, kein DOM, kein Netz.
 * Quelle: 180 Tageskerzen (`swing_analysis.ohlc`) und die SMA200 dazu, alles in der Währung der Kerzen.
 *
 * Zwei Geraden (obere durch Hochs, untere durch Tiefs, je mindestens zwei Berührungen, zusammen mindestens fünf):
 *   channel   Trendkanal        parallel: aufwärts, abwärts, seitwärts            Ziel = Ausbruch ± Kanalhöhe
 *   triangle  Dreieck           laufen zusammen: symmetrisch, aufsteigend, absteigend   Ziel = Ausbruch ± Höhe am Anfang
 *   wedge     Keil              laufen zusammen, beide in dieselbe Richtung geneigt     Ziel = Anfang des Keils
 * Kurze Pause nach schneller Bewegung (Fahnenmast):
 *   flag      Flagge            Pause als kleiner Kanal, gegen den Mast geneigt oder waagerecht   Ziel = Ausbruch ± Mastlänge
 *   pennant   Wimpel            Pause läuft spitz zu                                      Ziel wie Flagge
 * Bodenformen:
 *   vshape    V-Formation       steiler Fall, sofortige steile Erholung                  Bestätigt erst über dem Ausgangshoch, kein Kursziel
 *   cup       Tasse (mit/ohne Henkel)   runder Boden, Kurs zurück am alten Rand               Ziel = Rand + Tiefe
 *   rounding  Rounding Bottom   runder Boden, Kurs noch unter dem Rand                    Ziel wie Tasse
 *
 * Ausbruch = Schluss mehr als CP.brk ATR außerhalb, höchstens CP.fresh Handelstage alt; liegt der Kurs wieder innen, „Fehlausbruch“. Bestätigung oder Umkehr richtet sich nach dem
 * vorherrschenden Trend (Kurs gegen SMA200 vor dem Ausbruch), wie im Buch. Schwellen gesetzt, nicht im Rückblick geprüft. Reine Anzeige, einzige Weiterverwendung: Kanal in der Kaufzone.
 */
import { computeAtr, detectPivots } from './tv-swings.js?v=20261231w';

export const CP = { min: 60, look: 130, touch: 0.45, over: 0.6, brk: 0.5, fresh: 10, minSpan: 20, minTouch: 5, freshDays: 10 };
export const CP_NAME = {
  channel_up: 'Aufwärtskanal', channel_down: 'Abwärtskanal', channel_side: 'Seitwärtskanal',
  triangle_sym: 'Symmetrisches Dreieck', triangle_asc: 'Aufsteigendes Dreieck', triangle_desc: 'Absteigendes Dreieck',
  wedge_up: 'Steigender Keil', wedge_down: 'Fallender Keil', flag_up: 'Bullenflagge', flag_down: 'Bärenflagge', pennant_up: 'Bullischer Wimpel', pennant_down: 'Bärischer Wimpel',
  vshape: 'V-Formation', cup: 'Tasse', cup_handle: 'Tasse mit Henkel', rounding: 'Rounding Bottom',
};
const at = (l, i) => l.p + l.m * (i - l.i);

/** Beste Gerade durch Wendepunkte: `side` 1 = oben (Hochs), −1 = unten (Tiefs). Bis `lock` darf kein Schluss klar darüber hinaus liegen. */
function bestLine(b, piv, side, from, lock, atr) {
  const ps = piv.filter((x) => x.i >= from && x.i <= lock); let best = null;
  for (let x = 0; x < ps.length; x++) for (let y = x + 1; y < ps.length; y++) {
    if (ps[y].i - ps[x].i < 8) continue;
    const l = { i: ps[x].i, p: ps[x].price, m: (ps[y].price - ps[x].price) / (ps[y].i - ps[x].i) };
    let bad = 0; for (let i = ps[x].i; i <= lock; i++) if (side * (b[i].close - at(l, i)) > CP.brk * atr) { bad++; break; }
    if (bad) continue;
    const hit = ps.filter((z) => Math.abs(z.price - at(l, z.i)) <= CP.touch * atr), far = ps.some((z) => z.i >= ps[x].i && side * (z.price - at(l, z.i)) > CP.over * atr);
    if (far) continue;
    // Viele Berührungen, dann lange Strecke, dann nah am heutigen Tag.
    const rank = hit.length * 10 + (hit.at(-1).i - hit[0].i) / 10 - (lock - hit.at(-1).i) / 5;
    if (!best || rank > best.rank) best = { ...l, n: hit.length, first: hit[0].i, last: hit.at(-1).i, rank };
  }
  return best;
}

/** Zustand gegen zwei Grenzen (Funktionen des Tages): innen, Ausbruch, Fehlausbruch. */
function breakOf(b, up, lo, lock, atr) {
  const n = b.length - 1, out = (i) => (b[i].close > up(i) + CP.brk * atr ? 1 : b[i].close < lo(i) - CP.brk * atr ? -1 : 0);
  let k = null; for (let i = lock + 1; i <= n; i++) if (out(i)) { k = i; break; }
  if (k == null) return { state: 'forming', ago: null, dir: 0, i: null };
  const dir = out(k), back = dir > 0 ? b[n].close < up(n) : b[n].close > lo(n);
  return { state: back ? 'failed' : dir > 0 ? 'up' : 'down', ago: n - k, dir, i: k };
}

function twoLines(b, atr) {
  const n = b.length - 1, pv = detectPivots(b, 3), found = [];
  // `lock` = letzter Tag, an dem beide Geraden noch halten müssen; danach darf der Kurs ausgebrochen sein.
  for (const back of [0, 3, 6, CP.fresh]) for (const len of [35, 50, 70, 95, CP.look]) {
    const lock = n - back, from = lock - len; if (from < 0) continue;
    const u = bestLine(b, pv.highs, 1, from, lock, atr), l = bestLine(b, pv.lows, -1, from, lock, atr);
    if (!u || !l || u.n + l.n < CP.minTouch) continue;
    const s = Math.min(u.first, l.first), e = Math.max(u.last, l.last), span = e - s;
    if (span < CP.minSpan || lock - e > 20 || Math.abs(u.first - l.first) > span * 0.4) continue;
    // Über die ganze Strecke muss der Kurs zwischen beiden Geraden liegen, auch vor der ersten Berührung.
    let leak = false; for (let i = s; i <= lock && !leak; i++) leak = b[i].close > at(u, i) + CP.brk * atr || b[i].close < at(l, i) - CP.brk * atr; if (leak) continue;
    const w0 = at(u, s) - at(l, s), w1 = at(u, lock) - at(l, lock), mid = (w0 + w1) / 2;
    if (w0 < 2 * atr || w1 < 0.4 * atr || w1 > 1.35 * w0) continue;
    const len2 = lock - s, su = u.m * len2, sl = l.m * len2, flat = (v) => Math.abs(v) <= Math.max(0.9 * atr, 0.22 * w0);
    let key = null;
    if (Math.abs(su - sl) <= 0.28 * mid) { if (mid >= 2.2 * atr) { const d = (su + sl) / 2; key = Math.abs(d) <= Math.max(1.2 * atr, 0.45 * mid) ? 'channel_side' : d > 0 ? 'channel_up' : 'channel_down'; } }
    else if (w1 <= 0.62 * w0) key = flat(su) && sl > 0 ? 'triangle_asc' : flat(sl) && su < 0 ? 'triangle_desc' : su < 0 && sl > 0 ? 'triangle_sym' : su > 0 && sl > 0 ? 'wedge_up' : su < 0 && sl < 0 ? 'wedge_down' : null;
    if (!key) continue;
    const br = breakOf(b, (i) => at(u, i), (i) => at(l, i), lock, atr);
    if (at(u, n) <= at(l, n) && br.state === 'forming') continue;               // Spitze überschritten, Formation verfallen
    const x = br.i ?? n, U = at(u, x), L = at(l, x), kind = key.split('_')[0];
    const seg = b.slice(s, x + 1), H = Math.max(...seg.map((q) => q.high)), D = Math.min(...seg.map((q) => q.low));
    const target = kind === 'channel' ? { up: U + mid, down: L - mid } : kind === 'triangle' ? { up: U + w0, down: L - w0 } : { up: key === 'wedge_down' ? H : U + w0, down: key === 'wedge_up' ? D : L - w0 };
    found.push({ key, kind, ...br, from: s, to: x, upper: [[s, at(u, s)], [Math.max(x, lock), at(u, Math.max(x, lock))]], lower: [[s, at(l, s)], [Math.max(x, lock), at(l, Math.max(x, lock))]],
      hi: at(u, n), lo: at(l, n), target, touches: u.n + l.n, height: kind === 'channel' ? mid : w0, slope: (u.m + l.m) / 2, rank: u.n + l.n + span / 40 + (kind === 'channel' ? 0 : 0.5) - (n - x) / 10 });
  }
  return found;
}

/** Gerade durch Hochs bzw. Tiefs einer kurzen Pause (kleinste Quadrate), an den äußersten Punkt verschoben. */
function edge(b, s, e, f, side) {
  const m0 = (s + e) / 2, ys = []; for (let i = s; i <= e; i++) ys.push(f(b[i])); const y0 = ys.reduce((a, v) => a + v, 0) / ys.length;
  let a = 0, q = 0; ys.forEach((v, k) => { const x = s + k - m0; a += x * (v - y0); q += x * x; });
  const m = q ? a / q : 0, off = Math.max(...ys.map((v, k) => side * (v - (y0 + m * (s + k - m0)))));
  return { i: m0, p: y0 + side * off * 0.8, m };
}
function flags(b, atr, sma) {
  const n = b.length - 1, found = [];
  for (const d of [1, -1]) for (const back of [0, 1, 2, 3, 5]) {
    const e = n - back; let top = null;
    for (let i = e - 20; i <= e - 5; i++) if (i > 20 && (top == null || d * ((d > 0 ? b[i].high : b[i].low) - (d > 0 ? b[top].high : b[top].low)) >= 0)) top = i;
    if (top == null) continue;
    const peak = d > 0 ? b[top].high : b[top].low; let bot = top;
    for (let i = top; i >= Math.max(0, top - 15); i--) if (d > 0 ? b[i].low < b[bot].low : b[i].high > b[bot].high) bot = i;
    const base = d > 0 ? b[bot].low : b[bot].high, pole = d * (peak - base);
    if (pole < 6 * atr || top - bot < 2) continue;
    // Flaggen und Wimpel bestätigen nur: Der Mast muss mit dem vorherrschenden Trend laufen.
    const ref = sma?.[bot - (b.length - (sma?.length ?? 0))]; if (ref > 0 && d * (b[top].close - ref) < 0) continue;
    const seg = b.slice(top, e + 1), deep = d > 0 ? peak - Math.min(...seg.map((x) => x.low)) : Math.max(...seg.map((x) => x.high)) - peak;
    if (deep > 0.45 * pole || deep < 0.8 * atr) continue;
    const u = edge(b, top, e, (x) => x.high, 1), l = edge(b, top, e, (x) => x.low, -1), len = e - top, w0 = at(u, top) - at(l, top), w1 = at(u, e) - at(l, e), drift = d * (u.m + l.m) / 2 * len;
    if (w0 <= 0 || w1 <= 0 || w0 > 0.55 * pole || drift > 0.35 * atr) continue;    // darf nicht weiter in Mastrichtung laufen
    const pen = w1 <= 0.55 * w0; if (!pen && w1 > 1.4 * w0) continue;
    const br = breakOf(b, (i) => at(u, i), (i) => at(l, i), e, atr), x = br.i ?? n;
    if (back && br.state === 'forming') continue;
    found.push({ key: `${pen ? 'pennant' : 'flag'}_${d > 0 ? 'up' : 'down'}`, kind: pen ? 'pennant' : 'flag', ...br, from: bot, to: x, pole: [[bot, base], [top, peak]],
      upper: [[top, at(u, top)], [x, at(u, x)]], lower: [[top, at(l, top)], [x, at(l, x)]], hi: at(u, n), lo: at(l, n),
      target: d > 0 ? { up: at(u, x) + pole } : { down: at(l, x) - pole }, touches: null, height: pole, rank: 9 + Math.min(4, pole / atr / 4) - back / 5 });
  }
  return found;
}

/** Kleinste-Quadrate-Parabel über Schlusskurse: Güte, Scheitel (Anteil der Strecke), Kurve. Das Raster hängt nur von der Länge ab und wird einmal gerechnet (Tabelle mit Hunderten Titeln). */
const grids = new Map();
const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
function gridOf(n) {
  if (!grids.has(n)) {
    const X = Array.from({ length: n }, (_, i) => (2 * i) / (n - 1) - 1), S = [0, 1, 2, 3, 4].map((k) => X.reduce((s, x) => s + x ** k, 0)), M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    grids.set(n, { X, M, D: det(M) });
  }
  return grids.get(n);
}
function parabola(y) {
  const n = y.length, { X, M, D } = gridOf(n), T = [0, 0, 0];
  for (let i = 0; i < n; i++) { const x = X[i], v = y[i]; T[0] += v; T[1] += x * v; T[2] += x * x * v; }
  const [c, bb, a] = [0, 1, 2].map((k) => det(M.map((r, i) => r.map((v, j) => (j === k ? T[i] : v)))) / D), avg = T[0] / n;
  let sse = 0, sst = 0; for (let i = 0; i < n; i++) { const x = X[i]; sse += (y[i] - (a * x * x + bb * x + c)) ** 2; sst += (y[i] - avg) ** 2; }
  return { a, r2: 1 - sse / sst, at: (-bb / (2 * a) + 1) / 2, curve: () => X.map((x) => a * x * x + bb * x + c) };
}
function bottoms(b, atr) {
  const n = b.length - 1, cl = b.map((x) => x.close), found = [];
  // V: steiler Fall und sofortige Erholung, kaum Zeit am Boden.
  let low = Math.max(0, n - 40); for (let i = low; i <= n; i++) if (b[i].low < b[low].low) low = i;
  let top = Math.max(0, low - 25); for (let i = top; i <= low; i++) if (b[i].high > b[top].high) top = i;
  const H = b[top].high, L = b[low].low, drop = H - L, up = n - low, down = low - top;
  if (drop >= 7 * atr && drop / H >= 0.15 && down >= 3 && up >= 3) {
    let peak = low; for (let i = low; i <= n; i++) if (b[i].high > b[peak].high) peak = i;
    const rec = (cl[n] - L) / drop, floor = cl.slice(top, n + 1).filter((v) => v < L + 0.25 * drop).length;
    if (rec >= 0.6 && floor <= 8 && peak - low <= 1.8 * down + 3) {
      const k = cl.findIndex((v, i) => i > low && v > H), ago = k < 0 ? null : n - k;
      if (ago == null || ago <= CP.fresh) found.push({ key: 'vshape', kind: 'vshape', state: k < 0 ? 'forming' : cl[n] < H ? 'failed' : 'up', dir: k < 0 ? 0 : 1, ago, i: k < 0 ? null : k, from: top, to: n, poly: [[top, H], [low, L], [peak, b[peak].high]],
        rim: H, hi: H, lo: L, target: {}, share: rec, height: drop, rank: 8 + rec * 2 });
    }
  }
  // Runder Boden: Tasse, wenn der Kurs wieder am Rand ist, sonst Rounding Bottom.
  for (const back of [0, 5, 10, 15, 20]) for (const len of [45, 60, 80, 105, 130, 155]) {
    const e = n - back, s = e - len; if (s < 0) continue;
    const y = cl.slice(s, e + 1), p = parabola(y); if (!(p.a > 0) || p.r2 < 0.72 || p.at < 0.35 || p.at > 0.72) continue;
    let li = s; for (let i = s; i <= s + len * 0.25; i++) if (b[i].high > b[li].high) li = i;
    const rim = b[li].high, lo = Math.min(...b.slice(li, e + 1).map((x) => x.low)), depth = rim - lo;
    if (depth / rim < 0.1 || depth / rim > 0.5 || depth < 5 * atr) continue;
    let ri = e; for (let i = Math.round(s + len * 0.7); i <= n; i++) if (b[i].high > b[ri].high) ri = i;
    const right = Math.max(...b.slice(Math.round(s + len * 0.7), e + 1).map((x) => x.high)), share = (right - lo) / depth, now = (cl[n] - lo) / depth;
    if (now < 0.35) continue;
    const isCup = share >= 0.88, k = cl.findIndex((v, i) => i > s + len * 0.6 && v > rim + CP.brk * atr), ago = k < 0 ? null : n - k;
    if (ago != null && ago > CP.fresh) continue;
    let handle = null;
    if (isCup && back >= 5) { const h0 = b.slice(0, e + 1).reduce((m, x, i) => (i > s + len * 0.7 && x.high > b[m].high ? i : m), Math.round(s + len * 0.7)), end = k < 0 ? n : k, hl = Math.min(...b.slice(h0, end + 1).map((x) => x.low)), dd = b[h0].high - hl;
      if (end - h0 >= 5 && end - h0 <= 25 && dd >= atr && dd <= 0.38 * depth) handle = [[h0, b[h0].high], [end, hl]]; }
    const key = isCup ? (handle ? 'cup_handle' : 'cup') : 'rounding';
    if (!isCup && share < 0.45) continue;
    found.push({ key, kind: isCup ? 'cup' : 'rounding', state: k < 0 ? 'forming' : cl[n] < rim ? 'failed' : 'up', dir: k < 0 ? 0 : 1, ago, i: k < 0 ? null : k, from: li, to: n, curve: p.curve().map((v, i) => [s + i, v]), handle,
      rim, hi: rim, lo, target: { up: rim + depth }, share: Math.min(1, share), height: depth, rank: 6 + p.r2 * 4 + (handle ? 1.5 : 0) + len / 80 - back / 20 });
  }
  return found;
}

/* Was die Formation sagt: Ausbruch gegen den vorherrschenden Trend = Umkehr, mit ihm = Bestätigung. */
function readOf(x, trend) {
  if (x.state === 'forming') return { sign: 'wait', tone: 'muted', head: 'im Aufbau' };
  if (x.state === 'failed') return { sign: 'failed', tone: 'warn', head: 'Fehlausbruch' };
  const up = x.state === 'up', side = up ? 'nach oben' : 'nach unten';
  const conf = trend == null ? null : up === (trend === 'up');
  return { sign: conf == null ? 'break' : conf ? 'confirm' : 'reverse', tone: up ? 'pos' : 'neg', head: `Ausbruch ${side}${conf == null ? '' : conf ? ', bestätigt den Trend' : ', mögliche Trendumkehr'}` };
}

/**
 * @param bars [{ high, low, close, volume }], älteste zuerst. @param o { sma200: Reihe zum selben Raster }
 * @returns { atr, list: [Formation], best } · null ohne genug Kerzen. Tage (`from`, `to`, Punkte) sind Indizes in `bars`.
 */
export function chartPatterns(bars, { sma200 = null } = {}) {
  const b = bars ?? []; if (b.length < CP.min || b.some((x) => !(x.high > 0 && x.low > 0 && x.close > 0))) return null;
  const atr = computeAtr(b), n = b.length - 1; if (!(atr > 0)) return null;
  const pick = (l) => l.sort((p, q) => q.rank - p.rank)[0];
  // Je Familie die beste, damit derselbe Verlauf nicht mehrfach auftaucht.
  const low = bottoms(b, atr), all = [pick(twoLines(b, atr)), pick(flags(b, atr, sma200)), pick(low.filter((x) => x.kind === 'vshape')), pick(low.filter((x) => x.kind !== 'vshape'))].filter(Boolean);
  const vol = b.slice(-60).map((x) => x.volume).filter((v) => v > 0).sort((p, q) => p - q), med = vol[vol.length >> 1];
  const list = all.map((x) => {
    const j = Math.max(0, (x.i ?? n + 1) - 1), off = sma200 ? b.length - sma200.length : 0, s = sma200?.[j - off], trend = s > 0 ? (b[j].close > s ? 'up' : 'down') : null;
    const goal = x.state === 'up' ? x.target.up : x.state === 'down' ? x.target.down : null;
    return { ...x, name: CP_NAME[x.key], trend, ...readOf(x, trend), goal: goal > 0 ? goal : null, hit: goal > 0 && x.i != null && b.slice(x.i).some((q) => (x.state === 'up' ? q.high >= goal : q.low <= goal)),
      vol: x.i != null && med ? b[x.i].volume / med : null };
  });
  // Frischer Ausbruch vor Aufbau vor Fehlausbruch, dann nach Güte.
  const o = { up: 2, down: 2, forming: 1, failed: 0 }; list.sort((p, q) => o[q.state] - o[p.state] || q.rank - p.rank);
  return { atr, list, best: list[0] ?? null };
}

/** Volumen am Ausbruchstag (Vielfaches des Üblichen) und in einem Wort, was es für den Kurs heißt (tools/backtest/formations/volume.mjs). Nur bei gültigem Ausbruch, sonst null. */
export const VOL_READ = { high: 2.5, low: 1 };
export function volumeRead(x) {
  if (!(x?.vol > 0) || (x.state !== 'up' && x.state !== 'down')) return null;
  const up = x.state === 'up', [word, tone] = x.vol >= VOL_READ.high ? (up ? ['stützt', 'pos'] : ['bremst', 'warn']) : up && x.vol < VOL_READ.low ? ['wackelig', 'warn'] : ['neutral', 'muted'];
  return { word, tone, text: `Volumen ${x.vol.toFixed(1).replace('.', ',')}-fach` };
}
export const volumeHTML = (v) => (v ? `<div class="fs-vol">${v.text}: <b class="fs-vol--${v.tone}">${v.word}</b></div>` : '');

/** Untere Kanallinie als Unterstützung für die Kaufzone: nur steigender oder waagerechter Kanal, der noch hält. */
export function channelFloor(bars) {
  const atr = computeAtr(bars); if (!(atr > 0) || bars.length < CP.min) return null;
  const c = twoLines(bars, atr).filter((x) => x.kind === 'channel' && x.key !== 'channel_down' && x.state !== 'down').sort((p, q) => q.rank - p.rank)[0];
  return c ? { p: c.lo, touches: c.touches, key: c.key } : null;
}

const cache = new WeakMap();
/** Formationen eines Kandidaten in Kerzen-Währung, je Kerzensatz einmal gerechnet. Kerzen älter als CP.freshDays zählen nicht. */
export function patternsOf(c) {
  const a = c?.swing_analysis, o = a?.ohlc;
  if (!Array.isArray(o) || !o.length || (Date.now() - Date.parse(`${String(o.at(-1).date).slice(0, 10)}T00:00:00Z`)) / 864e5 > CP.freshDays) return null;
  if (!cache.has(a)) cache.set(a, chartPatterns(o.map((x) => ({ high: x.h, low: x.l, close: x.c, volume: x.v })), { sma200: a.sma?.[200] ?? null }));
  return cache.get(a);
}
