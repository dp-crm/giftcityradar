// Checks the return and rank arithmetic with made-up NAVs. Run: node scripts/test-returns.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(__dirname, '../apps-script/Returns.gs'), 'utf8'))(mod);
const { computeReturns } = mod.exports;
const H = ['Scheme name', 'Date', 'NAV', 'Currency', 'Source link', 'Last verified', 'NAV type / note', 'Class / plan', 'NAV basis', 'Fund house', 'Scheme ID'];
const row = (n, d, v, id = '') => [n, d, String(v), 'USD', '', '', '', '', '', '', id];
const master = [['Scheme name', 'Type (Inbound/Outbound)', 'Scheme ID'], ...['A', 'B', 'C', 'D', 'E'].map((n, i) => [n, 'Outbound', 'GC-' + i]), ['X', 'Inbound', 'GC-9']];
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const get = (o, n) => o.returns.find(r => r[0] == n);
let o = computeReturns([[H, row('A', '17-Dec-2026', 100), row('A', '21-Dec-2026', 102), row('A', '24-Dec-2024', 81), row('A', '24-Dec-2025', 90), row('A', '24-Dec-2026', 103.02), row('A', '23-Nov-2026', 98)]], master);
const a = get(o, 'A');
assert.equal(a[1], '24-Dec-2026'); assert.equal(a[20], 'GC-0'); assert.equal(a.length, 21);
near(a[2], 103.02 / 102 - 1);                 // 1 Day: the previous published NAV
near(a[3], 0.0302);                           // 1 Week
near(a[4], 103.02 / 98 - 1);                  // 1 Month: nearest NAV before 24 November
assert.equal(a[5], '');                       // 3 Month: nothing near that day
near(a[7], 103.02 / 90 - 1);                  // 12 Month: not compounded
near(a[8], Math.sqrt(103.02 / 81) - 1);       // 2 Yr: per year
assert(a.slice(11, 20).every(x => x === '')); // rolling needs five periods

// month ends: 31 March back one month is 28 February
o = computeReturns([[H, row('A', '28-Feb-2027', 100), row('A', '31-Mar-2027', 110)]], master); near(get(o, 'A')[4], 0.1);
// rolling is the plain average; daily rises of 1%
o = computeReturns([[H, ...[1, 2, 3, 4, 7, 8].map((d, i) => row('A', `0${d}-Dec-2026`, 100 * 1.01 ** i))]], master); near(get(o, 'A')[11], 0.01);
// a gap longer than 4 extra days is not a 1 Day return
o = computeReturns([[H, row('A', '01-Dec-2026', 100), row('A', '15-Dec-2026', 110)]], master); assert.equal(get(o, 'A')[2], '');

// ranks: highest first, ties share a place, stale and unknown funds left out, other type kept apart, months joined across tabs
const two = (n, v) => [row(n, '30-Dec-2026', 100), row(n, '01-Jan-2027', v)];
const all = [...two('A', 105), ...two('B', 103), ...two('C', 103), ...two('D', 101), ...two('X', 120), ...two('Nobody', 130), row('E', '01-Dec-2026', 1), row('E', '02-Dec-2026', 9)];
o = computeReturns([[H, ...all.filter(r => /2026/.test(r[1]))], [H.slice(0, 7), ...all.filter(r => /2027/.test(r[1])).map(r => r.slice(0, 7))]], master);
assert.equal(o.month, 'Jan 2027');
assert.deepEqual(o.ranking.map(r => [r[1], r[2], r[3]]), [['A', 1, 'Q1'], ['B', 2, 'Q2'], ['C', 2, 'Q2'], ['D', 4, 'Q4']]);
assert(o.ranking.every(r => r.length == 21 && r[0] == 'Jan 2027')); assert.equal(get(o, 'Nobody')[20], '');
assert.throws(() => computeReturns([[['x', 'y'], ['a', 'b']]], master), /heading/);
console.log('Return and rank checks passed');
