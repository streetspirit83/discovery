/**
 * Kursgrafik der aufgeklappten Karte (Fassung „Zeitraum frei ziehen“, 30.12.2026, Vorgabe David). Reine Rechnung, Zeichnung in components/card-chart.js.
 * Oben der gewählte Zeitraum, unten die ganze LS-Historie, darin legen zwei Griffe Anfang und Ende fest.
 * Auflösung: im ganzen Ausschnitt gleich fein, nie gemischt (sonst wirkt die Linie teils glatt, teils gezackt). Je kürzer der Ausschnitt, desto feiner:
 * Schlusskurse alle 42 … 3, 2, 1 Handelstage, bis 10 Tage Tagesverläufe, sofern sie für jeden Tag vorliegen (`ls_history` + heutiger LS-Verlauf).
 * Alle Preise in EUR, sonst in der Heimatwährung (dann nur gespeicherte Kerzen). Linien aus `rangeView`/`buildRangeItem`, wie Liste und grosser Chart.
 */
import { isWeekend } from './market-calendar.js?v=20261230a';
import { priceCloud } from './price-cloud.js?v=20270101f';

/** `grow`: So weit darf eine Linie die Preisachse höchstens dehnen, als Vielfaches der Kursspanne; weiter entfernte stehen mit Pfeil am Rand, damit der Kurs die Höhe füllt (enger seit 01.01.2027, David). Bis `near` des Kurses dürfen nächster Support/Resistance, Einstand und Kaufzone immer ins Bild. `kurs` zählt nur, wenn der Ausschnitt vor heute endet. */
export const CC = { span: 126, min: 5, points: 130, steps: [1, 2, 3, 5, 7, 10, 15, 21, 30, 42], intraday: 10, res: 2, sup: 1, same: 0.015, athSame: 0.003, grow: { kurs: 4, buy: 2.5, main: 1.6, entry: 1.6, zone: 1.35, ath: 1.35, sma: 1.35 }, near: 0.08, minSpan: 0.03, jump: 1.6, open: 450, close: 1380 };

/** Wochenendwerte und einzelne Ausreisser weg: LS führt vor manchen Splits (z. B. Amazon 2022) einzelne unbereinigte Kurse. */
export function cleanHistory(h) {
  if (!h?.t?.length) return null;
  const p = h.t.map((t, i) => [t, +h.c[i]]).filter(([t, v]) => v > 0 && !isWeekend(t)), far = (a, b) => a / b > CC.jump || b / a > CC.jump;
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const a = out.at(-1), b = p[i + 1];
    if (a && b && far(p[i][1], a[1]) && far(p[i][1], b[1]) && !far(a[1], b[1])) continue;
    out.push(p[i]);
  }
  return out;
}
/** Zählt der LS-Kurs? Ja, sobald er mindestens so jung ist wie die Historie. */
const useQuote = (hist, q) => q?.price > 0 && (!hist?.length || (q.day && q.day >= hist.at(-1)[0]));
/** Kurs, den die Grafik zeigt: damit rechnet die Karte auch Support und Resistance. */
export const cardPrice = (hist, quote) => (useQuote(hist, quote) ? quote.price : hist?.at(-1)?.[1] ?? null);

/** Zeitraum in Handelstagen vor heute, a = Anfang, b = Ende, auf die Historie begrenzt. */
export function clampWin({ a = CC.span - 1, b = 0 } = {}, n) {
  const min = Math.min(CC.min, n) - 1;
  b = Math.max(0, Math.min(n - 1 - min, Math.round(b)));
  return { a: Math.max(b + min, Math.min(n - 1, Math.round(a))), b };
}

/**
 * → { from, to, n, a, b, step (Handelstage je Punkt, 0 = Tagesverläufe), main:[[x 0…1, Preis]], ticks:[[x, Tag]], last, chg, all, kurs, kursOut, ath, lo, hi,
 *     levels:[{v, side, kind 'main'|'zone'|'ath'|'entry', ath?, out −1/0/1, pct}] } | null.
 * `hist` [[Tag, Preis]], `quote` {price, series, high, day, min = Berliner Minuten des Abrufs}, `intraday` Map Tag → Kurse,
 * `buy` {lo, hi} = Kaufzone aus dem Reiter Entry (Ergebnis `buy` plus Beschriftung `kind: 'buy'`), `cloud` = Kurswolke der letzten 12 Monate (lib/price-cloud.js), dehnt die Preisachse nicht.
 * `win` {a, b}, `range` {sup, res}, `clusters` [Preis], `ath` und `entry` (Einstand) Preis, `sma` Map Tag → SMA200 (Ergebnis `sma` [[x, Preis]] plus Beschriftung `kind: 'sma'`).
 */
