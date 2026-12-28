/**
 * Bereich „Investmenthypothese“ im Detail der Sektor-Map (seit 17.12.2026), Logik in `lib/sector-desk.js`.
 * Sektor und Sub-Sektor: Gretas Hypothese (These, Belege, Gegenargument, Bruchpunkt, passende Titel) und Viktors Trend-Check.
 * Ein Sub-Sektor ohne eigene Hypothese zeigt die des Sektors; ein Sektor listet die Hypothesen seiner Sub-Sektoren.
 * Seit 21.12.2026 (Thesen v2): Kette Treiber → Wirkung → Profiteure/Verlierer → Bestätigung → Bruch, Anlass (`trigger`) und
 * Zustand intakt/schwächer/widerlegt aus dem Monitor-Lauf (`desk.health`, market-Blob `desk_review`).
 */
import { icons } from '../lib/icons.js?v=20261220a';
import { aiFlag } from '../lib/ai-flag.js?v=20261228d';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const DE = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
const TONE = { positiv: 'pos', negativ: 'neg', neutral: 'mid' };
const PHASE_TONE = { 'aufwärts': 'pos', 'dreht auf': 'pos', 'seitwärts': 'mid', 'dreht ab': 'neg', 'abwärts': 'neg' };
const VS_TONE = { 'stützt': 'pos', 'widerspricht': 'neg' };
const HEALTH_TONE = { intakt: 'pos', 'schwächer': 'warn', widerlegt: 'neg' };
const pill = (text, tone = 'mid') => `<span class="shy-pill shy-pill--${tone}">${esc(text)}</span>`;

/** Geltende Haltung eines Knotens für die Baumzeile (verworfene Hypothesen zählen nicht). */
export function stanceOf(desk, key) {
  const h = desk?.hypo?.[key]?.[0];
  return h && h.status !== 'verworfen' ? h.stance : null;
}
/** Zustand der geltenden These (nur, wenn er zur aktuellen Fassung gehört). */
function healthOf(desk, key) {
  const h = desk?.hypo?.[key]?.[0];
  const r = desk?.health?.[key];
  return h && r && (!r.hypo_day || r.hypo_day === h.day) ? r : null;
}
const joinList = (a) => (a ?? []).map(esc).join(' · ');
function chainHtml(c) {
  if (!c) return '';
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  return `<dl class="shy-dl shy-chain">${row('Treiber', esc(c.driver))}${row('Wirkung', esc(c.effect))}${row('Profiteure', joinList(c.winners))}${row('Verlierer', joinList(c.losers))}${row('Bestätigung', esc(c.confirm))}</dl>`;
}

/** Baumzeile: Haltung, dazu seit 20.12.2026 (Mira) ein Widerspruch von Viktors Trend-Check in Rot. */
export const stanceTag = (desk, key) => {
  const s = stanceOf(desk, key);
  if (!s) return '';
  const contra = desk?.trend?.[key]?.[0]?.vs_hypo === 'widerspricht';
  const hl = healthOf(desk, key);
  const hTag = hl && hl.health !== 'intakt' ? ` · <span class="shy-tag shy-tag--${HEALTH_TONE[hl.health]}">${hl.health}</span>` : '';
  return ` · <span class="shy-tag shy-tag--${TONE[s]}">These ${s}</span>${hTag}${contra ? ' · <span class="shy-tag shy-tag--neg">Trend widerspricht</span>' : ''}`;
};

function trendHtml(t, withHypo) {
  if (!t) return '';
  const vs = withHypo && t.vs_hypo !== 'keine' ? pill({ 'stützt': 'stützt die These', widerspricht: 'widerspricht der These', neutral: 'neutral zur These' }[t.vs_hypo], VS_TONE[t.vs_hypo]) : '';
  return `<div class="shy-trend"><div class="shy-head"><b>Trend-Check</b>${pill(t.phase, PHASE_TONE[t.phase])}${vs}<small>Viktor · ${DE(t.day)}</small>${aiFlag('Viktor')}</div>
    <p>${esc(t.text)}</p></div>`;
}

/**
 * @param {object} node  Knoten aus `buildSectorTree`
 * @param {object} st    Zustand der Sektor-Map (`desk` aus `deskOf`, `deskErr`)
 * @param {object[]} known  alle Titel (Symbole, die im Workspace liegen, öffnen das Detail-Sheet)
 */
