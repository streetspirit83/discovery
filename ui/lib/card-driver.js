/**
 * Aufgeklappte Karte: Börsengang und „Treiber“ (seit 31.12.2026, Vorgabe David) — reine Logik, ohne KI, ohne Abruf.
 *
 * Treiber = begründete Vermutung, was den Kurs zuletzt bewegt hat. Erklärt wird nur eine auffällige Bewegung (`WIN`: 1 Tag, 5 Tage, 1 Monat, gemessen
 * an der ATRP des Titels), in dieser Reihenfolge:
 *   1. Firma    Quartalszahlen im Zeitraum, sonst eine Meldung, deren Art (`TYPES`) und Ton (`headlineTone`) zur Richtung passen, sonst Pflichtmeldung (SEC)
 *   2. Gruppe   Sub-Sektor oder Thema: Median der anderen Titel läuft in dieselbe Richtung, stärker als die Region, breit (`DR.share`) und groß genug (`DR.cover`)
 *   3. Sonstige Gesamtmarkt · Analysten (Saldo 30 Tage) · Ausbruch bzw. Kreuzung der SMA200 · Gegenbewegung
 *   4. Rückfall  enge Korrelation mit dem Branchen-ETF (`followText`, Rechnung wie Detail › Trend › Sektor), auch ohne auffällige Bewegung
 * Zuerst Zeiträume in Richtung der jüngsten auffälligen Bewegung, danach die übrigen. Trägt nichts, null: Das Feld bleibt leer.
 * Zeitliche Nähe ist kein Beweis. Schwellen gesetzt, nicht im Rückblick geprüft; reine Anzeige, zählt nirgends mit.
 */
import { headlineTone, nameMatcher } from './news-tone.js?v=20261226k';
import { businessFocus } from './business-focus.js?v=20261229f';
import { groupName } from './dyn-groups.js?v=20261229f';
import { cardSignal } from './card-signal.js?v=20261231zc';
import { regionOf } from './score-neu.js?v=20261225d';
import { filingLabel, filingTone } from './sec-filings.js?v=20261219a';
import { isEtf } from './instrument-type.js?v=20260831a';

