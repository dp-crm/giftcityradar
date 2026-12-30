// Where a fact came from, and what we say when we do not have it. Used by every page, so the words and marks stay the same.
// The mark † always means: this did not come from the company that makes the product.
const HOSTS = [[/ifsca\.gov\.in|rbi\.org\.in|incometax|sebi\.gov|legalentityidentifier|amfiindia/, 'reg'],
  [/cafemutual|thefynprint|barandbench|business-standard|businesstoday|indianmasterminds|economictimes|livemint/, 'news'],
  [/kalviroventures|altportfunds|tequity|angelone|indmoney|elpee|askfinancials|setindiabiz|ey\.com|moneysukh/, 'dist'],
  [/federal\.bank\.in\/documents\/(?!.*ibu-)|giftcity360/, 'copy']];
const type = u => (HOSTS.find(([re]) => re.test(new URL(u).hostname + new URL(u).pathname)) || [0, 'house'])[1];
const LABEL = { house: 'Fund house', copy: 'Fund house paper, read from a copy', dist: 'Distributor', mixed: 'Fund house and a distributor', news: 'News report', reg: 'IFSCA directory only' };
const SMALL = { reg: 'Official register', news: 'News report', dist: 'Distributor or adviser', copy: 'Copy on another site' };
const outside = t => t == 'dist' || t == 'mixed' || t == 'news';
const mark = '<sup class="pm" aria-hidden="true">†</sup>', markW = what => `<sup class="pm" title="${what}"><span class="sr">${what}</span><span aria-hidden="true">†</span></sup>`;
const NA = '<span class="no">Not available yet</span>', NS = '<span class="no">Not stated</span>', work = 'Not available yet. We are working on it.';
// The fund houses' own papers can be silent (Not stated). Without such a paper, we simply do not have it yet.
const gap = f => f && (f.st == 'house' || f.st == 'copy') ? NS : NA;
const fundType = f => { if (f.note?.official) return 'house'; if (!f.aif) return type(f.source);
  const t = [...new Set(f.page.src.map(s => type(s[1])))], own = t.some(x => x == 'house' || x == 'copy'); return t.includes('dist') ? (own ? 'mixed' : 'dist') : t.includes('house') ? 'house' : 'copy'; };
const box = (t, what = 'fund house') => outside(t) ? `<p class="srcn">${mark}<span><b>${t == 'news' ? `Not from the ${what}.` : t == 'mixed' ? `Partly not from the ${what}.` : `Not from the ${what}.`}</b> ${t == 'news' ? 'The main facts here come from news reports' : t == 'mixed' ? 'Some facts here come from a distributor' : 'The facts here come from a distributor'}. Please double check them with the ${what} before you decide.</span></p>` : '';
const legend = `<p class="cap" style="margin-top:var(--s4)">${mark} Facts from a distributor or a news report, not the fund house. Please double check before you decide.<br>“Not available yet”: we have not found it in a paper we can rely on, and we are working on it. “Not stated”: the fund house’s own paper does not say.</p>`;
module.exports = { type, LABEL, SMALL, outside, mark, markW, NA, NS, work, gap, fundType, box, legend };
