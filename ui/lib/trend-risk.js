/**
 * Trendwendegefahr („TW“, seit 25.12.2026) — reine Logik. Verliert ein bestehender Aufwärtstrend an Qualität? 0–100, hoch = mehr Warnzeichen.
 * Gewichte und Schwellen sind Testhypothesen (Vorgabe David), Rückblick in docs/ME_TW_BACKTEST.md. Reine Anzeige: zählt in keinem Score,
 * nicht in Rotation, Rankings oder Alarmen.
 *
 *   rs 20 schwächer als der Sektor (1M gegen Sub-Sektor-Median) · struct 20 tiefere Hochs und Tiefs · mom 15 letzter Monat gegen die zwei davor,
 *   MACD · vol 15 Volumen an Verlusttagen · brk 10 unter EMA20 (4) und SMA50 (6) · rev 10 Analysten · div 5 RSI-Divergenz · atr 5 ATRP steigt bei fallendem Kurs
 *
 * Gewinnrevisionen liefert keine kostenlose Quelle mit Historie. Ersatz: Änderung des Ø-Kursziels (ab 4 Wochen `pt_hist`), sonst Analysten-Saldo 30 Tage.
 * Keine Doppelzählung: Struktur, Momentum und Trendbruch messen dasselbe Fallen. Bestätigen weder Sektorvergleich noch Volumen, zählen sie zusammen höchstens 30.
 * Fehlende Bausteine werden herausgerechnet; `quality` = Anteil der Punkte mit Daten (Näherungen halb), unter 50 kein Wert.
 * Kurze Historie (`proxy`): Trendlinie aus `short-history.js`; unter 3 Monaten vergleicht Momentum die Woche mit den drei davor, ohne SMA50
 *   zählt beim Trendbruch die EMA20 allein. „Kein Aufwärtstrend“ gilt erst ab einer SMA50, eine SMA20 sagt dafür zu wenig.
 * Verlauf: `d5`/`d20` = Änderung gegen vor 5 und 20 Handelstagen, nur aus den Kerzen-Bausteinen.
 */
import { barFeatures, structureOf } from './trend-bars.js?v=20261225c';
import { trend200 } from './trend200.js?v=20261225c';
import { anchorOf, isShort, perfSpan } from './short-history.js?v=20261225c';
import { peerMedians, momentumContextVersion } from './momentum-entry.js?v=20261225c';
import { ptDrift } from './pt-drift.js?v=20261224b';

