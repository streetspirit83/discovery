/**
 * Kurswolke (01.01.2027, Vorgabe David): Wo lag der Kurs in den letzten 12 Monaten am häufigsten? Reine Rechnung aus Tagesschlüssen, ohne Volumen.
 * Glockenkurve je Schlusskurs, aufsummiert. Häufungszone = zusammenhängender Bereich ab halber Höchstdichte. Reine Anzeige, zählt in keinem Score.
 * Nach einem starken Anstieg liegt die Wolke zwangsläufig weit unter dem Kurs, das ist kein Kursziel.
 */
export const CLOUD = { days: 365, min: 120, bins: 72, width: 0.028, floor: 0.006, zone: 0.5, share: 15, max: 2 };

/** `all` [[JJJJ-MM-TT, Preis]], älteste zuerst → { lo, hi, d: [Dichte 0…1 von unten nach oben], zones: [{ lo, hi, share % }], n } | null */
export function priceCloud(all) {
  if (!all?.length) return null;
  const from = new Date(Date.parse(all.at(-1)[0]) - CLOUD.days * 864e5).toISOString().slice(0, 10), v = all.filter(([t, p]) => t > from && p > 0).map((x) => x[1]);
  if (v.length < CLOUD.min) return null;
  const a = Math.min(...v), b = Math.max(...v), s = Math.max((b - a) * CLOUD.width, v.at(-1) * CLOUD.floor), lo = a - 2.5 * s, hi = b + 2.5 * s, w = (hi - lo) / CLOUD.bins;
  const raw = Array.from({ length: CLOUD.bins }, (_, k) => { const m = lo + (k + 0.5) * w; return v.reduce((t, p) => t + Math.exp(-(((p - m) / s) ** 2) / 2), 0); });
  const top = Math.max(...raw), d = raw.map((x) => x / top), zones = [];
  for (let k = 0, i = -1; k <= CLOUD.bins; k++) {
    const on = d[k] >= CLOUD.zone;
    if (on && i < 0) i = k;
    if (!on && i >= 0) { const l = lo + i * w, h = lo + k * w; zones.push({ lo: l, hi: h, share: Math.round((100 * v.filter((p) => p >= l && p < h).length) / v.length) }); i = -1; }
  }
  return { lo, hi, d, n: v.length, zones: zones.filter((z) => z.share >= CLOUD.share).sort((x, y) => y.share - x.share).slice(0, CLOUD.max) };
}
