/**
 * Sektor-Map (Monitor-Reiter, seit 14.12.2026) – reine Logik für `components/sector-map.js`.
 *
 * Baum Sektor → Sub-Sektor → Titel über den Ausschnitt des Monitors. Je Knoten: Anzahl, Börsenwert-Summe
 * grob in USD (`mcapUsd` aus compare-data.js), Median der Performance im gewählten Horizont und die Breite
 * (Anteil der Titel im Plus). Sortierbar nach Börsenwert, Performance oder Anzahl.
 * Dazu der KI-Prompt „Outlook“ je Sub-Sektor (oder Sektor) mit Import-Link für die Inbox.
 */

import { dimsOf, median, perfOf } from './market-scope.js?v=20261116d';
import { mcapUsd } from './compare-data.js?v=20261213d';


export const SORTS = [
  { key: 'perf', label: 'Performance' },
  { key: 'score', label: 'KI-Score' },
];

/* Zeitraum der Sektor-Map (seit 14.12.2026 nur 3M/12M): Markt-Spalte und eigene Spalte (12M gibt es an den Titeln nicht). */
export const MAP_HZ = [
  { key: '3M', label: '3 Monate', mkt: 'p3', own: 'perf_3m', cap: 20 },
  { key: '12M', label: '12 Monate', mkt: 'py', own: null, cap: 40 },
];
export const hzOf = (k) => MAP_HZ.find((h) => h.key === k) ?? MAP_HZ[0];

function stats(items, ownKey) {
  const perfs = ownKey ? items.map((c) => perfOf(c, ownKey)).filter((v) => v != null) : [];
  return {
    n: items.length,
    cap: items.reduce((s, c) => s + (mcapUsd(c) ?? 0), 0),
    own: median(perfs),
    up: perfs.length ? perfs.filter((v) => v > 0).length / perfs.length : null,
  };
}

const sorter = (key) => (a, b) => {
  const va = a[key], vb = b[key];
  if (va == null && vb == null) return a.name.localeCompare(b.name);
  if (va == null) return 1;
  if (vb == null) return -1;
  return vb - va || a.name.localeCompare(b.name);
};

/**
 * Baum Sektor → Sub-Sektor: Vereinigung aus den eigenen Titeln und den Marktdaten (`market` aus sector-market.js,
 * darf fehlen). Je Knoten eigene Kennzahlen (n, cap, own, up, items) und `mkt` (Markt-Aggregat oder null);
 * `perf` = Markt im Zeitraum, ersatzweise der Median der eigenen Titel (`perfSrc` 'mkt' | 'own').
 * Sortierung: Performance (Markt, wo vorhanden) oder KI-Score (`scoreOf(key)`, ohne Score ans Ende); cap/n bleiben intern.
 */
export function buildSectorTree(cands, { hz = '3M', sort = 'perf', market = null, scoreOf = null } = {}) {
  const H = hzOf(hz);
  const bySector = new Map();
  const ensure = (sec) => { if (!bySector.has(sec)) bySector.set(sec, new Map()); return bySector.get(sec); };
  for (const c of cands ?? []) {
    const d = dimsOf(c);
    const subs = ensure(d.sector);
    if (!subs.has(d.sub)) subs.set(d.sub, []);
    subs.get(d.sub).push(c);
  }
  if (market?.sectors) {
    for (const sec of Object.keys(market.sectors)) ensure(sec);
    for (const k of Object.keys(market.subs ?? {})) {
      const [sec, sub] = k.split('\u0001');
      const subs = ensure(sec);
      if (!subs.has(sub)) subs.set(sub, []);
    }
  }
  const finish = (node, mkt) => {
    const mv = mkt?.[H.mkt] ?? null;
    node.mkt = mkt ?? null;
    node.perf = mv ?? node.own;
    node.perfSrc = mv != null ? 'mkt' : node.own != null ? 'own' : null;
    node.capSort = mkt?.cap || node.cap || null;
    node.nSort = node.n || (mkt ? mkt.n / 1e6 : null);
    node.scoreSort = scoreOf?.(node.key) ?? null;
    return node;
  };
  const sk = sort === 'score' ? 'scoreSort' : sort === 'n' ? 'nSort' : sort === 'cap' ? 'capSort' : 'perf';
  const tree = [...bySector.entries()].map(([sector, subs]) => {
    const all = [...subs.values()].flat();
    const subNodes = [...subs.entries()].map(([sub, items]) => finish({
      name: sub, key: `${sector}\u0001${sub}`, sector, level: 'sub', ...stats(items, H.own),
      items: [...items].sort((a, b) => (mcapUsd(b) ?? -1) - (mcapUsd(a) ?? -1)),
    }, market?.subs?.[`${sector}\u0001${sub}`])).sort(sorter(sk));
    return finish({ name: sector, key: sector, level: 'sector', ...stats(all, H.own), subs: subNodes,
      items: [...all].sort((a, b) => (mcapUsd(b) ?? -1) - (mcapUsd(a) ?? -1)) }, market?.sectors?.[sector]);
  });
  return tree.sort(sorter(sk));
}

/** Knoten zu einem Schlüssel (Sektor oder Sektor␁Sub-Sektor). */
export function findNode(tree, key) {
  for (const s of tree) {
    if (s.key === key) return s;
    const hit = s.subs.find((x) => x.key === key);
    if (hit) return hit;
  }
  return null;
}

