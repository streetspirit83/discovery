#!/usr/bin/env node
/**
 * Adapter runner CLI
 * Usage: node adapters/_run.js <adapter-name>
 * Example: node adapters/_run.js openinsider
 */

import { createStorageClientFromEnv } from './_shared/storage-client.js';
import { gateCandidates } from '../tools/lib/exclusion-gate.mjs';

const log = (level, msg, data = {}) =>
  process.stdout.write(
    JSON.stringify({ level, msg, ts: new Date().toISOString(), ...data }) + '\n',
  );

const ADAPTERS = {
  openinsider:              './openinsider.js',
  'boerse-frankfurt':       './boerse-frankfurt.js',
  'etf-holdings':           './etf-holdings.js',
  stocktwits:               './stocktwits.js',
  'yahoo-trending':         './yahoo-trending.js',
  'yahoo-growth':           './yahoo-growth.js',
  'tradingview-screener':   './tradingview-screener.js',
  'sector-rotation':        './sector-rotation.js',
  'ark-holdings':           './ark-holdings.js',
  'market-scan':            './market-scan.js',
};

async function main() {
  const adapterName = process.argv[2];

  if (!adapterName) {
    log('error', 'No adapter specified');
    process.stderr.write(`Usage: node adapters/_run.js <adapter>\nAvailable: ${Object.keys(ADAPTERS).join(', ')}\n`);
    process.exit(1);
  }

  const adapterPath = ADAPTERS[adapterName];
  if (!adapterPath) {
    log('error', 'Unknown adapter', { adapterName, available: Object.keys(ADAPTERS) });
    process.exit(1);
  }

  log('info', 'adapter: starting', { adapter: adapterName });

  let storageClient;
  try {
    storageClient = createStorageClientFromEnv();
  } catch (err) {
    log('error', 'Failed to create storage client', { error: err.message });
    process.exit(1);
  }

  let adapter;
  try {
    adapter = await import(adapterPath);
  } catch (err) {
    log('error', 'Failed to load adapter', { adapter: adapterName, error: err.message });
    process.exit(1);
  }

  if (typeof adapter.fetchCandidates !== 'function') {
    log('error', 'Adapter does not export fetchCandidates()', { adapter: adapterName });
    process.exit(1);
  }

  let candidates;
  try {
    log('info', 'adapter: fetching candidates', { adapter: adapterName });
    candidates = await adapter.fetchCandidates();
    log('info', 'adapter: fetched candidates', { adapter: adapterName, count: candidates.length });
  } catch (err) {
    log('error', 'adapter: fetchCandidates failed', { adapter: adapterName, error: err.message });
    process.exit(1);
  }

  let added = 0;
  let merged = 0;
  let skipped = 0;
  let errors = 0;

  if (!candidates.length) {
    log('info', 'adapter: complete', { adapter: adapterName, total: 0, added: 0, merged: 0, skipped: 0, errors: 0 });
    return;   // das Backend lehnt leere Listen ab (400) – ein Lauf ohne Treffer ist kein Fehler
  }

  // Sperrliste (tools/auto-rotation/exclusions.json) schon vor der Inbox anwenden.
  const gate = await gateCandidates(candidates, { backendUrl: process.env.DISCOVERY_BACKEND_URL, secret: process.env.DISCOVERY_SECRET });
  if (gate.error) log('warn', 'adapter: Sperrliste ohne TradingView-Branchen geprüft', { adapter: adapterName, error: gate.error });
  for (const b of gate.blocked) log('info', 'adapter: gesperrt', { adapter: adapterName, symbol: b.c.symbol, why: b.why });
  candidates = gate.keep;
  if (!candidates.length) { log('info', 'adapter: complete', { adapter: adapterName, total: 0, blocked: gate.blocked.length }); return; }

  // Vom KI-Team ausgewählte Titel gehen wie von Hand hinzugefügt hinein: Die Rückkehrsperre von 91 Tagen gilt für sie nicht.
  const isTeam = (c) => c.sources?.[0]?.raw_signal?.team === true;
  for (const c of candidates.filter(isTeam)) {
    const r = await storageClient.appendCandidate(c);
    log('info', 'adapter: Titel des KI-Teams', { symbol: c.symbol, action: r?.action ?? r?.data?.action ?? null });
  }
  candidates = candidates.filter((c) => !isTeam(c));
  if (!candidates.length) { log('info', 'adapter: complete', { adapter: adapterName, total: 0 }); return; }

  let bulkResults;
  try {
    log('info', 'adapter: appending candidates (bulk)', { adapter: adapterName, count: candidates.length });
    const res = await storageClient.appendCandidates(candidates);
    bulkResults = res.results ?? [];
  } catch (err) {
    log('error', 'adapter: appendCandidates failed', { adapter: adapterName, error: err.message });
    process.exit(1);
  }

  for (let i = 0; i < bulkResults.length; i++) {
    const result    = bulkResults[i];
    const candidate = candidates[i];
    if (result.action === 'added')   added++;
    else if (result.action === 'merged')  merged++;
    else if (result.action === 'skipped') skipped++;
    else if (result.action === 'error')   errors++;
    log('debug', 'adapter: candidate processed', {
      adapter: adapterName,
      symbol: candidate.symbol,
      action: result.action,
      id: result.id,
    });
  }

  log('info', 'adapter: complete', {
    adapter: adapterName,
    total: candidates.length,
    added,
    merged,
    skipped,
    errors,
  });

  if (errors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  process.stderr.write(JSON.stringify({ level: 'fatal', msg: err.message, stack: err.stack }) + '\n');
  process.exit(1);
});
