/**
 * Umbrüche, Fassung 2 (seit 29.12.2026, Vorgabe David) — reine Logik, ohne KI. Zeigt, wo sich über rund 5 Handelstage gerade viel verändert hat, in Watchlist,
 * Archiv und Inbox, geordnet nach der Art der Veränderung. Reiner Überblick: zählt nicht in Score, ME, Rotation oder Alarme, sagt nicht, wie es weitergeht.
 *
 *   Bewegung    `perf_w` minus Median der Region (USA, Europa) · Stärke = Bewegung ÷ (ATRP × √5), gemessen an der eigenen Schwankung
 *   davor       die gut drei Wochen vor der letzten: `perf_1m` ohne `perf_w`
 *   Art         up „Dreht hoch“ (davor unter −`UM.flat` %) · run „Zieht an“ · tip „Kippt“ (davor über +`UM.flat` %) · down „Fällt weiter“
 *   Titel       ohne Auge, ab `UM.min` Prozentpunkten und `UM.z` Stärke. ATRP unter `UM.minAtr` = Kurs steht nach einem Übernahmeangebot fest, fällt weg
 *   Reihenfolge Stärke, bei Wechseln (up, tip) plus Stärke der Bewegung davor
 *   Signal      maßgebliches Chartsignal des Titels (`cardSignal`), Alter bis `UM.sigDays` Handelstage; eigene Arten sigup · sigdown über alle Titel ohne Auge, auch ohne
 *               starke Bewegung. Reihenfolge Formation, SMA200, Trend-Ampel, je frischer desto weiter vorn (seit 31.12.2026, Vorgabe David)
 *   Formation   `forms`: alle Titel ohne Auge mit aktueller Chartformation, `p.form` = { key, state } (seit 31.12.2026, Vorgabe David: Kacheln je Formation)
 *   Gruppe      Sub-Sektor ab `UM.groupN` Titeln (hier auch mit Auge): mindestens `UM.share` bewegen sich gleich, Median ab `UM.groupMin` Punkten
 *
 * Rückblick (Projektdokument `claude/umbrueche-konzepttest.md`): gute Übersicht, keine Prognose (46 % liefen in dieselbe Richtung weiter).
 */
import { isEtf } from './instrument-type.js?v=20260831a';
import { regionOf } from './score-neu.js?v=20261225d';
import { trendLight, TL_STATE } from './trend-light.js?v=20261229c';
import { cardSignal } from './card-signal.js?v=20261231zc';
import { formationOf } from './formation-store.js?v=20261231zc';
import { groupName } from './dyn-groups.js?v=20261229f';
import { isinCountry } from './isin-country.js?v=20261226n';