export function hypothesisHtml(node, st, known = []) {
  const wrap = (body) => `<section class="smap-out shy"><h4>${icons.target} Investmenthypothese</h4>${body}</section>`;
  if (st.deskErr) return wrap(`<p class="md-note">Hypothesen konnten nicht geladen werden: ${esc(st.deskErr)}</p>`);
  if (!st.desk) return wrap('<p class="md-note"><span class="ls-loading"></span> Lade Hypothesen …</p>');
  const isSub = node.level === 'sub';
  const own = st.desk.hypo[node.key] ?? [];
  const list = own.length || !isSub ? own : st.desk.hypo[node.sector] ?? [];
  const inherited = isSub && !own.length && list.length > 0;
  const h = list[0];
  const tr = st.desk.trend[node.key]?.[0] ?? (inherited ? st.desk.trend[node.sector]?.[0] : null);
  const trend = trendHtml(tr, !!h);
  // Seit 20.12.2026 (Mira): Viktors Urteil steht zusätzlich oben in der Kopfzeile, damit ein Widerspruch sofort auffällt.
  const trendPill = h && tr ? pill(`Trend ${tr.phase}${tr.vs_hypo === 'widerspricht' ? ' · widerspricht' : tr.vs_hypo === 'stützt' ? ' · stützt' : ''}`,
    tr.vs_hypo === 'widerspricht' ? 'neg' : tr.vs_hypo === 'stützt' ? 'pos' : PHASE_TONE[tr.phase]) : '';
  const subs = isSub ? [] : node.subs.filter((s) => st.desk.hypo[s.key]?.length);
  const subsHtml = subs.length ? `<div class="shy-subs"><b>Hypothesen in Sub-Sektoren</b>${subs.map((s) => {
    const x = st.desk.hypo[s.key][0];
    return `<button type="button" data-sm-goto="${esc(s.key)}"><span>${esc(s.name)}</span>${pill(x.status === 'verworfen' ? 'verworfen' : x.stance, x.status === 'verworfen' ? 'mid' : TONE[x.stance])}</button>`;
  }).join('')}</div>` : '';
  if (!h) {
    return wrap(`<p class="md-note">Noch keine Hypothese. Greta prüft sonntags die Branchen und legt für auffällige Sub-Sektoren neue Thesen an (höchstens 3 je Woche), Viktor samstags die Trends.</p>${trend}${subsHtml}`);
  }
  const find = (x) => {
    const hits = known.filter((c) => String(c.symbol ?? '').toUpperCase() === String(x.symbol ?? '').toUpperCase());
    return hits.find((c) => String(c.exchange ?? '').toUpperCase() === String(x.exchange ?? '').toUpperCase()) ?? null;
  };
  const syms = (h.symbols ?? []).map((x) => {
    const c = find(x);
    const tag = c ? `<button type="button" class="shy-sym" data-sm-open="${esc(c.id)}" title="Detail öffnen">${esc(x.symbol)}</button>`
      : `<b class="shy-sym" title="Nicht im Workspace">${esc(x.symbol)}</b>`;
    return `<li>${tag}<span>${esc(x.why)}</span></li>`;
  }).join('');
  const old = list.slice(1, 6);
  const hl = inherited ? null : healthOf(st.desk, node.key);
  return wrap(`${inherited ? `<p class="md-note">Keine eigene Hypothese für diesen Sub-Sektor. Es gilt die des Sektors ${esc(node.sector)}:</p>` : ''}
    <div class="shy-head">${pill(h.stance, TONE[h.stance])}${pill(`Sicherheit ${h.confidence}`)}${pill(h.status, h.status === 'verworfen' ? 'neg' : 'mid')}${hl ? pill(hl.health, HEALTH_TONE[hl.health]) : ''}${trendPill}<small>Greta · ${DE(h.day)} · ${esc(h.horizon)}</small>${aiFlag('Greta')}</div>
    <p class="shy-thesis">${esc(h.thesis)}</p>
    ${hl?.why?.length ? `<p class="md-note shy-why">${hl.health === 'widerlegt' ? 'Bruchpunkt erreicht' : 'Schwächer'}: ${hl.why.map(esc).join(' · ')}</p>` : ''}
    ${h.trigger ? `<p class="md-note">Anlass: ${esc(h.trigger)}</p>` : ''}
    ${chainHtml(h.chain)}
    ${h.change ? `<p class="md-note">Geändert: ${esc(h.change)}</p>` : ''}
    <dl class="shy-dl"><dt>Belege</dt><dd><ul>${h.evidence.map((e) => `<li>${esc(e.text ?? e)}</li>`).join('')}</ul></dd>
      <dt>Gegenargument</dt><dd>${esc(h.counter)}</dd>
      <dt>${h.chain ? 'Bruch' : 'Widerlegt, wenn'}</dt><dd>${esc(h.invalid_if)}</dd></dl>
    ${trend}
    ${syms ? `<details class="shy-more"><summary>Passende Titel · ${h.symbols.length}</summary><ul class="shy-syms">${syms}</ul></details>` : ''}
    ${old.length ? `<details class="shy-more"><summary>Frühere Fassungen · ${old.length}</summary><ul class="shy-old">${old.map((o) => `<li><small>${DE(o.day)} · ${esc(o.stance)} · ${esc(o.status)}</small>${esc(o.thesis)}</li>`).join('')}</ul></details>` : ''}
    ${subsHtml}
    <p class="md-note">Analyse, keine Kauf- oder Verkaufsempfehlung.</p>`);
}
