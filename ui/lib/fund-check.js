/**
 * Reiter Fund. im Detail-Sheet: vier Fragen mit Urteil und Branchenvergleich (seit 29.12.2026, Vorgabe David) — reine Logik, kein DOM.
 *
 * Punkte je Kennzahl 0–100 über feste Stützstellen (`scale`), je Frage das gewichtete Mittel (`w`; ohne `w` nur Anzeige). Ausnahme Preis:
 * Dort gilt der Preis-Teil der Substanz, solange er vorliegt, damit im Reiter nicht zwei Urteile stehen. Stufen wie Score und Substanz (67/33).
 * Vergleich: eigene Titel desselben Sub-Sektors, unter `FC.minPeers` ersatzweise der Sektor; je Firma ein Listing, ohne ETFs.
 * Die Stützstellen sind gesetzt und nicht im Rückblick geprüft. Reine Anzeige: zählt weder in Substanz noch Score noch Rotation.
 */
import { SCORE_NEU } from './score-neu.js?v=20261225d';
import { normCompanyName } from './merkliste-import.js?v=20261202g';

export const FC = { minPeers: 5, strong: SCORE_NEU.strong, weak: SCORE_NEU.weak };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/* fmt: g = Wachstum mit Vorzeichen, p = Prozent, x = Vielfaches. low = niedriger ist besser; ein negativer Wert gilt dort als schlecht
   (`neg` = Text dafür) oder als fehlend (Bewertung bei Verlust). fy = Ersatzfeld aus dem letzten Geschäftsjahr. fin = passt auch bei Finanzwerten. */
export const QUESTIONS = [
  { key: 'wachstum', title: 'Wächst sie?', items: [
    { f: 'total_revenue_yoy_growth_ttm', fy: 'total_revenue_yoy_growth_fy', label: 'Umsatz', fmt: 'g', w: 2, fin: true, scale: [[-10, 0], [0, 25], [5, 45], [10, 62], [20, 85], [35, 100]] },
    { f: 'earnings_per_share_diluted_yoy_growth_ttm', fy: 'earnings_per_share_diluted_yoy_growth_fy', label: 'Gewinn je Aktie', short: 'Gewinn', fmt: 'g', w: 2, fin: true, scale: [[-40, 0], [0, 30], [10, 55], [20, 72], [40, 90], [80, 100]] },
    { f: 'ebitda_yoy_growth_ttm', fy: 'ebitda_yoy_growth_fy', label: 'EBITDA', fmt: 'g', w: 1, scale: [[-30, 0], [0, 30], [10, 55], [20, 75], [40, 100]] },
    { f: 'free_cash_flow_yoy_growth_ttm', fy: 'free_cash_flow_yoy_growth_fy', label: 'Freier Cashflow', short: 'FCF', fmt: 'g' },
  ] },
  { key: 'ertrag', title: 'Verdient sie gut?', items: [
    { f: 'return_on_invested_capital', fy: 'return_on_invested_capital_fy', label: 'ROIC', fmt: 'p', w: 2, scale: [[-5, 0], [0, 12], [8, 45], [15, 72], [25, 92], [35, 100]] },
    { f: 'operating_margin', label: 'OP-Marge', fmt: 'p', w: 1, scale: [[-5, 0], [0, 15], [8, 42], [15, 66], [25, 88], [35, 100]] },
    { f: 'free_cash_flow_margin_ttm', fy: 'free_cash_flow_margin_fy', label: 'FCF-Marge', fmt: 'p', w: 1, scale: [[-5, 0], [0, 18], [5, 42], [10, 63], [20, 88], [30, 100]] },
    { f: 'after_tax_margin', label: 'Netto-Marge', fmt: 'p', fin: true, wFin: 1, scale: [[-5, 0], [0, 15], [10, 45], [20, 72], [35, 100]] },
    { f: 'gross_margin', label: 'Brutto-Marge', fmt: 'p' },
    { f: 'return_on_equity', label: 'ROE', fmt: 'p', fin: true, wFin: 2, scale: [[-5, 0], [0, 12], [8, 42], [12, 62], [18, 85], [25, 100]] },
  ] },
  { key: 'bilanz', title: 'Steht sie solide?', items: [
    { f: 'total_debt_to_ebitda_fy', label: 'Schulden/EBITDA', short: 'Schulden/EBITDA', fmt: 'x', low: true, neg: 'EBITDA negativ', w: 2, scale: [[0, 100], [1, 85], [2, 67], [4, 33], [6, 10], [8, 0]] },
    { f: 'debt_to_equity', label: 'Schulden/Eigenkapital', short: 'Schulden/EK', fmt: 'x', low: true, neg: 'EK negativ', w: 1, scale: [[0, 100], [0.5, 75], [1, 55], [1.5, 40], [3, 10], [4, 0]] },
    { f: 'current_ratio', label: 'Liquidität', fmt: 'x', w: 1, scale: [[0.5, 0], [1, 35], [1.5, 65], [2, 85], [3, 100]] },
    { f: 'share_buyback_ratio_fy', label: 'Rückkäufe', fmt: 'g' },
  ] },
  { key: 'preis', title: 'Ist der Preis fair?', words: ['günstig', 'mittel', 'teuer'], items: [
    { f: 'pe_ttm', label: 'KGV', fmt: 'x', low: true, w: 1, fin: true, scale: [[8, 100], [15, 70], [22, 50], [30, 33], [50, 8], [70, 0]] },
    { f: 'enterprise_value_ebitda_ttm', label: 'EV/EBITDA', fmt: 'x', low: true, w: 1, scale: [[5, 100], [10, 70], [15, 50], [20, 33], [30, 8], [40, 0]] },
    { f: 'price_free_cash_flow_ttm', label: 'Kurs/FCF', fmt: 'x', low: true, w: 1, scale: [[8, 100], [15, 70], [22, 50], [32, 33], [50, 8], [70, 0]] },
    { f: 'price_revenue_ttm', label: 'Kurs/Umsatz', fmt: 'x', low: true },
  ] },
];

