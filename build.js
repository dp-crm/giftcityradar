// Builds the website into docs/ from src/ and data/. Run: node build.js   (preview for Claude: node build.js --preview DIR)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const here = p => path.join(__dirname, p), text = p => fs.readFileSync(here(p), 'utf8'), json = p => JSON.parse(text(p));
const site = json('site.json'), funds = json('data/funds.json'), ownRates = json('data/deposits.json'), usd = json('data/usd.json'), counts = json('data/counts.json'), insurance = json('data/insurance.json'), managers = json('data/managers.json'), aifs = json('data/aifs.json'), banks = json('data/banks.json'), insurers = json('data/insurers.json'), market = json('data/market.json');
const news = json('data/news.json').sort((a, b) => a.date < b.date ? 1 : -1);
Object.assign(counts, { managers: managers.length, aifs: aifs.length, banks: banks.length, insurers: insurers.length });
// Rates from a private source are kept by hand in deposits-other.json. Once the sheet has the bank's own figures, those are used instead.
const deposits = [...ownRates, ...json('data/deposits-other.json').filter(x => !ownRates.some(d => d.bank == x.bank))].sort((a, b) => a.bank < b.bank ? -1 : 1);
const notes = require('./src/funds.js'), guideFn = require('./src/guides.js'), staticPages = require('./src/static.js'), home = require('./src/home.js'), extra = require('./src/extra.js'), phase2 = require('./src/phase2.js'), marketPages = require('./src/market.js'), aif = require('./src/aif.js'), ic = require('./src/icons.js'), art = require('./src/art.js'), linker = require('./src/links.js'), trust = require('./src/trust.js'), risks = require('./src/risks.js'), sizes = require('./src/size.js'), houses = require('./src/houses.js');

