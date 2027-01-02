/**
 * Spaltenreihenfolge der Standardtabelle (seit 07.12.2026), getrennt für „Standard“ und „Live“
 * (Live = Live-Schalter aktiv). Reine Logik plus localStorage, **nur Gerät** (wie die Spaltenbreiten).
 *
 * Gespeichert je Layout: { order: [id…], off: [id…] }. Unbekannte (neu ausgelieferte) Spalten hängt
 * `resolveLayout` hinten an, sichtbar nach Vorgabe; nicht mehr vorhandene IDs fallen weg.
 * Symbol, ★ und Aktion sind fest und stehen nicht in dieser Liste.
 */

import { setItemSafe } from './safe-storage.js?v=20261225b';

const KEY = 'discovery_std_cols';
/** Stand der Sitzung, falls der Browser das Speichern verweigert: Die Auswahl gilt dann bis zum Neuladen. */
let memAll = null;

/** Alle konfigurierbaren Spalten der Standardtabelle, in der ausgelieferten Reihenfolge. */
export const STD_COLUMNS = [
  { id: 'name',             label: 'Name',    group: 'move',      desc: 'Firmenname' },
  { id: 'isin_cc',          label: 'Land',    group: 'move',      desc: 'Flagge des Landes laut ISIN, sortiert alphabetisch', after: 'name' },
  { id: 'ls_price',         label: 'LS',      group: 'move',      desc: 'Lang & Schwarz Echtzeitkurs (EUR)' },
  { id: 'ls_chg',           label: 'LSΔ',     group: 'move',      desc: 'LS-Veränderung zum Vortag' },
  { id: 'dyn',              label: 'Dyn',     group: 'move',      desc: 'Live-Dynamik: Lage zum VWAP und Volumen gegen den Markt', after: 'ls_chg' },
  { id: 'atrp',             label: 'ATRP',    group: 'move',      desc: 'Tagesbewegung gegen typische ATR-Spanne' },
  { id: 'tv_chg1d',         label: 'Δ1T',     group: 'move',      desc: 'Veränderung heute (TradingView)' },
  { id: 'tv_perfw',         label: 'PerfW',   group: 'move',      desc: 'Performance ~5 Handelstage' },
  { id: 'tv_growth6m',      label: 'ØGr/M',   group: 'move',      desc: 'Ø Monatswachstum der letzten 6 Monate' },
  { id: 'sec_corr',         label: 'Sek-r',   group: 'move',      desc: 'Korrelation zum Branchen-ETF' },
  { id: 'range52',          label: '52W',     group: 'move',      desc: 'Lage in der 52-Wochen-Spanne' },
  { id: 'ath_dist',         label: 'ΔATH',    group: 'move',      desc: 'Abstand zum Allzeithoch' },
  { id: 'range_sup',        label: 'Sup',     group: 'range',     desc: 'Nächster Support (Watch Ranges)' },
  { id: 'range_pos',        label: 'Range',   group: 'range',     desc: 'Kurs zwischen Support und Resistance' },
  { id: 'range_res',        label: 'Res',     group: 'range',     desc: 'Nächste Resistance (Watch Ranges)' },
  { id: 'tv_overall_score', label: 'Score alt', group: 'quality', desc: 'Bisheriger Score 0–100' },
  { id: 'score_neu',        label: 'Score',   group: 'quality',   desc: 'Trade bis 3 Monate: Momentum und Zahlen, 0–100', after: 'tv_overall_score' },
  { id: 'substanz',         label: 'Subst',   group: 'quality',   desc: 'Substanz für 2–3 Jahre: Firma und Preis, 0–100', after: 'score_neu' },
  { id: 'trend_light',      label: 'Ampel',   group: 'quality',   desc: 'Trend-Ampel: Richtung und mögliche Wende, lila Rand = neu', after: 'substanz' },
  { id: 'trade_rule',       label: 'Regel',   group: 'quality',   desc: 'Urteil der Handelsregel in Kurzform, Punkte = fünf Bedingungen', after: 'trend_light' },
  { id: 'odds_up',          label: '+20%',    group: 'quality',   desc: 'Chance: in 3 Wochen mindestens einmal 20 % höher', after: 'substanz' },
  { id: 'odds_down',        label: '−20%',    group: 'quality',   desc: 'Risiko: in 3 Wochen mindestens einmal 20 % tiefer', after: 'odds_up' },
  { id: 'bias',             label: 'Bias',    group: 'quality',   desc: 'Markt-Bias −100…+100' },
  { id: 'sma200_trend',     label: 'S200Ø',   group: 'quality',   desc: 'Ø-Wachstum der SMA200 je Monat' },
  { id: 'trend200',         label: '200er',   group: 'quality',   desc: 'Kurs zur SMA200 und Richtung der Linie', after: 'sma200_trend' },
  { id: 'sma20_slope',      label: 'S20 %',   group: 'quality',   desc: 'Steigung der SMA20 in 5 Handelstagen, darunter in 20', after: 'trend200' },
  { id: 's200_dist',        label: '%S200',   group: 'quality',   desc: 'Abstand zur SMA200' },
  { id: 'setup_mix',        label: 'Setup',   group: 'quality',   desc: 'Setup und SMA-Trendumkehr' },
  { id: 'formation',        label: 'Formation', group: 'quality', desc: 'Chartformation und ihr Stand (Kanal, Dreieck, Keil, Flagge, Bodenformen)', after: 'setup_mix' },
  { id: 'q_entry',          label: 'ME',      group: 'quality',   desc: 'Momentum-Einstieg 0–100' },
  { id: 'tw',               label: 'TW',      group: 'quality',   desc: 'Trendwendegefahr 0–100, hoch = mehr Warnzeichen', after: 'q_entry' },
  { id: 'crv',              label: 'CRV',     group: 'quality',   desc: 'Chance-Risiko: Luft bis Widerstand ÷ Abstand zum Stopp' },
  { id: 'trend_age',        label: 'Dauer',   group: 'quality',   desc: 'Trenddauer in Tagen' },
  { id: 'analyst_net',      label: 'Ana',     group: 'quality',   desc: 'Analysten-Saldo 30 Tage' },
  { id: 'tv_pt',            label: 'PTØ%',    group: 'quality',   desc: 'Analysten-Konsensziel zum Kurs' },
  { id: 'tv_fair',          label: 'Fair%',   group: 'quality',   desc: 'Fairer Kurs (Reverse-DCF) zum Kurs' },
  { id: 'tv_roic',          label: 'ROIC',    group: 'substance', desc: 'Return on Invested Capital' },
  { id: 'tv_div',           label: 'Div%',    group: 'substance', desc: 'Dividendenrendite' },
  { id: 'tv_ebitda',        label: 'EBITDA',  group: 'substance', desc: 'EBITDA, Tönung nach Wachstum' },
  { id: 'mk_entry',         label: 'Entry',   group: 'portfolio', desc: 'Einstand (nur mit ★-Filter sichtbar)' },
  { id: 'mk_pl',            label: 'P/L',     group: 'portfolio', desc: 'Gewinn/Verlust % (nur mit ★-Filter)' },
  { id: 'mk_pl_abs',        label: 'P/Labs',  group: 'portfolio', desc: 'Gewinn/Verlust absolut (nur mit ★-Filter)' },
  // Aus anderen Ansichten (seit 08.12.2026): die wichtigsten, ausgeliefert ausgeblendet; Kopf und Zelle
  // kommen aus der jeweiligen Ansicht (VIEWS in candidate-list.js, Schlüssel = id).
  { id: 'tv_rsi',           label: 'RSI',     group: 'extra',     desc: 'Relative Strength Index (Metrics)' },
  { id: 'tv_rating',        label: 'TV·1T',   group: 'extra',     desc: 'Technisches Tagesurteil von TradingView (Score)' },
  { id: 'tv_rating1m',      label: 'Trend',   group: 'extra',     desc: 'TV-Empfehlung 1 Monat (Score)' },
  { id: 'pt_drift',         label: 'ZielΔ',   group: 'extra',     desc: 'Zieländerung der Analysten gegen den Kurs (Score)' },
  { id: 'tv_perf1m',        label: 'Perf1M',  group: 'extra',     desc: 'Performance 1 Monat' },
  { id: 'tv_perf3m',        label: 'Perf3M',  group: 'extra',     desc: 'Performance 3 Monate' },
  { id: 'trade_lstrend',    label: 'LS-Tr',   group: 'extra',     desc: 'LS-Trend über 10 Tage in % je Tag, ↗/↘ = Trendlinie gekreuzt (Trade)' },
  { id: 'trade_volr30',     label: 'V/Ø30d',  group: 'extra',     desc: 'Volumen gegen Ø 30 Tage (Trade)' },
  { id: 'trade_breakout',   label: 'Brk↑%',   group: 'extra',     desc: 'Breakout-Wahrscheinlichkeit ~10 Tage (Trade)' },
  { id: 'tv_mcap',          label: 'MCap',    group: 'extra',     desc: 'Marktkapitalisierung (Fundamental)' },
  { id: 'tv_pe',            label: 'KGV',     group: 'extra',     desc: 'Kurs-Gewinn-Verhältnis TTM (Fundamental)' },
  { id: 'tv_earnings',      label: 'Earnings',group: 'extra',     desc: 'Nächster Quartalstermin (Fundamental)' },
];
const ALL_IDS = STD_COLUMNS.map((c) => c.id);
/** Spalten aus anderen Ansichten (Gruppe „extra“). */
export const EXTRA_IDS = STD_COLUMNS.filter((c) => c.group === 'extra').map((c) => c.id);
/** Kleine Grafiken, nur für „Karten live“ (seit 02.01.2027, Vorgabe David): frei wählbar wie ein Wert, vorher stand dort fest die Kurslinie über 3 Monate. */
const CARD_GFX = [
  { id: 'atrp_bar', label: 'ATRP-Balken',  group: 'gfx', desc: 'Heutige Bewegung im Verhältnis zur üblichen Tagesspanne' },
  { id: 'day_line', label: 'Tagesverlauf', group: 'gfx', desc: 'LS-Kurs heute gegen den Schluss von gestern' },
  { id: 'day_span', label: 'Tagesspanne',  group: 'gfx', desc: 'LS-Kurs zwischen Tagestief und Tageshoch' },
  { id: 'line_3m',  label: 'Kurslinie',    group: 'gfx', desc: 'Kurs über 3 Monate, letzte Woche farbig' },
];
const GFX_IDS = CARD_GFX.map((c) => c.id);
export const COLUMN_BY_ID = new Map([...STD_COLUMNS, ...CARD_GFX].map((c) => [c.id, c]));

