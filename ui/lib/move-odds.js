/**
 * Chance auf +20 % und Risiko auf −20 % in 3 Wochen (seit 24.12.2026) — reine Logik. Methode und Prüfung: docs/MOVE_ODDS.md.
 *
 * Gemessene Häufigkeit, keine Prognose: Wie oft lag der Schlusskurs in den nächsten 15 Handelstagen mindestens einmal 20 % höher
 * (`up`) bzw. tiefer (`down`), bei Aktien derselben Region mit ähnlicher ATRP? `end` = am 15. Tag noch bei +20 %.
 * Momentum, Woche und Lehrbuchformel verbesserten das Ergebnis nicht. Beide Seiten immer zusammen zeigen.
 *
 * Kurze Historie: Vor dem 14. Handelstag gibt es keine ATRP, dann zählt die mittlere Tagesspanne (`volatility_m`, im Schnitt fast gleich groß).
 * Börsengänge: kein Zuschlag, die Häufigkeiten passten im Rückblick auch im ersten Jahr (docs/IPO_PROXIES.md).
 */
import { regionOf } from './score-neu.js?v=20261225c';

export const MOVE = { pct: 20, days: 15, earnDays: 21 };
/* Stützstellen: mittlere ATRP je Klasse → Häufigkeit in % (EU 2,03 Mio., USA 1,21 Mio. Fälle, 06/2000–12/2026). */
const T = {
  EU: {
    x:    [1.54, 2, 2.49, 2.98, 3.48, 3.98, 4.48, 5.09, 5.94, 6.95, 8.15, 10.01, 18.68],
    up:   [0.4, 0.7, 1.1, 2.1, 3.3, 4.9, 6.7, 9.2, 12.9, 16.6, 20.9, 26.2, 30.8],
    end:  [0.3, 0.5, 0.8, 1.4, 2.3, 3.4, 4.4, 6, 8.3, 10.3, 12.6, 15.2, 16.6],
    down: [0.3, 0.6, 1, 1.7, 2.5, 3.4, 4.8, 6.3, 8.4, 10.9, 14.7, 18.2, 25.2],
  },
  US: {
    x:    [1.54, 2, 2.49, 2.99, 3.48, 3.99, 4.49, 5.1, 5.95, 6.96, 8.16, 10.02, 14.91],
    up:   [0.1, 0.4, 1, 1.9, 3.3, 5.3, 7.5, 10.9, 15, 19.1, 23.4, 28.4, 41.8],
    end:  [0.1, 0.3, 0.7, 1.4, 2.3, 3.6, 5.1, 7.2, 9.6, 12, 14.1, 16.5, 23.9],
    down: [0.3, 0.6, 1, 1.8, 3, 4.3, 5.4, 7.7, 10.8, 14, 18.5, 23.1, 30.9],
  },
};
function at(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys.at(-1);
}

/** { up, end, down, atrp, region, earnings } in % oder null (keine ATRP, ETF). `earnings` = Zahlen in den nächsten 3 Wochen. */
export function moveOdds(c, now = Date.now()) {
  const tv = c?.tv_data, own = Number(tv?.atrp), a = own > 0 ? own : Number(tv?.volatility_m);
  if (!(a > 0) || tv.instrument_type === 'fund' || c.asset_type === 'etf') return null;
  const region = regionOf(c.exchange), t = T[region];
  const e = tv.earnings_next_date, ts = e == null ? NaN : typeof e === 'number' ? e * 1000 : Date.parse(e);
  const d = (ts - now) / 864e5;
  return { up: at(a, t.x, t.up), end: at(a, t.x, t.end), down: at(a, t.x, t.down), estAtrp: !(own > 0), atrp: a, region, earnings: d >= -0.5 && d <= MOVE.earnDays };
}
/** Anzeige ohne Scheingenauigkeit: „<1 %“, sonst ganze Prozent. */
export const oddsText = (v) => (v < 1 ? '<1 %' : `${Math.round(v)} %`);
