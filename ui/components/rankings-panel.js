/**
 * Reiter „Rankings“ im Monitor. Seit Nov. 2026 eine durchgehende Seite ohne
 * Unterreiter: oben die fünf technischen Listen, live aus den geladenen Daten
 * gerechnet (`liveRankingsHtml`, ohne KI, Logik in lib/rankings-filter.js),
 * darunter einklappbar das KI-Wochenranking vom Sonntag (`weeklyRankingsHtml`,
 * Eintrag `ranking` aus dem market-Blob). Der Monitor-Reiter „Rotation“ zeigt den
 * Tagesbericht der Auto-Rotation (`rotationTabHtml`, `auto_rotation` im market-Blob).
 *
 * Reine Darstellung: bekommt die neuesten Einträge `ranking` und `rotation` aus
 * dem market-Blob und liefert HTML. Tippen auf ein Symbol wertet dashboard-modal
 * über `data-rk-id` aus.
 */

import { icons } from '../lib/icons.js?v=20261103f';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const dayLabel = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : '');
const fmtScore = (v) => (v == null ? '–' : Math.round(v));

export const RANK_SEGS = [
  { key: 'momentum', label: 'Momentum' },
  { key: 'solid',    label: 'Solide' },
  { key: 'growth',   label: 'Wachstum' },
  { key: 'pullback', label: 'Rücksetzer' },
  { key: 'breakout', label: 'Ausbruch' },
  { key: 'rotation', label: 'Rotation' },
];

const LIST_LABEL = Object.fromEntries(RANK_SEGS.map((s) => [s.key, s.label]));

function moveHtml(it, hasPrev) {
  if (!hasPrev) return '';
  if (it.prev_rank == null) return '<span class="rk-move rk-move--new">neu</span>';
  const d = it.prev_rank - it.rank;
  if (!d) return '<span class="rk-move">=</span>';
  return `<span class="rk-move ${d > 0 ? 'pos' : 'neg'}">${d > 0 ? icons.arrowUp : icons.arrowDown}${Math.abs(d)}</span>`;
}

function rowHtml(it, find, hasPrev) {
  const hit = find(it.symbol, it.exchange);
  const others = (it.lists ?? []).filter((k) => k !== it.list).map((k) => LIST_LABEL[k]).filter(Boolean);
  const head = `
    <span class="rk-rank">${esc(it.rank)}</span>
    <span class="rk-id">
      <span class="rk-sym">${esc(it.symbol)}${it.eye ? `<span class="rk-eye" title="Mit dem Auge markiert">${icons.eye}</span>` : ''}</span>
      <span class="rk-name">${esc(it.name ?? '')}</span>
    </span>
    <span class="rk-val">${moveHtml(it, hasPrev)}<span class="rk-score" title="Filter-Score 0–100">${esc(fmtScore(it.score))}</span></span>`;
  const note = it.note ? `<p class="rk-note">${esc(it.note)}</p>` : '';
  const tags = others.length ? `<p class="rk-tags">${it.list ? 'auch in' : 'besteht'} ${esc(others.join(' · '))}</p>` : '';
  return hit
    ? `<button type="button" class="rk-row" data-rk-id="${esc(hit.id)}"><span class="rk-head">${head}</span>${note}${tags}</button>`
    : `<div class="rk-row rk-row--off"><span class="rk-head">${head}</span>${note}${tags}</div>`;
}

function listHtml(list, key, find, hasPrev) {
  const items = (list?.items ?? []).map((it) => ({ ...it, list: key }));
  if (!items.length) return '<p class="dash-muted">Diese Woche ist kein Titel in der Liste.</p>';
  return `${list.question ? `<p class="rk-question">${esc(list.question)}</p>` : ''}
    <div class="rk-list">${items.map((it) => rowHtml(it, find, hasPrev)).join('')}</div>`;
}

/* ── Reiter „Rotation“: Bericht der Auto-Rotation (Version 6, seit 25.12.2026) ─
   Kein KI-Text. Der Bericht entsteht im Lauf (tools/auto-rotation/run.mjs) und liegt im
   market-Blob unter `auto_rotation.reports` (neueste zuerst). Im Probelauf zeigt er, was
   verschoben würde; scharf, was verschoben wurde. Berichte älterer Regeln zeigt der Reiter
   nicht mehr. Darunter der Papierkorb (Blob `trash`, erst beim Aufklappen geladen). */
