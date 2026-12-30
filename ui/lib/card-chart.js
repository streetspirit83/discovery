/**
 * Schematische Kursgrafik der aufgeklappten Karte (seit 30.12.2026, Vorgabe David). Reine Rechnung, Zeichnung in components/card-chart.js.
 * Oben immer 10 Handelstage, jeder Tag gleich breit (heute anteilig nach Uhrzeit); unten die ganze LS-Historie, darin wählt ein verschiebbares Fenster die 10 Tage.
 * Tagesverläufe kommen aus den Nacht-Snapshots (`ls_history`) und dem heutigen LS-Verlauf, ältere Tage haben nur den Schlusskurs.
 * Alle Preise in EUR, sonst in der Heimatwährung (dann nur gespeicherte Kerzen). Linien aus `rangeView`/`buildRangeItem`, wie Liste und grosser Chart.
 */
import { isWeekend } from './market-calendar.js?v=20261230a';

/** `grow`: Linien dürfen die Preisachse höchstens auf das 2,5-Fache der Kursspanne dehnen, sonst wirkt der Kurs wie ein Strich; weiter entfernte stehen am Rand. */
export const CC = { days: 10, extra: 2, same: 0.015, athSame: 0.003, grow: 2.5, minSpan: 0.02, jump: 1.6, open: 450, close: 1380 };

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
/** Höchstens n Punkte, erster und letzter bleiben. */
export const thin = (a, n) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]));

/** Zählt der LS-Kurs? Ja, sobald er mindestens so jung ist wie die Historie. */
const useQuote = (hist, q) => q?.price > 0 && (!hist?.length || (q.day && q.day >= hist.at(-1)[0]));
/** Kurs, den die Grafik zeigt: damit rechnet die Karte auch Support und Resistance. */
export const cardPrice = (hist, quote) => (useQuote(hist, quote) ? quote.price : hist?.at(-1)?.[1] ?? null);
/** Wie weit das Fenster zurückgeschoben werden kann (Handelstage). */
export const maxOffset = (days) => Math.max(0, days - CC.days - 1);

/**
 * → { from, to, day, off, maxOff, main:[[x 0…1, Preis]], ticks:[x], chg, last, strip, stripFrom, kurs, ath, lo, hi, levels:[{v, side, kind, ath?, out, pct}] } | null.
 * `hist` [[Tag, Preis]], `quote` {price, series, high, day, min = Berliner Minuten des Abrufs}, `intraday` Map Tag → Kurse,
 * `off` = Handelstage, die das Fenster vor heute endet, `range` {sup, res}, `clusters` [Preis], `ath` Preis.
 */
export function cardChart({ hist, quote = null, intraday = null, off = 0, range = {}, clusters = [], ath = null }) {
  hist = hist ?? [];
  const q = useQuote(hist, quote) ? quote : null, ser = (q?.series ?? []).filter((v) => v > 0);
  const all = q ? [...hist.filter(([t]) => t < q.day), [q.day, q.price]] : hist;
  if (all.length < 2) return null;
  // Allzeithoch: Der TV-Stand kann Stunden alt sein oder erst später beginnen, deshalb zählen auch LS-Historie und heutiger Verlauf.
  ath = Math.max(ath > 0 ? ath : 0, ...all.map((x) => x[1]), ...(q ? [q.high ?? 0, ...ser] : []));
  const kurs = all.at(-1)[1], maxOff = maxOffset(all.length);
  off = Math.max(0, Math.min(maxOff, Math.round(off)));
  const end = all.length - off, days = all.slice(Math.max(1, end - CC.days), end), prev = all[Math.max(1, end - CC.days) - 1];
  // Laufender Tag nur so breit, wie er schon gehandelt wurde: vor der US-Eröffnung stehen viele Kurse still und zögen sonst eine lange gerade Linie.
  const part = q && off === 0 && q.min != null ? Math.max(0.15, Math.min(1, (q.min - CC.open) / (CC.close - CC.open))) : 1;
  const total = days.length - 1 + part, main = [[0, prev[1]]], ticks = [];
  days.forEach(([t, v], i) => {
    const today = q && t === q.day, w = i === days.length - 1 ? part : 1, s = today ? ser : (intraday?.get(t) ?? []).filter((x) => x > 0);
    if (i) ticks.push(i / total);
    if (s.length > 1) s.forEach((x, j) => main.push([(i + ((j + 1) / s.length) * w) / total, x]));
    if (s.length > 1) main[main.length - 1][1] = v; else main.push([(i + w) / total, v]);
  });

  // Linien: nächster Support/Resistance, höchstens zwei weitere Zonen je Seite, Allzeithoch immer mit seinem genauen Wert.
  const same = (a, b) => Math.abs(a / b - 1) < CC.same, L = [];
  for (const side of ['sup', 'res']) if (range[side] > 0) L.push({ v: range[side], side, kind: 'main' });
  const twin = L.find((l) => Math.abs(l.v / ath - 1) < CC.athSame);
  if (twin) { twin.ath = true; twin.v = ath; } else L.push({ v: ath, side: 'ath', kind: 'ath' });
  const vs = main.map((x) => x[1]);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const pad = Math.max(0, (vs.at(-1) * CC.minSpan - (hi - lo)) / 2); lo -= pad; hi += pad;
  const room = (hi - lo) * CC.grow, dist = (v) => Math.max(v - hi, lo - v, 0);
  for (const l of [...L].sort((a, b) => dist(a.v) - dist(b.v))) if (Math.max(hi, l.v) - Math.min(lo, l.v) <= room) { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); }
  for (const dir of [-1, 1]) {
    const c = clusters.filter((v) => (dir > 0 ? v > kurs : v < kurs) && v >= lo && v <= hi && !L.some((l) => same(l.v, v))).sort((a, b) => Math.abs(a - kurs) - Math.abs(b - kurs));
    for (const v of c.slice(0, CC.extra)) L.push({ v, side: dir > 0 ? 'res' : 'sup', kind: 'zone' });
  }
  const out = (v) => (v > hi ? 1 : v < lo ? -1 : 0);
  for (const l of L) { l.pct = (l.v / kurs - 1) * 100; l.out = out(l.v); }
  return {
    from: days[0][0], to: days.at(-1)[0], off, maxOff, n: all.length, main, ticks, last: days.at(-1)[1], chg: (days.at(-1)[1] / prev[1] - 1) * 100,
    strip: maxOff >= CC.days ? thin(all, 150) : null, stripFrom: all[0][0], kurs, kursOut: out(kurs), ath, lo, hi, levels: L.sort((a, b) => b.v - a.v),
  };
}
