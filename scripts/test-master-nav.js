// Checks the master fund NAV logic with small made-up files. Run: node scripts/test-master-nav.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(__dirname, '../apps-script/MasterNav.gs'), 'utf8'))(mod);
const { parseAmfi, masterList, missedDays, rateFor, mergeMasterNavs, compareWithMaster, masterCell, amfiDay } = mod.exports;
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

// AMFI's three layouts: daily file, history report (other column order), and the old file without Plan and Option
const daily = `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date

Open Ended Schemes(Equity Scheme - Flexi Cap Fund)

Test Mutual Fund

101;INF1;-;Test  Flexi Fund;Regular Plan;Growth;1,000.5000;24-Dec-2026
102;INF2;-;Test Flexi Fund;Direct Plan;Growth Option;1100;24-Dec-2026
103;INF3;INF4;Test Flexi Fund;Direct Plan;IDCW Payout;50;24-Dec-2026
104;INF5;-;Test ETF;;;200;24-Dec-2026
105;INF6;-;Dead Fund;Regular Plan;Growth;N.A.;24-Dec-2026\r
`;
const history = `Scheme Code;Scheme Name;Plan;Option;ISIN Div Payout/ISIN Growth;ISIN Div Reinvestment;Net Asset Value;Date
101;Test Flexi Fund;Regular Plan;GROWTH;INF1;;990;23-Dec-2026`;
let feed = parseAmfi(daily);
assert.equal(feed.length, 4);
assert.deepEqual(feed[0], { code: '101', name: 'Test Flexi Fund', plan: 'Regular Plan', option: 'Growth', isin: 'INF1', nav: 1000.5, day: Date.UTC(2026, 11, 24) });
assert.deepEqual([parseAmfi(history)[0].isin, parseAmfi(history)[0].nav], ['INF1', 990]);
assert.equal(parseAmfi('Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date\n9;INF9;-;Old;12.5;01-Jan-2026')[0].nav, 12.5);
assert.throws(() => parseAmfi('<html>Server busy</html>'), /did not send/);
assert.throws(() => parseAmfi('Scheme Code;Scheme Name;Price;Date'), /changed its file layout/);

const LH = ['GIFT City fund', 'Fund house', 'GIFT Scheme IDs', 'How it invests', 'Master mutual fund', 'Mutual fund house', 'Weight', 'Weight as on', 'AMFI code (Regular, Growth)', 'AMFI code (Direct, Growth)', 'Link status', 'Fetch NAV (Yes/No)'];
const L = (g, m, r, d, f = 'Yes') => [g, '', '', 'One master fund', m, 'Test MF', '', '', r, d, '', f];
const list = masterList([LH, L('Gift Flexi', 'Test Flexi Fund', '101', '102'), L('Gift Basket', 'Test Flexi Fund', '101', '102'), L('Gift Index', 'Test ETF', '104', ''), L('Gift Maybe', 'Dead Fund', '105', '', 'No')]);
assert.deepEqual(Object.keys(list.byCode), ['101', '102', '104']);
assert.deepEqual(list.byCode['101'].gifts, ['Gift Flexi', 'Gift Basket']);
assert.equal(list.byCode['104'].plan, 'ETF (one NAV)');

