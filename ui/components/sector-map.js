/**
 * Sektor-Map – Monitor-Reiter (seit 14.12.2026), Logik in `lib/sector-tree.js`, Marktdaten in `lib/sector-market.js`.
 *
 * Baum Sektor → Sub-Sektor aus eigenen Titeln und Marktdaten. Ein Schalter **3M | 12M** (gemerkt, `discovery_smap_hz`)
 * steuert alles: Balken und Wert = Markt-Performance (TradingView, alle Titel der Branche in 14 Märkten,
 * börsenwertgewichtet), darunter der Branchen-ETF, Pille = KI-Score des Zeitraums. Ohne Marktdaten der Median der
 * eigenen Titel (blasser Balken). Sub-Sektoren ohne eigene Titel stehen hinter „+ n Sub-Sektoren ohne eigene Titel“.
 * Detail (Tippen auf Sub-Sektor oder KI-Knopf): Markt 1M/3M/6M/12M · ETF 3M/12M und relativ zum MSCI World · eigene
 * Titel; beide KI-Scores mit Entwicklung seitdem (ETF gegen MSCI World) und Urteil; Scoring-Outlook (Sektor +
 * Sub-Sektoren, beide Zeiträume in einem Lauf); Best-Performer-Suche mit Import-Link; eigene Titel nach Börsenwert.
 * Detail, gleich unter den Kennzahlen: Investmenthypothese und Trend-Check (`sector-hypothesis.js`, seit 17.12.2026).
 * Oben der Sektor-Outlook für alle Sektoren. Breit (≥ 900 px, `WIDE_MQ`): Detail rechts, schmal unter der Zeile.
 */