export const DR = { peers: 4, share: 0.65, cover: 0.35, market: 0.5, marketN: 20, maxAge: 5, analysts: 2, rebound: 1, tie: 0.6 };
/* min = Mindestbewegung in %, z = in Vielfachen der üblichen Schwankung (ATRP × √Tage), rel = Mindestvorsprung der Gruppe vor der Region in Punkten, news = Mindestgewicht einer Meldung (über einen Monat erklären nur gewichtige) */
const WIN = [
  { key: 'd', field: 'change_1d', label: '1 Tag', short: '1 T', days: 1, back: 1, min: 2, z: 0.8, rel: 0.7 },
  { key: 'w', field: 'perf_w', label: '5 Tage', short: '5 T', days: 5, back: 5, min: 3, z: 0.5, rel: 1.5 },
  { key: 'm', field: 'perf_1m', label: '1 Monat', short: '1 M', days: 21, back: 21, min: 6, z: 0.5, rel: 3, news: 5 },
];
const DAY = 864e5;
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}\u00a0%`;
const dm = (t) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });

/** Börsengang als MM/JJJJ: Firmenprofil (ROIC), ersatzweise TradingView; null ohne Angabe. */
export function ipoText(c) {
  const r = /^(\d{4})(?:-(\d{2}))?/.exec(String(c?.company_profile?.facts?.ipo_date ?? ''));
  if (r) return r[2] ? `${r[2]}/${r[1]}` : r[1];
  const t = num(c?.tv_data?.ipo_offer_date);
  if (t == null) return null;
  const d = new Date(t * 1000);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

/* Art der Meldung → Bezeichnung, wichtigste zuerst. Was hier nicht passt, gilt nicht als Auslöser (Kolumnen, Kurslisten). */
const TYPES = [
  ['Übernahme', 5, /\b(?:acqui(?:res?|red|sition)|merger|takeover|buyout|to buy|tender offer)\b|übernahme|übernimmt|fusion/i],
  ['Studie oder Zulassung', 5, /\b(?:fda|ema|phase (?:\d|i+)|trial|approv(?:al|es|ed)|clearance|endpoint)\b|zulassung|studie/i],
  ['Ausblick', 5, /\b(?:guidance|outlook|forecasts?)\b|prognose|ausblick|gewinnwarnung/i],
  ['Geschäftszahlen', 4, /\b(?:results?|earnings|revenue|profit|quarter(?:ly)?|q[1-4]|eps)\b|quartal|umsatz|gewinn(?!t)|geschäftszahlen/i],
  ['Auftrag oder Vertrag', 4, /\b(?:contracts?|orders?|awarded|deal|agreement|partnership|partners with)\b|auftr(?:ag|äge)|vertrag|partnerschaft|großbestellung/i],
  ['Finanzierung', 4, /\b(?:(?:stock|share|public|secondary|notes|equity) offering|convertible|raises? (?:funds|capital|\$)|financing|loan|dilution)\b|kapitalerhöhung|wandelanleihe|finanzierung/i],
  ['Rechtsstreit oder Ermittlung', 4, /\b(?:lawsuits?|probe|investigation|court|ruling|settle(?:s|ment)?|fined?|antitrust|short (?:seller|report))\b|klage|ermittl|kartell|strafe/i],
  ['Aktienrückkauf oder Dividende', 3, /\b(?:buyback|repurchase|dividend)\b|rückkauf|dividende/i],
  ['Führungswechsel', 3, /\b(?:steps down|resigns?|(?:appoints?|names?|new|replaces?|ousts?) (?:\w+ ){0,4}(?:ceo|cfo|chief))\b|neuer (?:vorstandschef|finanzchef|chef)/i],
  ['Analystenurteil', 3, /\b(?:up|down)grade[sd]?\b|price target|hochgestuft|abgestuft|kursziel/i],
  ['Indexaufnahme', 3, /\b(?:joins?|added to|to join|to exit) (?:the )?(?:s&p|nasdaq|russell|dow)\b|dax-aufstieg|dax-abstieg/i],
  ['Produkt', 2, /\b(?:launch(?:es|ed)?|unveils?|recall)\b|rückruf|stellt .* vor/i],
];
const NOISE = /\b(?:weekly recap|stocks? to watch|top \d+|\d+ (?:stocks|reasons)|best .{0,20}stocks|etfs?\b|zacks|motley|here'?s (?:why|what)|should you|heads? for|conference|insiders?)\b/i;
/* „Aktie fällt nach …“: Die Schlagzeile nennt Bewegung und Grund selbst. */
const CAUSE = /(?:shares?|stocks?|aktien?)\b[^;]{0,40}\b(?:ris|ros|jump|climb|soar|surg|gain|rall|fall|fell|drop|slid|sink|tumbl|plung|slump|steig|spring|fäll|sack|rutsch|bricht|gewinn|verlier)\w*[^;]*\b(?:as|after|on|amid|nach|wegen|dank)\b/i;
const ANALYST = { upgrade: [1, 'Hochstufung'], list_add: [1, 'Empfehlungsliste'], target_up: [1, 'Kursziel erhöht'], downgrade: [-1, 'Abstufung'], list_remove: [-1, 'von Empfehlungsliste gestrichen'], target_down: [-1, 'Kursziel gesenkt'] };

/** Zeitraum in ms: Schluss vor der Bewegung bis Schluss des letzten Kurstags. */
function spanOf(c, w) {
  const t = c.tv_data, day = t.bar_day ?? String(t.fetched_at ?? '').slice(0, 10), close = regionOf(c.exchange) === 'US' ? '21:00' : '16:35', end = Date.parse(`${day}T${close}:00Z`);
  if (!Number.isFinite(end)) return null;
  const d = new Date(end);
  for (let n = w.back; n > 0;) { d.setUTCDate(d.getUTCDate() - 1); if (d.getUTCDay() % 6) n--; }
  return { from: +d, to: end, day };
}

/** Meldung, die zur Richtung passt: { label, item } oder null. */
function newsOf(c, items, span, dir, least = 0) {
  const named = nameMatcher(c);
  let best = null;
  for (const it of items ?? []) {
    const at = Date.parse(it.date ?? ''), title = String(it.title ?? '');
    if (!(at >= span.from && at <= span.to)) continue;
    const act = ANALYST[it.analyst?.action];
    let label, s;
    if (it.analyst) {
      if (act?.[0] !== dir) continue;
      label = `Analysten: ${act[1]}${it.analyst.firm ? ` durch ${it.analyst.firm}` : ''}`; s = /upgrade|downgrade/.test(it.analyst.action) ? 3 : 1;
    } else {
      if (NOISE.test(title) || title.endsWith('?') || headlineTone(title, named) !== dir) continue;
      const type = TYPES.find(([, , re]) => re.test(title)), why = CAUSE.test(title);
      if (!type && !why) continue;
      label = type?.[0] ?? 'Meldung'; s = (type?.[1] ?? 2) + (why ? 3 : 0) + (/reuters|dpa|dow jones/i.test(it.source ?? '') ? 1 : 0);
    }
    if (s >= least && (!best || s > best.s)) best = { s, label, at, item: it };
  }
  return best;
}
/** Quartalszahlen im Zeitraum zählen in beide Richtungen: Auch gute Zahlen können den Kurs drücken. */
function earningsOf(c, items, span) {
  const e = num(c.tv_data.earnings_last_date), at = e == null ? null : e * 1000;
  if (at == null || at < span.from - DAY / 2 || at > span.to) return null;
  const named = nameMatcher(c), re = TYPES[3][2];
  const item = (items ?? []).filter((it) => !it.analyst && Math.abs(Date.parse(it.date ?? '') - at) < 1.5 * DAY && re.test(it.title) && !NOISE.test(it.title) && !String(it.title).endsWith('?') && named(it.title))
    .sort((a, b) => Math.abs(headlineTone(b.title, named) ?? 0) - Math.abs(headlineTone(a.title, named) ?? 0))[0] ?? null;
  return { label: 'Quartalszahlen', at, item };
}
function filingOf(c, span, dir) {
  const at = (x) => Date.parse(x.at ?? x.date ?? ''), f = (c.sec_filings ?? []).find((x) => at(x) >= span.from - DAY / 2 && at(x) <= span.to && (filingTone(x) === 'neg' ? dir < 0 : filingTone(x) === 'key'));
  return f ? { label: `Pflichtmeldung: ${filingLabel(f)}`, at: at(f), item: null } : null;
}

const keysOf = (c) => c.biz?.kw ?? businessFocus(c).map((t) => t.key);   // `biz.kw` ist vorgerechnet, das Profil zu lesen kostet am Handy
/** Andere Aktien mit frischem Stand, je Titel einmal. */
export function peersOf(c, pool) {
  const id = (x) => `${String(x.symbol ?? '').toUpperCase()}:${String(x.exchange ?? '').toUpperCase()}`, seen = new Set([id(c)]), at = Date.parse(c.tv_data?.fetched_at ?? ''), firm = String(c.name ?? '').toLowerCase(), out = [];
  for (const p of pool ?? []) {
    if (!p?.tv_data || seen.has(id(p)) || isEtf(p) || (firm && String(p.name ?? '').toLowerCase() === firm)) continue;
    seen.add(id(p));
    if (Math.abs(Date.parse(p.tv_data.fetched_at ?? '') - at) > DR.maxAge * DAY) continue;
    out.push(p);
  }
  return out;
}
/** Kennzahlen einer Gruppe, nach Möglichkeit nur aus der Region des Titels (gleiche Handelszeiten). */
function packOf(list, w, region) {
  const own = list.filter((p) => regionOf(p.exchange) === region), v = (own.length >= DR.peers ? own : list).map((p) => num(p.tv_data[w.field])).filter((x) => x != null);
  return { n: v.length, med: median(v), up: v.filter((x) => x > 0).length, down: v.filter((x) => x < 0).length };
}
function groupOf(c, peers, w, move, market) {
  const dir = Math.sign(move), region = regionOf(c.exchange), themes = businessFocus(c), list = [];
  if (c.sub_sector) list.push(['Sub-Sektor', groupName(c.sub_sector), peers.filter((p) => p.sub_sector === c.sub_sector)]);
  for (const t of themes) list.push(['Thema', t.label, peers.filter((p) => keysOf(p).includes(t.key))]);
  let best = null;
  for (const [kind, name, l] of list) {
    const g = packOf(l, w, region), k = dir > 0 ? g.up : g.down;
    if (g.n < DR.peers || g.med * dir <= 0 || k / g.n < DR.share || (g.med - (market?.med ?? 0)) * dir < w.rel || g.med / move < DR.cover) continue;
    const s = Math.min(1, g.med / move) + k / g.n + (kind === 'Sub-Sektor' ? 0.1 : 0);
    if (!best || s > best.s) best = { s, brief: `${name} ${pct(g.med)}`, text: `${kind} ${name}: im Median ${pct(g.med)}, ${k} von ${g.n} Titeln ${dir > 0 ? 'im Plus' : 'im Minus'}` };
  }
  return best;
}
function otherOf(c, w, move, market, now) {
  const dir = Math.sign(move), t = c.tv_data;
  if (market?.n >= DR.marketN && market.med * dir > 0 && market.med / move >= DR.market) return { brief: `Gesamtmarkt ${pct(market.med)}`, text: `Gesamtmarkt: Aktien ${regionOf(c.exchange) === 'US' ? 'in den USA' : 'in Europa'} im Median ${pct(market.med)}` };
  const net = num(c.analyst_30d?.net);
  if (w.key !== 'd' && net != null && net * dir >= DR.analysts) return { brief: `Analysten: mehr ${dir > 0 ? 'Anhebungen' : 'Senkungen'}`, text: `Analysten: in 30 Tagen überwiegend ${dir > 0 ? 'Anhebungen' : 'Senkungen'}` };
  const s = cardSignal(c, now);
  if (s?.dir === dir && (s.kind === 'form' || s.kind === 'sma') && s.ago <= w.days) return { brief: s.text, text: `Charttechnik: ${s.text}` };
  const m = num(t.perf_1m), wk = num(t.perf_w);
  if (w.key === 'w' && m != null && wk > -100) {
    const before = ((1 + m / 100) / (1 + wk / 100) - 1) * 100;
    if (before * dir < 0 && Math.abs(before) / (t.atrp * 4) >= DR.rebound) return { brief: `Gegenbewegung nach ${pct(before)}`, text: `Gegenbewegung nach ${pct(before)} in den Wochen davor` };
  }
  return null;
}

/* Branche je ETF, kurz: Gemessen wird die Bindung an den ETF, nicht an den Sub-Sektor des Titels. */
const ETF_NAME = { XLK: 'Technologie', XLV: 'Gesundheit', XLF: 'Finanzen', XLP: 'Basiskonsum', XLY: 'Konsum', XLI: 'Industrie', XLB: 'Grundstoffe', XLE: 'Energie', XLU: 'Versorger', XLC: 'Kommunikation', XLRE: 'Immobilien',
  SMH: 'Halbleiter', IBB: 'Biotech', IGV: 'Software', IHI: 'Medizintechnik', ITA: 'Rüstung', KRE: 'Regionalbanken', GDX: 'Goldminen' };
/**
 * Rückfall, wenn kein Treiber trägt (Vorgabe David, Anlass TTMI): Der Kurs hängt eng an der Branche. Mittlere und lose Bindung erklären nichts → null.
 * Bewusst so kurz, dass der Text am Handy in eine Zeile passt. @param corr Ergebnis von `sectorCorr`
 */
/** Name der Branche zum ETF aus `sectorCorr`. */
export const etfName = (corr) => ETF_NAME[corr?.etf?.sym] ?? corr?.etf?.sym ?? null;
export function followText(corr) {
  if (!(corr?.r >= DR.tie)) return null;
  return `Folgt vor allem der Branche ${ETF_NAME[corr.etf.sym] ?? corr.etf.sym} (Korr. ${corr.r.toFixed(2).replace('.', ',')})`;
}

/**
 * @param c Kandidat · @param {{ items?: Array, pool?: Array, now?: number }} ctx Meldungen aus dem TV-Feed, alle Titel der App
 * @returns {{ kind: 'news'|'group'|'other', text, brief, move, item }|null}  `text` ohne Zeitraum, `brief` = Kurzform für die Karte mit Zeitraum („Halbleiter +8,2 % · 1 M“, Vorgabe David), `move` = „5 Tage +8,1 %“, `item` = Meldung dazu
 */
export function cardDriver(c, { items = [], pool = [], now = Date.now() } = {}) {
  const t = c?.tv_data, atrp = num(t?.atrp);
  if (!t || !(atrp > 0) || isEtf(c) || !(now - Date.parse(t.fetched_at ?? '') <= DR.maxAge * DAY)) return null;
  const hot = WIN.map((w) => ({ w, move: num(t[w.field]), span: spanOf(c, w) })).filter((x) => x.span && x.move != null && Math.abs(x.move) >= x.w.min && Math.abs(x.move) / (atrp * Math.sqrt(x.w.days)) >= x.w.z);
  if (!hot.length) return null;
  const peers = peersOf(c, pool), region = regionOf(c.exchange), same = peers.filter((p) => regionOf(p.exchange) === region), dir = Math.sign(hot[0].move);
  for (const part of [hot.filter((x) => Math.sign(x.move) === dir), hot.filter((x) => Math.sign(x.move) !== dir)]) {
    const done = (kind, x, text, item = null, brief = null) => ({ kind, text, item, brief: brief ? `${brief} · ${x.w.short}` : text, move: `${x.w.label} ${pct(x.move)}` });
    for (const x of part) {
      const n = earningsOf(c, items, x.span) ?? newsOf(c, items, x.span, Math.sign(x.move), x.w.news) ?? filingOf(c, x.span, Math.sign(x.move));
      if (n) return done('news', x, n.label === 'Meldung' ? `Meldung vom ${dm(n.at)}` : `${n.label} (${dm(n.at)})`, n.item);
    }
    for (const x of part) x.market = packOf(same, x.w, region);
    for (const x of part) { const g = groupOf(c, peers, x.w, x.move, x.market); if (g) return done('group', x, g.text, null, g.brief); }
    for (const x of part) { const o = otherOf(c, x.w, x.move, x.market, now); if (o) return done('other', x, o.text, null, o.brief); }
  }
  return null;
}
