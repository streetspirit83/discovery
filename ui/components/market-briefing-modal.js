/**
 * Marktbriefing-Modal – die finanzjournalistische Tagesauswertung.
 *
 * Liest den `market`-Blob (bis zu 30 Briefings, neueste zuerst; geschrieben von
 * Claude auf „Go“ über die Action market-briefing.yml) und zeigt je Tag:
 * Schlagzeile und Lead, Indizes, Marktbreite, Treiber, Top/Flop mit Auslöser,
 * Earnings, Technik, Fazit und Quellen. Dieselben Inhalte wie das Claude-
 * Artefakt „Marktbriefing“ – das Artefakt selbst lässt sich nicht einbetten
 * (claude.ai sendet `frame-ancestors 'self'`).
 *
 * Symbole, die in Watch/Archiv/Inbox/Export liegen, sind antippbar und öffnen
 * das Detail-Sheet; beim Schliessen des Sheets kehrt das Modal zurück
 * (`ctrl.hide/show`, wie das Monitor-Dashboard).
 *
 * Das Modal schreibt nie selbst; der Inbox-Knopf im Scout übergibt an die App.
 *
 * Reiter „Scout“ hat zwei Ansichten: **Heute** = Tagesbericht des Analysten-Scouts (Blob `scout`,
 * tools/upgrade-scout, alle 2 h fortgeschrieben: neue Titel aus Analystenmeldungen gegen die
 * Rotations-Schwelle, dazu „Bestand neu bewertet“) und **Woche** = der KI-Scout vom Samstag (market-Blob).
 * Der Wochen-Scout trägt seit 18.12.2026 den Block `social` (Reddit: ★-Depot, Augen-Titel, Trending).
 *
 * Reiter „Team“ (seit 18.12.2026, ui/lib/team.js): alle Ergebnisse der Rollen als Verlauf, offene
 * Vorschläge, Teamaufstellung. Kein Tagesauswahl-Menü; Karten mit eigenem Reiter springen dorthin.
 */

import { WORLD } from '../lib/market-world.js?v=20261222b';
import { MD_TICKERS } from '../lib/market-day-data.js?v=20261226e';
import { liveSummary } from '../lib/market-summary.js?v=20261222h';
import { icons } from '../lib/icons.js?v=20261123a';
import { headlineUrl, HEADLINE_TIP } from '../lib/headline-prompt.js?v=20261222g';
import { zoomScatterHtml, zsClick, zsVisible, bindZoomScatter } from './zoom-scatter.js?v=20261225l';
import { createDynamics, dynamicsSlot } from './dynamics-bands.js?v=20261226e';
import { MT_REGIONS, MT_INDEX, REGIME_OF, regionTrend, trendWord } from '../lib/market-trend.js?v=20261226e';
import { trendLightSVG } from '../lib/trend-light.js?v=20261226e';
import { TEAM, teamFeed, openProposals, lastByMember, memberOf } from '../lib/team.js?v=20261222f';
import { prevNyseTradingDay } from '../lib/market-calendar.js?v=20261218a';
import { marketStatus, statusLine } from '../lib/market-open.js?v=20261227k';
import { aiFlag, aiStamps, aiIsNew, aiMarkSeen, aiDot } from '../lib/ai-flag.js?v=20261227k';
import { deskBadge } from '../lib/sector-desk.js?v=20261221c';
import { marketRegime, REGIME_REGIONS } from '../lib/market-regime.js?v=20261226h';
import { regimeText } from '../lib/trade-rules.js?v=20261226h';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const nf = (d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v, d = 1) => (v == null || Number.isNaN(+v) ? '–' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${nf(d).format(Math.abs(+v))} %`);
const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const longDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });

/* Indexkacheln: zwei feste Vierergruppen → je Gruppe EINE Zeile (Styleguide §5).
   HXR (Cybersecurity) kommt aus den Branchenindizes, der Rest aus den Benchmarks. */
const INDEX_ROWS = [
  ['SPX', 'IXIC', 'HXR', 'SOX'],
  ['DAX', 'KOSPI', 'VIX', 'BRENT'],
];
const SHORT = { SPX: 'S&P 500', IXIC: 'Nasdaq', HXR: 'HXR', SOX: 'SOX', DAX: 'DAX', KOSPI: 'KOSPI', VIX: 'VIX', BRENT: 'Brent' };
/* Kachel-Prozent ohne Leerzeichen – vier Spalten am Handy sind schmal. */
const pctT = (v) => pct(v).replace(' %', '%');
const absVal = (v) => (v == null ? '–' : nf(Math.abs(v) >= 1000 ? 0 : 2).format(v));

function indexTile(x, code) {
  if (!x) return `<div class="bf-tile mb-idx"><div class="bf-tile__label">${esc(SHORT[code] ?? code)}</div><div class="mb-idx__day">–</div><div class="mb-idx__abs">–</div></div>`;
  return `<div class="bf-tile mb-idx" title="${esc(x.name)}">
    <div class="bf-tile__label">${esc(SHORT[x.code] ?? x.name)}</div>
    <div class="mb-idx__day ${tone(x.chg_1d)}">${esc(pctT(x.chg_1d))}</div>
    <div class="mb-idx__abs">${esc(absVal(x.value))}</div>
  </div>`;
}

function indicesBlock(ix) {
  const all = new Map([...(ix?.sectors ?? []), ...(ix?.benchmarks ?? [])].map((x) => [x.code, x]));
  if (!all.size) return '';
  const rows = INDEX_ROWS
    .map((codes) => `<div class="bf-tiles">${codes.map((c) => indexTile(all.get(c), c)).join('')}</div>`).join('');
  const sec = ix?.sectors ?? [];
  const secItem = (x) => `<li class="mb-sec"><span class="mb-sec__name">${esc(x.name)}</span><span class="mb-num ${tone(x.chg_1d)}">${esc(pct(x.chg_1d))}</span></li>`;
  const secBlock = sec.length >= 6 ? `<div class="mb-secs">
      <div><div class="mb-sub">Stärkste Branchen</div><ul class="mb-list">${sec.slice(0, 3).map(secItem).join('')}</ul></div>
      <div><div class="mb-sub">Schwächste Branchen</div><ul class="mb-list">${sec.slice(-3).reverse().map(secItem).join('')}</ul></div>
    </div>` : '';
  return `<section class="bf-section"><h3 class="bf-h">Indizes <span class="mb-tag">· heute</span></h3>${rows}${secBlock}</section>`;
}

function breadthBlock(br) {
  if (!br) return '';
  const n = (br.advancers ?? 0) + (br.decliners ?? 0);
  const ap = n ? Math.round(br.advancers / n * 100) : 0;
  const tile = (label, val, cls = '') => `<div class="bf-tile"><div class="bf-tile__label">${esc(label)}</div><div class="mb-idx__day ${cls}">${esc(val)}</div></div>`;
  return `<section class="bf-section"><h3 class="bf-h">Marktbreite der beobachteten Aktien</h3>
    <div class="bf-tiles">
      ${tile('Median', pct(br.median_chg_1d), tone(br.median_chg_1d))}
      ${tile('1 Woche', pct(br.median_perf_1w), tone(br.median_perf_1w))}
      ${tile('> SMA200', br.above_sma200_pct != null ? `${br.above_sma200_pct} %` : '–')}
      ${tile('> ±5 %', br.big_moves ?? '–')}
    </div>
    ${n ? `<div class="mb-adv" aria-hidden="true"><i class="pos" style="width:${ap}%"></i><i class="neg" style="width:${100 - ap}%"></i></div>
    <div class="mb-advlab"><span>${br.advancers} im Plus</span><span>${br.decliners} im Minus</span></div>` : ''}
  </section>`;
}

/* Symbol als Knopf, wenn der Titel im Workspace liegt – sonst reiner Text. */
function symHtml(x, find) {
  const hit = find(x.symbol, x.exchange);
  return hit
    ? `<button type="button" class="mb-sym" data-id="${esc(hit.id)}" title="Detail öffnen">${esc(x.symbol)}</button>`
    : `<span class="mb-sym mb-sym--plain">${esc(x.symbol)}</span>`;
}

function chartBlock(top, flop) {
  const rows = [...(top ?? []).slice(0, 6), ...(flop ?? []).slice(0, 6).reverse()].filter((r) => r.chg_1d != null);
  if (!rows.length) return '';
  const max = Math.max(...rows.map((r) => Math.abs(r.chg_1d)), 1);
  return `<section class="bf-section"><h3 class="bf-h">Top &amp; Flop des Tages</h3>
    <div class="mb-chart">${rows.map((r) => {
      const w = Math.max(1, Math.abs(r.chg_1d) / max * 100);
      return `<div class="mb-bar">
        <span class="mb-bar__name">${esc(r.name)}</span>
        <span class="mb-bar__track">
          <span class="mb-bar__half">${r.chg_1d < 0 ? `<i class="neg" style="width:${w}%"></i>` : ''}</span>
          <span class="mb-bar__half">${r.chg_1d >= 0 ? `<i class="pos" style="width:${w}%"></i>` : ''}</span>
        </span>
        <span class="mb-num ${tone(r.chg_1d)}">${esc(pct(r.chg_1d))}</span>
      </div>`;
    }).join('')}</div>
  </section>`;
}

/* main/sub: welche Kennzahl gross und welche klein daneben steht – im
   Tagesbriefing heute/1W, im Watchlist-Rückblick 1W/1M. */
function moverBlock(title, rows, find, { main = 'chg_1d', sub = 'perf_1w', subTag = '1W' } = {}) {
  if (!rows?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">${esc(title)}</h3>
    <ul class="mb-list">${rows.map((r) => `<li class="mb-row">
      <div class="mb-row__head">
        ${symHtml(r, find)}
        <span class="mb-row__name">${esc(r.name)}${r.sector ? ` <span class="mb-muted">· ${esc(r.sector)}</span>` : ''}</span>
        <span class="mb-num ${tone(r[main])}">${esc(pct(r[main]))}</span>
        <span class="mb-num mb-num--sm ${tone(r[sub])}">${esc(pct(r[sub]))} <span class="mb-tag">${subTag}</span></span>
      </div>
      <div class="mb-row__why">${esc(r.reason || 'kein eindeutiger Nachrichtenauslöser')}</div>
    </li>`).join('')}</ul>
  </section>`;
}