export function cardChart({ hist, quote = null, intraday = null, win = {}, range = {}, clusters = [], ath = null, entry = null, sma = null, buy = null }) {
  hist = hist ?? [];
  const q = useQuote(hist, quote) ? quote : null, ser = (q?.series ?? []).filter((v) => v > 0);
  const all = q ? [...hist.filter(([t]) => t < q.day), [q.day, q.price]] : hist, n = all.length;
  if (n < 2) return null;
  // Allzeithoch: Der TV-Stand kann Stunden alt sein oder erst später beginnen, deshalb zählen auch LS-Historie und heutiger Verlauf.
  ath = Math.max(ath > 0 ? ath : 0, ...all.map((x) => x[1]), ...(q ? [q.high ?? 0, ...ser] : []));
  const { a, b } = clampWin(win, n), i0 = n - 1 - a, i1 = n - 1 - b, days = i1 - i0 + 1, kurs = all[n - 1][1], main = [], ticks = [];
  const seriesOf = (i) => (q && all[i][0] === q.day ? ser : (intraday?.get(all[i][0]) ?? []).filter((v) => v > 0));
  const fine = days <= CC.intraday && Array.from({ length: days }, (_, k) => seriesOf(i0 + k)).every((x) => x.length > 1);
  let step = 0;
  if (fine) {
    // Laufender Tag nur so breit, wie er schon gehandelt wurde: vor der US-Eröffnung stehen viele Kurse still und zögen sonst eine lange gerade Linie.
    const part = q && b === 0 && q.min != null ? Math.max(0.15, Math.min(1, (q.min - CC.open) / (CC.close - CC.open))) : 1, total = days - 1 + part, per = days <= 5 ? 20 : 12;
    for (let i = i0; i <= i1; i++) {
      const s = seriesOf(i), w = i === n - 1 ? part : 1, m = Math.max(2, Math.min(s.length, Math.round(per * w)));
      for (let k = 0; k < m; k++) main.push([(i - i0 + (k / m) * w) / total, k === m - 1 ? all[i][1] : s[Math.round((k * (s.length - 1)) / (m - 1))]]);
      ticks.push([(i - i0 + w / 2) / total, all[i][0]]);
    }
    main.push([1, all[i1][1]]);
  } else {
    // Raster vom jüngsten Tag aus, damit die Linie beim Verschieben nicht flackert; Randpunkte ersetzen zu nahe Nachbarn.
    step = CC.steps.find((s) => days / s <= CC.points) ?? Math.ceil(days / CC.points);
    const idx = [i0];
    for (let i = i0 + 1; i < i1; i++) if ((n - 1 - i) % step === 0 && i - i0 >= step / 2 && i1 - i >= step / 2) idx.push(i);
    idx.push(i1);
    for (const i of idx) main.push([(i - i0) / (days - 1), all[i][1]]);
    for (let i = i0; i <= i1; i++) ticks.push([(i - i0) / (days - 1), all[i][0]]);
  }

  // Linien: nächster Support/Resistance, weitere Zonen, Einstand, Allzeithoch immer mit seinem genauen Wert.
  const same = (x, y) => Math.abs(x / y - 1) < CC.same, L = [];
  for (const side of ['sup', 'res']) if (range[side] > 0) L.push({ v: range[side], side, kind: 'main' });
  const twin = L.find((l) => Math.abs(l.v / ath - 1) < CC.athSame);
  if (twin) { twin.ath = true; twin.v = ath; } else L.push({ v: ath, side: 'ath', kind: 'ath' });
  for (const [side, count] of [['res', CC.res], ['sup', CC.sup]]) {
    const near = L.find((l) => l.side === side && l.kind === 'main')?.v ?? kurs;
    const c = clusters.filter((v) => (side === 'res' ? v > near : v < near) && !L.some((l) => same(l.v, v))).sort((x, y) => Math.abs(x - kurs) - Math.abs(y - kurs));
    for (const v of c.slice(0, count)) L.push({ v, side, kind: 'zone' });
  }
  if (entry > 0) L.push({ v: entry, side: 'entry', kind: 'entry' });
  const zone = b === 0 && buy?.hi > 0 ? buy : null;   // gilt für heute, deshalb nur, wenn der Ausschnitt bis heute reicht
  if (zone) L.push({ v: zone.hi, lo: zone.lo, side: 'buy', kind: 'buy' });
  // SMA200 als Kurve; ihr jüngster Wert ist höchstens ein paar Tage alt und gilt dann bis zum rechten Rand.
  const curve = sma ? ticks.filter(([, d]) => sma.get(d) > 0).map(([x, d]) => [x, sma.get(d)]) : [], smaDay = sma ? [...sma.keys()].reduce((x, d) => (d > x ? d : x), '') : '';
  if (curve.length && b === 0 && curve.at(-1)[0] < 1 && (Date.parse(all[n - 1][0]) - Date.parse(smaDay)) / 864e5 <= 7) curve.push([1, sma.get(smaDay)]);
  if (curve.length > 1) L.push({ v: sma.get(smaDay), side: 'sma', kind: 'sma' });
  const vs = main.map((x) => x[1]);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const pad = Math.max(0, (vs.at(-1) * CC.minSpan - (hi - lo)) / 2); lo -= pad; hi += pad;
  const span = hi - lo, dist = (v) => Math.max(v - hi, lo - v, 0), rank = { kurs: 0, buy: 1, main: 2, entry: 2, zone: 3, ath: 3, sma: 3 };
  const bend = curve.length > 1 ? [Math.min(...curve.map((p) => p[1])), Math.max(...curve.map((p) => p[1]))].map((v) => ({ v, kind: 'sma' })) : [];
  for (const l of [{ v: kurs, kind: 'kurs' }, ...L.filter((l) => l.kind !== 'sma'), ...(zone ? [{ v: zone.lo, kind: 'buy' }] : []), ...bend].sort((x, y) => rank[x.kind] - rank[y.kind] || dist(x.v) - dist(y.v))) if (Math.max(hi, l.v) - Math.min(lo, l.v) <= Math.max(span * CC.grow[l.kind], rank[l.kind] < 3 ? kurs * CC.near : 0)) { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); }
  const out = (v) => (v > hi ? 1 : v < lo ? -1 : 0);
  for (const l of L) { l.pct = (l.v / kurs - 1) * 100; l.out = out(l.v); }
  return {
    from: all[i0][0], to: all[i1][0], n, a, b, step, main, ticks, last: all[i1][1], chg: (main.at(-1)[1] / main[0][1] - 1) * 100,
    sma: curve.length > 1 ? curve : [], buy: zone, cloud: b < 252 ? priceCloud(all) : null, all, kurs, kursOut: out(kurs), ath, lo, hi, levels: L.sort((x, y) => y.v - x.v),
  };
}

