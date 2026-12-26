/**
 * Handelsregeln, Fassung 2 (seit 26.12.2026, Vorgabe David; Fassung 1 vom 25.12.2026) — reine Logik für Trades bis etwa 3 Monate.
 * Einstieg und Risiko sind getrennt: vier Einstiegskriterien bestimmen das Urteil, zwei Risikoregeln nur Größe und Verlustgrenze.
 *
 *   1 market  Marktumfeld       Rückenwind · gemischt · Gegenwind    Branche, Thema und These des Titels (`market-fit.js`)
 *   2 knife   Kursstabilität    unkritisch · kritisch                mindestens 30 % unter dem 52W-Hoch und unter der SMA200 = kritisch
 *   3 trend   Trendrichtung     bestätigt · unbestätigt · negativ    200er-Trend
 *   4 entry   Einstiegschance   günstig · möglich · abwarten · ungeeignet   Stärke 6–12M (= Momentum-Rang aus dem Score, nicht ME) ab 80, 3 Monate im oberen, Woche im unteren Drittel der Region; „möglich“ ab 67 und 3 Monate in der oberen Hälfte
 *   Risiko    Überdehnung (mehr als 60 % über der SMA200) · Positionsgröße nach Schwankung · Verlustgrenze −15 %
 *
 * Urteil (`key`), das oberste zutreffende gilt: market · knife · trend · na · wait · mom · mid · early · maybe · go. Fehlende Daten sind kein negatives Signal.
 * Die Bedingungen sind dieselben wie in Fassung 1 (dip → go, weak → mom, strong → mid/early). `block` = der Titel selbst spricht gegen den Einstieg (sperrt Kaufzonen).
 * Einzeln im Rückblick geprüft, in dieser Rangfolge NICHT. Reine Anzeige: zählt nicht in Score, ME, Rotation, Ampel oder Alarmen.
 * Zustand je Kriterium: ok · near (nur Einstiegschance „möglich“) · warn · stop · na (Daten fehlen). Berechnung für den Leser: Glossar › Handelsregel.
 */
import { trend200, T200, T200_STATE } from './trend200.js?v=20261225c';
import { newScores, sizeFactor } from './new-scores.js?v=20261225d';
import { marketFit } from './market-fit.js?v=20261226h';
import { regionOf } from './score-neu.js?v=20261225d';

export const TR = { knife: 30, momentum: 80, momentumMin: 67, over: T200.over, stop: 15 };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const n1 = (v, d = 0) => Math.abs(v).toFixed(d).replace('.', ',');
const pct = (v, d = 0) => `${v < 0 ? '−' : '+'}${n1(v, d)} %`;

/** „S&P 500 +4 % zur SMA200 · 62 % der Aktien darüber“ */
export const regimeText = (m) => [m.dist == null ? null : `${m.name} ${pct(m.dist, 1)} zur SMA200`, m.breadth == null ? null : `${n1(m.breadth)} % der Aktien über SMA200`].filter(Boolean).join(' · ');

/** Kurzform des Urteils für die Tabellenspalte „Regel“ und ihre Sortierung (hoch = näher am Einstieg). */
export const RULE_SHORT = { go: ['günstig', 10], maybe: ['möglich', 9], early: ['zu früh', 8], mid: ['3M ↓', 7], mom: ['6–12M ↓', 6], wait: ['Trend offen', 5], market: ['Umfeld', 4], trend: ['kein Trend', 3], knife: ['Messer', 2], na: ['Daten', 1] };
export const ruleSort = (x) => (x ? RULE_SHORT[x.key][1] * 10 + x.rules.filter((r) => r.state === 'ok').length : null);

const RATING = {
  market: { ok: 'Rückenwind', warn: 'gemischt', stop: 'Gegenwind' },
  knife: { ok: 'unkritisch', stop: 'kritisch' },
  trend: { ok: 'bestätigt', warn: 'unbestätigt', stop: 'negativ' },
};
/** Worauf man bei unbestätigtem Trend wartet, je Zustand aus trend200.js. */
const WAIT = { flat: 'Warten, bis die Linie steigt.', recover: 'Warten, bis die Linie steigt.', dip: 'Warten, bis der Kurs wieder über der Linie steht.' };