const LIVE_ONLY = ['ls_price', 'ls_chg', 'dyn', 'atrp'];
/** Seit 22.12.2026 wählbar, ausgeliefert ausgeblendet. */
const OPTIONAL = ['crv', 'isin_cc'];   // isin_cc seit 23.12.2026
/** Seit 24./25.12.2026 im Layout „Standard“ sichtbar, in „Live“ wählbar. */
const STD_ONLY = ['score_neu', 'substanz', 'odds_up', 'odds_down', 'trend200', 'tw', 'formation'];
const RANGE = ['range_sup', 'range_pos', 'range_res'];

/** Ausgelieferte Layouts: Standard ohne LS- und S/R-Spalten, Live ohne Name, LS · LSΔ · ATRP · Sup · Range · Res vorn. */
export const DEFAULT_LAYOUTS = {
  standard: { order: [...ALL_IDS], off: [...LIVE_ONLY, ...RANGE, ...OPTIONAL, ...EXTRA_IDS] },
  live: {
    order: [...LIVE_ONLY, ...RANGE, ...ALL_IDS.filter((id) => !LIVE_ONLY.includes(id) && !RANGE.includes(id))],
    off: ['name', ...STD_ONLY, ...OPTIONAL, ...EXTRA_IDS],
  },
};

/** Kartenansicht (seit 30.12.2026, Vorgabe David): 1 bis `CARD_MAX` Werte je Karte. Breite Spalten passen dort nicht und sind nicht wählbar. */
export const CARD_MAX = 3;
/** Ohne Live-Schalter stehen Kurslinie mit Trend und Signal fest (31.12.2026, Vorgabe David), daneben ist Platz für zwei Werte. */
export const cardMax = (name) => (name === 'cards' ? 2 : name === 'cards_live' ? 4 : CARD_MAX);
const CARD_SKIP = ['name', 'isin_cc', 'range_pos', 'range52', 'trade_rule', 'setup_mix', 'formation'];
/** Ohne Live-Schalter: nur, was sich laufend ändert. Score, Substanz, Börsenwert und Kursziel stehen in der festen Zeile der Karte. */
const CARD_ON = ['s200_dist', 'tv_rsi'];
/** Fassung der Voreinstellung „Karten“: ältere gespeicherte Auswahl gilt nicht mehr, danach bleibt jede eigene Wahl. */
const CARD_REV = 4;
/** Zweites Set mit aktivem Live-Schalter (Layout `cards_live`, Vorgabe David), wie „Live“ bei der Tabelle. */
const CARD_LIVE_ON = ['atrp_bar', 'ls_price', 'ls_chg', 'atrp'];
/** Ab Fassung 2 vier Plätze: Eine ältere eigene Auswahl bleibt, der ATRP-Balken kommt an die Stelle der früheren Kurslinie. */
const CARD_LIVE_REV = 2;
export const isCardLayout = (name) => name === 'cards' || name === 'cards_live';
/** Klartext im Kartenkopf statt der Tabellenkürzel. */
export const CARD_LABEL = { tv_chg1d: '1 Tag', tv_perfw: '5 Tage', tv_perf1m: '1 Monat', tv_perf3m: '3 Monate', tv_overall_score: 'Alt', ls_chg: 'LS heute', tv_sma200_dist: 'SMA200', s200_dist: 'SMA200', substanz: 'Substanz', atrp_bar: '% ATR', day_line: 'Verlauf', day_span: 'Spanne', line_3m: '3 M' };
/** Schmale Spalten der Karte in px, alle übrigen 62. */
const CARD_W = { tv_rsi: 52, substanz: 56, score_neu: 48 };
/** `signal` = Spalte für das Signal nach dem ersten Wert (ohne Live-Schalter). */
export const cardWidths = (ids, signal = false) => ids.map((id, i) => (id === 'atrp_bar' ? 'minmax(56px, 76px)' : GFX_IDS.includes(id) ? 'minmax(34px, 58px)' : signal ? `${CARD_W[id] ?? 62}px${!i ? ' 52px' : ''}` : `minmax(48px, ${CARD_W[id] ?? 62}px)`)).join(' ');
const CARD_IDS = [...CARD_ON, ...ALL_IDS.filter((id) => !CARD_ON.includes(id) && !CARD_SKIP.includes(id))];
DEFAULT_LAYOUTS.cards = { order: CARD_IDS, off: CARD_IDS.slice(cardMax('cards')) };
/** Gewählte Werte vorn, höchstens `cardMax`, mindestens einer. */
function cardLayout(stored, name) {
  const live = name === 'cards_live', def = live ? CARD_LIVE_ON : CARD_ON, ids = live ? [...GFX_IDS, ...CARD_IDS] : CARD_IDS;
  const known = (l) => [...new Set(l ?? [])].filter((id) => ids.includes(id));
  const off = new Set(stored?.off ?? []);
  let on = stored ? known(stored.order).filter((id) => !off.has(id)).slice(0, cardMax(name)) : def;
  if (!on.length) on = def;
  const rest = ids.filter((id) => !on.includes(id));
  return { order: [...on, ...rest], off: rest };
}

