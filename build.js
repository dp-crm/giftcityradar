// Builds the website into docs/ from src/ and data/. Run: node build.js   (preview for Claude: node build.js --preview DIR)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const here = p => path.join(__dirname, p), text = p => fs.readFileSync(here(p), 'utf8'), json = p => JSON.parse(text(p));
const site = json('site.json'), funds = json('data/funds.json'), deposits = json('data/deposits.json'), usd = json('data/usd.json'), counts = json('data/counts.json');
const notes = require('./src/funds.js'), guideFn = require('./src/guides.js'), staticPages = require('./src/static.js'), home = require('./src/home.js');

/* ---- helpers ---- */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inr = x => '₹' + Math.round(x).toLocaleString('en-IN'), usdf = x => 'USD ' + x.toLocaleString('en-US');
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = d => { const [y, m, n] = d.split('-'); return `${+n} ${M[m - 1]} ${y}`; }, dayS = d => { const [y, m, n] = d.split('-'); return `${+n} ${M[m - 1].slice(0, 3)} ${y}`; };
const [rateDay, rate] = usd[usd.length - 1], month = day(counts.made).replace(/^\d+ /, '');
const pct = r => r.length ? r.map(x => x.toFixed(2)).join('–') : '';
const range = i => { const a = deposits.flatMap(d => d.rates[i]); return [Math.min(...a), Math.max(...a)]; };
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
  return { lo, hi, top, html: `<div class="plot" id="${id}" data-lo="${lo}" data-hi="${hi}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Rupees for one US dollar. It was ${v[0].toFixed(2)} on ${day(usd[0][0])}, reached ${v[top].toFixed(2)} on ${day(usd[top][0])} and was ${rate.toFixed(2)} on ${day(rateDay)}.">${ticks.map(y => `<path d="M0 ${Y(y)}H${W}" stroke="#ffffff2e"/>`).join('')}<path fill="none" stroke="#c5a568" stroke-width="2" stroke-linejoin="round" d="M${v.map((y, i) => X(i) + ' ' + Y(y)).join('L')}"/></svg>${marks}${ticks.map(y => `<span class="y" style="top:${(Y(y) / H * 100).toFixed(1)}%">₹${y}</span>`).join('')}${quarters.map(([d, i]) => `<span class="x" style="left:${(i / n * 100).toFixed(1)}%">${M[d.slice(5, 7) - 1].slice(0, 3)}${d.slice(5, 7) == '01' && i ? ' ' + d.slice(0, 4) : ''}</span>`).join('')}</div>` };
};
const usdData = () => data('usd', usd);

/* ---- funds ---- */
for (const f of funds) Object.assign(f, notes[f.name] ? { note: notes[f.name], slug: notes[f.name].slug, label: notes[f.name].short } : { label: f.name.replace(' (IFSC)', '') });
const bySlug = s => funds.find(f => f.slug == s), kind = f => f.type == 'Inbound' ? 'India-focused' : f.type == 'Outbound' ? 'Global' : '';
const say = x => x == 'Yes' ? 'Yes' : x == 'No' ? '<span class="no">No</span>' : '<span class="no">Not stated</span>';
const clean = s => s.replace(/Mgmt fee/, 'Management fee').replace('opex', 'expenses').replace('+ master TER', 'plus the cost of the fund it buys').replace(' p.a.', ' a year').replace(/366-730/, '366 to 730').replace(/(\d)-(\d)/g, '$1 to $2').replace(/to 1 to 2/, 'to 2');
const fundTable = (list, showKind) => `<table class="funds" id="fundlist"><thead><tr><th scope="col">Fund</th>${showKind ? '<th scope="col">Invests in</th>' : ''}<th scope="col">NRIs</th><th scope="col">Residents</th><th scope="col">Minimum</th><th scope="col">Exit charge</th></tr></thead><tbody>${[...list].sort((a, b) => a.label < b.label ? -1 : 1).map(f => `<tr data-type="${esc(f.type)}" data-nri="${esc(f.nri)}" data-res="${esc(f.resident)}" data-min="${f.min}"><th scope="row">${f.slug ? `<a href="@/fund/${f.slug}/">${esc(f.label)}</a>` : esc(f.label)}<small>${esc(f.house)}</small></th>${showKind ? `<td data-l="Invests in">${f.note ? f.note.focus : kind(f) || '<span class="no">Not stated</span>'}</td>` : ''}<td data-l="NRIs">${say(f.nri)}</td><td data-l="Residents">${say(f.resident)}</td><td data-l="Minimum">${f.min ? usdf(f.min) : '<span class="no">Not stated</span>'}</td><td data-l="Exit charge">${f.exit ? (f.exit == 'Nil' ? 'None' : esc(clean(f.exit))) : '<span class="no">Not stated</span>'}</td></tr>`).join('')}</tbody></table>`;
const srcList = a => `<ul class="src">${a.map(([n, u]) => `<li><a href="${esc(u)}">${esc(n)}</a></li>`).join('')}</ul>`;
const host = u => new URL(u).hostname.replace(/^www\./, '');

