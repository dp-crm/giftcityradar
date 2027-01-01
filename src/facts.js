// Facts read out of the fund houses' wording, so the filter, Find My Fund and the cost table can use them. null means we do not know.
const UNIT = { d: 12 / 365, m: 1, y: 12 };
// Months after which no exit charge is left. 0 = none at all.
const end = f => { const s = f.exit || ''; if (/^(Nil|None)$/i.test(s)) return 0; if (!s || /^No redemption|close-ended|depends|^None/i.test(s)) return null;
  const at = [...s.matchAll(/(\d+)\s*-?\s*(days?|months?|mos?|years?|yrs?)\b/gi)].map(m => +m[1] * UNIT[m[2][0].toLowerCase()]); return at.length ? Math.ceil(Math.max(...at) - .1) : null; };
// Months for which the money cannot come out. 0 = the fund house says there is no lock-in.
const lock = f => { const s = f.lock || ''; if (/^(None|Nil)$/i.test(s)) return 0; if (!s) return /close-ended|^No redemption/i.test(f.exit || '') ? 999 : null;
  const m = /(\d+|three)\s*(months?|years?)/i.exec(s); return m ? (m[1] == 'Three' || m[1] == 'three' ? 3 : +m[1]) * UNIT[m[2][0].toLowerCase()] : 999; };
// Does the stated cost leave out the cost of a fund it buys? Read from each fund house's own page (see src/funds.js).
const LAYER = { 'HDFC International - Developed Markets Equity Fund': ['Extra', 'UBS fund'], 'HDFC International - Emerging Markets Equity Fund': ['Extra', 'UBS fund'], 'ABSL Emerging Market Equity Fund': ['Extra', 'ARGA fund'], 'Edelweiss Greater China Equity Fund': ['Extra', 'JPMorgan fund'], 'Edelweiss US Technology Equity Fund': ['Extra', 'JPMorgan fund'],
  'Edelweiss India Opportunities Fund': ['Extra', 'ten Indian schemes'], 'JioBlackRock Advantage World Equity Fund (IFSC)': ['Included', 'BlackRock fund, 0.40%'] };
const sum = s => { const n = [...s.matchAll(/([\d.]+)%/g)].map(m => +m[1]); return n.length ? +n.reduce((a, b) => a + b, 0).toFixed(2) : null; };
// Retail funds only: the stated yearly cost of the Direct and Regular plans as one number each
const cost = f => { const get = k => { const p = f.plans.find(p => p.plan == k && p.cost); if (p) return sum(p.cost); const all = f.plans.find(p => !p.plan && p.cost); if (!all) return null;
    const own = new RegExp(k + ' ([\\d.]+)%').exec(all.cost), more = /plus ([\d.]+)%/.exec(all.cost); return own ? +(+own[1] + (more ? +more[1] : 0)).toFixed(2) : null; };
  const d = get('Direct'), r = get('Regular'); return d == null && r == null ? null : { d, r, low: Math.min(...[d, r].filter(x => x != null)), layer: LAYER[f.name] || null }; };
module.exports = { end, lock, cost };
// Countries a fund does not accept, as its own papers say
module.exports.BAR = { 'tata-india-dynamic-equity': ['us', 'ca'], 'edelweiss-greater-china': ['ca'], 'mirae-india-equity-allocation': ['us', 'ca'], 'baroda-us-small-cap': ['us', 'ca'], 'sageone-india-growth': ['ca'] };
