/**
 * Monitor › Umbrüche (zweiter Reiter), Fassung 3 (seit 31.12.2026, Vorgabe David): reines Filterfenster mit Kacheln, Rechnung `lib/upheaval.js`.
 * Tippen öffnet alle Titel der Kachel in der Kartenansicht der Liste, langes Drücken den Glossar-Eintrag (`data-gl`). Keine Titel und Meldungen im Fenster selbst.
 * `st.state` wählt den Stand der Formationen: '' alle · up · down · forming · failed. Leere Kacheln bleiben sichtbar, öffnen aber nur das Glossar.
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { UM, KINDS, SIGS, pickNews } from '../lib/upheaval.js?v=20261231zc';
import { CP_NAME } from '../lib/chart-patterns.js?v=20261231zc';
import { esc, pictogram } from './title-bits.js?v=20261231zc';
import { translateCached } from '../lib/translate.js?v=20261229f';
import { tvNewsLang } from '../lib/tv-news.js?v=20261226b';

const NEWS_MAX = 16, WAVE = 4;      // Meldungen je Ansicht (eine Proxy-Runde je Titel, 30 min zwischengespeichert)
const STATES = [['', 'Alle'], ['up', 'Ausbruch ↑'], ['down', 'Ausbruch ↓'], ['forming', 'Im Aufbau'], ['failed', 'Fehlausbruch']];
const KIND = [...KINDS, ...SIGS], pc = (v) => `${v > 0.04 ? '+' : v < -0.04 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} %`;

const tile = ({ id, gl, pic, tone = '', name, n, sub }) => `<button type="button" class="ut${tone ? ` ut--${tone}` : ''}${n ? '' : ' is-empty'}" data-ut="${esc(id)}" data-gl="${esc(gl)}" aria-label="${esc(`${name}, ${n} Titel. ${sub}`)}">
  <span class="ut-pic">${pic}</span><b class="ut-n">${n}</b><span class="ut-name">${esc(name)}</span><small>${sub}</small></button>`;
const count = (l, s) => l.filter((p) => p.form.state === s).length;
/** Titel je Formation im gewählten Stand. */
const formHits = (u, st, key) => u.forms.filter((p) => p.form.key === key && (!st.state || p.form.state === st.state));

export function upheavalHtml(u, st) {
  const sec = (h, body, extra = '') => `<section class="ut-sec"><h3>${h}</h3>${extra}<div class="ut-grid">${body}</div></section>`;
  const kinds = KIND.map((k) => tile({ id: `kind:${k.key}`, gl: `um_${k.key}`, pic: icons[k.icon], tone: /^(tip|down|sigdown)$/.test(k.key) ? 'neg' : 'pos', name: k.label, n: u.kinds[k.key].length, sub: esc(k.hint) }));
  const keys = Object.keys(CP_NAME).map((key) => ({ key, all: u.forms.filter((p) => p.form.key === key), n: formHits(u, st, key).length }));
  const forms = keys.map(({ key, all, n }) => { const up = count(all, 'up'), down = count(all, 'down');
    return tile({ id: `form:${key}`, gl: `form_${key}`, pic: `<svg viewBox="0 0 28 22" aria-hidden="true">${pictogram(key.split('_')[0], key, 0)}</svg>`, name: CP_NAME[key], n,
      sub: st.state ? `von ${all.length}` : `<i class="pos">↑ ${up}</i> <i class="neg">↓ ${down}</i> · Aufbau ${count(all, 'forming')}` }); });
  const seg = `<div class="ut-seg" role="group" aria-label="Stand der Formation">${STATES.map(([k, l]) => `<button type="button" class="ut-chip${st.state === k ? ' is-active' : ''}" data-ut-state="${k}" aria-pressed="${st.state === k}">${l} <b>${k ? count(u.forms, k) : u.forms.length}</b></button>`).join('')}</div>`;
  const rest = [...u.groups.map((g, i) => tile({ id: `group:${i}`, gl: 'um_group', pic: icons[g.dir > 0 ? 'trendingUp' : 'trendingDown'], tone: g.dir > 0 ? 'pos' : 'neg', name: g.label, n: g.n, sub: `${g.k} bewegen sich, 5 Tage ${pc(g.med)}` })),
    tile({ id: 'fresh', gl: 'um_fresh', pic: icons.activity, name: 'Neu in der App', n: u.fresh.length, sub: `letzte ${UM.newDays} Tage` })];
  const at = u.at ? new Date(u.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '–';
  return `<div class="ut-wrap"><p class="md-note ut-hint">Tippen öffnet die Titel als Karten, lange drücken erklärt den Begriff.</p>
    ${sec('Veränderung', kinds.join(''))}${sec('Formationen', forms.join(''), seg)}${sec('Gruppen und Neuzugänge', rest.join(''))}
    <p class="md-note">Aktien ohne Auge, bei Gruppen und Neuzugängen alle. Kursstand ${at}. Formationen nur für Titel mit gespeicherten Tageskerzen, die Inbox fehlt dort meist.</p></div>`;
}
/** Kachel → { hits, label } für die Liste. */
export function tileHits(u, st, id) {
  const [what, key] = id.split(':');
  const l = what === 'kind' ? u.kinds[key] : what === 'form' ? formHits(u, st, key) : what === 'group' ? u.groups[key]?.list : u.fresh;
  const label = what === 'kind' ? KIND.find((k) => k.key === key)?.label : what === 'form' ? `${CP_NAME[key]}${st.state ? `, ${STATES.find(([s]) => s === st.state)[1]}` : ''}` : what === 'group' ? u.groups[key]?.label : 'Neu in der App';
  return { hits: (l ?? []).map((p) => p.hit), label };
}

/** Für die aufgeklappte Karte der Liste: Meldungen holen und übersetzen; `news` wird gefüllt (null = keine passende), nach jeder Welle `onChange`. */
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