import { icons } from '../lib/icons.js?v=20261220a';
import { CLAUDE_LOGO, CHATGPT_LOGO, PERPLEXITY_LOGO } from '../lib/ai-logos.js?v=20261125b';
import { promptUrl } from '../lib/quick-take-prompt.js?v=20261204a';
import { buildSectorTree, findNode, websiteOf, outlookPrompt, SORTS, MAP_HZ, hzOf } from '../lib/sector-tree.js?v=20261230t';
import { etfOfNode, etfPerf, WORLD, isFresh } from '../lib/sector-market.js?v=20261230t';
import { BEST_HZ, bestRanking } from '../lib/sector-best.js?v=20261222e';
import { firstSentence, mcapUsd } from '../lib/compare-data.js?v=20261230t';
import { perfOf } from '../lib/market-scope.js?v=20261116d';
import { hypothesisHtml, stanceTag } from './sector-hypothesis.js?v=20261228f';
import { nodeFit, FIT_STATE } from '../lib/market-fit.js?v=20261229f';
import { marketRegime, REGIME_REGIONS } from '../lib/market-regime.js?v=20261226h';
import { themeRadarHtml, themeRadarClick, defaultThemeState } from './theme-radar.js?v=20261229b';
import { scoringPrompt, latestScores, historyOf, realizedSince, verdict, VERDICT_LABEL, sectorCode } from '../lib/sector-outlook.js?v=20261230t';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const NF1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const NF0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const pct = (v) => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${NF1.format(Math.abs(v))} %`);
const tone = (v) => (v == null ? 'muted' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const cap = (v) => (!v ? '–' : v >= 1e12 ? `${NF1.format(v / 1e12)} Bio.` : v >= 1e9 ? `${NF0.format(v / 1e9)} Mrd.` : `${NF0.format(v / 1e6)} Mio.`);
export const WIDE_MQ = '(min-width: 900px)';

export function defaultSmapState() {
  let oh = '3M';
  let outOpen = false;
  try {
    oh = localStorage.getItem('discovery_smap_hz') === '12M' ? '12M' : '3M';
    outOpen = localStorage.getItem('discovery_smap_out') === '1';
  } catch { /* privat */ }
  return { sort: 'perf', open: new Set(), panel: null, listOpen: null, oh, outOpen, runs: [], _prompts: {},
    best: { h: 'p3', all: false, more: false, sel: new Set(), key: null, data: null, err: null, find: null },
    market: null, mktProg: null, mktErr: null, desk: null, deskErr: null, themes: defaultThemeState() };
}

/** Benchmarks eines Knotens für Prompts und Prüfung: { etf, ep, wp }. */
export function benchOf(node) {
  const etf = etfOfNode(node);
  return { etf, ep: etf ? etfPerf(etf.sym) : null, wp: etfPerf(WORLD.sym) };
}

/* ── Baum ─────────────────────────────────────────────────────────────────── */

const NO_SECTOR = /^(ohne sektor|sonstige|unbekannt|—|-)$/i;   // Sammelgruppe ohne Sektor: nicht bewerten
const DE = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
const band = (v) => (v == null ? '' : v >= 60 ? 'hi' : v <= 40 ? 'lo' : 'mid');

/** Pille mit dem neuesten KI-Score des Knotens (leer, wenn keiner da ist). */
function scorePill(node, st) {
  const l = st._latest?.[sectorCode(node.key)];
  if (!l) return '<span class="smap-score is-none" aria-hidden="true"></span>';
  const real = realizedSince(l.run, node, etfOfNode(node));
  const v = verdict(l.score, real);
  const tip = `KI-Score ${l.score} · Zeitraum ${l.run.horizon} · vom ${DE(l.run.date ?? l.run.at)}`
    + (real ? ` · seitdem ${pct(real.pct)} (${real.src})${real.rel != null ? `, rel. MSCI World ${pct(real.rel)}` : ''}` : '') + (v ? ` · ${VERDICT_LABEL[v]}` : '');
  return `<span class="smap-score smap-score--${band(l.score)}${v ? ` is-${v}` : ''}" title="${esc(tip)}">${l.score}</span>`;
}

/* Rückenwind/Gegenwind der Branche je Region (seit 29.12.2026, David; Rechnung `nodeFit`, dieselbe wie im Detail › Entry). */
const FIT_MARK = { ok: ['↗', 'pos'], warn: ['→', 'warn'], stop: ['↘', 'neg'] };
const fitsOf = (node, st) => (NO_SECTOR.test(node.name) ? [] : REGIME_REGIONS.map((r) => { const m = marketRegime(r), f = m && nodeFit(node, m, { desk: st.desk, themes: st.themes.data }); return f && { ...f, region: r, label: m.label, name: m.name }; }).filter(Boolean));
function fitTag(node, st) {
  const f = fitsOf(node, st);
  return f.length ? `<small class="smap-fit">${f.map((x) => `<span class="shy-tag shy-tag--${FIT_MARK[x.state][1]}" title="${esc(`${x.label}: ${FIT_STATE[x.state]}, ${NF0.format(x.breadth)} % von ${x.n} Aktien über SMA200`)}" aria-label="${x.label} ${FIT_STATE[x.state]}">${x.region} ${FIT_MARK[x.state][0]}</span>`).join('')}</small>` : '';
}
function fitHtml(node, st) {
  const f = fitsOf(node, st);
  if (!f.length) return '';
  return `<section class="smap-out smap-fitbox"><h4>Rückenwind und Gegenwind</h4><div class="tb-envs" role="list">${f.map((x) => `<div role="listitem" class="tb-env tb-env--${x.state}"><span class="tb-env__kind">${x.label}</span>
      <span class="tb-env__name"><b>${FIT_STATE[x.state]}</b>${[...x.why, x.capped ? 'Gesamtmarkt schwach' : null].filter(Boolean).map((w) => `<small>${esc(w)}</small>`).join('')}</span>
      <span class="tb-env__val" title="Anteil der Aktien über SMA200"><b>${NF0.format(x.breadth)} %</b><i class="tb-env__bar"><i style="width:${Math.max(0, Math.min(100, x.breadth)).toFixed(0)}%"></i></i></span></div>`).join('')}</div>
    <p class="md-note">Prozent = Aktien der Branche über ihrer SMA200 (${f.map((x) => `${x.label} ${x.n}`).join(', ')} Titel).</p></section>`;
}

/** Drei KI-Knöpfe für einen Prompt. */
function aiButtons(prompt, what) {
  return [['claude', CLAUDE_LOGO, 'Claude'], ['chatgpt', CHATGPT_LOGO, 'ChatGPT'], ['perplexity', PERPLEXITY_LOGO, 'Perplexity']]
    .map(([k, logo, l]) => `<a class="smap-aibtn" href="${esc(promptUrl(k, prompt))}" target="_blank" rel="noopener" title="${esc(what)} in ${l} öffnen">${logo}<span>${l}</span></a>`).join('');
}
const ohSeg = (st) => `<div class="dash-seg smap-oh" role="group" aria-label="Zeitraum">${MAP_HZ.map((h) =>
  `<button type="button" class="dash-seg__btn${h.key === st.oh ? ' is-active' : ''}" data-sm-oh="${h.key}" title="Performance und KI-Scores für ${h.label}">${h.key}</button>`).join('')}</div>`;
const promptBox = (key, prompt) => `<details class="smap-prompt"><summary>Prompt ansehen</summary>
    <pre>${esc(prompt)}</pre>
    <button type="button" class="btn btn-sm btn-secondary" data-sm-copy="${key}">${icons.clipboard}<span>Kopieren</span></button>
  </details>`;

/** Leiste „Sektor-Outlook“ über dem Baum: alle Sektoren bewerten lassen (3 und 12 Monate in einem Lauf). */
function outlookBarHtml(tree, st) {
  const nodes = tree.filter((n) => !NO_SECTOR.test(n.name) && (n.mkt || n.n));
  const prompt = scoringPrompt({ scope: 'all', nodes, runs: st.runs, bench: benchOf, world: etfPerf(WORLD.sym) });
  st._prompts.all = prompt;
  const last = st.runs.find((r) => r.scope === 'all');
  const n = tree.flatMap((x) => [x, ...x.subs]).filter((x) => st._latest?.[sectorCode(x.key)]).length;
  const status = last
    ? `Letzte Bewertung aller Sektoren: ${DE(last.date ?? last.at)} · ${Object.keys(last.codes ?? {}).length} ${Object.keys(last.codes ?? {}).length === 1 ? 'Eintrag' : 'Einträge'}${n ? ` · ${n} Scores ${st.oh} im Baum` : ''}. Ein neuer Lauf prüft die alten Scores gegen die seitherige Entwicklung.`
    : 'Noch keine KI-Scores. Nach der Antwort den Link „Scores in Discovery übernehmen“ antippen, dann erscheinen die Scores im Baum.';
  const data = st.market ? '' : ' Ohne Marktdaten gehen nur die ETF-Kurse mit.';
  // Seit 20.12.2026 (Mira) eingeklappt wie das Cluster-Rad, damit der Baum ohne Scrollen sichtbar ist.
  const sub = last ? `Letzte Bewertung ${DE(last.date ?? last.at)}` : 'KI-Scores 3M + 12M für alle Sektoren';
  const head = `<button type="button" class="crad-toggle" data-sm-out aria-expanded="${!!st.outOpen}">
      <span class="dash-card__icon smap-outcard__icon">${icons.sparkles}</span><b>Sektor-Outlook</b>
      <span class="md-note">${esc(sub)}</span><span class="crad-chev">${st.outOpen ? icons.chevronDown : icons.chevronRight}</span></button>`;
  if (!st.outOpen) return `<section class="dash-card crad smap-outcard is-closed">${head}</section>`;
  return `<section class="dash-card crad smap-outcard">${head}
    <div class="dash-card__body smap-outbar">
    <div class="smap-aibtns">${aiButtons(prompt, 'Sektor-Outlook')}</div>
    <p class="md-note">${status} Eingaben je Sektor: Markt-Performance (TradingView, alle Titel) und Branchen-ETF gegen MSCI World.${data}</p>
    ${promptBox('all', prompt)}
    ${pasteBox()}
  </div></section>`;
}

/** Rückweg ohne Link-Klick: Antwort oder Link einfügen (z. B. in der Android-App, wo der Link im Browser landet). */
const pasteBox = () => `<details class="smap-paste"><summary>Antwort einfügen</summary>
    <p class="md-note">Falls der Link „Scores in Discovery übernehmen“ nicht hier ankommt: Link kopieren (oder die ganze Antwort) und hier einfügen.</p>
    <div class="smap-paste__row"><input type="text" data-sm-paste-in placeholder="https://…#sscore=…" aria-label="Score-Link einfügen">
      <button type="button" class="btn btn-sm btn-primary" data-sm-paste>Übernehmen</button></div>
    <small class="smap-paste__msg md-note"></small>
  </details>`;

/** Statuszeile der Marktdaten mit Neu-Laden. */
function marketStatusHtml(st) {
  const m = st.market;
  if (st.mktProg) return `<span class="smap-mkt is-load">${icons.refreshCw} Marktdaten TV · ${st.mktProg.done}/${st.mktProg.total} Märkte …</span>`;
  if (!m) return `<span class="smap-mkt is-off">${st.mktErr ? `Marktdaten: ${esc(st.mktErr)}` : 'Keine Marktdaten (Backend nicht verbunden)'} · Balken = eigene Titel</span>`;
  const t = new Date(m.at);
  const when = `${String(t.getDate()).padStart(2, '0')}.${String(t.getMonth() + 1).padStart(2, '0')}. ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return `<span class="smap-mkt${isFresh(m) ? '' : ' is-old'}" title="TradingView-Scanner, ${m.markets} Märkte, nur Hauptlistings, börsenwertgewichtet (Börsenwert in USD), Ausreisser auf das 10.–90. Perzentil gekappt">Markt TV · ${m.markets} Märkte · ${NF0.format(m.n ?? 0)} Titel · ${when}
    <button type="button" class="icon-btn" data-sm-reload title="Marktdaten neu laden" aria-label="Marktdaten neu laden">${icons.refreshCw}</button></span>`;
}

