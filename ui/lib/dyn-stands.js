/**
 * Zeitstände der Dynamik (seit 25.12.2026, Vorgabe David): Wohin ist ein Titel seit dem Vormittag, seit gestern oder in 5 Tagen gewandert?
 * Reine Logik, kein Netz. Genutzt von Briefing › Heute (`components/dynamics-bands.js`) und dem Lauf `tools/dynamics/run.mjs`.
 *
 * Lage je Titel: `x` = (Tagesveränderung − Median des Marktes) ÷ ATR in %, `rel` = Volumen gegen den üblichen Titel (live-dynamics.js).
 * Schwellen an 1.500 US-Aktien gesetzt (Schluss 24.12.2026, halber Handelstag): 80 % liegen zwischen −0,35 und +0,35 ATR. Nachprüfung offen.
 *
 * Speicher: STATE-Blob `dynamics` { stands: [ { at, src: 'auto'|'app', day, slot?, pre?, closed?, t: { "SYM:BÖRSE": "x·100,rel·100,chg·100" } } ] }, neueste zuerst.
 * `chg` = Tagesveränderung in % (seit 26.12.2026, ältere Stände ohne), `day` = Handelstag, `slot` = '15' | '20' beim automatischen Lauf, `pre` = Zahl der US-Titel
 * mit Vorbörsenkurs, `closed` = weggelassene Titel, deren Börse zu war. Die beiden jüngsten
 * Tage behalten bis zu `DS.perDay` Stände, ältere nur den letzten, höchstens `DS.days` Tage. Reine Anzeige: zählt in keinem Score.
 */
export const DS = { mid: 0.25, far: 0.5, loud: 1.5, perDay: 8, days: 7, minGapMs: 10 * 60e3, lookbackMs: 45 * 60e3 };

export const STAGES = [
  { key: 'push',   label: 'Schub',     tone: 'pos' },
  { key: 'strong', label: 'stark',     tone: 'pos' },
  { key: 'flat',   label: 'neutral',   tone: 'muted' },
  { key: 'weak',   label: 'schwach',   tone: 'neg' },
  { key: 'sell',   label: 'Abverkauf', tone: 'neg' },
];
/** Stufe 0 (Schub) … 4 (Abverkauf). */
export function stageOf(x, rel) {
  if (x >= DS.mid) return x >= DS.far && rel >= DS.loud ? 0 : 1;
  if (x <= -DS.mid) return x <= -DS.far && rel >= DS.loud ? 4 : 3;
  return 2;
}

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const clock = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
const wday = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', weekday: 'short' });
export const dayOf = (at) => berlin.format(new Date(at));
export const timeLabel = (at) => clock.format(new Date(at));

/** Punkte [{ key, x, rel }] → Stand. */
export function packStand(points, at = new Date().toISOString(), src = 'app', meta = {}) {
  const t = {};
  for (const p of points) if (Number.isFinite(p.x) && Number.isFinite(p.rel)) t[p.key] = `${Math.round(p.x * 100)},${Math.round(p.rel * 100)}${Number.isFinite(p.chg) ? `,${Math.round(p.chg * 100)}` : ''}`;
  return { at, src, ...meta, t };
}
/** Lage eines Titels in einem Stand → { x, rel, chg } oder null; `chg` fehlt in Ständen vor dem 26.12.2026. */
export function posIn(stand, key) {
  const v = stand?.t?.[key];
  if (!v) return null;
  const [x, rel, chg] = v.split(',').map(Number);
  return Number.isFinite(x) && Number.isFinite(rel) ? { x: x / 100, rel: rel / 100, ...(Number.isFinite(chg) ? { chg: chg / 100 } : {}) } : null;
}

/** Trägt der Stand Tagesveränderungen (ab 26.12.2026)? */
export const hasChange = (s) => { const v = Object.values(s?.t ?? {})[0]; return !!v && v.split(',').length > 2; };