const BUCKET_NAME = { watch: 'Watchlist', archive: 'Archiv', inbox: 'Inbox', export: 'Export' };
const SLOT_NAME = { both: 'Beides', momentum: 'Momentum', substance: 'Substanz' };
const n0 = (v) => (v == null ? '–' : String(Math.round(v)));
const runLabel = (r) => {
  const d = new Date(r.at);
  return `${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr${r.trigger === 'manual' ? ' · von Hand gestartet' : ''}`;
};

function autoRowHtml(it, find, badge) {
  const hit = find(it.symbol, it.exchange);
  const head = `
    <span class="rk-rank">${esc(badge ?? '')}</span>
    <span class="rk-id">
      <span class="rk-sym">${esc(it.symbol)}</span>
      <span class="rk-name">${esc(it.name ?? '')}</span>
    </span>
    <span class="rk-val"><span class="rk-score" title="Score und Substanz, je 0–100">${esc(n0(it.score))} · ${esc(n0(it.sub))}</span></span>`;
  const origin = it.from && it.from !== 'watch' ? `aus ${BUCKET_NAME[it.from] ?? it.from}` : '';
  const text = [it.why, origin].filter(Boolean).join(' · ');
  const note = text ? `<p class="rk-note">${esc(text)}</p>` : '';
  return hit
    ? `<button type="button" class="rk-row" data-rk-id="${esc(hit.id)}"><span class="rk-head">${head}</span>${note}</button>`
    : `<div class="rk-row rk-row--off"><span class="rk-head">${head}</span>${note}</div>`;
}

const autoCard = (title, body) => `<section class="dash-card">
    <header class="dash-card__head"><h3>${esc(title)}</h3></header>
    <div class="dash-card__body">${body}</div>
  </section>`;
const autoFold = (title, body, attrs = '') => `<details class="dash-card rk-weekly"${attrs}>
    <summary class="dash-card__head"><h3>${esc(title)}</h3></summary>
    <div class="dash-card__body">${body}</div>
  </details>`;
const autoList = (items, find, badge = () => '') => `<div class="rk-list">${items.map((it) => autoRowHtml(it, find, badge(it))).join('')}</div>`;

