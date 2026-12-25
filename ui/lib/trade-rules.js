/**
 * Handelsregeln (seit 25.12.2026, Freigabe David, Greta) — reine Logik. Sechs Börsenweisheiten als messbare Regeln für Trades bis etwa 3 Monate.
 * Die Reihenfolge ist der Vorrang: Die erste Regel, die nicht passt, bestimmt das Ergebnis.
 *
 *   1 market  Don't fight the tape       Branche und Thema des Titels schwach (`market-fit.js`) → neue Einstiege zurückstellen
 *   2 knife   Never catch a falling knife mindestens 30 % unter dem 52W-Hoch und unter der SMA200 → kein Einstieg, auch nicht bei Erholung
 *   3 trend   The trend is your friend    200er-Trend: „Kein Aufwärtstrend“ → kein Einstieg, Zwischenzustände → abwarten
 *   4 dip     Buy the dip                 Momentum im besten Fünftel, 3 Monate im oberen, Woche im unteren Drittel der Region
 *   5 heat    Märkte übertreiben          mehr als 60 % über der SMA200 → kleinere Position, kein Verkaufssignal
 *   6 stop    Cut your losses short       Vorgabe −15 % unter dem Einstieg
 *
 * Einzeln im Rückblick geprüft, in dieser Rangfolge NICHT (Entscheidung David: ohne Test einbauen). Reine Anzeige: zählt nicht in Score, ME,
 * Rotation, Ampel oder Alarmen. Zustand je Regel: ok · warn · stop · na (Daten fehlen) · info.
 */
import { trend200, T200, T200_STATE } from './trend200.js?v=20261225c';
import { newScores, sizeFactor } from './new-scores.js?v=20261225d';
import { marketFit } from './market-fit.js?v=20261225i';
import { regionOf } from './score-neu.js?v=20261225d';

export const TR = { knife: 30, momentum: 80, over: T200.over, stop: 15 };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const n1 = (v, d = 0) => Math.abs(v).toFixed(d).replace('.', ',');
const pct = (v, d = 0) => `${v < 0 ? '−' : '+'}${n1(v, d)} %`;

/** „S&P 500 +4 % zur SMA200 · 62 % der Aktien darüber“ */
export const regimeText = (m) => [m.dist == null ? null : `${m.name} ${pct(m.dist, 1)} zur SMA200`, m.breadth == null ? null : `${n1(m.breadth)} % der Aktien über SMA200`].filter(Boolean).join(' · ');

