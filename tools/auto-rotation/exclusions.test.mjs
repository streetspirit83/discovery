// Prüfung der Sperrliste: node tools/auto-rotation/exclusions.test.mjs
import assert from 'node:assert';
import { loadExclusions, excludedBy } from './hard-filter.mjs';
import { gateCandidates } from '../lib/exclusion-gate.mjs';
const x = loadExclusions(), g = (name, sub_sector, symbol = 'X') => excludedBy({ name, sub_sector, symbol }, x)?.group ?? null;
assert.equal(g('Frontline Plc', 'Marine Shipping'), 'Schifffahrt'); assert.equal(g('OMC Tankers Limited', 'Trucks/Construction/Farm Machinery'), 'Schifffahrt');
assert.equal(g('Saipem S.p.A.', 'Engineering & Construction'), 'Fossile Energien'); assert.equal(g('United States Natural Gas Fund, LP', 'Investment Trusts/Mutual Funds'), 'Fossile Energien');
assert.equal(g('Fox Corporation Class A', 'Broadcasting'), 'Einzeln gesperrt'); assert.equal(g('NGL', undefined, 'NGL'), 'Fossile Energien');
for (const [n, s] of [['Fox Factory Holding Corp.', 'Auto Parts: OEM'], ['WD-40 Company', 'Industrial Specialties'], ['FUCHS SE', 'Industrial Specialties'], ['E.ON SE', 'Electric Utilities'], ['Kongsberg Maritime ASA', 'Trucks/Construction/Farm Machinery'],
  ['Oil-Dri Corporation of America', 'Chemicals: Agricultural'], ['SES AI Corporation', 'Electrical Products'], ['Nexstar Media Group, Inc.', 'Broadcasting'], ['GE Vernova Inc.', 'Electrical Products']]) assert.equal(g(n, s), null, n);
const reply = (data) => async () => ({ status: 200, json: async () => ({ ok: true, status: 200, body: JSON.stringify({ data }) }) });
const auth = { backendUrl: 'http://x/', secret: 's' }, c = [{ symbol: 'DHT', exchange: 'UNKNOWN' }, { symbol: 'SAP', exchange: 'XETR' }, { symbol: 'FOXA', exchange: 'NASDAQ', name: 'FOXA' }];
const r = await gateCandidates(c, auth, { fetchImpl: reply([{ s: 'NYSE:DHT', d: ['DHT Holdings, Inc.', 'Marine Shipping'] }, { s: 'XETR:SAP', d: ['SAP SE', 'Packaged Software'] }, { s: 'NASDAQ:FOXA', d: ['Fox Corporation Class A', 'Broadcasting'] }]) });
assert.deepEqual(r.keep.map((k) => k.symbol), ['SAP']); assert.equal(r.blocked.length, 2); assert.equal(r.keep[0].sub_sector, undefined);
const f = await gateCandidates(c, auth, { fetchImpl: async () => { throw new Error('weg'); } }); assert.equal(f.keep.length, 3); assert.equal(f.error, 'weg');
console.log('ok');