/** Ungespeicherte Auswahl des Spalten-Editors ordnen (gewählte Werte nach vorn). */
export const cardLayoutOf = (name, state) => cardLayout(state, name);

function loadAll() {
  if (memAll) return structuredClone(memAll);
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
}

/** Gespeichertes Layout bereinigt: { order, off } mit allen bekannten IDs genau einmal. */
export function resolveLayout(name, stored = loadAll()[name]) {
  if (name === 'cards' && stored && stored.rev !== CARD_REV) {   // Fassung 3 hatte einen Platz: der gewählte Wert bleibt, der SMA200-Abstand kommt davor
    const own = stored.rev === 3 && stored.order?.find((id) => !stored.off?.includes(id));
    stored = own && own !== 's200_dist' ? { order: ['s200_dist', own], off: [] } : undefined;
  }
  if (name === 'cards_live' && stored && stored.rev !== CARD_LIVE_REV) {
    const off = new Set(stored.off ?? []);
    stored = { order: ['atrp_bar', ...(stored.order ?? []).filter((id) => !off.has(id)).slice(0, 3)], off: [] };
  }
  if (isCardLayout(name)) return cardLayout(stored, name);
  const def = DEFAULT_LAYOUTS[name] ?? DEFAULT_LAYOUTS.standard;
  if (!stored || !Array.isArray(stored.order)) return { order: [...def.order], off: [...def.off] };
  const seen = new Set();
  const order = stored.order.filter((id) => COLUMN_BY_ID.has(id) && !seen.has(id) && seen.add(id));
  const knownOff = new Set((stored.off ?? []).filter((id) => COLUMN_BY_ID.has(id)));
  for (const id of def.order) {
    if (seen.has(id)) continue;
    const at = order.indexOf(COLUMN_BY_ID.get(id).after);   // neue Spalte → hinter `after`, sonst ans Ende; Sichtbarkeit nach Vorgabe
    if (at >= 0) order.splice(at + 1, 0, id); else order.push(id);
    if (def.off.includes(id)) knownOff.add(id);
  }
  return { order, off: order.filter((id) => knownOff.has(id)) };
}

/** Sichtbare Spalten in Reihenfolge. */
export function visibleColumns(name) {
  const { order, off } = resolveLayout(name);
  const o = new Set(off);
  return order.filter((id) => !o.has(id));
}

/** @returns {boolean} dauerhaft gespeichert? */
function storeAll(all) {
  const ok = setItemSafe(KEY, JSON.stringify(all));
  memAll = ok ? null : all;
  return ok;
}

export function saveLayout(name, layout) {
  const all = loadAll();
  all[name] = { order: [...layout.order], off: [...layout.off], ...(name === 'cards' && { rev: CARD_REV }), ...(name === 'cards_live' && { rev: CARD_LIVE_REV }) };
  return storeAll(all);
}

export function resetLayout(name) {
  const all = loadAll();
  delete all[name];
  return storeAll(all);
}