/* ── Änderungsprotokoll: jede automatische Änderung eine Zeile, filterbar nach Art, je Lauf oder über alle Läufe ── */
const LOG_KINDS = [['watch', 'Watchlist'], ['archive', 'Archiv'], ['eye', 'Auge'], ['trash', 'Papierkorb'], ['grave', 'Friedhof'], ['back', 'Zurückgeholt']];
const LOG_PAGE = 40;
/** Bericht → flache Liste [{kind, tone, way, symbol, exchange, name, score, sub, why, dry, at}]. */
export function rotationChanges(r) {
  const from = (it) => BUCKET_NAME[it.from] ?? '–';
  const out = [];
  const add = (kind, tone, list, way, why = (it) => it.why ?? '') => (list ?? []).forEach((it) => out.push({ kind, tone, way: way(it), why: why(it), symbol: it.symbol, exchange: it.exchange, name: it.name, score: it.score, sub: it.sub, at: r.at, dry: r.mode !== 'live' }));
  add('watch', 'pos', r.enter, (it) => `${from(it)} → Watchlist`, (it) => `${SLOT_NAME[it.slot] ?? ''}, Rang ${it.rank ?? '–'}`);
  add('watch', 'pos', r.pulled, (it) => `${from(it)} → Watchlist`);
  add('archive', 'neg', r.leave, () => 'Watchlist → Archiv', (it) => (/^Score/.test(it.why ?? '') ? 'kein Platz mehr unter den Besten' : it.why));
  add('archive', 'mut', r.inbox?.archived_items, () => 'Inbox → Archiv', () => 'Prüfung bestanden');
  add('eye', 'pos', r.eyes?.on, () => 'Auge gesetzt', () => 'freier Platz, unter den Besten der Watchlist');
  add('eye', 'neg', r.eyes?.off, () => 'Auge entfernt', () => 'nicht mehr unter den Besten oder Platz von Hand belegt');
  add('trash', 'neg', r.trash?.hard, (it) => `${from(it)} → Papierkorb`, (it) => `${it.why}${it.blocked ? ' · dauerhaft gesperrt' : ''}`);
  add('trash', 'neg', r.trash?.cap, (it) => `${from(it)} → Papierkorb`, () => 'Obergrenze erreicht, schwächster Titel');
  add('grave', 'mut', r.buried_items, () => 'Papierkorb → Friedhof', (it) => it.why ?? '');
  return out;
}
/** Läufe des Rückhol-Scans (`auto_rotation.restores`) → Protokollzeilen mit Grund und Werten beim Aussortieren. */
export function restoreChanges(restores) {
  const why = (it) => {
    const s = it.surge, strong = it.score >= 67 && it.sub >= 67;
    const reason = s ? `+${String(s.pct).replace('.', ',')} % ${s.label === 'Monat' ? 'im Monat' : 'in der Woche'}` : strong ? 'Score und Substanz stark' : it.score >= (it.sub ?? 0) ? 'Score sehr stark' : 'Substanz sehr stark';
    return it.was ? `${reason} · vorher ${n0(it.was.score)} · ${n0(it.was.sub)}` : reason;
  };
  return (restores ?? []).flatMap((run) => [['trash', 'Aus dem Papierkorb'], ['grave', 'Friedhof → Inbox']].flatMap(([src, way]) =>
    (run[src]?.back ?? []).map((it) => ({ kind: 'back', tone: 'pos', way, why: why(it), symbol: it.symbol, exchange: it.exchange, name: it.name, score: it.score, sub: it.sub, at: run.at, dry: false }))));
}
const shortDay = (at) => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
function restoreNote(restores) {
  const last = restores?.[0];
  if (!last) return 'Noch keine Prüfung gelaufen. Der Papierkorb ist jeden Sonntag früh dran, der Friedhof einmal im Monat.';
  const part = (x, label) => (x ? `${label} ${x.checked} geprüft, ${x.back?.length ?? 0} zurück` : '');
  return `Letzte Prüfung ${shortDay(last.at)}: ${[part(last.trash, 'Papierkorb'), part(last.grave, 'Friedhof')].filter(Boolean).join(' · ')}.`;
}
function logHtml(reports, r, { all, kind, max }, find, restores) {
  const src = all ? reports.filter((x) => x.mode === 'live') : [r];
  // Zurückgeholtes gehört zu eigenen Läufen: Der Filter zeigt immer alle, in „Alle“ zählt es nur über alle Läufe mit.
  const back = restoreChanges(restores), own = src.flatMap(rotationChanges);
  const items = all ? [...own, ...back].sort((a, b) => String(b.at).localeCompare(String(a.at))) : own;
  const shown = kind === 'back' ? back : kind ? items.filter((x) => x.kind === kind) : items;
  const chip = (attr, on, label) => `<button type="button" class="chip-btn${on ? ' is-active' : ''}" ${attr} aria-pressed="${on}">${label}</button>`;
  const row = (x) => {
    const hit = find(x.symbol, x.exchange);
    const tag = hit ? 'button' : 'div';
    return `<${tag}${hit ? ` type="button" data-rk-id="${esc(hit.id)}"` : ''} class="rl-row rl-row--${x.tone}" title="${esc(x.name ?? '')}">
      <b class="rl-sym">${esc(x.symbol)}</b><span class="rl-way">${esc(x.way)}</span>
      <span class="rl-val">${x.score == null && x.sub == null ? '' : `${esc(n0(x.score))} · ${esc(n0(x.sub))}`}</span>
      <span class="rl-why">${all || x.kind === 'back' ? `${esc(shortDay(x.at))} · ` : ''}${esc(x.why)}</span></${tag}>`;
  };
  const count = (k) => (k === 'back' ? back.length : items.filter((x) => x.kind === k).length);
  return `<section class="dash-card"><header class="dash-card__head"><h3>${!all && r.mode !== 'live' ? 'Was sich ändern würde' : 'Automatische Änderungen'}</h3>
      <span class="rk-stand">Score · Substanz</span></header>
    <div class="dash-card__body">
      <div class="rk-days" role="group" aria-label="Zeitraum">${chip('data-rl-all="0"', !all, 'Dieser Lauf')}${chip('data-rl-all="1"', all, 'Alle Läufe')}</div>
      <div class="rk-days" role="group" aria-label="Art der Änderung">${chip('data-rl-kind=""', !kind, `Alle ${items.length}`)}${LOG_KINDS.filter(([k]) => count(k) || kind === k || k === 'back').map(([k, l]) => chip(`data-rl-kind="${k}"`, kind === k, `${l} ${count(k)}`)).join('')}</div>
      ${kind === 'back' ? `<p class="rk-tags">${esc(restoreNote(restores))}</p>` : ''}
      ${shown.length ? `<div class="rl-list">${shown.slice(0, max).map(row).join('')}</div>` : `<p class="dash-muted">${kind === 'back' ? 'Noch nichts zurückgeholt.' : 'Keine Änderung.'}</p>`}
      ${shown.length > max ? `<button type="button" class="btn btn-sm btn-secondary" data-rl-more>Weitere ${Math.min(LOG_PAGE, shown.length - max)} von ${shown.length - max} zeigen</button>` : ''}
    </div></section>`;
}
export const LOG_START = { all: false, kind: '', max: LOG_PAGE };
/** Klick im Protokoll → true, wenn neu gezeichnet werden muss. */
export function rotationLogClick(e, st) {
  const a = e.target.closest('[data-rl-all]'), k = e.target.closest('[data-rl-kind]');
  if (a) Object.assign(st, { all: a.dataset.rlAll === '1', kind: '', max: LOG_PAGE });
  else if (k) Object.assign(st, { kind: k.dataset.rlKind, max: LOG_PAGE });
  else if (e.target.closest('[data-rl-more]')) st.max += LOG_PAGE;
  else return false;
  return true;
}

