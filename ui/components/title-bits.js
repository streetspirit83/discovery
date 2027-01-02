/**
 * Bausteine einer Titelzeile, gemeinsam für Monitor › Umbrüche und die Kartenansicht der Liste (seit 30.12.2026): Kurslinie, was die Firma macht, Börsenwert.
 */
import { pathOf } from '../lib/upheaval.js?v=20261231zc';
import { groupName } from '../lib/dyn-groups.js?v=20261229f';
import { businessFocus } from '../lib/business-focus.js?v=20261229f';
import { mcapUsd } from '../lib/compare-data.js?v=20261231w';
import { mcapClass } from '../lib/mcap-scale.js?v=20261231w';
import { trendSpan, trendLine, trendLine200, LINE_DAYS } from '../lib/trend-span.js?v=20261231w';
import { trendLight } from '../lib/trend-light.js?v=20261229c';
import { newScores } from '../lib/new-scores.js?v=20261225d';
import { agoText } from '../lib/card-signal.js?v=20261231zc';
import { SCORE_NEU, scoreWarn } from '../lib/score-neu.js?v=20261225d';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Kurslinie der letzten 3 Monate aus fünf Punkten, die letzte Woche kräftig; `dir` = Richtung der Farbe. */
export function spark(tv, dir) {
  const v = pathOf(tv ?? {}), X = [1, 24, 46, 60, 67], pts = v.map((y, i) => [X[i], y]).filter((p) => p[1] != null);
  if (pts.length < 3) return '<span></span>';
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1])), P = (l) => l.map(([x, y]) => `${x},${(20 - ((y - lo) / (hi - lo || 1)) * 17).toFixed(1)}`).join(' ');
  return `<svg class="um-spark" viewBox="0 0 68 22" width="68" height="22" aria-hidden="true"><polyline points="${P(pts.filter((p) => p[0] <= 46))}"/><polyline class="${dir > 0 ? 'pos' : 'neg'}" points="${P(pts.filter((p) => p[0] >= 46))}"/></svg>`;
}
/* ── Kleine Grafiken der Live-Karte (02.01.2027, Vorgabe David), wählbar im Spalten-Editor ── */
const DASH = '<span class="muted-dash">—</span>', berlinDay = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
/** Tagesbewegung (LS, sonst TV) als Anteil der ATRP; voll = eine übliche Tagesspanne, die Zahl links daneben läuft über 100 weiter. */
export function atrpBar(c) {
  const a = c.tv_data?.atrp, v = c.ls_quote?.change_pct ?? c.tv_data?.change_1d;
  if (!(a > 0) || v == null) return DASH;
  const p = Math.round((Math.abs(v) / a) * 100), t = `Heutige Bewegung = ${p} % der üblichen Tagesspanne (ATRP ${a.toFixed(1).replace('.', ',')} %)`;
  return `<span class="lg-bar" title="${t}" role="img" aria-label="${t}"><small>${p} %</small><i><b class="${v >= 0 ? 'is-up' : 'is-down'}" style="width:${Math.min(100, p)}%"></b></i></span>`;
}
/** Handelstag und Minute des letzten LS-Kurses. LS-Zeitstempel sind Berliner Ortszeit, deshalb ohne Umrechnung lesen. */
function lsStamp(q) {
  const d = new Date(q.ts ?? NaN);
  if (!Number.isFinite(+d)) return { old: false, part: 1, day: '' };
  const s = d.toISOString(), old = s.slice(0, 10) !== berlinDay();
  return { old, part: old ? 1 : Math.max(0.1, Math.min(1, (+s.slice(11, 13) * 60 + +s.slice(14, 16) - 450) / 930)), day: `${s.slice(8, 10)}.${s.slice(5, 7)}.` };   // LS handelt 7:30 bis 23:00
}
const lsFrame = (q, h, body, label) => { const st = lsStamp(q); return `<span class="lg-day${st.old ? ' is-old' : ''}" title="${label}${st.old ? ` · Stand ${st.day}` : ''}"><svg viewBox="0 0 68 ${h}" role="img" aria-label="${label}">${body(st)}</svg>${st.old ? `<small>${st.day}</small>` : ''}</span>`; };
/** LS-Kurs seit 7:30 Uhr gegen den Vortagesschluss (gestrichelt); der freie Platz rechts ist der Rest des Tages. */
export function dayLine(c) {
  const q = c.ls_quote, v = (q?.series ?? []).filter((x) => x > 0), p = q?.prev_close;
  if (v.length < 2 || !(p > 0)) return DASH;
  return lsFrame(q, 26, ({ part }) => {
    const lo = Math.min(p, ...v), hi = Math.max(p, ...v), Y = (x) => (23 - ((x - lo) / (hi - lo || 1)) * 20).toFixed(1), X = (i) => (1 + (i / (v.length - 1)) * 63 * part).toFixed(1);
    const pts = v.map((x, i) => `${X(i)},${Y(x)}`).join(' '), k = v.at(-1) >= p ? 'is-up' : 'is-down';
    return `<path d="M0 ${Y(p)}H68" class="lg-prev"/><polyline points="${pts}" class="${k}"/><circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1))}" r="2.5" class="${k}"/>`;
  }, 'Tagesverlauf bei Lang & Schwarz, gestrichelt = Schluss gestern');
}
/** Tagestief bis Tageshoch, Strich = Vortagesschluss, Punkt = Kurs. */
export function daySpan(c) {
  const q = c.ls_quote, { day_low: l, day_high: h, prev_close: p, price: v } = q ?? {};
  if (!(l > 0) || !(h > 0) || !(v > 0) || !(p > 0)) return DASH;
  const lo = Math.min(l, v, p), hi = Math.max(h, v, p), X = (x) => (4 + ((x - lo) / (hi - lo || 1)) * 60).toFixed(1), k = v >= p ? 'is-up' : 'is-down';
  return lsFrame(q, 16, () => `<path d="M${X(Math.min(l, v))} 8H${X(Math.max(h, v))}" class="lg-rail"/><path d="M${X(p)} 8H${X(v)}" class="lg-move ${k}"/><path d="M${X(p)} 2V14" class="lg-tick"/><circle cx="${X(v)}" cy="8" r="4" class="${k}"/>`, 'Tagesspanne bei Lang & Schwarz, Strich = Schluss gestern');
}
/* ── Karten ohne Live-Schalter (30.12.2026, Vorgabe David) ── */
/** Höchstens so viel der Kursspanne darf die SMA200 zusätzlich beanspruchen, damit der Kurs lesbar bleibt. */
const S200_ROOM = 0.8;
/**
 * Kurslinie über 3 Monate, ab Trendbeginn (Kreuzung SMA20/SMA50) farbig mit Ring, dazu die SMA200 als eigene Linie. Tagesschlüsse, bei zu
 * kurzer Reihe die fünf Punkte aus den Performance-Werten. Liegt die SMA200 weit außerhalb, steht sie gestrichelt am Rand.
 */