function rowHtml(node, st) {
  const H = hzOf(st.oh);
  const w = node.perf == null ? 0 : Math.min(Math.abs(node.perf) / H.cap, 1) * 50;
  const isSector = node.level === 'sector';
  const open = isSector && st.open.has(node.key);
  const cls = ['smap-row', `smap-row--${node.level}`];
  if (open) cls.push('is-open');
  if (st.panel === node.key) cls.push('is-sel');
  if (!node.n) cls.push('is-mine0');
  const etf = etfOfNode(node);
  const ep = etf ? etfPerf(etf.sym) : null;
  const ev = ep ? (st.oh === '12M' ? ep.py : ep.p3) : null;
  const src = node.perfSrc === 'mkt' ? `Markt ${node.mkt.n} Titel` : node.perfSrc === 'own' ? 'Median eigene Titel' : 'keine Daten';
  const tip = `${node.name} · ${src} ${st.oh} ${pct(node.perf)}${etf ? ` · ETF ${etf.sym} ${pct(ev)}` : ''} · ${node.n} eigene Titel`
    + (isSector ? ' · Tippen: Sub-Sektoren ein-/ausklappen' : ' · Tippen: KI-Outlook und Titel');
  const meta = [node.mkt ? `${NF0.format(node.mkt.n)} Markt` : null, node.n ? `${node.n} eigene` : null, cap(node.mkt?.cap || node.cap)].filter(Boolean).join(' · ');
  return `<div class="smap-line">
    <div class="${cls.join(' ')}" data-sm-node="${esc(node.key)}" role="button" tabindex="0" title="${esc(tip)}" aria-expanded="${isSector ? open : st.panel === node.key}">
      <span class="smap-chev" aria-hidden="true">${isSector ? icons.chevronRight : ''}</span>
      <span class="smap-name"><b>${esc(node.name)}</b><small>${meta}${stanceTag(st.desk, node.key)}</small>${fitTag(node, st)}</span>
      <span class="smap-bar${node.perfSrc === 'own' ? ' is-own' : ''}" aria-hidden="true"><i class="${node.perf >= 0 ? 'pos' : 'neg'}" style="${node.perf >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i></span>
      ${scorePill(node, st)}
      <span class="smap-val ${tone(node.perf)}">${pct(node.perf)}<small>${etf && ev != null ? `${esc(etf.sym)} ${pct(ev)}` : node.perfSrc === 'own' ? 'eigene' : ''}</small></span>
    </div>
    <button type="button" class="smap-ai" data-sm-ai="${esc(node.key)}" title="KI-Outlook und Titel zu ${esc(node.name)}" aria-label="KI-Outlook zu ${esc(node.name)}">${icons.sparkles}</button>
  </div>`;
}

