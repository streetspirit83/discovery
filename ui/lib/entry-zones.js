/**
 * Kauf- und Verkaufszonen je Titel (seit 25.12.2026, Vorgabe David) — reine Rechnung, alle Preise in EINER Währung (der Anzeige).
 *
 *   Kauf 1/2     nächste Preiszonen (price-cluster.js: mindestens zwei Levels dicht beieinander) unter dem Kurs, höchstens `maxDown` % entfernt
 *   Verkauf 1/2  nächste Preiszonen über dem Kurs, höchstens `maxUp` %; ohne Zone das 52W-/Allzeithoch, darüber 3 ATR
 *   Stopp        `stopAtr` ATR unter Kauf 1, mindestens 1 ATR und 2 % unter dem Einstieg (wie im Momentum-Einstieg), daneben die Vorgabe −15 % (TR.stop) vom Einstieg
 *   Ausbruch     Schluss über dem 52-Wochen-Hoch, nur bei starkem Momentum und höchstens `near52` % entfernt
 *
 * Was belegt ist (claude/test-supres-analysten-firmenzahlen.md, US-Titel): Der Kurs dreht an diesen Zonen NICHT häufiger als an Zufallsmarken. Nützlich
 * sind sie für Abstand, Chance-Risiko und Stopp. Reine Anzeige, zählt in keinem Score.
 */
export const EZ = { halfAtr: 0.25, halfPct: 0.4, gapAtr: 0.5, maxDown: 25, maxUp: 40, stopAtr: 0.5, minAtr: 1, minRisk: 2, near52: 10, blueSkyAtr: 3 };
const num = (v) => (v != null && Number.isFinite(+v) && +v > 0 ? +v : null);

/** @param pc Ergebnis von computePriceClusters · @param o { kurs, stopPct, strong } → { buys, sells, state, dist, stop, stopRule, ref, breakout } oder null */
export function entryZones(tv, pc, { kurs, stopPct = 15, strong = false } = {}) {
  const p = num(kurs);
  if (!tv || !p) return null;
  const atr = num(tv.atr) ?? (num(tv.atrp) ? p * tv.atrp / 100 : p * 0.03);
  const half = Math.max(EZ.halfAtr * atr, p * EZ.halfPct / 100), pct = (v) => (v / p - 1) * 100;
  const zone = (lo, hi, basis) => { const m = (lo + hi) / 2, h = Math.max((hi - lo) / 2, half); return { lo: m - h, hi: m + h, mid: m, basis }; };
  const all = (pc?.clusters ?? []).map((z) => ({ ...zone(z.lo, z.hi, z.members.map((m) => m.label)), at: z.mid }));
  const pick = (list, far) => {
    const a = list[0] ?? null;
    return a ? [a, list.slice(1).find((z) => far(a, z))].filter(Boolean) : [];
  };
  const buys = pick(all.filter((z) => z.at <= p && -pct(z.mid) <= EZ.maxDown).sort((a, b) => b.mid - a.mid), (a, z) => a.lo - z.hi >= EZ.gapAtr * atr);
  if (!buys.length) {
    const l = [['SMA20', tv.sma20], ['SMA50', tv.sma50], ['SMA100', tv.sma100], ['SMA200', tv.sma200], ['52W-T', tv.price_52_week_low]]
      .map(([k, v]) => [k, num(v)]).filter(([, v]) => v && v <= p && -pct(v) <= EZ.maxDown).sort((a, b) => b[1] - a[1])[0];
    if (l) buys.push(zone(l[1], l[1], [l[0]]));
  }
  const sells = pick(all.filter((z) => z.at > p && pct(z.mid) <= EZ.maxUp).sort((a, b) => a.mid - b.mid), (a, z) => z.lo - a.hi >= EZ.gapAtr * atr);
  if (!sells.length) {
    const h = [['52W-H', num(tv.price_52_week_high)], ['ATH', num(tv.high_all)]].filter(([, v]) => v && v > p * 1.002 && pct(v) <= EZ.maxUp).sort((a, b) => a[1] - b[1])[0];
    sells.push(h ? zone(h[1], h[1], [h[0]]) : { ...zone(p + EZ.blueSkyAtr * atr, p + EZ.blueSkyAtr * atr, [`${EZ.blueSkyAtr} ATR, keine Zone darüber`]), open: true });
  }
  // Liegen die Zonen um den Kurs so dicht, dass sie sich überlappen, trennt sie die Mitte.
  const b = buys[0] ?? null, s = sells[0];
  if (b && b.hi > s.lo) { const m = (b.hi + s.lo) / 2; b.hi = m; s.lo = m; }
  const state = b && p >= b.lo && p <= b.hi ? 'buy' : p >= s.lo ? 'sell' : 'between';
  const ref = !b ? p : state === 'buy' ? p : b.mid;
  const stop = b ? Math.min(b.lo - EZ.stopAtr * atr, ref - Math.max(EZ.minAtr * atr, ref * EZ.minRisk / 100)) : null;   // nie enger als eine Tagesspanne, sonst täuscht das CRV
  const hi52 = num(tv.price_52_week_high);
  return { buys, sells, state, kurs: p, atr, ref, stop, stopRule: ref * (1 - stopPct / 100), pct,
    distBuy: b ? pct(b.hi) : null, distSell: pct(s.lo),
    crv: stop && ref > stop ? (s.lo - ref) / (ref - stop) : null,
    breakout: strong && hi52 && hi52 >= p && pct(hi52) <= EZ.near52 ? hi52 : null };
}