/** Nur Titel vom jüngsten Handelstag der Liste: { day, points, closed, pre }. Wessen Börse zu war, trüge sonst die Bewegung des Vortags ein. */
export function currentOnly(points) {
  const day = points.reduce((m, p) => (p.day && p.day > m ? p.day : m), '');
  const use = points.filter((p) => !p.day || p.day === day);
  return { day: day || null, points: use, closed: points.length - use.length, pre: use.filter((p) => p.pre).length };
}

/** Zeitfenster des automatischen Laufs in Berlin: 15:00–19:59 → '15', ab 20:00 → '20', davor null. Ein verspäteter Start holt den Stand mit seiner echten Uhrzeit nach. */
export function slotOf(now = new Date()) {
  const h = Number(timeLabel(now).slice(0, 2));
  return h >= 20 ? '20' : h >= 15 ? '15' : null;
}
export const slotDone = (stands, slot, now = new Date()) => (stands ?? []).some((s) => s.slot === slot && dayOf(s.at) === dayOf(now));

/** Hat sich seit dem Stand etwas bewegt? Ausserhalb des Handels liefert der Scanner dieselben Werte, dann lohnt kein neuer Stand. */
export function isSame(a, b) {
  const keys = Object.keys(a?.t ?? {}).filter((k) => b?.t?.[k]);
  return keys.length >= 5 && keys.filter((k) => a.t[k] === b.t[k]).length / keys.length >= 0.97;
}

/** Neuen Stand einsortieren und kürzen. Unveränderte Werte ergeben keinen Stand, einer binnen `minGapMs` ersetzt den vorigen desselben Tages. */
export function addStand(stands, neu) {
  let list = [...(stands ?? [])].filter((s) => s?.at && s.t).sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!neu || !Object.keys(neu.t).length) return list;
  if (list[0] && isSame(neu, list[0])) return list;
  if (list[0] && dayOf(list[0].at) === dayOf(neu.at) && Math.abs(Date.parse(neu.at) - Date.parse(list[0].at)) < DS.minGapMs) list = list.slice(1);
  list = [neu, ...list].sort((a, b) => (a.at < b.at ? 1 : -1));
  const days = [...new Set(list.map((s) => dayOf(s.at)))].slice(0, DS.days);
  return days.flatMap((d, i) => list.filter((s) => dayOf(s.at) === d).slice(0, i < 2 ? DS.perDay : 1));
}

/** Wählbare Vergleichsstände: erster und jüngster früherer Stand des Tages, letzter eines früheren Tages, ältester bis 7 Tage. */
export function windowsOf(stands, now = Date.now()) {
  const list = (stands ?? []).filter((s) => now - Date.parse(s.at) >= DS.lookbackMs);
  const today = dayOf(now), same = list.filter((s) => dayOf(s.at) === today), old = list.filter((s) => dayOf(s.at) !== today);
  const out = [], add = (key, label, stand) => { if (stand && !out.some((w) => w.stand === stand)) out.push({ key, label, stand }); };
  add('last', same[0] && `Seit ${timeLabel(same[0].at)}`, same[0]);
  add('first', same.length && `Seit ${timeLabel(same[same.length - 1].at)}`, same[same.length - 1]);
  add('day', old[0] && `Seit ${wday.format(new Date(old[0].at)).replace('.', '')} ${timeLabel(old[0].at)}`, old[0]);
  const wk = old[old.length - 1], n = wk ? Math.round((Date.parse(today) - Date.parse(dayOf(wk.at))) / 864e5) : 0;
  if (n >= 3) add('week', `${n} Tage`, wk);
  return out;
}

/** Stand etwa in der Mitte zwischen `from` und jetzt (für den Fahrplan mit drei Spalten) oder null. */
export function midStand(stands, from, now = Date.now()) {
  if (!from) return null;
  const a = Date.parse(from.at), goal = (a + now) / 2;
  return (stands ?? []).filter((s) => Date.parse(s.at) > a && now - Date.parse(s.at) >= DS.lookbackMs)
    .sort((p, q) => Math.abs(Date.parse(p.at) - goal) - Math.abs(Date.parse(q.at) - goal))[0] ?? null;
}

