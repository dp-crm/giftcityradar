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
  const drop = (label, now, before) => { if (now < Math.max(1, before * 0.8)) bad.push(`${label} fell from ${before} to ${now}`); };
  drop('Funds', x.funds.length, old.funds?.length || 1);
  drop('Banks', x.deposits.length, old.deposits?.length || 1);
  drop('Exchange rates', x.usd.length, old.usd?.length || 1);
  for (const key of ['managers', 'banks', 'banksWithRates', 'insurers', 'insurancePlans']) drop(key, x.counts[key] || 0, old.counts?.[key] || 1);
  for (const [d, v] of x.usd) if (!/^\d{4}-\d\d-\d\d$/.test(d) || v < 60 || v > 200) bad.push(`Exchange rate looks wrong: ${d} ${v}`);
  for (const b of x.deposits) if (b.rates.flat().some(r => !(r > 0 && r < 15))) bad.push(`Deposit rate looks wrong: ${b.bank}`);
  return bad;
}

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
  const names = ['funds', 'deposits', 'usd', 'counts'], old = Object.fromEntries(names.map(n => [n, read(n)]));
  const bad = problems(x, old);
  if (bad.length) throw new Error('Nothing was changed.\n- ' + bad.join('\n- '));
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
module.exports = { problems };
