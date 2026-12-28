/**
 * Netlify Function: ls-quotes (seit 28.12.2026, Vorgabe David)
 * POST /api/ls-quotes  { items: ["41780", "US67066G1040", …] } – LS-Instrument-ID oder ISIN, höchstens 60 je Aufruf
 *   → { ok, q: { "<item>": [Kurs EUR, Vortag, Zeitstempel, Instrument-ID] }, miss: ["<item>", …] }
 *
 * Bündelt, was die App sonst je Titel einzeln über die scrape-proxy holte: ein Aufruf statt 60, übertragen werden nur vier Zahlen statt 7 KB je Titel.
 * Gemessen (28.12.2026): Lang & Schwarz liefert 40 Abrufe parallel ohne Bremse, 120 Titel in 1,8 s.
 * Zeitstempel sind Berliner Ortszeit, als UTC verpackt (wie überall bei LS).
 */
const MAX = 60, PARALLEL = 30, TIMEOUT_MS = 5000, BUDGET_MS = 8000;
const ID_RE = /^\d{1,12}$/, ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
const HEADERS = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-discovery-secret' };
const respond = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });

async function getJson(path) {
  const r = await fetch(`https://www.ls-tc.de/_rpc/json/${path}`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return r.ok ? r.json() : null;
}

/** Antwort des Intraday-Charts → [Kurs, Vortag, Zeitstempel] oder null. */
export function quoteOf(data) {
  const pts = data?.series?.intraday?.data;
  const last = Array.isArray(pts) ? pts.findLast((p) => Array.isArray(p) && p[1] > 0) : null;
  if (!last) return null;
  const prev = (data?.info?.plotlines ?? []).find((p) => p.id === 'previousDay')?.value;
  return [last[1], prev > 0 ? prev : null, last[0]];
}

async function quote(item) {
  let id = item;
  if (!ID_RE.test(item)) id = (await getJson(`.lstc/instrument/search/main?q=${item}&localeId=2`))?.find?.((x) => String(x.isin).toUpperCase() === item)?.instrumentId;
  if (id == null) return null;
  const q = quoteOf(await getJson(`instrument/chart/dataForInstrument?instrumentId=${id}&series=intraday`));
  return q ? [...q, Number(id)] : null;
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: HEADERS });
  if (req.method !== 'POST') return respond(405, { ok: false, error: 'Method not allowed' });
  const secret = req.headers.get('x-discovery-secret');
  if (!secret || secret !== process.env.DISCOVERY_SECRET) return respond(401, { ok: false, error: 'Unauthorized' });
  const body = await req.json().catch(() => null);
  const items = [...new Set((Array.isArray(body?.items) ? body.items : []).map((x) => String(x).toUpperCase()).filter((x) => ID_RE.test(x) || ISIN_RE.test(x)))].slice(0, MAX);
  if (!items.length) return respond(400, { ok: false, error: 'items fehlt' });
  const q = {}, miss = [], end = Date.now() + BUDGET_MS;
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      const r = Date.now() < end ? await quote(item).catch(() => null) : null;
      if (r) q[item] = r; else miss.push(item);
    }
  }));
  return respond(200, { ok: true, q, miss });
}
