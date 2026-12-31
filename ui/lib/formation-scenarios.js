/**
 * Szenarien zu einer Chartformation (seit 31.12.2026, Vorgabe David) — reine Logik, reine Anzeige. Eine Quelle für Glossar, Karte und Reiter „Prog.“.
 *
 * Marken und Ziele kommen aus lib/chart-patterns.js, Verlauf und Dauer der Wege sind nur schematisch (x läuft von 0 = heute bis 1, ohne Datum).
 * Beide Ausbruchswege sind gleich kräftig (David): `book` markiert die Lehrbuchrichtung, `freq` die gemessene Häufigkeit.
 *
 * FM = Auszählung vom 31.12.2026 (tools/backtest/formations.mjs, Projektdokument `claude/formations-szenarien-plan.md`): 1.122 Aktien, 102.298 Formationen im Aufbau,
 * je bis 63 Handelstage verfolgt. Gilt nur für die eigene Erkennung. `rnd` = dieselben Linien an zufällige Tage derselben Aktie gelegt.
 *   [Ausbruch ↑, ↓, Zufall ↑, ↓, Ziel vor Gegenseite ↑, Zufall, ↓, Zufall, binnen 10 Tagen zurück ↑, ↓] in Prozent
 */
import { patternsOf, CP } from './chart-patterns.js?v=20261231zc';
import { formationOf } from './formation-store.js?v=20261231zc';

const M = (a) => ({ up: a[0], down: a[1], rUp: a[2], rDown: a[3], goalUp: a[4], rGoalUp: a[5], goalDown: a[6], rGoalDown: a[7], backUp: a[8], backDown: a[9] }), _ = null;
export const FM = {
  channel_up: M([23, 72, 24, 72, 60, 61, 43, 43, 63, 39]), channel_down: M([80, 16, 78, 18, 49, 49, 42, 47, 34, 66]), channel_side: M([49, 41, 48, 41, 51, 52, 40, 41, 48, 53]),
  triangle_asc: M([41, 56, 40, 56, 29, 28, 17, 17, 50, 39]), triangle_desc: M([62, 35, 62, 34, 28, 26, 18, 20, 36, 55]), triangle_sym: M([47, 44, 47, 43, 20, 19, 13, 12, 41, 44]),
  wedge_up: M([26, 74, 26, 73, 37, 36, 19, 18, 62, 31]), wedge_down: M([80, 19, 78, 21, 26, 26, 24, 26, 27, 65]),
  flag_up: M([69, 30, 69, 30, 29, 27, _, _, 34, 59]), flag_down: M([31, 68, 31, 68, _, _, 16, 16, 53, 31]), pennant_up: M([50, 27, 55, 28, 22, 21, _, _, 22, 49]), pennant_down: M([28, 48, 29, 53, _, _, 15, 15, 45, 25]),
  vshape: M([61, 16, 61, 17, _, _, _, _, 62, 67]), cup: M([67, 11, 69, 12, 28, 28, _, _, 48, 54]), cup_handle: M([66, 7, 67, 8, 19, 22, _, _, 52, 58]), rounding: M([30, 22, 33, 22, 25, 28, _, _, 50, 52]),
};
/** Lehrbuchrichtung: 1 oben, −1 unten, 0 offen. Das symmetrische Dreieck folgt dem Trend davor. */
const BOOK = { channel_up: 1, channel_down: -1, channel_side: 0, triangle_asc: 1, triangle_desc: -1, wedge_up: -1, wedge_down: 1, flag_up: 1, flag_down: -1, pennant_up: 1, pennant_down: -1, vshape: 1, cup: 1, cup_handle: 1, rounding: 1 };
export const bookDir = (key, trend = null) => (key === 'triangle_sym' ? (trend === 'up' ? 1 : trend === 'down' ? -1 : 0) : BOOK[key] ?? 0);

const pos = (v) => (typeof v === 'number' && v > 0 ? v : null);
/** Marken der maßgeblichen Formation in Kerzen-Währung, aus eigenen Kerzen oder dem Nachtlauf. null, wenn sie fehlen (ältere Nachtlauf-Stände). */
export function formationMarks(c, now = Date.now()) {
  const fo = formationOf(c, now), x = fo?.best; if (!x) return null;
  const atr = fo.stored ? x.atr : patternsOf(c)?.atr, up = fo.stored ? x.up : x.target?.up, down = fo.stored ? x.down : x.target?.down;
  if (!pos(x.hi) || !pos(x.lo) || !pos(atr)) return null;
  return { key: x.key, kind: x.kind, name: x.name, state: x.state, dir: x.dir, trend: x.trend ?? null, hi: x.hi, lo: x.lo, atr, up: pos(up), down: pos(down), hit: !!x.hit, vol: pos(x.vol), close: fo.close };
}