function earningsBlock(rows, find, title = 'Anstehende Quartalszahlen') {
  if (!rows?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">${esc(title)}</h3>
    <ul class="mb-list">${rows.map((e) => `<li class="mb-row">
      <div class="mb-row__head">
        <span class="mb-date">${esc(e.weekday ?? '')} ${esc(e.date ? `${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.` : '')}</span>
        ${symHtml(e, find)}
        <span class="mb-row__name">${esc(e.name)}${e.watch ? ' <span class="mb-chip">Watch</span>' : ''}</span>
      </div>
      ${e.focus ? `<div class="mb-row__why">${esc(e.focus)}</div>` : ''}
    </li>`).join('')}</ul>
  </section>`;
}

function technikBlock(rows, find) {
  if (!rows?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">Technik in Kürze</h3>
    <ul class="mb-list">${rows.map((t) => `<li class="mb-row">
      <div class="mb-row__head">
        <span class="mb-chip ${t.dir === 'up' ? 'pos' : t.dir === 'down' ? 'neg' : ''}">${esc(t.signal)}</span>
        ${t.symbol ? symHtml(t, find) : ''}
        <span class="mb-row__name">${esc(t.name)}</span>
      </div>
      ${t.text ? `<div class="mb-row__why">${esc(t.text)}</div>` : ''}
    </li>`).join('')}</ul>
  </section>`;
}

/* Volumen-Mover: nachrichtlich, nur Tagesbriefing. Ältere Briefings haben das Feld nicht. */
function volumeBlock(rows, find) {
  if (!rows?.length) return '';
  const num = (v) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `<section class="bf-section"><h3 class="bf-h">Grösste Volumen-Mover</h3>
    <ul class="mb-list">${rows.map((r) => `<li class="mb-row">
      <div class="mb-row__head">
        ${symHtml(r, find)}
        <span class="mb-row__name">${esc(r.name)}${r.earnings ? ' <span class="mb-muted">· Zahlen</span>' : ''}</span>
        <span class="mb-num">${esc(num(r.rel_vol))}×</span>
        <span class="mb-num mb-num--sm ${tone(r.chg_1d)}">${esc(pct(r.chg_1d))}</span>
      </div>
    </li>`).join('')}</ul>
  </section>`;
}

/* Analystenaktionen: Tagesbriefing und Watchlist-Rückblick. Ältere Briefings haben
   das Feld nicht, dann fehlt der Block. */
function analystBlock(rows, find) {
  if (!rows?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">Analysten</h3>
    <ul class="mb-list">${rows.map((a) => `<li class="mb-row">
      <div class="mb-row__head">
        <span class="mb-chip ${a.dir === 'up' ? 'pos' : a.dir === 'down' ? 'neg' : ''}">${esc(a.label)}</span>
        ${a.symbol ? symHtml(a, find) : ''}
        <span class="mb-row__name">${esc(a.name)}</span>
      </div>
      <div class="mb-row__why">${esc([a.firm, a.rating, a.target].filter(Boolean).join(' · '))}${a.text ? ` – ${esc(a.text)}` : ''}</div>
    </li>`).join('')}</ul>
  </section>`;
}

function sourcesBlock(sources) {
  const src = (sources ?? []).map((s) => `<li class="bf-note">
      <span class="bf-note__text">${esc(s.title)}${s.date ? ` <span class="mb-muted">· ${esc(s.date)}</span>` : ''}</span>
      ${s.url ? `<a class="link-chip" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)}" aria-label="${esc(s.title)}">${icons.externalLink}</a>` : ''}
    </li>`).join('');
  return `${src ? `<section class="bf-section"><h3 class="bf-h">Quellen</h3><ul class="bf-notes">${src}</ul></section>` : ''}
    <p class="bf-foot pv-muted">Einordnung von Claude, keine Anlageberatung.</p>`;
}

function renderEntry(b, find) {
  if (!b) return '<p class="pv-muted">Für diesen Tag liegt kein Briefing vor.</p>';
  return `
    <header class="mb-head">
      <div class="mb-dateline">${esc(longDay(b.day))} ${aiFlag('Greta')}</div>
      <h3 class="mb-title" title="${esc(b.title)}" data-mb-title>${esc(b.title)}</h3>
      <p class="bf-summary">${esc(b.lead)}</p>
      ${b.data_note ? `<p class="bf-foot pv-muted">${esc(b.data_note)}</p>` : ''}
    </header>
    ${indicesBlock(b.indices)}
    ${breadthBlock(b.breadth)}
    ${b.drivers?.length ? `<section class="bf-section"><h3 class="bf-h">Was die Märkte bewegt hat</h3>
      <ul class="mb-drivers">${b.drivers.map((d) => `<li>${esc(d.text ?? d)}</li>`).join('')}</ul></section>` : ''}
    ${chartBlock(b.top, b.flop)}
    ${moverBlock('Top Movers', b.top, find)}
    ${moverBlock('Flops', b.flop, find)}
    ${volumeBlock(b.volume, find)}
    ${analystBlock(b.analyst, find)}
    ${earningsBlock(b.earnings, find)}
    ${technikBlock(b.technik, find)}
    ${b.fazit ? `<section class="bf-section"><h3 class="bf-h">Fazit des Redakteurs</h3><div class="mb-fazit">${esc(b.fazit)}</div></section>` : ''}
    ${sourcesBlock(b.sources)}`;
}


/* ── Heute (seit 21.12.2026): Markttag-Ampel + Gretas Termine/News, Rückblick zugeklappt ──────────────
   Ein Tag = { kind:'daily', day, md, note }: md aus market_day.days (tools/market-day), note = Gretas Eintrag
   kind 'daily' desselben Tages (neu: agenda[], news[]; alte Tagesbriefings tragen indices/top/flop …). */
const LIGHT = { green: { label: 'Einstiegstag', cls: 'pos' }, yellow: { label: 'Selektiv', cls: 'warn' }, red: { label: 'Abwarten', cls: 'neg' } };
const LEVEL = { strong: 'stark', good: 'gut' };
/* Datum an jedem Abschnitt, jeder Meldung und jeder These (Vorgabe David, 25.12.2026): „Do 24.12.“ bzw. kurz „24.12.“. */
const dm = (iso) => (iso ? shortDay(iso).replace('.,', '') : '');
const dmShort = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
const berlinDay = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
/** US-Handelstag vor `day` (nicht `day` selbst). */
const usBefore = (day) => prevNyseTradingDay(new Date(Date.parse(`${day}T12:00:00Z`) - 864e5).toISOString().slice(0, 10));
const FOLDS = new Set();   // aufgeklappte Abschnitte in „Heute“ (Marktlage, Rückenwind), nur für die Sitzung
const fold = (key, head, body) => `<details class="mt-sec" data-mt-fold="${key}"${FOLDS.has(key) ? ' open' : ''}><summary>${head}</summary><div class="mt-sec__body">${body}</div></details>`;
const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : '');
const wdOf = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');

/* Haltung der Sektor-These als Pfeil (positiv ↑, negativ ↓, neutral –), sonst nichts. */
function stanceHtml(desk, sector, sub = null) {
  const b = (sub && deskBadge(desk, sector, sub)) || deskBadge(desk, sector);
  if (!b) return '';
  const map = { positiv: ['↑', 'pos'], negativ: ['↓', 'neg'], neutral: ['–', 'mb-muted'] };
  const [ch, cls] = map[b.stance] ?? ['', ''];
  return ch ? ` <span class="${cls}" title="${esc(`These ${b.stance}: ${b.thesis ?? ''}`)}">${ch}</span>` : '';
}

/* Live-Ampel (seit 21.12.2026): Zustand für den heutigen Tag, gesetzt vom Modal (`LIVE.day`, `res`, `err`, `loading`, `news`).
   Sie steht neben der Morgen-Ampel, ersetzt sie nie und wird nicht gespeichert. */
let LIVE = null;
let NEWS = null;     // Markt-Schlagzeilen am jüngsten Tag { items, at, loading, err }, seit 26.12.2026 unabhängig von der Live-Ampel (auch Wochenende/Feiertag)
let QUOTES = null;    // Kurse der Kacheln am jüngsten Tag { indices, world, at, session }, unabhängig von der Live-Ampel (auch ausserhalb des US-Handels)
let TRENDS = null;    // Marktregime { idx: {Code → marketTrend}, at, loading, err }
let MORE_OPEN = false; // „Termine, Kandidaten und mehr“
let DYN_DAY = null;   // jüngster Tag in „Heute“: nur dort steht die Dynamik-Matrix
const LIVE_COLOR = { green: 'grün', yellow: 'gelb', red: 'rot' };

const PHASE = {
  pre:  { state: 'vorläufig', hint: 'Vor der US-Eröffnung: Indextrend, Breite und Volumen vom letzten US-Schluss, dazu US-Futures und VIX von jetzt. Zählt nicht zur Trefferquote.' },
  live: { state: 'live',      hint: 'Mit laufenden US-Kursen gerechnet. Statt der Futures zählt der Indextag. Die Farbe wechselt erst 3 Punkte hinter der Schwelle. Zählt nicht zur Trefferquote.' },
  post: { state: 'Schluss',   hint: 'Mit den US-Schlusskursen von heute gerechnet. Zählt nicht zur Trefferquote.' },
};
const ABROAD = { green: 'freundlich', yellow: 'gemischt', red: 'schwach' };

/* Drei Ampeln nebeneinander (seit 22.12.2026): Asien · Europa | US-Vorbörse | US-Börse. Die gerade massgebliche ist hervorgehoben. */
function phaseStrip(md) {
  if (!LIVE) return '';
  const res = LIVE.res, ph = LIVE.phase;
  const wait = LIVE.loading ? 'rechnet …' : 'keine Daten';
  const ab = res?.abroad;
  const euOpen = Object.entries(WORLD).some(([k, d]) => d.region === 'europe' && res?.world?.[k]?.fresh && res.world[k].open);
  const seg = (name, light, score, state, on, tip) => `<div class="mt-seg${on ? ' is-on' : ''}${light ? '' : ' mt-seg--none'}" title="${esc(tip)}">
      <span class="mt-seg__name">${esc(name)}</span>
      <span class="mt-seg__val"><span class="mt-dot mt-dot--sm${light ? ` mt-dot--${light}` : ''}"></span>${esc(score ?? '–')}</span>
      <span class="mt-seg__state">${esc(state)}</span></div>`;
  const us = ph === 'pre' ? null : res;
  const pre = md?.light ? md : ph === 'pre' ? res : null;
  return `<div class="mt-segs">
    ${seg('Asien/Europa', ab?.light, ab?.score, ab ? (euOpen ? 'läuft' : 'Schluss') : res ? 'kein Handel' : wait, false, `${ab ? `${ABROAD[ab.light]} – ` : ''}Nicht-US-Märkte: Nikkei, KOSPI, DAX, Euro Stoxx 50 und DAX-Schlagzeilen. Zählt nicht zur US-Ampel.`)}
    ${seg('US-Vorbörse', pre?.light, pre?.score, md?.light ? `um ${timeOf(md.at)}` : ph !== 'pre' ? 'fehlt heute' : res ? 'vorläufig' : wait, ph === 'pre', 'Stand vor der US-Eröffnung mit US-Futures. Nur die um 14:45 Uhr gemessene zählt zur Trefferquote.')}
    ${seg('US-Börse', us?.light, us?.score, ph === 'pre' ? 'noch zu' : us ? (ph === 'live' ? `live ${timeOf(us.at)}` : 'Schluss') : wait, ph !== 'pre', PHASE.live.hint)}
  </div>`;
}

const refreshBtn = () => `<button type="button" class="icon-btn mt-live__btn${LIVE?.loading || QUOTES?.loading || NEWS?.loading ? ' is-busy' : ''}" data-live-refresh aria-label="Marktdaten neu laden" title="Neu laden">${icons.refreshCw}</button>`;

/* Index-Kachel als Link in den TradingView-Chart (seit 22.12.2026), erkennbar am Extern-Symbol. */
const tileLink = (ticker, tip, inner, cls = '') => `<a class="bf-tile mb-idx mt-go mt-ext${cls}" href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(ticker)}&amp;interval=1D" target="_blank" rel="noopener" title="${esc(tip)}">${inner}<span class="mt-go__i" aria-hidden="true">${icons.externalLink}</span></a>`;

/* Kachel als Knopf: `go` = Ziel in der App (`onGo` in app.js: list:… Tabelle · map:… Monitor-Karte · market Markt-Treemap). */
const tileBtn = (go, tip, inner, cls = '') => `<button type="button" class="bf-tile mb-idx mt-go${cls}" data-mt-go="${esc(go)}" title="${esc(tip)}">${inner}<span class="mt-go__i" aria-hidden="true">${icons.chevronRight}</span></button>`;

/* Marktdaten hinter der Ampel (seit 22.12.2026): dieselben Werte, aus denen `marketDay` rechnet. Farbe = Beitrag des Bausteins, nicht das Vorzeichen. */
function dataBlock(live) {
  const res = live?.res;
  if (!res) return '';
  const pre = live.phase === 'pre';
  const ix = res.indices ?? {}, m = res.market ?? {}, part = new Map((res.parts ?? []).map((p) => [p.key, p]));
  const cls = (k) => { const p = part.get(k); const q = p?.max ? p.points / p.max : null; return q == null ? '' : q >= 0.6 ? 'pos' : q <= 0.4 ? 'neg' : 'warn'; };
  const tile = (label, val, subv, c, tip, go) => (go.startsWith('tv:') ? tileLink(MD_TICKERS[go.slice(3)].tickers[0], tip, inner(label, val, subv, c)) : tileBtn(go, tip, inner(label, val, subv, c)));
  const inner = (label, val, subv, c) => `<span class="bf-tile__label">${esc(label)}</span>
      <span class="mb-idx__day ${c}">${esc(val)}</span><span class="mb-idx__abs">${esc(subv)}</span>`;
  const idx = (k, label) => tile(label, ix[k]?.change != null ? pctT(ix[k].change) : '–', absVal(ix[k]?.close), tone(ix[k]?.change), `${label}: Chart in TradingView`, `tv:${k}`);
  const n = (m.advancers ?? 0) + (m.decliners ?? 0);
  const p0 = (v) => (v == null ? '–' : `${nf(0).format(v)}%`);
  const d200 = ['SPX', 'NDX'].map((k) => ix[k]?.d200).filter((v) => v != null);
  const last = pre ? ' (letzter US-Schluss)' : '';
  const row1 = [
    pre ? idx('ES', 'S&P Fut') : idx('SPX', 'S&P 500'),
    pre ? idx('NQ', 'NQ Fut') : idx('NDX', 'Nasdaq'),
    tile('VIX', ix.VIX?.close != null ? nf(1).format(ix.VIX.close) : '–', ix.VIX?.change != null ? pctT(ix.VIX.change) : '–', cls('vix'), 'Volatilität: bis 15 volle Punkte, ab 25 keine. Öffnet den Chart in TradingView', 'tv:VIX'),
    tile('Trend', d200.length ? pctT(d200.reduce((s, v) => s + v, 0) / d200.length) : '–', 'zu S200', cls('trend'), `S&P 500 und Nasdaq 100: mittlerer Abstand zur SMA200. ${part.get('trend')?.text ?? ''}. Öffnet die Trend-Karte deiner Titel`, 'map:trend'),
  ];
  const row2 = [
    tile('Gewinner', n ? p0((m.advancers / n) * 100) : '–', n ? `${nf(0).format(m.advancers)}:${nf(0).format(m.decliners)}` : '–', n ? (m.adv_decl >= 1.2 ? 'pos' : m.adv_decl <= 1 ? 'neg' : 'warn') : '', `US-Aktien ab 2 Mrd. USD: steigend zu fallend${last}. Öffnet die Markt-Treemap`, 'market'),
    tile('Breite', p0(m.above_sma50_pct), 'üb. S50', m.above_sma50_pct == null ? '' : m.above_sma50_pct >= 53 ? 'pos' : m.above_sma50_pct <= 47 ? 'neg' : 'warn', `Anteil der US-Aktien ab 2 Mrd. USD über ihrer SMA50${last}. Öffnet deine Titel über der SMA50 in der Tabelle`, 'list:above50'),
    tile('Volumen', p0(m.vol_up_pct), 'aufwärts', cls('volume'), `Anteil der volumengewichteten Bewegung nach oben${last}. Öffnet deine 20 Titel im Plus mit dem höchsten relativen Volumen`, 'list:volUp'),
    tile('Einstiege', res.setups_total ?? '–', res.watch_n ? `von ${res.watch_n}` : 'Watchlist', cls('setups'), 'Watchlist-Titel mit Momentum-Einstieg stark/gut, öffnet sie in der Tabelle', 'list:setups'),
  ];
  const when = pre ? `Futures/VIX ${dm(live.day)} ${timeOf(res.at)}, sonst US-Schluss ${dm(usBefore(live.day))}` : live.phase === 'live' ? `live ${dm(live.day)} ${timeOf(res.at)}` : `Schluss ${dm(live.day)}`;
  return `<section class="bf-section"><h3 class="bf-h">US-Marktdaten <span class="mb-tag">· ${esc(when)}</span></h3>
    <div class="bf-tiles mt-data">${row1.join('')}</div><div class="bf-tiles mt-data">${row2.join('')}</div></section>`;
}

function liveNewsRows() {
  const ns = NEWS?.items ?? [];
  const item = (n) => `<li class="mt-news">
      <span class="mt-news__tag"><span class="mt-chip">${esc(n.index)}</span></span>
      <span class="mt-news__text"><a class="mt-news__link" href="${esc(headlineUrl({ title: n.title, source: n.source, date: n.date, index: n.index }))}" target="_blank" rel="noopener" title="${HEADLINE_TIP}">${esc(n.title)}</a> <span class="mb-tag">· ${esc(dmShort(berlinDay(n.date)))} ${esc(timeOf(n.date))}${n.source ? ` · ${esc(n.source)}` : ''}</span></span>
      ${n.source_url ? `<a class="link-chip" href="${esc(n.source_url)}" target="_blank" rel="noopener" title="Quelle öffnen" aria-label="Quelle öffnen">${icons.externalLink}</a>` : ''}
    </li>`;
  return ns.map(item);
}

/* Ampel v2: Veränderung gegen die Ampel vor 5 und 20 Handelstagen. */
function trendMeta(md) {
  const t = md?.trend;
  const f = (x, lab) => (x ? `<span class="${x.delta > 0 ? 'pos' : x.delta < 0 ? 'neg' : ''}" title="${esc(`gegen ${shortDay(x.day)}`)}">${lab} ${x.delta > 0 ? '+' : x.delta < 0 ? '−' : '±'}${Math.abs(x.delta)}</span>` : '');
  const parts = [f(t?.d5, '5 T'), f(t?.d20, '20 T')].filter(Boolean);
  return parts.length ? ` · ${parts.join(' · ')}` : '';
}

/* Hauptkarte: zeigt die gerade massgebliche US-Ampel (seit 22.12.2026) – vor der Eröffnung die gemessene bzw. vorläufige
   Vorbörsen-Ampel, ab der Eröffnung die der US-Börse. Vergangene Tage zeigen die gemessene. */
function ampelCard(md, note, calc = '', newest = false) {
  if (LIVE?.phase === 'abroad') return abroadCard(calc);
  const res = LIVE?.res ?? null, ph = LIVE?.phase ?? null;
  const measured = !!md?.light && (!res || ph === 'pre');
  const x = measured ? md : res ?? md;
  const L = x?.light ? LIGHT[x.light] : null;
  const opened = !!ph && ph !== 'pre';   // ab der Eröffnung: Live-Zusammenfassung statt Gretas Text und der Gründe
  const summary = opened ? liveSummary(res) : '';
  const market = ph && ph !== 'pre' && !measured ? 'US-Börse' : 'US-Vorbörse';
  const on = (iso) => `${dm(berlinDay(iso))}, ${timeOf(iso)}`;
  const state = measured ? `gemessen ${on(md.at)}` : res ? (ph === 'live' ? `live ${on(res.at)}` : ph === 'post' ? `Schluss ${dm(LIVE.day)}` : `vorläufig ${on(res.at)}`) : '';
  const delta = !measured && ph !== 'pre' && md?.score != null && res?.score != null ? res.score - md.score : null;
  const meta = [];
  if (x?.score != null) meta.push(`${esc(x.score)} Punkte`);
  if (measured && res?.score != null) meta.push(`<span title="${esc(PHASE.pre.hint)}">aktuell ${esc(res.score)}</span>`);
  if (delta != null) meta.push(`<span class="${tone(delta)}">${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${Math.abs(delta)} zur Vorbörse</span>`);
  const label = L ? L.label : x ? 'Keine Ampel' : LIVE?.err ? 'Nicht abrufbar' : LIVE ? 'Rechne …' : 'Keine Ampel';
  const metaHtml = x
    ? `${meta.join(' · ')}${measured ? trendMeta(md) : ''}${x.quality != null && x.quality < 100 ? ` · <span class="warn" title="Fehlende Bausteine werden hochgerechnet; ab 15 fehlenden Punkten höchstens gelb">Daten ${esc(x.quality)} %</span>` : ''}`
    : esc(LIVE?.err ?? (LIVE ? 'Aktuelle Kurse werden geladen.' : 'Für diesen Tag wurde keine Ampel gemessen.'));
  const lead = summary || note?.lead || x?.reasons?.[0] || '';
  return `<div class="mt-card mt-card--${x?.light ?? 'none'}">
    <div class="mt-card__head"><span class="mt-dot${x?.light ? ` mt-dot--${x.light}` : ''}"></span>
      <div class="mt-card__main"><div class="mt-card__kicker">${market}${state ? ` · ${esc(state)}` : ''}</div>
        <div class="mt-card__label ${L?.cls ?? ''}">${esc(label)}</div>
        <div class="mt-card__meta">${metaHtml}</div></div>
      ${LIVE || newest ? refreshBtn() : ''}
    </div>
    ${LIVE?.err && res ? `<p class="mt-card__meta warn">Letzter Abruf fehlgeschlagen: ${esc(LIVE.err)}. Gezeigt ist der Stand von ${esc(timeOf(res.at))}.</p>` : ''}
    ${lead ? `<p class="mt-lead">${!summary && note?.lead ? `${aiFlag('Greta')} ` : ''}${esc(lead)}</p>` : ''}
    ${calc}
  </div>`;
}

/* US-Feiertag, aber Asien oder Europa handeln (seit 27.12.2026, Vorgabe David): die Ampel rechnet nur mit den offenen Börsen. */
function abroadCard(calc) {
  const ab = LIVE?.res?.abroad ?? null;
  const label = ab ? ABROAD[ab.light] : LIVE?.err ? 'Nicht abrufbar' : 'Rechne …';
  const meta = ab ? `${esc(ab.score)} Punkte · ${esc(ab.parts.map((p) => `${p.label} ${nf(0).format(p.points)}/${p.max}`).join(' · '))}`
    : esc(LIVE?.err ?? 'Kurse aus Asien und Europa werden geladen.');
  return `<div class="mt-card mt-card--${ab?.light ?? 'none'}">
    <div class="mt-card__head"><span class="mt-dot${ab?.light ? ` mt-dot--${ab.light}` : ''}"></span>
      <div class="mt-card__main"><div class="mt-card__kicker">Asien/Europa · US-Börse geschlossen${LIVE?.res?.at ? ` · ${esc(timeOf(LIVE.res.at))}` : ''}</div>
        <div class="mt-card__label ${ab ? LIGHT[ab.light]?.cls ?? '' : ''}">${esc(label)}</div>
        <div class="mt-card__meta">${meta}</div></div>
      ${refreshBtn()}
    </div>
    <p class="mt-lead">Heute handeln nur Börsen außerhalb der USA. Die Ampel rechnet mit Nikkei, KOSPI, DAX, Euro Stoxx 50 und den DAX-Schlagzeilen.</p>
    ${calc}
  </div>`;
}

/* Bausteine; mit Live-Ampel zeigen die Balken den Live-Stand, die Marke den Wert von 14:45 Uhr („Indextag“ ersetzt „Vorbörse“). */
let CALC_OPEN = false;   // „Wie gerechnet?“ bleibt nach einer Live-Neuzeichnung offen, wenn man es geöffnet hat
function partsBlock(md, live = null, extra = '') {
  const list = live?.parts?.length ? live.parts : md?.parts;
  if (!list?.length) return '';
  const chk = md?.check ? `Vortag ${esc(LIVE_COLOR[md.check.prev_light] ?? md.check.prev_light)} ${md.check.hit ? '✓' : '✗'}` : '';
  const hr = md?.hit_rate ? `Treffer ${md.hit_rate.hits}/${md.hit_rate.n}` : '';
  const reasons = (live ?? md)?.reasons ?? [];
  const morning = new Map((md?.parts ?? []).map((p) => [p.key === 'futures' && live?.phase !== 'pre' ? 'session' : p.key, p]));
  const bar = (p) => {
    const q = p.max ? p.points / p.max : 0;
    const cls = q >= 0.6 ? 'pos' : q <= 0.4 ? 'neg' : 'warn';
    const m = live ? morning.get(p.key) : null;
    const mark = m && m.max ? `<i class="mt-part__mark" style="left:${Math.round((m.points / m.max) * 100)}%" title="${esc(`14:45 Uhr: ${nf(0).format(m.points)}/${m.max}`)}"></i>` : '';
    return `<div class="mt-part" title="${esc(p.text)}"><div class="mt-part__lab"><span>${esc(p.label)}</span><span class="mb-num--sm">${esc(nf(0).format(p.points))}/${esc(p.max)}</span></div>
      <div class="mt-part__rail"><i class="mt-part__fill mt-part__fill--${cls}" style="width:${Math.round(q * 100)}%"></i>${mark}</div></div>`;
  };
  /* Seit 23.12.2026 (Mira) kein eigener Abschnitt mehr: zugeklappt in der Ampel-Karte, die Kacheln der US-Marktdaten zeigen dieselben Bausteine farbig. */
  return `<details class="mt-calc"${CALC_OPEN ? ' open' : ''}><summary>Mehr zur Ampel</summary><div class="mt-more">
    ${phaseStrip(md)}
    ${reasons.length ? `<ul class="mt-reasons">${reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    <div class="mt-parts">${list.map(bar).join('')}</div>
    ${live && morning.size ? '<p class="mt-card__meta">Strich = Wert von 14:45 Uhr</p>' : ''}
    ${chk || hr ? `<div class="mt-card__check" title="${md?.check ? esc(`S&P 500 ${pct(md.check.spx_chg)} am ${shortDay(md.check.prev_day)}`) : ''}">Vorbörsen-Ampel: ${[chk, hr].filter(Boolean).join(' · ')}</div>` : ''}
    ${extra}</div></details>`;
}

/* Marktlage für die Handelsregeln (seit 25.12.2026), nur am neuesten Tag: langfristiger Trendfilter je Region, unabhängig von der Tagesampel. */
let REGIME_DAY = null;
function regimeBlock() {
  const list = REGIME_REGIONS.map(marketRegime).filter(Boolean);
  if (!list.length) return '';
  return `<div class="mt-regime"><div class="mt-card__kicker">Gesamtmarkt für neue Einstiege${list[0].at ? ` · ${esc(dm(berlinDay(list[0].at)))}` : ''}</div>${list.map((m) => `<div class="mt-regime__row"><b>${esc(m.label)}</b>
    <span class="${m.weak ? 'warn' : 'pos'}">${m.weak ? 'bremst' : 'trägt'}</span><small>${esc(regimeText(m))}</small></div>`).join('')}</div>`;
}

/* Marktregime (seit 26.12.2026, Vorgabe David): Bullenmarkt, Bärenmarkt oder seitwärts je Region (SMA200), daneben die Trend-Ampel der letzten Wochen, die zeigt, ob
   es kippt. Zugeklappt drei Felder, offen eine Zeile je Index mit Kurs (Linie) gegen SMA200 (gestrichelt). Rechnung: lib/market-trend.js. */
function trendSpark(t) {
  const { c, s } = t.spark ?? {};
  if (!c?.length) return '';
  const all = [...c, ...s], lo = Math.min(...all), hi = Math.max(...all), pt = (a) => a.map((v, i) => `${((i / (a.length - 1)) * 96 + 2).toFixed(1)},${(22 - ((v - lo) / (hi - lo || 1)) * 20).toFixed(1)}`).join(' ');
  return `<svg class="mt-tr__s ${REGIME_OF[t.regime].tone}" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polyline class="sma" points="${pt(s)}"/><polyline points="${pt(c)}"/></svg>`;
}
const turnCls = (v) => (v === 'up' ? 'pos' : v === 'down' ? 'neg' : 'mb-muted');
const regimeIcon = (r) => (r === 'bull' ? icons.bull : r === 'bear' ? icons.bear : icons.arrowRight ?? '<span class="mt-tr__flat">→</span>');
function trendBlock() {
  const idx = TRENDS?.idx;
  if (!idx) return TRENDS?.err ? `<p class="mt-card__meta warn">Marktregime nicht abrufbar: ${esc(TRENDS.err)}</p>` : '';
  const regs = MT_REGIONS.map((r) => ({ ...r, t: regionTrend(r.codes.map((c) => idx[c])) })).filter((r) => r.t);
  if (!regs.length) return '';
  const cell = (r) => { const R = REGIME_OF[r.t.regime], name = r.t.mixed ? 'gemischt' : R.short;
    return `<span class="mt-ind mt-ind--${R.tone} mt-rg"><small>${esc(r.label)}</small><span class="mt-rg__v">${r.t.mixed ? '' : regimeIcon(r.t.regime)}${esc(name)}</span>${r.t.turn ? `<small class="mt-rg__t">${r.t.turn === 'up' ? 'dreht nach oben' : 'dreht nach unten'}</small>` : '<small class="mt-rg__t">keine Drehung</small>'}</span>`; };
  const line = (code) => { const t = idx[code], R = t && REGIME_OF[t.regime]; if (!t) return '';
    return `<a class="mt-tr" href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(MT_INDEX[code].tv)}&amp;interval=1D" target="_blank" rel="noopener" title="${esc(`${MT_INDEX[code].label}: ${R.label}, ${pct(t.dist)} zur SMA200, SMA200 ${pct(t.s20)} in 20 Handelstagen. Stand ${dm(t.day)}`)}">
      <span class="mt-tr__n">${esc(MT_INDEX[code].label)}<small>${esc(pct(t.dist))} zur SMA200</small></span>${trendSpark(t)}
      <span class="mt-tr__r"><b class="${R.tone}">${esc(R.label)}</b><small class="${turnCls(t.turn)}">${esc(trendWord(t))}</small></span>${t.light ? trendLightSVG({ key: t.light, fresh: t.fresh }) : ''}</a>`; };
  const day = regs.flatMap((r) => r.codes.map((c) => idx[c]?.day)).filter(Boolean).sort().at(-1);
  return fold('regime', `<span class="mt-sec__t">Marktregime <span class="mb-tag">· Schlusskurse bis ${esc(dm(day))}</span></span><span class="mt-inds">${regs.map(cell).join('')}</span>`,
    `${TRENDS.err ? `<p class="mt-card__meta warn">Letzter Abruf fehlgeschlagen: ${esc(TRENDS.err)}</p>` : ''}${regs.map((r) => `<div><div class="mb-sub">${esc(r.label)}</div>${r.codes.map(line).join('')}</div>`).join('')}
    <p class="bf-foot pv-muted">Regime: Kurs und Richtung der SMA200 (gestrichelt). Ampel: Trend der letzten Wochen.</p>`);
}

function agendaBlock(md, note, find, day) {
  const ag = (note?.agenda ?? []).map((a) => `<li class="mt-ag"><span class="mt-ag__when">${esc([a.date && a.date !== day ? dm(a.date) : '', a.time ?? ''].filter(Boolean).join(' '))}</span>
    <span class="mt-ag__text">${a.symbol ? `${symHtml(a, find)} ` : ''}${esc(a.text)}</span></li>`);
  const seen = new Set((note?.agenda ?? []).filter((a) => a.symbol).map((a) => String(a.symbol).toUpperCase()));
  const erAll = (md?.earnings ?? []).filter((e) => !seen.has(String(e.symbol).toUpperCase()));
  const er = erAll.slice(0, 6).map((e) => `<li class="mt-ag"><span class="mt-ag__when">${esc(dm(e.date))}</span>
    <span class="mt-ag__text">${e.star ? '★ ' : ''}${symHtml(e, find)} Earnings</span></li>`);
  if (!ag.length && !er.length) return '';
  const more = erAll.length > 6 ? `<li class="mt-ag"><span class="mt-ag__when"></span><span class="mt-ag__text mb-muted">+ ${erAll.length - 6} weitere Earnings in 5 Tagen</span></li>` : '';
  return `<section class="bf-section"><h3 class="bf-h">Termine <span class="mb-tag">· ${esc(dm(day))}</span>${ag.length ? ` ${aiFlag('Greta')}` : ''}</h3><ul class="mb-list mt-agenda">${[...ag, ...er].join('')}${more}</ul></section>`;
}

function setupsBlock(md, find, desk, stale = false, day = null) {
  const rows = md?.setups ?? [];
  if (!rows.length) return '';
  const row = (x) => `<li class="mt-setup">
      <span class="mt-ring mt-ring--${esc(x.level)}" title="Momentum-Einstieg ${esc(LEVEL[x.level] ?? x.level)}">${esc(x.score)}</span>
      ${symHtml(x, find)}
      <span class="mt-setup__sub">${esc(x.sub_sector ?? x.sector ?? '')}${stanceHtml(desk, x.sector, x.sub_sector)}</span>
      ${x.earn ? '<span class="mt-earn" title="Earnings in den nächsten 7 Tagen">● Earn.</span>' : ''}
      ${x.crv != null ? `<span class="mb-num--sm pos" title="Chance-Risiko bis zum Widerstand">CRV ${esc(nf(1).format(x.crv))}</span>` : ''}
    </li>`;
  return `<section class="bf-section"><h3 class="bf-h">Einstiegskandidaten <span class="mb-tag">· ${md.setups_total ?? rows.length} Watchlist-Titel stark/gut${(md.setups_total ?? 0) > rows.length ? `, die besten ${rows.length}` : ''}${day ? ` · Kurse vom ${esc(dm(day))}` : ''}${stale ? ', ohne Live-Kurse' : ''}</span></h3>
    <ul class="mb-list mt-setups">${rows.map(row).join('')}</ul></section>`;
}

/* Tagessieger des Tages (kind "picks", werktags 7:39 Uhr, nur Watchlist): kompakt, Auslöser/Risiko im Tooltip. */
function picksBlock(pk, find) {
  const rows = [...(pk?.picks ?? [])].sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9));
  if (!rows.length) return '';
  const row = (p) => {
    const tip = [p.catalyst ? `Auslöser: ${p.catalyst}` : '', p.risk ? `Risiko: ${p.risk}` : ''].filter(Boolean).join('\n');
    return `<li class="mt-pick" title="${esc(tip)}">
      <div class="mt-setup"><span class="mt-pick__rank">${esc(p.rank ?? '')}</span>${symHtml(p, find)}
        <span class="mt-setup__sub">${esc(p.setup ?? p.name ?? '')}</span>
        <span class="mb-num--sm" title="Filter-Score 0–100">${esc(p.score != null ? Math.round(p.score) : '–')}</span></div>
      ${p.reason ? `<p class="mt-pick__why">${esc(p.reason)}</p>` : ''}
    </li>`;
  };
  const td = pk.trading_day ? ` · Schluss ${pk.trading_day.slice(8, 10)}.${pk.trading_day.slice(5, 7)}.` : '';
  return `<section class="bf-section"><h3 class="bf-h">Tagessieger <span class="mb-tag">· ${esc(dm(pk.day))} · Watchlist${esc(td)}, Signallage</span> ${aiFlag('Viktor')}</h3>
    <ul class="mb-list mt-setups">${rows.map(row).join('')}</ul></section>`;
}

/* Weltmärkte hinter der Ampel Asien · Europa: Schluss bzw. laufender Stand; Werte eines früheren Tages (Feiertag, vor Eröffnung) blass, sie zählen nicht. */
function worldBlock(res) {
  const w = res?.world;
  if (!w || !Object.keys(w).length) return '';
  const tile = ([k, d]) => {
    const x = w[k];
    if (!x) return '';
    const state = !x.fresh ? (x.day ? shortDay(x.day) : 'alt') : x.open ? 'läuft' : 'Schluss';
    return tileLink(d.ticker, `${d.label}${x.fresh ? '' : ': heute kein Kurs, zählt nicht'}. Chart in TradingView`,
      `<span class="bf-tile__label">${esc(d.label)}</span>
      <span class="mb-idx__day ${tone(x.change)}">${esc(x.change != null ? pctT(x.change) : '–')}</span>
      <span class="mb-idx__abs">${esc(absVal(x.close))}</span><span class="mb-idx__abs mt-state">${esc(state)}</span>`, x.fresh ? '' : ' mt-old');
  };
  const ab = res.abroad;
  return `<section class="bf-section"><h3 class="bf-h">Asien und Europa <span class="mb-tag">· ${esc(dm(LIVE?.day))} · zählt nicht zur US-Ampel</span></h3>
    <div class="bf-tiles mt-data">${Object.entries(WORLD).map(tile).join('')}</div>
    <p class="bf-foot pv-muted">${esc(ab ? ab.parts.map((p) => `${p.label} ${nf(0).format(p.points)}/${p.max}${p.key === 'news' ? ` (${p.text})` : ''}`).join(' · ') : 'Heute kein Handel in Asien und Europa.')}</p></section>`;
}

/* Rückenwind/Gegenwind: Sektoren des Tages, davor der Trendpfeil (Anteil der US-Aktien des Sektors über der SMA200, wie Handelsregel 1), darunter die These. */
function windBlock(md, desk, isLive = false, day = null) {
  const b = md?.breadth;
  if (!b?.sector_best?.length) return '';
  const secs = marketRegime('US')?.sectors ?? {};
  const TH = { positiv: 'pos', negativ: 'neg', neutral: 'mb-muted' };
  const it = (x) => {
    const g = secs[x.sector], t = !g ? null : g[1] >= 50 ? ['pos', icons.trendingUp, 'aufwärts'] : g[1] < 40 ? ['neg', icons.trendingDown, 'abwärts'] : ['mb-muted', icons.arrowRight ?? icons.chevronRight, 'seitwärts'];
    const h = deskBadge(desk, x.sector);
    return `<li class="mt-wind"><span class="mt-wind__t ${t?.[0] ?? ''}"${t ? ` title="Trend ${t[2]}: ${Math.round(g[1])} % der ${g[0]} US-Aktien über SMA200"` : ''}>${t?.[1] ?? ''}</span>
      <span class="mt-wind__n">${esc(x.sector)}<small class="${h ? TH[h.stance] ?? '' : 'mb-muted'}"${h?.thesis ? ` title="${esc(h.thesis)}"` : ''}>${h ? `These ${esc(h.stance)}${h.contra ? ', Trend widerspricht' : ''}${h.day ? ` · ${dmShort(h.day)}` : ''}` : 'keine These'}</small></span>
      <span class="mb-num ${tone(x.median_chg)}">${esc(pct(x.median_chg))}</span></li>`;
  };
  const mini = (x) => `<span class="mt-mini"><span class="${tone(x.median_chg)}">${esc(pctT(x.median_chg))}</span> ${esc(x.sector)}</span>`;
  return fold('wind', `<span class="mt-sec__t">Rückenwind und Gegenwind <span class="mb-tag">· ${esc(dm(day))}${isLive ? ', live' : ''}${b.sector_src === 'market' ? ', US-Markt' : ', eigener Bestand'}</span></span>
      <span class="mt-minis">${mini(b.sector_best[0])}${b.sector_worst?.[0] ? mini(b.sector_worst[0]) : ''}</span>`,
  `<div class="mb-secs"><div><div class="mb-sub">Rückenwind</div><ul class="mb-list">${b.sector_best.map(it).join('')}</ul></div><div><div class="mb-sub">Gegenwind</div><ul class="mb-list">${b.sector_worst.map(it).join('')}</ul></div></div>
    <p class="bf-foot pv-muted">Pfeil = Trend des Sektors (Anteil der US-Aktien über SMA200), Datum = Tag der These.</p>`);
}

function newsRefRows(note, find) {
  const ns = (note?.news ?? []).filter((n) => n?.headline);
  const item = (n) => `<li class="mt-news">
      <span class="mt-news__tag">${n.symbol ? symHtml(n, find) : `<span class="mt-chip">${esc(n.tag ?? '')}</span>`}</span>
      <span class="mt-news__text"><a class="mt-news__link" href="${esc(headlineUrl({ title: n.headline, source: n.source, date: note.day, c: n.symbol ? find(n.symbol, n.exchange)?.cand ?? null : null, symbol: n.symbol, exchange: n.exchange, facts: n.tag ? [n.tag] : [] }))}" target="_blank" rel="noopener" title="${HEADLINE_TIP}">${esc(n.headline)}</a><span class="mb-tag"> · ${esc(dmShort(n.date?.slice?.(0, 10) ?? note.day))}${n.source ? ` · ${esc(n.source)}` : ''}</span> ${aiFlag('Greta, ausgewählt')}</span>
      ${n.url ? `<a class="link-chip" href="${esc(n.url)}" target="_blank" rel="noopener" aria-label="Quelle öffnen">${icons.externalLink}</a>` : ''}
    </li>`;
  return ns.map(item);
}

/* News in der aufgeklappten Marktlage: ab der US-Eröffnung zuerst Markt-Schlagzeilen, sonst Gretas Meldungen zu Titeln und Thesen. Gretas Meldungen
   tragen den Tag ihres Eintrags, solange sie selbst kein `date` mitbringen. */
function dayNews(note, find, opened, newest) {
  const ref = newsRefRows(note, find), live = newest ? liveNewsRows() : [];
  return opened ? [...live.slice(0, 2), ...ref, ...live.slice(2)] : [...ref, ...live];
}

/* Marktlage (seit 25.12.2026, Vorgabe David): zugeklappt eine Zeile mit einem farbigen Feld je Kurs, aufgeklappt zwei Reihen mit je vier Kursen,
   darunter der VIX als Balken und die News. Jeder Kurs trägt seinen Handelstag und öffnet den Chart. */
const VIX_MAX = 40;
function vixBar(x, day) {
  const v = x?.close;
  if (v == null) return '';
  const [cls, txt] = v < 18 ? ['pos', 'ruhig'] : v < 25 ? ['warn', 'unruhig'] : ['neg', 'nervös'], at = (n) => `${Math.min(100, (n / VIX_MAX) * 100).toFixed(1)}%`;
  return `<a class="mt-vix" href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(MD_TICKERS.VIX.tickers[0])}&amp;interval=1D" target="_blank" rel="noopener" title="Erwartete Schwankung des S&amp;P 500, Chart in TradingView">
    <span class="mt-vix__head"><b>VIX</b> <b class="${cls}">${nf(1).format(v)} ${txt}</b><span class="mb-tag">${x.change != null ? `${esc(pctT(x.change))} · ` : ''}${esc(dm(day))}</span></span>
    <span class="mt-vix__rail"><i class="pos" style="width:${at(18)}"></i><i class="warn" style="width:${at(7)}"></i><i class="neg" style="flex:1"></i><span class="mt-vix__mark" style="left:${at(v)}"></span></span>
    <span class="mt-vix__scale"><span style="left:0">0</span><span style="left:${at(18)}">18</span><span style="left:${at(25)}">25</span><span style="left:100%">${VIX_MAX}+</span></span></a>`;
}
function marketBlock(md, live, newest, news, day) {
  const q = newest ? QUOTES : null;
  const ix = { ...(md?.indices ?? {}), ...(q?.indices ?? {}), ...(live?.res?.indices ?? {}) }, w = q?.world ?? live?.res?.world ?? {};
  if (!newest && !Object.keys(ix).length && !news.length) return '';
  const wait = newest && !q?.at && !q?.err ? '…' : '–', today = berlinDay(Date.now());
  // Ältere Messungen kennen den Handelstag der Kurse nicht: S&P 500 und Nasdaq 100 standen vor der Eröffnung auf dem Schluss des Vortags.
  const dayOf = (k) => ix[k]?.day ?? (!newest && ix[k] ? (k === 'SPX' || k === 'NDX' ? usBefore(day) : day) : null);
  const us = (k, label, short) => ({ label, short, ticker: MD_TICKERS[k].tickers[0], x: ix[k], day: dayOf(k), old: newest && !!ix[k]?.day && ix[k].day < usBefore(today) });
  const wl = (k, short) => ({ label: WORLD[k].label, short, ticker: WORLD[k].ticker, x: w[k], day: w[k]?.day ?? null, old: !!w[k] && !w[k].fresh });
  const usRow = [us('SPX', 'S&P 500', 'S&P'), us('NDX', 'Nasdaq', 'NDX'), us('ES', 'S&P Fut', 'ES'), us('NQ', 'NQ Fut', 'NQ')].filter((t) => newest || t.x);
  const rows = newest ? [usRow, [wl('DAX', 'DAX'), wl('SX5E', 'SX5E'), wl('NI225', 'NIK'), wl('KOSPI', 'KOS')]] : [usRow];
  const vday = dayOf('VIX'), v = ix.VIX?.close;
  const chg = (t) => (t.x?.change != null ? pctT(t.x.change) : wait);
  const cell = (short, val, cls, old, tip) => `<span class="mt-ind mt-ind--${cls || 'none'}${old ? ' mt-old' : ''}" title="${esc(tip)}"><small>${esc(short)}</small>${esc(val)}</span>`;
  const strip = `<span class="mt-inds">${rows.flat().map((t) => cell(t.short, t.x?.change != null ? pct(t.x.change).replace(' %', '') : wait, tone(t.x?.change), t.old, `${t.label} ${chg(t)}${t.day ? `, ${dm(t.day)}` : ''}`)).join('')}${
    cell('VIX', v != null ? nf(0).format(v) : wait, v == null ? '' : v < 18 ? 'pos' : v < 25 ? 'warn' : 'neg', false, `VIX ${v != null ? nf(1).format(v) : ''}${vday ? `, ${dm(vday)}` : ''}`)}</span>`;
  const tile = (t) => tileLink(t.ticker, `${t.label}: Chart in TradingView`, `<span class="bf-tile__label">${esc(t.label)}</span><span class="mb-idx__day ${tone(t.x?.change)}">${esc(chg(t))}</span>
    <span class="mb-idx__abs">${esc(absVal(t.x?.close))}</span><span class="mb-idx__abs mt-state">${esc(t.day ? dmShort(t.day) : '–')}</span>`, t.old ? ' mt-old' : '');
  const at = q?.at ? `${dm(berlinDay(q.at))}, ${timeOf(new Date(q.at).toISOString())}` : newest && NEWS?.at ? `${dm(berlinDay(NEWS.at))}, ${timeOf(new Date(NEWS.at).toISOString())}` : !newest && md?.at ? `${dm(berlinDay(md.at))}, ${timeOf(md.at)}` : dm(day);
  const newsHead = `<h3 class="bf-h">News${newest && NEWS?.at ? ` <span class="mb-tag">· geladen ${esc(dm(berlinDay(NEWS.at)))}, ${esc(timeOf(new Date(NEWS.at).toISOString()))}</span>` : ''}</h3>${newest && NEWS?.err ? `<p class="mt-card__meta warn">Schlagzeilen nicht abrufbar: ${esc(NEWS.err)}</p>` : ''}`;
  const newsHtml = news.length ? `${newsHead}<ul class="mb-list">${news.slice(0, 5).join('')}</ul>${news.length > 5 ? `<details class="mt-fold"><summary>${news.length - 5} weitere</summary><ul class="mb-list">${news.slice(5).join('')}</ul></details>` : ''}` : `${newsHead}<p class="pv-muted">${newest && NEWS?.loading ? 'Schlagzeilen werden geladen …' : 'Noch keine News für diesen Tag.'}</p>`;
  return fold('market', `<span class="mt-sec__t">Marktlage <span class="mb-tag">· ${esc(at)}${news.length ? ` · ${news.length} News` : ''}</span></span>${strip}`,
    `${q?.err ? `<p class="mt-card__meta warn">Kurse nicht abrufbar: ${esc(q.err)}</p>` : ''}
    ${rows.map((r) => `<div class="bf-tiles mt-data">${r.map(tile).join('')}</div>`).join('')}
    ${vixBar(ix.VIX, vday)}${newsHtml}`);
}

/* „Gestern in Kürze“: alte Tagesbriefings zeigen ihren Inhalt, neue Tage die Werte der Ampel-Rechnung. */
function yesterdayBlock(md, note, find, day) {
  let inner = '';
  if (note && (note.indices || note.top || note.breadth)) {
    inner = `${indicesBlock(note.indices)}${breadthBlock(note.breadth)}${moverBlock('Top Movers', note.top, find)}${moverBlock('Flops', note.flop, find)}
      ${note.fazit ? `<section class="bf-section"><h3 class="bf-h">Fazit</h3><div class="mb-fazit">${esc(note.fazit)}</div></section>` : ''}`;
  } else if (md) {
    const ix = md.indices ?? {};
    const tile = (k, label) => `<div class="bf-tile mb-idx"><div class="bf-tile__label">${esc(label)}</div>
      <div class="mb-idx__day ${tone(ix[k]?.change)}">${esc(ix[k]?.change != null ? pctT(ix[k].change) : '–')}</div>
      <div class="mb-idx__abs">${esc(absVal(ix[k]?.close))}</div></div>`;
    const b = md.breadth ?? {};
    const n = (b.advancers ?? 0) + (b.decliners ?? 0);
    const ap = n ? Math.round(b.advancers / n * 100) : 0;
    const mv = (x) => `<li class="mb-sec"><span class="mb-sec__name">${symHtml(x, find)} <span class="mb-tag">${esc(x.name ?? '')}</span></span><span class="mb-num ${tone(x.chg_1d)}">${esc(pct(x.chg_1d))}</span></li>`;
    inner = `<div class="bf-tiles">${tile('SPX', 'S&P 500')}${tile('NDX', 'Nasdaq 100')}${tile('VIX', 'VIX')}${tile('ES', 'ES-Future')}</div>
      ${n ? `<div class="mb-adv" aria-hidden="true"><i class="pos" style="width:${ap}%"></i><i class="neg" style="width:${100 - ap}%"></i></div>
      <div class="mb-advlab"><span>${b.advancers} im Plus</span><span>${b.above_sma50_pct != null ? nf(0).format(b.above_sma50_pct) : '–'} % über SMA50</span><span>${b.decliners} im Minus</span></div>` : ''}
      ${md.movers ? `<div class="mb-secs"><ul class="mb-list">${md.movers.top.map(mv).join('')}</ul><ul class="mb-list">${md.movers.flop.map(mv).join('')}</ul></div>` : ''}`;
  }
  if (!inner.trim()) return '';
  return `<details class="mt-yday"><summary>Letzter Handelstag in Kürze <span class="mb-tag">· ${esc(dm(day))} · Indizes, Breite, Top/Flop</span></summary><div class="mt-yday__body">${inner}</div></details>`;
}

function renderToday(x, find, desk) {
  if (!x) return '<p class="pv-muted">Für diesen Tag liegt nichts vor.</p>';
  const { md, note, picks } = x;
  const live = LIVE?.day === x.day ? LIVE : null;
  const saved = LIVE;
  const base = md ?? live?.res ?? null;   // vor 14:45 Uhr trägt die vorläufige Rechnung Termine und Kandidaten
  if (!live) LIVE = null;            // Live-Zeile nur am heutigen Tag
  const opened = !!live && (live.phase === 'live' || live.phase === 'post');
  const abroad = live?.phase === 'abroad';
  // Seit 27.12.2026 (David): am Wochenende und wenn USA, Europa und Asien geschlossen sind, keine Ampel; Datum von heute plus eine Statuszeile.
  const st = x.day === REGIME_DAY ? marketStatus() : null;
  const liveWind = opened && !!live.res?.breadth?.sector_best?.length;
  const newest = x.day === DYN_DAY || x.day === REGIME_DAY;
  /* Aufbau seit 25.12.2026 (David): A Ampel · Marktlage samt News · Rücken-/Gegenwind (beide zugeklappt), B Dynamik mit Trends zuerst. Alles Weitere klappt auf:
     Rechnung und US-Marktdaten unter „Mehr zur Ampel“, Termine, Kandidaten und Rückblick unter „Termine, Kandidaten und mehr“. */
  const calc = abroad ? worldBlock(live.res) : partsBlock(md, live?.res, `${dataBlock(live)}${live ? worldBlock(live.res) : ''}${newest ? regimeBlock() : ''}`);
  const prev = usBefore(x.day);   // Breite, Sektoren und Kandidaten beruhen vor der Eröffnung auf dem letzten US-Schluss
  const wind = windBlock(live?.res?.breadth?.sector_best?.length ? live.res : base, desk, opened && live.phase === 'live' && liveWind, liveWind ? x.day : prev);
  const more = [agendaBlock(base, note, find, x.day), setupsBlock(opened ? live.res ?? base : base, find, desk, opened, prev), picksBlock(picks, find),
    yesterdayBlock(md ?? (live?.phase === 'pre' ? live.res : null), note, find, prev)].join('');
  const html = `
    <header class="mb-head"><div class="mb-dateline">${st && st.day > x.day ? `${esc(longDay(st.day))} <span class="mb-tag">· Tagesstand vom ${esc(dm(x.day))}</span>` : esc(longDay(x.day))}</div>
      ${st ? `<div class="mb-status">${esc(statusLine(st))}</div>` : ''}</header>
    ${st?.paused ? '' : ampelCard(md, note, calc, newest)}
    ${marketBlock(md, live, newest, dayNews(note, find, opened, newest), x.day)}
    ${newest ? trendBlock() : ''}
    ${wind}
    ${x.day === DYN_DAY ? dynamicsSlot() : ''}
    ${more.trim() ? `<details class="mt-fold mt-fold--more" data-mt-more${MORE_OPEN || !newest ? ' open' : ''}><summary>Termine, Kandidaten und mehr</summary><div class="mt-yday__body">${more}</div></details>` : ''}
    ${base ? '<p class="bf-foot pv-muted">Regelbasierte Einordnung des Marktumfelds, keine Kauf- oder Verkaufsempfehlung.</p>' : ''}`;
  LIVE = saved;
  return html;
}

/* Tage aus Ampel und Gretas Einträgen zusammenführen, neueste zuerst. */
function todayDays(briefings, mdDays, picks = [], today = null) {
  const by = new Map();
  if (today) by.set(today, { kind: 'daily', day: today, md: null, note: null });   // heute auch ohne Ampel zeigen (vorläufig)
  for (const d of mdDays ?? []) if (d?.day) by.set(d.day, { kind: 'daily', day: d.day, md: d, note: null });
  for (const p of picks) if (p?.day && by.has(p.day)) by.get(p.day).picks = p;
  for (const b of briefings) if (kindOf(b) === 'daily') {
    const cur = by.get(b.day) ?? { kind: 'daily', day: b.day, md: null, note: null, picks: picks.find((p) => p?.day === b.day) };
    cur.note = b;
    by.set(b.day, cur);
  }
  return [...by.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

/* ── Wochenvorschau (kind "preview", montags) ─────────────────────────────── */

function calendarBlock(days) {
  if (!days?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">Termine der Woche</h3>
    <ul class="mb-list">${days.map((d) => `<li class="mb-row">
      <div class="mb-row__head"><span class="mb-date">${esc(d.weekday ?? '')} ${esc(d.date ? `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}.` : '')}</span></div>
      <ul class="mb-cal">${(d.items ?? []).map((it) => `<li>${it.time ? `<span class="mb-date">${esc(it.time)}</span> ` : ''}${esc(it.text ?? it)}</li>`).join('')}</ul>
    </li>`).join('')}</ul>
  </section>`;
}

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

function scoutModeBar(view) {
  const seg = (attr, val, cur, label) => `<button type="button" class="seg-btn${cur === val ? ' seg-btn--active' : ''}" data-${attr}="${val}" aria-pressed="${cur === val}">${label}</button>`;
  const views = `<div class="rk-mode" role="group" aria-label="Scout-Ansicht">${seg('scout-view', 'day', view, 'Heute')}${seg('scout-view', 'week', view, 'Woche')}</div>`;
  if (view !== 'day') return views;
  return `${views}<p class="rk-stand">Alle neu gefundenen Titel gehen automatisch in die Inbox, die Auto-Rotation entscheidet. Läuft alle 2 Stunden.</p>`;
}

/* ── Analysten-Mapping (Scout › Heute, ganz oben, seit 23.11.2026) ──────────
   x = %S200 (TV-Schluss gegen TV-SMA200), y = +% Kursziel: das in der Meldung genannte Ziel
   gegen den TV-Schluss (`target_gap`), sonst der Konsens (TV-PTØ bzw. `analyst_upside`).
   Farbe = Neue Titel · Bestand mit positiver · Bestand mit negativer Meldung. Zoom und
   Tabelle über components/zoom-scatter.js; der Zustand lebt je Modal in `scoutZs`. */
let scoutZs = { map: { zoom: [], off: new Set() } };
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

function renderPreview(b, find) {
  const themes = (b.themes ?? []).map((t) => `<li>${esc(t.text ?? t)}</li>`).join('');
  return `
    <header class="mb-head">
      <div class="mb-dateline">Wochenvorschau · ${esc(b.week_label ?? longDay(b.day))} ${aiFlag('Greta')}</div>
      <h3 class="mb-title" title="${esc(b.title)}" data-mb-title>${esc(b.title)}</h3>
      <p class="bf-summary">${esc(b.lead)}</p>
      ${b.data_note ? `<p class="bf-foot pv-muted">${esc(b.data_note)}</p>` : ''}
    </header>
    ${indicesBlock(b.indices)}
    ${themes ? `<section class="bf-section"><h3 class="bf-h">Themen der Woche</h3><ul class="mb-drivers">${themes}</ul></section>` : ''}
    ${calendarBlock(b.calendar)}
    ${earningsBlock(b.earnings, find, 'Quartalszahlen der Woche')}
    ${b.fazit ? `<section class="bf-section"><h3 class="bf-h">Worauf es ankommt</h3><div class="mb-fazit">${esc(b.fazit)}</div></section>` : ''}
    ${sourcesBlock(b.sources)}`;
}

/* ── Watchlist-Rückblick (kind "watch", wöchentlich) ─────────────────────── */

function watchStats(st) {
  if (!st) return '';
  const tile = (label, val, cls = '') => `<div class="bf-tile mb-idx"><div class="bf-tile__label">${esc(label)}</div><div class="mb-idx__day ${cls}">${esc(val)}</div></div>`;
  const n = (st.up ?? 0) + (st.down ?? 0);
  const ap = n ? Math.round(st.up / n * 100) : 0;
  return `<section class="bf-section"><h3 class="bf-h">Watchlist in Zahlen</h3>
    <div class="bf-tiles">
      ${tile('Titel', st.n ?? '–')}
      ${tile('Median 1W', pct(st.median_1w), tone(st.median_1w))}
      ${tile('Median 1M', pct(st.median_1m), tone(st.median_1m))}
      ${tile('Über SMA200', st.above_sma200_pct != null ? `${st.above_sma200_pct} %` : '–')}
    </div>
    ${n ? `<div class="mb-adv" aria-hidden="true"><i class="pos" style="width:${ap}%"></i><i class="neg" style="width:${100 - ap}%"></i></div>
    <div class="mb-advlab"><span>${st.up} mit Wochenplus</span><span>${st.down} mit Wochenminus</span></div>` : ''}
  </section>`;
}

function perfChart(title, rows, key = 'perf_1w') {
  const r = (rows ?? []).filter((x) => x[key] != null);
  if (!r.length) return '';
  const max = Math.max(...r.map((x) => Math.abs(x[key])), 1);
  return `<section class="bf-section"><h3 class="bf-h">${esc(title)}</h3>
    <div class="mb-chart">${r.map((x) => {
      const w = Math.max(1, Math.abs(x[key]) / max * 100);
      return `<div class="mb-bar">
        <span class="mb-bar__name">${esc(x.name)}</span>
        <span class="mb-bar__track">
          <span class="mb-bar__half">${x[key] < 0 ? `<i class="neg" style="width:${w}%"></i>` : ''}</span>
          <span class="mb-bar__half">${x[key] >= 0 ? `<i class="pos" style="width:${w}%"></i>` : ''}</span>
        </span>
        <span class="mb-num ${tone(x[key])}">${esc(pct(x[key]))}</span>
      </div>`;
    }).join('')}</div>
  </section>`;
}

function newsBlock(rows, find) {
  if (!rows?.length) return '';
  return `<section class="bf-section"><h3 class="bf-h">Meldungen der Woche</h3>
    <ul class="mb-list">${rows.map((r) => `<li class="mb-row">
      <div class="mb-row__head">
        ${symHtml(r, find)}
        <span class="mb-row__name">${esc(r.name)}</span>
        ${r.perf_1w != null ? `<span class="mb-num ${tone(r.perf_1w)}">${esc(pct(r.perf_1w))} <span class="mb-tag">1W</span></span>` : ''}
        ${r.url ? `<a class="link-chip" href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.headline ?? 'Quelle')}" aria-label="${esc(r.headline ?? 'Quelle')}">${icons.externalLink}</a>` : ''}
      </div>
      ${r.headline ? `<div class="mb-row__lead">${esc(r.headline)}</div>` : ''}
      ${r.text ? `<div class="mb-row__why">${esc(r.text)}</div>` : ''}
    </li>`).join('')}</ul>
  </section>`;
}

/* KI-Wochenausblick für Watch-Titel: Breakout-Kandidaten mit Chance, Potenzial,
   Risiko und Katalysator; darunter Titel mit erhöhtem Rückschlagrisiko. */
const CHANCE = { hoch: 'pos', mittel: '', gering: 'neg' };
function outlookBlock(o, find) {
  if (!o || (!o.text && !o.candidates?.length)) return '';
  const num = (v, d = 2) => (v == null ? null : nf(Math.abs(v) >= 1000 ? 0 : d).format(v));
  const cand = (o.candidates ?? []).map((c) => {
    const meta = [
      c.target != null ? `Ziel ${num(c.target)}` : null,
      c.stop != null ? `Stopp ${num(c.stop)}${c.risk_pct != null ? ` (${pct(-Math.abs(c.risk_pct))})` : ''}` : null,
      c.catalyst || null,
    ].filter(Boolean).join(' · ');
    return `<li class="mb-row">
      <div class="mb-row__head">
        ${symHtml(c, find)}
        <span class="mb-row__name">${esc(c.name)}</span>
        ${c.potential_pct != null ? `<span class="mb-num pos">${esc(pct(c.potential_pct))}</span>` : ''}
      </div>
      <div class="mb-row__chips">
        ${c.setup ? `<span class="mb-chip">${esc(c.setup)}</span>` : ''}
        ${c.chance ? `<span class="mb-chip ${CHANCE[c.chance] ?? ''}">Chance ${esc(c.chance)}</span>` : ''}
      </div>
      ${meta ? `<div class="mb-row__why">${esc(meta)}</div>` : ''}
      ${c.reason ? `<div class="mb-row__text">${esc(c.reason)}</div>` : ''}
    </li>`;
  }).join('');
  const risks = (o.risks ?? []).map((r) => `<li class="mb-row"><div class="mb-row__head">${symHtml(r, find)}<span class="mb-row__name">${esc(r.name)}</span></div><div class="mb-row__why">${esc(r.text)}</div></li>`).join('');
  return `<section class="bf-section"><h3 class="bf-h">Ausblick auf die Woche <span class="mb-tag">· KI-Einschätzung</span></h3>
    ${o.text ? `<p class="bf-summary">${esc(o.text)}</p>` : ''}
    ${cand ? `<div class="mb-sub">Breakout- und Wachstumskandidaten</div><ul class="mb-list">${cand}</ul>` : ''}
    ${risks ? `<div class="mb-sub">Erhöhtes Rückschlagrisiko</div><ul class="mb-list">${risks}</ul>` : ''}
    <p class="bf-foot pv-muted">Chance und Potenzial sind eine Einschätzung aus Kursdaten, Widerständen und Nachrichtenlage, keine Prognose und keine Empfehlung.</p>
  </section>`;
}

/* Ranking aller Augen-Titel für die kommende Woche (Score 0–100). */
const num2 = (v, d = 2) => (v == null ? null : nf(Math.abs(v) >= 1000 ? 0 : d).format(v));
function rankingBlock(rows, find) {
  if (!rows?.length) return '';
  const items = rows.map((r) => {
    const sc = Math.round(r.score ?? r.base ?? 0);
    const chips = [
      r.chance ? `<span class="mb-chip ${CHANCE[r.chance] ?? ''}">Chance ${esc(r.chance)}</span>` : '',
      r.setup ? `<span class="mb-chip">${esc(r.setup)}</span>` : '',
      r.potential_pct != null ? `<span class="mb-chip pos">Pot. ${esc(pct(r.potential_pct))}</span>` : '',
      r.risk_pct != null ? `<span class="mb-chip neg">Risiko ${esc(pct(-Math.abs(r.risk_pct)))}</span>` : '',
      r.crv != null ? `<span class="mb-chip">CRV ${esc(num2(r.crv, 1))}</span>` : '',
    ].join('');
    const meta = [r.target != null ? `Ziel ${num2(r.target)}` : null, r.stop != null ? `Stopp ${num2(r.stop)}` : null, r.catalyst || null].filter(Boolean).join(' · ');
    return `<li class="mb-row">
      <div class="mb-row__head">
        <span class="mb-rank__no">${esc(r.rank)}</span>
        ${symHtml(r, find)}
        <span class="mb-row__name">${esc(r.name)}</span>
        <span class="mb-rank__score" title="Score ${sc} von 100${r.adj ? ` (Basis ${Math.round(r.base)}, KI ${r.adj > 0 ? '+' : '−'}${Math.abs(r.adj)})` : ''}"><i style="width:${Math.max(2, Math.min(100, sc))}%"></i><b>${sc}</b></span>
      </div>
      <div class="mb-row__chips">${chips}</div>
      ${meta ? `<div class="mb-row__why">${esc(meta)}</div>` : ''}
      ${r.note ? `<div class="mb-row__text">${esc(r.note)}</div>` : ''}
    </li>`;
  }).join('');
  return `<section class="bf-section" data-toc="Ranking"><h3 class="bf-h">Ranking der Woche <span class="mb-tag">· ${rows.length} Titel</span></h3>
    <p class="bf-foot pv-muted">Score 0–100: regelbasierter Basis-Score aus den Kursdaten (Gewichte unter „Methode“) plus begründete KI-Korrektur aus Nachrichten und Terminen. Chance hoch ab 70, mittel ab 50.</p>
    <ol class="mb-list mb-rank">${items}</ol>
  </section>`;
}

/* Prognose-Check: Ranking der Vorwoche gegen die tatsächliche Wochenbewegung. */
const VERDICT = { Treffer: 'pos', Fehlschlag: 'neg', teilweise: '' };
function reviewBlock(rv, find) {
  if (!rv) return '';
  const head = `<section class="bf-section" data-toc="Prognose-Check"><h3 class="bf-h">Prognose-Check <span class="mb-tag">· Vorwoche</span></h3>`;
  if (!rv.available) return `${head}<p class="bf-summary">${esc(rv.text || 'Noch kein Ranking der Vorwoche vorhanden.')}</p>${lessons(rv)}</section>`;
  const tile = (label, val, cls = '') => `<div class="bf-tile mb-idx"><div class="bf-tile__label">${esc(label)}</div><div class="mb-idx__day ${cls}">${esc(val)}</div></div>`;
  const items = (rv.items ?? []).filter((x) => x.verdict).map((x) => `<li class="mb-row">
      <div class="mb-row__head">
        <span class="mb-rank__no">${esc(x.rank)}</span>
        ${symHtml(x, find)}
        <span class="mb-row__name">${esc(x.name)}</span>
        <span class="mb-chip ${VERDICT[x.verdict] ?? ''}">${esc(x.verdict)}</span>
        <span class="mb-num ${tone(x.perf_1w)}">${esc(pct(x.perf_1w))}</span>
      </div>
      ${x.why ? `<div class="mb-row__why">${esc(x.why)}</div>` : ''}
    </li>`).join('');
  return `${head}
    <div class="bf-tiles">
      ${tile('Treffer', rv.hit_rate_pct != null ? `${rv.hit_rate_pct} %` : '–')}
      ${tile('Rangkorr.', rv.spearman != null ? nf(2).format(rv.spearman) : '–', tone(rv.spearman))}
      ${tile('Top-Drittel', pct(rv.top_third_avg), tone(rv.top_third_avg))}
      ${tile('Flop-Drittel', pct(rv.bottom_third_avg), tone(rv.bottom_third_avg))}
    </div>
    ${rv.summary ? `<p class="bf-summary">${esc(rv.summary)}</p>` : ''}
    ${items ? `<div class="mb-sub">Einzelbewertung (oberes und unteres Drittel des Rankings vom ${esc(rv.prev_day ? shortDay(rv.prev_day) : '–')})</div><ul class="mb-list">${items}</ul>` : ''}
    ${lessons(rv)}
  </section>`;
}
function lessons(rv) {
  const l = (rv.lessons ?? []).map((x) => `<li>${esc(x.text ?? x)}</li>`).join('');
  const w = (rv.weight_changes ?? []).map((c) => `<li><b>${esc(FACTOR[c.factor] ?? c.factor)}</b> ${esc(nf(2).format(c.old))} → ${esc(nf(2).format(c.new))}${c.reason ? ` <span class="mb-muted">· ${esc(c.reason)}</span>` : ''}</li>`).join('');
  return `${l ? `<div class="mb-sub">Lehren für die neue Woche</div><ul class="mb-drivers">${l}</ul>` : ''}
    ${w ? `<div class="mb-sub">Angepasste Gewichte</div><ul class="mb-drivers">${w}</ul>` : ''}`;
}

/* Methode: aktuelle Gewichte und Regeln – lernt Woche für Woche (watch_method). */
const FACTOR = { trend: 'Trend-Radar', bias: 'Bias', quality: 'Qualitäts-Score', breakout: 'Ausbruchsnähe', crv: 'Chance/Risiko', sma: 'SMA-Lage', delta: 'Score-Dynamik' };
function methodBlock(m) {
  if (!m?.weights) return '';
  const max = Math.max(...Object.values(m.weights), 0.01);
  const bars = Object.entries(m.weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="mb-bar mb-bar--w">
      <span class="mb-bar__name">${esc(FACTOR[k] ?? k)}</span>
      <span class="mb-wbar"><i style="width:${v / max * 100}%"></i></span>
      <span class="mb-num">${esc(Math.round(v * 100))} %</span>
    </div>`).join('');
  const rules = (m.rules ?? []).map((r) => `<li>${esc(r.text ?? r)}</li>`).join('');
  return `<section class="bf-section" data-toc="Methode"><h3 class="bf-h">Methode <span class="mb-tag">· Version ${esc(m.version ?? 1)}</span></h3>
    <div class="mb-chart">${bars}</div>
    ${rules ? `<div class="mb-sub">Regeln aus den bisherigen Prognose-Checks</div><ul class="mb-drivers">${rules}</ul>` : ''}
  </section>`;
}

function renderWatch(b, find) {
  return `
    <header class="mb-head">
      <div class="mb-dateline">Watchlist · Rückblick und Ausblick · ${esc(b.week_label ?? longDay(b.day))} ${aiFlag('Viktor')}</div>
      <h3 class="mb-title" title="${esc(b.title)}" data-mb-title>${esc(b.title)}</h3>
      <p class="bf-summary">${esc(b.lead)}</p>
      ${b.data_note ? `<p class="bf-foot pv-muted">${esc(b.data_note)}</p>` : ''}
    </header>
    ${watchStats(b.stats)}
    ${rankingBlock(b.ranking, find)}
    ${outlookBlock(b.outlook, find)}
    ${reviewBlock(b.review, find)}
    ${perfChart('Stärkste und schwächste Titel der Woche', [...(b.top ?? []), ...(b.flop ?? []).slice().reverse()])}
    ${moverBlock('Gewinner der Woche', b.top, find, { main: 'perf_1w', sub: 'perf_1m', subTag: '1M' })}
    ${moverBlock('Verlierer der Woche', b.flop, find, { main: 'perf_1w', sub: 'perf_1m', subTag: '1M' })}
    ${newsBlock(b.news, find)}
    ${analystBlock(b.analyst, find)}
    ${technikBlock(b.technik, find)}
    ${earningsBlock(b.earnings, find, 'Zahlen in der kommenden Woche')}
    ${b.fazit ? `<section class="bf-section"><h3 class="bf-h">Einordnung</h3><div class="mb-fazit">${esc(b.fazit)}</div></section>` : ''}
    ${methodBlock(b.method)}
    ${sourcesBlock(b.sources)}`;
}

/* Inhaltsverzeichnis: nummeriert jeden Abschnitt, setzt eine Sprungliste unter
   den Kopf und an jede Überschrift einen Knopf zurück. Knöpfe statt #-Links,
   weil der Hash in der App Deep Links trägt (#briefing, #s=…). */
function addToc(root) {
  const secs = [...root.children].filter((s) => s.matches('section.bf-section') && s.querySelector(':scope > h3.bf-h'));
  if (secs.length < 3) return;
  const items = secs.map((s, i) => {
    const h = s.querySelector(':scope > h3.bf-h');
    const label = s.dataset.toc || [...h.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('mb-tag'))).map((n) => n.textContent).join('').trim();
    s.id = `mb-s${i + 1}`;
    s.classList.add('mb-part');
    h.insertAdjacentHTML('afterbegin', `<span class="mb-secno">${i + 1}</span>`);
    h.insertAdjacentHTML('beforeend', `<button type="button" class="mb-up" data-goto="mb-toc" title="Zum Inhalt" aria-label="Zum Inhalt">${icons.arrowUp}</button>`);
    return `<li><button type="button" class="mb-toc__a" data-goto="mb-s${i + 1}"><span class="mb-secno">${i + 1}</span><span>${esc(label)}</span></button></li>`;
  });
  const nav = `<nav class="mb-toc" id="mb-toc" aria-label="Inhalt"><div class="mb-sub">Inhalt</div><ol>${items.join('')}</ol></nav>`;
  const head = root.querySelector(':scope > .mb-head');
  if (head) head.insertAdjacentHTML('afterend', nav); else root.insertAdjacentHTML('afterbegin', nav);
}

const BUCKET_NAMES = { inbox: 'Inbox', watch: 'Watchlist', archive: 'Archiv', export: 'Export' };

/* ── Team (alle Rollen, seit 18.12.2026) ─────────────────────────────────── */

const STATUS_TXT = { ok: 'in Ordnung', befund: 'Befund', fehler: 'Fehler' };
const LEVEL_CLS = { hoch: 'neg', mittel: 'warn' };
const avatar = (key) => `<span class="tm-av tm-av--${esc(key)}" aria-hidden="true">${esc((memberOf(key)?.name ?? '?')[0])}</span>`;
const todayIso = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

function teamFilterBar(cur) {
  const seg = (val, label) => `<button type="button" class="seg-btn${cur === val ? ' seg-btn--active' : ''}" data-team-filter="${val}" aria-pressed="${cur === val}">${esc(label)}</button>`;
  return `<div class="rk-mode tm-filter" role="group" aria-label="Rolle">${seg('all', 'Alle')}${TEAM.map((t) => seg(t.key, t.name)).join('')}</div>`;
}

function proposalItem(p) {
  const line = (label, text) => (text ? `<p class="mb-scout__line"><b>${label}:</b> ${esc(text)}</p>` : '');
  return `<li class="mb-scout tm-prop">
    <div class="mb-scout__head"><span class="mb-scout__id">${avatar(p.member)} <b>${esc(p.what)}</b></span>
      <span class="mb-tag">${esc(memberOf(p.member)?.name ?? '')} · ${esc(shortDay(p.day))}</span></div>
    ${line('Warum', p.why)}${line('Beleg', p.evidence)}${line('Risiko', p.risk)}${line('Aufwand', p.effort)}
  </li>`;
}

function teamCard(e, i) {
  const m = memberOf(e.member);
  const findings = e.findings.length
    ? `<ul class="mb-drivers tm-findings">${e.findings.map((f) => `<li class="${LEVEL_CLS[f.level] ?? ''}">${esc(f.text)}</li>`).join('')}</ul>` : '';
  const props = e.proposals.length ? `<p class="mb-scout__line"><b>${e.proposals.length} Vorschlag${e.proposals.length > 1 ? 'e' : ''}:</b> ${esc(e.proposals.map((p) => p.what).join(' · '))}</p>` : '';
  const unchecked = e.unchecked.length ? `<p class="bf-foot pv-muted">Nicht geprüft: ${esc(e.unchecked.map((u) => u.text).join(' · '))}</p>` : '';
  const open = e.tab
    ? `<button type="button" class="btn btn-secondary btn-sm tm-open" data-team-open="${i}">Öffnen ${icons.chevronRight}</button>`
    : e.where ? `<span class="mb-scout__where">${esc(e.where)}</span>` : '';
  return `<li class="tm-card tm-card--${esc(e.status)}">
    <div class="tm-card__head">
      ${avatar(e.member)}
      <div class="tm-card__who"><b>${esc(m?.name ?? e.member)}</b> <span class="pv-muted">· ${esc(e.routine)}</span> ${aiFlag(m?.name ?? e.member)}</div>
      <span class="tm-status tm-status--${esc(e.status)}">${esc(STATUS_TXT[e.status] ?? e.status)}</span>
    </div>
    <div class="tm-card__title">${esc(e.title)}</div>
    ${e.lead ? `<p class="mb-scout__text">${esc(e.lead)}</p>` : ''}
    ${e.extra ? `<p class="mb-scout__line pv-muted">${esc(e.extra)}</p>` : ''}
    ${findings}${props}
    ${e.data_note && e.kind !== 'team' ? `<p class="bf-foot pv-muted">${esc(e.data_note)}</p>` : ''}
    ${unchecked}
    ${open ? `<div class="mb-scout__foot">${open}</div>` : ''}
  </li>`;
}

/* feed = teamFeed(alle Einträge); filter = 'all' | Rollen-Schlüssel. */
function renderTeam(feed, filter) {
  const rows = filter === 'all' ? feed : feed.filter((e) => e.member === filter);
  const props = openProposals(rows, todayIso(), 14);
  const days = [];
  for (const [i, e] of rows.entries()) {
    if (i >= 60) break;
    const d = days[days.length - 1];
    if (d?.day === e.day) d.items.push(e); else days.push({ day: e.day, items: [e] });
  }
  const idx = new Map(feed.map((e, i) => [e, i]));
  const last = lastByMember(feed);
  const roster = TEAM.map((t) => `<li class="mb-scout">
      <div class="mb-scout__head"><span class="mb-scout__id">${avatar(t.key)} <b>${esc(t.name)}</b> <span class="pv-muted">· ${esc(t.role)}</span></span>
        <span class="mb-tag">${last[t.key] ? `zuletzt ${esc(shortDay(last[t.key].day))}` : 'noch nichts gespeichert'}</span></div>
      <p class="mb-scout__line">${esc(t.focus)}</p>
      <p class="mb-scout__line pv-muted">${esc(t.routines.map((r) => `${r.name} (${r.when})`).join(' · '))}</p>
    </li>`).join('');
  return `
    <header class="mb-head">
      <div class="mb-dateline">Team · ${esc(longDay(todayIso()))}</div>
      <h3 class="mb-title">Was das Team gefunden hat</h3>
      <p class="bf-summary">Alle Ergebnisse der Routinen, neueste zuerst. Vorschläge setzt erst dein Ja im Chat der jeweiligen Routine um.</p>
      ${teamFilterBar(filter)}
    </header>
    <section class="bf-section"><h3 class="bf-h">Offene Vorschläge <span class="mb-tag">14 Tage</span></h3>
      ${props.length ? `<ul class="mb-list">${props.map(proposalItem).join('')}</ul>` : '<p class="pv-muted">Keine Vorschläge in den letzten 14 Tagen.</p>'}
    </section>
    <section class="bf-section" data-toc="Verlauf"><h3 class="bf-h">Verlauf</h3>
      ${days.length ? days.map((d) => `<div class="mb-sub tm-day">${esc(longDay(d.day))}</div>
        <ul class="mb-list tm-cards">${d.items.map((e) => teamCard(e, idx.get(e))).join('')}</ul>`).join('')
    : '<p class="pv-muted">Noch keine Einträge.</p>'}
    </section>
    <section class="bf-section"><h3 class="bf-h">Teamaufstellung</h3><ul class="mb-list">${roster}</ul></section>`;
}

const KINDS = [
  { key: 'daily',   label: 'Heute',     render: (b, f, d) => renderToday(b, f, d), empty: 'Noch keine Markttag-Ampel gespeichert. Sie entsteht an US-Handelstagen um 14:45 Uhr.' },
  { key: 'preview', label: 'Woche',     render: (b, f) => renderPreview(b, f), empty: 'Noch keine Wochenvorschau gespeichert. Sie entsteht montags morgens.' },
  { key: 'watch',   label: 'Watch',     render: (b, f) => renderWatch(b, f),   empty: 'Noch kein Watchlist-Rückblick gespeichert. Er entsteht sonntags, mit Ausblick auf die neue Woche.' },
  { key: 'scout',   label: 'Scout',     render: (b, f) => (b.kind === 'scout_day' ? renderScoutDay(b, f) : renderScout(b, f)), empty: 'Noch kein Scout gespeichert. Er entsteht einmal pro Woche.' },
  { key: 'team',    label: 'Team',      render: null, empty: '' },   // eigener Verlauf über alle Einträge (renderTeam)
];
/* Einträge ohne kind sind alte Tagesbriefings. `ranking` und `rotation` liegen im selben Blob, gehören aber in den Monitor. */
const kindOf = (b) => (b?.kind === 'scout_day' ? 'scout' : b?.kind ?? 'daily');

/**
 * @param {object}   opts
 * @param {function} opts.loadBriefings    – async () => Briefing[] (neueste zuerst)
 * @param {function} opts.loadCandidates   – async () => [{id, symbol, exchange, bucket}]
 * @param {function} opts.onOpenCandidate  – (hit, ctrl) => void
 * @param {function} [opts.onShowInList]  – (hits, ctrl) => void; Scout › „In Tabelle öffnen“
 * @param {function} [opts.onGo]           – (ziel, res, ctrl) => void; Marktdaten-Kacheln
 * @param {function} [opts.loadDynamics]   – async (force) => { points, note }; Dynamik-Matrix im Reiter „Heute“
 * @param {function} [opts.loadScout]      – async () => scout-Blob { mode, reports[] }
 * @returns {object} ctrl {hide, show, close}
 */
export function renderMarketBriefingModal(opts = {}) {
  const existing = document.getElementById('mb-modal-overlay');
  if (existing) { existing.style.display = ''; return null; }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'mb-modal-overlay';
  overlay.innerHTML = `
    <div class="modal briefing-modal" role="dialog" aria-modal="true" aria-label="Marktbriefing">
      <div class="modal-header">
        <h2>${icons.newspaper} Marktbriefing</h2>
        <div class="modal-header-actions">
          <select class="bf-pick" id="mb-pick" aria-label="Handelstag wählen"></select>
          <button class="icon-btn" id="mb-close" aria-label="Schließen">${icons.xMark}</button>
        </div>
      </div>
      <div class="tab-bar mb-tabs" role="tablist">
        ${KINDS.map((k, i) => `<button class="tab-btn${i ? '' : ' active'}" data-kind="${k.key}" role="tab" aria-selected="${!i}">${esc(k.label)}</button>`).join('')}
      </div>
      <div class="modal-body" id="mb-body">
        <p class="pv-muted"><span class="ls-loading"></span> Lade Briefing …</p>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const hidden = () => overlay.style.display === 'none';
  const ctrl = {
    hide: () => { overlay.style.display = 'none'; },
    show: () => { overlay.style.display = ''; },
    close: () => { document.removeEventListener('keydown', onKey); clearInterval(liveTick); LIVE = QUOTES = NEWS = TRENDS = null; dyn.destroy(); overlay.remove(); },
  };
  const onKey = (e) => { if (e.key === 'Escape' && !hidden()) ctrl.close(); };
  overlay.querySelector('#mb-close').addEventListener('pointerup', ctrl.close);
  overlay.addEventListener('pointerup', (e) => { if (e.target === overlay) ctrl.close(); });
  document.addEventListener('keydown', onKey);

  const body = overlay.querySelector('#mb-body');
  const pick = overlay.querySelector('#mb-pick');
  let index = { bySym: new Map(), byId: new Map() };
  let current = [];
  let liveTick = null;
  let runLive = () => {}, runQuotes = () => {}, runNews = () => {}, runTrends = () => {};
  // Dynamik: Punktebänder und Trends aus dem jüngsten gespeicherten Stand; frische Kurse nur auf Knopfdruck.
  const dyn = createDynamics({
    load: (force) => opts.loadDynamics(force),
    onShow: (hits) => opts.onShowInList?.(hits, ctrl),
    onOpen: (hit) => opts.onOpenCandidate?.(hit, ctrl),
    // Ursache: Gretas Meldung des Tages zu einem Titel des Trends oder zu seiner Branche; ohne Treffer bleibt die Zeile weg.
    cause: (t) => {
      const syms = new Set(t.list.map((p) => String(p.sym).toUpperCase())), names = [t.label, t.sub].filter(Boolean).map((v) => v.toLowerCase());
      const n = (current[0]?.note?.news ?? []).find((v) => v?.headline && ((v.symbol && syms.has(String(v.symbol).toUpperCase())) || (v.tag && names.includes(String(v.tag).toLowerCase()))));
      return n ? `News ${esc(dmShort(n.date?.slice?.(0, 10) ?? current[0].note.day))}: ${esc(n.headline)}${n.source ? ` (${esc(n.source)})` : ''}` : '';
    },
    thesis: (t) => { const b = t.sub && deskBadge(opts.getDesk?.() ?? null, t.sector, t.sub); return b ? `These ${esc(b.stance)}${b.contra ? ', Trend widerspricht' : ''}${b.day ? ` · ${dmShort(b.day)}` : ''}` : ''; },
  });

  /* Symbol (+ Börse) → Kandidat. Ohne passende Börse gewinnt der erste Treffer
     in der Reihenfolge, in der loadCandidates liefert (Watch zuerst). */
  const find = (symbol, exchange) => {
    const list = index.bySym.get(String(symbol ?? '').toUpperCase());
    if (!list?.length) return null;
    if (exchange) return list.find((c) => String(c.exchange ?? '').toUpperCase() === String(exchange).toUpperCase()) ?? list[0];
    return list[0];
  };

  // click statt pointerup: ein Wisch beim Scrollen soll kein Detail öffnen.
  let scoutView = 'day';
  let teamFilter = 'all';
  let feed = [];
  let renderTeamTab = () => {};
  let openTeamEntry = () => {};
  let scoutReports = [];
  let renderScoutTab = () => {};
  scoutZs = { map: { zoom: [], off: new Set() } };   // Zoom/Legende des Mappings je Modal frisch
  let remountScout = () => {};
  bindZoomScatter(body, {
    onZoom: (key, box) => { if (scoutZs[key]) { scoutZs[key].zoom.push(box); remountScout(); } },
    onTap: (key, id) => { const hit = index.byId.get(id); if (hit) opts.onOpenCandidate?.(hit, ctrl); },
  });
  body.addEventListener('toggle', (e) => { if (e.target.matches?.('.mt-calc')) CALC_OPEN = e.target.open; if (e.target.matches?.('[data-mt-more]') && (Number(pick.value) || 0) === 0) MORE_OPEN = e.target.open; const fk = e.target.dataset?.mtFold; if (fk) FOLDS[e.target.open ? 'add' : 'delete'](fk); }, true);
  body.addEventListener('click', async (e) => {
    if (dyn.click(e)) return;
    const tt = e.target.closest('[data-mb-title]');
    if (tt) { tt.classList.toggle('is-full'); return; }
    if (e.target.closest('[data-live-refresh]')) { runQuotes(true); runLive(true); runNews(true); runTrends(true); return; }
    const mg = e.target.closest('[data-mt-go]');
    if (mg) { opts.onGo?.(mg.dataset.mtGo, LIVE?.res ?? null, ctrl); return; }
    if (zsClick(e, scoutZs)) { remountScout(); return; }
    if (e.target.closest('[data-zs-show]')) {
      const r = current[Number(pick.value) || 0];
      if (r) opts.onShowInList?.(mapHits(r, find), ctrl);
      return;
    }
    const tf = e.target.closest('[data-team-filter]');
    if (tf) { teamFilter = tf.dataset.teamFilter; renderTeamTab(); return; }
    const to = e.target.closest('[data-team-open]');
    if (to) { openTeamEntry(Number(to.dataset.teamOpen)); return; }
    const sv = e.target.closest('[data-scout-view]');
    if (sv) { scoutView = sv.dataset.scoutView; renderScoutTab(); return; }
    const sl = e.target.closest('[data-scout-list]');
    if (sl) {
      const r = current[Number(pick.value) || 0];
      const rows = sl.dataset.scoutList === 'known' ? (r?.known ?? []) : (r?.items ?? []);
      opts.onShowInList?.(rows.map((x) => find(x.symbol, x.exchange)).filter(Boolean), ctrl);
      return;
    }
    const addDay = e.target.closest('[data-scout-day]');
    if (addDay) {
      const x = current[Number(pick.value) || 0]?.items?.[Number(addDay.dataset.scoutDay)];
      if (x) opts.onScoutAdd?.({ symbol: x.symbol, exchange: x.exchange, adapter: 'analyst-scout', thesis: `${x.firm}: ${x.trigger_label}${x.rating ? ` auf ${x.rating}` : ''}` });
      return;
    }
    const add = e.target.closest('[data-scout]');
    if (add) { opts.onScoutAdd?.(current[Number(pick.value) || 0]?.items?.[Number(add.dataset.scout)]); return; }
    const go = e.target.closest('[data-goto]');
    if (go) { body.querySelector(`#${go.dataset.goto}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const btn = e.target.closest('.mb-sym[data-id]');
    if (!btn) return;
    const hit = index.byId.get(btn.dataset.id);
    if (hit) opts.onOpenCandidate?.(hit, ctrl);
  });

  (async () => {
    let briefings = [];
    let mdDays = [];
    let picksAll = [];
    let stamps = {};
    try {
      const [market, cands, scout] = await Promise.all([
        opts.loadMarket?.() ?? (async () => ({ briefings: await opts.loadBriefings?.() ?? [] }))(),
        opts.loadCandidates?.().catch(() => []) ?? [],
        opts.loadScout?.().catch(() => null) ?? null,
      ]);
      const list = market?.briefings ?? [];
      mdDays = market?.market_day?.days ?? [];
      picksAll = Array.isArray(list) ? list.filter((b) => b?.kind === 'picks' && b.day) : [];
      scoutReports = (scout?.reports ?? []).filter((r) => r?.day).map((r) => ({ ...r, kind: 'scout_day' })).sort((a, b) => (a.day < b.day ? 1 : -1));
      briefings = Array.isArray(list)
        ? list.filter((b) => b?.day && b.kind !== 'team' && KINDS.some((k) => k.key === kindOf(b))).sort((a, b) => (a.day < b.day ? 1 : -1))
        : [];
      feed = teamFeed(Array.isArray(list) ? list : []);
      stamps = aiStamps(Array.isArray(list) ? list : []);
      for (const c of cands ?? []) {
        const k = String(c.symbol ?? '').toUpperCase();
        if (!index.bySym.has(k)) index.bySym.set(k, []);
        index.bySym.get(k).push(c);
        index.byId.set(c.id, c);
      }
    } catch (err) {
      body.innerHTML = `<p class="pv-muted">Briefing konnte nicht geladen werden: ${esc(err.message)}</p>`;
      return;
    }
    const tabs = overlay.querySelectorAll('.mb-tabs .tab-btn');
    // Neue KI-Einträge: Punkt am Reiter, bis er geöffnet wird (lib/ai-flag.js).
    tabs.forEach((t) => { if (aiIsNew(stamps, t.dataset.kind)) t.insertAdjacentHTML('beforeend', aiDot()); });
    let activeKey = 'daily';
    const scoutBar = () => (activeKey === 'scout' ? scoutModeBar(scoutView) : '');
    const mount = (i, keep = false) => {
      const top = body.scrollTop;
      DYN_DAY = activeKey === 'daily' && opts.loadDynamics ? current[0]?.day ?? null : null;
      REGIME_DAY = activeKey === 'daily' ? current[0]?.day ?? null : null;
      body.innerHTML = scoutBar() + KINDS.find((k) => k.key === kindOf(current[i])).render(current[i], find, opts.getDesk?.() ?? null);
      dyn.mount(body);
      if (activeKey !== 'daily') addToc(body);   // „Heute“ ist kurz und beginnt mit der Ampel, ohne Inhaltsverzeichnis
      body.scrollTop = keep ? top : 0;
    };
    remountScout = () => { if (activeKey === 'scout' && current.length) mount(Number(pick.value) || 0, true); };
    const showKind = (key) => {
      activeKey = key;
      tabs.forEach((t) => { const on = t.dataset.kind === key; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); if (on) t.querySelector('.ai-dot')?.remove(); });
      aiMarkSeen(stamps, key);
      if (key === 'team') {
        current = [];
        pick.hidden = true;
        body.innerHTML = renderTeam(feed, teamFilter);
        body.scrollTop = 0;
        return;
      }
      current = key === 'scout' && scoutView === 'day' ? scoutReports
        : key === 'daily' ? todayDays(briefings, mdDays, picksAll, opts.loadLive && opts.liveSession?.()?.phase ? opts.liveSession().day : null)
        : briefings.filter((b) => kindOf(b) === key);
      if (!current.length) {
        pick.hidden = true;
        const empty = key === 'scout' && scoutView === 'day'
          ? 'Noch kein Bericht des Analysten-Scouts. Er läuft alle 2 Stunden.'
          : KINDS.find((k) => k.key === key).empty;
        body.innerHTML = `${scoutBar()}<p class="pv-muted">${esc(empty)}</p>`;
        return;
      }
      pick.hidden = false;
      pick.innerHTML = current.map((b, i) => `<option value="${i}">${esc(shortDay(b.day))}</option>`).join('');
      mount(0);
    };
    renderScoutTab = () => showKind('scout');
    renderTeamTab = () => { const top = body.scrollTop; body.innerHTML = renderTeam(feed, teamFilter); body.scrollTop = top; };
    // Karte im Team-Verlauf → Reiter des Eintrags, am selben Tag.
    openTeamEntry = (i) => {
      const e = feed[i];
      if (!e?.tab) return;
      if (e.tab === 'scout') scoutView = 'week';
      showKind(e.tab);
      const at = current.indexOf(e.ref);
      if (at > 0) { pick.value = String(at); mount(at); }
    };
    pick.addEventListener('change', () => { scoutZs.map.zoom = []; mount(Number(pick.value)); runLive(); runNews(); });
    tabs.forEach((t) => t.addEventListener('click', () => { showKind(t.dataset.kind); runLive(); runQuotes(); runNews(); runTrends(); if (t.dataset.kind === 'daily') dyn.refresh(); }));

    /* Live-Ampel (seit 21.12.2026, seit 22.12.2026 auch vor der US-Eröffnung und nach Schluss): nur im Reiter „Heute“ am heutigen Tag, höchstens alle
       `liveEveryMs` (die Kosten trägt die scrape-proxy). Der Minutentakt prüft nur; gerechnet wird erst nach Ablauf. */
    const shownDay = () => (activeKey === 'daily' ? current[Number(pick.value) || 0]?.day : null);
    const remountLive = () => { if (LIVE && shownDay() === LIVE.day) mount(Number(pick.value) || 0, true); };
    runLive = async (force = false) => {
      const sess = opts.liveSession?.();
      if (!sess?.phase || !opts.loadLive || shownDay() !== sess.day) return;
      if (hidden() || document.visibilityState !== 'visible') return;
      if (LIVE?.day !== sess.day || LIVE.phase !== sess.phase) LIVE = { day: sess.day, phase: sess.phase, res: null, err: null, loading: false, at: 0 };
      if (LIVE.loading) return;
      if (!force && sess.phase === 'post' && LIVE.res) return;   // Schlusskurse ändern sich nicht mehr
      if (!force && LIVE.at && Date.now() - LIVE.at < (opts.liveEveryMs ?? 900e3) - 30e3) return;
      const run = LIVE;
      LIVE.loading = true;
      LIVE.at = Date.now();
      remountLive();
      const morning = current[Number(pick.value) || 0]?.md?.light ?? null;
      const [res] = await Promise.allSettled([opts.loadLive(LIVE.res?.light ?? morning)]);
      if (LIVE !== run) return;                // Modal geschlossen oder Phase gewechselt
      if (res.status === 'fulfilled') { LIVE.res = res.value; LIVE.err = null; } else LIVE.err = res.reason?.message ?? String(res.reason);
      LIVE.loading = false;
      remountLive();
    };
    /* Kurse der Kacheln am jüngsten Tag: drei Proxy-Runden, höchstens alle 15 min oder auf Knopfdruck. */
    runQuotes = async (force = false) => {
      if (!opts.loadQuotes || QUOTES?.loading || activeKey !== 'daily' || (Number(pick.value) || 0) !== 0 || hidden() || document.visibilityState !== 'visible') return;
      if (!force && QUOTES?.tried && Date.now() - QUOTES.tried < (opts.liveEveryMs ?? 900e3) - 30e3) return;
      const run = QUOTES = { ...(QUOTES ?? {}), loading: true, tried: Date.now(), err: null };
      const again = () => { if (overlay.isConnected && activeKey === 'daily' && current.length) mount(Number(pick.value) || 0, true); };
      if (force) again();
      try { Object.assign(run, await opts.loadQuotes(), { at: Date.now(), session: opts.liveSession?.()?.phase ?? null }); } catch (e) { run.err = e?.message ?? String(e); }
      run.loading = false;
      if (QUOTES === run) again();
    };
    /* Markt-Schlagzeilen am jüngsten Tag (seit 26.12.2026 eigener Abruf): an jedem Tag, auch ohne US-Handel, höchstens alle 15 min;
       der Knopf ⟳ lädt am Zwischenspeicher vorbei frisch. */
    runNews = async (force = false) => {
      if (!opts.loadLiveNews || NEWS?.loading || activeKey !== 'daily' || (Number(pick.value) || 0) !== 0 || hidden() || document.visibilityState !== 'visible') return;
      if (!force && NEWS?.tried && Date.now() - NEWS.tried < (opts.liveEveryMs ?? 900e3) - 30e3) return;
      const run = NEWS = { ...(NEWS ?? {}), loading: true, tried: Date.now(), err: null };
      const again = () => { if (overlay.isConnected && activeKey === 'daily' && current.length && (Number(pick.value) || 0) === 0) mount(0, true); };
      if (force) again();
      try { run.items = (await opts.loadLiveNews({ force })) ?? []; run.at = Date.now(); } catch (e) { run.err = e?.message ?? String(e); }
      run.loading = false;
      if (NEWS === run) again();
    };
    /* Marktregime: ein Abruf für alle sieben Indizes, zwischengespeichert in app.js (3 h). */
    runTrends = async (force = false) => {
      if (!opts.loadTrends || TRENDS?.loading || activeKey !== 'daily' || hidden() || (TRENDS?.idx && !force) || (!force && TRENDS?.tried && Date.now() - TRENDS.tried < 300e3)) return;
      const run = TRENDS = { ...(TRENDS ?? {}), loading: true, tried: Date.now(), err: null };
      try { run.idx = await opts.loadTrends({ force }); } catch (e) { run.err = e?.message ?? String(e); }
      run.loading = false;
      if (TRENDS === run && overlay.isConnected && activeKey === 'daily' && current.length) mount(Number(pick.value) || 0, true);
    };
    liveTick = setInterval(() => { runNews(); runTrends(); runLive(); runQuotes(); if (dyn.isOpen && !hidden() && document.visibilityState === 'visible') dyn.refresh(); }, 60e3);
    opts.loadRegime?.().then((fresh) => { if (fresh && activeKey === 'daily' && current.length && overlay.isConnected) mount(Number(pick.value) || 0, true); }).catch(() => {});
    showKind(opts.kind && KINDS.some((k) => k.key === opts.kind) ? opts.kind : 'daily');
    runLive();
    runQuotes();
    runNews();
    runTrends();
    if (activeKey === 'daily') dyn.refresh();
  })();

  return ctrl;
}
