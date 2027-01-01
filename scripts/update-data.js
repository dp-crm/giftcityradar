// Fetches the approved columns from the private sheets and saves them in data/.
// Usage: SHEET_EXPORT_URL=... node scripts/update-data.js   or   node scripts/update-data.js export.json
// Stops without changing anything if the export looks wrong or carries private details.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'data');

const read = name => { try { return JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8')); } catch { return null; } };

function problems(x, old) {
  const bad = [], text = JSON.stringify(x);
  if (!x || !Array.isArray(x.funds) || !Array.isArray(x.deposits) || !Array.isArray(x.usd) || !x.counts) return ['The export has no funds, deposits, usd or counts'];
  if (/[\w.+-]+@[\w-]+\.\w+/.test(text)) bad.push('An email address is in the export');
  if (/(?:\+91|\+971)[\s-]?\d|(?<![\d.\/_=-])[6-9]\d{9}(?![\d.])/.test(text)) bad.push('A phone number may be in the export');
  if (/docs\.google\.com|(?<![\w-])1[\w-]{43}(?![\w-])/.test(text)) bad.push('A sheet ID is in the export');
  const drop = (label, now, before) => { if (now < (before && Math.max(1, before * 0.8))) bad.push(`${label} fell from ${before} to ${now}`); };
  drop('Funds', x.funds.length, old.funds?.length || 1);
  drop('Banks', x.deposits.length, old.deposits?.length || 1);
  drop('Exchange rates', x.usd.length, old.usd?.length || 1);
  for (const key of ['managers', 'banks', 'banksWithRates', 'insurers', 'insurancePlans']) drop(key, x.counts[key] || 0, old.counts?.[key] || 1);
  for (const [d, v] of x.usd) if (!/^\d{4}-\d\d-\d\d$/.test(d) || v < 60 || v > 200) bad.push(`Exchange rate looks wrong: ${d} ${v}`);
  for (const b of x.deposits) if (b.rates.flat().some(r => !(r > 0 && r < 15))) bad.push(`Deposit rate looks wrong: ${b.bank}`);
  if (x.managers) {
    drop('Fund managers', x.managers.length, old.managers?.length || 1);
    const sites = a => (a || []).filter(m => m.site).length;
    drop('Fund manager websites', sites(x.managers), sites(old.managers));
    for (const m of x.managers) if (!m.name || !/^\d{4}-\d\d-\d\d$/.test(m.date)) bad.push(`Fund manager row looks wrong: ${m.name || 'no name'}`);
  }
  if (x.aifs?.length) {
    drop('AIFs', x.aifs.length, old.aifs?.length || 1);
    drop('AIFs with terms', x.aifs.filter(f => f.plans).length, old.aifs?.filter(f => f.plans).length || 1);
    for (const [i, f] of x.aifs.entries()) if (!f.name || !f.kind || !/AIF\d/.test(f.reg) || !/^\d{4}-\d\d-\d\d$/.test(f.date) || x.aifs.findIndex(g => g.reg === f.reg) !== i) bad.push(`AIF row looks wrong: ${f.name || 'no name'}`);
  }
  for (const [i, n] of (x.news || []).entries()) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n.slug) || x.news.findIndex(y => y.slug === n.slug) !== i) bad.push(`News page address is missing, repeated or has wrong letters: ${n.headline}`);
    if (!/^\d{4}-\d\d-\d\d$/.test(n.date) || !/^\d{4}-\d\d-\d\d$/.test(n.added)) bad.push(`News date is missing: ${n.headline}`);
    if (!n.source || !n.summary || !n.you || !n.category || !n.who || !n.sourceName || !n.details.length) bad.push(`News item is not complete: ${n.headline}`);
  }
  if (x.news?.length) drop('News items', x.news.length, old.news?.length || 1);
  for (const m of x.market || []) if (m.bank < 50 || m.bank > 2000 || !m.source) bad.push(`Market numbers look wrong for ${m.asOn}`);
  if (x.market?.length) {
    drop('Quarters', x.market.length, old.market?.length || 1);
    const end = x.market.slice(-2);
    if (end.length < 2 || end.some(m => ['nonRetail', 'retail', 'managers', 'schemes', 'investors'].some(k => !(m[k] > 0)))) bad.push('The last two quarters need every market number');
  }
  for (const [id, b] of Object.entries(x.benchmarks || {})) if (!b.index || /not stated|not confirmed|probable|internal/i.test(JSON.stringify(b)) || !['own', 'informal', 'underlying', 'master'].includes(b.of)) bad.push(`Benchmark looks wrong: ${id}`);
  if (x.benchmarks) drop('Benchmarks', Object.keys(x.benchmarks).length, Object.keys(old.benchmarks || {}).length || 1);
  return bad;
}