/**
 * Regel 4: drei Bedingungen einzeln, dazu das Teilurteil. Zwei Stufen (seit 26.12.2026, David): „günstig“ (Stärke 6–12M ab `momentum`, 3M oberes Drittel) und
 * „möglich“ (ab `momentumMin`, 3M obere Hälfte); die schwache Woche gilt für beide gleich (Rückblick `tools/backtest/trade-rules.mjs`).
 * `ok` je Bedingung: true · 'near' (reicht für „möglich“) · false · null = Daten fehlen. `goal`/`limit` = die nächste noch offene Schwelle.
 */
function entryOf(c, m, s) {
  const tv = c.tv_data, mom = s?.proxy ? null : s?.momentum ?? null, p3 = num(tv.perf_3m), pw = num(tv.perf_w), hi = m?.p3hi ?? null, mid = m?.p3mid ?? hi, lo = m?.pwlo ?? null;
  const cond = (key, label, val, ok, limit, goal) => ({ key, label, val, ok, limit, goal: limit == null ? '—' : goal });
  const level = (v, min, full) => (v == null || full == null ? null : v >= full ? true : v >= min ? 'near' : false);
  const momOk = level(mom, TR.momentumMin, TR.momentum), midOk = level(p3, mid, hi), weekOk = pw == null || lo == null ? null : pw <= lo;
  const momLim = momOk === false ? TR.momentumMin : TR.momentum, midLim = midOk === false ? mid : hi;
  const conds = [
    cond('mom', 'Stärke 6–12M', mom == null ? null : `${mom}/100`, momOk, momLim, `ab ${momLim}`),
    cond('mid', 'Stärke 3M', p3 == null ? null : pct(p3, 1), midOk, midLim, midLim == null ? '' : `ab ${pct(midLim, 1)}`),
    cond('early', 'Woche', pw == null ? null : pct(pw, 1), weekOk, lo, lo == null ? '' : `bis ${pct(lo, 1)}`),
  ];
  const off = conds.filter((x) => x.ok === false), gaps = conds.filter((x) => x.ok == null), near = conds.filter((x) => x.ok === 'near');
  // Zu geringe Stärke 6–12M steht auch ohne die übrigen Werte fest, sonst gilt bei Lücken „nicht bewertbar“.
  const key = momOk === false ? 'mom' : gaps.length ? 'na' : off[0]?.key ?? (near.length ? 'maybe' : 'go');
  const verdict = key === 'na' ? 'Einstieg nicht bewertbar' : key === 'go' ? 'Einstieg günstig' : key === 'maybe' ? `Für „günstig“ fehlt: ${near.map((x) => `${x.label} ${x.goal}`).join(', ')}` : off.length > 1 ? 'Einstieg noch nicht günstig'
    : { mom: 'Langfristige Stärke fehlt', mid: 'Mittelfristige Stärke fehlt', early: 'Kurzfristig noch zu stark' }[key];
  return { key, conds, off, gaps, near, verdict, pw, state: { na: 'na', go: 'ok', maybe: 'near' }[key] ?? 'warn', rating: { na: 'keine Daten', go: 'günstig', maybe: 'möglich', mom: 'ungeeignet' }[key] ?? 'abwarten' };
}

/**
 * @param m Marktlage der Region (`marketRegime`) oder null. @param ctx { desk, themes } für `marketFit`.
 * @returns { key, tone, title, text, block, rules[4]: { key, label, state, rating, note, parts?, conds? }, risk, region, marketKnown } oder null (Fonds, ohne Kurs).
 */