const pages = [];
const add = p => pages.push(p);
const head = (h1, lead, cap = '') => `<div class="ph w"><h1>${h1}</h1><p class="lead">${lead}</p>${cap ? `<p class="cap">${cap}</p>` : ''}</div>`;
const ctx = { esc, inr, usdf, day, dayS, month, pct, range, terms, data, go, chart, usdData, funds, deposits, usd, counts, site, rate, rateDay: day(rateDay), rateDayIso: rateDay, logo, fundTable, srcList, head, host };

ctx.minAll = Math.min(...funds.filter(f => f.min).map(f => f.min));
ctx.noMin = funds.filter(f => !f.min).length;
{ const groups = {}; for (const f of funds.filter(f => f.min)) (groups[f.min] ??= []).push(f);
  const top = Math.max(...Object.keys(groups).map(Number));
  ctx.minRows = Object.keys(groups).map(Number).sort((a, b) => a - b).map(m => `<li style="--p:${(m / top * 100).toFixed(1)}%"><span><b>${usdf(m)}</b>, ${groups[m].length} ${groups[m].length == 1 ? 'fund' : 'funds'}</span><span class="num">${inr(m * rate)}</span><i></i></li>`).join(''); }

/* ---- home, lists, tools, plain pages ---- */
const guides = guideFn(ctx); ctx.guides = guides;
home(ctx).forEach(add); staticPages(ctx).forEach(add);