export const UM = { min: 3, z: 0.4, flat: 2, minAtr: 0.8, groupN: 5, share: 0.6, groupMin: 2, groups: 3, newDays: 7, vol: 2, regionN: 10, crossDays: 4, earnDays: 7, maxAge: 5, newsDays: 7, sigDays: 5 };
export const KINDS = [
  { key: 'up', label: 'Dreht hoch', icon: 'trendingUp', hint: 'davor schwach, jetzt aufwärts' }, { key: 'run', label: 'Zieht an', icon: 'trendingUp', hint: 'davor stabil oder stark, jetzt weiter aufwärts' },
  { key: 'tip', label: 'Kippt', icon: 'trendingDown', hint: 'davor stark, jetzt abwärts' }, { key: 'down', label: 'Fällt weiter', icon: 'trendingDown', hint: 'davor schwach oder stabil, jetzt abwärts' },
];
/** Frische Chartsignale, unabhängig von der Stärke der Bewegung. */
export const SIGS = [{ key: 'sigup', label: 'Signal aufwärts', icon: 'activity', hint: 'frisches Chartsignal nach oben' }, { key: 'sigdown', label: 'Signal abwärts', icon: 'activity', hint: 'frisches Chartsignal nach unten' }];
const SIG_RANK = { form: 0, sma: 1, light: 2 };
const DAY = 864e5;
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const median = (a) => { const s = a.filter((v) => v != null).sort((x, y) => x - y), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const de = (v) => Math.abs(v).toFixed(1).replace('.', ',');

/** Kreuzung der SMA200 in den letzten Handelstagen aus `tv_data.sma_hist` ([Tag, 20, 50, 100, 200, Schluss], neueste zuerst): 1 | -1 | 0. */
export function cross200(hist) {
  const s = (Array.isArray(hist) ? hist : []).slice(0, UM.crossDays).map((r) => (num(r?.[4]) && num(r[5]) ? Math.sign(r[5] - r[4]) : 0));
  return s[0] && s.slice(1).some((x) => x === -s[0]) ? s[0] : 0;
}
/** Verlauf aus fünf Kurspunkten (vor 3 Monaten, 1 Monat, 1 Woche, 1 Tag, jetzt), jetzt = 100; ohne Kerzen bei jedem Titel möglich. */
export function pathOf(tv) {
  const at = (p) => (num(p) != null && num(p) > -100 ? 100 / (1 + num(p) / 100) : null);
  return [at(tv.perf_3m), at(tv.perf_1m), at(tv.perf_w), at(tv.change_1d), 100];
}
/** Firmensitz: gespeicherter Sitz (`biz.cc`), sonst Land der ISIN. Bei US-Hinterlegungsscheinen stünde dort sonst USA. */
export const seatOf = (c) => c.biz?.cc ?? isinCountry(c.isin);

const LIGHT = { up: 'Trend jetzt aufwärts', up_risk: 'Aufwärtstrend droht zu kippen', side: null, down_turn: 'Abwärtstrend könnte drehen', down: 'Trend jetzt abwärts' };
const RANK = (k) => TL_STATE[k]?.rank ?? 0;
/** Zeichen im Kurs, Klartext, nur was zur Richtung passt; höchstens drei. */
function reasons(p, now) {
  const t = p.c.tv_data ?? {}, out = [], earn = num(t.earnings_last_date), age = earn ? (now - earn * 1000) / DAY : null;
  if (age != null && age >= 0 && age <= UM.earnDays) out.push(`Quartalszahlen am ${new Date(earn * 1000).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`);
  const l = trendLight(p.c, now);
  const turn = l?.fresh ? Math.sign(RANK(l.key) - RANK(l.prev)) : 0;
  if (turn && p.sig?.kind !== 'light' && (!p.dir || turn === p.dir)) out.push(LIGHT[l.key] ?? (turn > 0 ? 'Abwärtstrend beendet' : 'Aufwärtstrend beendet'));
  const x = cross200(t.sma_hist);
  if (x && p.sig?.kind !== 'sma' && (!p.dir || x === p.dir)) out.push(x > 0 ? 'jetzt über SMA200' : 'jetzt unter SMA200');
  if (p.vol >= UM.vol) out.push(`Volumen ${de(p.vol)}-fach`);
  return out.slice(0, 3);
}
const SIG = new WeakMap();
/** Dieselben Zeichen für einen beliebigen Titel, ohne Richtung (Kartenansicht der Liste); je Datenstand einmal gerechnet. */
export function signalsOf(c, now = Date.now()) {
  const t = c.tv_data;
  if (!t) return [];
  if (!SIG.has(t)) { const v = num(t.volume), a = num(t.average_volume_30d_calc); SIG.set(t, reasons({ c, dir: 0, vol: v && a ? v / a : null }, now)); }
  return SIG.get(t);
}

/**
 * @param {Array<{id, bucket, cand}>} pool  Einträge wie `briefingCandidates` in app.js
 * @returns {{ n, noEye, moving, kinds: {up, run, tip, down}, groups, fresh, noData, at }}
 *   Punkte: { id, hit, bucket, c, w, day, before, rel, z, dir, kind, sub, isNew, vol, why }
 */
export function upheaval(pool, now = Date.now()) {
  const seen = new Set(), pts = [];
  for (const e of pool ?? []) {
    const c = e.cand;
    if (!c || e.bucket === 'export' || seen.has(e.id)) continue;
    seen.add(e.id);
    if (isEtf(c)) continue;
    const t = c.tv_data ?? {}, first = Date.parse(c.first_discovered_at ?? ''), w = num(t.perf_w), m = num(t.perf_1m), v = num(t.volume), a = num(t.average_volume_30d_calc);
    pts.push({ id: e.id, hit: e, bucket: e.bucket, c, w, atrp: num(t.atrp), day: num(t.change_1d), before: w == null || m == null || w <= -100 ? null : ((1 + m / 100) / (1 + w / 100) - 1) * 100,
      vol: v && a ? v / a : null, at: Date.parse(t.fetched_at ?? '') || 0, region: regionOf(c.exchange), sub: c.sub_sector || null,
      eye: e.bucket === 'watch' && !!c.watch_flag, isNew: Number.isFinite(first) && now - first <= UM.newDays * DAY });
  }
  const forms = []; for (const p of pts) { const x = p.eye ? null : formationOf(p.c, now)?.best; if (x) { p.form = { key: x.key, state: x.state }; forms.push(p); } }
  // Veraltete Kurse (nicht mehr abrufbar) würden alte Wochen als aktuelle Bewegung zeigen.
  const at = pts.reduce((x, p) => Math.max(x, p.at), 0), ok = pts.filter((p) => p.w != null && p.atrp > 0 && at - p.at <= UM.maxAge * DAY);
  const mid = (get) => { const all = median(ok.map(get)) ?? 0, o = {}; for (const r of ['US', 'EU']) { const l = ok.filter((p) => p.region === r); o[r] = l.length >= UM.regionN ? median(l.map(get)) ?? 0 : all; } return o; };
  const mw = mid((p) => p.w), mb = mid((p) => p.before);
  for (const p of ok) {
    p.rel = p.w - mw[p.region]; p.z = p.rel / (p.atrp * Math.sqrt(5)); p.dir = Math.sign(p.rel);
    p.zb = p.before == null ? 0 : (p.before - mb[p.region]) / (p.atrp * Math.sqrt(16));
  }
  const live = ok.filter((p) => p.atrp >= UM.minAtr), bySub = new Map(), groups = [];
  for (const p of live) if (p.sub) (bySub.get(p.sub) ?? bySub.set(p.sub, []).get(p.sub)).push(p);
  for (const [key, list] of bySub) {
    if (list.length < UM.groupN) continue;
    const med = median(list.map((p) => p.rel)), dir = Math.sign(med), k = list.filter((p) => p.z * dir >= UM.z).length;
    if (Math.abs(med) < UM.groupMin || k / list.length < UM.share) continue;
    groups.push({ key, label: groupName(key), dir, n: list.length, k, med, day: median(list.map((p) => p.day)), list });
  }
  groups.sort((x, y) => Math.abs(y.med) - Math.abs(x.med));

  const kinds = { up: [], run: [], tip: [], down: [] }, signals = { sigup: [], sigdown: [] };
  for (const p of live) {
    if (p.eye) continue;
    const s = cardSignal(p.c, now);
    if (s?.dir && s.ago <= UM.sigDays) { p.sig = s; signals[s.dir > 0 ? 'sigup' : 'sigdown'].push(p); } else if (s && !s.dir) p.sig = s;   // ohne Richtung nur in den Einzelheiten
    p.why = reasons(p, now);
  }
  for (const l of Object.values(signals)) l.sort((x, y) => SIG_RANK[x.sig.kind] - SIG_RANK[y.sig.kind] || x.sig.ago - y.sig.ago || Math.abs(y.z) - Math.abs(x.z));
  for (const p of live) {
    // Die eigene Bewegung muss zur Einordnung passen: +1 % in einem schwachen Markt ist kein „Zieht an“.
    if (p.eye || Math.abs(p.rel) < UM.min || Math.abs(p.z) < UM.z || p.w * p.dir <= 0) continue;
    const b = p.before ?? 0;
    p.kind = p.dir > 0 ? (b < -UM.flat ? 'up' : 'run') : (b > UM.flat ? 'tip' : 'down');
    kinds[p.kind].push(p);
  }
  for (const k of Object.keys(kinds)) { const s = (p) => Math.abs(p.z) + (k === 'up' || k === 'tip' ? Math.min(Math.abs(p.zb), 3) : 0); kinds[k].sort((x, y) => s(y) - s(x)); }
  return { n: pts.length, noEye: pts.filter((p) => !p.eye).length, moving: Object.values(kinds).reduce((s, l) => s + l.length, 0), kinds: { ...kinds, ...signals }, groups: groups.slice(0, UM.groups),
    forms, fresh: pts.filter((p) => p.isNew), noData: pts.length - ok.length, at };
}

/* ── Meldung je Titel ─────────────────────────────────────────────────────── */
const DULL = /\b(financial calendar|finanzkalender|form 8\.3|form 8\.5|weekly recap|key facts|holding\(s\) in company|total voting rights|transaction in own shares|director\/pdmr|annual .{0,30}conference|to (?:participate|present) (?:in|at)|stocks? to watch|etfs?\b|top \d+|\d+ stocks|best .{0,20}stocks|dividend (?:stocks|growth))/i;
const HOT = /\b(results?|earnings|guidance|forecast|outlook|raises?|cuts?|upgrad|downgrad|price target|initiat|acqui|merger|takeover|offer|buyout|deal|contract|award|approv|fda|trial|phase|court|ruling|lawsuit|settle|patent|recall|financing|offering|convertible|buyback|resign|appoint|ceo|cfo|stake|buys|sells|plunge|surge|jump|slump|soar|drop|hebt|senkt|zahlen|prognose|übernahme|auftrag|gewinn|umsatz)/i;
const words = (s) => String(s ?? '').toLowerCase().replace(/[^a-zäöüß0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !/^(inc|corp|group|holding|holdings|company|limited|class|international|technologies|systems|pharmaceuticals|therapeutics)$/.test(w));
/** Aussagekräftigste Meldung der letzten Tage oder null. Pflichtmeldungen und Sammelartikel zählen nicht, die Firma muss genannt sein. */
export function pickNews(items, c, now = Date.now()) {
  const name = words(c.name)[0], sym = String(c.symbol ?? '').toUpperCase();
  let best = null;
  for (const it of items ?? []) {
    const age = (now - Date.parse(it.date ?? '')) / DAY, t = String(it.title ?? '').replace(/\s*>\s*[A-Z.]+(?:\s+[A-Z.]+)*$/, '').trim();
    if (!t || !(age >= -1 && age <= UM.newsDays) || DULL.test(t) || t.endsWith('?')) continue;   // Fragen („Can X drive growth?“) sind Meinungsartikel
    const named = (name && t.toLowerCase().includes(name)) || new RegExp(`\\b${sym.replace(/[^A-Z0-9]/g, '')}\\b`).test(t);
    if (!named) continue;
    const s = (HOT.test(t) ? 3 : 0) + (/reuters|dpa|dow jones/i.test(it.source ?? '') ? 1 : 0) - age * 0.45 - (t.length > 110 ? 2 : 0);
    if (!best || s > best.s) best = { s, title: t, date: it.date, url: it.source_url ?? null, source: it.source ?? null };
  }
  return best;
}
