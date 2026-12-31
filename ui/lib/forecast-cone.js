/**
 * Wahrscheinlichkeits-Kegel (seit 31.12.2026, Vorgabe David): alle Ansätze des Reiters „Prog.“ zu einem Mittelweg zusammengelegt, darum der wahrscheinliche Bereich. Reine Logik, reine Anzeige,
 * ohne Einfluss auf Prognose-Ring, Score, Regel, Alarme. Alles relativ zum heutigen Kurs (Log-Rendite), deshalb währungsfrei.
 *
 * Mitte = gewichtetes Mittel (CONE.w): marktüblicher Verlauf · Momentum (Drift aus tv-forecast.js) · Analystenziel (12 Monate) · fairer Kurs (halber Weg in 12 Monaten) · Formation (3 Monate,
 *   gemessene Häufigkeit × Ziel). Fehlt ein Ansatz, geht sein Gewicht an den marktüblichen Verlauf. Kein Ansatz zieht weiter als eine übliche Schwankung, alle zusammen höchstens eine halbe.
 * Breite = CONE.k × (ATRP ÷ 2,5)^−CONE.g × Tagesschwankung × √Tage. Geprüft mit tools/backtest/formations/cone.mjs (1.122 Aktien, 10 Jahre): angepasst an der ersten Hälfte, in der zweiten lagen
 *   51–52 % im inneren (50 %) und 79–81 % im äußeren Kegel (80 %), über 1 bis 12 Monate; bei ATRP über 5 % nur 72–75 %. Geprüft ist die Breite mit marktüblichem Verlauf und Momentum.
 *   Die übrigen Gewichte sind gesetzt: Für Analystenziel und fairen Kurs gibt es keine Historie, die Formation verschob im Rückblick nichts, Momentum allein verschlechterte die Mitte.
 */
import { cumulativeDrift, normCdf } from './tv-forecast.js?v=20260819a';
import { FM } from './formation-scenarios.js?v=20261231zc';

export const CONE = { w: { market: 30, model: 25, analyst: 20, fair: 15, form: 10 }, market: 0.00028, k: 0.92, g: 0.4, atr: 2.5, cap: 0.5, z50: 0.674, z80: 1.282, formDays: 63, days: 252 };
export const CONE_NAME = { market: 'Marktüblich', model: 'Momentum', analyst: 'Analysten', fair: 'Fairer Kurs', form: 'Formation' };
const clamp = (v, m) => Math.max(-m, Math.min(m, v)), lg = (v) => (v > 0 && Number.isFinite(v) ? Math.log(v) : null);

/** Erwartete Log-Rendite der Formation über 3 Monate aus den gemessenen Häufigkeiten: Ziel erreicht oder zurück zur Mitte. null ohne Kursziel auf mindestens einer Seite. */
export function formationPull(m) {
  const f = m && FM[m.key]; if (!f || !(m.close > 0) || m.hit) return null;
  const mid = (m.hi + m.lo) / 2, side = (d) => { const goal = d > 0 ? m.up : m.down, g = (d > 0 ? f.goalUp : f.goalDown) / 100; return goal > 0 && g > 0 ? g * Math.log(goal / m.close) + (1 - g) * Math.log(mid / m.close) : null; };
  if (m.state === 'up' || m.state === 'down') return side(m.state === 'up' ? 1 : -1);
  if (m.state !== 'forming') return null;
  const u = side(1), d = side(-1); return u == null && d == null ? null : (f.up / 100) * (u ?? 0) + (f.down / 100) * (d ?? 0);
}

/**
 * @param o { sigmaD, driftD (beide aus buildForecast), analyst, fair = Kursziel ÷ Kurs, marks (formationMarks) }
 * @returns null | { at(t) → { mid, lo50, hi50, lo80, hi80 } als Faktor zum Kurs, above(ziel, t) %, touch(ziel, t) %, parts: [{ key, name, w, pull }] }  `pull` = eigene Erwartung in 12 Monaten in % (Formation: 3)
 */
export function buildCone({ sigmaD, driftD = 0, analyst = null, fair = null, marks = null }) {
  if (!(sigmaD > 0)) return null;
  const s = CONE.k * ((sigmaD / 0.8 * 100) / CONE.atr) ** -CONE.g * sigmaD, sig = (t) => s * Math.sqrt(t), a = lg(analyst), v = lg(fair), fo = formationPull(marks);
  const src = { market: (t) => CONE.market * t, model: (t) => cumulativeDrift(driftD, t), analyst: a == null ? null : (t) => (a * t) / 252, fair: v == null ? null : (t) => (v * t) / 504, form: fo == null ? null : (t) => fo * Math.min(1, t / CONE.formDays) };
  const w = { ...CONE.w }; for (const k of Object.keys(w)) if (!src[k]) { w.market += w[k]; w[k] = 0; }
  const mu = (t) => (t > 0 ? clamp(Object.keys(w).reduce((x, k) => x + (w[k] ? (w[k] / 100) * clamp(src[k](t), sig(t)) : 0), 0), CONE.cap * sig(t)) : 0);
  const above = (r, t) => (1 - normCdf((Math.log(r) - mu(t)) / sig(t))) * 100;
  return {
    at: (t) => { const m = mu(t), q = t > 0 ? sig(t) : 0, e = (z) => Math.exp(m + z * q); return { mid: e(0), lo50: e(-CONE.z50), hi50: e(CONE.z50), lo80: e(-CONE.z80), hi80: e(CONE.z80) }; }, above,
    /** Kurs erreicht das Ziel irgendwann bis Tag t (Spiegelungsprinzip, Näherung). */
    touch: (r, t) => (r === 1 ? 100 : Math.min(100, 2 * (r > 1 ? above(r, t) : 100 - above(r, t)))),
    parts: Object.keys(w).filter((k) => w[k]).map((k) => ({ key: k, name: CONE_NAME[k], w: w[k], pull: (Math.exp(src[k](k === 'form' ? CONE.formDays : 252)) - 1) * 100 })),
  };
}
/** Kegel als SVG-Teile: äußerer und innerer Bereich plus Mittelweg. `X` Tag → px, `Y` Preis → px. */
export function coneSVG(cone, price, days, X, Y) {
  const n = 24, ts = Array.from({ length: n + 1 }, (_, i) => days * (i / n) ** 2), c = ts.map((t) => cone.at(t)), f = (v) => v.toFixed(1), P = (k) => c.map((q, i) => `${f(X(ts[i]))},${f(Y(q[k] * price))}`), band = (z) => `<polygon points="${[...P(`hi${z}`), ...P(`lo${z}`).reverse()].join(' ')}" class="kg-${z}"/>`;
  return { bands: band(80) + band(50), mid: `<polyline points="${P('mid').join(' ')}" class="kg-mid"/>` };
}
/** Neigung im Klartext: Chance über dem heutigen Kurs. */
export const leanText = (p) => (p >= 60 ? 'aufwärts' : p >= 53 ? 'leicht aufwärts' : p > 47 ? 'offen' : p > 40 ? 'leicht abwärts' : 'abwärts');
