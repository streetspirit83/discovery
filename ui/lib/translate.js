/**
 * Maschinelle Übersetzung Englisch → Deutsch ohne KI-Chat, ohne Schlüssel und ohne eigenes Backend (seit 29.12.2026, Vorgabe David).
 * Beide Dienste erlauben den Aufruf direkt aus dem Browser: zuerst der öffentliche Endpunkt von Google Translate (inoffiziell, ohne Zusage),
 * bei Ausfall MyMemory (offiziell kostenlos, 5.000 Zeichen je Tag). Fällt beides aus, bleibt der Originaltext: `null` an der Stelle.
 * Es gehen nur öffentliche Texte hinaus (Schlagzeilen, Firmenbeschreibungen), nie eigene Daten.
 */
const G = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=de&dt=t&q=';
const M = 'https://api.mymemory.translated.net/get?langpair=en%7Cde&q=';
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

async function google(lines) {
  const r = await fetch(G + encodeURIComponent(lines.join('\n')));
  if (!r.ok) throw new Error(`Google HTTP ${r.status}`);
  const out = (await r.json())[0].map((x) => x[0] ?? '').join('').split('\n').map(clean);
  if (out.length !== lines.length) throw new Error('Zeilenzahl passt nicht');
  return out;
}
async function myMemory(line) {
  const r = await fetch(M + encodeURIComponent(line.slice(0, 480))), j = await r.json();
  if (!r.ok || Number(j.responseStatus) !== 200 || j.quotaFinished) throw new Error(`MyMemory ${j.responseStatus ?? r.status}`);
  return clean(j.responseData?.translatedText).replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}
/** Pakete, damit die Adresse kurz bleibt. */
export function packs(list, max = 1400) {
  const out = [[]]; let n = 0;
  for (const s of list) { if (n && n + s.length > max) { out.push([]); n = 0; } out.at(-1).push(s); n += s.length + 1; }
  return out.filter((p) => p.length);
}
/** Übersetzt eine Liste; gleiche Länge und Reihenfolge, `null` wo keine Übersetzung kam. */
export async function translateDe(texts, { pause = 0 } = {}) {
  const src = texts.map(clean), res = new Map();
  for (const p of packs([...new Set(src.filter(Boolean))])) {
    try { (await google(p)).forEach((t, i) => t && res.set(p[i], t)); }
    catch { for (const s of p) { try { res.set(s, await myMemory(s)); } catch { break; } } }
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  return src.map((s) => res.get(s) ?? null);
}

const KEY = 'discovery_tr_de', KEEP = 400;
let mem = null;
const load = () => { if (!mem) { try { mem = new Map(JSON.parse(localStorage.getItem(KEY)) ?? []); } catch { mem = new Map(); } } return mem; };
/** Wie `translateDe`, merkt sich je Gerät die letzten Übersetzungen. */
export async function translateCached(texts) {
  const m = load(), miss = [...new Set(texts.map(clean).filter((s) => s && !m.has(s)))];
  if (miss.length) {
    (await translateDe(miss)).forEach((t, i) => t && m.set(miss[i], t));
    try { localStorage.setItem(KEY, JSON.stringify([...m].slice(-KEEP))); } catch { /* Speicher voll: gilt für die Sitzung */ }
  }
  return texts.map((s) => m.get(clean(s)) ?? null);
}
export const cachedDe = (s) => load().get(clean(s)) ?? null;