/**
 * Reiter-Inhalt.
 * @param {object[]} cands  Ausschnitt
 * @param {object} st       Zustand
 * @param {{ wide?:boolean, known?:object[] }} opts  wide = zweispaltig; known = ganzer Bucket (Prompt „schon vorhanden“)
 */
export function sectorMapHtml(cands, st, { wide = false, known = [], extra = '' } = {}) {
  st._latest = latestScores(st.runs, st.oh);
  const tree = buildSectorTree(cands, { hz: st.oh, sort: st.sort, market: st.market, scoreOf: (key) => st._latest[sectorCode(key)]?.score });
  st._tree = tree;
  st._prompts = {};
  if (st.panel && !findNode(tree, st.panel)) st.panel = null;
  const total = tree.reduce((s, x) => s + x.n, 0);
  const subsOf = (s) => (st.showAll ? s.subs : s.subs.filter((x) => x.n || x.key === st.panel || st._latest[sectorCode(x.key)]));
  const hidden = (s) => s.subs.length - subsOf(s).length;
  const seg = (attr, list, cur) => `<div class="dash-seg">${list.map((o) =>
    `<button type="button" class="dash-seg__btn${o.key === cur ? ' is-active' : ''}" data-${attr}="${o.key}">${o.label}</button>`).join('')}</div>`;
  if (!tree.length) return '<p class="dash-empty">Keine Titel im Ausschnitt.</p>';
  const detail = st.panel ? `<div class="smap-detail">${sectorPanelHtml(st, known, wide)}</div>` : '';
  const inline = (key) => (!wide && st.panel === key ? detail : '');
  const treeHtml = `<ul class="smap-tree" role="tree">
      <li class="smap-root"><span>${icons.barChart2}<b>Alle Sektoren</b> · ${tree.length} Sektoren · ${total} eigene Titel</span>
        <ul>${tree.map((s) => `<li class="smap-li${st.open.has(s.key) ? ' is-open' : ''}" role="treeitem">
          ${rowHtml(s, st)}${inline(s.key)}
          ${st.open.has(s.key) ? `<ul>${subsOf(s).map((x) => `<li class="smap-li smap-li--sub" role="treeitem">${rowHtml(x, st)}${inline(x.key)}</li>`).join('')}${hidden(s)
            ? `<li class="smap-li smap-li--more"><button type="button" class="smap-more" data-sm-all>+ ${hidden(s)} Sub-Sektoren ohne eigene Titel</button></li>` : ''}</ul>` : ''}
        </li>`).join('')}</ul>
      </li>
    </ul>`;
  const side = wide ? `<aside class="smap-side">${detail || `<div class="smap-empty">${icons.sparkles}
      <b>Sub-Sektor antippen</b><span>Hier erscheinen Kennzahlen, der KI-Outlook mit Import-Link und alle Titel der Branche.
      Für einen ganzen Sektor den KI-Knopf in seiner Zeile nutzen.</span></div>`}</aside>` : '';
  return `<div class="smap${wide ? ' smap--wide' : ''}">
    <div class="md-ctl smap-ctl">
      ${ohSeg(st)}
      ${seg('sm-sort', SORTS, st.sort)}
      ${st.showAll ? '<button type="button" class="btn btn-sm btn-secondary" data-sm-all>Nur mit eigenen Titeln</button>' : ''}
    </div>
    <div class="smap-status">${marketStatusHtml(st)}<details class="smap-help"><summary title="So liest du den Baum" aria-label="So liest du den Baum">${icons.info}</summary>
      <p class="md-note">Balken und Wert = Markt-Performance ${esc(hzOf(st.oh).label)} (alle Titel der Branche, TradingView), darunter der Branchen-ETF; Pille = KI-Score ${st.oh}. US und EU = Rückenwind ↗, gemischt → oder Gegenwind ↘ der Branche nach dem Anteil der Aktien über SMA200, Thema und These. Tippen auf einen Sektor klappt die Sub-Sektoren auf, Tippen auf einen Sub-Sektor (oder der KI-Knopf) zeigt Details${wide ? ' rechts' : ' darunter'}.</p></details></div>
    ${themeRadarHtml(st.themes, { desk: st.desk, has: (key) => !!findNode(tree, key) })}
    ${outlookBarHtml(tree, st)}
    ${extra}
    <div class="smap-cols"><div class="smap-main">${treeHtml}</div>${side}</div>
  </div>`;
}