/* ---- helpers ---- */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inr = x => '₹' + Math.round(x).toLocaleString('en-IN'), usdf = x => 'USD ' + x.toLocaleString('en-US');
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = d => { const [y, m, n] = d.split('-'); return `${+n} ${M[m - 1]} ${y}`; }, dayS = d => { const [y, m, n] = d.split('-'); return `${+n} ${M[m - 1].slice(0, 3)} ${y}`; };
const [rateDay, rate] = usd[usd.length - 1], month = day(counts.made).replace(/^\d+ /, '');
const pct = r => r.length ? r.map(x => x.toFixed(2)).join('–') : '';
const range = i => { const a = deposits.flatMap(d => d.rates[i]); return [Math.min(...a), Math.max(...a)]; };
// Is the lowest or the highest rate for a term known only from a private source?
const rangeMark = i => range(i).map(x => deposits.filter(d => d.rates[i].includes(x)).every(d => d.private) ? trust.markW('Private source, not from the bank') : '');
const terms = ['Under 1 month', '1 to 3 months', '3 to 6 months', '6 to 9 months', '9 to 12 months', '1 to 2 years', '2 to 3 years', '3 to 5 years'];
let uid = 0;
const logo = n => { const k = 'L' + uid++; return text(`src/logo/${n}.svg`).replace(/id="(\w+)"/g, `id="$1${k}"`).replace(/url\(#(\w+)\)/g, `url(#$1${k})`); };
const data = (id, x) => `<script type="application/json" id="${id}">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`;
const go = (items, tag = 'h3') => `<ul class="go2">${items.map(([u, h, p]) => `<li><a href="@/${u}/"><${tag}>${h}</${tag}><p>${p}</p></a></li>`).join('')}</ul>`;

/* ---- rupee chart, shared by the home page and the Rupee Time Machine ---- */
const chart = (id, marks) => {
  const v = usd.map(r => r[1]), n = v.length - 1, lo = Math.floor(Math.min(...v)) - 1, hi = Math.ceil(Math.max(...v)) + 1, W = 640, H = 260;
  const X = i => +(i / n * W).toFixed(1), Y = y => +(H - (y - lo) / (hi - lo) * H).toFixed(1);
  const step = hi - lo > 14 ? 4 : 2, ticks = []; for (let y = Math.ceil((lo + .5) / step) * step; y < hi; y += step) ticks.push(y);
  let quarters = usd.map(([d], i) => [d, i]).filter(([d], i) => (d.slice(5, 7) - 1) % 3 == 0 && (!i || usd[i - 1][0].slice(0, 7) != d.slice(0, 7)));
  quarters = quarters.filter((_, i) => i % Math.ceil(quarters.length / 5) == 0);
  const top = v.indexOf(Math.max(...v));
  return { lo, hi, top, html: `<div class="plot" id="${id}" data-lo="${lo}" data-hi="${hi}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Rupees for one US dollar. It was ${v[0].toFixed(2)} on ${day(usd[0][0])}, reached ${v[top].toFixed(2)} on ${day(usd[top][0])} and was ${rate.toFixed(2)} on ${day(rateDay)}.">${ticks.map(y => `<path d="M0 ${Y(y)}H${W}" class="gl"/>`).join('')}<path fill="none" class="ln" stroke-width="2.5" stroke-linejoin="round" d="M${v.map((y, i) => X(i) + ' ' + Y(y)).join('L')}"/></svg>${marks}${ticks.map(y => `<span class="y" style="top:${(Y(y) / H * 100).toFixed(1)}%">₹${y}</span>`).join('')}${quarters.map(([d, i]) => `<span class="x" style="left:${(i / n * 100).toFixed(1)}%">${M[d.slice(5, 7) - 1].slice(0, 3)}${d.slice(5, 7) == '01' && i ? ' ' + d.slice(0, 4) : ''}</span>`).join('')}</div>` };
};
const usdData = () => data('usd', usd);

/* ---- funds ---- */
for (const f of funds) Object.assign(f, notes[f.name] ? { note: notes[f.name], slug: notes[f.name].slug, label: notes[f.name].short } : { label: f.name.replace(' (IFSC)', '') });
const bySlug = s => funds.find(f => f.slug == s), kind = f => f.type == 'Inbound' ? 'India-focused' : f.type == 'Outbound' ? 'Global' : '';
const say = (x, f) => x == 'Yes' ? 'Yes' : x == 'No' ? '<span class="no">No</span>' : trust.gap(f);
const clean = s => s.replace(/Mgmt fee/, 'Management fee').replace("Within 1 year: same as master fund's exit load", 'In the first year, whatever the Indian fund charges').replace('+ master 0.05%', 'plus 0.05% in the ETF').replace('+ other exp capped 0.25%', 'plus other expenses of up to 0.25%').replace('opex', 'expenses').replace('+ master TER', 'plus the cost of the fund it buys').replace(' p.a.', ' a year').replace(/366-730/, '366 to 730').replace(/(\d)-(\d)/g, '$1 to $2').replace(/to 1 to 2/, 'to 2');
const big = aif.items(aifs);
const navs_ = require('./src/nav.js')({ esc, dayS, trust, M, history: json('data/nav-history.json'), acc: (...a) => acc(...a) });
for (const f of [...funds, ...big]) { navs_.join(f); f.size = sizes[f.name]; }
for (const n of Object.keys(sizes)) if (![...funds, ...big].some(f => f.name == n)) throw Error('Fund size for a fund we do not have: ' + n);
const sizeText = f => `USD ${f.size.usd.toFixed(1)} million`, sizeDate = f => f.size.on ? `On ${dayS(f.size.on)}` : `Read on ${dayS(f.size.read)}. The page gives no date`, benchOf = f => f.size?.bench || (f.slug && risks[f.slug].bench) || '';
for (const f of [...funds, ...big]) f.st = trust.fundType(f);
const fundTable = (list, showKind, id = 'fundlist') => `<table class="funds" id="${id}"><thead><tr><th scope="col">Fund</th>${showKind ? '<th scope="col">Invests in</th>' : ''}<th scope="col">NRIs</th><th scope="col">Residents</th><th scope="col">Minimum</th><th scope="col">Exit charge</th></tr></thead><tbody>${[...list].sort((a, b) => a.label < b.label ? -1 : 1).map(f => `<tr data-type="${esc(f.type)}" data-nri="${esc(f.nri)}" data-res="${esc(f.resident)}" data-min="${f.min}" data-cls="${f.aif ? 'aif' : 'retail'}"><th scope="row">${f.slug ? `<a href="@/fund/${f.slug}/">${esc(f.label)}</a>` : esc(f.label)}${trust.outside(f.st) ? trust.markW('Facts not from the fund house') : ''}<small>${esc(f.house)}</small>${f.aif ? `<small class="aift">AIF${{ feeder: ' · Feeder fund', many: ' · Fund of funds' }[f.how] || ''}</small>` : ''}</th>${showKind ? `<td data-l="Invests in">${f.note ? f.note.focus : kind(f) || trust.NA}</td>` : ''}<td data-l="NRIs">${say(f.nri, f)}</td><td data-l="Residents">${say(f.resident, f)}</td><td data-l="Minimum">${f.min ? usdf(f.min) : trust.gap(f)}</td><td data-l="Exit charge">${f.exit ? (f.exit == 'Nil' ? 'None' : esc(clean(f.exit))) : trust.NA}</td></tr>`).join('')}</tbody></table>`;
// Retail funds and AIFs are different products, so every list shows them in two separate tables with the same columns
const fundLists = (r, b) => [['retail', 'Retail funds', r, `Open to ordinary investors, from USD ${Math.min(...r.filter(f => f.min).map(f => f.min)).toLocaleString('en-US')}.`], ['aifs', 'AIFs', b, 'Normally from USD 150,000, and sold in private. <a href="@/learn/gift-city-aif/">What is an AIF?</a>']].filter(x => x[2].length).map(([id, h, l, t]) => `<section class="fgrp" id="${id}"><div class="prose"><h2>${h} <span class="cnt">${l.length}</span></h2><p>${t}</p></div>${fundTable(l, true, id + 'list')}</section>`).join('');
const srcList = a => `<ul class="src">${a.map(([n, u]) => { const t = trust.SMALL[trust.type(u)]; return `<li><a href="${esc(u)}">${esc(n)}</a>${t ? `<small class="sty">${t}</small>` : ''}</li>`; }).join('')}</ul>`;
const host = u => new URL(u).hostname.replace(/^www\./, '');

const pages = [];
const add = p => pages.push(p);
// One word or phrase of each heading is in the accent colour, as on SIF Radar
const accent = h => h.includes('class="hgr"') ? h : h.replace(/GIFT City Radar|GIFT City|GIFT Lab|Rupee Time|FD Ladder|\bglobal funds|\bfunds\b|\bNRIs?\b|\bterms\b|\bpage\b|\bcalculate\b|\bstart\b|\binvest(?:ments)?\b|\bsafe\b|Learn|Privacy|Global|India\b/i, '<span class="hgr">$&</span>');
const head = (h1, lead, cap = '') => `<div class="ph"><h1>${accent(h1)}</h1><p class="sub">${lead}</p><!--crumb-->${cap ? `<p class="by">${cap}</p>` : ''}</div>`;
// Tool pages: a banner with a picture and three short steps, as on SIF Radar
const toolHead = (h1, lead, pic, steps) => `<div class="fmH lbH"><div><h1 class="t">${h1}</h1><p class="lead">${lead}</p></div>${art(pic, 'fmP')}</div><!--crumb--><div class="hw3"><b>How to use this page</b><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`;
const mono = n => `<span class="mono" aria-hidden="true">${esc(n.replace(/^(The|State) /, '').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase())}</span>`;
const acc = (h, hint, body, open) => `<details class="acc"${open ? ' open' : ''}><summary><h2>${h}</h2><span>${esc(hint)}</span></summary><div>${body}</div></details>`;
const ctx = { aifs, big, insurance, managers, banks, insurers, market, news, acc, esc, inr, usdf, day, dayS, month, pct, range, terms, data, go, chart, usdData, funds, deposits, usd, counts, site, rate, rateDay: day(rateDay), rateDayIso: rateDay, logo, fundTable, srcList, head, host, ic, art, toolHead, mono, kind, say, clean, trust, fundLists, risks, rangeMark, navBox: navs_.box, sizeText, sizeDate, benchOf };

// The note that goes with bank rates we did not get from the bank. With an id it stays hidden until such a bank is chosen in a tool.
ctx.rateNote = (id = '', bank = '') => `<p class="srcn"${id ? ` id="${id}" hidden` : ''}>${trust.mark}<span><b>Private source.</b> ${bank || id ? `${bank ? `These ${esc(bank)} rates` : 'The rates we hold for this bank'} did not come from the bank.` : 'Rates marked † did not come from the bank.'} Please double check with the bank before you decide.</span></p>`;
ctx.minAll = Math.min(...funds.filter(f => f.min).map(f => f.min));
ctx.noMin = funds.filter(f => !f.min).length;
{ const groups = {}; for (const f of funds.filter(f => f.min)) (groups[f.min] ??= []).push(f);
  const top = Math.max(...Object.keys(groups).map(Number));
  ctx.minRows = Object.keys(groups).map(Number).sort((a, b) => a - b).map(m => `<li style="--p:${(m / top * 100).toFixed(1)}%"><span><b>${usdf(m)}</b>, ${groups[m].length} ${groups[m].length == 1 ? 'fund' : 'funds'}</span><span class="num">${inr(m * rate)}</span><i></i></li>`).join(''); }

/* ---- parts that every fund page has: main risks, and what is still missing ---- */
const riskBox = slug => { const x = risks[slug]; if (!x) throw Error('No risks written for ' + slug + ' in src/risks.js'); return acc('Main risks', 'Our reading of its terms', `<ul class="b">${x.r.map(([h, t]) => `<li><b>${h}.</b> ${t}</li>`).join('')}</ul><p class="note">These are the main ones we see, not a full list. Any fund can lose money, including the amount you put in. The offer document has the complete risk section.</p>`, 1); };
// [name, one fund => true, false or a link-free note]. The data status page counts the same list.
const FACTS = [['Who can invest', f => f.nri == 'Yes' || f.resident == 'Yes'], ['Minimum', f => !!f.min], ['Yearly cost', f => f.plans.some(p => p.cost) || /%/.test(JSON.stringify(f.page?.table || ''))], ['Exit charge or exit rule', f => !!f.exit || /close/i.test(f.lock || '')], ['Latest NAV', f => f.plans.some(p => p.nav)], ['NAV history', navs_.has], ['Index it is compared with', f => !!benchOf(f)], ['Fund size', f => !!f.size], ['Past performance', () => false]];
const missing = l => { const no = FACTS.filter(([, t]) => !l.every(t)).map(x => x[0]); return acc('What we do not have yet', `${no.length} of ${FACTS.length} facts`, `<ul class="b">${no.map(x => `<li>${x}${l.length > 1 && l.some(FACTS.find(y => y[0] == x)[1]) ? ', for some of these funds' : ''}</li>`).join('')}</ul><p>We are working on these, and we add a fact only when we have a source for it. Until then, ask the fund house. <a href="@/data-status/">See the data status of every fund</a>.</p>`); };
Object.assign(ctx, { riskBox, missing, FACTS });

/* ---- home, lists, tools, plain pages ---- */
const guides = guideFn(ctx); ctx.guides = guides;
home(ctx).forEach(add); staticPages(ctx).forEach(add); extra(ctx).forEach(add); phase2(ctx).forEach(add); marketPages(ctx).forEach(add); require('./src/record.js')(ctx).forEach(add); aif.pages(ctx).forEach(add);


/* ---- fund pages ---- */
for (const f of funds.filter(f => f.slug)) {
  const n = f.note, out = f.type == 'Outbound', steps = f.exit.split(';').map(s => s.trim()).map(s => [clean(s.replace(/^[\d.]+%\s*/, '')), +(/^([\d.]+)%/.exec(s) || [])[1] || 0]).filter(s => s[1]);
  const base = Math.max(f.min, 10000), costs = f.plans.filter(p => p.cost), navs = f.plans.filter(p => p.nav), open = [f.nri == 'Yes' && 'NRIs', f.resident == 'Yes' && 'residents'].filter(Boolean).join(' and ');
  const facts = [['Invests in', n.focus], ['Open to', open ? open[0].toUpperCase() + open.slice(1) : ''], ['Minimum', f.min ? usdf(f.min) : 'Not available yet', f.min ? `About ${inr(f.min * rate)} on ${dayS(rateDay)}` : ''], ['Exit charge', !f.exit ? 'Not available yet' : f.exit == 'Nil' ? 'None' : steps.length ? `Up to ${Math.max(...steps.map(s => s[1]))}%` : ''], ['Lock-in', f.lock], ['Currency', f.currency == 'USD' ? 'US dollar' : f.currency], ['Fund size', f.size ? sizeText(f) : '', f.size ? sizeDate(f) : ''], ['Compared with', risks[n.slug].bench]].filter(x => x[1]);
  const plan = p => p.plan || 'Both plans', srt = a => [...a].sort((x, y) => x.plan < y.plan ? -1 : 1);
  const title = n.title || `${n.short.replace('International ', '')}: Minimum, Cost, Tax`;
  add({ path: `fund/${n.slug}/`, title, desc: n.desc || `${n.sum.split('. ')[0].replace(/\.$/, '').replace(/, for NRIs.*$/, ' for NRIs')}. Minimum, cost, exit charge and tax.`, crumbs: [['funds/', 'Funds'], [out ? 'funds/outbound/' : 'funds/inbound/', out ? 'Global' : 'India-focused']], name: n.short,
    fund: f.name, body: head(esc(n.short), n.sum, '').replace('<p class="sub">', `<p class="tags"><span class="tag a">${esc(f.house)}</span><span class="tag">${out ? 'Global' : 'India-focused'}</span>${f.nri == 'Yes' ? '<span class="tag">Open to NRIs</span>' : ''}${f.resident == 'Yes' ? '<span class="tag">Open to residents</span>' : ''}</p><p class="sub">`) + `
<div class="grid facts">${facts.map(([a, v, d]) => `<div class="cell"><small>${a}</small><span class="${/^([\d₹]|USD)/.test(v) ? 'val' : 'txt'}">${esc(v)}</span>${d ? `<small>${d}</small>` : ''}</div>`).join('')}</div>
${trust.box(f.st)}<p class="accl"><span>Facts from: ${trust.LABEL[f.st].toLowerCase()}. Checked ${dayS(n.official || f.checked)}.</span><button type="button" data-openall>Open all</button></p>
${acc('What it holds', n.focus, n.what.map(p => `<p>${p}</p>`).join(''), 1)}
${riskBox(n.slug)}
${acc('Who can invest', open ? open[0].toUpperCase() + open.slice(1) : 'Not available yet', `<p>${n.who}</p>${out && f.resident == 'Yes' ? `<p>Residents send the money under their <a href="@/learn/gift-city-for-residents/">yearly limit</a>.${!f.min ? ' <a href="@/learn/gift-city-taxation/#tcs-when-residents-send-money">TCS</a> of 20% applies above ₹10 lakh in a financial year.' : ` The minimum here ${f.min * rate > 1e6 ? 'is above' : 'by itself is below'} the ₹10 lakh line where 20% <a href="@/learn/gift-city-taxation/#tcs-when-residents-send-money">TCS</a> begins.`}</p>` : ''}`)}
${costs.length ? acc('What it costs each year', costs.length == 1 && !costs[0].plan ? 'Direct and Regular' : `${costs.length} ${costs.length == 1 ? 'plan' : 'plans'}`, `<table class="plain"><thead><tr><th scope="col">Plan</th><th scope="col">Yearly cost</th></tr></thead><tbody>${srt(costs).map(p => `<tr><th scope="row">${plan(p)}</th><td>${esc(clean(p.cost))}</td></tr>`).join('')}</tbody></table><p class="note"><a href="@/learn/how-to-invest-in-gift-city/#direct-or-through-a-distributor">Direct or Regular: what is the difference?</a></p>`) : acc('What it costs each year', 'Not available yet', `<p>${trust.work} Ask the fund house for the total yearly cost, with the cost of any fund it buys included.</p>`)}
${acc('If you leave early', steps.length ? `Up to ${Math.max(...steps.map(s => s[1]))}%` : f.exit ? 'No exit charge' : 'Not available yet', `${steps.length ? `<table class="plain r"><thead><tr><th scope="col">You redeem</th><th scope="col">Charge</th><th scope="col">On ${usdf(base)}</th></tr></thead><tbody>${steps.map(([l, p]) => `<tr><th scope="row">${esc(l[0].toUpperCase() + l.slice(1))}</th><td>${p}%</td><td>${usdf(Math.round(base * p / 100))}</td></tr>`).join('')}</tbody></table>` : f.exit ? '<p>The fund house states no exit charge.</p>' : '<p>Not available yet. We have not found the exit charge in any document we could read, and we are working on it. Ask for it, along with the number of days it applies for.</p>'}${n.entry ? `<p>${n.entry}</p>` : ''}${f.redeem ? `<p>Redemptions: ${esc(f.redeem[0].toLowerCase() + f.redeem.slice(1))}.</p>` : ''}${out ? '<p>Tax inside the fund also falls after <a href="@/lab/outbound-fund-tax/">24 months</a>.</p>' : ''}`)}
${acc('How it is taxed', f.tax || 'Read before you invest', `<p>${n.tax}</p><p><a href="@/learn/gift-city-taxation/">Read the tax guide</a>.</p>`)}
${navs.length ? navs_.box(srt(navs), plan, 'Plan') : acc('Latest NAV', 'Not available yet', `<p>${trust.work} We show a NAV only from the fund house’s own page.</p>`)}
${missing([f], n.slug)}
${acc('Ask before you decide', `${n.ask.length} questions`, `<ul class="b">${n.ask.map(q => `<li>${q}</li>`).join('')}</ul>`)}
${acc('Sources', trust.LABEL[f.st], `${srcList([...(n.src || []).map(([l, u]) => [u, l]), [f.site, 'Fund house page'], [f.source, 'Fund facts'], ...(f.size && !(n.src || []).some(x => x[1] == f.size.src[1]) ? [[f.size.src[1], f.size.src[0], 1]] : []), ...navs.map(p => [p.navSource, 'NAV'])].filter(([u], i, a) => u && a.findIndex(x => x[0] == u) == i).map(([u, l, own]) => [own || (n.src || []).some(x => x[1] == u) ? l : `${l}, ${host(u)}${/\.pdf$/i.test(u) ? ' (PDF)' : ''}`, u]))}<p class="note">The offer document decides if it differs from this page.</p>`)}
<section class="s"><h2>Funds with a similar aim</h2><p class="lead">Chosen by what they hold, not a recommendation.</p>${go(n.like.map(s => { const x = bySlug(s); return [`fund/${s}`, x.label, `${x.note.focus}.${x.min ? ` Minimum ${usdf(x.min)}.` : ''}`]; }).concat(phase2.houseSlug(f.house) ? [[`fund-house/${phase2.houseSlug(f.house)}`, `All ${f.house.replace(/ (Asset Management|AMC International|AMC|Alternate Asset Managers IFSC)$/, '')} GIFT City funds`, 'The same house’s funds side by side.']] : []).concat([[out ? 'funds/outbound' : 'funds/inbound', out ? 'All global funds' : 'All India-focused funds', 'The full list with who can invest, minimums and exit charges.']]))}</section>` });
}

/* ---- guides ---- */
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const g of guides) add({ path: `learn/${g.slug}/`, title: g.title, desc: g.desc, crumbs: [['learn/', 'Learn']], name: g.nav, article: g.h1,
  body: head(g.h1, g.lead, `By <a href="@/about/">GIFT City Radar</a> · Facts checked ${dayS(site.factsChecked)}`) + `<article class="prose">${g.parts.map(([h, b]) => `<h2 id="${slugify(h)}">${h}</h2>${b}`).join('\n')}<h2 id="sources">Sources</h2>${srcList(g.src.map(k => guideFn.S[k]))}</article>
<section class="s dark"><h2>${g.tool[1]}</h2><p class="lead">${g.tool[2]}</p><a class="btn btn-p" href="@/${g.tool[0]}/">Open the ${g.tool[1]}</a></section>
<section class="s"><h2>Read next</h2>${go(g.next.map(s => { const x = guides.find(y => y.slug == s); return [`learn/${s}`, x.h1, x.card]; }))}</section>` });

/* ---- page shell ---- */
const learnIn = g => !['gift-city-taxation', 'is-gift-city-safe'].includes(g.slug);
const menu = [['Explore', 'find', 'Every product and institution we cover.', 'Funds · AIFs · Banks · Insurance', [['GIFT City funds list', 'funds/'], ['India-focused funds', 'funds/inbound/'], ['Global funds', 'funds/outbound/'], ['AIF list', 'funds/aif/'], ['Dollar deposit rates', 'fd-rates/'], ['Dollar insurance', 'insurance/'], ['Fund houses', 'fund-houses/'], ['Fund managers', 'fund-managers/'], ['Banks', 'banks/'], ['Insurers', 'insurers/']]],
  ['Compare and tools', 'lab', 'GIFT Lab: tools for funds, tax and the rupee.', 'Compare · Returns · GIFT Lab', [['Compare funds', 'lab/compare/'], ['Returns calculator', 'lab/returns-calculator/'], ['Outbound fund tax', 'lab/outbound-fund-tax/'], ['Rupee Time Machine', 'lab/rupee-time-machine/'], ['FD calculator', 'lab/fd-calculator/'], ['FD Ladder', 'lab/fd-ladder/'], ['All GIFT Lab tools', 'lab/']]],
  ['Rules and tax', 'bank', 'What is allowed, what is taxed and what is safe.', 'Rule changes · Tax · Eligibility', [['Rule changes', 'rules/'], ['Who can invest?', 'rules/who-can-invest/'], ...guides.filter(g => !learnIn(g)).map(g => [g.nav, `learn/${g.slug}/`])]],
  ['Research', 'news', 'Numbers and news, and how we check them.', 'Numbers · News · Data status', [['GIFT City in numbers', 'gift-city-statistics/'], ['News', 'news/'], ['How we calculate', 'how-we-calculate/'], ['Data status', 'data-status/'], ['Corrections', 'corrections/']]],
  ['Learn', 'book', 'Understand GIFT City from the beginning.', 'What is GIFT City? · NRIs · Residents', [...guides.filter(learnIn).map(g => [g.nav, `learn/${g.slug}/`]), ['Glossary', 'glossary/'], ['All guides', 'learn/']]]];
const [mE, mT, mR, mS, mL] = menu.map(m => m[4]);
const foot = [['Explore', ...mE], ['GIFT Lab', ...mT], ['Rules and research', ...mR, ...mS.slice(0, 2)], ['Learn', ...mL], ['About this site', ['About us', 'about/'], ['Who runs this site', 'about/#who-runs-it'], ...mS.slice(2), ['Privacy', 'privacy/'], ['Terms', 'terms/']], ['Resources', ['IFSCA ↗', 'https://ifsca.gov.in'], ['RBI ↗', 'https://www.rbi.org.in'], ['Income-tax department ↗', 'https://www.incometax.gov.in']]];
const at = (p, u) => p.path == u ? ' aria-current="page"' : '';
const navDays = funds.flatMap(f => f.plans.filter(x => x.nav).map(x => x.navDate)).sort(), navDay = navDays[navDays.length - 1];
const tick = [`One US dollar was ₹${rate.toFixed(2)} on ${dayS(rateDay)} (RBI reference rate).`, `${funds.length} retail funds in our list, from USD ${ctx.minAll}.`, `${big.length} AIFs explained in plain words, normally from USD 150,000.`, `${funds.filter(f => f.resident == 'Yes').length} name residents and ${funds.filter(f => f.nri == 'Yes').length} name NRIs as eligible.`, `Latest NAVs are for ${dayS(navDay)}.`, `Residents can send up to USD 250,000 in a financial year.`];
// Runs before the page is drawn: theme, phone layout and the NRI or Resident choice
const early = `(function(){var h=document.documentElement;function g(k){try{return localStorage.getItem(k)}catch(e){}}function d(){h.classList.toggle("mm",(matchMedia("(pointer:coarse)").matches&&Math.min(screen.width,screen.height)<600)||innerWidth<=720)}h.setAttribute("data-theme",g("gcrTheme")=="light"?"light":"dark");h.setAttribute("data-who",g("gcrWho")=="nri"?"nri":"res");d();addEventListener("resize",d)})()`;
const nm = s => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" class="sico"><circle cx="8" cy="8" r="5.5"/><path d="M12.5 12.5L16 16"/></svg>`;
const header = p => `<header class="hdr"><div class="hdr-bar" id="hdrBar"></div>
<a class="hdr-logo" id="logo" href="@/" aria-label="GIFT City Radar home"><img class="mk" src="@/assets/logo.svg" alt="" width="46" height="44"><span class="hdr-nm">${['light', 'dark'].map(t => `<img class="${t == 'light' ? 'onl' : 'ond'} wm" src="@/assets/name-${t}.svg" alt="" width="137" height="19" loading="lazy">`).join('')}<span class="hdr-tag">Global.Investment.Simplified</span></span></a>
<form role="search" class="hdr-search" onsubmit="return false"><label for="topq" class="sr">Search funds, news and guides</label>${nm()}<input id="topq" type="search" placeholder="Search funds, news or guides" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="dd"><div id="dd" class="ddl" role="listbox" hidden></div></form>
<div class="tick" id="tick" role="button" tabindex="0" aria-pressed="false" title="Tap to pause"><div class="tk"><span>${tick.map(t => `<i>${t}</i>`).join('')}</span><span aria-hidden="true">${tick.map(t => `<i>${t}</i>`).join('')}</span></div></div>
<nav aria-label="Main" class="hdr-nav" id="tabs"><a class="ngh" href="@/"${at(p, '')}>${ic('home')}<span class="ngt">Home</span></a>${menu.map(([n, i, d, s, l]) => `<div class="ng${l.some(x => x[1] == p.path) || (n == 'Explore' && (p.fund || p.aifPage || /^(fd-rates|fund-house)\//.test(p.path))) || (n == 'Research' && p.newsItem) ? ' on' : ''}"><button type="button" class="ngb" aria-haspopup="true" aria-expanded="false">${ic(i)}<span class="ngt">${n}<small>${s}</small></span></button><div class="ngp"><div class="ngi">${ic(i, 26)}<b>${n}</b><span>${d}</span></div><div class="ngl">${l.map(([a, u]) => `<a href="@/${u}"${at(p, u)}>${a}</a>`).join('')}</div></div></div>`).join('')}
<div class="ngf"><div><p class="h4">Official sources</p><a href="https://ifsca.gov.in">IFSCA ↗</a><a href="https://www.rbi.org.in">RBI ↗</a></div><div><p class="h4">This site</p><a href="@/about/">About us</a><a href="@/terms/">Terms</a><a href="@/privacy/">Privacy</a></div></div></nav>
<div class="hdr-meta" aria-label="Data status"><span>Retail funds <b>${funds.length}</b> · AIFs <b>${aifs.length}</b></span><span>NAV date <b>${navDay.slice(8)}-${M[navDay.slice(5, 7) - 1].slice(0, 3)}-${navDay.slice(0, 4)}</b></span><span>USD <b>₹${rate.toFixed(2)}</b></span></div>
<div class="hdr-r"><div class="plan" role="group" aria-label="I live: NRI or Resident"><span class="plan-l">I am</span><div class="seg"><button type="button" data-who="nri" aria-pressed="false">NRI</button><button type="button" data-who="res" aria-pressed="true">Resident</button></div></div>
<button class="btn thm" id="themeBtn" type="button" aria-label="Switch light or dark" title="Switch light or dark"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="ico-moon" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/><g class="ico-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/></g></svg></button>
<button class="btn mbtn" id="menuBtn" type="button" aria-expanded="false" aria-controls="tabs" aria-label="Open menu"><svg class="ic-b" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><svg class="ic-x" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Menu</span></button></div></header>
<script>${place}</script>`;
// Phones: the menu button, logo, NRI or Resident switch and theme button share one fixed bar
const place = `(function(){var h=document.documentElement,q=function(s){return document.querySelector(s)},bar=q("#hdrBar"),pc=document.createElement("div"),on=false,L=[];pc.className="hdr-pc";[["#menuBtn",bar],["#logo",bar],[".plan",pc],[".hdr-meta",pc],["#themeBtn",bar],["#tabs",bar]].forEach(function(a){var e=q(a[0]),m=document.createComment("");e.parentNode.insertBefore(m,e);L.push([e,m,a[1]])});function f(){var m=h.classList.contains("mm");if(m==on)return;on=m;if(m)bar.appendChild(pc);L.forEach(function(x){m?x[2].appendChild(x[0]):x[1].parentNode.insertBefore(x[0],x[1])});if(!m)pc.remove()}f();addEventListener("resize",f)})()`;
const footer = p => `<footer class="ft"><svg class="ft-w" viewBox="0 0 1200 90" preserveAspectRatio="none" aria-hidden="true"><path class="ft-wf" d="M0 60C160 5 330 20 520 58S850 20 980 34s160 6 220-22V90H0z"/><path class="ft-wl" d="M0 60C160 5 330 20 520 58S850 20 980 34s160 6 220-22" vector-effect="non-scaling-stroke"/></svg><div class="ft-in">
<div class="ft-top"><div class="ft-brand"><img class="onl" src="@/assets/logo-full-light.svg" alt="GIFT City Radar" width="300" height="80" loading="lazy"><img class="ond" src="@/assets/logo-full-dark.svg" alt="GIFT City Radar" width="300" height="80" loading="lazy"><p>Funds, tax and rules in GIFT City, explained for NRIs and resident Indians.</p><p class="ft-badges"><span>${ic('bars', 16)}NAVs from fund houses</span><span>${ic('bank', 16)}A date on every rate</span></p></div>${site.operator ? `<p class="ft-arn"><b>Run by ${esc(site.operator)}</b>AMFI-registered mutual fund distributor, ${esc(site.arn)}.<br>It does not distribute GIFT City products.${site.email ? `<br><a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''}</p>` : ''}</div>
<div class="ft-grid">${foot.map(([h, ...l]) => `<nav class="ft-col${h == 'Resources' ? ' ft-res' : ''}" aria-label="${h}"><p class="h4">${h}</p>${l.map(([a, u]) => `<a href="${/^http/.test(u) ? u : '@/' + u}">${a}</a>`).join('')}</nav>`).join('')}</div>
<div class="ft-risk"><span>${ic('shield', 34)}</span><p><b>For education only.</b> Nothing here is investment, tax or legal advice, or an offer to sell any product. Investments carry risk, including loss of capital, and past performance does not show future results. Tax depends on where you live and can change. Read the official documents and speak to a qualified professional before you decide.</p></div>
<div class="ft-base"><span>GIFT City Radar is independent and is not affiliated with IFSCA or the company that runs GIFT City.</span>${p.path == '' ? '<span>The 3D city is built from satellite pictures and open map data. Some buildings and heights are estimates, and the building fronts, trees, cars and gold gateway are our own drawing, so it is not an exact likeness. World picture: NASA Blue Marble. Satellite pictures: contains modified Copernicus Sentinel data, December 2026. Building outlines and roads: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and Overture Maps Foundation, under the Open Database Licence.</span>' : ''}</div></div></footer>`;
const bottom = p => `<button type="button" class="totop" id="toTop" aria-label="Back to top">${ic('up', 20)}</button><nav id="bnav" class="bnav" aria-label="Main sections">${[['Home', '', 'home'], ['Funds list', 'funds/', 'filter'], ['Compare', 'lab/compare/', 'two'], ['News', 'news/', 'news'], ['GIFT Lab', 'lab/', 'lab']].map(([n, u, i]) => `<a href="@/${u}" data-in="${u}"${(u ? (p.path.startsWith(u) && !(u == 'lab/' && p.path == 'lab/compare/')) || (u == 'funds/' && (p.fund || p.aifPage)) : !p.path) ? ' aria-current="page"' : ''}>${ic(i, 28)}<span>${n}</span></a>`).join('')}</nav><div id="toast" role="status" aria-live="polite" hidden></div>`;
const index = [...pages.filter(p => p.path && p.path != '404').map(p => [p.path, p.fund || p.article || (/^fd-rates\/./.test(p.path) ? p.name + ' FD rates' : /^fund-house\//.test(p.path) ? p.name + ' funds' : p.name), p.aifPage ? 'AIF' : p.fund ? 'Fund' : p.article ? 'Guide' : p.newsItem ? 'News' : 'Page']), ...funds.filter(f => !f.slug).map(f => ['funds/', f.name, 'Fund']), ...big.filter(f => f.label != f.page.short).map(f => [`fund/${f.slug}/`, f.label, 'AIF']), ...aifs.filter(f => !big.some(b => b.reg == f.reg)).map(f => [`funds/aif/#q=${encodeURIComponent(ctx.nice(f.name))}`, ctx.nice(f.name), 'AIF']), ...deposits.filter(d => !phase2.bankSlug(d.bank)).map(d => ['fd-rates/', d.bank, 'Bank deposit rates'])];
const crumbs = p => p.path && p.path != '404' ? `<nav class="crumb" aria-label="Breadcrumb"><a href="@/">GIFT City Radar</a> › ${(p.crumbs || []).map(([u, n]) => `<a href="@/${u}">${n}</a> › `).join('')}<span aria-current="page">${esc(p.name)}</span></nav>` : '';
const brand = t => t.length <= 44 ? `${t} | GIFT City Radar` : t;
const ld = p => { const u = site.url + '/', out = [];
  if (p.path == '') out.push({ '@type': 'WebSite', name: 'GIFT City Radar', url: u }, { '@type': 'Organization', name: 'GIFT City Radar', url: u, logo: u + 'assets/logo.svg' });
  else out.push({ '@type': 'BreadcrumbList', itemListElement: [['', 'Home'], ...(p.crumbs || []), [p.path, p.name]].map(([x, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u + x })) });
  if (p.article) out.push({ '@type': 'Article', headline: p.article, description: p.desc, dateModified: site.factsChecked, mainEntityOfPage: u + p.path, publisher: { '@type': 'Organization', name: 'GIFT City Radar' }, author: { '@type': 'Organization', name: 'GIFT City Radar' } });
  if (p.newsItem) out.push({ '@type': 'NewsArticle', headline: p.newsItem.headline, description: p.desc, datePublished: p.newsItem.added, dateModified: p.newsItem.added, mainEntityOfPage: u + p.path, image: u + 'assets/share.jpg', isBasedOn: p.newsItem.source, publisher: { '@type': 'Organization', name: 'GIFT City Radar' }, author: { '@type': 'Organization', name: 'GIFT City Radar' } });
  if (p.dataset) out.push({ '@type': 'Dataset', name: p.dataset, description: p.desc, url: u + p.path, dateModified: counts.made, creator: { '@type': 'Organization', name: 'GIFT City Radar' }, isAccessibleForFree: true });
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': out }).replace(/</g, '\\u003c')}</script>`; };

const css = text('src/css/base.css') + text('src/css/site.css'), hcss = text('src/css/home.css'), js = text('src/js/site.js'), hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
// Every table scrolls inside its own frame, with the first column fixed
const frame = s => s.replace(/<table(?! class="cmp")[\s\S]*?<\/table>/g, t => `<div class="tw${/class="(funds|wide)/.test(t) ? ' big' : ''}" tabindex="0" role="region" aria-label="Table, scrolls sideways">${t}</div>`);
const tools = p => `<div class="pgt">${p.path && p.path != '404' ? `<a class="pgtb pgbk" href="@/${p.crumbs ? p.crumbs[p.crumbs.length - 1][0] : ''}">${ic('back')}<span>Back</span></a>` : ''}<div class="pgts" role="group" aria-label="Page actions">${p.fund ? `<button type="button" class="pgtb fcmp" data-cmp="${esc(p.fund)}" aria-pressed="false">${ic('plus', 18)}<span>Compare</span></button>` : ''}<a class="pgtb" data-share="wa" href="https://wa.me/" title="Share on WhatsApp" aria-label="Share this page on WhatsApp">${ic('wa')}</a><button type="button" class="pgtb" data-share="pdf" title="Print or save as PDF" aria-label="Print this page or save it as a PDF">${ic('pdf')}</button><button type="button" class="pgtb" data-share="link" title="Share the link" aria-label="Share the link of this page">${ic('share')}</button></div></div>`;
// Topics, funds, fund houses and banks named in a sentence become highlighted links (src/links.js)
const weave = linker([...funds.filter(f => f.slug).map(f => [f.label, `fund/${f.slug}/`]), ...big.map(f => [f.label, `fund/${f.slug}/`]), ...Object.values(houses).map(h => [h.name, `fund-house/${h.slug}/`]), ['PPFAS', 'fund-house/parag-parikh/'], ...deposits.filter(d => phase2.bankSlug(d.bank)).map(d => [d.bank, `fd-rates/${phase2.bankSlug(d.bank)}/`])]);
const plainPages = ['404', 'glossary/', 'privacy/', 'terms/'];
const inner = p => plainPages.includes(p.path) ? page(p) : weave(page(p), p.path);
const page = p => p.path == '' ? p.body : `${tools(p)}<div class="${p.wide ? 'fp full' : 'fp'}">${frame(p.body.replace('<!--crumb-->', crumbs(p)))}<p class="disc">For education only. Not advice, an offer or a recommendation. <a href="@/terms/">Terms</a></p></div>`;
const shell = (p, base) => { const up = base || '../'.repeat(p.path.split('/').length - 1) || './', rel = s => s.replace(/="@\/([^"]*)"/g, (_, x) => `="${x ? up + x : up}"`).replace(/="\.\/(?=[^"])/g, '="'), t = brand(p.title);
  return rel(`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title><meta name="description" content="${esc(p.desc)}">
${site.live && !p.noindex ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${site.url}/${p.path}">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.desc)}"><meta property="og:type" content="${p.article || p.newsItem ? 'article' : 'website'}"><meta property="og:url" content="${site.url}/${p.path}"><meta property="og:image" content="${site.url}/assets/share.jpg"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#10243a"><link rel="icon" href="@/assets/logo.svg" type="image/svg+xml">
<script>${early}</script><link rel="preload" href="@/assets/fonts/source-serif-4-latin-400-600.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="@/assets/fonts/inter-latin-400-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="@/assets/css/site.css?v=${hash(css)}">${p.path == '' ? `<style>${hcss}</style>` : ''}
${ld(p)}</head><body>
<a class="skip" href="#main">Skip to content</a>
<div class="wrap">${header(p)}
<main id="main">${inner(p)}</main>
${footer(p)}</div>
${bottom(p)}
<script src="@/assets/js/site.js?v=${hash(js)}" defer></script>${p.path == '' ? `<script src="@/assets/zoom/zoom.js?v=${hash(text('src/home/zoom.js'))}" defer></script>` : ''}</body></html>
`); };

/* ---- write ---- */
const zoom = root => text('src/home/zoom.js').replace("root = 'img/'", `root = '${root}img/'`).replace("fetch('city.json')", `fetch('${root}city.json')`);
const copy = (a, b) => fs.cpSync(here(a), b, { recursive: true });
const assets = out => { copy('src/fonts', out + '/assets/fonts'); copy('src/logo/mark-small.svg', out + '/assets/logo.svg'); for (const [a, z] of [['header-light', 'light'], ['header-dark', 'dark'], ['full-light', 'full-light'], ['full-dark', 'full-dark']]) copy(`src/logo/logo-${a}.svg`, `${out}/assets/logo-${z}.svg`);
  // The words alone, for the header, where the mark and tagline sit beside them
  for (const t of ['light', 'dark']) fs.writeFileSync(`${out}/assets/name-${t}.svg`, text(`src/logo/logo-header-${t}.svg`).replace(/viewBox="[^"]+"/, 'viewBox="822 264 1874 260"').replace(/(<svg[^>]*?) width="[^"]*"/, '$1 width="1874"').replace(/(<svg[^>]*?) height="[^"]*"/, '$1 height="260"')); for (const d of ['css', 'js', 'zoom']) fs.mkdirSync(`${out}/assets/${d}`, { recursive: true });
  fs.writeFileSync(out + '/assets/css/site.css', css); fs.writeFileSync(out + '/assets/js/site.js', js); fs.writeFileSync(out + '/assets/search.json', JSON.stringify(index)); copy('src/home/img', out + '/assets/zoom/img'); copy('src/home/city.json', out + '/assets/zoom/city.json'); fs.writeFileSync(out + '/assets/zoom/zoom.js', zoom('assets/zoom/')); if (fs.existsSync(here('src/share.jpg'))) copy('src/share.jpg', out + '/assets/share.jpg'); };
// Pages that moved on 30 December 2026. The old test address shows a short page that sends the reader on.
const moved = { 'compare/': 'lab/compare/', 'tools/returns-calculator/': 'lab/returns-calculator/', 'tools/fd-calculator/': 'lab/fd-calculator/', 'tools/can-i-invest/': 'rules/who-can-invest/', 'updates/': 'rules/' };
const forward = (a, b) => { const to = '../'.repeat(a.split('/').length - 1) + b; return `<!DOCTYPE html>\n<html lang="en-IN"><head><meta charset="utf-8"><title>This page has moved</title><meta name="robots" content="noindex"><link rel="canonical" href="${site.url}/${b}"><meta http-equiv="refresh" content="0; url=${to}"></head><body><p>This page has moved. <a href="${to}">Open the new address</a>.</p></body></html>\n`; };
module.exports = { pages, header, footer, bottom, early, index, inner, css, hcss, js, assets, brand, esc };

if (require.main === module) {
  if (process.argv[2] == '--preview') return require('./scripts/preview.js')(module.exports, process.argv[3]);
  const out = here('docs'), cname = fs.existsSync(out + '/CNAME') && fs.readFileSync(out + '/CNAME');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out); assets(out);
  for (const p of pages) { const f = p.path == '404' ? out + '/404.html' : `${out}/${p.path}index.html`; fs.mkdirSync(path.dirname(f), { recursive: true });
    // GitHub shows 404.html at any depth, so it sets its own base: the test address has a folder, the real domain does not
    const base = `<script>document.write('<base href="'+(/github\\.io$/.test(location.hostname)?'/giftcityradar/':'/')+'">')</script>`;
    fs.writeFileSync(f, p.path == '404' ? shell(p).replace('<head>', '<head>' + base).replace(/<a class="skip".*?<\/a>/, '') : shell(p)); }
  for (const [a, b] of Object.entries(moved)) { if (!pages.some(p => p.path == b)) throw Error('moved page is missing: ' + b); fs.mkdirSync(out + '/' + a, { recursive: true }); fs.writeFileSync(`${out}/${a}index.html`, forward(a, b)); }
  const urls = pages.filter(p => !p.noindex);
  fs.writeFileSync(out + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(p => `<url><loc>${site.url}/${p.path}</loc><lastmod>${p.live ? counts.made : site.factsChecked}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(out + '/robots.txt', site.live ? `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n` : 'User-agent: *\nAllow: /\n');
  fs.writeFileSync(out + '/.nojekyll', ''); if (cname) fs.writeFileSync(out + '/CNAME', cname);
  console.log(`Built ${pages.length} pages into docs/${site.live ? '' : ' (hidden from search engines until "live" is true in site.json)'}`);
}
