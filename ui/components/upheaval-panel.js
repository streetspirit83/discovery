/**
 * Monitor › Umbrüche (zweiter Reiter), Fassung 2 (seit 29.12.2026, Vorgabe David), Rechnung `lib/upheaval.js`. Eine Liste nach Art der Veränderung statt
 * getrennter Blöcke: je Titel Flagge · Symbol · Kurslinie · davor/5 Tage/letzter Tag, darunter Firma und Geschäft (`biz.de`, tools/company-lines), dann die
 * Chartsignal (`signalLine`, höchstens 5 Handelstage alt) und die jüngste Meldung (übersetzt, `lib/translate.js`), sonst das Zeichen im Kurs. Tippen klappt Einzelheiten auf. Unabhängig von Bucket und Filter der Liste.
 * Zustand `st` {kind, open} hält der Aufrufer, Meldungen `news` = Map id → {title, de, url, …} | null.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { UM, KINDS, SIGS, seatOf, pickNews } from '../lib/upheaval.js?v=20261231f';
import { esc, spark, signalLine, about, capText, tagsOf } from './title-bits.js?v=20261231f';
import { flagImg, countryName } from '../lib/isin-country.js?v=20261226n';
import { translateCached } from '../lib/translate.js?v=20261229f';
import { tvNewsLang } from '../lib/tv-news.js?v=20261226b';

const ALL = [...KINDS, ...SIGS];
const PER = 4, MAX = 40;            // je Art in der Übersicht, höchstens in der gefilterten Ansicht
const NEWS_MAX = 16, WAVE = 4;      // Meldungen je Ansicht (eine Proxy-Runde je Titel, 30 min zwischengespeichert)
const n1 = (v) => Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0).replace('.', ',');
const pc = (v) => (v == null ? '—' : `${v > 0.04 ? '+' : v < -0.04 ? '−' : ''}${n1(v)}`);
const tone = (v) => (v > 0.04 ? 'pos' : v < -0.04 ? 'neg' : '');
const BUCKET = { watch: 'Watchlist', archive: 'Archiv', inbox: 'Inbox' };
const day = (d) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' });

function rowHtml(p, st, news) {
  const c = p.c, t = c.tv_data, cc = seatOf(c), n = news.get(p.id), open = st.open === p.id, size = capText(c);
  const why = n ? `<span class="um-why">${icons.newspaper}<span>${esc(n.de ?? n.title)} <small>${day(n.date)}</small></span></span>`
    : p.why.length ? `<span class="um-why">${icons.activity}<span>${esc(p.why.join(' · '))}</span></span>` : '';
  const s200 = t.close > 0 && t.sma200 > 0 ? (t.close / t.sma200 - 1) * 100 : null, tags = tagsOf(c), sig = p.sig;
  const facts = [`3 Monate ${pc(t.perf_3m)} %`, s200 != null && `Abstand SMA200 ${pc(s200)} %`, p.vol != null && `Volumen ${n1(p.vol)}-fach`, BUCKET[p.bucket], cc && `Sitz ${countryName(cc)}`].filter(Boolean);
  return `<div class="um-item${open ? ' is-open' : ''}"><button type="button" class="um-row" data-um-open="${esc(p.id)}" aria-expanded="${open}">
      <span class="um-line"><span class="flag" title="${esc(countryName(cc) ?? '')}">${flagImg(cc)}</span><b class="um-sym">${esc(c.symbol)}</b>${spark(t, p.dir)}<span class="um-num">${pc(p.before)}</span><span class="um-num um-num--w ${tone(p.w)}">${pc(p.w)}</span><span class="um-num ${tone(p.day)}">${pc(p.day)}</span></span>
      <span class="um-firm"><b>${esc(c.name && c.name !== c.symbol ? c.name : c.symbol)}</b>${p.isNew ? ' <i class="um-new">neu</i>' : ''} <span>${[about(c), size].filter(Boolean).map(esc).join(' · ')}</span></span>${sig?.dir ? signalLine(sig) : ''}${why}</button>
    ${open ? `<div class="um-more">${tags.length ? `<div class="um-tags">${tags.map((x) => `<span class="tag tag--focus">${esc(x)}</span>`).join('')}</div>` : ''}
      ${sig && !sig.dir ? signalLine(sig) : ''}${sig?.goal != null ? `<p>Ziel der Formation ${pc(sig.goal)} % (rechnerisch${sig.hit ? ', schon erreicht' : ''})</p>` : ''}
      <p>${facts.map(esc).join(' · ')}</p>${n && p.why.length ? `<p>${esc(p.why.join(' · '))}</p>` : ''}${n?.de ? `<p class="um-orig" lang="en">${esc(n.title)}</p>` : ''}
      <div class="um-acts"><button type="button" class="btn btn-sm btn-secondary" data-um-id="${esc(p.id)}">Details öffnen</button>${n?.url ? `<a class="btn btn-sm btn-secondary" href="${esc(n.url)}" target="_blank" rel="noopener">Meldung${icons.externalLink}</a>` : ''}</div></div>` : ''}</div>`;
}
/** Titel je Abschnitt; in der Übersicht zeigen die Signale nur Titel, die nicht schon weiter oben stehen. */
function sections(u, st) {
  if (st.kind) return [[ALL.find((k) => k.key === st.kind), u.kinds[st.kind].slice(0, MAX)]];
  const seen = new Set();
  return ALL.map((k) => { const l = u.kinds[k.key].filter((p) => !seen.has(p.id)).slice(0, PER); l.forEach((p) => seen.add(p.id)); return [k, l]; });
}
/** Titel der aktuellen Ansicht in Anzeigereihenfolge. */
export const shownPoints = (u, st) => sections(u, st).flatMap(([, l]) => l);

