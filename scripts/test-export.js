// Checks the sheet export and its safety net with made-up rows. Run: node scripts/test-export.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(__dirname, '../apps-script/Export.gs'), 'utf8'))(mod);
const { buildExport } = mod.exports, { problems, addNavs, addClasses } = require('./update-data');
const head = ['Scheme name', 'Fund House', 'Currency', 'Type (Inbound/Outbound)', 'NRI/OCI/Foreign Nationals allowed (Yes/No)', 'Residents allowed (Yes/No)', 'Minimum investment', 'Structure (Retail/AIF)', 'Taxation (Fund level/No tax)', 'Website link', 'Expense Ratio', 'NAV frequency', 'NAV source link', 'NAV format', 'Source / Last verified', 'Exit load', 'Lock-in', 'Redemption frequency', 'Remarks', 'Scheme ID', 'IFSCA registration no.', 'Benchmark index', 'Benchmark source'];
const bench = { 'GC-1': ['S&P 500 (secondary: S&P World)', "fund's own document: https://a.example/Offer Document_X.pdf (SID) | checked 1-Jan-2027 | PRIVATE"], 'GC-2': ['Nifty 500', "master fund's benchmark (M Fund, master probable, internal): https://a.example/f | checked 1-Jan-2027"],
  'GC-4': ['Nifty 500', "fund's own document: https://a.example/deck | checked 1-Jan-2027 | may be distributor material, keep internal"], 'GC-5': ['MSCI World', "underlying fund's benchmark: https://a.example/u | checked 1-Jan-2027"], 'GC-6': ['Nifty 50 TRI', "fund's own document: https://a.example/c"] };
