/**
 * SMA200 für die Kursgrafik der aufgeklappten Karte (seit 31.12.2026, Vorgabe David) — reine Logik.
 * Wo die App die SMA200 der Heimatbörse kennt (Tageskerzen, TV-Tageswerte), gilt sie, umgerechnet mit dem gemessenen Verhältnis beider Reihen wie bei
 * `cardFormation`. So passt der Abstand im Bild zu „SMA200“ auf der Karte. Davor rechnet sie aus den Kursen der Grafik; am Übergang gleicht ein auslaufender Faktor an.
 */
import { sma200ByDay } from './trend-span.js?v=20261231f';

const median = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
const N = 200, FADE = 120, OFF = 0.15;

/** Gleitender Mittelwert der letzten 200 Kurse: Map(Tag → Preis), erst ab dem 200. Tag. */
export function rolling200(hist) {
  const out = new Map(); let s = 0;
  (hist ?? []).forEach(([d, v], i) => { s += v - (i >= N ? hist[i - N][1] : 0); if (i >= N - 1) out.set(d, s / N); });
  return out;
}
/** `hist` [[Tag, Preis]] wie in der Grafik, `f` heutiger Umrechnungsfaktor der Heimatwährung (null = unbekannt). → Map(Tag → Preis) */
export function cardSma200(c, hist, f) {
  const own = rolling200(hist);
  if (!(f > 0)) return own;
  const days = [...sma200ByDay(c)].sort((a, b) => (a[0] < b[0] ? -1 : 1)), eur = new Map(hist ?? []);
  if (!days.length) return own;
  const r = [];
  (c.swing_analysis?.ohlc ?? []).forEach((o) => { const e = eur.get(String(o.date).slice(0, 10)); if (e > 0 && o.c > 0) r.push([Date.parse(o.date), e / o.c]); });
  let k = () => f;
  if (r.length >= 20) {
    const a = r.slice(0, 10), b = r.slice(-10), fa = median(a.map((q) => q[1])), fb = median(b.map((q) => q[1])), ta = a[5][0], tb = b[5][0];
    if ([fa, fb].every((v) => Math.abs(v / f - 1) <= OFF)) k = (d) => fa + (fb - fa) * Math.min(1, (Date.parse(d) - ta) / (tb - ta));
  }
  const home = new Map(days.map(([d, v]) => [d, v * k(d)])), first = days[0][0], at = [...own.keys()].filter((d) => d <= first).at(-1), q = at ? home.get(first) / own.get(at) : 1;
  // Passt die Reihe nicht zu den Kursen der Grafik (andere Einheit, anderer Titel), zählt nur die eigene Rechnung.
  if (Math.abs(q - 1) > OFF) return own;
  const old = [...own].filter(([d]) => d < first), n = old.length;
  return new Map([...old.map(([d, v], i) => [d, v * (1 + (q - 1) * Math.max(0, 1 - (n - 1 - i) / FADE))]), ...home]);
}