/** @param m Marktlage der Region (`marketRegime`) oder null. @param ctx { desk, themes } für `marketFit`. @returns { key, tone, title, text, rules[], size, over, region } oder null (Fonds, ohne Kurs). */
export function tradeRule(c, m = null, ctx = {}) {
  const tv = c?.tv_data;
  if (!tv || tv.instrument_type === 'fund' || c.asset_type === 'etf') return null;
  const close = num(tv.close) ?? num(tv.close_1m), t = trend200(c), s = newScores(c).score;
  if (!(close > 0)) return null;
  const hi = num(tv.price_52_week_high) ?? num(tv.high_52w), down = hi > 0 ? Math.max(0, (1 - close / hi) * 100) : null;
  const line = t?.proxy ? `SMA${t.n}` : 'SMA200', where = m?.label ?? (regionOf(c.exchange) === 'US' ? 'USA' : 'Europa');
  const rules = [], add = (key, label, state, note) => rules.push({ key, label, state, note });

  const fit = marketFit(c, m, ctx);
  add('market', 'Markt trägt', fit.state, [...fit.lines, m ? `Gesamtmarkt ${m.label}${m.weak ? ' schwach' : ''}: ${regimeText(m)}` : `${where}: Marktlage noch nicht geladen`]);

  const knife = down != null && t?.dist != null && down >= TR.knife && t.dist < 0;
  add('knife', 'Kein fallendes Messer', down == null || t?.dist == null ? 'na' : knife ? 'stop' : 'ok',
    down == null ? 'kein 52-Wochen-Hoch' : `${n1(down)} % unter 52W-Hoch${t?.dist == null ? '' : `, ${t.dist < 0 ? 'unter' : 'über'} ${line}`}`);

  const st = t?.state ?? null, trendState = !st ? 'na' : st === 'up' ? 'ok' : st === 'down' ? 'stop' : 'warn';
  add('trend', 'Aufwärtstrend', trendState, st ? `${!t.known ? `Kurs unter der ${line}` : T200_STATE[st].text.replace('SMA200', line).replace(/\.$/, '')}${t.fading ? ', Linie flacht ab' : ''}` : 'Richtung der SMA200 noch unbekannt');

  const mom = s?.proxy ? null : s?.momentum ?? null, p3 = num(tv.perf_3m), pw = num(tv.perf_w);
  const strong = mom == null ? null : mom >= TR.momentum;
  const known = strong != null && p3 != null && pw != null && m?.p3hi != null && m?.pwlo != null;
  const dip = known && strong && p3 >= m.p3hi && pw <= m.pwlo;
  add('dip', 'Rücksetzer', strong === false ? 'warn' : !known ? 'na' : dip ? 'ok' : 'warn',
    mom == null ? 'kein voller Momentum-Wert' : `Momentum ${mom} (ab ${TR.momentum})${p3 == null || pw == null ? '' : ` · 3M ${pct(p3)}${m?.p3hi != null ? ` (ab ${pct(m.p3hi)})` : ''} · Woche ${pct(pw, 1)}${m?.pwlo != null ? ` (bis ${pct(m.pwlo, 1)})` : ''}`}`);

  const over = !!t?.over, size = sizeFactor(c);
  const sizeTxt = size ? `Größe nach Schwankung ${n1(size.factor, 1)}-fach` : null;
  add('heat', 'Nicht überdehnt', t?.dist == null || t.proxy ? 'na' : over ? 'warn' : 'ok',
    [t?.dist == null ? 'kein Abstand zur SMA200' : `${pct(t.dist)} zur ${line}`, over ? 'kleiner einsteigen, kein Verkaufssignal' : null, sizeTxt].filter(Boolean).join(' · '));
  add('stop', 'Verlust begrenzen', 'info', `Vorgabe −${TR.stop} % unter dem Einstieg`);

  const own = knife ? ['knife', 'neg', 'Fallendes Messer', 'Tief gefallen und unter der langen Linie. Kein Einstieg, auch nicht bei einer ersten Erholung.']
    : trendState === 'stop' ? ['trend', 'neg', 'Kein Aufwärtstrend', `Kurs unter der ${line}${t.known ? ', die Linie steigt nicht' : ''}. Kein Einstieg.`]
    : trendState === 'na' ? ['na', 'muted', 'Zu wenige Daten', 'Mit geladenen Tageskerzen wird der Trend bestimmt.']
    : trendState === 'warn' ? ['wait', 'warn', 'Trend nicht bestätigt', `${T200_STATE[st].text.replace('SMA200', line)} Abwarten, bis Kurs und Linie zusammenpassen.`]
    : dip ? ['dip', 'pos', 'Rücksetzer im Trend', 'Starker Titel nach einer schwachen Woche: die am besten belegte Einstiegslage, in Europa deutlicher als in den USA.']
    : strong === false ? ['weak', 'muted', 'Trend ja, Momentum zu schwach', 'Der Titel steigt, gehört aber nicht zum stärksten Fünftel seiner Region.']
    : !known ? ['na', 'muted', 'Trend intakt, Einstieg offen', 'Für die Rücksetzer-Regel fehlen noch Daten.']
    : ['strong', 'info', 'Starker Titel, kein Rücksetzer', p3 < m.p3hi ? 'Das lange Momentum ist stark, die letzten 3 Monate sind es nicht.' : 'Auf eine schwächere Woche warten.'];
  const mixed = fit.capped ? 'Die Branche trägt, der Gesamtmarkt ist aber schwach.' : `Umfeld gemischt (${fit.head}).`;
  const [key, tone, title, text] = fit.state === 'stop'
    ? ['market', own[1] === 'neg' ? 'neg' : 'warn', 'Umfeld bremst', `${fit.head}. Neue Einstiege zurückstellen. Der Titel selbst: ${own[2]}.`]
    : fit.state === 'warn' && own[1] !== 'neg' ? [own[0], own[1] === 'pos' ? 'warn' : own[1], own[2], `${own[3]} ${mixed}`]
    : own;
  return { key, tone, title, text, rules, size, over, region: where, marketKnown: !!m };
}
