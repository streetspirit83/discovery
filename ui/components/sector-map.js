/**
 * Sektor-Map – Monitor-Reiter (seit 14.12.2026), Logik in `lib/sector-tree.js`.
 *
 * Baum über den Ausschnitt des Monitors: erste Ebene Sektoren, Tippen klappt die Sub-Sektoren darunter aus.
 * Je Knoten Anzahl · Börsenwert-Summe · Median-Performance im Horizont (1T/1W/1M/3M, divergierender Balken)
 * · Breite. Sortierung Börsenwert / Performance / Anzahl.
 * Tippen auf einen **Sub-Sektor** (oder der KI-Knopf, auch auf Sektor-Ebene) wählt ihn und zeigt den Detailbereich:
 * Kennzahlen, KI-Outlook (Claude · ChatGPT · Perplexity, `outlookPrompt`, endet mit dem Import-Link
 * `#add=…&sub=` → Prüffenster → Inbox) und aufklappbar alle Titel nach Börsenwert mit Symbol, vollem Namen,
 * erstem Satz des Firmenprofils und Webseite; „In Tabelle öffnen“ zeigt alle Titel des Knotens in der Hauptliste. Breit (≥ 900 px, `WIDE_MQ`): Baum links, Detail rechts fest (sticky);
 * schmal: das Detail klappt direkt unter der gewählten Zeile auf. Nochmal tippen hebt die Auswahl auf.
 */

import { icons } from '../lib/icons.js?v=20261204b';
import { CLAUDE_LOGO, CHATGPT_LOGO, PERPLEXITY_LOGO } from '../lib/ai-logos.js?v=20261125b';
import { promptUrl } from '../lib/quick-take-prompt.js?v=20261204a';
import { buildSectorTree, findNode, websiteOf, outlookPrompt, HORIZONS, SORTS } from '../lib/sector-tree.js?v=20261214a';
import { firstSentence, mcapUsd } from '../lib/compare-data.js?v=20261213d';
import { perfOf } from '../lib/market-scope.js?v=20261116d';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const NF1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const NF0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const pct = (v) => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${NF1.format(Math.abs(v))} %`);
const tone = (v) => (v == null ? 'muted' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const cap = (v) => (!v ? '–' : v >= 1e12 ? `${NF1.format(v / 1e12)} Bio.` : v >= 1e9 ? `${NF0.format(v / 1e9)} Mrd.` : `${NF0.format(v / 1e6)} Mio.`);
export const WIDE_MQ = '(min-width: 900px)';

export function defaultSmapState() {
  return { hz: 'perf_1m', sort: 'cap', open: new Set(), panel: null, listOpen: null };
}

/* ── Baum ─────────────────────────────────────────────────────────────────── */

function rowHtml(node, st, hz) {
  const capH = HORIZONS.find((h) => h.key === hz)?.cap ?? 15;
  const w = node.perf == null ? 0 : Math.min(Math.abs(node.perf) / capH, 1) * 50;
  const isSector = node.level === 'sector';
  const open = isSector && st.open.has(node.key);
  const cls = ['smap-row', `smap-row--${node.level}`];
  if (open) cls.push('is-open');
  if (st.panel === node.key) cls.push('is-sel');
  const tip = `${node.name} · ${node.n} Titel · Σ ${cap(node.cap)} USD · Median ${pct(node.perf)}${node.up != null ? ` · ${Math.round(node.up * 100)} % im Plus` : ''}`
    + (isSector ? ' · Tippen: Sub-Sektoren ein-/ausklappen' : ' · Tippen: KI-Outlook und Titel');
  return `<div class="smap-line">
    <div class="${cls.join(' ')}" data-sm-node="${esc(node.key)}" role="button" tabindex="0" title="${esc(tip)}" aria-expanded="${isSector ? open : st.panel === node.key}">
      <span class="smap-chev" aria-hidden="true">${isSector ? icons.chevronRight : ''}</span>
      <span class="smap-name"><b>${esc(node.name)}</b><small>${node.n} · ${cap(node.cap)}</small></span>
      <span class="smap-bar" aria-hidden="true"><i class="${node.perf >= 0 ? 'pos' : 'neg'}" style="${node.perf >= 0 ? `left:50%;width:${w}%` : `right:50%;width:${w}%`}"></i></span>
      <span class="smap-val ${tone(node.perf)}">${pct(node.perf)}<small>${node.up != null ? `${Math.round(node.up * 100)} % ↑` : ''}</small></span>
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
export function sectorMapHtml(cands, st, { wide = false, known = [] } = {}) {
  const tree = buildSectorTree(cands, { hKey: st.hz, sort: st.sort });
  st._tree = tree;
  if (st.panel && !findNode(tree, st.panel)) st.panel = null;
  const total = tree.reduce((s, x) => s + x.n, 0);
  const seg = (attr, list, cur) => `<div class="dash-seg">${list.map((o) =>
    `<button type="button" class="dash-seg__btn${o.key === cur ? ' is-active' : ''}" data-${attr}="${o.key}">${o.label}</button>`).join('')}</div>`;
  if (!tree.length) return '<p class="dash-empty">Keine Titel im Ausschnitt.</p>';
  const detail = st.panel ? `<div class="smap-detail">${sectorPanelHtml(st, known, wide)}</div>` : '';
  const inline = (key) => (!wide && st.panel === key ? detail : '');
  const treeHtml = `<ul class="smap-tree" role="tree">
      <li class="smap-root"><span>${icons.barChart2}<b>Alle Sektoren</b> · ${tree.length} Sektoren · ${total} Titel</span>
        <ul>${tree.map((s) => `<li class="smap-li${st.open.has(s.key) ? ' is-open' : ''}" role="treeitem">
          ${rowHtml(s, st, st.hz)}${inline(s.key)}
          ${st.open.has(s.key) ? `<ul>${s.subs.map((x) => `<li class="smap-li smap-li--sub" role="treeitem">${rowHtml(x, st, st.hz)}${inline(x.key)}</li>`).join('')}</ul>` : ''}
        </li>`).join('')}</ul>
      </li>
    </ul>`;
  const side = wide ? `<aside class="smap-side">${detail || `<div class="smap-empty">${icons.sparkles}
      <b>Sub-Sektor antippen</b><span>Hier erscheinen Kennzahlen, der KI-Outlook mit Import-Link und alle Titel der Branche.
      Für einen ganzen Sektor den KI-Knopf in seiner Zeile nutzen.</span></div>`}</aside>` : '';
  return `<div class="smap${wide ? ' smap--wide' : ''}">
    <div class="md-ctl smap-ctl">
      ${seg('sm-hz', HORIZONS, st.hz)}
      ${seg('sm-sort', SORTS, st.sort)}
    </div>
    <p class="md-note">Tippen auf einen Sektor klappt die Sub-Sektoren auf · Tippen auf einen Sub-Sektor (oder der KI-Knopf rechts) zeigt KI-Outlook und Titel${wide ? ' rechts' : ' darunter'} · Balken = Median ${esc(HORIZONS.find((h) => h.key === st.hz)?.label ?? '')}</p>
    <div class="smap-cols"><div class="smap-main">${treeHtml}</div>${side}</div>
  </div>`;
}

