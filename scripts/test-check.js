// Tests for check-data.js with made-up data. Usage: node scripts/test-check.js
const assert = require('assert'), { check } = require('./check-data.js');
const fresh = () => ({ counts: { made: '2027-01-12' }, usd: [['2027-01-11', 90]], deposits: [{ asOn: '2026-06-15', read: '' }, { asOn: '', read: '2027-01-11' }], news: [{ date: '2027-01-05' }], history: { A: [['2027-01-11', 10]] },
  funds: [{ name: 'One', house: 'H1', plans: [{ id: 'A', nav: 10, navDate: '2027-01-04' }] }, { name: 'Two', house: 'H2', plans: [{ id: 'B', nav: 11, navDate: '2027-01-08' }] }, { name: 'No NAV', house: 'H3', plans: [{ id: 'C' }] }] });
const at = (f, day = '2027-01-12') => { const d = fresh(); f(d); return check(d, day); };
assert.deepEqual(at(() => {}), []);
assert.deepEqual(at(d => { d.counts.made = '2027-01-15'; d.news[0].date = '2027-01-15'; }, '2027-01-15'), []); // four working days is still fine
assert.match(at(d => d.counts.made = '2027-01-09').join(), /^\*\*Site data/);
assert.match(at(d => d.usd = [['2027-01-05', 90]]).join(), /^\*\*Dollar rate/);
assert.match(at(d => d.deposits[1].read = '2027-01-01').join(), /^\*\*Bank deposit/);
assert.match(at(d => d.news = [{ date: '2026-12-20' }]).join(), /^\*\*News/);
const stuck = at(d => d.funds[1].plans[0].navDate = '2026-12-22'); assert.equal(stuck.length, 1); assert.match(stuck[0], /NAV of Two.*22 Dec 2026/);
const all = at(d => { d.history = {}; d.funds.forEach(f => f.plans[0].navDate = '2026-12-22'); }); assert.equal(all.length, 1); assert.match(all[0], /^\*\*NAVs/); // one line, not one for each fund
console.log('check-data: all tests passed');