/**
 * Klicks im Reiter. Rückgabe: 'render' (neu zeichnen), { open: id } (Detail-Sheet), { copy: key } (Prompt kopieren:
 * best | score | all, Text in `st._prompts[key]`),
 * { bestOpen: id } / { bestImport: items } (Block Best Performer),
 * { jump: key } (Themen-Radar: Knoten ist gewählt, neu zeichnen und hinscrollen),
 * { list: ids } (Titel des gewählten Knotens als Trefferliste in der Haupttabelle),
 * null (nicht zuständig). Sektor-Zeile = auf-/zuklappen, Sub-Sektor-Zeile oder KI-Knopf = Auswahl (nochmal = aufheben).
 */
export function sectorMapClick(e, st) {
  const oh = e.target.closest('[data-sm-oh]');
  if (oh) { st.oh = oh.dataset.smOh; try { localStorage.setItem('discovery_smap_hz', st.oh); } catch { /* privat */ } return 'render'; }
  if (e.target.closest('[data-sm-reload]')) return { reload: true };
  if (e.target.closest('[data-sm-paste]')) return { paste: e.target.closest('.smap-paste')?.querySelector('[data-sm-paste-in]')?.value.trim() ?? '' };
  if (e.target.closest('.smap-paste')) return null;
  if (e.target.closest('[data-sm-all]')) { st.showAll = !st.showAll; return 'render'; }
  if (e.target.closest('[data-sm-out]')) {
    st.outOpen = !st.outOpen;
    try { localStorage.setItem('discovery_smap_out', st.outOpen ? '1' : '0'); } catch { /* privat */ }
    return 'render';
  }
  if (e.target.closest('.smap-help')) return null;
  const th = themeRadarClick(e, st.themes);
  if (th?.jump) { st.panel = th.jump; st.open.add(th.jump.split('\u0001')[0]); return th; }
  if (th) return th;
  const best = bestClick(e, st);
  if (best) return best;
  const so = e.target.closest('[data-sm-sort]');
  if (so) { st.sort = so.dataset.smSort; return 'render'; }
  if (e.target.closest('[data-sm-close]')) { st.panel = null; return 'render'; }
  const open = e.target.closest('[data-sm-open]');
  if (open) return { open: open.dataset.smOpen };
  const go = e.target.closest('[data-sm-goto]');
  if (go) { st.panel = go.dataset.smGoto; st.open.add(st.panel.split('\u0001')[0]); return 'render'; }
  const cp = e.target.closest('[data-sm-copy]');
  if (cp) return { copy: cp.dataset.smCopy || 'best' };
  if (e.target.closest('[data-sm-list]')) {
    const node = st._tree ? findNode(st._tree, st.panel) : null;
    return node?.items.length ? { list: node.items.map((c) => c.id) } : null;
  }
  if (e.target.closest('.smap-detail')) return null;          // Links, Details-Aufklapper im Detailbereich
  const ai = e.target.closest('[data-sm-ai]');
  if (ai) { st.panel = st.panel === ai.dataset.smAi ? null : ai.dataset.smAi; return 'render'; }
  const row = e.target.closest('[data-sm-node]');
  if (!row) return null;
  const key = row.dataset.smNode;
  if (!key.includes('\u0001')) { st.open.has(key) ? st.open.delete(key) : st.open.add(key); return 'render'; }
  st.panel = st.panel === key ? null : key;
  return 'render';
}

/* ── Best Performer aus TradingView (seit 22.12.2026, lib/sector-best.js) ────── */

