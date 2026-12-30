/**
 * Schematische Kursgrafik der aufgeklappten Karte (seit 30.12.2026, Vorgabe David). Reine Rechnung, Zeichnung in components/card-chart.js.
 * Ohne Live: 12 Monate gross, darunter die ganze LS-Historie als Streifen. Mit Live: 9 Handelstage davor + heute, Streifen = 12 Monate.
 * Alle Preise in EUR, sonst in der Heimatwährung (dann nur gespeicherte Kerzen). Linien aus `rangeView`/`buildRangeItem`, wie Liste und grosser Chart.
 */
import { isWeekend } from './market-calendar.js?v=20261230a';

export const CC = { days: 9, extra: 2, same: 0.015, athSame: 0.003, near: 0.35, strip: 1.15, athPad: 0.15, jump: 1.6 };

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
const back = (day, months) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };
const span = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
/** Höchstens n Punkte, erster und letzter bleiben. */
export const thin = (a, n) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]));

/** Zählt der LS-Kurs mehr als der letzte Wert der Historie? Ohne Live kann er am selben Tag Stunden alt sein. */
const newer = (hist, q, live) => q?.price > 0 && (!hist?.length || (q.day && (live ? q.day >= hist.at(-1)[0] : q.day > hist.at(-1)[0])));
/** Kurs, den die Grafik zeigt: damit rechnet die Karte auch Support und Resistance. */
export const cardPrice = (hist, quote, live) => (newer(hist, quote, live) ? quote.price : hist?.at(-1)?.[1] ?? null);

/**
 * → { mode, from, main:[[x 0…1, Preis]], split, strip, stripFrom, win, kurs, levels:[{v, side, kind, out, pct}] } | null.
 * `hist` [[Tag, Preis]], `quote` {price, series, day}, `range` {sup, res}, `clusters` [Preis], `ath` Preis.
 */
export function cardChart({ hist, quote = null, live = false, range = {}, clusters = [], ath = null }) {
  hist = hist ?? [];
  const ser = (quote?.series ?? []).filter((v) => v > 0), day = quote?.day ?? null, last = hist.at(-1);
  const useLive = live && ser.length > 1 && hist.length > 1;
  const fresh = newer(hist, quote, live);
  if (hist.length + (fresh ? 1 : 0) < 2) return null;
  // Allzeithoch: Der TV-Stand kann Stunden alt sein oder erst später beginnen, deshalb zählen auch LS-Historie und heutiger Verlauf.
  ath = Math.max(ath > 0 ? ath : 0, ...hist.map((x) => x[1]), ...(quote?.price > 0 ? [quote.price, quote.high ?? 0, ...ser] : []));
  const all = fresh ? [...hist.filter(([t]) => t < day), [day, quote.price]] : hist;
  const kurs = useLive ? quote.price : all.at(-1)[1], end = all.at(-1)[0];
  const year = all.filter(([t]) => t >= back(end, 12));
  let main, split = null, from, strip, win;
  if (useLive) {
    const pre = hist.filter(([t]) => t < day).slice(-CC.days);
    split = 0.48;
    main = [...pre.map(([, v], i) => [pre.length > 1 ? (i / (pre.length - 1)) * (split - 0.01) : 0, v]), ...ser.map((v, i) => [split + (i / (ser.length - 1)) * (1 - split), v])];
    main[main.length - 1] = [1, kurs];
    from = pre[0]?.[0] ?? day; strip = year; win = (pre.length + 1) / Math.max(year.length, 1);
  } else {
    main = thin(year, 90).map(([, v], i, a) => [i / (a.length - 1), v]);
    from = year[0][0]; strip = all; win = span(from, end) / Math.max(span(all[0][0], end), 1);
  }
  if (strip.length < 20 || win > 1 / CC.strip) strip = null;

  // Linien: nächster Support/Resistance, höchstens zwei weitere Zonen je Seite, Allzeithoch immer mit seinem genauen Wert.
  const same = (a, b) => Math.abs(a / b - 1) < CC.same, L = [];
  for (const side of ['sup', 'res']) if (range[side] > 0) L.push({ v: range[side], side, kind: 'main' });
  const twin = L.find((l) => Math.abs(l.v / ath - 1) < CC.athSame);
  if (twin) { twin.ath = true; twin.v = ath; } else L.push({ v: ath, side: 'ath', kind: 'ath' });
  const vs = main.map((q) => q[1]);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  for (const l of L) if (l.kind === 'main' && Math.abs(l.v / kurs - 1) <= CC.near) { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); }
  const h = hi - lo || kurs * 0.02;
  for (const l of L) if (l.kind === 'ath' && l.v <= hi + h * CC.athPad) hi = Math.max(hi, l.v);
  for (const dir of [-1, 1]) {
    const c = clusters.filter((v) => (dir > 0 ? v > kurs : v < kurs) && v >= lo && v <= hi && !L.some((l) => same(l.v, v))).sort((a, b) => Math.abs(a - kurs) - Math.abs(b - kurs));
    for (const v of c.slice(0, CC.extra)) L.push({ v, side: dir > 0 ? 'res' : 'sup', kind: 'zone' });
  }
  for (const l of L) { l.pct = (l.v / kurs - 1) * 100; l.out = l.v > hi ? 1 : l.v < lo ? -1 : 0; }
  return { mode: useLive ? 'live' : 'year', from, end, day, main, split, strip: strip && thin(strip, 130), stripFrom: strip?.[0][0] ?? null, win, kurs, ath, lo, hi, levels: L.sort((a, b) => b.v - a.v) };
}