/** Punkte 0–100 zwischen den Stützstellen, an den Enden gekappt. */
export function points(scale, v) {
  if (v == null || !scale) return null;
  if (v <= scale[0][0]) return scale[0][1];
  for (let i = 1; i < scale.length; i++) {
    const [x1, y1] = scale[i];
    if (v <= x1) { const [x0, y0] = scale[i - 1]; return y0 + ((v - x0) / (x1 - x0)) * (y1 - y0); }
  }
  return scale[scale.length - 1][1];
}
/** Wert einer Kennzahl: { v, fy, bad } oder null. `bad` = negativ, wo niedrig gut wäre (kein Maß, aber ein schlechtes Zeichen). */
export function valueOf(tv, it) {
  let v = num(tv?.[it.f]), fy = false;
  if (v == null && it.fy) { v = num(tv?.[it.fy]); fy = v != null; }
  if (v == null) return null;
  if (it.low && v < 0) return it.neg ? { v, fy, bad: true } : null;
  if (it.low && !it.neg && v === 0) return null;
  return { v, fy, bad: false };
}
const quant = (s, q) => { const p = (s.length - 1) * q, i = Math.floor(p); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (p - i); };
const isFund = (c) => c?.tv_data?.instrument_type === 'fund' || c?.asset_type === 'ETF';
const levelOf = (s) => (s == null ? null : s >= FC.strong ? 2 : s >= FC.weak ? 1 : 0);

