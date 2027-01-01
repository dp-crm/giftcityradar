// Highlighted links inside sentences. Each repeated topic, fund, fund house or bank points to the one page that explains it.
// To add a topic, add a line to topics: [pattern, address]. Patterns are matched in running text only, never in headings, menus or forms.
const res = 'learn/gift-city-for-residents/', tax = 'learn/gift-city-taxation/', aif = 'learn/gift-city-aif/', nri = 'learn/gift-city-for-nri/', what = 'learn/what-is-gift-city/', word = w => 'glossary/#' + w;
const topics = [
  ['Liberalised Remittance Scheme|yearly remittance limit|yearly limit|remittance rules', res],
  ['(?:below|shorter than|less than|more than|up to) 180 days', res + '#why-the-deposit-limit-is-180-days'],
  ['TCS|[Tt]ax collected at source', tax + '#tcs-when-residents-send-money'],
  ['24-month (?:tax )?(?:line|rule)', 'lab/outbound-fund-tax/'],
  ['DICGC(?: deposit)? insurance|DICGC cover|DICGC', 'learn/is-gift-city-safe/#what-does-not'],
  ['PFIC rules|PFIC', nri + '#start-with-your-country-of-residence'],
  ['[Vv]ideo KYC', nri + '#what-to-have-ready'],
  ['FCNR(?: deposits?)?', 'learn/gift-city-fd-vs-fcnr/'],
  ['NRE (?:deposits?|savings|accounts?)', 'learn/gift-city-bank-account/#gift-city-nre-or-fcnr'],
  ['(?:[Dd]ollar )?savings accounts?', 'learn/gift-city-bank-account/'],
  ['AIFs?|[Aa]lternative investment funds?', aif],
  ['[Ff]eeder funds?', aif + '#how-a-feeder-fund-works'],
  ['[Aa]ccredited investors?', aif + '#who-is-an-accredited-investor'],
  ['Category (?:I|II|III)(?: AIFs?)?', aif + '#category-i-ii-and-iii'],
  ['[Ff]unds? of funds?', word('fund-of-funds')], ['[Cc]lose-ended', word('close-ended-fund')], ['[Pp]lacement memorandum', word('placement-memorandum')], ['RBI reference rate|reference rate', word('reference-rate')], ['redemption NAV|NAVs?', word('nav')], ['[Ee]xit charges?', word('exit-charge')], ['GIFT Nifty', word('gift-nifty')], ['expense ratios?|total yearly cost', 'funds/costs/'],
  ['Direct (?:or|and) (?:the )?Regular|Direct plan|Regular plan', 'learn/how-to-invest-in-gift-city/#direct-or-through-a-distributor'],
  ['IFSCA', what + '#who-makes-the-rules'], ['International Financial Services Centre|IFSC', what],
  ['India-focused (?:GIFT City )?funds?|[Ii]nbound funds?', 'funds/inbound/'], ['[Gg]lobal funds?|[Oo]utbound funds?', 'funds/outbound/'], ['[Rr]etail funds?', 'funds/'],
  ['(?:US )?[Dd]ollar deposits?|[Ff]ixed deposits?', 'fd-rates/'], ['ULIPs?|(?:dollar )?term plans?|[Dd]ollar insurance', 'insurance/'], ['fund managers', 'fund-managers/'], ['life insurers', 'insurers/']];
// Names that sit inside a longer name, such as Axis Bank Ltd or HDFC AMC, are left alone
const name = s => `(?<![A-Z][\\w’&-]* )${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?! ?[A-Z&(])`;
const HOLD = new Set(['a', 'h1', 'h2', 'h3', 'h4', 'button', 'summary', 'label', 'script', 'style', 'form', 'select', 'svg', 'th', 'small', 'nav', 'dt', 'figure', 'noscript', 'sup']), BLOCK = new Set(['p', 'li', 'td', 'dd']), VOID = new Set(['br', 'img', 'input', 'source', 'path', 'circle', 'link', 'meta', 'hr']);
const SKIP = /class="(?:[^"]*\s)?(?:go2|src|tags|crumb|flow|route|facts|hw3|lbg|by|disc|hero|indw|fml|ntl|gfb|xgrid|lrf|funds|lst|wide|chips|hgrid|nwl)(?:\s[^"]*)?"/;
const PER_BLOCK = 2, PER_PAGE = 12;

module.exports = names => {
  const list = [...topics, ...names.map(([n, u]) => [name(n), u])].sort((a, b) => b[0].length - a[0].length);
  const re = new RegExp(`(?<![\\w/-])(?:${list.map(([p], i) => `(?<t${i}>${p})`).join('|')})(?![\\w/-])`, 'g');
  return (html, here) => {
    const parts = html.split(/(<[^>]*>)/), used = new Set(), stack = []; let total = 0, block = 0;
    const running = () => !stack.some(x => x.hold) && stack.some(x => BLOCK.has(x.tag));
    // First pass: links we wrote by hand in a sentence count, so the same topic is not linked twice
    const pass = write => parts.map((s, i) => {
      if (s[0] == '<') {
        const m = /^<(\/?)([a-z][\w-]*)/i.exec(s); if (!m) return s; const tag = m[2].toLowerCase();
        if (m[1]) { const k = stack.map(x => x.tag).lastIndexOf(tag); if (k >= 0) stack.length = k; return s; }
        if (tag == 'a' && running()) { const u = /href="@\/([^"]*)"/.exec(s); stack.push({ tag, hold: true }); if (!u) return s; used.add(u[1]); return write && !/class=/.test(s) && parts[i + 1] != 'Read more' ? s.replace('<a ', '<a class="tl" ') : s; }
        if (!VOID.has(tag) && !s.endsWith('/>')) { if (BLOCK.has(tag)) block = 0; stack.push({ tag, hold: HOLD.has(tag) || SKIP.test(s) }); }
        return s;
      }
      if (!write || !s.trim() || !running()) return s;
      return s.replace(re, (m, ...a) => { const g = a[a.length - 1], u = list[Object.keys(g).find(k => g[k] !== undefined).slice(1)][1];
        if (used.has(u) || u.split('#')[0] == here || block >= PER_BLOCK || total >= PER_PAGE) return m;
        used.add(u); block++; total++; return `<a class="tl" href="@/${u}">${m}</a>`; });
    });
    pass(false); stack.length = 0; return pass(true).join('');
  };
};
