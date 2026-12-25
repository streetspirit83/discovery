/**
 * Landkarte des Monitors (seit 25.12.2026, Vorgabe David): erste Karte im Reiter „Dynamik“.
 *
 * x = Score (Trade bis 3 Monate), y = Substanz (Anlage 2–3 Jahre), Farbe = Trendwendegefahr (TW), Punktgröße = Börsenwert. Vier Bereiche um `CUT`
 * („stark“ ab 67 wie in der Rotation): beides stark · nur Trade · nur Substanz. Bewusst kein Mischwert. Zoom, Tippen, Legende und Tabelle aus
 * components/zoom-scatter.js; Zustand hält der Aufrufer (`defaultScoreState`).
 *
 * Dazu die Kachel „Handelsregel“ (`ruleListHtml`): Titel je Urteil aus lib/trade-rules.js, antippen filtert alle Grafiken.
 */
import { zoomScatterHtml, zsVisible } from './zoom-scatter.js?v=20261126a';
import { newScores } from '../lib/new-scores.js?v=20261225d';
import { trendRisk, TW_LEVEL } from '../lib/trend-risk.js?v=20261225d';
import { momentumEntry, ME_LEVEL } from '../lib/momentum-entry.js?v=20261225c';
import { USD_PER } from '../lib/rankings-filter.js?v=20261126a';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
export const CUT = 67;
const FULL = { x0: 0, x1: 100, y0: 0, y1: 100 };
const TW_TONE = { ok: '--pos', tired: '--warn', raised: '--series-2', strong: '--neg', off: '--muted', na: '--border' };
const GROUPS = [...Object.entries(TW_LEVEL).map(([key, l]) => ({ key, label: key === 'off' ? 'kein Aufwärtstrend' : key === 'ok' ? 'TW niedrig' : `TW ${{ tired: 'müde', raised: 'erhöht', strong: 'stark' }[key]}`, tone: TW_TONE[key], tip: l.label })),
  { key: 'na', label: 'ohne TW', tone: TW_TONE.na }];
export const defaultScoreState = () => ({ zs: { zoom: [], off: new Set() } });

const sizeOf = (c) => { const v = Number(c.tv_data?.market_cap) * (USD_PER[String(c.currency ?? 'USD').toUpperCase()] ?? 1); return v > 0 ? 0.7 + 0.9 * Math.max(0, Math.min(1, (Math.log10(v) - 8.5) / 4)) : 0.7; };
const twOf = (c) => { const t = trendRisk(c); return t?.score == null ? null : t; };

export function scorePoints(cands) {
  const out = [];
  for (const c of cands) {
    const s = newScores(c), x = s.score?.total, y = s.sub?.total;
    if (x == null || y == null) continue;
    const t = twOf(c), me = momentumEntry(c);
    out.push({ id: c.id, c, x, y, tw: t?.score ?? null, me, group: t ? t.level : 'na', sym: c.symbol, r: sizeOf(c),
      tip: `${c.symbol} · Score ${Math.round(x)} · Substanz ${Math.round(y)} · TW ${t ? Math.round(t.score) : '—'}${me && me.level !== 'none' ? ` · ME ${ME_LEVEL[me.level].label}` : ''}` });
  }
  return out.sort((a, b) => b.r - a.r);
}
export const scoreVisibleIds = (cands, st) => [...new Set(zsVisible(scorePoints(cands), FULL, st.zs).map((p) => p.id))];

function tableHtml(prs) {
  const rows = prs.map((ps) => ps[0]).sort((a, b) => Math.min(b.x, b.y) - Math.min(a.x, a.y)).slice(0, 60);
  const cls = (v) => (v >= CUT ? 'pos' : v < 33 ? 'neg' : '');
  return `<div class="tm-scan"><div class="tm-head am-head"><span class="tm-th" style="text-align:left">Titel</span><span class="tm-th">Score</span><span class="tm-th">Subst</span><span class="tm-th">TW</span></div>
    <div class="dash-group" data-group="score.map">${rows.map((p) => `<button class="dash-row tm-row am-row" data-id="${esc(p.c.id)}">
        <span class="dash-row__sym"><span class="dash-sym">${esc(p.c.symbol)}</span><span class="dash-ex">${esc(p.c.name ?? p.c.exchange ?? '')}</span></span>
        <span class="tm-cell ${cls(p.x)}">${Math.round(p.x)}</span><span class="tm-cell ${cls(p.y)}">${Math.round(p.y)}</span>
        <span class="tm-cell tm-score" style="--tm-c:var(${TW_TONE[p.group]})">${p.tw == null ? '—' : Math.round(p.tw)}</span></button>`).join('')}</div></div>`;
}

