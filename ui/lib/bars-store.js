/**
 * Kerzen getrennt von den Listen (seit 31.12.2026, Vorgabe David) — reine Logik, gemeinsam für App, Netlify-Funktionen und Läufe.
 *
 * Blob `bars` (Backend) = { bars: { [Kandidaten-ID]: gepacktes `swing_analysis` } }. In den Listen steht statt `swing_analysis` nur `line`:
 *   { to: letzter Kerzentag, c: letzte 64 Schlusskurse, s: SMA200 dazu } — genug für die Kurslinie der ersten Zeichnung.
 * Nach dem Laden hängt `attachBars` die Kerzen wieder an jeden Titel; alle Rechnungen lesen weiter `c.swing_analysis`.
 * Gepackt = `ohlc` spaltenweise statt je Kerze ein Objekt, Preise auf 7 Stellen (Yahoo liefert 32-Bit-Zahlen, mehr steckt nicht drin).
 */
export const LINE_N = 64;
const r7 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(7)) : null);
const r6 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(6)) : null);

export function packBars(a) {
  if (!a || typeof a !== 'object') return null;
  const o = a.ohlc, b = a.bias_history?.series, out = { ...a };
  if (Array.isArray(o)) out.ohlc = { d: o.map((x) => x.date), o: o.map((x) => r7(x.o)), h: o.map((x) => r7(x.h)), l: o.map((x) => r7(x.l)), c: o.map((x) => r7(x.c)), v: o.map((x) => x.v ?? null) };
  if (Array.isArray(b) && b.length && b.every((x) => x && Object.keys(x).length === 2 && 'd' in x && 'b' in x)) out.bias_history = { ...a.bias_history, series: null, cols: { d: b.map((x) => x.d), b: b.map((x) => x.b) } };
  return out;
}
export function unpackBars(p) {
  if (!p) return null;
  const o = p.ohlc, b = p.bias_history?.cols, out = { ...p };
  if (o && !Array.isArray(o)) out.ohlc = o.d.map((date, i) => ({ date, o: o.o[i], h: o.h[i], l: o.l[i], c: o.c[i], v: o.v[i] }));
  if (b) { const { cols, ...rest } = p.bias_history; out.bias_history = { ...rest, series: b.d.map((d, i) => ({ d, b: b.b[i] })) }; }
  return out;
}
/** Kurze Kurslinie für die Liste oder null. */
export function lineOf(a) {
  const o = a?.ohlc; if (!Array.isArray(o) || !o.length) return null;
  const s = a.sma?.[200], ok = s?.length === o.length;
  return { to: String(o.at(-1).date).slice(0, 10), c: o.slice(-LINE_N).map((x) => r6(x.c)), s: ok ? s.slice(-LINE_N) : [] };
}
const at = (a) => Date.parse(a?.checked_at ?? '') || 0;

/**
 * Kerzen an Titel hängen, erst beim Zugriff entpackt. Standard: nicht-aufzählbar, landet also nie in einem Blob oder im Zwischenspeicher.
 * `plain` (Läufe, Netlify) setzt ein normales Feld. Eigene Kerzen am Titel bleiben, solange sie nicht älter sind. → Zahl der Titel mit neuen Kerzen
 */
export function attachBars(cands, doc, { plain = false } = {}) {
  const bars = doc?.bars; if (!bars) return 0;
  let n = 0;
  for (const c of cands ?? []) {
    const p = bars[c?.id]; if (!p) continue;
    const d = Object.getOwnPropertyDescriptor(c, 'swing_analysis');
    if (d?.get ? d.get.packed === p : d?.value && at(d.value) >= at(p)) continue;
    n++;
    if (plain) { c.swing_analysis = unpackBars(p); continue; }
    let v, done = false;
    const get = () => { if (!done) { v = unpackBars(p); done = true; } return v; };
    get.packed = p;
    Object.defineProperty(c, 'swing_analysis', { configurable: true, enumerable: false, get, set: (x) => { Object.defineProperty(c, 'swing_analysis', { value: x, writable: true, configurable: true, enumerable: false }); } });
  }
  return n;
}
/** Kopie eines Titels wie `{ ...c, ...patch }`, aber mit den angehängten Kerzen (nicht-aufzählbare Felder gehen beim Kopieren sonst verloren). */
export function copyOf(c, patch = {}) {
  const o = { ...c, ...patch }, d = Object.getOwnPropertyDescriptor(c, 'swing_analysis');
  if (d && !d.enumerable && !('swing_analysis' in patch)) Object.defineProperty(o, 'swing_analysis', d.get ? { configurable: true, enumerable: false, get: d.get, set: (x) => Object.defineProperty(o, 'swing_analysis', { value: x, writable: true, configurable: true, enumerable: false }) } : d);
  return o;
}

/* ── Serverseite (storage.js) ── */
/** Schickt eine App-Fassung `swing_analysis` an eine umgezogene Liste (`doc.lite`), wandert es in den Kerzen-Speicher. `ups` [{ candidate_id, updates }] → { ups, items } */
export function liftBars(doc, ups) {
  if (!doc?.lite) return { ups, items: null };
  const items = {}; let any = false;
  const out = ups.map((u) => {
    if (!u?.updates || !('swing_analysis' in u.updates)) return u;
    const { swing_analysis: a, ...rest } = u.updates; any = true;
    items[u.candidate_id] = a ? (Array.isArray(a.ohlc) ? packBars(a) : a) : null;
    return { ...u, updates: { ...rest, line: a ? lineOf(unpackBars(a)) : null } };
  });
  return { ups: out, items: any ? items : null };
}
/** Einträge einsetzen; null löscht. */
export function patchBars(barsDoc, items) {
  barsDoc.bars ??= {}; delete barsDoc.snapshots;
  let n = 0; for (const [id, p] of Object.entries(items ?? {})) { if (p) barsDoc.bars[id] = p; else delete barsDoc.bars[id]; n++; }
  return n;
}
/** Umzug, Schritt 1: Kerzen einer Liste kopieren, die Liste bleibt unverändert. Jüngere Einträge im Speicher bleiben. */
export function copyToBars(doc, barsDoc) {
  const items = {};
  for (const c of doc.candidates ?? []) if (c.swing_analysis && at(c.swing_analysis) >= at(barsDoc.bars?.[c.id])) items[c.id] = packBars(c.swing_analysis);
  return patchBars(barsDoc, items);
}
/** Umzug, Schritt 2: Kerzen aus der Liste nehmen (vorher `copyToBars`). Ohne Eintrag im Speicher bleibt der Titel, wie er ist. */
export function cutFromList(doc, barsDoc) {
  let n = 0;
  for (const c of doc.candidates ?? []) { if (!('swing_analysis' in c) || (c.swing_analysis && !barsDoc.bars?.[c.id])) continue; c.line = lineOf(c.swing_analysis); delete c.swing_analysis; n++; }
  doc.lite = true; return n;
}
/** Rückweg: Kerzen wieder in die Liste. */
export function pasteToList(doc, barsDoc) {
  let n = 0;
  for (const c of doc.candidates ?? []) { const p = barsDoc.bars?.[c.id]; if (p) { c.swing_analysis = unpackBars(p); n++; } delete c.line; }
  delete doc.lite; return n;
}
