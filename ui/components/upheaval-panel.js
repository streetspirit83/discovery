/**
 * Monitor › Umbrüche (zweiter Reiter), Fassung 2 (seit 29.12.2026, Vorgabe David), Rechnung `lib/upheaval.js`. Eine Liste nach Art der Veränderung statt
 * getrennter Blöcke: je Titel Flagge · Symbol · Kurslinie · davor/5 Tage/letzter Tag, darunter Firma und Geschäft (`biz.de`, tools/company-lines), dann die
 * jüngste Meldung (übersetzt, `lib/translate.js`), sonst das Zeichen im Kurs. Tippen klappt Einzelheiten auf. Unabhängig von Bucket und Filter der Liste.
 * Zustand `st` {kind, open} hält der Aufrufer, Meldungen `news` = Map id → {title, de, url, …} | null.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { UM, KINDS, pathOf, seatOf, pickNews } from '../lib/upheaval.js?v=20261229f';
import { groupName } from '../lib/dyn-groups.js?v=20261229f';
import { businessFocus } from '../lib/business-focus.js?v=20261229f';
import { flagImg, countryName } from '../lib/isin-country.js?v=20261226n';
import { mcapUsd } from '../lib/compare-data.js?v=20261213d';
import { translateCached } from '../lib/translate.js?v=20261229f';
import { tvNewsLang } from '../lib/tv-news.js?v=20261226b';

const PER = 4, MAX = 40;            // je Art in der Übersicht, höchstens in der gefilterten Ansicht
const NEWS_MAX = 16, WAVE = 4;      // Meldungen je Ansicht (eine Proxy-Runde je Titel, 30 min zwischengespeichert)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const n1 = (v) => Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0).replace('.', ',');
const pc = (v) => (v == null ? '—' : `${v > 0.04 ? '+' : v < -0.04 ? '−' : ''}${n1(v)}`);
const tone = (v) => (v > 0.04 ? 'pos' : v < -0.04 ? 'neg' : '');
const BUCKET = { watch: 'Watchlist', archive: 'Archiv', inbox: 'Inbox' };
const day = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });
const cap = (c) => { const v = mcapUsd(c); return v == null ? null : v >= 1e9 ? `${(v / 1e9).toFixed(v < 1e10 ? 1 : 0).replace('.', ',')} Mrd. $` : `${Math.round(v / 1e6)} Mio. $`; };

function spark(tv, dir) {
  const v = pathOf(tv), X = [1, 24, 46, 60, 67], pts = v.map((y, i) => [X[i], y]).filter((p) => p[1] != null);
  if (pts.length < 3) return '<span></span>';
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), P = (l) => l.map(([x, y]) => `${x},${(20 - ((y - lo) / (hi - lo || 1)) * 17).toFixed(1)}`).join(' ');
  return `<svg class="um-spark" viewBox="0 0 68 22" width="68" height="22" aria-hidden="true"><polyline points="${P(pts.filter((p) => p[0] <= 46))}"/><polyline class="${dir > 0 ? 'pos' : 'neg'}" points="${P(pts.filter((p) => p[0] >= 46))}"/></svg>`;
}
/** Was die Firma macht: Firmentext, sonst Schlagwörter, sonst Branche. */
const about = (c) => c.biz?.de ?? (businessFocus(c).map((f) => f.label).join(', ') || (c.sub_sector ? groupName(c.sub_sector) : ''));

function rowHtml(p, st, news) {
  const c = p.c, t = c.tv_data, cc = seatOf(c), n = news.get(p.id), open = st.open === p.id, size = cap(c);
  const why = n ? `<span class="um-why">${icons.newspaper}<span>${esc(n.de ?? n.title)} <small>${day(n.date)}</small></span></span>`
    : p.why.length ? `<span class="um-why">${icons.activity}<span>${esc(p.why.join(' · '))}</span></span>` : '';
  const s200 = t.close > 0 && t.sma200 > 0 ? (t.close / t.sma200 - 1) * 100 : null, tags = businessFocus(c).map((f) => f.label);
  const facts = [`3 Monate ${pc(t.perf_3m)} %`, s200 != null && `Abstand SMA200 ${pc(s200)} %`, p.vol != null && `Volumen ${n1(p.vol)}-fach`, BUCKET[p.bucket], cc && `Sitz ${countryName(cc)}`].filter(Boolean);
  return `<div class="um-item${open ? ' is-open' : ''}"><button type="button" class="um-row" data-um-open="${esc(p.id)}" aria-expanded="${open}">
      <span class="um-line"><span class="flag" title="${esc(countryName(cc) ?? '')}">${flagImg(cc)}</span><b class="um-sym">${esc(c.symbol)}</b>${spark(t, p.dir)}<span class="um-num">${pc(p.before)}</span><span class="um-num um-num--w ${tone(p.w)}">${pc(p.w)}</span><span class="um-num ${tone(p.day)}">${pc(p.day)}</span></span>
      <span class="um-firm"><b>${esc(c.name && c.name !== c.symbol ? c.name : c.symbol)}</b>${p.isNew ? ' <i class="um-new">neu</i>' : ''} <span>${[about(c), size].filter(Boolean).map(esc).join(' · ')}</span></span>${why}</button>
    ${open ? `<div class="um-more">${tags.length ? `<div class="um-tags">${[...new Set([c.sub_sector && groupName(c.sub_sector), ...tags].filter(Boolean))].map((x) => `<span class="tag tag--focus">${esc(x)}</span>`).join('')}</div>` : ''}
      <p>${facts.map(esc).join(' · ')}</p>${n && p.why.length ? `<p>${esc(p.why.join(' · '))}</p>` : ''}${n?.de ? `<p class="um-orig" lang="en">${esc(n.title)}</p>` : ''}
      <div class="um-acts"><button type="button" class="btn btn-sm btn-secondary" data-um-id="${esc(p.id)}">Details öffnen</button>${n?.url ? `<a class="btn btn-sm btn-secondary" href="${esc(n.url)}" target="_blank" rel="noopener">Meldung${icons.externalLink}</a>` : ''}</div></div>` : ''}</div>`;
}
/** Titel der aktuellen Ansicht in Anzeigereihenfolge. */
export const shownPoints = (u, st) => (st.kind ? u.kinds[st.kind].slice(0, MAX) : KINDS.flatMap((k) => u.kinds[k.key].slice(0, PER)));