/**
 * @param m  Marken (`formationMarks`), `price` = Kurs, an dem die Wege beginnen, `k` = Umrechnung der Marken
 * @returns [{ id, dir, name, tone, thin, book, mark, goal, open, freq, note, pts: [[x 0…1, Preis]] }]  `open` = kein Kursziel, Ende nur angedeutet
 */
export function scenariosOf(m, { price = null, k = 1 } = {}) {
  if (!m) return [];
  const f = FM[m.key], U = m.hi * k, L = m.lo * k, H = Math.max(U - L, m.atr * k), mid = (U + L) / 2, buf = (m.kind === 'vshape' ? 0 : CP.brk * m.atr) * k, p = price ?? m.close * k, book = bookDir(m.key, m.trend);
  const ends = (d) => { const g = d > 0 ? m.up : m.down; return g && d * (g * k - (d > 0 ? U : L)) > 0 ? { goal: g * k, open: false, end: g * k } : { goal: null, open: true, end: Math.max((d > 0 ? U : L) + d * (buf + 0.45 * H), 0.05 * p) }; };
  const edge = (d) => (d > 0 ? U : L), arrow = (d) => (d > 0 ? '↑' : '↓'), tone = (d) => (d > 0 ? 'pos' : 'neg'), out = [];
  if (m.state === 'forming') {
    for (const d of [1, -1]) {
      const e = ends(d), mark = edge(d) + d * buf;
      out.push({ id: d > 0 ? 'up' : 'down', dir: d, name: `Ausbruch ${arrow(d)}`, tone: tone(d), thin: false, book: book === d, mark, ...e, freq: f ? (d > 0 ? f.up : f.down) : null, note: null,
        pts: [[0, p], [0.32, mark + d * 0.12 * Math.abs(e.end - mark)], [0.5, edge(d) + d * 0.02 * H], [1, e.end]] });
    }
    const d = book || 1;
    out.push({ id: 'back', dir: 0, name: 'Fehlausbruch', tone: 'warn', thin: true, book: false, mark: edge(d), goal: null, open: true, freq: f ? (d > 0 ? f.backUp : f.backDown) : null, note: `Ausbrüchen ${arrow(d)}`, end: mid,
      pts: [[0, p], [0.24, edge(d) + d * 1.4 * buf], [0.55, mid + d * 0.1 * H], [0.8, mid - d * 0.12 * H]] });
    return out;
  }
  const d = m.dir || (m.state === 'down' ? -1 : 1), line = edge(d), e = ends(d);
  if (m.state === 'failed') {
    const o = ends(-d);
    out.push({ id: 'turn', dir: -d, name: `Zur Gegenseite ${arrow(-d)}`, tone: tone(-d), thin: false, book: false, mark: edge(-d) - d * buf, ...o, freq: null, note: null, pts: [[0, p], [0.4, edge(-d)], [0.55, mid - d * 0.2 * H], [1, o.end]] });
    out.push({ id: 'again', dir: d, name: `Neuer Versuch ${arrow(d)}`, tone: tone(d), thin: false, book: false, mark: line + d * buf, ...e, freq: null, note: null, pts: [[0, p], [0.4, line + d * buf], [0.55, line], [1, e.end]] });
    return out;
  }
  const g = f ? (d > 0 ? f.goalUp : f.goalDown) : null, done = m.hit || (e.goal != null && d * (p - e.goal) >= 0);
  if (!done) {
    out.push({ id: 'on', dir: d, name: e.goal ? `Weiter zum Ziel ${arrow(d)}` : `Läuft weiter ${arrow(d)}`, tone: tone(d), thin: false, book: true, mark: null, ...e, freq: g, note: ', Ziel vor Gegenseite', pts: [[0, p], [0.35, p + 0.45 * (e.end - p)], [0.5, p + 0.35 * (e.end - p)], [0.9, e.end]] });
    out.push({ id: 'retest', dir: d, name: 'Rücklauf, dann weiter', tone: tone(d), thin: true, book: false, mark: line, ...e, freq: null, note: null, pts: [[0, p], [0.4, line], [1, e.end]] });
  } else out.push({ id: 'retest', dir: 0, name: 'Rücklauf an die Linie', tone: 'muted', thin: true, book: false, mark: line, goal: null, open: true, end: line, freq: null, note: 'Ziel schon erreicht', pts: [[0, p], [0.6, line], [1, line + d * 0.15 * H]] });
  out.push({ id: 'back', dir: 0, name: 'Zurück in die Formation', tone: 'warn', thin: false, book: false, mark: line, goal: null, open: true, end: mid, freq: f ? (d > 0 ? f.backUp : f.backDown) : null, note: ', binnen 10 Handelstagen', pts: [[0, p], [0.4, line], [1, mid]] });
  return out;
}
export const freqText = (s) => (s.freq == null ? null : `${s.freq} von 100`);
/** Kurze Beschriftung am Ende des Wegs. */
export const endText = (s) => [s.book && s.id !== 'on' ? 'Lehrbuch' : null, s.freq == null ? null : `${s.freq} %`].filter(Boolean).join(' ');
/** Marke und Ziel im Klartext, `fmt` formatiert Preise. */
export const markText = (s, fmt) => (s.id === 'back' ? `wieder ${s.pts.at(-1)[1] < s.mark ? 'unter' : 'über'} ${fmt(s.mark)}` : [s.mark == null ? null : s.id === 'retest' ? `bis ${fmt(s.mark)}` : `${s.dir > 0 ? 'über' : 'unter'} ${fmt(s.mark)}`, s.goal ? `→ ${fmt(s.goal)}` : null].filter(Boolean).join(' ') || 'ohne Kursziel');

