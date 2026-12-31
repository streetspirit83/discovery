/**
 * Startzeit der Kartenansicht (headless, Handy, CPU 4× gedrosselt, optional 4G): erste Karte, erste Kurslinie, Neuzeichnungen, dann eine Karte aufklappen
 * und messen, wann die Kursgrafik steht. Schreibzugriffe auf die Blobs werden abgefangen.
 */
import { chromium } from 'playwright';
const U = 'https://streetspirit83.github.io/discovery/', B = process.env.DISCOVERY_BACKEND_URL;
const browser = await chromium.launch();
for (const [bucket, net] of [['watch', '4g'], ['all', '4g'], ['all', 'schnell']]) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' });
  await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) == null) localStorage.setItem(k, v); }, { discovery_backend_url: B, discovery_secret: process.env.DISCOVERY_SECRET, 'discovery.ui.v1': JSON.stringify({ bucket, cards: true }) });
  await ctx.route('**/api/storage', (r) => { const op = r.request().postDataJSON?.()?.op ?? ''; return /^(read|$)/.test(op) || r.request().method() !== 'POST' ? r.continue() : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true,"updated":0}' }); });
  for (const mode of ['kalt', 'warm']) {
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), reqs = [];
    await cdp.send('Network.enable'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    if (net === '4g') await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 12e6 / 8, uploadThroughput: 4e6 / 8 });
    let t0 = Date.now();
    p.on('requestfinished', async (r) => { if (!r.url().startsWith(B)) return; const d = r.postDataJSON?.() ?? {}, z = await r.sizes().catch(() => ({})), t = r.timing(); reqs.push({ n: `${d.op ?? new URL(r.url()).pathname}${d.blob_type ? `:${d.blob_type}` : ''}${d.url ? ` ${new URL(d.url).hostname}${/history/.test(d.url) ? ' history' : ''}` : ''}`, von: t.startTime - t0, ms: t.responseEnd, kb: Math.round((z.responseBodySize ?? 0) / 1024) }); });
    await p.addInitScript(() => {
      window.__s = []; let last = '';
      const f = () => { const r = document.querySelectorAll('tbody tr[data-id]').length, l = document.querySelectorAll('.ts-line').length, k = `${r}/${l}`; if (k !== last) { last = k; window.__s.push([Math.round(performance.now()), r, l]); } requestAnimationFrame(f); }; requestAnimationFrame(f);
      window.__lt = []; new PerformanceObserver((o) => o.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
      window.__r = []; document.addEventListener('DOMContentLoaded', () => new MutationObserver((m) => { if (m.some((x) => x.target.tagName === 'TBODY' && x.removedNodes.length > 1)) window.__r.push(Math.round(performance.now())); }).observe(document.body, { childList: true, subtree: true }));
    });
    if (mode === 'kalt' && net === '4g') { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
    t0 = Date.now(); await p.goto(U, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForSelector('.ts-line', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(12000);
    const m = await p.evaluate(() => ({ s: window.__s, lt: window.__lt.filter((x) => x[1] > 150), r: window.__r, marks: performance.getEntriesByType('mark').map((x) => `${x.name} ${Math.round(x.startTime)}`) }));
    console.log(`\n== ${bucket} · ${net} · ${mode}\n Zeit/Karten/Kurslinien: ${m.s.map((x) => x.join('/')).slice(0, 14).join('  ')}\n Neu gezeichnet bei: ${m.r.join(', ')}\n Blockaden >150 ms: ${m.lt.map((x) => `${x[0]}+${x[1]}`).join(', ')}\n Marken: ${m.marks.join(' · ')}`);
    for (const r of reqs.sort((a, b) => a.von - b.von)) console.log(`   ${Math.round(r.von)} → ${Math.round(r.von + r.ms)} ms  ${r.kb} KB  ${r.n}`);
    if (mode === 'kalt' && net === '4g') { const { profile: q } = await cdp.send('Profiler.stop'), by = new Map(q.nodes.map((n) => [n.id, n])), up = new Map(), inc = new Map(); for (const n of q.nodes) for (const c of n.children ?? []) up.set(c, n.id);
      q.samples.forEach((id, i) => { const seen = new Set(); for (let c = id; c != null; c = up.get(c)) { const f = by.get(c).callFrame, k = `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}`; if (!seen.has(k)) { seen.add(k); inc.set(k, (inc.get(k) ?? 0) + (q.timeDeltas[i] ?? 0)); } } });
      console.log(' Rechenzeit inklusiv: ' + [...inc].filter(([k]) => !/^\((root|program|idle|anon)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => `${k} ${Math.round(v / 1000)}`).join(' · ')); }
    // Drei Karten nacheinander aufklappen
    for (let i = 0; i < 3; i++) {
      const n0 = reqs.length, r = await p.evaluate(async (i) => { const tr = document.querySelectorAll('tbody tr[data-id]')[i]; if (!tr) return null; const id = tr.dataset.id, t = performance.now(), ev = []; let last = null; (tr.querySelector('.cd-line') ?? tr).click();
        while (performance.now() - t < 9000) { const c = document.querySelector(`tr[data-id="${CSS.escape(id)}"] .cc`), h = c ? (c.querySelector('svg') ? `Grafik ${c.innerHTML.length}` : c.textContent.trim().slice(0, 30)) : 'keine'; if (h !== last) { last = h; ev.push(`${Math.round(performance.now() - t)}: ${h}`); } await new Promise((r) => setTimeout(r, 30)); } return ev; }, i);
      console.log(` Karte ${i + 1} auf: ${r?.join(' | ')}  [${reqs.slice(n0).map((x) => `${x.n} ${Math.round(x.ms)}ms ${x.kb}KB`).join('; ')}]`);
    }
    await p.close();
  }
  await ctx.close();
}
await browser.close();