/**
 * Zeitleiste: jüngere Zeit bekommt mehr Platz (Potenz 0,6), sonst wären 6 Monate bei 15 Jahren Historie nur 10 px breit.
 * → x(back) in 0…1 und back(x) in Handelstagen vor heute.
 */
export const POW = 0.6;
export const stripX = (back, n) => 1 - (Math.max(0, back) / Math.max(1, n - 1)) ** POW;
export const stripBack = (x, n) => (1 - Math.max(0, Math.min(1, x))) ** (1 / POW) * (n - 1);
/** Graue Linie in m gleich breiten Schritten: Mittelwert je Schritt, wo mehrere Tage hineinfallen, sonst zwischen zwei Tagen verbunden. → [Preis] */
export function stripLine(all, m) {
  const n = all.length, at = (i) => { const k = Math.max(0, Math.min(n - 1, i)), f = Math.floor(k), g = Math.min(n - 1, f + 1); return all[f][1] + (all[g][1] - all[f][1]) * (k - f); };
  return Array.from({ length: m }, (_, k) => {
    const i = n - 1 - stripBack(k / (m - 1), n), l = n - 1 - stripBack((k - 0.5) / (m - 1), n), r = n - 1 - stripBack((k + 0.5) / (m - 1), n);
    if (k === 0 || k === m - 1 || r - l < 2) return at(i);
    let s = 0, c = 0; for (let d = Math.ceil(l); d <= r; d++) if (all[d]) { s += all[d][1]; c++; }
    return c ? s / c : at(i);
  });
}
