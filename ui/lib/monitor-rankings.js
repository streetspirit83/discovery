/**
 * Ranglisten im Monitor (seit 25.12.2026, Vorgabe David): die neuen Indikatoren statt Bias, Health und Trend-Radar. Reine Logik, ohne KI.
 *   both   Score und Substanz ab 67, geordnet nach dem schwächeren Wert (wie die Watchlist-Plätze der Rotation)
 *   score  Score (Trade bis 3 Monate) · substance  Substanz (Anlage 2–3 Jahre) · entry  Momentum-Einstieg ab Stufe „nahe“
 * Das KI-Wochenranking und die Tagessieger rechnen weiter mit lib/rankings-filter.js.
 */
import { newScores } from './new-scores.js?v=20261225d';
import { momentumEntry, meHit } from './momentum-entry.js?v=20261225c';
import { trendRisk } from './trend-risk.js?v=20261225d';

export const MR_LISTS = [
  { key: 'both', label: 'Beides', question: 'Wer ist als Trade und als Anlage stark?', score: (m) => (m.score >= 67 && m.sub >= 67 ? Math.min(m.score, m.sub) : null) },
  { key: 'score', label: 'Score', question: 'Wer ist für die nächsten 3 Monate am stärksten?', score: (m) => m.score },
  { key: 'substance', label: 'Substanz', question: 'Welche Firmen tragen 2–3 Jahre?', score: (m) => m.sub },
  { key: 'entry', label: 'Einstieg', question: 'Wer dreht gerade nach einem Rücksetzer?', score: (m) => (meHit(m.me) ? m.me.score : null) },
];
const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
export function monitorMetrics(c) {
  const s = newScores(c), tw = trendRisk(c);
  return { c, score: num(s.score?.total), sub: num(s.sub?.total), me: momentumEntry(c), tw: num(tw?.score), rsi: num(c.tv_data?.rsi), sector: c.sector ?? null };
}
/** Listen über `cands` (bei Bucket „all“ nur die Watchlist), höchstens `n` Titel und `cap` je Sektor. */
export function monitorRankings(cands, { bucket = 'watch', n = 10, cap = 3 } = {}) {
  const pool = cands.filter((c) => c?.tv_data && (bucket !== 'all' || c._bucket === 'watch')).map(monitorMetrics);
  const lists = MR_LISTS.map((l) => {
    const hits = pool.map((m) => ({ m, v: l.score(m) })).filter((x) => x.v != null).sort((a, b) => b.v - a.v || String(a.m.c.symbol).localeCompare(b.m.c.symbol));
    const by = new Map(), items = [];
    for (const x of hits) {
      const k = x.m.sector ?? '–';
      if ((by.get(k) ?? 0) >= cap) continue;
      by.set(k, (by.get(k) ?? 0) + 1);
      items.push({ rank: items.length + 1, c: x.m.c, m: x.m, score: x.v });
      if (items.length >= n) break;
    }
    return { key: l.key, label: l.label, question: l.question, passed: hits.length, items };
  });
  const seen = new Map();
  for (const l of lists) for (const it of l.items) seen.set(it.c, [...(seen.get(it.c) ?? []), l.key]);
  for (const l of lists) for (const it of l.items) it.lists = seen.get(it.c);
  return { pool: pool.length, lists, points: pool };
}