export function tradeRule(c, m = null, ctx = {}) {
  const tv = c?.tv_data;
  if (!tv || tv.instrument_type === 'fund' || c.asset_type === 'etf') return null;
  const close = num(tv.close) ?? num(tv.close_1m), t = trend200(c), s = newScores(c).score;
  if (!(close > 0)) return null;
  const hi = num(tv.price_52_week_high) ?? num(tv.high_52w), down = hi > 0 ? Math.max(0, (1 - close / hi) * 100) : null;
  const line = t?.proxy ? `SMA${t.n}` : 'SMA200', where = m?.label ?? (regionOf(c.exchange) === 'US' ? 'USA' : 'Europa');
  const rules = [], add = (key, label, state, note, o = {}) => rules.push({ key, label, state, rating: RATING[key]?.[state] ?? 'keine Daten', note, ...o });

  const fit = marketFit(c, m, ctx);
  add('market', 'Marktumfeld', fit.state, 'Balken = Anteil der Aktien über SMA200', { parts: fit.parts });

  const knife = down != null && t?.dist != null && down >= TR.knife && t.dist < 0;
  add('knife', 'Kursstabilität', down == null || t?.dist == null ? 'na' : knife ? 'stop' : 'ok',
    down == null ? 'kein 52-Wochen-Hoch' : `${n1(down)} % unter 52W-Hoch${t?.dist == null ? '' : `, ${t.dist < 0 ? 'unter' : 'über'} ${line}`}`);

  const st = t?.state ?? null, trendState = !st ? 'na' : st === 'up' ? 'ok' : st === 'down' ? 'stop' : 'warn';
  const lage = !st ? null : !t.known ? `Kurs unter der ${line}` : T200_STATE[st].text.replace('SMA200', line).replace(/\.$/, '');
  add('trend', 'Trendrichtung', trendState, lage ? `${lage}${t.fading ? ', flacht ab' : ''}` : `Richtung der ${line} noch unbekannt`);

  const en = entryOf(c, m, s);
  add('entry', 'Einstiegschance', en.state, en.key === 'go' ? null : en.verdict, { rating: en.rating, conds: en.conds });

  const size = sizeFactor(c), over = !!t?.over;
  const risk = { over, known: t?.dist != null && !t.proxy, dist: t?.dist ?? null, line, size: size?.factor ?? null, stop: TR.stop };

  const rest = en.off.slice(1).map((x) => x.label), also = rest.length ? ` Auch offen: ${rest.join(', ')}.` : '';
  const [cm, c3, cw] = en.conds;
  const own = knife ? ['knife', 'neg', 'Fallendes Messer', `Starker Kursverlust ohne Trendwende. Warten, bis der Kurs wieder über der ${line} steht.`]
    : trendState === 'stop' ? ['trend', 'neg', 'Kein Aufwärtstrend', `Warten, bis der Kurs über der ${line} steht und die Linie steigt.`]
    : trendState === 'na' ? ['na', 'muted', 'Daten fehlen', 'Mit geladenen Tageskerzen wird der Trend bestimmt.']
    : trendState === 'warn' ? ['wait', 'warn', 'Trend unbestätigt', `${lage}. ${WAIT[st]}`]
    : en.key === 'na' ? ['na', 'muted', 'Daten fehlen', `Trend bestätigt. Für die Einstiegschance fehlt: ${en.gaps.map((x) => x.label).join(', ')}.`]
    : en.key === 'mom' ? ['mom', 'wait', 'Langfristig zu schwach', `Warten, bis die Stärke 6–12M ${cm.limit} erreicht, jetzt ${cm.val.replace('/100', '')}.${also}`]
    : en.key === 'mid' ? ['mid', 'wait', 'Mittelfristig zu schwach', `Warten, bis die 3-Monats-Stärke ${pct(c3.limit, 1)} erreicht, jetzt ${c3.val}.${also}`]
    : en.key === 'early' ? ['early', 'wait', 'Einstieg noch zu früh', `Warten auf eine schwächere Woche: höchstens ${pct(m.pwlo, 1)}, jetzt ${cw.val}.`]
    : en.key === 'maybe' ? ['maybe', 'pos', 'Einstieg möglich', `Solide Stärke nach einer schwächeren Woche. ${en.verdict}.`]
    : ['go', 'pos', 'Einstieg günstig', `Langfristig und über 3 Monate stark, diese Woche schwächer als die Region${en.pw >= 0 ? ', ohne Kursrückgang' : ''}.`];
  if (over && (own[0] === 'go' || own[0] === 'maybe')) own[3] += ' Stark überdehnt, kleiner einsteigen.';
  const block = own[1] === 'neg';
  const [key, tone, title, text] = fit.state === 'stop' ? ['market', 'neg', 'Umfeld bremst', `${fit.head}. Warten, bis Branche oder Thema drehen. Der Titel selbst: ${own[2]}.`]
    : fit.state === 'warn' && !block ? [own[0], own[1] === 'pos' ? 'warn' : own[1], own[2], `${own[3]} ${fit.capped ? 'Die Branche trägt, der Gesamtmarkt ist schwach.' : 'Das Umfeld ist gemischt.'}`]
    : own;
  return { key, tone, title, text, block, rules, risk, region: where, marketKnown: !!m };
}
