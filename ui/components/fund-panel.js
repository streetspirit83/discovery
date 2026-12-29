/**
 * Oberer Teil des Reiters Fund. im Detail-Sheet (seit 29.12.2026, Vorgabe David): Fazit, vier Fragen mit Urteil und Balken, aufgeklappt
 * je Kennzahl der Vergleich mit der Branche. Rechnung in lib/fund-check.js. Offene Fragen merkt das Sheet über `data-tb-acc`.
 */
import { fundCheck, headline } from '../lib/fund-check.js?v=20261229d';
import { icons } from '../lib/icons.js?v=20261103f';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const de = (v, d) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmt = (kind, v) => {
  const a = Math.abs(v);
  if (kind === 'x') return a >= 1000 ? '> 999' : de(v, a < 10 ? 1 : 0);
  if (a >= 1000) return `${v < 0 ? '< −' : kind === 'g' ? '> +' : '> '}999 %`;
  const t = de(a, a < 10 ? 1 : 0), zero = Number(a.toFixed(1)) === 0;
  return `${zero ? '' : v < 0 ? '−' : kind === 'g' ? '+' : ''}${t} %`;
};
const show = (it, val) => (val.bad ? it.neg : fmt(it.fmt, val.v));
const CLS = ['weak', 'mid', 'good'];

function rowHtml({ it, val, cmp }) {
  const v = show(it, val);
  const strip = cmp ? `<span class="fq-strip" role="img" aria-label="${cmp.better == null ? 'wie' : cmp.better ? 'besser als' : 'schlechter als'} die Branchenmitte${cmp.median == null ? '' : ` von ${fmt(it.fmt, cmp.median)}`}">${
    cmp.dots.map((d) => `<i class="fq-strip__peer" style="left:${d.pos.toFixed(1)}%"></i>`).join('')}<i class="fq-strip__med" style="left:${cmp.med.toFixed(1)}%"></i><i class="fq-strip__dot" style="left:${cmp.pos.toFixed(1)}%"></i></span>`
    : '<span class="fq-strip fq-strip--none">kein Vergleich</span>';
  return `<div class="fq-row"><span class="fq-row__lbl">${it.label.replace('/', '/<wbr>')}${val.fy ? ' <small>GJ</small>' : ''}</span>${strip}<span class="fq-row__val${val.bad ? ' is-text' : ''}"><b>${v}</b>${cmp?.median != null ? `<small>Mitte ${fmt(it.fmt, cmp.median)}</small>` : ''}</span></div>`;
}

/** `open(key)` = ist die Zeile offen; `fairPct` = Abstand fairer Kurs in %; `earnings`, `foot` = fertige Texte. */
export function fundPanel(c, universe, sub, { open, fairPct = null, earnings = null, foot = '' }) {
  const r = fundCheck(c, universe, sub), head = headline(sub);
  if (r.questions.every((q) => !q.items.length)) return '<p class="pv-empty">Für diesen Titel liegen keine Firmenzahlen vor.</p>';
  const cards = r.questions.map((q) => {
    if (!q.items.length) return `<div class="fq fq--off"><div class="fq__top"><span class="fq__title">${q.title}</span><span class="fq__none">${r.finance ? 'bei Finanzwerten nicht aussagekräftig' : 'keine Zahlen'}</span></div></div>`;
    const facts = q.items.slice(0, q.key === 'preis' && fairPct != null ? 2 : 3).map(({ it, val }) => `<span>${it.short ?? it.label} <b>${show(it, val)}</b></span>`);
    if (q.key === 'preis' && fairPct != null) facts.push(`<span>Fairer Kurs <b>${fmt('g', fairPct)}</b></span>`);
    const cls = q.level == null ? '' : ` fq--${q.key === 'preis' && q.level === 0 ? 'weak' : CLS[q.level]}`;
    return `<details class="fq${cls}" data-tb-acc="fq-${q.key}"${open(`fq-${q.key}`) ? ' open' : ''}>
      <summary><span class="fq__top"><span class="fq__title">${q.title}</span>${q.word ? `<span class="fq__pill">${q.word}</span>` : ''}${icons.chevronDown}</span>
        ${q.score == null ? '' : `<span class="fq__bar"><i style="width:${Math.max(2, q.score)}%"></i></span>`}
        <span class="fq__facts">${facts.join('')}</span></summary>
      <div class="fq__body">${q.items.map(rowHtml).join('')}</div></details>`;
  }).join('');
  const legend = r.nPeers ? `<div class="fq-legend"><span><i class="fq-strip__dot"></i>Titel</span><span><i class="fq-strip__med"></i>Mitte</span><span><i class="fq-strip__peer"></i>${r.nPeers} Titel in ${esc(r.group)}${r.peerLevel === 'sec' ? ' (ganzer Sektor)' : ''}</span><span>rechts = besser</span></div>` : '<div class="fq-legend">Zu wenige Titel in der Branche für einen Vergleich.</div>';
  return `<div class="fq-head">
      <div><div class="fq-head__title">${head ?? 'Keine Gesamtwertung'}</div>
        <div class="fq-head__sub">${head ? `Substanz ${sub.total} · Firma ${sub.firma} · Preis ${sub.preis}${sub.proxy ? ' · letztes Geschäftsjahr' : ''}` : esc(sub?.why ?? '')}</div>
        ${r.of ? `<div class="fq-head__sub">Besser als die Branchenmitte: <b>${r.better} von ${r.of}</b></div>` : ''}</div>
      ${earnings ? `<div class="fq-head__earn"><span>${earnings.label}</span><b>${earnings.day}</b></div>` : ''}
      <button type="button" class="tb-rulecard__info fq-head__info" data-fund-info aria-label="Wie gerechnet?">${icons.info ?? 'i'}</button>
    </div>
    <div class="fq-list">${cards}</div>${legend}${foot ? `<div class="fq-foot">${foot}</div>` : ''}`;
}