/* ---- fund pages ---- */
for (const f of funds.filter(f => f.slug)) {
  const n = f.note, out = f.type == 'Outbound', steps = f.exit.split(';').map(s => s.trim()).map(s => [clean(s.replace(/^[\d.]+%\s*/, '')), +(/^([\d.]+)%/.exec(s) || [])[1] || 0]).filter(s => s[1]);
  const base = Math.max(f.min, 10000), costs = f.plans.filter(p => p.cost), navs = f.plans.filter(p => p.nav), open = [f.nri == 'Yes' && 'NRIs', f.resident == 'Yes' && 'residents'].filter(Boolean).join(' and ');
  const facts = [['Invests in', n.focus], ['Open to', open ? open[0].toUpperCase() + open.slice(1) : ''], ['Minimum', usdf(f.min), `About ${inr(f.min * rate)} on ${dayS(rateDay)}`], ['Exit charge', f.exit == 'Nil' ? 'None' : steps.length ? `Up to ${Math.max(...steps.map(s => s[1]))}%` : ''], ['Lock-in', f.lock], ['Currency', f.currency == 'USD' ? 'US dollar' : f.currency]].filter(x => x[1]);
  const plan = p => p.plan == 'Direct' ? 'Direct' : 'Regular', srt = a => [...a].sort((x, y) => x.plan < y.plan ? -1 : 1);
  const title = `${n.short.replace('International ', '')}: Minimum, Cost, Tax`;
  add({ path: `fund/${n.slug}/`, title, desc: `${n.sum.split('. ')[0].replace(/\.$/, '').replace(/, for NRIs.*$/, ' for NRIs')}. Minimum, cost, exit charge and tax.`, crumbs: [['funds/', 'Funds'], [out ? 'funds/outbound/' : 'funds/inbound/', out ? 'Global' : 'India-focused']], name: n.short,
    body: head(esc(n.short), n.sum, `From ${esc(f.house)}. Facts checked ${day(f.checked)}.`) + `<div class="w band flush"><div class="art"><div class="prose">
<h2>What it holds</h2>${n.what.map(p => `<p>${p}</p>`).join('')}
<h2>Who can invest</h2><p>${n.who}</p>${out && f.resident == 'Yes' ? `<p>For a resident, the money goes under the Liberalised Remittance Scheme. The smallest investment here is about ${inr(f.min * rate)}, which ${f.min * rate > 1e6 ? 'is above' : 'by itself is below'} the ₹10 lakh yearly line where 20% TCS begins. Other remittances in the same year count too.</p>` : ''}
${costs.length ? `<h2>What it costs each year</h2><table class="plain"><thead><tr><th scope="col">Plan</th><th scope="col">Yearly cost</th></tr></thead><tbody>${srt(costs).map(p => `<tr><th scope="row">${plan(p)}</th><td>${esc(clean(p.cost))}</td></tr>`).join('')}</tbody></table><p>Direct means you invest without a distributor. Regular includes what the distributor is paid.</p>` : ''}
<h2>If you leave early</h2>${steps.length ? `<table class="plain r"><thead><tr><th scope="col">You redeem</th><th scope="col">Charge</th><th scope="col">On ${usdf(base)}</th></tr></thead><tbody>${steps.map(([l, p]) => `<tr><th scope="row">${esc(l[0].toUpperCase() + l.slice(1))}</th><td>${p}%</td><td>${usdf(Math.round(base * p / 100))}</td></tr>`).join('')}</tbody></table>` : '<p>The fund house states no exit charge.</p>'}${f.redeem ? `<p>Redemptions: ${esc(f.redeem[0].toLowerCase() + f.redeem.slice(1))}.</p>` : ''}${out ? '<p>Tax makes its own line at 24 months. Gains on investments held for less are taxed at a much higher rate inside an outbound fund.</p>' : ''}
<h2>How it is taxed</h2><p>${n.tax}</p><p><a href="@/learn/gift-city-taxation/">Read the tax guide</a> for deposits, funds and TCS.</p>
${navs.length ? `<h2>Latest NAV in our record</h2><table class="plain r"><thead><tr><th scope="col">Plan</th><th scope="col">NAV, USD</th><th scope="col">Date</th></tr></thead><tbody>${srt(navs).map(p => `<tr><th scope="row">${plan(p)}</th><td>${p.nav.toFixed(4)}</td><td>${dayS(p.navDate)}</td></tr>`).join('')}</tbody></table><p class="sm">One day’s value says nothing about how the fund has done. We began recording NAVs in December 2026.</p>` : ''}
<h2>Ask before you decide</h2><ul class="b">${n.ask.map(q => `<li>${q}</li>`).join('')}</ul>
<h2>Sources</h2>${srcList([[f.site, 'Fund house page'], [f.source, 'Fund facts'], ...navs.map(p => [p.navSource, 'NAV'])].filter(([u], i, a) => u && a.findIndex(x => x[0] == u) == i).map(([u, l]) => [`${l}, ${host(u)}${/\.pdf$/i.test(u) ? ' (PDF)' : ''}`, u]))}<p class="sm">The offer document decides if it differs from this page.</p>
</div><aside class="side"><h2>At a glance</h2><dl class="ledger" style="border:0">${facts.map(([a, b, d]) => `<div><dt>${a}</dt><dd class="sm" style="text-align:right">${esc(b)}</dd>${d ? `<dd class="cap" style="grid-column:1/-1">${d}</dd>` : ''}</div>`).join('')}</dl></aside></div></div>
<section class="s white"><div class="w"><h2>Funds with a similar aim</h2><p class="lead">Chosen by what they hold. This is not a recommendation.</p>${go(n.like.map(s => { const x = bySlug(s); return [`fund/${s}`, x.label, `${x.note.focus}. Minimum ${usdf(x.min)}.`]; }).concat([[out ? 'funds/outbound' : 'funds/inbound', out ? 'All global funds' : 'All India-focused funds', 'The full list with who can invest, minimums and exit charges.']]))}</div></section>` });
}

/* ---- guides ---- */
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const g of guides) add({ path: `learn/${g.slug}/`, title: g.title, desc: g.desc, crumbs: [['learn/', 'Learn']], name: g.nav, article: g.h1,
  body: head(g.h1, g.lead, `Facts checked ${day(site.factsChecked)}`) + `<div class="w band flush"><div class="art"><article class="prose">${g.parts.map(([h, b]) => `<h2 id="${slugify(h)}">${h}</h2>${b}`).join('\n')}<h2 id="sources">Sources</h2>${srcList(g.src.map(k => guideFn.S[k]))}</article>
<aside class="side"><nav aria-label="On this page"><h2>On this page</h2>${g.parts.map(([h]) => `<a href="#${slugify(h)}">${h}</a>`).join('')}</nav></aside></div></div>
<section class="s dark"><div class="w split even"><div><h2>${g.tool[1]}</h2><p class="lead">${g.tool[2]}</p></div><div><a class="btn" href="@/${g.tool[0]}/">Open the ${g.tool[1]}</a></div></div></section>
<section class="s"><div class="w"><h2>Read next</h2>${go(g.next.map(s => { const x = guides.find(y => y.slug == s); return [`learn/${s}`, x.h1, x.card]; }))}</div></section>` });