const row = (name, kind, id, reg = '', note = 'PRIVATE NOTE someone@example.com', min = 'USD 5,000') => [name, 'House (IFSC)', 'USD', 'Outbound', '', 'Yes', min, kind, 'Fund level (FAQ: x)', 'https://a.example/', 'Up to 1%', '', '', '', 'https://a.example/x | checked 15-Dec-2026', '1% within 1 year (verify)', '', '', note, id, reg, ...(bench[id] || [])];
const tabs = {
  schemes: [head, row('One Fund - Direct Plan', 'Retail', 'GC-1'), row('One Fund - Class A (Regular)', 'Retail', 'GC-2'), row('Big AIF', 'AIF', 'GC-3'),
    row('D Fund - Class A', 'AIF', 'GC-4', 'IFSC/AIF2/1', undefined, 'Above USD 150,000'), row('D Fund - Class AR', 'AIF', 'GC-5', 'IFSC/AIF2/1', undefined, 'USD 50,000 (accredited investors)'),
    row('C Fund', 'AIF', 'GC-6', 'IFSC/AIF3/2', 'Third-party list only. PRIVATE'), row('Unknown', 'AIF', 'GC-7', 'IFSC/AIF3/999')],
  nav: [['Scheme name', 'Date', 'NAV', 'Currency', 'Source link', 'Last verified', 'NAV type / note', 'Class / plan', 'NAV basis (x)', 'Fund house', 'Scheme ID'],
    ['One', '22-Dec-2026', '10.5', 'USD', '', '', '', '', 'Single NAV', '', 'GC-1'], ['D', '23-Dec-2026', '11', 'USD', 'https://a.example/nav', '', '', '', '', '', 'GC-5'], ['One', '03-Dec-2026', '9', 'USD', '', '', '', '', 'Single NAV', '', 'GC-1'],
    ['D Fund - Class Z', '23-Dec-2026', '12', 'USD', 'https://a.example/nav', '', '', '', '', '', ''], ['D Fund - Class Z', '31-Oct-2026', '11.9', 'USD', 'https://a.example/d-factsheet.pdf', '', '', '', '', '', ''], ['PRIVATE Fund - Class Z', '23-Dec-2026', '12', 'USD', '', '', '', '', '', '', '']],
  banks: [['Bank', 'USD Savings rate', '7 days to <1 month', '1 to <3 months', '3 to <6 months', '6 to <9 months', '9 to <12 months', '1 to <2 years', '2 to <3 years', '3 to 5 years', 'Currency', 'Rates as on', 'Source address (bank site)', 'Source address (other public source)', 'Source type', 'Remarks'],
    ['Own', '', '3', '4.1-4.5', '4', '', '', '', '', '', 'USD', '1-Dec-2026', 'https://b.example/', '', "Bank's own site", 'x'], ['Copied', '', '3', '4', '4', '', '', '', '', '', 'USD', '1-Dec-2026', '', '', 'Other website', 'x']],
  entities: [['S.No', 'Entity Name', 'Category', 'Sub Category', 'Registration / Authorisation No.', 'Date of Registration', 'Contact Person', 'Email', 'Website'], ['1', 'A LLP (IFSC Branch)', 'x', 'Registered FME (Retail)', 'R/1', '01-May-2025', 'PRIVATE Person', 'p@example.com', 'https://m.example/'], ['2', 'A LLP', 'x', 'Portfolio Management Services', 'R/9', '01-May-2025', '', ''], ['3', 'B', 'x', 'Category II AIF', 'IFSC/AIF2/1', '01-May-2025', '', ''], ['4', 'C Fund', 'x', 'Registered FME (Non-Retail)', 'IFSC/AIF3/2', '01-May-2025', '', '']],
  news: [['Date', 'Headline', 'Page address', 'Category', 'Summary', 'Details', 'What it means for you', 'Who it is for', 'Source name', 'Source link', 'Read next', 'Status', 'Added on'],
    ['2026-12-01', 'One', 'one', 'Funds', 's', 'First.\n\nSecond.', 'y', 'NRIs', 'Paper', 'https://n.example/a', 'funds, insurance', 'Publish', '2026-12-02'], ['2026-12-01', 'PRIVATE draft', 'two', 'Funds', 's', 'd', 'y', 'NRIs', 'Paper', 'https://n.example/b', '', 'Draft', '2026-12-02']],
  market: [['As on', 'Bank assets (USD billion)', 'Non-retail funds invested (USD billion)', 'Retail funds invested (USD million)', 'Fund managers', 'Funds and schemes', 'Fund investors', 'Source link', 'Checked on'],
    ['2026-09-30', '196.09', '21.23', '173.08', '246', '425', '25,039', 'https://n.example/m', ''], ['2026-06-30', '120.69', '21.05', '87.32', '235', '401', '16150', 'https://n.example/m', '']],
  insurance: [['Insurance scheme', 'Company'], ['Plan', 'C'], ['No GIFT City product published', 'D']],
  usd: [['Date', 'USD/INR RBI'], ['2026-12-24', '92.8311']]
};
const x = buildExport(tabs);
assert.equal(x.funds.length, 1); assert.equal(x.funds[0].name, 'One Fund'); assert.equal(x.funds[0].plans.length, 2);
assert.equal(x.funds[0].plans[0].nav, 10.5); assert.equal(x.funds[0].exit, '1% within 1 year'); assert.equal(x.funds[0].tax, 'Fund level');
assert.equal(x.deposits.length, 1); assert.deepEqual(x.deposits[0].rates[1], [4.1, 4.5]);
assert.deepEqual([x.counts.managers, x.counts.banksWithRates, x.counts.insurers, x.counts.insurancePlans], [1, 2, 2, 1]);
assert.deepEqual(x.managers, [{ name: 'A LLP (IFSC Branch)', kind: 'Retail', reg: 'R/1', date: '2025-05-01', pms: true, site: 'https://m.example/' }]);
assert.equal(x.news.length, 1); assert.deepEqual(x.news[0].details, ['First.', 'Second.']); assert.deepEqual(x.news[0].related, ['funds', 'insurance']);
assert.deepEqual([x.market[1].investors, x.market[0].bank], [25039, 120.69]);
// AIFs: only those with a number in the directory, classes together, and no terms from third-party lists
assert.deepEqual(x.aifs.map(f => [f.name, f.kind, f.date]), [['C Fund', 'III', '2025-05-01'], ['D Fund', 'II', '2025-05-01']]);
assert.deepEqual(x.aifs[0], { name: 'C Fund', reg: 'IFSC/AIF3/2', date: '2025-05-01', kind: 'III' });
assert.equal(x.aifs[1].min, 150000); assert.deepEqual(x.aifs[1].plans.map(p => [p.plan, p.min, !!p.accredited, p.nav]), [['A', 150000, false, undefined], ['AR', 50000, true, 11]]);
assert.equal(x.counts.aifs, 2);
assert(!/PRIVATE|@|Big AIF|Unknown/.test(JSON.stringify(x)), 'private text left the sheet');
assert.deepEqual(problems(x, {}), []);
const spoil = f => { const y = JSON.parse(JSON.stringify(x)); f(y); return problems(y, { funds: Array(1), deposits: [], usd: [] }).length; };
assert(spoil(y => y.funds[0].house = 'a@b.com')); assert(spoil(y => y.funds[0].house = '+971 50 123')); assert(spoil(y => y.funds[0].site = '1' + 'a'.repeat(43)));
assert(spoil(y => y.news[0].slug = 'Bad Address')); assert(spoil(y => y.market[1].retail = null)); assert(spoil(y => y.managers[0].date = ''));
assert(spoil(y => y.aifs[1].reg = y.aifs[0].reg)); assert(spoil(y => y.aifs[0].date = '')); assert(spoil(y => y.funds = [])); assert(spoil(y => y.usd[0][1] = 9)); assert(spoil(y => y.deposits[0].rates[0] = [55]));
// Benchmarks: names and links only, and nothing marked probable or internal
assert.deepEqual(x.benchmarks, { 'GC-1': { index: 'S&P 500', second: 'S&P World', of: 'own', source: 'https://a.example/Offer%20Document_X.pdf' }, 'GC-5': { index: 'MSCI World', second: '', of: 'underlying', source: 'https://a.example/u' } });
assert(spoil(y => y.benchmarks['GC-1'].index = 'Nifty (probable)'));
// Classes without a Scheme ID: matched by the fund's exact name, and the fund house's page is the source, not its factsheet
assert.deepEqual(x.classes, { 'D Fund - Class Z': { source: 'https://a.example/nav', navs: [['2026-12-23', 12], ['2026-10-31', 11.9]] } });
{ const s = { 'D Fund - Class Z': { source: '', navs: [['2026-12-22', 11.8]] } }; addClasses(s, x); assert.deepEqual(s['D Fund - Class Z'].navs, [['2026-10-31', 11.9], ['2026-12-22', 11.8], ['2026-12-23', 12]]); }
// NAV history: only published funds leave the sheet, late days are added, a slip is left out
assert.deepEqual(x.navs, { 'GC-1': [['2026-12-22', 10.5], ['2026-12-03', 9]], 'GC-5': [['2026-12-23', 11]] });
const hist = { 'GC-1': [['2026-12-02', 9], ['2026-12-10', 9.5]] }, y = JSON.parse(JSON.stringify(x)); y.navs['GC-1'].push(['2026-12-11', 95], ['2026-12-10', 9.6]); y.navs['GC-99'] = [['2026-12-10', 1]];
assert.equal(addNavs(hist, y).length, 1);
assert.deepEqual(hist, { 'GC-1': [['2026-12-02', 9], ['2026-12-03', 9], ['2026-12-10', 9.6], ['2026-12-22', 10.5]], 'GC-5': [['2026-12-23', 11]] });
const old = { 'GC-1': [['2026-12-02', 9]] }; addNavs(old, { ...x, navs: undefined }); assert.equal(old['GC-1'].length, 2);
// moving a column must not matter
const swap = a => a.map(r => [r[1], r[0], ...r.slice(2)]);
assert.deepEqual(buildExport({ ...tabs, schemes: swap(tabs.schemes) }).funds, x.funds);
assert.throws(() => buildExport({ ...tabs, usd: [] }), /missing or empty/);
console.log('Export checks passed');