export function trendSpark(c) {
  const W = 84, H = 50, s = trendSpan(c), day = trendLine(c), last = day.length - 1, x = (ago) => 5 + (1 - ago / LINE_DAYS) * 74;
  let pts = day.map((v, i) => [last - i, v]).filter((p) => p[1] != null), avg = trendLine200(c).map((v, i) => [last - i, v]).filter((p) => p[1] != null);
  if (pts.length < 40) {
    const f = 100 / (c.tv_data?.close ?? NaN);   // die fünf Punkte zählen in Prozent vom Kurs
    pts = pathOf(c.tv_data ?? {}).map((v, i) => [[63, 21, 5, 1, 0][i], v]).filter((p) => p[1] != null);
    avg = Number.isFinite(f) ? avg.map(([a, v]) => [a, v * f]) : [];
  }
  if (pts.length < 3) return '';
  const cls = s ? (s.dir > 0 ? 'pos' : 'neg') : '', v = pts.map((p) => p[1]), min = Math.min(...v), max = Math.max(...v), room = (max - min || max * 0.02) * S200_ROOM;
  const near = avg.map((p) => p[1]).filter((y) => y >= min - room && y <= max + room), lo = Math.min(min, ...near), hi = Math.max(max, ...near);
  const Y = (y) => H - 5 - ((y - lo) / (hi - lo || 1)) * (H - 10), P = pts.map(([a, y]) => [x(a), Y(y), a]);
  const line = (l, k) => `<polyline class="${k}" points="${l.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>`;
  let sma = '';
  if (avg.length && !near.length) { const y = avg.at(-1)[1] > max ? 1.5 : H - 1.5; sma = line([[5, y], [79, y]], 's200 is-far'); }
  else if (avg.length === 1) sma = line([[x(avg[0][0]) - 12, Y(avg[0][1])], [x(avg[0][0]), Y(avg[0][1])]], 's200');
  else if (avg.length) sma = line(avg.map(([a, y]) => [x(a), Y(y)]), 's200');
  // Trendbeginn auf der Linie; liegt er zwischen zwei Punkten (kurze Reihe), dazwischen einsetzen.
  const inside = s && !s.min && s.days < P[0][2];
  const cut = inside ? P.findIndex((p) => p[2] <= s.days) : 0;
  if (inside && P[cut][2] !== s.days) { const [a, b] = [P[cut - 1], P[cut]], f = (a[2] - s.days) / (a[2] - b[2]); P.splice(cut, 0, [x(s.days), a[1] + (b[1] - a[1]) * f, s.days]); }
  return `<svg class="ts-line" viewBox="0 0 ${W} ${H}" aria-hidden="true">${sma}${!s ? line(P, '') : `${cut > 0 ? line(P.slice(0, cut + 1), '') : ''}${line(P.slice(cut), cls)}${cut > 0 ? `<circle class="${cls}" cx="${P[cut][0].toFixed(1)}" cy="${P[cut][1].toFixed(1)}" r="3.5"/>` : ''}`}</svg>`;
}
/** Links neben der Kurslinie: Trendpfeil, darunter die Dauer in Handelstagen; gelber Punkt = Trend-Ampel sieht eine mögliche Wende. */
export function trendArrow(c) {
  const s = trendSpan(c);
  if (!s) return '<span class="ta ta--none" title="Zu wenig Kurshistorie für die Trenddauer">—</span>';
  const k = trendLight(c)?.key, turn = (s.dir > 0 && k === 'up_risk') || (s.dir < 0 && k === 'down_turn');
  return `<span class="ta ${s.dir > 0 ? 'pos' : 'neg'}" title="${trendText(c)}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="${s.dir > 0 ? 'M5 19 19 5M8 5h11v11' : 'M5 5l14 14M19 8v11H8'}"/></svg><small>${s.min ? '&gt;' : ''}${s.days} T</small>${turn ? '<i></i>' : ''}</span>`;
}
/** Trend im Klartext. */
export function trendText(c) {
  const s = trendSpan(c);
  if (!s) return null;
  const k = trendLight(c)?.key, turn = (s.dir > 0 && k === 'up_risk') || (s.dir < 0 && k === 'down_turn');
  return `${s.dir > 0 ? 'Aufwärts' : 'Abwärts'} seit ${s.min ? 'mindestens ' : ''}${s.days} Handelstag${s.days === 1 ? '' : 'en'}, ${s.perf > 0 ? '+' : s.perf < 0 ? '−' : ''}${Math.abs(s.perf).toFixed(0)}\u00a0%${turn ? ', Wende möglich' : ''}`;
}
/* Kleine Bilder der Signale (28 × 22): graue Linien = Grenzen der Formation, kräftig = Kurs; `d` Richtung des Ausbruchs, 0 = noch innen. */
export function pictogram(icon, slope, d) {
  const exit = d ? ` 25,${d > 0 ? 2 : 20}` : '', flip = (y) => (d < 0 ? 22 - y : y);
  if (icon === 'light') return `<path d="${d > 0 ? 'M3 7c3 12 9 13 13 7l7-10' : 'M3 15C6 3 12 2 16 8l7 10'}"/>`;
  if (icon === 'sma') return `<path class="sg-g" d="M2 11h24"/><polyline points="${d > 0 ? '3,18 10,15 15,16 25,3' : '3,4 10,7 15,6 25,19'}"/>`;
  if (icon === 'vshape') return '<polyline points="3,4 13,19 24,3"/>';
  if (icon === 'cup' || icon === 'rounding') return `<path d="M3 5c1 18 16 18 17 1${d > 0 ? 'l5-4' : ''}"/>`;
  if (icon === 'flag' || icon === 'pennant') { const u = d || (/_up$/.test(slope) ? 1 : -1), y = (v) => (u < 0 ? 22 - v : v); return `<polyline points="3,${y(20)} 9,${y(4)} 12,${y(10)} 15,${y(6)} 18,${y(11)} 20,${y(8)}${d ? ` 25,${y(1)}` : ''}"/>`; }
  if (icon === 'channel') { const m = /_up$/.test(slope) ? -0.35 : /_down$/.test(slope) ? 0.35 : 0, o = (x, y) => `${x},${(y + m * (x - 11)).toFixed(1)}`; return `<polyline class="sg-g" points="${o(2, 7)} ${o(21, 7)}"/><polyline class="sg-g" points="${o(2, 15)} ${o(21, 15)}"/><polyline points="${o(3, 14)} ${o(7, 8)} ${o(11, 14)} ${o(15, 8)} ${o(19, 12)}${exit}"/>`; }
  const t = icon === 'wedge' ? (/_up$/.test(slope) ? -3 : 3) : 0;   // Dreieck, Keil
  return `<polyline class="sg-g" points="2,${3 - t} 20,${9 + t}"/><polyline class="sg-g" points="2,${19 - t} 20,${13 + t}"/><polyline points="3,${17 - t} 7,${flip(7) > 11 ? 8 : 7} 11,15 15,9 19,${11 + t}${exit}"/>`;
}
/** Signal als Feld: Bild, Farbe = Richtung, darunter das Alter. */
export function signalTile(s) {
  if (!s) return '<span class="sg sg--none" title="Kein Signal in den letzten 10 Handelstagen">–</span>';
  const tip = esc(`${s.text}${s.dir ? ` (${agoText(s.ago)})` : ''}`);
  return `<span class="sg sg--${s.dir > 0 ? 'up' : s.dir < 0 ? 'down' : 'flat'}" title="${tip}" role="img" aria-label="${tip}"><svg viewBox="0 0 28 22" width="28" height="22" aria-hidden="true">${pictogram(s.icon, s.slope, s.dir)}</svg><small>${s.dir ? (s.ago ? `${s.ago} T` : 'neu') : s.kind === 'build' ? 'Aufbau' : 'Fehl'}</small></span>`;
}
/** Signal als Textzeile mit Bild (Monitor › Umbrüche). */
export function signalLine(s) {
  return `<span class="um-sig um-sig--${s.dir > 0 ? 'up' : s.dir < 0 ? 'down' : 'flat'}"><svg viewBox="0 0 28 22" aria-hidden="true">${pictogram(s.icon, s.slope, s.dir)}</svg><span>${esc(s.text)}${s.dir ? ` <small>${agoText(s.ago)}</small>` : ''}</span></span>`;
}
/** RSI als Farbfeld. Blau und Gelb statt Grün und Rot: Im Rückblick sagte er die spätere Kursentwicklung nicht verlässlich voraus. */
export function rsiTile(v) {
  if (v == null || !Number.isFinite(+v)) return '—';
  const [k, t] = v >= 70 ? ['hot', 'heiß'] : v <= 30 ? ['cool', 'kühl'] : ['mid', 'neutral'];
  return `<span class="rsi-t rsi-t--${k}" title="RSI ${Math.round(v)}: ab 70 heiß gelaufen, bis 30 ausverkauft"><b>${Math.round(v)}</b><small>${t}</small></span>`;
}
/* Ringe der Karte (30.12.2026, Vorgabe David): Substanz und Score gleich groß, in den Farben des Scores (stark grün, mittel orange, schwach rot). */
function ring({ r, fill, tip, warn = false }) {
  const C = 2 * Math.PI * 18, q = r.total, k = q == null ? 'none' : q >= SCORE_NEU.strong ? 'strong' : q >= SCORE_NEU.weak ? 'mid' : 'weak', t = esc(tip);
  return `<span class="sr sr--${k}" title="${t}" role="img" aria-label="${t}"><svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle class="sr-bg" cx="22" cy="22" r="18"/>${fill == null ? '' : `<circle class="sr-fg" cx="22" cy="22" r="18" stroke-dasharray="${(C * Math.max(4, fill) / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/>`}<text x="22" y="27.2" text-anchor="middle"${r.proxy ? ' class="is-proxy"' : ''}>${q ?? '—'}</text>${warn ? '<circle class="sr-warn" cx="38" cy="6" r="5"/>' : ''}</svg></span>`;
}
/** Zahl und Farbe = Substanz, Ringfüllung = Börsenwert (logarithmisch, 100 Mio. bis 5 Bio. USD). */
export function sizeRing(c) {
  const m = mcapClass(c), r = newScores(c).sub;
  return ring({ r, fill: m?.pos, tip: [r.total == null ? `Substanz: ${r.why ?? 'kein Wert'}` : `Substanz ${r.total} (${r.level})`, m ? `Ring = Börsenwert ${capText(c)} (${m.cls})` : 'Börsenwert unbekannt'].join(' · ') });
}
/** Zahl, Farbe und Ringfüllung = Score; gelber Punkt = starker Score bei sehr schwacher Substanz. */
export function scoreRing(c) {
  const { score: r, sub } = newScores(c), warn = scoreWarn(r, sub);
  return ring({ r, fill: r.total, warn, tip: r.total == null ? `Score: ${r.why ?? 'kein Wert'}` : `Score ${r.total} (${r.level}) · Momentum ${r.momentum} · Zahlen ${r.zahlen ?? 'fehlen'}${warn ? ` · Vorsicht: Substanz nur ${sub.total}` : ''}` });
}
/** Was die Firma macht: Firmentext, sonst Schlagwörter, sonst Branche. */
export const about = (c) => c.biz?.de ?? (businessFocus(c).map((f) => f.label).join(', ') || (c.sub_sector ? groupName(c.sub_sector) : ''));
export const capText = (c) => { const v = mcapUsd(c); return v == null ? null : v >= 1e9 ? `${(v / 1e9).toFixed(v < 1e10 ? 1 : 0).replace('.', ',')} Mrd. $` : `${Math.round(v / 1e6)} Mio. $`; };
/** Branche und Schlagwörter ohne Dopplung. */
export const tagsOf = (c) => [...new Set([c.sub_sector && groupName(c.sub_sector), ...businessFocus(c).map((f) => f.label)].filter(Boolean))];
