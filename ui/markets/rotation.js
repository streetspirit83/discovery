/**
 * rotation.js — Sektor-Rotation for the Markets sub-page.
 *
 * Works purely from the current multi-timeframe sector aggregates (1W/1M/3M/6M,
 * cap-weighted) — there is no historical sector series, so instead of a classic
 * RRG tail we build a *horizon trail*: every window is converted to a monthly
 * rate and expressed as excess vs. the cap-weighted benchmark of the current
 * selection; sliding window pairs then form a path per sector
 *
 *   P1 = (excess 6M, excess 3M) → P2 = (excess 3M, excess 1M) → P3 = (excess 1M, excess 1W)
 *
 * with X = longer-term relative strength and Y = shorter-term relative
 * momentum. The head (P3) sits in one of the four classic RRG quadrants
 * (Leading / Weakening / Lagging / Improving); the trail shows the rotation
 * direction from day one.
 *
 * Three views: quadrant chart, rank bump chart (6M→3M→1M→1W), and the
 * "Harte Brüche" list ranking long-vs-short-horizon rank divergences.
 */

// Window key → length in months (1W ≈ 12/52 months).
const WINDOWS = [
  { key: 'ph', label: '6M', months: 6 },
  { key: 'pq', label: '3M', months: 3 },
  { key: 'pm', label: '1M', months: 1 },
  { key: 'pw', label: '1W', months: 12 / 52 },
];