export const TW_PARTS = [
  { key: 'rs',     label: 'Sektorvergleich',  max: 20 },
  { key: 'struct', label: 'Kursstruktur',     max: 20 },
  { key: 'mom',    label: 'Momentum',         max: 15 },
  { key: 'vol',    label: 'Verkaufsvolumen',  max: 15 },
  { key: 'brk',    label: 'Trendbruch',       max: 10 },
  { key: 'rev',    label: 'Analysten',        max: 10 },
  { key: 'div',    label: 'RSI-Divergenz',    max: 5 },
  { key: 'atr',    label: 'Schwankung',       max: 5 },
];
export const TW = { tired: 25, raised: 45, strong: 65, minQuality: 50, capUnconfirmed: 30, turn: 10 };
export const TW_LEVEL = {
  ok:     { label: 'Trend intakt',         short: 'intakt',   tone: 'pos' },
  tired:  { label: 'Erste Ermüdung',       short: 'müde',     tone: 'warn' },
  raised: { label: 'Erhöhte Umkehrgefahr', short: 'erhöht',   tone: 'neg' },
  strong: { label: 'Starke Warnsignale',   short: 'stark',    tone: 'neg' },
  off:    { label: 'Kein Aufwärtstrend',   short: 'kein Aufwärtstrend', tone: 'muted' },
};
export const twLevelOf = (s) => (s >= TW.strong ? 'strong' : s >= TW.raised ? 'raised' : s >= TW.tired ? 'tired' : 'ok');

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const pct = (v, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d).replace('.', ',')} %`;
const x1 = (v) => v.toFixed(1).replace('.', ',');
const MAX = Object.fromEntries(TW_PARTS.map((p) => [p.key, p.max]));

/** Tempo: Schnitt der beiden Monate davor minus letzter Monat, in Prozentpunkten (positiv = lässt nach). */
const slowdown = (m1, m3) => (m1 == null || m3 == null || m1 <= -99 ? null : (((1 + m3 / 100) / (1 + m1 / 100)) ** 0.5 - 1) * 100 - m1);
const fStruct = (s) => (s.lowerHigh ? 0.45 : 0) + (s.lowerLow ? 0.55 : 0);
const fVol = (f) => (f?.sellRatio == null ? null : (ramp(f.sellRatio, 1, 1.5) + ramp(f.sellDays, 2, 6)) / 2);
const fAtr = (f) => (f?.atrpRatio == null || f.m1 == null ? null : f.m1 < 0 ? ramp(f.atrpRatio, 1, 1.3) : 0);

/** Summe nach Deckel, normiert auf die vorhandenen Bausteine. */
function total(fr) {
  const pts = (k) => (fr[k] == null ? 0 : fr[k] * MAX[k]);
  const avail = Object.keys(MAX).reduce((s, k) => s + (fr[k] == null ? 0 : MAX[k]), 0);
  if (!avail) return null;
  const price = pts('struct') + pts('mom') + pts('brk');
  const confirmed = (fr.rs == null && fr.vol == null) || (fr.rs ?? 0) >= 0.5 || (fr.vol ?? 0) >= 0.5;
  const capped = !confirmed && price > TW.capUnconfirmed;
  const sum = (capped ? TW.capUnconfirmed : price) + pts('rs') + pts('vol') + pts('rev') + pts('div') + pts('atr');
  return { score: (sum / avail) * 100, avail, capped };
}
/** Kerzen-Bausteine allein, für den Verlauf. */
function barScore(f) {
  if (!f || f.lowerHigh == null || f.lowerLow == null) return null;
  const s = slowdown(f.m1, f.m3);
  return total({ struct: fStruct(f), mom: s == null ? null : ramp(s, 0, 10), vol: fVol(f), div: f.div ? 1 : 0, atr: fAtr(f),
    brk: f.ema20 && f.sma50 ? (f.close < f.ema20 ? 0.4 : 0) + (f.close < f.sma50 ? 0.6 : 0) : null })?.score ?? null;
}

const cache = new WeakMap();
/** { score, level, quality, partial, parts[], capped, d5, d20, turning, t200 } oder null. Fonds: null. */
export function trendRisk(c) {
  const tv = c?.tv_data;
  if (!tv || tv.instrument_type === 'fund' || c.asset_type === 'etf') return null;
  const hit = cache.get(c), ver = momentumContextVersion();
  if (hit && hit.tv === tv && hit.sw === c.swing_analysis && hit.an === c.analyst_30d && hit.ver === ver) return hit.r;
  const r = compute(c, tv);
  cache.set(c, { tv, sw: c.swing_analysis, an: c.analyst_30d, ver, r });
  return r;
}

function compute(c, tv) {
  const close = num(tv.close) ?? num(tv.close_1m);
  const proxy = isShort(c);
  if (!(close > 0) || !(num(tv.sma200) > 0 || (proxy && anchorOf(c)))) return null;
  const bf = barFeatures(c), f = bf?.now ?? null;
  const fr = {}, note = {}, approx = new Set();
  const set = (k, v, n) => { fr[k] = v; note[k] = n; };

  const span = proxy ? perfSpan(tv) : null, wk = num(tv.perf_w), under1 = span === '<1M', under3 = under1 || span === '1-3M';
  const m1 = num(tv.perf_1m), m3 = num(tv.perf_3m), peer = peerMedians(c);
  const relWk = under1 && wk != null && peer?.w1 != null;
  const rel = relWk ? wk - peer.w1 : !under1 && m1 != null && peer?.m1 != null ? m1 - peer.m1 : null;
  set('rs', rel == null ? null : ramp(rel, 0, relWk ? -5 : -10), rel == null ? 'keine Vergleichstitel' : `1 ${relWk ? 'Woche' : 'Monat'} ${pct(rel).replace(' %', ' Pp')} gegen ${peer.useSub ? 'Sub-Sektor' : 'Sektor'}`);

  const st = structureOf(c, f);
  set('struct', st ? fStruct(st) : null, !st ? 'keine Daten' : `${st.lowerHigh && st.lowerLow ? 'tiefere Hochs und Tiefs' : st.lowerHigh ? 'tieferes Hoch' : st.lowerLow ? 'tieferes Tief' : 'intakt'}${st.approx ? ' (genähert)' : ''}`);
  if (st?.approx) approx.add('struct');

  // Unter 3 Monaten ist Perf.3M der Wert seit Handelsbeginn: dann Woche gegen das Wochentempo der drei Wochen davor.
  const byWeek = under3 && !under1 && wk != null && m1 != null && wk > -99;
  const slow = byWeek ? 2 * ((((1 + m1 / 100) / (1 + wk / 100)) ** (1 / 3) - 1) * 100 - wk) : under3 ? null : slowdown(m1, m3), macd = num(tv.macd), sig = num(tv.macd_signal), under = macd != null && sig != null ? macd < sig : null;
  const fm = slow == null ? null : under == null ? ramp(slow, 0, 10) : ramp(slow, 0, 10) * 0.7 + (under ? 0.3 : 0);
  set('mom', fm, slow == null ? 'keine Daten' : `${byWeek ? `Woche ${pct(wk)}, 1 Monat ${pct(m1)}` : `1 Monat ${pct(m1)}, 3 Monate ${pct(m3)}`}${under == null ? '' : ` · MACD ${under ? 'unter' : 'über'} Signal`}`);

  const fv = fVol(f);
  set('vol', fv, fv == null ? 'braucht Tageskerzen' : `Verlusttage ${x1(f.sellRatio)}× Volumen der Gewinntage · starker Verkauf an ${f.sellDays} von 20 Tagen`);

  const e20 = num(tv.ema20) ?? num(tv.sma20), s50 = num(tv.sma50);
  if (proxy && e20 && !s50) set('brk', close < e20 ? 1 : 0, `${close < e20 ? 'unter' : 'über'} EMA20 (noch keine SMA50)`);
  else set('brk', e20 && s50 ? (close < e20 ? 0.4 : 0) + (close < s50 ? 0.6 : 0) : null,
    !(e20 && s50) ? 'keine Daten' : close < e20 && close < s50 ? 'unter EMA20 und SMA50' : close < s50 ? 'unter SMA50' : close < e20 ? 'unter EMA20' : 'über EMA20 und SMA50');

  const dr = ptDrift(tv), an = c.analyst_30d;
  if (dr) set('rev', ramp(dr.pt, 0, -10), `Ø-Kursziel ${pct(dr.pt)} in ${dr.days} Tagen`);
  else if (an && an.up + an.down > 0) { set('rev', ramp(an.net, 0, -3), `Saldo 30 Tage ${an.net > 0 ? '+' : an.net < 0 ? '−' : ''}${Math.abs(an.net)}`); approx.add('rev'); }
  else set('rev', null, 'keine Meldungen');

  set('div', f ? (f.div ? 1 : 0) : null, !f ? 'braucht Tageskerzen' : f.div ? 'neues Kurshoch ohne neues RSI-Hoch' : 'keine');
  const fa = fAtr(f);
  set('atr', fa, fa == null ? 'braucht Tageskerzen' : `ATRP ${pct((f.atrpRatio - 1) * 100, 0)} in 20 Tagen${f.m1 < 0 ? ' bei fallendem Kurs' : ''}`);

  const t = total(fr);
  const quality = t ? Math.round(TW_PARTS.reduce((s, p) => s + (fr[p.key] == null ? 0 : p.max * (approx.has(p.key) ? 0.5 : 1)), 0)) : 0;
  const t200 = trend200(c);
  const parts = TW_PARTS.map((p) => ({ ...p, pts: fr[p.key] == null ? 0 : Math.round(fr[p.key] * p.max * 10) / 10, missing: fr[p.key] == null, note: note[p.key] }));
  if (!t || quality < TW.minQuality) return { score: null, level: null, quality, partial: true, parts, capped: false, d5: null, d20: null, turning: false, t200, proxy };
  const score = Math.round(t.score), b0 = barScore(bf?.now), b5 = barScore(bf?.d5), b20 = barScore(bf?.d20);
  const d5 = b0 != null && b5 != null ? Math.round(b0 - b5) : null, d20 = b0 != null && b20 != null ? Math.round(b0 - b20) : null;
  return { score, level: t200?.state === 'down' && t200.n >= 50 ? 'off' : twLevelOf(score), quality, partial: proxy || quality < 80, parts, capped: t.capped, d5, d20, turning: d5 != null && d5 >= TW.turn, t200, proxy };
}
/** Sortierwert: Titel im Aufwärtstrend nach Punkten, danach die ohne Aufwärtstrend. */
export function trendRiskSort(c) {
  const t = trendRisk(c);
  return t?.score == null ? null : t.level === 'off' ? t.score - 1000 : t.score;
}

/* ── Zusammenspiel Score neu · ME · TW ─────────────────────────────────────── */
const COMBO = {
  HHL: ['pos',   'Trend und Zeitpunkt passen',  'Starker Trend, frisch gedreht, kaum Warnzeichen.'],
  HLL: ['info',  'Starker Trend, kein Einstieg', 'Der Trend trägt, aber gerade gibt es keinen günstigen Zeitpunkt. Auf einen Rücksetzer warten.'],
  HHH: ['warn',  'Widersprüchlich',             'Der Kurs dreht nach oben, der Trend zeigt aber Risse. Erst abwarten, ob die Warnzeichen verschwinden.'],
  HLH: ['neg',   'Trend ermüdet',               'Der Titel lief stark, verliert aber an Qualität. Bestand prüfen, kein frischer Einstieg.'],
  LHL: ['warn',  'Erholung ohne Trendstärke',   'Der Zeitpunkt passt, der längere Trend fehlt noch. Eher kurzfristig.'],
  LHH: ['neg',   'Schwache Gegenbewegung',      'Kurze Drehung in einem schwachen, brüchigen Trend.'],
  LLL: ['muted', 'Kein Signal',                 'Weder Trendstärke noch Einstieg, aber auch keine Warnzeichen.'],
  LLH: ['neg',   'Schwach und gefährdet',       'Keine Trendstärke, kein Einstieg, viele Warnzeichen.'],
};
/** { code, tone, title, text } aus Score neu (hoch ab 67), ME (hoch = stark/gut) und TW (hoch ab 45). null, wenn einer fehlt. */
export function comboOf(score, me, tw, strong = 67) {
  if (score == null || !me || tw?.score == null) return null;
  const code = `${score >= strong ? 'H' : 'L'}${me.level === 'strong' || me.level === 'good' ? 'H' : 'L'}${tw.level === 'off' || tw.score >= TW.raised ? 'H' : 'L'}`;
  const [tone, title, text] = COMBO[code];
  return { code, tone, title, text };
}