/* Papierkorb: trash = { items } | { loading } | { err } | null */
function trashHtml(trash, open, days) {
  let body = '<p class="dash-muted"><span class="ls-loading"></span> Lade Papierkorb …</p>';
  const items = trash?.items;
  if (trash?.err) body = `<p class="dash-muted">Papierkorb konnte nicht geladen werden: ${esc(trash.err)}</p>`;
  else if (items && !items.length) body = '<p class="dash-muted">Der Papierkorb ist leer.</p>';
  else if (items) {
    const left = (c) => Math.max(0, Math.ceil(days - (Date.now() - Date.parse(c._trash?.at ?? 0)) / 864e5));
    const max = trash.all ? items.length : 40;
    body = `<p class="rk-tags">Nach ${days} Tagen kommt ein Titel auf den Friedhof. Sonntags holt die App starke Titel von selbst zurück. Zurückgeholte Titel löscht die Rotation 30 Tage lang nicht wegen der Obergrenze.</p>
      <div class="rk-list">${items.slice(0, max).map((c) => `<div class="rk-row rk-row--off"><span class="rk-head">
        <span class="rk-id"><span class="rk-sym">${esc(c.symbol)}</span><span class="rk-name">${esc(c.name ?? c.tv_data?.description ?? '')}</span></span>
        <button type="button" class="btn btn-sm btn-secondary" data-trash-back="${esc(c.id)}">Zurückholen</button></span>
        <p class="rk-note">${esc(c._trash?.reason ?? '')} · noch ${left(c)} ${left(c) === 1 ? 'Tag' : 'Tage'}</p></div>`).join('')}</div>
      ${items.length > max ? `<button type="button" class="btn btn-sm btn-secondary" data-trash-all>Alle ${items.length} zeigen</button>` : ''}`;
  }
  return autoFold(`Papierkorb${items ? ` (${items.length})` : ''}`, body, ` data-rot-trash${open ? ' open' : ''}`);
}

/* Friedhof: grave = { items } | { loading } | { err } | null; items aus lib/graveyard.js (`graveList`) */
function graveHtml(grave, open) {
  let body = '<p class="dash-muted"><span class="ls-loading"></span> Lade Friedhof …</p>';
  const items = grave?.items;
  if (grave?.err) body = `<p class="dash-muted">Friedhof konnte nicht geladen werden: ${esc(grave.err)}</p>`;
  else if (items && !items.length) body = '<p class="dash-muted">Der Friedhof ist leer.</p>';
  else if (items) {
    const max = grave.all ? items.length : 40;
    body = `<p class="rk-tags">Hier liegen nur noch Name, Werte und Grund. Einmal im Monat holt die App starke Titel von selbst zurück. Zurückgeholte Titel landen ohne frühere Notizen in der Inbox.</p>
      <div class="rk-list">${items.slice(0, max).map((g) => `<div class="rk-row rk-row--off"><span class="rk-head">
        <span class="rk-id"><span class="rk-sym">${esc(g.symbol)}</span><span class="rk-name">${esc(g.name ?? '')}</span></span>
        <button type="button" class="btn btn-sm btn-secondary" data-grave-back="${esc(g.key)}">Zurückholen</button></span>
        <p class="rk-note">${g.at ? `${esc(shortDay(g.at))} · ` : ''}${esc(g.reason ?? '')}${g.blocked ? ' · dauerhaft gesperrt' : ''}</p></div>`).join('')}</div>
      ${items.length > max ? `<button type="button" class="btn btn-sm btn-secondary" data-grave-all>Alle ${items.length} zeigen</button>` : ''}`;
  }
  return autoFold(`Friedhof${items ? ` (${items.length})` : ''}`, body, ` data-rot-grave${open ? ' open' : ''}`);
}