/** Vergleichstitel: { group, level: 'sub'|'sec', peers } — `peers` leer, wenn auch der Sektor zu klein ist. */
export function fundPeers(c, universe = []) {
  const idOf = (x) => normCompanyName(x.name ?? x.tv_data?.description) || `${x.symbol}:${x.exchange}`;
  const seen = new Set([idOf(c)]), sec = [], sub = [];
  for (const p of universe) {
    if (!c.sector || p?.sector !== c.sector || !p.tv_data || isFund(p) || p.id === c.id || (p.symbol === c.symbol && p.exchange === c.exchange)) continue;
    const id = idOf(p);
    if (seen.has(id)) continue;
    seen.add(id); sec.push(p);
    if (c.sub_sector && p.sub_sector === c.sub_sector) sub.push(p);
  }
  if (sub.length >= FC.minPeers) return { group: c.sub_sector, level: 'sub', peers: sub };
  return { group: c.sector ?? null, level: 'sec', peers: sec.length >= FC.minPeers ? sec : [] };
}
/** Lage gegen die Vergleichstitel, rechts = besser: { pos, med, dots:[{pos, sym, v}], median, better, n } oder null. */
export function compare(it, val, peers) {
  const list = peers.map((p) => ({ sym: p.symbol, x: valueOf(p.tv_data, it) })).filter((p) => p.x);
  const ok = list.filter((p) => !p.x.bad).map((p) => p.x.v).sort((a, b) => a - b);
  if (!val || ok.length < FC.minPeers) return null;
  /* Median über alle, die schlechten (negativen) am schlechten Ende. */
  const worst = Infinity, all = [...ok, ...list.filter((p) => p.x.bad).map(() => worst)];
  const mid = all.length >> 1, mRaw = all.length % 2 ? all[mid] : (all[mid - 1] + all[mid]) / 2;
  let lo = quant(ok, 0.08), hi = quant(ok, 0.92);
  if (!(hi > lo)) { const d = Math.abs(lo) * 0.1 || 1; lo -= d; hi += d; }
  const posOf = (v, bad) => { if (bad || v === worst) return 2; const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return 6 + (it.low ? 1 - t : t) * 88; };
  const cur = val.bad ? worst : val.v;
  return { pos: posOf(val.v, val.bad), med: posOf(mRaw, false), median: mRaw === worst ? null : mRaw, n: list.length,
    dots: list.map((p) => ({ pos: posOf(p.x.v, p.x.bad), sym: p.sym, v: p.x.v })),
    better: cur === mRaw ? null : it.low ? cur < mRaw : cur > mRaw };
}

/**
 * { questions:[{ key, title, score, level 0–2, word, items:[{ it, val, cmp }], facts, better, of }], group, peerLevel, nPeers, better, of, finance }.
 * `sub` = Substanz des Titels (newScores(c).sub).
 */
export function fundCheck(c, universe = [], sub = null) {
  const tv = c?.tv_data ?? {}, finance = c?.sector === 'Finance';
  const { group, level: peerLevel, peers } = fundPeers(c, universe);
  let better = 0, of = 0;
  const questions = QUESTIONS.map((q) => {
    const items = q.items.filter((it) => !finance || it.fin).map((it) => { const val = valueOf(tv, it); return { it, val, cmp: compare(it, val, peers) }; }).filter((x) => x.val);
    let s = 0, w = 0;
    for (const { it, val } of items) {
      const g = finance ? it.wFin ?? it.w : it.w;
      if (!g) continue;
      s += g * (val.bad ? 0 : points(it.scale, val.v)); w += g;
    }
    const score = q.key === 'preis' && num(sub?.preis) != null ? sub.preis : w ? Math.round(s / w) : null;
    const level = levelOf(score), rated = items.filter((x) => x.cmp?.better != null), up = rated.filter((x) => x.cmp.better).length;
    better += up; of += rated.length;
    return { key: q.key, title: q.title, score, level, word: level == null ? null : (q.words ?? ['stark', 'mittel', 'schwach'])[2 - level], items, better: up, of: rated.length };
  });
  return { questions, group, peerLevel, nPeers: peers.length, better, of, finance };
}

const FIRMA = ['Schwache Firma', 'Ordentliche Firma', 'Gute Firma'], PREIS = ['hoher Preis', 'mittlerer Preis', 'günstiger Preis'];
/** „Gute Firma, hoher Preis“ aus den beiden Teilen der Substanz; null ohne Substanz. */
export const headline = (sub) => (num(sub?.firma) == null || num(sub?.preis) == null ? null : `${FIRMA[levelOf(sub.firma)]}, ${PREIS[levelOf(sub.preis)]}`);
