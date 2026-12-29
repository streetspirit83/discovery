/**
 * Monitor › Umbrüche (zweiter Reiter, seit 29.12.2026, Vorgabe David), Rechnung `lib/upheaval.js`: Gruppen zum Aufklappen, Titel ohne Auge aufwärts und
 * abwärts mit Grund, Neuzugänge zugeklappt. Unabhängig von Bucket und Filter der Liste: immer Watchlist, Archiv und Inbox. Tippen öffnet das Detail-Sheet.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { UM } from '../lib/upheaval.js?v=20261229e';
import { groupName } from '../lib/dyn-groups.js?v=20261229e';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const pc = (v, d = 0) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d).replace('.', ',')} %`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const BUCKET = { watch: 'Watchlist', archive: 'Archiv', inbox: 'Inbox' };

const row = (p, sub, val = p.w) => `<button type="button" class="dash-row um-row" data-um-id="${esc(p.id)}">
    <span class="um-main"><span class="um-top"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex um-name">${esc(p.c.name && p.c.name !== p.c.symbol ? p.c.name : '')}</span>${p.isNew ? '<span class="um-new">neu</span>' : ''}</span>
      <span class="um-sub">${esc(sub)}</span></span>
    <span class="dash-num ${tone(val)}">${pc(val, 1)}</span></button>`;
const show = (what, n) => (n ? `<button type="button" class="btn btn-sm btn-secondary um-show" data-um-show="${what}">In Tabelle</button>` : '');
const card = (icon, title, extra, body) => `<section class="dash-card"><header class="dash-card__head"><span class="dash-card__icon">${icon}</span><h3>${title}</h3>${extra}</header><div class="dash-card__body">${body}</div></section>`;

export function upheavalHtml(u) {
  const groups = u.groups.map((g) => `<details class="um-group" data-um-group="${esc(g.key)}"><summary>
      <span class="um-main"><span class="um-top"><b>${esc(g.label)}</b>${g.turned ? `<span class="um-turn">davor ${g.before > 0 ? 'stark' : 'schwach'}</span>` : ''}</span>
        <span class="um-sub">${g.k} von ${g.n} Titeln ${g.dir > 0 ? 'aufwärts' : 'abwärts'}</span></span>
      <span class="dash-num ${tone(g.med)}" title="Median gegen den Markt der Region">${pc(g.med, 1)}</span></summary>
      ${g.list.map((p) => row(p, `${BUCKET[p.bucket] ?? p.bucket}${p.eye ? ' · mit Auge' : ''}`)).join('')}</details>`).join('');
  const list = (l) => l.map((p) => row(p, p.why.length ? p.why.join(' · ') : [p.sub && groupName(p.sub), BUCKET[p.bucket]].filter(Boolean).join(' · '))).join('') || '<p class="dash-muted">Kein Titel mit größerer Bewegung.</p>';
  const cols = `<div class="um-cols"><div><h4 class="um-h pos">Aufwärts</h4>${list(u.up)}</div><div><h4 class="um-h neg">Abwärts</h4>${list(u.down)}</div></div>`;
  const by = Object.keys(BUCKET).map((b) => [BUCKET[b], u.fresh.filter((p) => p.bucket === b).length]).filter(([, n]) => n).map(([l, n]) => `${n} ${l}`).join(' · ');
  const at = u.at ? new Date(u.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '–';
  return `<div class="um-wrap">
    <p class="md-note">Bewegung der letzten 5 Handelstage · ${u.n} Aktien aus Watchlist, Archiv und Inbox, davon ${u.noEye} ohne Auge · Stand ${at}</p>
    ${card(icons.activity, 'Gruppen', '<span class="rk-stand">gegen den Markt</span>', groups || '<p class="dash-muted">Zurzeit bewegt sich keine Gruppe geschlossen.</p>')}
    ${card(icons.activity, 'Titel ohne Auge', show('titles', u.up.length + u.down.length), cols)}
    <details class="dash-card um-fresh" data-um-fresh><summary class="dash-card__head"><h3>Neu in den letzten ${UM.newDays} Tagen: ${u.fresh.length}</h3>${show('fresh', u.fresh.length)}</summary>
      <div class="dash-card__body">${by ? `<p class="md-note um-by">${by}</p>` : ''}${u.fresh.map((p) => row(p, [p.sub && groupName(p.sub), BUCKET[p.bucket]].filter(Boolean).join(' · '))).join('') || '<p class="dash-muted">Keine Neuzugänge.</p>'}</div></details>
    <p class="md-note">Titel geordnet nach Bewegung gemessen an der eigenen Schwankung. Zeigt, wo sich ein Blick lohnt. Wie es weitergeht, lässt sich daraus nicht ablesen.${u.noData ? ` ${u.noData} Titel ohne aktuelle Kursdaten fehlen.` : ''}</p>
  </div>`;
}
/** Punkte hinter „In Tabelle“. */
export const upheavalHits = (u, what) => (what === 'fresh' ? u.fresh : [...u.up, ...u.down]).map((p) => p.hit);