const NH = ['Scheme name', 'Date', 'NAV', 'Currency', 'Source link', 'Last verified', 'NAV type / note', 'Class / plan', 'NAV basis', 'Fund house', 'Scheme ID', 'AMFI code', 'ISIN', 'USD/INR (RBI)', 'RBI rate date', 'NAV in USD', 'GIFT City funds that invest in it'];
const RH = ['Date', 'USD/INR'];
// first run: no rate yet for the 24th, so no dollar NAV, and Regular and Direct are separate rows
let o = mergeMasterNavs([NH], feed, list, [RH, ['2026-12-23', '90']], '25-Dec-2026');
assert.deepEqual([o.added, o.changed, o.problems, o.newest], [3, 0, [], '24-Dec-2026']);
assert.deepEqual(o.rows.map(r => [r[0], r[7], r[2], r[15]]), [['Test ETF', 'ETF (one NAV)', 200, ''], ['Test Flexi Fund - Direct Plan - Growth', 'Direct', 1100, ''], ['Test Flexi Fund - Regular Plan - Growth', 'Regular', 1000.5, '']]);
assert(o.rows.every(r => r.length === 17));
// second run, read back as sheet text: nothing doubled, dollar NAV filled, a corrected NAV replaced
const text = rows => [NH, ...rows.map(r => r.map(String))];
const fixed = feed.map(f => f.code === '101' ? { ...f, nav: 1001 } : f);
o = mergeMasterNavs(text(o.rows), fixed, list, [RH, ['2026-12-24', '92.5']], '26-Dec-2026');
assert.deepEqual([o.added, o.changed, o.rows.length], [0, 1, 3]);
near(o.rows[2][15], Math.round(1001 / 92.5 * 1e6) / 1e6); assert.equal(o.rows[2][5], '26-Dec-2026'); assert.equal(o.rows[1][5], '25-Dec-2026');
// nothing new means nothing to write; a new day is written from its first row
assert.equal(mergeMasterNavs(text(o.rows), fixed, list, [RH], '26-Dec-2026').start, 3);
assert.equal(mergeMasterNavs(text(o.rows), [{ ...feed[3], day: feed[3].day + 864e5 }], list, [RH], '26-Dec-2026').start, 3);
// rows from the first load take AMFI as source once AMFI confirms them
let t = text(o.rows); t[1][4] = 'https://copy.example'; t[1][6] = 'copy';
o = mergeMasterNavs(t, fixed, list, [RH], '27-Dec-2026'); assert(/amfiindia/.test(o.rows[0][4])); assert.equal(o.rows[0][6], 'ETF NAV'); assert.equal(o.changed, 0);
// wrong codes in the list are refused, and a fund AMFI no longer sends is reported
const wrong = masterList([LH, L('G', 'Swapped', '102', '101'), L('G', 'Payout', '999', '103')]);
o = mergeMasterNavs([NH], feed, wrong, [RH], '25-Dec-2026');
assert.equal(o.rows.length, 0); assert.equal(o.problems.length, 4);
assert.throws(() => mergeMasterNavs([['Scheme name', 'NAV', 'Date', ...NH.slice(3)]], feed, list, [RH], ''), /moved/);

// bank holiday: the earlier rate is used only when a later one exists, and never one older than six days
const rate = rateFor([RH, ['2026-12-24', '92'], ['2026-12-28', '93']]);
assert.equal(rate(amfiDay('25-Dec-2026'))[1], 92); assert.equal(rate(amfiDay('29-Dec-2026')), null); assert.equal(rate(amfiDay('28-Dec-2026'))[1], 93); assert.equal(rate(amfiDay('23-Dec-2026')), null);

// missed days: Friday stored, Wednesday in the feed, so Friday again, Monday and Tuesday
const row = d => { const r = NH.map(() => ''); r[1] = d; return r; };
const f = d => [{ code: '101', day: amfiDay(d) }];
assert.deepEqual(missedDays([NH, row('18-Dec-2026')], f('23-Dec-2026'), list).map(x => new Date(x).getUTCDate()), [18, 21, 22]);
assert.deepEqual(missedDays([NH, row('23-Dec-2026')], f('24-Dec-2026'), list), []);
assert.deepEqual(missedDays([NH, row('18-Dec-2026')], f('21-Dec-2026'), list), []);

// comparison: every class against both plans, same dates on both sides, mutual fund also in dollars
const G = ['Scheme name', 'Date', 'NAV', 'Currency', 'Source link', 'Last verified', 'NAV type / note', 'Class / plan', 'NAV basis', 'Fund house', 'Scheme ID'];
const g = (n, d, v, c = 'USD') => [n, d, String(v), c, '', '', '', '', '', '', 'GC-1'];
const n = (c, d, inr, usd) => { const r = NH.map(() => ''); r[1] = d; r[2] = inr; r[11] = c; r[15] = usd; return r; };
const c = compareWithMaster([[G, g('Gift Flexi - Class A', '24-Nov-2026', 100), g('Gift Flexi - Class A', '24-Dec-2026', 103), g('Gift Flexi - Class A', '25-Dec-2026', 200), g('Gift Flexi - Class B', '24-Dec-2026', 9), g('Gift Flexible - Class A', '24-Dec-2026', 9)]],
  [n('101', '24-Nov-2026', 1000, 10), n('101', '24-Dec-2026', 1100, 10.5), n('102', '24-Nov-2026', 1000, 10), n('102', '24-Dec-2026', 1110, 10.6)], list);
assert.deepEqual(c.map(r => [r[0], r[4], r[6], r[7], r[8]]), [['Regular', '1 Month'], ['Regular', 'Since first common date'], ['Direct', '1 Month'], ['Direct', 'Since first common date']].map(x => ['Gift Flexi - Class A', ...x, '24-Nov-2026', '24-Dec-2026']));
near(c[0][11], 0.03); near(c[0][12], 0.1); near(c[0][13], 0.05); near(c[0][14], -0.02);
assert.equal(masterCell('24-Dec-2026'), 46380); assert.equal(masterCell('GC-1'), 'GC-1');
console.log('Master fund NAV logic is fine');
