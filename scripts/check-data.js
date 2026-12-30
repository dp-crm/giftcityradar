// Looks for data that has stopped moving and lists it in plain words. Changes nothing.
// Usage: node scripts/check-data.js            prints the list (exit 0 also when something is old)
//        TODAY=2027-01-20 node scripts/check-data.js   tries another day
// The daily Action "Check for old data" turns the list into one GitHub issue, "Data alert".
const fs = require('fs'), path = require('path');
const read = n => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', n + '.json'), 'utf8'));
// How old is too old. NAV and the dollar rate count working days (Monday to Friday); holidays are not known here, so there is some slack
const LIMIT = { nav: 4, usd: 4, fundNav: 14, deposits: 10, news: 14, site: 2 };

const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const work = (a, b) => { let n = 0; for (let t = Date.parse(a) + 864e5; t <= Date.parse(b); t += 864e5) if (new Date(t).getUTCDay() % 6) n++; return n; };
const last = a => a.filter(Boolean).sort().pop();
const say = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function check(d, today) {
  const out = [], old = (what, date, age, limit, unit, todo) => { if (!date) out.push(`**${what}**: no date found. ${todo}`); else if (age(date, today) > limit) out.push(`**${what}**: newest is ${say(date)}, more than ${limit} ${unit} old. ${todo}`); };
  old('Site data', d.counts.made, days, LIMIT.site, 'days', 'The nightly update has not run. Look at the "Update site from the sheets" Action.');
  const funds = d.funds.map(f => ({ name: f.name, house: f.house, date: last(f.plans.flatMap(p => [p.nav && p.navDate, d.history[p.id]?.at(-1)?.[0]])) })).filter(f => f.date);
  const newest = last(funds.map(f => f.date));
  old('NAVs', newest, work, LIMIT.nav, 'working days', 'The nightly NAV run may have stopped.');
  // One stuck fund is only worth saying while the others still move
  if (newest && work(newest, today) <= LIMIT.nav) for (const f of funds) old(`NAV of ${f.name}`, f.date, days, LIMIT.fundNav, 'days', `Check the ${f.house} website.`);
  old('Dollar rate', last(d.usd.map(r => r[0])), work, LIMIT.usd, 'working days', 'The exchange-rate step may have stopped.');
  // A bank may leave its own rate card unchanged for months, so this looks at the newest date of all banks: it shows if the weekly check runs
  old('Bank deposit rates', last(d.deposits.flatMap(b => [b.asOn, b.read])), days, LIMIT.deposits, 'days', 'The weekly rate check may have stopped.');
  old('News', last(d.news.map(n => n.date)), days, LIMIT.news, 'days', 'Add news to the sheet, or ignore this if there was none.');
  return out;
}
module.exports = { check };

if (require.main === module) {
  const today = process.env.TODAY || new Date().toISOString().slice(0, 10);
  const list = check({ counts: read('counts'), funds: read('funds'), history: read('nav-history'), usd: read('usd'), deposits: read('deposits'), news: read('news') }, today);
  if (list.length) console.log(list.map(l => '- ' + l).join('\n'));
}