const SHORT_COUNTRY = { 'United States': 'USA', 'United Kingdom': 'UK' };
const BEST_N = 8, BEST_MORE = 30;
function bestHtml(node, st) {
  const b = st.best;
  const wrap = (body, ctl = '') => `<section class="smap-out smap-best"><h4>${icons.trendingUp} Best Performer</h4>${ctl}${body}</section>`;
  if (b.err) return wrap(`<p class="md-note">TradingView-Daten nicht abrufbar: ${esc(b.err)}</p><button type="button" class="btn btn-sm btn-secondary" data-sm-bretry>Erneut versuchen</button>`);
  if (b.key !== node.key || !b.data) return wrap('<p class="md-note"><span class="ls-loading"></span> Lade Titel der Branche …</p>');
  const hz = BEST_HZ.find((x) => x.key === b.h) ?? BEST_HZ[1];
  const list = bestRanking(b.data.rows, { h: b.h, find: b.find ?? undefined, onlyNew: !b.all });
  const shown = list.slice(0, b.more ? BEST_MORE : BEST_N);
  const seg = (items) => `<div class="dash-seg">${items.join('')}</div>`;
  const btn = (attr, on, label, title = '') => `<button type="button" class="dash-seg__btn${on ? ' is-active' : ''}" ${attr}${title ? ` title="${title}"` : ''}>${label}</button>`;
  const ctl = `<div class="md-ctl">${seg(BEST_HZ.map((x) => btn(`data-sm-bh="${x.key}"`, x.key === b.h, x.label)))}${seg([
    btn('data-sm-ball="0"', !b.all, 'Nur neue', 'Titel ausblenden, die schon in Discovery liegen'), btn('data-sm-ball="1"', b.all, 'Alle')])}</div>`;
  const rows = shown.map((r) => {
    const lead = r.own ? `<span class="tm-own" title="Schon in Discovery">${icons.eye}</span>`
      : `<input type="checkbox" class="tm-chk" data-sm-bsel="${esc(r.s)}"${b.sel.has(r.s) ? ' checked' : ''} aria-label="${esc(r.name)} auswählen">`;
    const hints = [SHORT_COUNTRY[r.country] ?? r.country, `${cap(r.cap)} $`, r.s200 != null ? `S200 ${r.s200 > 0 ? '+' : '−'}${NF0.format(Math.abs(r.s200))} %` : null, r.rsi != null ? `RSI ${NF0.format(r.rsi)}` : null].filter(Boolean).map(esc).join(' · ');
    const flag = r.rsi >= 70 ? '<span class="smap-best__flag" title="RSI ab 70">heiß</span>' : r.s200 != null && r.s200 < 0 ? '<span class="smap-best__flag" title="Kurs unter der SMA200">unter SMA200</span>' : '';
    return `<li>${lead}<button type="button" class="smap-best__main" ${r.own ? `data-sm-bopen="${esc(r.own.id)}"` : `data-sm-bsel="${esc(r.s)}"`}>
        <span class="smap-best__t"><b>${esc(r.symbol)}</b> ${esc(r.name)}</span><small title="S200 = Abstand des Kurses zur SMA200">${hints}${flag}</small></button>
      <span class="dash-num ${tone(r[b.h])}">${pct(r[b.h])}</span></li>`;
  }).join('');
  const n = b.sel.size;
  return wrap(`${shown.length ? `<ul class="smap-best__list">${rows}</ul>` : `<p class="md-note">${b.data.rows.length && !b.all ? 'Alle Titel dieser Branche liegen schon in Discovery.' : 'Keine Titel ab 1 Mrd. $ in dieser Branche.'}</p>`}
    ${list.length > shown.length && !b.more ? `<button type="button" class="btn btn-sm btn-secondary" data-sm-bmore>Mehr zeigen</button>` : ''}
    ${n ? `<div class="tm-selbar"><span>${n} ausgewählt</span><button type="button" class="btn btn-sm btn-secondary" data-sm-bclear>Aufheben</button>
      <button type="button" class="btn btn-sm btn-primary" data-sm-bimport>Prüfen &amp; in die Inbox</button></div>` : ''}
    <p class="md-note">Stärkste Titel über ${esc(hz.label)} · USA und Europa ab 1 Mrd. $ · TradingView${b.data.missing.length ? ` · ${b.data.missing.join(' und ')} gerade nicht abrufbar` : ''}. Rückblick, keine Kaufempfehlung.</p>`, ctl);
}

/** Klicks im Block; null = nicht zuständig. { bestOpen: id } · { bestImport: [{symbol, exchange, name}] } · 'render'. */
function bestClick(e, st) {
  const t = e.target.closest('[data-sm-bh],[data-sm-ball],[data-sm-bmore],[data-sm-bsel],[data-sm-bclear],[data-sm-bimport],[data-sm-bopen],[data-sm-bretry]');
  if (!t) return null;
  const b = st.best, d = t.dataset;
  if (d.smBopen) return { bestOpen: d.smBopen };
  if (d.smBimport != null) return { bestImport: b.data.rows.filter((r) => b.sel.has(r.s)).map(({ symbol, exchange, name }) => ({ symbol, exchange, name })) };
  if (d.smBh) b.h = d.smBh;
  else if (d.smBall) b.all = d.smBall === '1';
  else if (d.smBmore != null) b.more = true;
  else if (d.smBsel) { if (!b.sel.delete(d.smBsel)) b.sel.add(d.smBsel); }
  else if (d.smBclear != null) b.sel.clear();
  else if (d.smBretry != null) { b.err = null; b.key = null; }
  return 'render';
}

