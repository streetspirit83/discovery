/**
 * Monitor › Scout (seit 27.12.2026, vorher Briefing › Scout, David). Zwei Ansichten: **Heute** = Tagesbericht des Analysten-Scouts (Blob `scout`,
 * tools/upgrade-scout, alle 2 h fortgeschrieben) und **Woche** = KI-Scout vom Samstag (market-Blob, kind `scout`, samt Reddit-Block `social`).
 * Zeigt alle Funde, unabhängig von Bucket und Filter des Monitors.
 *
 * `createScoutPanel` liefert html(), click(e) und den Zustand des Mappings (`zs`); gezeichnet und gebunden wird im Monitor (dashboard-modal.js).
 */
import { icons } from '../lib/icons.js?v=20261123a';
import { headlineUrl, HEADLINE_TIP } from '../lib/headline-prompt.js?v=20261222g';
import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261228f';
import { aiFlag } from '../lib/ai-flag.js?v=20261228f';
import { symHtml, sourcesBlock, longDay, shortDay } from './market-briefing-modal.js?v=20261228f';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => (v == null || Number.isNaN(+v) ? '–' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${nf(d).format(Math.abs(+v))} %`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const BUCKET_NAMES = { inbox: 'Inbox', watch: 'Watchlist', archive: 'Archiv', export: 'Export' };

/* ── Analysten-Scout (Blob `scout`, täglich, alle 2 h fortgeschrieben) ───── */

const SCOUT_VERDICT = {
  stark: { label: 'stark', cls: 'pos', hint: 'Score über der Rotations-Schwelle' },
  knapp: { label: 'knapp', cls: '', hint: 'bis 8 Punkte unter der Schwelle' },
  schwach: { label: 'schwach', cls: 'neg', hint: 'deutlich unter der Schwelle' },
  klein: { label: 'klein', cls: '', hint: 'unter 1 Mrd. USD Börsenwert' },
  'ohne Daten': { label: 'ohne Daten', cls: '', hint: 'keine TradingView-Daten' },
};
const KIND_TONE = { upgrade: 'pos', list_add: 'pos', init_bull: 'pos', target_up: 'pos', target_cluster: 'pos', downgrade: 'neg', list_remove: 'neg', init_bear: 'neg', target_down: 'neg' };
/* Kennzahlen einer Scout-Zeile für den ChatGPT-Prompt; liegt der Titel in der App, kommen dessen Daten dazu. */
const rowFacts = (x, inApp) => [
  x.firm ? `Analyst: ${x.firm}${x.rating ? `, ${x.from ? `${x.from} → ` : ''}${x.rating}` : ''}` : null,
  x.target_gap != null ? `genanntes Kursziel ${pct(x.target_gap)} zum Kurs` : null,
  !inApp && x.close != null ? `Kurs ${nf(2).format(x.close)} ${x.currency ?? ''}`.trim() : null,
  !inApp && x.perf_1m != null ? `1 Monat ${pct(x.perf_1m)}` : null,
].filter(Boolean);
const rowPrompt = (x, find) => { const c = find(x.symbol, x.exchange)?.cand ?? null; return headlineUrl({ title: x.title, source: x.firm, date: x.at, c, name: x.name, symbol: x.symbol, exchange: x.exchange, sector: x.sector, facts: rowFacts(x, !!c) }); };
const dayTime = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; };
const capFmt = (m) => (m == null ? null : m >= 1000 ? `${nf(1).format(m / 1000)} Mrd. $` : `${nf(0).format(m)} Mio. $`);
const CUR_SIGN = { USD: '$', EUR: '€', GBP: '£', GBX: 'p', CHF: 'CHF ', SEK: 'SEK ', DKK: 'DKK ', NOK: 'NOK ' };
const priceFmt = (v, cur) => { if (v == null || !(+v > 0)) return null; const sg = CUR_SIGN[String(cur ?? '').toUpperCase()] ?? ''; const n = nf(+v >= 1000 ? 0 : 2).format(+v); return sg === '$' || sg === '£' ? `${sg}${n}` : sg ? (sg.endsWith(' ') ? `${sg}${n}` : `${n} ${sg}`) : n; };
/* „Kurs $48,12 · Ziel +12,3 %“ – TV-Schlusskurs neben dem Abstand des genannten Kursziels. */
const priceLine = (x) => { const p = priceFmt(x.close, x.currency); if (!p) return null; return `Kurs ${p}${x.target_gap != null ? ` · Ziel <span class="${tone(x.target_gap)}">${esc(pct(x.target_gap))}</span>` : ''}`; };
const scoreFmt = (v) => (v == null ? '–' : nf(0).format(v));

/* Eine Analystenzeile im Stil der News im Detail-Sheet: Meta (Zeit · Haus · Art), Headline → ChatGPT (`href`), Quelle als Icon. */
function headlineRow({ at, firm, kind, label, title, url, href, extra = '' }) {
  const t = KIND_TONE[kind];
  const src = url ? `<a class="link-chip news-item__src" href="${esc(url)}" target="_blank" rel="noopener" title="Quelle öffnen" aria-label="Quelle öffnen">${icons.externalLink}</a>` : '';
  return `<div class="news-item__meta news-item__meta--row">
      <span>${esc(dayTime(at))}${firm ? ` · ${esc(firm)}` : ''} · <span class="news-item__tag${t ? ` news-item__tag--${t}` : ''}">${esc(label)}</span>${extra}</span>${src}
    </div>
    <div class="news-item__title"><a href="${esc(href)}" target="_blank" rel="noopener" title="${HEADLINE_TIP}">${esc(title)}</a></div>`;
}

function scoutDayItem(x, i, find, cutoff) {
  const hit = find(x.symbol, x.exchange);
  const v = SCOUT_VERDICT[x.verdict] ?? SCOUT_VERDICT['ohne Daten'];
  const action = hit
    ? `<span class="mb-scout__where">liegt in ${esc(BUCKET_NAMES[hit.bucket] ?? hit.bucket)}</span>`
    : `<button type="button" class="btn btn-secondary btn-sm mb-scout__add" data-scout-day="${i}">${icons.plus} In Inbox</button>`;
  const facts = [
    priceLine(x),
    `Score ${scoreFmt(x.score)}${cutoff != null ? ` <span class="pv-muted">/ ${scoreFmt(cutoff)}</span>` : ''}`,
    x.bias != null ? `Bias ${x.bias > 0 ? '+' : ''}${x.bias}` : null,
    capFmt(x.cap_usd),
    x.perf_1m != null ? `1M <span class="${tone(x.perf_1m)}">${esc(pct(x.perf_1m))}</span>` : null,
    x.setup ? 'Ausbruch-Setup' : null,
  ].filter(Boolean).map((f) => `<span class="mb-nw">${f}</span>`).join(' · ');
  const rating = x.rating ? ` · ${esc(x.from ? `${x.from} → ${x.rating}` : x.rating)}` : '';
  const more = x.pos_firms > 1 ? ` · ${x.pos_firms} Häuser positiv` : '';
  return `<li class="mb-scout news-item">
    <div class="mb-scout__head">
      <span class="mb-scout__id">${symHtml(x, find)} <span class="pv-muted">${esc(x.name ?? '')}</span></span>
      <span class="news-item__tag${v.cls ? ` news-item__tag--${v.cls}` : ''}" title="${esc(v.hint)}">${esc(v.label)}</span>
    </div>
    ${headlineRow({ at: x.at, firm: x.firm, kind: x.trigger, label: x.trigger_label, title: x.title, url: x.url, href: rowPrompt(x, find), extra: `${rating}${more}` })}
    <p class="mb-scout__line">${facts}</p>
    ${(x.reasons ?? []).length ? `<p class="mb-scout__line pv-muted">${esc(x.reasons.join(' · '))}</p>` : ''}
    <div class="mb-scout__foot">${action}</div>
  </li>`;
}

function knownItem(u, find) {
  const flags = [u.star ? 'Depot' : null, u.eye ? 'Auge' : null].filter(Boolean).join(' · ');
  const tally = u.more ? ` · <span class="pv-muted">+${u.more} weitere (${u.up}↑ ${u.down}↓)</span>` : '';
  return `<li class="mb-scout news-item">
    <div class="mb-scout__head">
      <span class="mb-scout__id">${symHtml(u, find)} <span class="pv-muted">${esc(u.name ?? '')}</span></span>
      <span class="mb-tag">${esc(BUCKET_NAMES[u.bucket] ?? u.bucket)}${flags ? ` · ${esc(flags)}` : ''}</span>
    </div>
    ${headlineRow({ at: u.at, firm: u.firm, kind: u.kind, label: u.label, title: u.title, url: u.url, href: rowPrompt(u, find), extra: tally })}
    ${priceLine(u) ? `<p class="mb-scout__line"><span class="mb-nw">${priceLine(u)}</span></p>` : ''}
  </li>`;
}

function scoutModeBar(view, pick = '') {
  const seg = (attr, val, cur, label) => `<button type="button" class="seg-btn${cur === val ? ' seg-btn--active' : ''}" data-${attr}="${val}" aria-pressed="${cur === val}">${label}</button>`;
  const views = `<div class="rk-mode" role="group" aria-label="Scout-Ansicht">${seg('scout-view', 'day', view, 'Heute')}${seg('scout-view', 'week', view, 'Woche')}</div>${pick}`;
  if (view !== 'day') return views;
  return `${views}<p class="rk-stand">Alle neu gefundenen Titel gehen automatisch in die Inbox, die Auto-Rotation entscheidet. Läuft alle 2 Stunden.</p>`;
}

/* ── Analysten-Mapping (Scout › Heute, ganz oben, seit 23.11.2026) ──────────
   x = %S200 (TV-Schluss gegen TV-SMA200), y = +% Kursziel: das in der Meldung genannte Ziel
   gegen den TV-Schluss (`target_gap`), sonst der Konsens (TV-PTØ bzw. `analyst_upside`).
   Farbe = Neue Titel · Bestand mit positiver · Bestand mit negativer Meldung. Zoom und
   Tabelle über components/zoom-scatter.js; der Zustand lebt je Modal in `scoutZs`. */
let scoutZs = { map: { zoom: [], off: new Set() } };   // je Modal frisch, gesetzt von createScoutPanel
const MAP_GROUPS = [
  { key: 'new', label: 'Neue Titel', tone: '--series-1' },
  { key: 'up', label: 'Bestand ↑', tone: '--series-3' },
  { key: 'down', label: 'Bestand ↓', tone: '--series-2' },
];
const MAP_CLAMP = { x0: -60, x1: 150, y0: -60, y1: 200 };
function mapPoints(r, find) {
  const pts = [];
  const add = (x, group, src) => {
    const hit = find(x.symbol, x.exchange);
    const s200 = x.s200 ?? hit?.s200 ?? null;
    const named = x.target_gap ?? null;
    const up = named ?? (src === 'new' ? x.analyst_upside : null) ?? hit?.pt_up ?? null;
    if (s200 == null || up == null) return;
    const key = `${x.symbol}:${x.exchange ?? ''}`;
    const cx = Math.max(MAP_CLAMP.x0, Math.min(MAP_CLAMP.x1, s200)), cy = Math.max(MAP_CLAMP.y0, Math.min(MAP_CLAMP.y1, up));
    pts.push({ id: key, open: hit?.id ?? key, x: cx, y: cy, group, sym: x.symbol, row: x, hit, s200, up, named: named != null,
      tip: `${x.symbol} · Ziel ${pct(up)} (${named != null ? 'Meldung' : 'Konsens'}) · %S200 ${pct(s200)}${x.firm ? ` · ${x.firm}` : ''}` });
  };
  for (const x of r.items ?? []) add(x, 'new', 'new');
  for (const u of r.known ?? []) add(u, KIND_TONE[u.kind] === 'neg' ? 'down' : 'up', 'known');
  return pts;
}
function mapDomain(pts) {
  if (!pts.length) return { x0: -20, x1: 40, y0: -10, y1: 50 };
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const pad = (lo, hi) => { lo = Math.min(lo, 0); hi = Math.max(hi, 0); const d = Math.max(hi - lo, 10) * 0.08; return [lo - d, hi + d]; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  return { x0, x1, y0, y1 };
}
function mapTable(rows) {
  const g = Object.fromEntries(MAP_GROUPS.map((x) => [x.key, x]));
  return `<ul class="mb-list zs-maplist">${rows.map((ps) => ps[0]).sort((a, b) => b.up - a.up).map((p) => `<li class="zs-maprow">
      <span class="zs-leg__dot" style="background:var(${g[p.group].tone})" title="${esc(g[p.group].label)}"></span>
      <span class="zs-maprow__id">${p.hit ? `<button type="button" class="mb-sym" data-id="${esc(p.hit.id)}" title="Detail öffnen">${esc(p.sym)}</button>` : `<span class="mb-sym mb-sym--plain">${esc(p.sym)}</span>`}
        <span class="pv-muted">${esc(p.row.name ?? p.hit?.name ?? '')}</span></span>
      <span class="zs-maprow__val"><span class="${tone(p.up)}">Ziel ${esc(pct(p.up))}</span><small>${p.named ? 'Meldung' : 'Konsens'}</small>
        <span class="${tone(p.s200)}">S200 ${esc(pct(p.s200))}</span>${p.row.firm ? `<small>${esc(p.row.firm)}</small>` : ''}</span>
    </li>`).join('')}</ul>`;
}
function analystMapHtml(r, find) {
  const pts = mapPoints(r, find);
  if (!pts.length) return '';
  const full = mapDomain(pts);
  return `<section class="bf-section" data-toc="Analysten-Mapping">${zoomScatterHtml({
    key: 'map', points: pts, full, st: scoutZs.map, groups: MAP_GROUPS,
    title: 'Analysten-Mapping', xLabel: '%S200 (Abstand zur SMA200)', yLabel: '+% Kursziel', xShort: '%S200', yShort: 'Ziel',
    refs: [{ axis: 'x', v: 0 }, { axis: 'y', v: 0 }],
    quads: [{ x: 'l', y: 't', text: 'Ziel weit · unter Trend' }, { x: 'r', y: 't', text: 'Ziel weit · im Trend' }, { x: 'r', y: 'b', text: 'Ziel erreicht', cls: 'sm-quad zs-quad--warn' }],
    tableHtml: mapTable,
    note: `${pts.length} von ${(r.items?.length ?? 0) + (r.known?.length ?? 0)} Titeln mit Kursziel und SMA200 · Ziel aus der Meldung gegen den TV-Schluss, sonst Konsens · Ausreisser am Rand gekappt (%S200 ${MAP_CLAMP.x0}…+${MAP_CLAMP.x1} %, Ziel ${MAP_CLAMP.y0}…+${MAP_CLAMP.y1} %)`,
  })}</section>`;
}
/** Titel im aktuellen Ausschnitt des Mappings (für „In Tabelle öffnen“). */
function mapHits(r, find) {
  const pts = mapPoints(r, find);
  return [...new Map(zsVisible(pts, mapDomain(pts), scoutZs.map).filter((p) => p.hit).map((p) => [p.hit.id, p.hit])).values()];
}

function renderScoutDay(r, find) {
  const items = r.items ?? [];
  const main = items.filter((x) => x.verdict === 'stark' || x.verdict === 'knapp');
  const weak = items.filter((x) => x.verdict === 'schwach');
  const rest = items.filter((x) => x.verdict !== 'stark' && x.verdict !== 'knapp' && x.verdict !== 'schwach');
  const list = (arr) => `<ul class="mb-list">${arr.map((x) => scoutDayItem(x, items.indexOf(x), find, r.cutoff)).join('')}</ul>`;
  const gap = Object.values(r.feeds ?? {}).some((f) => f?.gap);
  const errs = Object.entries(r.feeds ?? {}).filter(([, f]) => f?.error).map(([k]) => (k === 'dpa' ? 'dpa-AFX' : 'TradingView'));
  const c = r.counts ?? {};
  const lead = items.length
    ? `${items.length} Titel mit frischem Analystensignal: ${c.stark ?? 0} stark, ${c.knapp ?? 0} knapp, ${c.schwach ?? 0} schwach. Maßstab ist der Score der Auto-Rotation${r.cutoff != null ? `, Schwelle ${scoreFmt(r.cutoff)}` : ''}.`
    : 'Heute noch kein Titel mit frischem Analystensignal.';
  const known = r.known ?? [];
  const wk = r.week_ranking ?? [];
  const wkRow = (x) => {
    const v = SCOUT_VERDICT[x.verdict] ?? SCOUT_VERDICT['ohne Daten'];
    return `<li class="mb-wk"><span class="mb-rank__no">${x.rank}</span>
      <span class="mb-scout__id">${symHtml(x, find)} <span class="pv-muted">${esc(x.name ?? '')}</span></span>
      <span class="mb-nw">Score ${scoreFmt(x.score)}</span>
      ${x.perf_1m != null ? `<span class="mb-nw">1M <span class="${tone(x.perf_1m)}">${esc(pct(x.perf_1m))}</span></span>` : ''}
      <span class="mb-nw pv-muted">${esc(x.firm ?? '')}${x.days > 1 ? ` · ${x.days} Tage` : ''}</span>
      <span class="news-item__tag${v.cls ? ` news-item__tag--${v.cls}` : ''}">${esc(v.label)}</span></li>`;
  };
  return `${analystMapHtml(r, find)}
    <header class="mb-head">
      <div class="mb-dateline">Analysten-Scout · ${esc(longDay(r.day))} · Stand ${esc(dayTime(r.generated_at).split(' ')[1] ?? '')}</div>
      <h3 class="mb-title">Neu bewertet</h3>
      <p class="bf-summary">${esc(lead)}</p>
      <p class="bf-foot pv-muted">Alle neuen Titel landen automatisch in der Inbox. Hochstufungen bewegen den Kurs meist am selben Tag, eine verlässliche Nachdrift zeigt der Backtest nicht. Der Scout findet Titel, ob sie bleiben, entscheidet die Rotation.${gap ? ' Zwischen zwei Abrufen können Meldungen fehlen.' : ''}${errs.length ? ` Nicht erreichbar: ${esc(errs.join(', '))}.` : ''}</p>
    </header>
    ${wk.length ? `<section class="bf-section" data-toc="Ranking 7 Tage"><h3 class="bf-h">Ranking 7 Tage <span class="mb-tag">· beste Signal-Titel nach Score der Auto-Rotation</span></h3>
      <ol class="mb-list mb-ranklist">${wk.map(wkRow).join('')}</ol></section>` : ''}
    <section class="bf-section" data-toc="Neue Titel"><h3 class="bf-h">Neue Titel <span class="mb-tag">· stark und knapp</span>${items.length ? ' <button type="button" class="btn btn-sm btn-secondary" data-scout-list="new" title="Alle neu gefundenen Titel in der Tabelle zeigen (ohne Häkchen)">In Tabelle öffnen</button>' : ''}</h3>
      ${main.length ? list(main) : '<p class="pv-muted">Keiner über oder knapp unter der Schwelle.</p>'}
      ${weak.length ? `<details class="mb-more"><summary>${weak.length} schwach</summary>${list(weak)}</details>` : ''}
      ${rest.length ? `<details class="mb-more"><summary>${rest.length} klein oder ohne Daten</summary>${list(rest)}</details>` : ''}
    </section>
    <section class="bf-section" data-toc="Bestand neu bewertet"><h3 class="bf-h">Bestand neu bewertet <span class="mb-tag">· ${esc(String(known.length))} Titel, letzte 4 Tage</span>${known.length ? ' <button type="button" class="btn btn-sm btn-secondary" data-scout-list="known" title="Diese Titel in der Tabelle zeigen (ohne Häkchen)">In Tabelle öffnen</button>' : ''}</h3>
      ${known.length ? `<ul class="mb-list">${known.map((u) => knownItem(u, find)).join('')}</ul>` : '<p class="pv-muted">Keine neuen Analystenmeldungen zu Titeln der App.</p>'}
    </section>`;
}

/* ── Scout (kind "scout", wöchentlich) ───────────────────────────────────── */

function scoutItem(x, i, find) {
  const hit = find(x.symbol, x.exchange);
  const action = hit
    ? `<span class="mb-scout__where">liegt in ${esc(BUCKET_NAMES[hit.bucket] ?? hit.bucket)}</span>`
    : `<button type="button" class="btn btn-secondary mb-scout__add" data-scout="${i}">${icons.plus} In Inbox</button>`;
  const line = (label, text) => (text ? `<p class="mb-scout__line"><b>${label}:</b> ${esc(text)}</p>` : '');
  return `<li class="mb-scout">
    <div class="mb-scout__head">
      <span class="mb-scout__id">${symHtml(x, find)} <span class="pv-muted">${esc(x.name ?? '')}</span></span>
      ${x.category || x.cluster ? `<span class="mb-tag">${esc([x.category, x.cluster].filter(Boolean).join(' · '))}</span>` : ''}
    </div>
    <p class="mb-scout__text">${esc(x.thesis ?? '')}</p>
    ${line('Auslöser', x.catalyst)}
    ${line('Dagegen', x.counter)}
    <div class="mb-scout__foot">${action}</div>
  </li>`;
}

/* Ergebnis der automatischen Inbox-Übernahme (push.mjs → tools/ai-scout/lib.mjs). */
function scoutInboxNote(x) {
  if (!x) return '';
  if (x.error) return `<p class="bf-foot pv-muted">Automatische Übernahme in die Inbox fehlgeschlagen: ${esc(x.error)}</p>`;
  const parts = [`${x.added?.length ?? 0} neu in der Inbox`];
  if (x.merged?.length) parts.push(`${x.merged.length} dort ergänzt`);
  if (x.skipped?.length) parts.push(`${x.skipped.length} schon in Watchlist/Archiv`);
  if (x.missing?.length) parts.push(`nicht bei TradingView gefunden: ${x.missing.join(', ')}`);
  return `<p class="bf-foot pv-muted">Automatisch übernommen: ${esc(parts.join(' · '))}.</p>`;
}

/* Social Media (Reddit) im Wochen-Scout: zuerst ★-Depottitel, dann Augen-Titel, dann Trending. */
const TREND_TXT = { steigend: 'steigend', fallend: 'fallend', stabil: 'stabil', neu: 'neu im Gespräch', kaum: 'kaum Erwähnungen' };
const TONE_CLS = { positiv: 'pos', negativ: 'neg' };
function socialRow(x, find) {
  const flags = `${x.star ? `<span class="mb-flag mb-flag--star" title="Im Depot">${icons.starFilled}</span>` : ''}${x.eye ? `<span class="mb-flag" title="Augen-Titel">${icons.eye}</span>` : ''}`;
  const meta = [
    x.mentions != null ? `${nf(0).format(x.mentions)} Erwähnungen` : null,
    x.trend ? TREND_TXT[x.trend] ?? x.trend : null,
    x.tone ? `Ton ${x.tone}` : null,
    x.hype_risk ? `Hype-Risiko ${x.hype_risk}` : null,
  ].filter(Boolean).join(' · ');
  return `<li class="mb-scout">
    <div class="mb-scout__head">
      <span class="mb-scout__id">${flags}${symHtml(x, find)} <span class="pv-muted">${esc(x.name ?? '')}</span></span>
      ${x.url ? `<a class="link-chip" href="${esc(x.url)}" target="_blank" rel="noopener" title="Quelle" aria-label="Quelle">${icons.externalLink}</a>` : ''}
    </div>
    ${meta ? `<p class="mb-scout__line ${TONE_CLS[x.tone] ?? ''}">${esc(meta)}</p>` : ''}
    ${x.text ? `<p class="mb-scout__text">${esc(x.text)}</p>` : ''}
  </li>`;
}
function socialBlock(soc, find) {
  if (!soc || typeof soc !== 'object') return '';
  const focus = soc.focus ?? [];
  const star = focus.filter((x) => x.star), eye = focus.filter((x) => !x.star && x.eye);
  const trend = soc.trending ?? [];
  const list = (rows) => `<ul class="mb-list">${rows.map((x) => socialRow(x, find)).join('')}</ul>`;
  return `<section class="bf-section" data-toc="Social Media · Reddit"><h3 class="bf-h">Social Media · Reddit</h3>
      ${soc.summary ? `<div class="mb-fazit">${esc(soc.summary)}</div>` : ''}
      ${star.length ? `<div class="mb-sub">Depot (★)</div>${list(star)}` : ''}
      ${eye.length ? `<div class="mb-sub">Watch (Auge)</div>${list(eye)}` : ''}
      ${trend.length ? `<div class="mb-sub">Trending auf Reddit</div>${list(trend)}` : ''}
      ${soc.source_note ? `<p class="bf-foot pv-muted">${esc(soc.source_note)}</p>` : ''}
    </section>`;
}

function renderScout(b, find) {
  return `
    <header class="mb-head">
      <div class="mb-dateline">Scout · ${esc(b.week_label ?? longDay(b.day))} ${aiFlag('Greta')}</div>
      <h3 class="mb-title" title="${esc(b.title)}" data-mb-title>${esc(b.title)}</h3>
      <p class="bf-summary">${esc(b.lead)}</p>
      ${b.data_note ? `<p class="bf-foot pv-muted">${esc(b.data_note)}</p>` : ''}
      ${scoutInboxNote(b.inbox)}
    </header>
    ${socialBlock(b.social, find)}
    <section class="bf-section"><h3 class="bf-h">Neue Titel</h3>
      <ul class="mb-list">${(b.items ?? []).map((x, i) => scoutItem(x, i, find)).join('')}</ul>
    </section>
    ${b.fazit ? `<section class="bf-section"><h3 class="bf-h">Einordnung</h3><div class="mb-fazit">${esc(b.fazit)}</div></section>` : ''}
    ${sourcesBlock(b.sources)}`;
}


/**
 * @param { data: () => {briefings:object[], find:Function, byId:Map}|null, loadScout: () => Promise<object>, render: () => void,
 *   onOpen: (hit) => void, onShowInList: (hits) => void, onAdd: (item) => void, view?: 'day'|'week' } o
 */
export function createScoutPanel({ data, loadScout, render, onOpen, onShowInList, onAdd, view = 'day' }) {
  scoutZs = { map: { zoom: [], off: new Set() } };
  const st = { view, i: 0, reports: null, err: null, loading: false };
  const find = (s, x) => data()?.find?.(s, x) ?? null;
  const list = () => (st.view === 'day' ? st.reports ?? [] : (data()?.briefings ?? []).filter((b) => b?.day && b.kind === 'scout').sort((a, b) => (a.day < b.day ? 1 : -1)));
  const cur = () => list()[st.i] ?? null;
  async function load() {
    if (st.reports || st.loading || !loadScout) return;
    st.loading = true;
    try { st.reports = ((await loadScout())?.reports ?? []).filter((r) => r?.day).sort((a, b) => (a.day < b.day ? 1 : -1)); } catch (e) { st.err = e.message; }
    st.loading = false;
    render();
  }
  function html() {
    const rows = list(), r = cur();
    const pick = rows.length > 1 ? `<select class="bf-pick" data-scout-pick aria-label="Tag wählen">${rows.map((b, i) => `<option value="${i}"${i === st.i ? ' selected' : ''}>${esc(shortDay(b.day))}</option>`).join('')}</select>` : '';
    const bar = `<div class="sc-bar">${scoutModeBar(st.view, pick)}</div>`;
    const err = st.err && st.view === 'day' ? st.err : null;
    const wait = st.view === 'day' ? !st.reports && !st.err && !!loadScout : !data();
    if (!r) return `${bar}<p class="pv-muted">${err ? `Scout konnte nicht geladen werden: ${esc(err)}` : wait ? '<span class="ls-loading"></span> Lade Scout …'
      : st.view === 'day' ? 'Noch kein Bericht des Analysten-Scouts. Er läuft alle 2 Stunden.' : 'Noch kein Wochen-Scout gespeichert. Er entsteht einmal pro Woche.'}</p>`;
    return bar + (st.view === 'day' ? renderScoutDay(r, find) : renderScout(r, find));
  }
  /** true = Klick gehörte dem Scout. */
  function click(e) {
    const t = (s) => e.target.closest(s);
    const tt = t('[data-mb-title]');
    if (tt) { tt.classList.toggle('is-full'); return true; }
    if (t('[data-zs-show]')) { if (cur()) onShowInList(mapHits(cur(), find)); return true; }
    const sv = t('[data-scout-view]');
    if (sv) { st.view = sv.dataset.scoutView; st.i = 0; scoutZs.map.zoom = []; render(); return true; }
    const sl = t('[data-scout-list]');
    if (sl) { onShowInList((sl.dataset.scoutList === 'known' ? cur()?.known ?? [] : cur()?.items ?? []).map((x) => find(x.symbol, x.exchange)).filter(Boolean)); return true; }
    const day = t('[data-scout-day]');
    if (day) {
      const x = cur()?.items?.[Number(day.dataset.scoutDay)];
      if (x) onAdd({ symbol: x.symbol, exchange: x.exchange, adapter: 'analyst-scout', thesis: `${x.firm}: ${x.trigger_label}${x.rating ? ` auf ${x.rating}` : ''}` });
      return true;
    }
    const add = t('[data-scout]');
    if (add) { onAdd(cur()?.items?.[Number(add.dataset.scout)]); return true; }
    const btn = t('.mb-sym[data-id]');
    if (btn) { const hit = data()?.byId?.get(btn.dataset.id); if (hit) onOpen(hit); return true; }
    return false;
  }
  function change(e) {
    const s = e.target.closest('[data-scout-pick]');
    if (!s) return;
    st.i = Number(s.value); scoutZs.map.zoom = []; render();
  }
  return { html, click, change, load, zs: scoutZs, onTap: (id) => { const hit = data()?.byId?.get(id); if (hit) onOpen(hit); } };
}