export function upheavalHtml(u, st, news = new Map()) {
  const chips = ALL.map((k) => `<button type="button" class="um-chip um-chip--${k.key}${st.kind === k.key ? ' is-active' : ''}" data-um-kind="${k.key}" aria-pressed="${st.kind === k.key}" title="${esc(k.hint)}">${icons[k.icon]}<span>${k.label}</span><b>${u.kinds[k.key].length}</b></button>`).join('');
  const groups = u.groups.map((g, i) => `<button type="button" class="um-grp" data-um-group="${i}" title="Alle Titel der Gruppe in der Tabelle zeigen"><span><b>${esc(g.label)}</b> ${g.k} von ${g.n}</span><span class="um-num um-num--w ${tone(g.med)}">${pc(g.med)}</span><span class="um-num ${tone(g.day)}">${pc(g.day)}</span></button>`).join('');
  const secs = sections(u, st).map(([k, list]) => {
    const all = u.kinds[k.key];
    return `<section class="um-sec"><header class="um-head"><h3>${k.label}</h3><span>davor</span><span>5 Tage</span><span>1 Tag</span></header>
      ${list.map((p) => rowHtml(p, st, news)).join('') || `<p class="md-note um-none">${all.length ? 'Alle stehen schon weiter oben.' : 'Zurzeit kein Titel.'}</p>`}
      ${!st.kind && all.length > PER ? `<button type="button" class="um-all" data-um-kind="${k.key}">Alle ${all.length} zeigen</button>` : ''}</section>`;
  }).join('');
  const at = u.at ? new Date(u.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '–';
  return `<div class="um-wrap"><div class="um-chips" role="group" aria-label="Art der Veränderung">${chips}</div>
    ${groups ? `<div class="um-grps"><header class="um-head um-head--g"><h3>Ganze Gruppen</h3><span>5 Tage</span><span>1 Tag</span></header>${groups}</div>` : ''}
    <div class="um-list">${secs}</div>
    <div class="um-foot"><button type="button" class="btn btn-sm btn-secondary" data-um-show="shown">Diese ${shownPoints(u, st).length} in der Tabelle</button>${u.fresh.length ? `<button type="button" class="btn btn-sm btn-secondary" data-um-show="fresh">${u.fresh.length} neu in ${UM.newDays} Tagen</button>` : ''}</div>
    <p class="md-note">Alle Werte in Prozent. ${u.moving} von ${u.noEye} Aktien ohne Auge bewegen sich ungewöhnlich stark, gemessen an der eigenen Schwankung. Kursstand ${at}. Chartsignale sind höchstens ${UM.sigDays} Handelstage alt; Formationen gibt es nur für Titel mit gespeicherten Tageskerzen. Meldungen sind maschinell übersetzt und nicht zwingend die Ursache.${u.noData ? ` ${u.noData} Titel ohne aktuelle Kurse fehlen.` : ''}</p></div>`;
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