export function scoreMapHtml(cands, st) {
  const pts = scorePoints(cands), miss = cands.length - pts.length;
  if (!pts.length) return '<p class="dash-empty">Kein Titel hat Score und Substanz. Beide kommen mit der nächsten TV-Aktualisierung.</p>';
  return zoomScatterHtml({
    key: 'score', points: pts, full: FULL, st: st.zs, groups: GROUPS,
    zones: [{ x0: CUT, x1: 100, y0: CUT, y1: 100, tone: '--pos' }, { x0: CUT, x1: 100, y0: 0, y1: CUT, tone: '--accent' }, { x0: 0, x1: CUT, y0: CUT, y1: 100, tone: '--ai' }],
    title: 'Landkarte', xLabel: 'Score (Trade bis 3 Monate)', yLabel: 'Substanz (2–3 Jahre)', xShort: 'Score', yShort: 'Substanz',
    quads: [{ x: 'r', y: 't', text: 'beides stark', cls: 'sm-quad tm-quad--pos' }, { x: 'l', y: 't', text: 'nur Substanz' }, { x: 'r', y: 'b', text: 'nur Trade' }],
    tableHtml, note: `Farbe = Trendwendegefahr, Größe = Börsenwert, stark ab ${CUT}. Tabelle nach dem schwächeren der beiden Werte.${miss ? ` ${miss} Titel ohne Score oder Substanz fehlen.` : ''}`,
  });
}

/* ── Handelsregel ─────────────────────────────────────────────────────────── */
export const RULES = [
  ['dip', 'Rücksetzer im Trend', 'pos', 'am besten belegte Einstiegslage'],
  ['strong', 'Stark, kein Rücksetzer', 'accent', 'auf eine schwächere Woche warten'],
  ['weak', 'Trend ja, Momentum zu schwach', 'muted', 'nicht im stärksten Fünftel'],
  ['wait', 'Trend nicht bestätigt', 'warn', 'abwarten'],
  ['market', 'Umfeld bremst', 'warn', 'Branche oder Thema schwach'],
  ['trend', 'Kein Aufwärtstrend', 'neg', 'kein Einstieg'],
  ['knife', 'Fallendes Messer', 'neg', 'kein Einstieg'],
  ['na', 'Daten fehlen', 'muted', 'Trend oder Rücksetzer nicht prüfbar'],
];
/** @param groups Map Urteil → Titel · @param sel gewähltes Urteil · @param known Marktlage geladen? */
export function ruleListHtml(groups, sel, known = true) {
  const n = (k) => groups.get(k)?.length ?? 0, max = Math.max(1, ...RULES.map(([k]) => n(k)));
  if (!RULES.some(([k]) => n(k))) return '';
  const mixed = (groups.get('dip') ?? []).filter((x) => x.rules[0].state === 'warn').length;
  return `<section class="dash-card rl" aria-label="Nach Handelsregel"><header class="dash-card__head"><h3>Nach Handelsregel</h3><span class="rk-stand">${sel ? 'filtert alle Grafiken' : 'antippen filtert'}</span></header>
    <div class="mrl-list">${RULES.map(([k, label, tone, text]) => `<button type="button" class="mrl-row${sel === k ? ' is-sel' : ''}" data-rule="${k}" aria-pressed="${sel === k}"${n(k) || sel === k ? '' : ' disabled'}>
      <span class="mrl-name">${label}<small>${k === 'dip' && mixed ? `${text}, davon ${mixed} mit gemischtem Umfeld` : text}</small></span><b class="${tone}">${n(k)}</b>
      <span class="mrl-bar"><i style="width:${n(k) ? Math.max(2, (n(k) / max) * 100).toFixed(0) : 0}%;background:var(--${tone})"></i></span></button>`).join('')}</div>
    <p class="md-note">Die oberste nicht erfüllte Regel bestimmt das Urteil. Regel 1 bewertet Branche und Thema${known ? '' : ', die Marktlage lädt noch'}. Keine Kaufempfehlung.</p></section>`;
}
