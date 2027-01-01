// The index each fund is compared with. The sheet decides (data/benchmarks.json, by Scheme ID); src/risks.js fills in where it is silent.
// Names only. Index values are licensed by MSCI, Nasdaq, NSE, BSE and others, so they must not be added to the site.
const OF = { own: '', informal: 'Used for comparison. The fund names no formal benchmark', underlying: 'The index of the fund underneath', master: 'The index of the Indian fund it buys' };
const tidy = s => s.replace(/\bNIFTY ?/g, 'Nifty ').replace('Mid Cap 150', 'Midcap 150').replace('Large Midcap', 'LargeMidcap').replace('Small Cap', 'SmallCap').replace(/^(Nifty \d+(?: TRI)?) USD$/, '$1, in dollars').replace('ACWI-Net', 'ACWI Net').replace(/ Index \((?:Net|NTR)\) USD$/, ' Net Index, in dollars').replace('Index-NR (USD)', 'Net Total Return Index').replace('(USD) RI', 'Index').replace(/ \(Total Return Net of 30% withholding tax\)$/, ', net of 30% US tax on dividends').replace(/ TR$/, ' TRI').trim();
module.exports = (list, risks) => {
  const of = f => (f.plans || []).map(p => list[p.id]).find(Boolean);
  const host = u => new URL(u).hostname.replace(/^www\./, '');
  return {
    name: f => { const b = of(f); return b ? tidy(b.index) : (f.slug && risks[f.slug].bench) || ''; },
    say: f => { const b = of(f); return b ? [OF[b.of], b.second && `Second index: ${tidy(b.second)}`].filter(Boolean).join('. ') : ''; },
    src: l => l.map(of).filter(b => b?.source).map(b => [`Index, ${host(b.source)}${/\.pdf$/i.test(b.source) ? ' (PDF)' : ''}`, b.source]).filter((s, i, a) => a.findIndex(x => x[1] == s[1]) == i)
  };
};