/**
 * Klicks im Reiter. Rückgabe: 'render' (neu zeichnen), { open: id } (Detail-Sheet), { copy: true } (Prompt kopieren),
 * { list: ids } (Titel des gewählten Knotens als Trefferliste in der Haupttabelle),
 * null (nicht zuständig). Sektor-Zeile = auf-/zuklappen, Sub-Sektor-Zeile oder KI-Knopf = Auswahl (nochmal = aufheben).
 */
export function sectorMapClick(e, st) {
  const hz = e.target.closest('[data-sm-hz]');
  if (hz) { st.hz = hz.dataset.smHz; return 'render'; }
  const so = e.target.closest('[data-sm-sort]');
  if (so) { st.sort = so.dataset.smSort; return 'render'; }
  if (e.target.closest('[data-sm-close]')) { st.panel = null; return 'render'; }
  const open = e.target.closest('[data-sm-open]');
  if (open) return { open: open.dataset.smOpen };
  if (e.target.closest('[data-sm-copy]')) return { copy: true };
  if (e.target.closest('[data-sm-list]')) {
    const node = st._tree ? findNode(st._tree, st.panel) : null;
    return node ? { list: node.items.map((c) => c.id) } : null;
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
  const prompt = outlookPrompt({ node, known: groupKnown.length ? groupKnown : node.items });
  st._prompt = prompt;
  const kpi = HORIZONS.map((h) => {
    const vals = node.items.map((c) => perfOf(c, h.key)).filter((v) => v != null).sort((a, b) => a - b);
    const m = vals.length ? (vals.length % 2 ? vals[vals.length >> 1] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
    return `<span class="smap-kpi"><small>${h.label}</small><b class="${tone(m)}">${pct(m)}</b></span>`;
  }).join('');
  const ai = [['claude', CLAUDE_LOGO, 'Claude'], ['chatgpt', CHATGPT_LOGO, 'ChatGPT'], ['perplexity', PERPLEXITY_LOGO, 'Perplexity']]
    .map(([k, logo, l]) => `<a class="smap-aibtn" href="${esc(promptUrl(k, prompt))}" target="_blank" rel="noopener" title="Outlook in ${l} öffnen">${logo}<span>${l}</span></a>`).join('');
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
      <div class="smap-ph__t"><b>${esc(node.name)}</b><small>${isSub ? `${esc(node.sector)} · ` : 'Sektor · '}${node.n} Titel · Σ ${cap(node.cap)} USD</small></div>
      <div class="smap-ph__acts"><button type="button" class="btn btn-sm btn-primary" data-sm-list title="Alle ${node.n} Titel als Trefferliste in der Haupttabelle zeigen">In Tabelle öffnen</button>
        <button type="button" class="icon-btn" data-sm-close aria-label="Auswahl aufheben">${icons.xMark}</button></div>
    </div>
    <div class="smap-pb">
      <div class="smap-kpis">${kpi}${node.up != null ? `<span class="smap-kpi"><small>Breite</small><b>${Math.round(node.up * 100)} %</b></span>` : ''}</div>
      <section class="smap-out">
        <h4>${icons.sparkles} KI-Outlook</h4>
        <p class="md-note">Lage, Ausblick 3–6 Monate mit Katalysatoren und 6 Best Performer, die du noch nicht hast. Die Antwort endet mit „In Discovery prüfen“: Der Link öffnet das Prüffenster, bestätigte Titel landen in der Inbox.</p>
        <div class="smap-aibtns">${ai}</div>
        <details class="smap-prompt"><summary>Prompt ansehen</summary>
          <pre>${esc(prompt)}</pre>
          <button type="button" class="btn btn-sm btn-secondary" data-sm-copy>${icons.clipboard}<span>Kopieren</span></button>
        </details>
      </section>
      <details class="smap-list"${(st.listOpen ?? wide) ? ' open' : ''}><summary>Titel · ${node.n} <span class="md-note">nach Börsenwert</span></summary>
        <ul>${rows}</ul>
      </details>
    </div>`;
}
