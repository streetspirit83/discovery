/**
 * Chartformation als Linien für andere Grafiken (seit 31.12.2026, Vorgabe David): Karte, Entry-Chart, grosser 1J-Chart und die Spalte „Formation“.
 * Reine Logik auf Basis von lib/chart-patterns.js; gezeigt wird immer nur die maßgebliche Formation (`best`). Reine Anzeige.
 */
import { patternsOf } from './chart-patterns.js?v=20261231zc';
import { formationOf } from './formation-store.js?v=20261231zc';
import { setItemSafe } from './safe-storage.js?v=20261225b';

/* Ein Schalter für alle Grafiken, je Gerät, ausgeliefert an. */
const KEY = 'discovery_chart_form';
let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
export const formOn = () => on;
export function setFormOn(v) { on = !!v; setItemSafe(KEY, on ? '1' : '0'); globalThis.document?.dispatchEvent(new CustomEvent('discovery:formation')); }

export const FORM_SHORT = {
  channel_up: 'Aufw.-Kanal', channel_down: 'Abw.-Kanal', channel_side: 'Seitw.-Kanal', triangle_sym: 'Dreieck sym.', triangle_asc: 'Dreieck steig.', triangle_desc: 'Dreieck fall.',
  wedge_up: 'Keil steig.', wedge_down: 'Keil fall.', flag_up: 'Bullenflagge', flag_down: 'Bärenflagge', pennant_up: 'Wimpel bull.', pennant_down: 'Wimpel bär.',
  vshape: 'V-Form', cup: 'Tasse', cup_handle: 'Tasse + Henkel', rounding: 'Runder Boden',
};
/** Filterwerte der Spalte, in Anzeigereihenfolge. */
export const FORM_GROUPS = { channel_up: 'Aufwärtskanal', channel_down: 'Abwärtskanal', channel_side: 'Seitwärtskanal', triangle: 'Dreieck', wedge: 'Keil', flag: 'Flagge / Wimpel', vshape: 'V-Formation', cup: 'Tasse', rounding: 'Rounding Bottom', none: 'Keine erkannt', nodata: 'Ohne aktuelle Kerzen' };
export function formGroup(c) {
  const r = formationOf(c), b = r?.best;
  return !r ? 'nodata' : !b ? 'none' : b.kind === 'channel' ? b.key : b.kind === 'pennant' ? 'flag' : b.kind;
}
export const formState = (x) => (x.state === 'forming' ? 'im Aufbau' : x.state === 'failed' ? 'Fehlausbruch' : `Ausbruch ${x.state === 'up' ? '↑' : '↓'}`);
/** Sortierwert: frische Ausbrüche nach oben, im Aufbau, Fehlausbruch, Ausbrüche nach unten. */
export function formSort(c) {
  const b = formationOf(c)?.best;
  return !b ? null : b.state === 'up' ? 300 - b.ago : b.state === 'forming' ? 200 + Math.min(50, b.rank) : b.state === 'failed' ? 100 : b.ago;
}

/** Linien der Formation je Kerze ausgeschrieben: [{ role, pts: [[Index, Preis]] }]. Grenzen einer laufenden Formation reichen bis zur letzten Kerze `n`. */
export function formLines(x, n) {
  const out = [], add = (role, l) => {
    if (!l || l.length < 2) return;
    const pts = [];
    for (let k = 1; k < l.length; k++) { const [i, p] = l[k - 1], [j, q] = l[k]; for (let d = k === 1 ? i : i + 1; d <= j; d++) pts.push([d, p + ((q - p) * (d - i)) / (j - i || 1)]); }
    out.push({ role, pts: pts.filter(([d]) => d >= 0 && d <= n) });
  };
  const reach = (l) => { if (!l || x.state !== 'forming') return l; const [[i, p], [j, q]] = l; return j >= n || j === i ? l : [[i, p], [n, p + ((q - p) * (n - i)) / (j - i)]]; };
  add('pole', x.pole); add('poly', x.poly); add('curve', x.curve); add('handle', x.handle); add('upper', reach(x.upper)); add('lower', reach(x.lower));
  if (x.rim) add('rim', [[x.from, x.rim], [n, x.rim]]);
  return out;
}

