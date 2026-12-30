/**
 * Handelsregeln, Fassung 2 (seit 26.12.2026, Vorgabe David; Fassung 1 vom 25.12.2026) — reine Logik für Trades bis etwa 3 Monate.
 * Einstieg und Risiko sind getrennt: drei Einstiegskriterien bestimmen das Urteil, die Risikosteuerung ändert es nie.
 * Seit 29.12.2026 (David): Das Marktumfeld sperrt nicht mehr („Umfeld bremst“ entfallen, im Rückblick ohne Nutzen), es steht als „Branche“ im Risikoteil.
 *
 *   1 knife   Kursstabilität    unkritisch · kritisch                mindestens 30 % unter dem 52W-Hoch und unter der SMA200 = kritisch
 *   2 trend   Trendrichtung     bestätigt · unbestätigt · negativ    200er-Trend
 *   3 entry   Einstiegschance   günstig · möglich · abwarten · ungeeignet   Stärke 6–12M (= Momentum-Rang aus dem Score, nicht ME) ab 80, 3 Monate im oberen, Woche im unteren Drittel der Region; „möglich“ ab 67 und 3 Monate in der oberen Hälfte
 *   Risiko    Branche (`market-fit.js`: Rückenwind · gemischt · Gegenwind) · Überdehnung (mehr als 60 % über der SMA200) · Positionsgröße nach Schwankung · Verlustgrenze −15 %
 *
 * Urteil (`key`), das oberste zutreffende gilt: knife · trend · na · wait · mom · mid · early · maybe · go. Fehlende Daten sind kein negatives Signal.
 * Die Bedingungen sind dieselben wie in Fassung 1 (dip → go, weak → mom, strong → mid/early). `block` = der Titel selbst spricht gegen den Einstieg (kein Aufwärtstrend oder Messer).
 * Einzeln im Rückblick geprüft, in dieser Rangfolge NICHT. Reine Anzeige: zählt nicht in Score, ME, Rotation, Ampel oder Alarmen.
 * `range` (seit 30.12.2026, David) = der Preisbereich, in dem die Regel mit den Werten vom letzten Schluss Ja sagt: nur bei go/maybe/early. Obergrenze = Kurs vor einer Woche ×
 * (1 + Wochengrenze), Untergrenze = SMA200 (bzw. Ersatzlinie) oder Kurs vor 3 Monaten × (1 + 3M-Mitte), der höhere Wert. Keine zweite Rechnung, sondern dieselben Schwellen als Preis.
 * `dots` = die fünf Bedingungen einzeln (Ring „4/5“, Punkte auf Karte und in der Spalte), `met` = wie viele erfüllt sind; 5 von 5 gibt es genau bei go/maybe.
 * Zustand je Kriterium: ok · near (nur Einstiegschance „möglich“) · warn · stop · na (Daten fehlen). Berechnung für den Leser: Glossar › Handelsregel.
 */
import { trend200, T200, T200_STATE } from './trend200.js?v=20261225c';
import { newScores, sizeFactor } from './new-scores.js?v=20261225d';
import { marketFit, FIT_STATE } from './market-fit.js?v=20261229f';
import { regionOf } from './score-neu.js?v=20261225d';

export const TR = { knife: 30, momentum: 80, momentumMin: 67, over: T200.over, stop: 15 };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const n1 = (v, d = 0) => Math.abs(v).toFixed(d).replace('.', ',');
const pct = (v, d = 0) => `${v < 0 ? '−' : '+'}${n1(v, d)} %`;

/** „S&P 500 +4 % zur SMA200 · 62 % der Aktien darüber“ */
export const regimeText = (m) => [m.dist == null ? null : `${m.name} ${pct(m.dist, 1)} zur SMA200`, m.breadth == null ? null : `${n1(m.breadth)} % der Aktien über SMA200`].filter(Boolean).join(' · ');

/** Kurzform des Urteils für die Tabellenspalte „Regel“ und ihre Sortierung (hoch = näher am Einstieg). */
export const RULE_SHORT = { go: ['günstig', 10], maybe: ['möglich', 9], early: ['zu früh', 8], mid: ['3M ↓', 7], mom: ['6–12M ↓', 6], wait: ['Trend offen', 5], trend: ['kein Trend', 3], knife: ['Messer', 2], na: ['Daten', 1] };
export const ruleSort = (x) => (x ? RULE_SHORT[x.key][1] * 10 + x.rules.filter((r) => r.state === 'ok').length : null);

const RATING = {
  knife: { ok: 'unkritisch', stop: 'kritisch' },
  trend: { ok: 'bestätigt', warn: 'unbestätigt', stop: 'negativ' },
};
/** Worauf man bei unbestätigtem Trend wartet, je Zustand aus trend200.js. */
const WAIT = { flat: 'Warten, bis die Linie steigt.', recover: 'Warten, bis die Linie steigt.', dip: 'Warten, bis der Kurs wieder über der Linie steht.' };

