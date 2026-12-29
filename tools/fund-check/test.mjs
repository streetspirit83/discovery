// node tools/fund-check/test.mjs
import assert from 'node:assert/strict';
import { fundCheck, points, valueOf, compare, headline, QUESTIONS, FC } from '../../ui/lib/fund-check.js';
for (const q of QUESTIONS) for (const it of q.items) if (it.scale) {
  const s = it.scale; for (let i = 1; i < s.length; i++) { assert(s[i][0] > s[i - 1][0], it.f); assert(it.low ? s[i][1] < s[i - 1][1] : s[i][1] > s[i - 1][1], it.f); }
}
const kgv = QUESTIONS[3].items[0], debt = QUESTIONS[2].items[0], roic = QUESTIONS[1].items[0], rev = QUESTIONS[0].items[0];
assert.equal(points(kgv.scale, 5), 100); assert.equal(points(kgv.scale, 500), 0); assert.equal(points(rev.scale, 0), 25); assert.equal(points(rev.scale, null), null);
assert.equal(valueOf({ pe_ttm: -4 }, kgv), null); assert.equal(valueOf({ total_debt_to_ebitda_fy: -4 }, debt).bad, true); assert.equal(valueOf({ total_debt_to_ebitda_fy: 0 }, debt).v, 0);
assert.deepEqual(valueOf({ total_revenue_yoy_growth_fy: 7 }, rev), { v: 7, fy: true, bad: false });
const t = (id, tv, o = {}) => ({ id, symbol: id, exchange: 'X', name: `Firma ${id}`, sector: 'S', sub_sector: 'A', tv_data: tv, ...o });
const peers = [1, 2, 3, 4, 5].map((k) => t(`p${k}`, { return_on_invested_capital: k * 5, pe_ttm: k * 10, total_debt_to_ebitda_fy: k }));
const c = t('me', { return_on_invested_capital: 30, pe_ttm: 12, total_debt_to_ebitda_fy: -2 });
let r = fundCheck(c, [c, ...peers, { ...peers[0], id: 'dup', exchange: 'Y' }]);
assert.equal(r.nPeers, 5); assert.equal(r.peerLevel, 'sub');
const of = (k, f) => r.questions.find((q) => q.key === k).items.find((x) => x.it.f === f);
assert.equal(of('ertrag', 'return_on_invested_capital').cmp.better, true); assert.equal(of('ertrag', 'return_on_invested_capital').cmp.median, 15);
assert.equal(of('preis', 'pe_ttm').cmp.better, true); assert(of('preis', 'pe_ttm').cmp.pos > of('preis', 'pe_ttm').cmp.med, 'günstiger liegt rechts');
assert.equal(of('bilanz', 'total_debt_to_ebitda_fy').cmp.better, false); assert.equal(r.questions[2].score, 0);
assert.equal(fundCheck(c, [c, ...peers], { preis: 20 }).questions[3].word, 'teuer');
assert.equal(fundCheck(c, peers.slice(0, 4)).nPeers, 0); assert.equal(fundCheck(c, peers.map((p) => ({ ...p, sub_sector: 'B' }))).peerLevel, 'sec');
assert.equal(compare(roic, { v: 1 }, peers.slice(0, 3)), null);
r = fundCheck({ ...c, sector: 'Finance' }, []); assert(!r.questions[2].items.length); assert(!of('ertrag', 'return_on_invested_capital'));
assert.equal(headline({ firma: 80, preis: 20 }), 'Gute Firma, hoher Preis'); assert.equal(headline({ total: null }), null); assert.equal(FC.strong, 67);
console.log('fund-check: ok');