export function rotationTabHtml({ auto, find, day = null, running = false, trash = null, trashOpen = false, grave = null, graveOpen = false, log = LOG_START } = {}) {
  find ??= () => null;
  const reports = (auto?.reports ?? []).filter((r) => (r.rules?.version ?? 0) >= 6);
  const mode = auto?.mode === 'live' ? 'live' : 'dry';
  const seg = (m, label) => `<button type="button" class="seg-btn${mode === m ? ' seg-btn--active' : ''}" data-rot-mode="${m}" aria-pressed="${mode === m}">${label}</button>`;
  const modeBar = `<div class="rk-mode" role="group" aria-label="Modus der Auto-Rotation">
      ${seg('dry', 'Probelauf')}${seg('live', 'Scharf')}
      <button type="button" class="btn btn-sm btn-primary" data-rot-now${running ? ' disabled' : ''}>${running ? '<span class="ls-loading"></span> Läuft …' : 'Jetzt rotieren'}</button>
      <span class="rk-stand">${mode === 'live' ? 'Der nächste Lauf verschiebt.' : 'Der nächste Lauf verschiebt nichts.'} Läuft werktags nach US-Schluss.</span>
    </div>`;
  const bin = trashHtml(trash, trashOpen, reports[0]?.rules?.trashDays ?? 14) + graveHtml(grave, graveOpen);
  if (!reports.length) return `${modeBar}<p class="dash-muted">Noch kein Lauf mit den neuen Regeln (Score und Substanz).</p>${bin}`;

  const r = reports.find((x) => x.at === day) ?? reports[0];
  const dry = r.mode !== 'live';
  const chip = (x) => {
    const d = new Date(x.at), twin = reports.some((y) => y !== x && y.day === x.day);
    return `${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}${twin ? ` ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : ''}`;
  };
  const days = reports.length > 1 ? `<div class="rk-days" role="group" aria-label="Lauf wählen">${reports.slice(0, 10).map((x) =>
    `<button type="button" class="chip-btn${x === r ? ' is-active' : ''}" data-rot-day="${esc(x.at)}">${esc(chip(x))}</button>`).join('')}</div>` : '';

  const u = r.universe ?? {}, pr = r.protected ?? {}, d = r.data ?? {}, a = r.after ?? {}, cap = r.rules.caps, m = r.moved ?? {}, s = r.slots ?? {};
  const eyes = r.eyes ?? {}, tr = r.trash ?? { hard: [], cap: [] }, ib = r.inbox ?? {};
  const over = (v, max) => (v > max ? ` <b class="neg">${v - max} über der Grenze</b>` : '');
  const status = dry ? 'Probelauf: Es wurde nichts verschoben.'
    : `${r.errors?.length ? 'Scharf, mit Fehlern (siehe unten)' : 'Scharf'}: ${m.in ?? 0} neu in der Watchlist, ${m.out ?? 0} ins Archiv, ${m.trashed ?? 0} in den Papierkorb${m.buried ? `, ${m.buried} auf den Friedhof` : ''}.`;
  const facts = `
    <p class="rk-tags"><b>App:</b> ${esc(a.total)} von höchstens ${cap.total} Titeln (vorher ${esc(u.before)})${over(a.total, cap.total)}</p>
    <p class="rk-tags"><b>Watchlist:</b> ${esc(a.watch)} von höchstens ${cap.watch} (${SLOTS.map((g) => `${s[g] ?? 0} ${SLOT_NAME[g]}`).join(' · ')} · ${esc(pr.count ?? 0)} geschützt${a.etf_watch ? ` · ${a.etf_watch} ETF` : ''}${r.kept_no_data?.length ? ` · ${r.kept_no_data.length} ohne Daten` : ''})${over(a.watch, cap.watch)}</p>
    <p class="rk-tags"><b>Auge:</b> ${esc(a.eye)} von höchstens ${cap.eye} (${esc(eyes.manual ?? 0)} von Hand · ${esc(eyes.auto ?? 0)} automatisch)${over(a.eye, cap.eye)}${(eyes.manual ?? 0) >= cap.eye ? ` · Automatik füllt erst, wenn weniger als ${cap.eye} von Hand gesetzt sind` : ''}</p>
    <p class="rk-tags"><b>Geschützt:</b> ${esc(pr.star ?? 0)} Stern · ${esc(pr.eye ?? 0)} Auge von Hand · ${esc(pr.alarm ?? 0)} mit Alarm</p>
    <p class="rk-tags"><b>Inbox:</b> ${esc(ib.checked ?? 0)} geprüft · ${esc(ib.archived ?? 0)} ins Archiv · ${esc(ib.waiting?.length ?? 0)} warten auf Daten</p>
    <p class="rk-tags"><b>Daten:</b> TradingView ${esc(d.tv ?? '–')}/${esc(d.tv_total ?? '–')} · LS ${esc(d.ls_checked ?? '–')} geprüft, ${esc(d.ls_missing?.length ?? 0)} ohne Kurs</p>`;

  const sel = r.selection ?? [];
  const cat = (label, items) => (items.length ? autoFold(`${label} (${items.length})`, autoList(items, find)) : '');
  const parts = [
    cat('Ausgeschlossener Sub-Sektor, aber geschützt', tr.excluded_protected ?? []),
    cat('Wartet in der Inbox', ib.waiting ?? []),
  ];
  if (r.errors?.length) parts.push(autoCard('Fehler im Lauf', r.errors.map((e) => `<p class="rk-tags"><b class="neg">${esc(e)}</b></p>`).join('')));
  if (sel.length) {
    parts.push(autoFold(`Auswahl nach diesem Lauf (${sel.length})`, SLOTS.map((g) => {
      const list = sel.filter((x) => x.slot === g).map((x) => ({ ...x, why: x.new ? 'neu' : '' }));
      return list.length ? `<p class="rk-question">${SLOT_NAME[g]} (${list.length})</p>${autoList(list, find, (it) => it.rank ?? '')}` : '';
    }).join('')));
  }
  return `${modeBar}${days}
    <p class="rk-stand">Lauf vom ${esc(runLabel(r))}</p>
    <p class="rk-lead">${esc(status)}</p>
    ${autoCard('Überblick', facts)}
    ${logHtml(reports, r, log, find, auto?.restores)}
    ${parts.filter(Boolean).join('\n')}
    ${bin}`;
}
const SLOTS = ['both', 'momentum', 'substance'];

/* ── Technisches Ranking (live, ohne KI) ─────────────────────────────────── */

const fmtP = (v) => (v == null ? '–' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')} %`);
const KEY_METRIC = {
  momentum: (m) => `3M ${fmtP(m.perf_3m)}`,
  solid:    (m) => (m.health != null ? `Health ${Math.round(m.health)}` : `ROE ${fmtP(m.roe)}`),
  growth:   (m) => `Umsatz ${fmtP(m.rev_growth)}`,
  pullback: (m) => `52W-Hoch ${fmtP(m.high_dist != null ? -m.high_dist : null)}`,
  breakout: (m) => `Widerstand ${fmtP(m.res_dist)}`,
};