/** Webseite aus dem Firmenprofil (mit Schema), sonst null. */
export function websiteOf(c) {
  const w = String(c?.company_profile?.website ?? '').trim();
  if (!w) return null;
  return /^https?:\/\//i.test(w) ? w : `https://${w.replace(/^\/+/, '')}`;
}

const APP_URL = 'https://streetspirit83.github.io/discovery/';
const EXCHANGES = 'NASDAQ, NYSE, AMEX, XETR, LSE, EURONEXT, MIL, BME, SIX, VIE, OMXSTO, OMXCOP, OSL, OMXHEX';
const pct = (v) => (v == null ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(1)} %`);

/**
 * Datenzeile eines Knotens für die KI-Prompts: Markt (TV, börsenwertgewichtet über alle Titel weltweit),
 * Branchen-ETF mit Abstand zum MSCI World und die eigenen Titel.
 * @param {object} node
 * @param {{ etf?:{sym,label}, ep?:{p3,py}, wp?:{p3,py} }} b  ETF, ETF-Performance, MSCI-World-Performance
 */
export function benchLine(node, { etf = null, ep = null, wp = null } = {}) {
  const m = node.mkt;
  const parts = [];
  parts.push(m ? `Markt (TV, ${m.n} Titel, gewichtet): 1M ${pct(m.p1)}, 3M ${pct(m.p3)}, 6M ${pct(m.p6)}, 12M ${pct(m.py)}` : 'Markt: keine Daten');
  if (etf && ep) {
    const rel = (k) => (wp?.[k] != null ? ` (rel. MSCI World ${pct(ep[k] - wp[k])})` : '');
    parts.push(`ETF ${etf.sym}: 3M ${pct(ep.p3)}${rel('p3')}, 12M ${pct(ep.py)}${rel('py')}`);
  } else if (etf) parts.push(`ETF ${etf.sym}`);
  if (node.n) parts.push(`meine Titel: ${node.n}`);
  return parts.join(' · ');
}

/**
 * KI-Prompt „Outlook“ für einen Sub-Sektor (oder Sektor): Lage, Ausblick 3–6 Monate mit Katalysatoren,
 * dann `n` Best Performer, die noch nicht im Workspace sind, und am Ende der Import-Link
 * `#add=…&sub=<Name>` (öffnet das Prüffenster, bestätigte Titel gehen in die Inbox, Quelle `ai-subsector`).
 * @param {{ node, known?:object[], n?:number, date?:string }} p  known = alle Workspace-Titel der Gruppe
 */
export function outlookPrompt({ node, known = [], n = 6, bench = {}, date = new Date().toISOString().slice(0, 10) }) {
  const isSub = node.level === 'sub';
  const what = isSub ? `den Sub-Sektor „${node.name}“ (Sektor ${node.sector})` : `den Sektor „${node.name}“`;
  const have = known.slice(0, 30).map((c) => `${c.symbol}@${c.exchange}`).join(', ');
  const mine = [...(node.items ?? [])].filter((c) => perfOf(c, 'perf_3m') != null)
    .sort((a, b) => perfOf(b, 'perf_3m') - perfOf(a, 'perf_3m')).slice(0, 5)
    .map((c) => `${c.symbol} ${pct(perfOf(c, 'perf_3m'))}`).join(', ');
  const m1 = median((node.items ?? []).map((c) => perfOf(c, 'perf_1m')));
  const m3 = median((node.items ?? []).map((c) => perfOf(c, 'perf_3m')));
  const slots = Array.from({ length: n }, () => 'TICKER:BÖRSE').join(',');
  return [
    `Erstelle einen Outlook für ${what}, Stand ${date}.`,
    'Nutze aktuelle Webquellen und nenne je Aussage Quelle und Datum. Antworte auf Deutsch, knapp und konkret.',
    '',
    '1. Lage: Was treibt die Branche gerade, was bremst sie (Nachfrage, Preise, Margen, Regulierung, Zinsen, Zyklus)?',
    '2. Ausblick 3–6 Monate: Basisszenario, Chancen und Risiken, wichtige Termine und Katalysatoren.',
    `3. Best Performer: genau ${n} börsennotierte Titel aus dieser Branche mit dem stärksten Momentum oder den besten Aussichten – USA und Europa, Marktkapitalisierung ab etwa 1 Mrd. USD. Je Titel eine Zeile: Name, Ticker @ Börse, Performance 3 Monate, ein Halbsatz warum, Hauptrisiko.`,
    have ? `Diese Titel habe ich schon, nenne sie unter 3. nicht: ${have}.` : null,
    `Daten zur Branche: ${benchLine(node, bench)}.`,
    node.n ? `Meine ${node.n} Titel dieser Branche: Median 1M ${pct(m1)}, 3M ${pct(m3)}${mine ? `; stärkste 3M: ${mine}` : ''}.` : null,
    '',
    `Schreibe am Ende genau diesen Markdown-Link und ersetze nur TICKER und BÖRSE durch die Titel aus 3., ohne Leerzeichen: [In Discovery prüfen](${APP_URL}#add=${slots}&sub=${encodeURIComponent(node.name)})`,
    `Erlaubte Börsen: ${EXCHANGES}.`,
  ].filter((l) => l != null).join('\n');
}