/**
 * Fahrplan: Spalten von alt nach neu, je Spalte die Titel-IDs je Stufe, dazwischen die Wechsel.
 * Gezählt werden nur Titel mit Werten in allen Spalten. `points` = heutige Punkte { id, key, x, rel }.
 */
export function flowOf(points, stands) {
  const rows = points.map((p) => ({ id: p.id, st: [...stands.map((s) => posIn(s, p.key)), p].map((v) => (v ? stageOf(v.x, v.rel) : null)) })).filter((r) => r.st.every((v) => v != null));
  const n = stands.length + 1;
  const cols = Array.from({ length: n }, (_, c) => STAGES.map((_s, i) => rows.filter((r) => r.st[c] === i).map((r) => r.id)));
  const links = Array.from({ length: n - 1 }, (_, c) => {
    const m = new Map();
    for (const r of rows) { const k = `${r.st[c]}>${r.st[c + 1]}`; if (!m.has(k)) m.set(k, { from: r.st[c], to: r.st[c + 1], ids: [] }); m.get(k).ids.push(r.id); }
    return [...m.values()];
  });
  return { n: rows.length, cols, links };
}

const median = (a) => { const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return !s.length ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const TREND = { min: 3, med: 0.25, share: 0.7, rel: 1.1, max: 5, overlap: 0.6 };

function measure(list) {
  if (list.length < TREND.min) return null;
  const med = median(list.map((p) => p.x)), rel = median(list.map((p) => p.rel)), dir = Math.sign(med);
  const share = list.filter((p) => Math.sign(p.x) === dir).length / list.length;
  return { med, rel, dir, share, hit: Math.abs(med) >= TREND.med && share >= TREND.share && rel >= TREND.rel };
}

/**
 * Kuratierte Trends nach festen Regeln, ohne KI: mindestens 3 Titel eines Sub-Sektors oder Themas gemeinsam ≥ 0,25 ATR vom Markt weg, 70 % in dieselbe
 * Richtung, Volumen ≥ 1,1× üblich. Höchstens 5; Gruppen mit weitgehend denselben Titeln zählen einmal. Status gegen den Vergleichsstand:
 * neu · hält an · dreht (war auffällig und ist jetzt auf der anderen Seite) · null ohne Vergleich.
 * `points`: { id, key, x, rel, sector, sub, focus:[{key,label}] }
 */
export function trendsOf(points, prev = null) {
  const groups = new Map();
  const add = (key, g, p) => { if (!groups.has(key)) groups.set(key, { ...g, key, list: [] }); groups.get(key).list.push(p); };
  for (const p of points) {
    if (p.sub) add(`s:${p.sector}\u0001${p.sub}`, { kind: 'sub', label: p.sub, sector: p.sector, sub: p.sub }, p);
    for (const f of p.focus ?? []) add(`t:${f.key}`, { kind: 'theme', label: f.label, theme: f.key }, p);
  }
  const found = [];
  for (const g of groups.values()) {
    const now = measure(g.list);
    if (!now) continue;
    const before = prev ? measure(g.list.map((p) => posIn(prev, p.key)).filter(Boolean)) : null;
    const turned = !!before?.hit && now.dir !== before.dir && Math.abs(now.med) >= 0.1;
    if (!now.hit && !turned) continue;
    const list = [...g.list].sort((a, b) => now.dir * (b.x - a.x));
    found.push({ ...g, list, ids: list.map((p) => p.id), ...now, before: before?.med ?? null, status: turned ? 'dreht' : !before ? null : before.hit ? 'hält an' : 'neu',
      rank: (Math.abs(now.med) + (turned ? 0.2 : 0)) * Math.sqrt(list.length) * Math.min(now.rel, 2) });
  }
  found.sort((a, b) => b.rank - a.rank);
  const out = [];
  for (const t of found) {
    const ids = new Set(t.ids);
    if (out.some((o) => o.ids.filter((i) => ids.has(i)).length / Math.min(o.ids.length, ids.size) >= TREND.overlap)) continue;
    out.push(t);
    if (out.length >= TREND.max) break;
  }
  return out;
}