// Adds new NAVs to the saved history. Older days are never dropped. A corrected NAV replaces the old one.
// A NAV far from the one before it is left out and named in the log, because it is more likely a typing slip.
function putNav(l, id, d, v, log) {
  if (!id || !/^\d{4}-\d\d-\d\d$/.test(d) || !(v > 0)) return;
  const i = l.findIndex(r => r[0] >= d), at = i < 0 ? l.length : i, before = l[at - 1];
  if (before && Math.abs(v / before[1] - 1) > .25) { log.push(`${id} ${d}: ${v} is far from ${before[1]} on ${before[0]}`); return; }
  if (l[at]?.[0] == d) l[at][1] = v; else l.splice(at, 0, [d, v]);
}
function addNavs(hist, x) {
  const ids = new Set(), log = [], fresh = [];
  for (const f of [...x.funds, ...(x.aifs || [])]) for (const p of f.plans || []) { ids.add(p.id); if (p.nav && p.navDate) fresh.push([p.id, p.navDate, p.nav]); }
  for (const [id, l] of Object.entries(x.navs || {})) if (ids.has(id)) for (const [d, v] of l) fresh.push([id, d, v]);
  for (const [id, d, v] of fresh.sort((a, b) => a[1] < b[1] ? -1 : 1)) {
    putNav(hist[id] ??= [], id, d, v, log);
  }
  return log;
}
// The same for classes that have no Scheme ID yet: { 'Fund name - Class': { source, navs } }
function addClasses(saved, x) {
  const log = [];
  for (const [name, c] of Object.entries(x.classes || {})) { const s = saved[name] ??= { source: '', navs: [] }; if (c.source) s.source = c.source;
    for (const [d, v] of [...c.navs].sort((a, b) => a[0] < b[0] ? -1 : 1)) putNav(s.navs, name, d, v, log); }
  return log;
}
// One entry per line, so that a day's change is easy to read
const lines = o => '{\n' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(o[k])).join(',\n') + '\n}\n';

async function main() {
  const from = process.argv[2], url = process.env.SHEET_EXPORT_URL;
  if (!from && !url) { console.log('SHEET_EXPORT_URL is not set, so the saved data stays as it is.'); return; }
  let body;
  if (from) body = fs.readFileSync(from, 'utf8');
  else {
    const r = await fetch(url, { redirect: 'follow' });
    if (!r.ok) throw new Error('The sheet export answered ' + r.status);
    body = await r.text();
  }
  let x;
  try { x = JSON.parse(body); } catch { throw new Error('The sheet export did not send data. Check that the web app is deployed for "Anyone".'); }
  // An Export.gs from before the website column was read sends no "site", so the saved ones stay.
  if (x.managers && !x.managers.some(m => 'site' in m)) for (const m of x.managers) m.site = (read('managers') || []).find(o => o.name === m.name)?.site || '';
  // An Export.gs from before the AIFs were added sends none, so the saved list and its count stay.
  if (!x.aifs?.length) { delete x.aifs; const n = (read('aifs') || []).length; if (n) x.counts.aifs = n; }
  // The last four arrive only after the newer Export.gs is in place. Until then the saved files stay.
  const names = ['funds', 'deposits', 'usd', 'counts', ...['aifs', 'managers', 'news', 'market'].filter(n => x[n]?.length)], old = Object.fromEntries([...names, 'benchmarks'].map(n => [n, read(n)]));
  if (!Object.keys(x.benchmarks || {}).length) delete x.benchmarks;
  const bad = problems(x, old);
  if (bad.length) throw new Error('Nothing was changed.\n- ' + bad.join('\n- '));
  const hist = read('nav-history') || {}, was = JSON.stringify(hist);
  for (const l of addNavs(hist, x)) console.log('NAV left out of the history. ' + l);
  if (JSON.stringify(hist) != was) fs.writeFileSync(path.join(dir, 'nav-history.json'), lines(hist));
  const more = read('nav-classes') || {};
  for (const l of addClasses(more, x)) console.log('NAV left out of the history. ' + l);
  if (Object.keys(more).length) fs.writeFileSync(path.join(dir, 'nav-classes.json'), lines(more));
  if (x.benchmarks) fs.writeFileSync(path.join(dir, 'benchmarks.json'), lines(x.benchmarks));
  x.usd.sort((a, b) => a[0] < b[0] ? -1 : 1);
  // "made" moves only when something else did, so quiet days make no commit
  const same = old.counts && names.every(n => JSON.stringify(n === 'counts' ? { ...x.counts, made: 0 } : x[n]) === JSON.stringify(n === 'counts' ? { ...old.counts, made: 0 } : old[n]));
  if (same) { console.log('No change in the sheets.'); return; }
  x.counts.made = x.made;
  fs.mkdirSync(dir, { recursive: true });
  const rows = a => '[\n' + a.map(r => JSON.stringify(r)).join(',\n') + '\n]\n';
  for (const n of names) fs.writeFileSync(path.join(dir, n + '.json'), n === 'counts' ? JSON.stringify(x.counts, null, 1) + '\n' : rows(x[n]));
  console.log(`Saved ${x.funds.length} funds, ${x.deposits.length} banks, ${x.usd.length} exchange rates.`);
}
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { problems, addNavs, addClasses };