export function upheavalHtml(u, st, news = new Map()) {
  const chips = KINDS.map((k) => `<button type="button" class="um-chip um-chip--${k.key}${st.kind === k.key ? ' is-active' : ''}" data-um-kind="${k.key}" aria-pressed="${st.kind === k.key}" title="${esc(k.hint)}">${icons[k.icon]}<span>${k.label}</span><b>${u.kinds[k.key].length}</b></button>`).join('');
  const groups = u.groups.map((g, i) => `<button type="button" class="um-grp" data-um-group="${i}" title="Alle Titel der Gruppe in der Tabelle zeigen"><span><b>${esc(g.label)}</b> ${g.k} von ${g.n}</span><span class="um-num um-num--w ${tone(g.med)}">${pc(g.med)}</span><span class="um-num ${tone(g.day)}">${pc(g.day)}</span></button>`).join('');
  const secs = KINDS.filter((k) => !st.kind || st.kind === k.key).map((k) => {
    const all = u.kinds[k.key], list = all.slice(0, st.kind ? MAX : PER);
    return `<section class="um-sec"><header class="um-head"><h3>${k.label}</h3><span>davor</span><span>5 Tage</span><span>1 Tag</span></header>
      ${list.map((p) => rowHtml(p, st, news)).join('') || '<p class="md-note um-none">Zurzeit kein Titel.</p>'}
      ${!st.kind && all.length > PER ? `<button type="button" class="um-all" data-um-kind="${k.key}">Alle ${all.length} zeigen</button>` : ''}</section>`;
  }).join('');
  const at = u.at ? new Date(u.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '–';
  return `<div class="um-wrap"><div class="um-chips" role="group" aria-label="Art der Veränderung">${chips}</div>
    ${groups ? `<div class="um-grps"><header class="um-head um-head--g"><h3>Ganze Gruppen</h3><span>5 Tage</span><span>1 Tag</span></header>${groups}</div>` : ''}
    <div class="um-list">${secs}</div>
    <div class="um-foot"><button type="button" class="btn btn-sm btn-secondary" data-um-show="shown">Diese ${shownPoints(u, st).length} in der Tabelle</button>${u.fresh.length ? `<button type="button" class="btn btn-sm btn-secondary" data-um-show="fresh">${u.fresh.length} neu in ${UM.newDays} Tagen</button>` : ''}</div>
    <p class="md-note">Alle Werte in Prozent. ${u.moving} von ${u.noEye} Aktien ohne Auge bewegen sich ungewöhnlich stark, gemessen an der eigenen Schwankung. Kursstand ${at}. Meldungen sind maschinell übersetzt und nicht zwingend die Ursache.${u.noData ? ` ${u.noData} Titel ohne aktuelle Kurse fehlen.` : ''}</p></div>`;
}
/** Einträge hinter den Tabellen-Knöpfen. */
export const upheavalHits = (u, st, what, i) => (what === 'fresh' ? u.fresh : what === 'group' ? u.groups[i]?.list ?? [] : shownPoints(u, st)).map((p) => p.hit);

/** Meldungen der gezeigten Titel holen und übersetzen; `news` wird gefüllt (null = keine passende), nach jeder Welle `onChange`. */
export async function loadNews(points, news, fetchNews, onChange) {
  const todo = points.filter((p) => !news.has(p.id)).slice(0, NEWS_MAX);
  for (let i = 0; i < todo.length; i += WAVE) {
    const part = todo.slice(i, i + WAVE);
    part.forEach((p) => news.set(p.id, null));      // gleichzeitige Aufrufe holen nichts doppelt
    const got = await Promise.all(part.map(async (p) => { try { return pickNews((await fetchNews(p.c))?.items, p.c); } catch { return null; } }));
    const en = got.map((g, k) => (g && tvNewsLang(part[k].c.exchange) === 'en' ? g.title : ''));
    const de = await translateCached(en).catch(() => []);
    got.forEach((g, k) => { if (g) news.set(part[k].id, { ...g, de: de[k] ?? null }); });
    if (got.some(Boolean)) onChange();
  }
}
