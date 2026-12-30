/**
 * Kachel „Frühe Drehung“ oben in Monitor › Umbrüche (seit 30.12.2026, David: zunächst beobachten), Rechnung `lib/early-turn.js`. Vier Stufen als Zähler und Filter, ohne
 * Auswahl die gerade aufgestiegenen, sonst die höchsten Stufen. Je Titel die nächste Kursmarke, aufgeklappt das ganze Szenario. Anders als die Umbrüche auch Titel mit Auge.
 * Zustand `st` {stage, open, all} hält der Aufrufer; `price(c, v)` rechnet einen Kurs in die Anzeigewährung um.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { STAGES } from '../lib/early-turn.js?v=20261230m';
import { seatOf } from '../lib/upheaval.js?v=20261230b';
import { newScores } from '../lib/new-scores.js?v=20261225d';
import { flagImg, countryName } from '../lib/isin-country.js?v=20261226n';
import { esc, spark, about, capText } from './title-bits.js?v=20261230b';

const PER = 5, MAX = 40;
const pc = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0).replace('.', ',')} %`;
const dm = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
const dots = (s) => `<span class="et-dots" role="img" aria-label="Stufe ${s} von 3">${[1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</span>`;

const listOf = (o, st) => (st.stage != null ? o.by[st.stage] : o.up.length ? o.up : [...o.by[3], ...o.by[2]]);
/** Gezeigte Titel in Anzeigereihenfolge. */
export const earlyShown = (o, st) => listOf(o, st).slice(0, st.all ? MAX : PER);
export const earlyHits = (o, st) => listOf(o, st).map((p) => p.hit);

function nextText(p, price) {
  const x = p.next, v = x.price == null ? '' : `<b>${price(p.c, x.price)}</b>`, d = x.price == null ? '' : ` (${pc((x.price / p.close - 1) * 100)})`;
  return { s50: `Erstes Zeichen über ${v}${d}`, p3: `Dreht ab ${v}${d}`, week: `Frühchance bei höchstens ${v}${d}`, none: 'Heute kein Preis für eine Frühchance', now: `Gilt zwischen ${v} und <b>${price(p.c, x.to)}</b>` }[x.kind];
}
function scenario(p, price) {
  const row = (ok, label, v, note = '') => `<li class="${ok ? 'is-ok' : ''}">${ok ? icons.check : '<i class="et-open"></i>'}<span>${label}</span><b>${v == null ? '' : price(p.c, v)}</b><small>${note || (v == null || ok ? '' : pc((v / p.close - 1) * 100))}</small></li>`;
  const above = p.close > p.s200;
  return `<ul class="et-marks">${row(p.close > p.s50, 'Kurs über SMA50', p.s50)}${row(p.close >= p.p3At, '3 Monate im besten Drittel ab', p.p3At)}
    ${row(p.close <= p.weekAt, 'Schwache Woche bis', p.weekAt)}${row(false, 'Bestätigter Trend über SMA200', p.s200, above ? 'Kurs darüber, Linie muss noch steigen' : '')}</ul>`;
}
function rowHtml(p, st, price) {
  const c = p.c, cc = seatOf(c), open = st.open === p.id, s = newScores(c), size = capText(c);
  const badge = p.up ? `<i class="um-new">${p.since === 'jetzt' ? 'neu' : `seit ${dm(p.since)}`}</i>` : '';
  return `<div class="um-item${open ? ' is-open' : ''}"><button type="button" class="um-row" data-et-open="${esc(p.id)}" aria-expanded="${open}">
      <span class="et-line"><span class="flag" title="${esc(countryName(cc) ?? '')}">${flagImg(cc)}</span><b class="um-sym">${esc(c.symbol)}</b>${spark(c.tv_data, Math.sign(c.tv_data.perf_w ?? 0))}<span class="et-stage">${dots(p.stage)}${STAGES[p.stage].label}</span></span>
      <span class="um-firm"><b>${esc(c.name && c.name !== c.symbol ? c.name : c.symbol)}</b> ${badge}${p.knife ? ' <i class="et-knife">Messer</i>' : ''} <span>${[about(c), size].filter(Boolean).map(esc).join(' · ')}</span></span>
      <span class="et-next">${nextText(p, price)}</span></button>
    ${open ? `<div class="um-more">${scenario(p, price)}<p>Kurs ${price(c, p.close)} · Score ${s.score?.total ?? '—'} · Substanz ${s.sub?.total ?? '—'} · 3 Monate ${pc(c.tv_data.perf_3m)}</p>
      <div class="um-acts"><button type="button" class="btn btn-sm btn-secondary" data-et-id="${esc(p.id)}">Details öffnen</button></div></div>` : ''}</div>`;
}
function measureText(m) {
  if (!m?.since) return 'Die Messung beginnt mit dem nächsten Monitor-Lauf.';
  const h = m.h63 ? 63 : m.h21 ? 21 : null;
  if (!h) return `Messung läuft seit ${dm(m.since)}, erste Werte nach 21 Handelstagen.`;
  const g = m[`h${h}`], t = (k, l) => (g[k] ? `${l} ${pc(g[k].ex).replace(' %', '')} (${g[k].n})` : null);
  return `Gemessen seit ${dm(m.since)}, nach ${h} Handelstagen gegen alle Titel der Region, in Prozentpunkten: ${[t('s3', 'Frühchance'), t('s2', 'Dreht'), t('s1', 'Erstes Zeichen'), t('s0', 'Fällt noch'), t('go', 'Handelsregel')].filter(Boolean).join(' · ')}.`;
}

export function earlyHtml(o, st, price) {
  const list = listOf(o, st), shown = earlyShown(o, st), total = Math.min(list.length, MAX);
  const title = st.stage != null ? `${STAGES[st.stage].label}: ${STAGES[st.stage].hint}` : o.up.length ? 'Gerade aufgestiegen' : 'Am weitesten';
  const none = st.stage == null ? 'Zurzeit kein Titel auf „Dreht“ oder „Frühchance“.' : 'Zurzeit kein Titel.';
  return `<section class="et-card"><header class="et-head"><h3>Frühe Drehung</h3><span>Beobachtung, kein Kaufsignal</span><button type="button" class="tb-rulecard__info" data-et-info aria-label="Berechnung im Glossar" title="Berechnung im Glossar">${icons.info}</button></header>
    <div class="et-steps" role="group" aria-label="Stufe">${STAGES.map((s) => `<button type="button" class="et-step et-step--${s.key}${st.stage === s.key ? ' is-active' : ''}" data-et-stage="${s.key}" aria-pressed="${st.stage === s.key}" title="${s.hint}"><b>${o.by[s.key].length}</b><span>${s.label}</span></button>`).join('')}</div>
    <h4 class="et-sub">${title}</h4>
    ${shown.map((p) => rowHtml(p, st, price)).join('') || `<p class="md-note um-none">${none}</p>`}
    ${total > PER ? `<button type="button" class="um-all" data-et-all>${st.all ? 'Weniger zeigen' : total < list.length ? `${total} von ${list.length} zeigen` : `Alle ${total} zeigen`}</button>` : ''}
    <div class="et-foot">${list.length ? '<button type="button" class="btn btn-sm btn-secondary" data-et-show>In Tabelle öffnen</button>' : ''}
      <p class="md-note">${o.by.reduce((s, l) => s + l.length, 0)} von ${o.all} Aktien haben keinen bestätigten Aufwärtstrend, auch mit Auge.${o.noData ? ` ${o.noData} ohne ausreichende Daten.` : ''} ${measureText(o.measure)}</p></div></section>`;
}