/** Formation aus dem Nachtlauf auf die Tage der Kartengrafik gelegt. Der Umrechnungsfaktor kommt allein aus `ref` gegen `hist`; passt die Reihe nicht, keine Linien. */
function storedLines(s, hist) {
  const x = s.best;
  if (!x || !(hist?.length > 1)) return null;
  const days = hist.map((h) => h[0]), eur = new Map(hist), pos = (d) => { const i = days.findIndex((q) => q >= d); return i < 0 ? days.length - 1 : i; };
  const r = (s.ref ?? []).flatMap(([d, v]) => (eur.get(d) > 0 && v > 0 ? [[pos(d), eur.get(d) / v]] : []));
  if (r.length < 6 || s.lines.some((l) => l.pts[0][0] < days[0])) return null;
  const h = r.length >> 1, a = r.slice(0, h), b = r.slice(h), fa = median(a.map((q) => q[1])), fb = median(b.map((q) => q[1])), ia = a[a.length >> 1][0], ib = b[b.length >> 1][0];
  if (Math.abs(fa / fb - 1) > 0.15) return null;
  const k = (i) => fa + ((fb - fa) * (i - ia)) / (ib - ia || 1);
  const lines = s.lines.map(({ role, pts }) => {
    const by = new Map();
    for (let m = 1; m < pts.length; m++) { const i = pos(pts[m - 1][0]), j = pos(pts[m][0]); for (let d = i; d <= j; d++) by.set(days[d], (pts[m - 1][1] + ((pts[m][1] - pts[m - 1][1]) * (d - i)) / (j - i || 1)) * k(d)); }
    return { role, by };
  });
  return { name: x.name, state: formState(x), tone: x.tone, lines, k: k(days.length - 1) };
}

const median = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
/**
 * Formation für die Kartengrafik: Preise in EUR, je Handelstag. `hist` [[Tag, EUR]] ist die gezeigte Linie, `f` der heutige Umrechnungsfaktor der Kerzen.
 * Der Wechselkurs hat sich über die Strecke verschoben, deshalb folgt der Faktor dem gemessenen Verhältnis beider Reihen (Anfang und Ende je Median über zehn Tage,
 * dazwischen gerade). Weicht es mehr als 15 % ab, passt die Reihe nicht und es gilt `f`.
 * → { name, state, tone, lines: [{ role, by: Map(Tag → Preis) }], k: Umrechnung am letzten Tag } | null
 */
export function cardFormation(c, hist, f) {
  const fo = formationOf(c);
  if (fo?.stored) return storedLines(fo.stored, hist);
  const x = patternsOf(c)?.best;
  if (!x || !(f > 0)) return null;
  const o = c.swing_analysis.ohlc, n = o.length - 1, day = (i) => String(o[i].date).slice(0, 10), eur = new Map(hist ?? []), from = Math.max(0, x.from);
  const r = []; for (let i = from; i <= n; i++) { const e = eur.get(day(i)); if (e > 0 && o[i].c > 0) r.push([i, e / o[i].c]); }
  let k = () => f;
  if (r.length >= 20) {
    const a = r.slice(0, 10), b = r.slice(-10), fa = median(a.map((q) => q[1])), fb = median(b.map((q) => q[1])), ia = a[5][0], ib = b[5][0];
    if ([fa, fb].every((v) => Math.abs(v / f - 1) <= 0.15)) k = (i) => fa + ((fb - fa) * (i - ia)) / (ib - ia);
  }
  return { name: x.name, state: formState(x), tone: x.tone, lines: formLines(x, n).map((l) => ({ role: l.role, by: new Map(l.pts.map(([i, v]) => [day(i), v * k(i)])) })), k: k(n) };
}

/**
 * Freie Stelle für die Beschriftung im Bild: `lines` [[x, y]…] sind Kurs und Linien, `near` die Linien der Formation, `w` × `h` die Schrift. Genug Abstand zu allen Linien zuerst,
 * dann möglichst nah an der Formation. → { x, y, gap } (Grundlinie links, `gap` = Abstand zur nächsten Linie, höchstens 5)
 */
export function labelSpot(lines, { x0, x1, y0, y1, w, h = 14, near = null }) {
  const FREE = 5, N = near ?? [lines.at(-1)]; let best = null;
  const dist = (l, x, y) => { let g = Infinity; for (let k = 1; k < l.length; k++) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const px = l[k - 1][0] + (l[k][0] - l[k - 1][0]) * t, py = l[k - 1][1] + (l[k][1] - l[k - 1][1]) * t; g = Math.min(g, Math.hypot(Math.max(x - px, px - x - w, 0), Math.max(y - py, py - y - h, 0))); } return g; };
  const nx = Math.max(1, Math.ceil((x1 - w - x0) / 14)), ny = Math.max(1, Math.ceil((y1 - h - y0) / 8));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const x = x0 + ((Math.max(x0, x1 - w) - x0) * i) / nx, y = y0 + ((y1 - h - y0) * j) / ny, gap = Math.min(FREE, ...lines.map((l) => dist(l, x, y))), rank = gap * 1000 - Math.min(...N.map((l) => dist(l, x, y)));
    if (!best || rank > best.rank) best = { x, y: y + h - 3, rank, gap };
  }
  return best;
}