/**
 * Regel 3: drei Bedingungen einzeln, dazu das Teilurteil. Zwei Stufen (seit 26.12.2026, David): „günstig“ (Stärke 6–12M ab `momentum`, 3M oberes Drittel) und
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
  return { key, conds, off, gaps, near, verdict, pw, p3, floor3: mid, week: lo, state: { na: 'na', go: 'ok', maybe: 'near' }[key] ?? 'warn', rating: { na: 'keine Daten', go: 'günstig', maybe: 'möglich', mom: 'ungeeignet' }[key] ?? 'abwarten' };
}

/** Bereich { lo, hi } in TV-Währung, `empty` wenn kein Preis alle Bedingungen erfüllt. */
function priceRange(close, dist, en) {
  const hi = close / (1 + en.pw / 100) * (1 + en.week / 100);
  const lo = Math.max(close / (1 + dist / 100), close / (1 + en.p3 / 100) * (1 + en.floor3 / 100));
  return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi, empty: lo >= hi } : null;
}

/**
 * @param m Marktlage der Region (`marketRegime`) oder null. @param ctx { desk, themes } für `marketFit`.
 * @returns { key, tone, title, text, block, rules[3]: { key, label, state, rating, note, conds? }, risk: { env: { state, rating, parts, head }, … }, region, marketKnown } oder null (Fonds, ohne Kurs).
 */
export function tradeRule(c, m = null, ctx = {}) {
  const tv = c?.tv_data;
  if (!tv || tv.instrument_type === 'fund' || c.asset_type === 'etf') return null;
  const close = num(tv.close) ?? num(tv.close_1m), t = trend200(c), s = newScores(c).score;
  if (!(close > 0)) return null;
  const hi = num(tv.price_52_week_high) ?? num(tv.high_52w), down = hi > 0 ? Math.max(0, (1 - close / hi) * 100) : null;
  const line = t?.proxy ? `SMA${t.n}` : 'SMA200', where = m?.label ?? (regionOf(c.exchange) === 'US' ? 'USA' : 'Europa');
  const rules = [], add = (key, label, state, note, o = {}) => rules.push({ key, label, state, rating: RATING[key]?.[state] ?? 'keine Daten', note, ...o });

  const knife = down != null && t?.dist != null && down >= TR.knife && t.dist < 0;
  add('knife', 'Kursstabilität', down == null || t?.dist == null ? 'na' : knife ? 'stop' : 'ok',
    down == null ? 'kein 52-Wochen-Hoch' : `${n1(down)} % unter 52W-Hoch${t?.dist == null ? '' : `, ${t.dist < 0 ? 'unter' : 'über'} ${line}`}`);

  const st = t?.state ?? null, trendState = !st ? 'na' : st === 'up' ? 'ok' : st === 'down' ? 'stop' : 'warn';
  const lage = !st ? null : !t.known ? `Kurs unter der ${line}` : T200_STATE[st].text.replace('SMA200', line).replace(/\.$/, '');
  add('trend', 'Trendrichtung', trendState, lage ? `${lage}${t.fading ? ', flacht ab' : ''}` : `Richtung der ${line} noch unbekannt`);

  const en = entryOf(c, m, s);
  add('entry', 'Einstiegschance', en.state, en.key === 'go' ? null : en.verdict, { rating: en.rating, conds: en.conds });

  const size = sizeFactor(c), over = !!t?.over;
  const fit = marketFit(c, m, ctx), env = { state: fit.state, rating: FIT_STATE[fit.state], parts: fit.parts, head: fit.head };
  const risk = { env, over, known: t?.dist != null && !t.proxy, dist: t?.dist ?? null, line, size: size?.factor ?? null, stop: TR.stop };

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
  // Risikohinweise nur im Satz, nie im Urteil oder in der Farbe.
  if (own[1] === 'pos') own[3] += `${over ? ' Stark überdehnt, kleiner einsteigen.' : ''}${env.state === 'stop' ? ' Die Branche hat Gegenwind.' : ''}${m?.weak ? ' Der Gesamtmarkt ist schwach.' : ''}`;
  const [key, tone, title, text] = own, block = tone === 'neg';
  const dots = [...rules.slice(0, 2).map((r) => ({ label: r.label, state: r.state })), ...en.conds.map((x) => ({ label: x.label, state: x.ok == null ? 'na' : x.ok === 'near' ? 'near' : x.ok ? 'ok' : 'warn' }))];
  const range = ['go', 'maybe', 'early'].includes(key) ? priceRange(close, t.dist, en) : null;
  return { key, tone, title, text, block, rules, risk, range, dots, met: dots.filter((d) => d.state === 'ok' || d.state === 'near').length, region: where, marketKnown: !!m };
}