function liveRowHtml(it, key) {
  const m = it.m;
  const others = (it.lists ?? []).filter((k) => k !== key).map((k) => LIST_LABEL[k]).filter(Boolean);
  const bias = m.bias != null ? `<span class="${m.bias > 0 ? 'pos' : m.bias < 0 ? 'neg' : ''}">Bias ${m.bias > 0 ? '+' : ''}${m.bias}</span>` : '';
  const facts = [bias, esc(KEY_METRIC[key](m)), m.rsi != null ? `RSI ${Math.round(m.rsi)}` : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="rk-row" data-rk-live="${esc(it.c.id)}">
    <span class="rk-head">
      <span class="rk-rank">${it.rank}</span>
      <span class="rk-id">
        <span class="rk-sym">${esc(m.symbol)}${m.eye ? `<span class="rk-eye" title="Mit dem Auge markiert">${icons.eye}</span>` : ''}</span>
        <span class="rk-name">${esc(m.name ?? '')}</span>
      </span>
      <span class="rk-val"><span class="rk-score" title="Filter-Score 0–100 (Perzentile über alle geladenen Titel)">${esc(fmtScore(it.score))}</span></span>
    </span>
    <p class="rk-tags">${facts}${others.length ? ` · auch in ${esc(others.join(', '))}` : ''}</p>
  </button>`;
}

/** Zeile der Monitor-Ranglisten (lib/monitor-rankings.js): Score · Substanz · TW, dazu die übrigen Listen des Titels. */
function monitorRowHtml(it, key, labels) {
  const { c, m } = it, v = (x) => (x == null ? '—' : Math.round(x));
  const others = (it.lists ?? []).filter((k) => k !== key).map((k) => labels[k]);
  return `<button type="button" class="rk-row" data-rk-live="${esc(c.id)}">
    <span class="rk-head"><span class="rk-rank">${it.rank}</span>
      <span class="rk-id"><span class="rk-sym">${esc(c.symbol)}${c.watch_flag ? `<span class="rk-eye" title="Mit dem Auge markiert">${icons.eye}</span>` : ''}</span><span class="rk-name">${esc(c.name ?? '')}</span></span>
      <span class="rk-val"><span class="rk-score">${v(it.score)}</span></span></span>
    <p class="rk-tags">Score ${v(m.score)} · Substanz ${v(m.sub)} · TW ${v(m.tw)}${others.length ? ` · auch in ${esc(others.join(', '))}` : ''}</p></button>`;
}
export function monitorListHtml(l, labels) {
  return `<p class="rk-question">${esc(l.question)}</p>${l.items.length ? `<div class="rk-list">${l.items.map((it) => monitorRowHtml(it, l.key, labels)).join('')}</div>` : '<p class="dash-muted">Zurzeit kein Titel.</p>'}`;
}

/** Eine Live-Liste (Frage + Zeilen) – auch einzeln im Markt-Dashboard des Monitors. */
export function liveListHtml(l) {
  return `<p class="rk-question">${esc(l.question)}</p>
      ${l.items.length ? `<div class="rk-list">${l.items.map((it) => liveRowHtml(it, l.key)).join('')}</div>`
        : '<p class="dash-muted">Kein Titel besteht den Filter.</p>'}`;
}

/**
 * @param {{pool:number, lists:Array}} live  Ergebnis von liveRankings()
 * @param {string} scope                     Anzeigename des Pools („Watchlist", „Inbox" …)
 */
export function liveRankingsHtml(live, scope) {
  if (!live?.pool) return '<p class="dash-muted">Keine Titel mit TV-Daten – erst TV-Daten laden.</p>';
  const cards = live.lists.map((l) => `<section class="dash-card">
    <header class="dash-card__head"><h3>${esc(LIST_LABEL[l.key] ?? l.label)}</h3><span class="rk-stand">${l.passed} im Filter</span></header>
    <div class="dash-card__body">
      ${liveListHtml(l)}
    </div>
  </section>`).join('');
  return `<p class="rk-stand">Technisch · live aus den aktuellen Daten · ${esc(scope)} (${live.pool} Titel) · ohne KI</p>${cards}`;
}

/* ── KI-Wochenranking (Sonntag), alle Listen untereinander ────────────────── */

export function weeklyRankingsHtml({ ranking, find } = {}) {
  if (!ranking) return '<p class="dash-muted">Noch kein KI-Wochenranking gespeichert. Es entsteht sonntags.</p>';
  const lists = ranking ? RANK_SEGS.filter((sg) => sg.key !== 'rotation').map((sg) => `<section class="dash-card">
    <header class="dash-card__head"><h3>${esc(sg.label)}</h3></header>
    <div class="dash-card__body">${listHtml(ranking.lists?.[sg.key], sg.key, find, !!ranking.has_prev)}</div>
  </section>`).join('') : '';
  return `${ranking ? `<p class="rk-stand">Stand ${esc(dayLabel(ranking.day))} · nur Watchlist</p>
    ${ranking.lead ? `<p class="rk-lead">${esc(ranking.lead)}</p>` : ''}` : ''}
    ${lists}`;
}