/* ── Detailbereich ───────────────────────────────────────────────────────── */

/**
 * @param {object} st     Zustand (st.panel = Schlüssel)
 * @param {object[]} known  alle Workspace-Titel (für „schon vorhanden“ im Prompt)
 * @param {boolean} wide    zweispaltig: Titelliste standardmässig offen
 */
export function sectorPanelHtml(st, known = [], wide = false) {
  const node = st._tree ? findNode(st._tree, st.panel) : null;
  if (!node) return '';
  const isSub = node.level === 'sub';
  const groupKnown = known.filter((c) => (isSub ? (c.sub_sector || '') === node.name && (c.sector || '') === node.sector : (c.sector || '') === node.name));
  const bench = benchOf(node);
  const prompt = outlookPrompt({ node, known: groupKnown.length ? groupKnown : node.items, bench });
  st._prompts.best = prompt;
  const scoreNodes = isSub || NO_SECTOR.test(node.name) ? null : [node, ...node.subs.filter((x) => !NO_SECTOR.test(x.name) && (x.mkt || x.n))];
  const scorePrompt = scoreNodes ? scoringPrompt({ scope: node, nodes: scoreNodes, runs: st.runs, bench: benchOf, world: bench.wp }) : null;
  if (scorePrompt) st._prompts.score = scorePrompt;
  const etf = bench.etf;
  const cur = (h) => historyOf(st.runs, node.key, h)[0] ?? null;
  const scoreCell = (h) => {
    const c = cur(h);
    if (!c) return `<div class="smap-sc${h === st.oh ? ' is-cur' : ''}"><span class="smap-score is-none"></span><div><b>${h}</b><small>noch kein Score</small></div></div>`;
    const real = realizedSince(c.run, node, etf);
    const v = verdict(c.score, real);
    return `<div class="smap-sc${h === st.oh ? ' is-cur' : ''}">
        <span class="smap-score smap-score--lg smap-score--${band(c.score)}${v ? ` is-${v}` : ''}">${c.score}</span>
        <div><b>KI-Score ${h}</b><small>vom ${DE(c.run.date ?? c.run.at)} · seitdem ${real ? `<span class="${tone(real.pct)}">${pct(real.pct)}</span> ${esc(real.src)}${real.rel != null ? ` · rel. <span class="${tone(real.rel)}">${pct(real.rel)}</span>` : ''}` : 'nicht messbar'}${v ? ` · <b class="smap-v smap-v--${v}">${VERDICT_LABEL[v]}</b>` : ''}</small></div>
      </div>`;
  };
  const hist = historyOf(st.runs, node.key, st.oh).slice(1, 6);
  const anyScore = cur('3M') || cur('12M');
  const scoreBlock = anyScore ? `<section class="smap-scorebox">
      <div class="smap-scorebox__two">${MAP_HZ.map((h) => scoreCell(h.key)).join('')}</div>
      ${hist.length ? `<ul class="smap-hist">${hist.map((h) => {
        const r = realizedSince(h.run, node, etf); const hv = verdict(h.score, r);
        return `<li><span class="smap-score smap-score--${band(h.score)}">${h.score}</span><span>${DE(h.run.date ?? h.run.at)} · ${esc(h.run.horizon)}</span><span class="${tone(r?.rel ?? r?.pct)}">${r ? pct(r.rel ?? r.pct) : '–'}</span><span class="smap-v smap-v--${hv ?? 'none'}">${hv ? VERDICT_LABEL[hv] : ''}</span></li>`;
      }).join('')}</ul>` : ''}
    </section>` : '';
  const scoreOut = scorePrompt ? `<section class="smap-out">
        <div class="smap-outbar__head"><h4>${icons.sparkles} Scoring-Outlook · Sektor + ${scoreNodes.length - 1} Sub-Sektoren</h4></div>
        <p class="md-note">Ausblick und je Eintrag zwei Scores 0–100 für 3 und 12 Monate (50 = im Markt), auf Basis der Markt- und ETF-Daten. Die Antwort endet mit „Scores in Discovery übernehmen“${anyScore ? '; der Prompt enthält die bisherigen Scores und lässt sie prüfen' : ''}.</p>
        <div class="smap-aibtns">${aiButtons(scorePrompt, 'Scoring-Outlook')}</div>
        ${promptBox('score', scorePrompt)}
        ${pasteBox()}
      </section>` : '';
  const k = (label, v) => `<span class="smap-kpi"><small>${label}</small><b class="${tone(v)}">${pct(v)}</b></span>`;
  const m = node.mkt;
  const ep = bench.ep, wp = bench.wp;
  const ownMed = (key) => {
    const vals = node.items.map((c) => perfOf(c, key)).filter((v) => v != null).sort((a, b) => a - b);
    return vals.length ? (vals.length % 2 ? vals[vals.length >> 1] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
  };
  const kpi = `<div class="smap-krow"><span class="smap-klbl" title="TradingView, alle Titel der Branche in 14 Märkten, börsenwertgewichtet">Markt${m ? `<small>${NF0.format(m.n)} Titel · ${cap(m.cap)}</small>` : '<small>keine Daten</small>'}</span>
      ${m ? `${k('1M', m.p1)}${k('3M', m.p3)}${k('6M', m.p6)}${k('12M', m.py)}` : ''}</div>
    ${etf ? `<div class="smap-krow"><span class="smap-klbl" title="${esc(etf.label)}${node.level === 'sub' && etfOfNode({ level: 'sector', name: node.sector })?.sym === etf.sym ? ' – Sektor-ETF, kein eigener ETF für den Sub-Sektor' : ''}">ETF ${esc(etf.sym)}<small>US · rel. = gegen MSCI World</small></span>
      ${ep ? `${k('3M', ep.p3)}${k('12M', ep.py)}${wp ? `${k('rel. 3M', ep.p3 - wp.p3)}${k('rel. 12M', ep.py - wp.py)}` : ''}` : '<span class="md-note">Kurse laden …</span>'}</div>` : ''}
    ${node.n ? `<div class="smap-krow"><span class="smap-klbl">Eigene<small>${node.n} Titel · Median</small></span>${k('1M', ownMed('perf_1m'))}${k('3M', ownMed('perf_3m'))}${node.up != null ? `<span class="smap-kpi"><small>Breite 3M</small><b>${Math.round(node.up * 100)} %</b></span>` : ''}</div>` : ''}`;
  const ai = aiButtons(prompt, 'Best-Performer-Suche');
  const rows = node.items.map((c) => {
    const web = websiteOf(c);
    const sent = firstSentence(c.company_profile?.description);
    const search = `https://www.google.com/search?q=${encodeURIComponent(`${c.name ?? c.symbol} investor relations`)}`;
    return `<li class="smap-item">
      <button type="button" class="smap-sym" data-sm-open="${esc(c.id)}" title="Detail öffnen"><b>${esc(c.symbol)}</b><small>${cap(mcapUsd(c))}</small></button>
      <div class="smap-txt"><b>${esc(c.name ?? c.symbol)}</b>
        <span${sent ? '' : ' class="muted"'}>${sent ? esc(sent) : 'Kein Firmenprofil gespeichert – es wird beim Öffnen des Detail-Sheets geladen.'}</span></div>
      ${web ? `<a class="smap-web" href="${esc(web)}" target="_blank" rel="noopener" title="Webseite: ${esc(web.replace(/^https?:\/\//, ''))}" aria-label="Webseite von ${esc(c.name ?? c.symbol)}">${icons.externalLink}</a>`
        : `<a class="smap-web is-search" href="${esc(search)}" target="_blank" rel="noopener" title="Keine Webseite gespeichert – Websuche" aria-label="Websuche nach ${esc(c.name ?? c.symbol)}">${icons.search}</a>`}
    </li>`;
  }).join('');
  return `<div class="smap-ph">
      <div class="smap-ph__t"><b>${esc(node.name)}</b><small>${isSub ? `${esc(node.sector)} · ` : 'Sektor · '}${node.n} eigene Titel${node.n ? ` · Σ ${cap(node.cap)} USD` : ''}</small></div>
      <div class="smap-ph__acts"><button type="button" class="btn btn-sm btn-primary" data-sm-list${node.n ? '' : ' disabled'} title="Alle ${node.n} eigenen Titel als Trefferliste in der Haupttabelle zeigen">In Tabelle öffnen</button>
        <button type="button" class="icon-btn" data-sm-close aria-label="Auswahl aufheben">${icons.xMark}</button></div>
    </div>
    <div class="smap-pb">
      <div class="smap-kpis">${kpi}</div>
      ${fitHtml(node, st)}
      ${hypothesisHtml(node, st, known)}
      ${NO_SECTOR.test(node.name) ? '' : bestHtml(node, st)}
      ${scoreBlock}
      ${scoreOut}
      <section class="smap-out">
        <h4>${icons.sparkles} Ausblick und Suche per KI</h4>
        <p class="md-note">Lage, Ausblick 3–6 Monate mit Katalysatoren und 6 Best Performer, die du noch nicht hast. Die Antwort endet mit „In Discovery prüfen“: Der Link öffnet das Prüffenster, bestätigte Titel landen in der Inbox.</p>
        <div class="smap-aibtns">${ai}</div>
        ${promptBox('best', prompt)}
      </section>
      ${node.n ? `<details class="smap-list"${(st.listOpen ?? wide) ? ' open' : ''}><summary>Eigene Titel · ${node.n} <span class="md-note">nach Börsenwert</span></summary>
        <ul>${rows}</ul>
      </details>` : '<p class="md-note">Keine eigenen Titel in dieser Branche – die Best Performer oben zeigen welche.</p>'}
    </div>`;
}
