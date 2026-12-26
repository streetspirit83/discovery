/**
 * Portfolio › Info (seit 07.12.2026): Termine und Chart-Signale der Portfolio-Titel (reine Logik, kein DOM).
 *
 * Signale = dieselben Rechnungen wie im Monitor, nur je Titel gesammelt:
 *  - Signal-Matrix (`signalColumns`, lib/market-signals.js): Score/Mom./PCHS vs. Vortag, MACD-Dreher,
 *    SMA-Kreuzungen, Trend, Trend-Radar, RSI ≤ 30 / ≥ 70, SMA200 weit drüber/drunter
 *  - Setup der Trade-Spalte (`situationKey`), SMA-Trendumkehr (`smaReversal`), Golden/Death Cross,
 *    Resistance gebrochen (`resBreak1d`), Momentum-Einstieg ab „nahe“ (`momentumEntry`)
 * Termine = nächster Quartalsbericht aus TV (`earnings_next_date`, Epoch s) plus der letzte, wenn er
 * höchstens 7 Tage zurückliegt (`earnings_last_date`).
 */

import { signalColumns } from './market-signals.js?v=20261225k';
import { situationKey, SETUP_TYPES } from './setup-metrics.js?v=20261225o';
import { smaReversal } from './sma-trend-score.js?v=20261225o';
import { resBreak1d } from './res-break.js?v=20261202a';
import { momentumEntry, meHit } from './momentum-entry.js?v=20261225c';

const DAY = 86400000;
const tsOf = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 1e11 ? n * 1000 : n;                   // TV liefert Sekunden
};
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/**
 * @param {Array<{sym:string, name?:string, c:object}>} items  Portfolio-Titel mit Discovery-Kandidat
 * @param {{ ahead?: number, back?: number, now?: number }} [opt]  Fenster in Tagen
 * @returns {Array<{day:number, sym, name, kind:'next'|'past', inDays:number}>} nach Datum
 */
export function earningsEvents(items, { ahead = 90, back = 7, now = Date.now() } = {}) {
  const today = startOfDay(now);
  const out = [];
  for (const { sym, name, c } of items) {
    const tv = c?.tv_data;
    if (!tv) continue;
    const next = tsOf(tv.earnings_next_date), last = tsOf(tv.earnings_last_date);
    if (next != null) {
      const day = startOfDay(next), d = Math.round((day - today) / DAY);
      if (d >= 0 && d <= ahead) out.push({ day, sym, name, kind: 'next', inDays: d });
    }
    if (last != null) {
      const day = startOfDay(last), d = Math.round((day - today) / DAY);
      if (d < 0 && d >= -back && !out.some((e) => e.sym === sym && e.day === day)) out.push({ day, sym, name, kind: 'past', inDays: d });
    }
  }
  return out.sort((a, b) => a.day - b.day || a.sym.localeCompare(b.sym));
}

const TONE = { bull: 'pos', bear: 'neg', extreme: 'warn' };

/**
 * Chart-Signale je Titel. Ein Chip = { label, tone:'pos'|'neg'|'warn'|'info', tip }.
 * @returns {Array<{sym, name, c, chips:Array}>} Titel mit mindestens einem Chip, die mit den meisten zuerst
 */
export function portfolioSignals(items) {
  const cands = items.map((x) => x.c).filter(Boolean);
  const bySym = new Map(items.filter((x) => x.c).map((x) => [x.c, { sym: x.sym, name: x.name, c: x.c, chips: [] }]));
  const add = (c, chip) => bySym.get(c)?.chips.push(chip);

  for (const col of signalColumns(cands)) {
    if (col.key === 'me') continue;               // steht unten mit eigener Beschriftung
    const label = col.label.replace('\n', ' ');
    for (const r of col.rows) add(r.c, { label: `${label}${r.val && r.val !== 'gedreht' ? ` ${r.val}` : col.key.startsWith('macd') ? (col.group === 'bull' ? ' ↑' : ' ↓') : ''}`, tone: TONE[col.group], tip: col.title });
  }
  for (const it of bySym.values()) {
    const { c } = it;
    const k = situationKey(c.tv_data);
    const st = SETUP_TYPES.find((s) => s.key === k);
    if (st) it.chips.unshift({ label: st.label, tone: k === 'below' ? 'neg' : 'info', tip: 'Setup (Trade-Spalte)' });
    const rev = smaReversal(c);
    if (rev?.dir) it.chips.push({ label: `Umkehr ${rev.dir > 0 ? '↑' : '↓'}${rev.level === 'early' ? ' früh' : ''}`, tone: rev.dir > 0 ? 'pos' : 'neg', tip: rev.label });
    const x = rev?.cross50200;
    if (x && x.age <= 15) it.chips.push({ label: `${x.dir > 0 ? 'Golden' : 'Death'} Cross · ${x.age} T`, tone: x.dir > 0 ? 'pos' : 'neg', tip: 'SMA50 kreuzt SMA200, vor x Handelstagen' });
    const rb = resBreak1d(c);
    if (rb) it.chips.push({ label: `Res gebrochen +${rb.pct.toFixed(1)}%`, tone: 'pos', tip: `über ${rb.label}` });
    const qe = momentumEntry(c);
    if (meHit(qe)) it.chips.push({ label: `M-Einstieg ${qe.score}`, tone: 'pos', tip: 'Momentum-Einstieg: frisch gedrehter Rücksetzer mit Luft bis zum Widerstand' });
  }
  return [...bySym.values()].filter((x) => x.chips.length).sort((a, b) => b.chips.length - a.chips.length || a.sym.localeCompare(b.sym));
}