/** Gestrichelte Wege als SVG. `X` 0…1 → px, `Y` Preis → px. Beschriftung am Ende auf Mindestabstand. */
export function scenarioSVG(list, X, Y, { xText = X(1), top = 10, bottom = 1e4, label = endText } = {}) {
  const f = (v) => v.toFixed(1), t = list.map((s) => ({ s, y: Y(s.pts.at(-1)[1]) + (s.dir < 0 ? 14 : -5), v: label(s) })).filter((x) => x.v).sort((a, b) => a.y - b.y);
  t.forEach((x, i) => { x.y = Math.max(x.y, i ? t[i - 1].y + 13 : top); }); for (let i = t.length - 1, max = bottom; i >= 0; i--) { t[i].y = Math.min(t[i].y, max); max = t[i].y - 13; }
  return `${list.map((s) => `<g data-path="${s.id}" class="fs-g"><polyline points="${s.pts.map(([x, v]) => `${f(X(x))},${f(Y(v))}`).join(' ')}" class="fs-p fs-p--${s.tone}${s.thin ? ' is-thin' : ''}"/>${s.open ? '' : `<circle cx="${f(X(s.pts.at(-1)[0]))}" cy="${f(Y(s.pts.at(-1)[1]))}" r="2.5" class="fs-e fs-e--${s.tone}"/>`}</g>`).join('')}${t.map((x) => `<text x="${f(xText)}" y="${f(x.y)}" text-anchor="end" class="fs-t fs-t--${x.s.tone}">${x.v}</text>`).join('')}`;
}
/** Zeilen unter der Grafik. `extra(s)` = Zusatz, z. B. die Chance aus dem Kegel. */
export const scenarioRows = (list, fmt, tag = 'div', extra = () => null) => `<div class="fs-rows">${list.map((s) => `<${tag}${tag === 'button' ? ` type="button" data-fsel="${s.id}" aria-pressed="false"` : ''} class="fs-row"><i class="fs-k fs-k--${s.tone}${s.thin ? ' is-thin' : ''}"></i><span>${s.name}${s.book && s.id !== 'on' ? ' <em>Lehrbuch</em>' : ''}</span><b>${markText(s, fmt)}</b><small>${freqText(s) ? `${freqText(s)}${s.note ? `${s.note[0] === ',' ? '' : ' '}${s.note}` : ''}` : s.note ?? 'nicht gemessen'}${extra(s) ? ` · ${extra(s)}` : ''}</small></${tag}>`).join('')}</div>`;