/* ---- page shell ---- */
const nav = [['Funds', 'funds/'], ['Deposit rates', 'fd-rates/'], ['GIFT Lab', 'lab/'], ['Learn', 'learn/'], ['About', 'about/']];
const foot = [['Investments', ['All retail funds', 'funds/'], ['India-focused funds', 'funds/inbound/'], ['Global funds', 'funds/outbound/'], ['Dollar deposit rates', 'fd-rates/']], ['Tools', ['FD calculator', 'tools/fd-calculator/'], ['Rupee Time Machine', 'lab/rupee-time-machine/'], ['FD Ladder', 'lab/fd-ladder/'], ['GIFT Lab', 'lab/']], ['Learn', ...guides.map(g => [g.nav, `learn/${g.slug}/`])], ['About', ['About us', 'about/'], ['How we calculate', 'how-we-calculate/'], ['Privacy', 'privacy/'], ['Terms', 'terms/']]];
const disc = `For education only. Nothing here is investment, tax or legal advice, or an offer to sell any product. Investments carry risk, including loss of capital, and past performance does not show future results. Tax depends on where you live and can change. Read the official documents and speak to a qualified professional before you decide. GIFT City Radar is independent and is not affiliated with IFSCA or the company that runs GIFT City.`;
const header = p => { const links = nav.map(([a, b]) => `<a href="@/${b}"${p.path.startsWith(b) || (b == 'funds/' && p.path.startsWith('fund/')) || (b == 'fd-rates/' && p.path.startsWith('tools/')) ? ' aria-current="true"' : ''}>${a}</a>`).join(''); return `<header><div class="w"><a class="brand" href="@/" aria-label="GIFT City Radar home">${logo('logo-header-light')}</a><nav aria-label="Main">${links}</nav><details class="menu"><summary>Menu</summary><div>${links}</div></details></div></header>`; };
const footer = p => `<footer class="dark"><div class="w"><div class="brand">${logo('logo-full-dark')}</div><nav class="pg" aria-label="Footer">${foot.map(([h, ...l]) => `<div><h2>${h}</h2><ul>${l.map(([a, u]) => `<li><a href="@/${u}">${a}</a></li>`).join('')}</ul></div>`).join('')}</nav><div class="dis">${site.operator ? `<p class="sm">${esc(site.operator)}</p>` : ''}<p class="sm">${disc}</p>${p.path == '' ? '<p class="cap">The 3D city is built from satellite pictures and open map data. Some buildings and heights are estimates, so it is not an exact likeness. World picture: NASA Blue Marble. Satellite pictures: contains modified Copernicus Sentinel data, December 2026. Building outlines: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and Overture Maps Foundation, under the Open Database Licence.</p>' : ''}</div></div></footer>`;
const crumbs = p => p.path && p.path != '404' ? `<nav class="crumb w" aria-label="Breadcrumb"><ol><li><a href="@/">Home</a></li>${p.crumbs?.map(([u, n]) => `<li><a href="@/${u}">${n}</a></li>`).join('') || ''}<li aria-current="page">${esc(p.name)}</li></ol></nav>` : '';
const brand = t => t.length <= 44 ? `${t} | GIFT City Radar` : t;
const ld = p => { const u = site.url + '/', out = [];
  if (p.path == '') out.push({ '@type': 'WebSite', name: 'GIFT City Radar', url: u }, { '@type': 'Organization', name: 'GIFT City Radar', url: u, logo: u + 'assets/logo.svg' });
  else out.push({ '@type': 'BreadcrumbList', itemListElement: [['', 'Home'], ...(p.crumbs || []), [p.path, p.name]].map(([x, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u + x })) });
  if (p.article) out.push({ '@type': 'Article', headline: p.article, description: p.desc, dateModified: site.factsChecked, mainEntityOfPage: u + p.path, publisher: { '@type': 'Organization', name: 'GIFT City Radar' }, author: { '@type': 'Organization', name: 'GIFT City Radar' } });
  if (p.dataset) out.push({ '@type': 'Dataset', name: p.dataset, description: p.desc, url: u + p.path, dateModified: counts.made, creator: { '@type': 'Organization', name: 'GIFT City Radar' }, isAccessibleForFree: true });
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': out }).replace(/</g, '\\u003c')}</script>`; };

const css = text('src/css/site.css'), hcss = text('src/css/home.css'), js = text('src/js/site.js'), hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
// The five main sections open with the city at night
const inner = p => ['funds/', 'fd-rates/', 'lab/', 'learn/', 'about/'].includes(p.path) ? (crumbs(p) + p.body).replace(/^([\s\S]*?<div class="ph w">[\s\S]*?<\/div>)/, '<div class="city">$1</div>') : crumbs(p) + p.body;
const shell = p => { const up = '../'.repeat(p.path.split('/').length - 1) || './', rel = s => s.replace(/="@\/([^"]*)"/g, (_, x) => `="${x ? up + x : up}"`).replace(/="\.\/(?=[^"])/g, '="'), t = brand(p.title);
  return rel(`<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t)}</title><meta name="description" content="${esc(p.desc)}">
${site.live && !p.noindex ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${site.url}/${p.path}">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.desc)}"><meta property="og:type" content="${p.article ? 'article' : 'website'}"><meta property="og:url" content="${site.url}/${p.path}"><meta property="og:image" content="${site.url}/assets/share.jpg"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f7f5ef"><link rel="icon" href="@/assets/logo.svg" type="image/svg+xml">
<link rel="preload" href="@/assets/fonts/m600.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="@/assets/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="@/assets/css/site.css?v=${hash(css)}">${p.path == '' ? `<style>${hcss}</style>` : ''}
${ld(p)}</head><body${p.path == '' ? '' : ' class="inner"'}>
<a class="skip" href="#main">Skip to content</a>
${header(p)}
<main id="main">${inner(p)}</main>
${footer(p)}
<script src="@/assets/js/site.js?v=${hash(js)}" defer></script>${p.path == '' ? `<script src="@/assets/zoom/zoom.js?v=${hash(text('src/home/zoom.js'))}" defer></script>` : ''}</body></html>
`); };

/* ---- write ---- */
const zoom = root => text('src/home/zoom.js').replace("root = 'img/'", `root = '${root}img/'`).replace("fetch('city.json')", `fetch('${root}city.json')`);
const copy = (a, b) => fs.cpSync(here(a), b, { recursive: true });
const assets = out => { copy('src/fonts', out + '/assets/fonts'); copy('src/logo/mark-small.svg', out + '/assets/logo.svg'); for (const d of ['css', 'js', 'zoom']) fs.mkdirSync(`${out}/assets/${d}`, { recursive: true });
  fs.writeFileSync(out + '/assets/css/site.css', css); fs.writeFileSync(out + '/assets/js/site.js', js); copy('src/home/img', out + '/assets/zoom/img'); copy('src/home/city.json', out + '/assets/zoom/city.json'); fs.writeFileSync(out + '/assets/zoom/zoom.js', zoom('assets/zoom/')); if (fs.existsSync(here('src/share.jpg'))) copy('src/share.jpg', out + '/assets/share.jpg'); };
module.exports = { pages, header, footer, inner, css, hcss, js, assets, brand, esc };

if (require.main === module) {
  if (process.argv[2] == '--preview') return require('./scripts/preview.js')(module.exports, process.argv[3]);
  const out = here('docs'), cname = fs.existsSync(out + '/CNAME') && fs.readFileSync(out + '/CNAME');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out); assets(out);
  for (const p of pages) { const f = p.path == '404' ? out + '/404.html' : `${out}/${p.path}index.html`; fs.mkdirSync(path.dirname(f), { recursive: true });
    // 404.html is shown at any depth, so its links must be complete addresses
    fs.writeFileSync(f, p.path == '404' ? shell({ ...p }).replace(/(href|src)="(?!https?:|#|data:|mailto:)(?:\.\/)?([^"]*)"/g, `$1="${site.url}/$2"`) : shell(p)); }
  const urls = pages.filter(p => !p.noindex);
  fs.writeFileSync(out + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(p => `<url><loc>${site.url}/${p.path}</loc><lastmod>${p.live ? counts.made : site.factsChecked}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(out + '/robots.txt', site.live ? `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n` : 'User-agent: *\nAllow: /\n');
  fs.writeFileSync(out + '/.nojekyll', ''); if (cname) fs.writeFileSync(out + '/CNAME', cname);
  console.log(`Built ${pages.length} pages into docs/${site.live ? '' : ' (hidden from search engines until "live" is true in site.json)'}`);
}