const QUAD_META = {
  leading:   { label: 'Leading',   color: 'var(--pos)' },
  weakening: { label: 'Weakening', color: '#d97706' },
  lagging:   { label: 'Lagging',   color: 'var(--neg)' },
  improving: { label: 'Improving', color: 'var(--accent)' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const monthlyRate = (pct, months) => (Math.pow(1 + pct / 100, 1 / months) - 1) * 100;

const fmtPct = (v) => (v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(1) + '%');
function heatCls(v) {
  if (v == null) return 'h0';
  if (v > 10)  return 'h3';
  if (v > 5)   return 'h2';
  if (v > 0)   return 'h1';
  if (v > -5)  return 'n1';
  if (v > -10) return 'n2';
  return 'n3';
}

/* ── Model ──────────────────────────────────────────────────────────────────
 * aggs: [{ sector, n, mcap, pw, pm, pq, ph }] (cap-weighted sector perf, %).
 * Returns { sectors, bench, skipped } where each sector carries the excess
 * monthly rates (pp/month), the trail points, quadrant, per-window ranks and
 * the break score (rankLong − rankShort; positive = "dreht auf").
 */
export function computeRotationModel(aggs) {
  const rows = (aggs ?? []).filter((a) =>
    a.pw != null && a.pm != null && a.pq != null && a.ph != null && (a.mcap ?? 0) > 0);
  const skipped = (aggs?.length ?? 0) - rows.length;
  if (rows.length < 2) return { sectors: [], bench: null, skipped };

  const totalMcap = rows.reduce((s, a) => s + a.mcap, 0);
  const bench = {};
  for (const w of WINDOWS) {
    bench[w.key] = rows.reduce((s, a) => s + a[w.key] * a.mcap, 0) / totalMcap;
  }

  const sectors = rows.map((a) => {
    const ex = {};
    for (const w of WINDOWS) ex[w.key] = monthlyRate(a[w.key], w.months) - monthlyRate(bench[w.key], w.months);
    const points = [[ex.ph, ex.pq], [ex.pq, ex.pm], [ex.pm, ex.pw]];
    const [hx, hy] = points[2];
    const quad = hx >= 0 ? (hy >= 0 ? 'leading' : 'weakening') : (hy >= 0 ? 'improving' : 'lagging');
    return {
      sector: a.sector, n: a.n, mcap: a.mcap,
      perf: { pw: a.pw, pm: a.pm, pq: a.pq, ph: a.ph },
      ex, points, quad,
      long: (ex.ph + ex.pq) / 2, short: (ex.pm + ex.pw) / 2,
    };
  });

  // Ranks: per window (for the bump chart) and long/short horizon (break score).
  const rankMap = (key) => new Map(
    [...sectors].sort((x, y) => y[key] - x[key]).map((s, i) => [s.sector, i + 1]));
  const perWin = {};
  for (const w of WINDOWS) {
    const m = new Map([...sectors].sort((x, y) => y.ex[w.key] - x.ex[w.key]).map((s, i) => [s.sector, i + 1]));
    perWin[w.key] = m;
  }
  const rl = rankMap('long'), rs = rankMap('short');
  for (const s of sectors) {
    s.rank = Object.fromEntries(WINDOWS.map((w) => [w.key, perWin[w.key].get(s.sector)]));
    s.rankLong = rl.get(s.sector);
    s.rankShort = rs.get(s.sector);
    s.breakScore = s.rankLong - s.rankShort;
  }
  return { sectors, bench, skipped };
}

/* ── Stage 2: per-day snapshots in localStorage → real history tails ────────
 * Every rotation render upserts today's sector aggregates (per market filter).
 * Older days are replayed as head points (excess 1M vs 1W, each day against
 * its own cap-weighted benchmark) and drawn as a dotted tail behind the live
 * head — over time the horizon trail grows a true day-over-day RRG tail. */

const SNAP_KEY = 'discovery_rotation_snaps_v1';
const SNAP_DAYS = 45;   // days kept per filter
const TAIL_DAYS = 10;   // previous days drawn in the quadrant

function loadSnaps() {
  try { return JSON.parse(localStorage.getItem(SNAP_KEY)) ?? {}; } catch { return {}; }
}

export function upsertRotationSnapshot(filterKey, aggs) {
  const day = new Date().toISOString().slice(0, 10);
  const sectors = {};
  for (const a of aggs ?? []) {
    if (a.pw == null || a.pm == null || (a.mcap ?? 0) <= 0) continue;
    // pq/ph seit 09.12.2026 mit gespeichert → ein Snapshot lässt sich vollständig nachzeichnen.
    sectors[a.sector] = { pw: a.pw, pm: a.pm, pq: a.pq ?? null, ph: a.ph ?? null, n: a.n ?? null, mcap: a.mcap };
  }
  if (!Object.keys(sectors).length) return;
  const all = loadSnaps();
  const key = filterKey || '';
  const list = all[key] ?? [];
  const rec = { d: day, sectors };
  if (list[0]?.d === day) list[0] = rec; else list.unshift(rec);
  all[key] = list.slice(0, SNAP_DAYS);
  try { localStorage.setItem(SNAP_KEY, JSON.stringify(all)); } catch { /* quota */ }
}

/* Gespeicherte Tage eines Filters, neueste zuerst: [{ d, sectors }]. */
export function snapshotDays(filterKey) {
  return loadSnaps()[filterKey || ''] ?? [];
}

/* sector → [[x,y] oldest→newest] head points of stored previous days.
   beforeDay: nur Tage davor (Snapshot-Ansicht), sonst alles ausser heute. */
export function historyTails(filterKey, beforeDay = null) {
  const today = new Date().toISOString().slice(0, 10);
  const W_M = 12 / 52;
  const days = snapshotDays(filterKey)
    .filter((r) => (beforeDay ? r.d < beforeDay : r.d !== today)).slice(0, TAIL_DAYS).reverse();
  const tails = {};
  for (const rec of days) {
    const entries = Object.entries(rec.sectors ?? {}).filter(([, v]) => v.pm != null && v.pw != null && v.mcap > 0);
    const tot = entries.reduce((s, [, v]) => s + v.mcap, 0);
    if (tot <= 0 || entries.length < 2) continue;
    const benchPm = entries.reduce((s, [, v]) => s + v.pm * v.mcap, 0) / tot;
    const benchPw = entries.reduce((s, [, v]) => s + v.pw * v.mcap, 0) / tot;
    for (const [sec, v] of entries) {
      const x = monthlyRate(v.pm, 1) - monthlyRate(benchPm, 1);
      const y = monthlyRate(v.pw, W_M) - monthlyRate(benchPw, W_M);
      (tails[sec] ??= []).push([x, y]);
    }
  }
  return tails;
}

/* Modell aus einem gespeicherten Tag. Mit pq/ph (ab 09.12.2026) wie live; ältere Tage kennen nur
   1W/1M → nur der Kopf (x = Überrendite 1M, y = 1W), ohne Pfad, Brüche und Rang-Bänder. */
export function snapshotModel(rec) {
  const entries = Object.entries(rec?.sectors ?? {}).filter(([, v]) => v.pm != null && v.pw != null && v.mcap > 0);
  const aggs = entries.map(([sector, v]) => ({ sector, n: v.n ?? null, mcap: v.mcap, pw: v.pw, pm: v.pm, pq: v.pq, ph: v.ph }));
  if (aggs.length >= 2 && aggs.every((a) => a.pq != null && a.ph != null)) return { ...computeRotationModel(aggs), partial: false };
  if (aggs.length < 2) return { sectors: [], bench: null, skipped: 0, partial: true };
  const tot = aggs.reduce((s, a) => s + a.mcap, 0);
  const bPm = aggs.reduce((s, a) => s + a.pm * a.mcap, 0) / tot;
  const bPw = aggs.reduce((s, a) => s + a.pw * a.mcap, 0) / tot;
  const W_M = 12 / 52;
  const sectors = aggs.map((a) => {
    const x = monthlyRate(a.pm, 1) - monthlyRate(bPm, 1);
    const y = monthlyRate(a.pw, W_M) - monthlyRate(bPw, W_M);
    const quad = x >= 0 ? (y >= 0 ? 'leading' : 'weakening') : (y >= 0 ? 'improving' : 'lagging');
    return { sector: a.sector, n: a.n, mcap: a.mcap, perf: { pw: a.pw, pm: a.pm, pq: null, ph: null },
      points: [[x, y], [x, y], [x, y]], quad, breakScore: 0, headOnly: true };
  });
  return { sectors, bench: null, skipped: 0, partial: true };
}

/* ── Quadrant chart (SVG) ───────────────────────────────────────────────── */

function quadrantSVG(model, sel, tails = {}) {
  // Dense mode (industry level, >30 groups): heads only — horizon trails,
  // history tails and mid-points are drawn just for the labelled set, so the
  // full field stays comparable without turning into spaghetti.
  const dense = model.sectors.length > 30;
  const W = 340, H = dense ? 320 : 300, pad = 14;
  const pts = model.sectors.flatMap((s) => s.points.flat())
    .concat(model.sectors.flatMap((s) => (tails[s.sector] ?? []).flat()));
  const range = Math.max(1, ...pts.map(Math.abs)) * 1.1;
  const sx = (v) => pad + ((Math.max(-range, Math.min(range, v)) + range) / (2 * range)) * (W - 2 * pad);
  const sy = (v) => pad + ((range - Math.max(-range, Math.min(range, v))) / (2 * range)) * (H - 2 * pad);
  const cx = sx(0), cy = sy(0);
  const maxMcap = Math.max(...model.sectors.map((s) => s.mcap));

  // Labels: selected groups + the strongest divergers (they carry the story).
  const labelled = new Set(sel);
  const byBreak = [...model.sectors].sort((a, b) => Math.abs(b.breakScore) - Math.abs(a.breakScore));
  for (const s of byBreak.slice(0, dense ? 6 : 4)) labelled.add(s.sector);

  const trails = [...model.sectors]
    .sort((a, b) => sel.has(a.sector) - sel.has(b.sector))  // selected paints last (on top)
    .map((s) => {
      const on = sel.has(s.sector);
      const full = (!dense || labelled.has(s.sector)) && !s.headOnly;   // full trail vs. head-only
      const color = QUAD_META[s.quad].color;
      const p = s.points.map(([x, y]) => [sx(x), sy(y)]);
      const rHead = dense
        ? 2.2 + 4.2 * Math.sqrt(s.mcap / maxMcap)
        : 3.5 + 5.5 * Math.sqrt(s.mcap / maxMcap);
      const line = p.map((q) => q.join(',')).join(' ');
      // dotted day-over-day history tail (previous days' head points → live head)
      const hist = full ? (tails[s.sector] ?? []) : [];
      const tailLine = hist.length
        ? `<polyline points="${[...hist.map(([x, y]) => `${sx(x)},${sy(y)}`), p[2].join(',')].join(' ')}"
             fill="none" stroke="${color}" stroke-width="${on ? 1.6 : 1}" stroke-dasharray="1.5 3"
             opacity="${on ? 0.85 : 0.35}" stroke-linecap="round"/>`
        : '';
      const label = labelled.has(s.sector)
        ? `<text class="rot-lbl${on ? ' is-sel' : ''}" x="${p[2][0]}" y="${p[2][1] - rHead - 3}" text-anchor="middle">${esc(shortName(s.sector))}</text>`
        : '';
      const trailParts = full
        ? `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="${on ? 2.2 : 1.3}" opacity="${on ? 0.9 : 0.38}"/>
        <circle cx="${p[0][0]}" cy="${p[0][1]}" r="2" fill="${color}" opacity="${on ? 0.8 : 0.4}"/>
        <circle cx="${p[1][0]}" cy="${p[1][1]}" r="2" fill="${color}" opacity="${on ? 0.8 : 0.4}"/>`
        : '';
      return `<g class="rot-sec${on ? ' is-sel' : ''}" data-sector="${esc(s.sector)}">
        ${tailLine}
        ${trailParts}
        <circle class="rot-head" cx="${p[2][0]}" cy="${p[2][1]}" r="${rHead}" fill="${color}" opacity="${on ? 0.95 : sel.size ? 0.28 : dense ? 0.6 : 0.7}" stroke="${on ? 'var(--text)' : 'var(--bg)'}" stroke-width="${on ? 1.4 : 1}"/>
        ${label}
      </g>`;
    }).join('');

  return `<svg class="rot-quad" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sektor-Rotation Quadrant">
    <rect x="${cx}" y="${pad}" width="${W - pad - cx}" height="${cy - pad}" fill="var(--pos)" opacity="0.05"/>
    <rect x="${cx}" y="${cy}" width="${W - pad - cx}" height="${H - pad - cy}" fill="#d97706" opacity="0.05"/>
    <rect x="${pad}" y="${pad}" width="${cx - pad}" height="${cy - pad}" fill="var(--accent)" opacity="0.05"/>
    <rect x="${pad}" y="${cy}" width="${cx - pad}" height="${H - pad - cy}" fill="var(--neg)" opacity="0.05"/>
    <line x1="${pad}" y1="${cy}" x2="${W - pad}" y2="${cy}" stroke="var(--border)"/>
    <line x1="${cx}" y1="${pad}" x2="${cx}" y2="${H - pad}" stroke="var(--border)"/>
    <text class="rot-quad-lbl" x="${W - pad - 4}" y="${pad + 12}" text-anchor="end" fill="var(--pos)" data-quad="leading">Leading ⊕</text>
    <text class="rot-quad-lbl" x="${W - pad - 4}" y="${H - pad - 6}" text-anchor="end" fill="#d97706" data-quad="weakening">Weakening ⊕</text>
    <text class="rot-quad-lbl" x="${pad + 4}" y="${pad + 12}" fill="var(--accent)" data-quad="improving">Improving ⊕</text>
    <text class="rot-quad-lbl" x="${pad + 4}" y="${H - pad - 6}" fill="var(--neg)" data-quad="lagging">Lagging ⊕</text>
    ${trails}
  </svg>`;
}

// "Electronic Technology" → "Electronic Tech.", keep short names as-is.
function shortName(sector) {
  const words = String(sector).split(' ');
  if (sector.length <= 16) return sector;
  return words.map((w, i) => (i === words.length - 1 && w.length > 5 ? w.slice(0, 4) + '.' : w)).join(' ');
}

/* ── Bump chart (rank ribbons, SVG) ─────────────────────────────────────── */

function bumpSVG(model, selected) {
  const n = model.sectors.length;
  const rowH = 17, top = 22, bottom = 8, left = 30, right = 118;
  const W = 340, H = top + bottom + n * rowH;
  const colX = WINDOWS.map((_, i) => left + (i * (W - left - right)) / (WINDOWS.length - 1));
  const yOf = (rank) => top + (rank - 0.5) * rowH;

  const bands = [...model.sectors]
    .sort((a, b) => selected.has(a.sector) - selected.has(b.sector))
    .map((s) => {
      const sel = selected.has(s.sector);
      const head = s.rank.pw;
      const color = sel ? 'var(--accent)'
        : head <= 5 ? 'var(--pos)'
        : head > n - 5 ? 'var(--neg)'
        : 'var(--border)';
      const pts = WINDOWS.map((w, i) => `${colX[i]},${yOf(s.rank[w.key])}`).join(' ');
      const showLbl = sel || head <= 5 || head > n - 5;
      const lbl = showLbl
        ? `<text class="rot-bump-lbl${sel ? ' is-sel' : ''}" x="${colX[3] + 6}" y="${yOf(head) + 3}">${esc(truncate(s.sector, 17))}</text>`
        : '';
      return `<g class="rot-sec${sel ? ' is-sel' : ''}" data-sector="${esc(s.sector)}">
        <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${sel ? 2.4 : head <= 5 || head > n - 5 ? 1.8 : 1}" opacity="${sel ? 1 : 0.75}" stroke-linejoin="round"/>
        <circle cx="${colX[3]}" cy="${yOf(head)}" r="2.4" fill="${color}"/>
        ${lbl}
      </g>`;
    }).join('');

  const heads = WINDOWS.map((w, i) =>
    `<text class="rot-bump-head" x="${colX[i]}" y="12" text-anchor="middle">${w.label}</text>`).join('');

  return `<svg class="rot-bump" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rang-Bänder">
    <text class="rot-bump-head" x="${left - 6}" y="${yOf(1) + 3}" text-anchor="end">#1</text>
    <text class="rot-bump-head" x="${left - 6}" y="${yOf(n) + 3}" text-anchor="end">#${n}</text>
    ${heads}${bands}
  </svg>`;
}

const truncate = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

/* ── "Harte Brüche" list ────────────────────────────────────────────────── */

function breaksHtml(model, selected, limit = 6) {
  const up = model.sectors.filter((s) => s.breakScore >= 2).sort((a, b) => b.breakScore - a.breakScore).slice(0, limit);
  const down = model.sectors.filter((s) => s.breakScore <= -2).sort((a, b) => a.breakScore - b.breakScore).slice(0, limit);
  if (!up.length && !down.length) {
    return '<p class="rot-empty">Keine harten Divergenzen — Lang- und Kurzfrist-Ranking laufen aktuell parallel.</p>';
  }
  const row = (s, dir) => `<button class="rot-row${selected.has(s.sector) ? ' is-sel' : ''}" data-sector="${esc(s.sector)}"
      title="Rang lang (6M/3M): #${s.rankLong} → Rang kurz (1M/1W): #${s.rankShort}">
    <span class="rot-row__badge ${dir}">${dir === 'up' ? '▲' : '▼'} ${Math.abs(s.breakScore)}</span>
    <span class="rot-row__name">${esc(s.sector)}</span>
    <span class="rot-cells">${['ph', 'pq', 'pm', 'pw'].map((k) =>
      `<span class="rot-cell ${heatCls(s.perf[k])}">${fmtPct(s.perf[k])}</span>`).join('')}</span>
    <span class="rot-row__go" data-drill="${esc(s.sector)}" title="Drill-Down öffnen">→</span>
  </button>`;
  const parts = [];
  if (up.length)   parts.push(`<div class="rot-sub up">Dreht auf · Kurzfrist-Rang besser als Langfrist</div>${up.map((s) => row(s, 'up')).join('')}`);
  if (down.length) parts.push(`<div class="rot-sub down">Rollt über · Kurzfrist-Rang schlechter als Langfrist</div>${down.map((s) => row(s, 'down')).join('')}`);
  return parts.join('');
}

/* ── Snapshot-Leiste + Auswahl ──────────────────────────────────────────── */

const fmtDay = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

function snapBarHtml(days, snap) {
  if (!days.length) return '';
  const chip = (val, label, title) => `<button class="rot-snap${(snap ?? '') === val ? ' is-active' : ''}" data-snap="${val}" title="${esc(title)}">${label}</button>`;
  return `<div class="rot-snaps" role="tablist" aria-label="Snapshot">
    ${chip('', 'Live', 'Aktuelle Daten')}
    ${days.map((r) => chip(r.d, fmtDay(r.d), `Gespeicherter Stand vom ${fmtDay(r.d)}${Object.values(r.sectors ?? {}).every((v) => v.pq != null) ? '' : ' · nur 1W/1M'}`)).join('')}
  </div>`;
}

/* Sub-Sektoren der Auswahl: auf Sektor-Ebene die Industrien der gewählten Sektoren (subsOf),
   auf Industrie-Ebene die gewählten Gruppen selbst. */
function selectionSubs(sel, level, subsOf) {
  if (level === 'industry') return [...sel].map((name) => ({ name, n: null, parent: null }));
  return [...sel].flatMap((sec) => (subsOf?.(sec) ?? []).map((x) => ({ ...x, parent: sec })));
}

function selectionHtml(model, sel, subs, offSubs, canOpen, level) {
  if (!sel.size) {
    return `<p class="rot-selhint">Tippen wählt ${level === 'industry' ? 'Industrien' : 'Sektoren'} (mehrere möglich) · Quadranten-Label ⊕ wählt alle darin.</p>`;
  }
  const quadOf = new Map(model.sectors.map((s) => [s.sector, s.quad]));
  const chips = [...sel].map((name) => {
    const q = quadOf.get(name);
    return `<button class="rot-chip" data-unsel="${esc(name)}" title="Abwählen"><i style="background:${q ? QUAD_META[q].color : 'var(--muted)'}"></i>${esc(shortName(name))} ×</button>`;
  }).join('');
  const on = subs.filter((x) => !offSubs.has(x.name));
  const subList = level === 'industry' ? '' : (subs.length
    ? `<div class="rot-subs-h">Sub-Sektoren <span>${on.length} von ${subs.length} · tippen = an/aus</span>
         <button class="rot-mini" data-subs="all">alle</button><button class="rot-mini" data-subs="none">keine</button></div>
       <div class="rot-subs">${subs.map((x) => `<button class="rot-subchip${offSubs.has(x.name) ? ' is-off' : ''}" data-sub="${esc(x.name)}"
          title="${esc(x.parent ?? '')}${x.pm != null ? ` · 1M ${fmtPct(x.pm)}` : ''}">${esc(x.name)}${x.n != null ? ` <b>${x.n}</b>` : ''}${x.pm != null ? ` <span class="${heatCls(x.pm)}">${fmtPct(x.pm)}</span>` : ''}</button>`).join('')}</div>`
    : '<p class="rot-selhint">Keine Sub-Sektoren gefunden.</p>');
  const btn = canOpen
    ? `<button class="btn btn-primary btn-sm rot-open" data-open-table ${on.length ? '' : 'disabled'}>In Tabelle öffnen · ${on.length} Sub-Sektor${on.length === 1 ? '' : 'en'}</button>`
    : '<span class="rot-selhint">„In Tabelle öffnen“ geht nur im Markets-Fenster der App.</span>';
  return `<div class="rot-sel">
    <div class="rot-sel-top">${chips}<button class="rot-mini" data-unsel="*">Leeren</button></div>
    ${subList}
    <div class="rot-sel-act">${btn}</div>
  </div>`;
}

/* ── Public render ──────────────────────────────────────────────────────────
 * renderRotation(el, { aggs, filterKey, level, subsOf, onDrill, onOpenTable }) — self-contained:
 * keeps its own state (Snapshot, Mehrfachauswahl, abgewählte Sub-Sektoren) and re-renders on tap.
 * onDrill(sector) opens the existing drill-down; onOpenTable(subSectors[]) zeigt die Workspace-Titel
 * dieser Sub-Sektoren in der Haupttabelle (nur eingebettet, siehe markets/app.js).
 */
export function renderRotation(el, { aggs, filterKey = '', level = 'sector', subsOf = null, onDrill, onOpenTable = null } = {}) {
  const live = computeRotationModel(aggs);
  upsertRotationSnapshot(filterKey, aggs);
  const today = new Date().toISOString().slice(0, 10);
  const days = snapshotDays(filterKey).filter((r) => r.d !== today);
  let snap = null;            // null = live, sonst Tag 'JJJJ-MM-TT'
  const sel = new Set();
  const offSubs = new Set();

  const current = () => {
    if (!snap) return { model: live, tails: historyTails(filterKey) };
    const rec = days.find((r) => r.d === snap);
    return { model: snapshotModel(rec), tails: historyTails(filterKey, snap) };
  };

  const html = () => {
    const { model, tails } = current();
    const tailDays = Math.max(0, ...Object.values(tails).map((t) => t.length));
    const bar = snapBarHtml(days, snap);
    if (!model.sectors.length) {
      return bar + '<p class="rot-empty">Zu wenige Gruppen mit vollständigen 1W/1M/3M/6M-Daten.</p>';
    }
    for (const n of [...sel]) if (!model.sectors.some((s) => s.sector === n)) sel.delete(n);
    const dense = model.sectors.length > 30;
    const denseHint = dense ? ` · ${model.sectors.length} Gruppen: Pfade nur für Auswahl & Top-Diverger` : '';
    const snapHint = snap ? ` · Snapshot ${fmtDay(snap)}${model.partial ? ' (nur 1W/1M: x = 1M, y = 1W, ohne Pfad)' : ''}` : '';
    const subs = selectionSubs(sel, level, subsOf);
    return `${bar}
      <section class="rot-block">
        <h3 class="rot-h">Rotations-Quadrant <span class="rot-hint">${model.partial ? 'Kopf je Gruppe' : 'Pfad 6M→3M→1M→1W · x: rel. Stärke lang · y: rel. Momentum kurz'} (%-Pkt./Monat vs. Markt)${tailDays ? ` · gepunktet: echte Historie (${tailDays} Tag${tailDays === 1 ? '' : 'e'})` : ''}${denseHint}${snapHint}</span></h3>
        ${quadrantSVG(model, sel, tails)}
        ${selectionHtml(model, sel, subs, offSubs, !!onOpenTable, level)}
      </section>
      ${model.partial ? '' : `<section class="rot-block">
        <h3 class="rot-h">Harte Brüche <span class="rot-hint">Rangdifferenz Langfrist (Ø6M/3M) vs. Kurzfrist (Ø1M/1W)</span></h3>
        ${breaksHtml(model, sel, dense ? 8 : 6)}
      </section>`}
      ${dense || model.partial ? '' : `<section class="rot-block">
        <h3 class="rot-h">Rang-Bänder <span class="rot-hint">Platzierung je Zeitfenster · Top/Bottom 5 farbig</span></h3>
        ${bumpSVG(model, sel)}
      </section>`}`;
  };

  const paint = () => { el.innerHTML = html(); };
  paint();

  // click statt pointerup: Wischen über die Snapshot-Leiste soll nichts auslösen.
  el.addEventListener('click', (e) => {
    const t = (q) => e.target.closest(q);
    const go = t('[data-drill]');
    if (go) { onDrill?.(go.dataset.drill); return; }
    const sn = t('[data-snap]');
    if (sn) { snap = sn.dataset.snap || null; paint(); return; }
    if (t('[data-open-table]')) {
      const subs = selectionSubs(sel, level, subsOf).map((x) => x.name).filter((n) => !offSubs.has(n));
      if (subs.length) onOpenTable?.([...new Set(subs)]);
      return;
    }
    const un = t('[data-unsel]');
    if (un) { if (un.dataset.unsel === '*') { sel.clear(); offSubs.clear(); } else sel.delete(un.dataset.unsel); paint(); return; }
    const sb = t('[data-sub]');
    if (sb) { const n = sb.dataset.sub; offSubs.has(n) ? offSubs.delete(n) : offSubs.add(n); paint(); return; }
    const all = t('[data-subs]');
    if (all) {
      const names = selectionSubs(sel, level, subsOf).map((x) => x.name);
      if (all.dataset.subs === 'all') names.forEach((n) => offSubs.delete(n)); else names.forEach((n) => offSubs.add(n));
      paint(); return;
    }
    const qd = t('[data-quad]');
    if (qd) {
      const names = current().model.sectors.filter((s) => s.quad === qd.dataset.quad).map((s) => s.sector);
      const allIn = names.length && names.every((n) => sel.has(n));
      names.forEach((n) => (allIn ? sel.delete(n) : sel.add(n)));
      paint(); return;
    }
    const g = t('[data-sector]');
    if (!g) return;
    const n = g.dataset.sector;
    sel.has(n) ? sel.delete(n) : sel.add(n);
    paint();
  });

  return { get model() { return current().model; } };
}
