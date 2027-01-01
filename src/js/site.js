// All page behaviour. start() runs once for a page; each part does nothing when its elements are not there.
{
const $ = id => document.getElementById(id), all = (s, r = document) => [...r.querySelectorAll(s)];
const read = id => JSON.parse($(id).textContent);
const inr = x => (x < 0 ? '−' : '') + '₹' + Math.round(Math.abs(x)).toLocaleString('en-IN'), usd = x => (x < 0 ? '−' : '') + 'USD ' + Math.round(Math.abs(x)).toLocaleString('en-US');
const date = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const val = (id, lo = 0, hi = 1e9) => { const x = parseFloat($(id).value); return x >= lo && x <= hi ? x : NaN; };
const row = (a, b, c, big) => `<div${big ? ' class="big"' : ''}><dt>${a}</dt><dd class="num">${b}</dd>${c ? `<dd class="cap">${c}</dd>` : ''}</div>`;
const on = (form, f) => { form.addEventListener('input', f); form.addEventListener('change', f); f(); };
const dot = (plot, el, i, V) => { const lo = +plot.dataset.lo, hi = +plot.dataset.hi; el.style.left = i / (V.length - 1) * 100 + '%'; el.style.top = (hi - V[i][1]) / (hi - lo) * 100 + '%'; };
const grow = (r, years, times) => (1 + r / 100 / times) ** (times * years);

// Header, search, theme and page buttons. Runs once.
const H = document.documentElement, keep = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, saved = k => { try { return localStorage.getItem(k); } catch { return null; } };
const toast = t => { const b = $('toast'); b.textContent = t; b.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { b.hidden = true; }, 3500); };
const phone = () => H.classList.contains('mm');
const picks = () => { try { return JSON.parse(saved('gcrCmp') || '[]').slice(0, 3); } catch { return []; } };
const favs = () => { try { return JSON.parse(saved('gcrFav') || '[]').slice(0, 5); } catch { return []; } };
// Address of another page of the site, from any page
const siteRoot = () => document.querySelector('link[rel=stylesheet]').getAttribute('href').replace(/assets\/css.*/, ''), href = u => window.pageLink ? pageLink(u) : (siteRoot() || './') + u;
// Small element builder. Text always goes in as text.
const el = (tag, cls, text, kids = []) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; e.append(...kids); return e; }, go = (u, text, cls) => { const a = el('a', cls, text); a.href = href(u); return a; };
function who(w) { H.dataset.who = w; keep('gcrWho', w); marks(); dispatchEvent(new CustomEvent('who')); }
function marks() { for (const b of all('.plan [data-who]')) b.setAttribute('aria-pressed', b.dataset.who == H.dataset.who); for (const b of all('[data-cmp]')) { const on = picks().includes(b.dataset.cmp); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Added' : 'Compare'; }
  for (const b of all('[data-fav]')) { const on = favs().includes(b.dataset.fav), s = b.querySelector('span'); b.setAttribute('aria-pressed', on); if (s) s.textContent = on ? 'Saved' : 'Save'; }
  for (const i of all('.cmpn')) { const n = picks().length; i.textContent = n || ''; i.title = n ? `${n} of 3 funds chosen` : ''; } }
// Sharing. A link carries what the visitor chose on the page. Pictures and PDFs are drawn by assets/report/report.js, loaded on the first tap.
let touched = false;
const controls = () => all('#main input[id],#main select[id]'), slugOf = f => (f.u.split('/')[1] || f.n.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
function pageUrl() {
  if (window.pageLink) return location.href;
  const q = new URLSearchParams(), at = location.origin + location.pathname;
  if ($('cmpf')) { const F = read('cmpd').funds, l = picks().map(n => F.find(f => f.n == n)).filter(Boolean).map(slugOf); if (l.length) q.set('f', l.join(',')); }
  else if (touched) for (const c of controls()) if (c.value) q.set(c.id, c.value);
  return q.size ? at + '?' + q.toString().replace(/%2C/g, ',') : at + location.hash;
}
function restore() {
  const q = new URLSearchParams(location.search), l = controls().filter(c => q.has(c.id)), put = c => { const v = q.get(c.id).slice(0, 60); if (c.tagName != 'SELECT' || [...c.options].some(o => o.value == v)) c.value = v; };
  if (!l.length) return; touched = true;
  // Twice: choosing a bank or a country can refill the boxes after it
  for (const c of l) { put(c); c.dispatchEvent(new Event('change', { bubbles: true })); } l.forEach(put); for (const c of l) c.dispatchEvent(new Event('input', { bubbles: true }));
}
// A link someone sends also carries the minute it was made ("sh"). For 24 hours it opens with the sender's choices. After that the page still opens, with a button that brings them back.
const HOURS = 24, sendUrl = () => { const u = pageUrl(); return !window.pageLink && u.includes('?') ? u + '&sh=' + Math.floor(Date.now() / 6e4).toString(36) : u; };
function sentLink() {
  const q = new URLSearchParams(location.search), t = parseInt(q.get('sh'), 36) * 6e4; if (!q.has('sh')) return; q.delete('sh');
  const at = location.pathname, old = !(Date.now() - t < HOURS * 36e5), same = at + '?' + q.toString().replace(/%2C/g, ','); history.replaceState(null, '', old ? at : same); if (!old) return;
  const p = document.createElement('p'), s = document.createElement('span'), a = document.createElement('a'), on = t > 17e11 && t < Date.now() ? ' on ' + new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replace('Sept', 'Sep') : '';
  p.className = 'srcn'; a.href = same; a.textContent = 'Show what was shared'; s.append(`This link was sent${on}. Its choices were kept for ${HOURS} hours, so the page is open without them. `, a, ', with the latest figures.'); p.append(s); document.querySelector('.pgt')?.after(p);
}
const age = d => Math.floor((Date.now() - Date.parse(d)) / 864e5);
function shareText() {
  const u = sendUrl(), end = '\n' + u + '\n\nFor education only. Not advice.', h = document.querySelector('#main h1')?.textContent.trim() || document.title, say = document.querySelector('#main .verdict')?.textContent.trim();
  if ($('rep')) { const r = read('rep'), n = r.nav && age(r.nav) > OLD ? ` (${age(r.nav)} days old)` : ''; return `*${r.t}*\n${r.w.map(([a, b], i) => `${a}${a == '†' ? '' : ':'} ${b}${a == 'Latest NAV' ? n : ''}`).join('\n')}\n` + end; }
  if ($('cmpf') && picks().length > 1) { const F = read('cmpd').funds; return `*GIFT City funds side by side*\n${picks().map(n => '• ' + F.find(f => f.n == n)?.l).join('\n')}\n` + end; }
  const sub = document.querySelector('#main .sub')?.textContent.trim(); return `*${h}*\n${say && touched ? say : sub || ''}\n` + end;
}
const kit = base => kit.p ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'assets/report/report.js?v=REPORT_HASH'; s.onload = () => ok(window.gcrReport); s.onerror = () => { kit.p = null; no(Error('report')); }; document.head.append(s); });
const save = f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
async function hand(f) {
  if (!(phone() || matchMedia('(pointer:coarse)').matches) || !navigator.canShare?.({ files: [f] })) { save(f); return toast('Saved in your downloads.'); }
  const send = () => navigator.share({ files: [f] });
  try { await send(); $('toast').hidden = true; } catch (x) {
    if (x.name == 'AbortError') { $('toast').hidden = true; return; }
    if (x.name != 'NotAllowedError') { save(f); return toast('Saved in your downloads.'); }
    // The phone wants a fresh tap when drawing took a while
    toast('Ready.'); clearTimeout(toast.t); const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Share now'; b.onclick = () => { $('toast').hidden = true; send().catch(y => { if (y.name != 'AbortError') save(f); }); }; $('toast').append(b);
  }
}
const withAif = () => ($('cmpf') && read('cmpd').funds.some(f => picks().includes(f.n) && /^AIF/.test(f.v[1]))) || /\(AIF\)/.test($('rf')?.selectedOptions[0]?.textContent || '');
const printPage = () => { all('.acc').forEach(x => { x.open = true; }); print(); };
let busy = false;
async function share(b, e, base) {
  const k = b.dataset.share;
  if (k == 'wa') { b.href = 'https://wa.me/?text=' + encodeURIComponent(shareText()); return; }
  if (k == 'link') { const u = sendUrl(); try { if (navigator.share && phone()) await navigator.share({ title: document.title, url: u }); else { await navigator.clipboard.writeText(u); toast('Link copied.'); } } catch (x) { if (x.name != 'AbortError') toast('Could not copy. Copy the address from the browser bar.'); } return; }
  if (k == 'pdf' && ('plain' in b.dataset || withAif())) return printPage();
  if (k == 'pic' && withAif()) return toast('Pictures are for retail funds. For an AIF, please share the link.');
  if (k == 'pic' && $('cmpf') && picks().length < 2) return toast('Choose two or three funds first.');
  if (k == 'pic' && document.querySelector('#main .verdict') && !document.querySelector('#main :is(.res,.ladder) > *')) return toast('Fill in the boxes first.');
  if (busy) return; busy = true; b.setAttribute('aria-busy', 'true'); toast(k == 'pdf' ? 'Making the PDF…' : 'Making the picture…'); clearTimeout(toast.t);
  try { const f = await (await kit(base)).make(k, pageUrl(), b.dataset.by); await hand(f); } catch (x) { console.error(x); if (k == 'pdf') { $('toast').hidden = true; printPage(); } else toast('Could not make the picture. Please check your connection and try again.'); }
  busy = false; b.removeAttribute('aria-busy');
}
// A NAV older than this many days gets a note. The page is built once a day, so the age is counted on the visitor's phone.
const OLD = 7;
const oldNav = () => { for (const p of all('[data-nav]')) { const n = age(p.dataset.nav); p.hidden = !(n > OLD); p.querySelector('b').textContent = `This NAV is ${n} days old.`; } };

function shell() {
  const tabs = $('tabs'), menuB = $('menuBtn'), close = () => { for (const g of all('.ng', tabs)) { g.classList.remove('open'); g.querySelector('.ngb').setAttribute('aria-expanded', 'false'); } };
  const menu = on => { tabs.classList.toggle('open', on); menuB.classList.toggle('on', on); menuB.setAttribute('aria-expanded', on); menuB.setAttribute('aria-label', on ? 'Close menu' : 'Open menu'); if (!on) close(); };
  const open = g => { close(); g.classList.add('open'); const b = g.querySelector('.ngb'), p = g.querySelector('.ngp'), r = b.getBoundingClientRect(); b.setAttribute('aria-expanded', 'true'); if (phone()) return; p.style.top = Math.round(r.bottom) + 'px'; p.style.left = Math.round(Math.max(8, Math.min(r.left - 10, innerWidth - p.offsetWidth - 8))) + 'px'; };
  for (const g of all('.ng', tabs)) {
    const hover = () => matchMedia('(hover:hover)').matches && !phone(); let at = 0;
    g.addEventListener('mouseenter', () => { if (hover()) { at = Date.now(); open(g); } }); g.addEventListener('mouseleave', () => { if (hover()) close(); });
    g.querySelector('.ngb').addEventListener('click', () => { if (g.classList.contains('open') && Date.now() - at > 400) close(); else open(g); });
  }
  menuB.addEventListener('click', () => menu(!tabs.classList.contains('open')));
  document.addEventListener('click', e => { if (!e.target.closest('#tabs,#menuBtn')) menu(false); else if (e.target.closest('#tabs a')) menu(false); if (!e.target.closest('.hdr-search')) hide(); });
  document.addEventListener('keydown', e => { if (e.key == 'Escape') { if (tabs.classList.contains('open')) menuB.focus(); menu(false); hide(); } });
  addEventListener('scroll', () => { if (!phone()) close(); $('toTop').classList.toggle('on', scrollY > 900); $('toTop').style.display = scrollY > 900 ? 'flex' : 'none'; }, { passive: true });
  $('toTop').addEventListener('click', () => scrollTo({ top: 0 }));
  $('themeBtn').addEventListener('click', () => { H.dataset.theme = H.dataset.theme == 'dark' ? 'light' : 'dark'; keep('gcrTheme', H.dataset.theme); });
  const tick = $('tick'), pause = () => tick.setAttribute('aria-pressed', tick.classList.toggle('pz')); tick.addEventListener('click', pause); tick.addEventListener('keydown', e => { if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); pause(); } });

  // Search
  const q = $('topq'), dd = $('dd'), root = $('logo').getAttribute('href').replace(/#.*/, ''), base = document.querySelector('link[rel=stylesheet]').getAttribute('href').replace(/assets\/css.*/, ''); let list, sel = -1;
  function hide() { dd.hidden = true; q.setAttribute('aria-expanded', 'false'); sel = -1; }
  // Before anything is typed, a few pages to start from
  const line = (u, n, k) => { const a = go(u, n); a.role = 'option'; a.append(el('small', '', k)); return a; };
  const hints = () => { dd.replaceChildren(el('p', '', 'Type a fund, a bank or a word such as “exit charge”. Or start here:'), ...[['lab/find-my-fund/', 'Find My Fund', 'Tool'], ['funds/costs/', 'Yearly cost of each fund', 'Funds'], ['learn/gift-city-minimum-investment/', 'How much do I need?', 'Guide'], ['learn/gift-city-taxation/', 'How is it taxed?', 'Guide'], ['glossary/', 'What a word means', 'Glossary']].map(x => line(...x))); sel = -1; dd.hidden = false; q.setAttribute('aria-expanded', 'true'); };
  const find = async () => {
    const t = q.value.trim().toLowerCase(); if (t.length < 2) return t ? hide() : hints();
    list ??= fetch(base + 'assets/search.json').then(r => r.json()); let L; try { L = await list; } catch { list = null; return; } if (q.value.trim().toLowerCase() != t) return;
    const hit = L.filter(x => t.split(/\s+/).every(w => x[1].toLowerCase().includes(w))).sort((a, b) => a[1].toLowerCase().indexOf(t) - b[1].toLowerCase().indexOf(t)).slice(0, 8);
    dd.replaceChildren(...hit.map(x => line(...x)));
    if (!hit.length) { const p = document.createElement('p'); p.textContent = 'Nothing matches. Try a fund house or a bank name.'; dd.append(p); } sel = -1; dd.hidden = false; q.setAttribute('aria-expanded', 'true');
  };
  q.addEventListener('input', find); q.addEventListener('focus', find); dd.addEventListener('click', () => { q.value = ''; hide(); });
  q.addEventListener('keydown', e => { const a = all('a', dd); if (!a.length || dd.hidden) return; if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key == 'ArrowDown' ? 1 : -1) + a.length) % a.length; a.forEach((x, i) => x.classList.toggle('on', i == sel)); } if (e.key == 'Enter' && (q.value.trim() || a[sel])) (a[sel] || a[0]).click(); });

  document.addEventListener('click', async e => {
    const w = e.target.closest('[data-who]'); if (w && w != H) who(w.dataset.who);
    const c = e.target.closest('[data-cmp]'); if (c) { let l = picks(), n = c.dataset.cmp; if (l.includes(n)) l = l.filter(x => x != n); else if (l.length > 2) return toast('You can compare up to three funds. Clear one on the Compare page first.'); else l.push(n); keep('gcrCmp', JSON.stringify(l)); marks(); toast(l.includes(n) ? `Added. ${l.length} of 3 funds on the Compare page.` : 'Removed from Compare.'); }
    const f = e.target.closest('[data-fav]'); if (f) { let l = favs(), k = f.dataset.fav; if (l.includes(k)) l = l.filter(x => x != k); else if (l.length > 4) return toast('You can save up to five funds. Tap a filled heart to remove one.'); else l.push(k); keep('gcrFav', l.length ? JSON.stringify(l) : null); marks(); toast(l.includes(k) ? `Saved on this device. ${l.length} of 5, shown first on the home page.` : 'Removed from your saved funds.'); if ($('mine')) mine(); }
    const m = e.target.closest('.im'); if (m && m != tell.by) tell(m); else if (!e.target.closest('#tell')) tell();
    const o = e.target.closest('[data-openall]'); if (o) { const d = all('.acc'), on = d.some(x => !x.open); d.forEach(x => { x.open = on; }); o.textContent = on ? 'Close all' : 'Open all'; }
    const h = e.target.closest('[data-ask]'); if (h) h.href = `https://wa.me/${h.dataset.ask}?text=` + encodeURIComponent(`Hi, I was reading “${document.querySelector('#main h1').textContent.trim()}” on GIFT City Radar and would like to understand it better.\n${pageUrl()}\n\nMy question: `);
    const s = e.target.closest('[data-share]'); if (s) share(s, e, base);
  });
  document.addEventListener('keydown', e => { if (e.key == 'Escape' && tell.by) { const b = tell.by; tell(); b.focus(); } });
  marks();
}
// The small "i" marks: one box that explains the word beside it
function tell(b) {
  $('tell')?.remove(); tell.by?.setAttribute('aria-expanded', 'false'); tell.by = b; if (!b) return; b.setAttribute('aria-expanded', 'true');
  const t = el('div', '', null, [el('p', '', b.dataset.t), go(b.dataset.u, 'See the glossary')]), r = b.getBoundingClientRect(); t.id = 'tell'; t.role = 'status'; document.body.append(t);
  t.style.left = Math.max(12, Math.min(r.left - 20, document.documentElement.clientWidth - t.offsetWidth - 12)) + 'px'; t.style.top = r.bottom + scrollY + 8 + 'px';
}
// Saved funds and "Since your last visit" on the home page. Everything is kept on the visitor's device.
const AWAY = 6 * 36e5, visitDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replace('Sept', 'Sep');
// Keeps two copies of the facts: this visit's and the one before. Returns the earlier one, or null on a first visit.
function before(key, now) {
  let s; try { s = JSON.parse(saved(key)); } catch {} const t = Date.now();
  if (!s?.cur) s = { cur: { t, d: now } }; else if (t - s.cur.t > AWAY) s = { prev: s.cur, cur: { t, d: now } }; else if (!s.prev) s.cur.d = now;
  keep(key, JSON.stringify(s)); return s.prev || null;
}
const sinceBox = (box, t, items, done) => { const x = el('button', 'btn btn-g', 'Hide'); x.type = 'button'; x.onclick = done; box.replaceChildren(el('div', 'radh', null, [el('h2', 't', 'Since your last visit'), el('span', 'tlsub', visitDay(t)), x]), el('ul', 'b', null, items.slice(0, 8)), ...(items.length > 8 ? [el('p', 'note', `And ${items.length - 8} more changes.`)] : [])); box.hidden = false; };
const unseen = key => { try { const s = JSON.parse(saved(key)); delete s.prev; s.cur.t = Date.now(); keep(key, JSON.stringify(s)); } catch {} };
let visitList;
async function mine() {
  let V; try { V = await (visitList ??= fetch(siteRoot() + 'assets/visit.json').then(r => r.json())); } catch { visitList = null; return; }
  const box = $('mine'); if (!box) return; const fav = favs().filter(k => V.f[k]), F = $('favs'), S = $('since'), now = { f: Object.fromEntries(Object.entries(V.f).map(([k, x]) => [k, x[7]])), r: V.r.map(x => x[0]), n: V.n.map(x => x[0]) };
  F.hidden = !fav.length;
  if (fav.length) {
    const cmp = el('button', 'btn btn-g', fav.length > 3 ? 'Compare the first three' : 'Compare them'); cmp.type = 'button'; cmp.onclick = () => { keep('gcrCmp', JSON.stringify(fav.slice(0, 3).map(k => V.f[k][6]))); location.href = href('lab/compare/'); };
    F.replaceChildren(el('div', 'radh', null, [el('h2', 't', 'Your saved funds'), el('span', 'tlsub', `${fav.length} of 5, kept on this device`)]), el('div', 'favl', null, fav.map(k => { const [l, aif, focus, min, nav, day] = V.f[k], h = document.createElement('button'); h.type = 'button'; h.className = 'hrt'; h.dataset.fav = k; h.setAttribute('aria-label', 'Remove ' + l); h.innerHTML = '<svg class="i" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 20.500C5 15.500 3 12 3 8.700 3 6 5 4 7.500 4 9.500 4 11.200 5.200 12 7c.8-1.800 2.500-3 4.500-3C19 4 21 6 21 8.700c0 3.300-2 6.800-9 11.800z"/></svg>';
      return el('div', 'favr', null, [h, el('span', '', null, [go(`fund/${k}/`, l), el('small', '', `${aif ? 'AIF. ' : ''}${focus}`)]), el('span', 'favn', null, [el('b', '', min ? usd(min) : 'Not available yet'), el('small', '', 'Minimum')]), el('span', 'favn', null, [el('b', '', nav || (day ? 'Several classes' : 'Not available yet')), el('small', '', day ? 'NAV, ' + visitDay(day) : 'NAV')])]); })), ...(fav.length > 1 ? [el('p', 'gfb', null, [cmp])] : []));
  }
  const old = before('gcrSeen', now), items = [], WHAT = ['the minimum', 'the exit charge', 'the yearly cost', 'who can invest'];
  if (old) {
    const d = old.d, li = (...k) => el('li', '', null, k);
    for (const k of [...Object.keys(V.f)].sort((a, b) => fav.includes(b) - fav.includes(a))) {
      const a = d.f[k], b = now.f[k]; if (a == null) { items.push(li('New fund: ', go(`fund/${k}/`, V.f[k][0]))); continue; } if (a == b) continue;
      const A = a.split('.'), B = b.split('.'), add = WHAT.filter((_, i) => !A[i] && B[i]), ch = WHAT.filter((_, i) => A[i] && A[i] != B[i]), say = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1');
      items.push(li(...(fav.includes(k) ? ['Saved fund, '] : []), go(`fund/${k}/`, V.f[k][0]), `: ${[ch.length && say(ch) + ' changed', add.length && 'we added ' + say(add)].filter(Boolean).join('; ')}`));
    }
    for (const [id, t] of V.r) if (!d.r.includes(id)) items.push(li('Rule change: ', go('rules/', t)));
    for (const [id, t] of V.n) if (!d.n.includes(id)) items.push(li('News: ', go(`news/${id}/`, t)));
  }
  S.hidden = true; if (items.length) sinceBox(S, old.t, items, () => { unseen('gcrSeen'); mine(); }); box.hidden = F.hidden && S.hidden; marks();
}
// "Is GIFT City right for me?": fixed questions and fixed answers
function chat() {
  const MIN = +$('chat').dataset.min, A = {}, Q = [
    ['live', 'Where do you live?', { res: 'In India', nri: 'Outside India' }],
    ['goal', 'What do you want the money to do?', { out: 'Grow outside India', in: 'Grow in India', fd: 'Earn interest in dollars', life: 'Cover my family with life insurance' }],
    ['amt', 'How much are you thinking of?', { a: `Less than USD ${MIN}`, b: `USD ${MIN} to 5,000`, c: 'USD 5,000 to 150,000', d: 'More than USD 150,000' }],
    ['time', 'When might you need it back?', { a: 'Within 6 months', b: '6 months to 2 years', c: '2 to 5 years', d: 'After 5 years' }],
    ['fall', 'If it fell by 20% for a while, what would you do?', { wait: 'I could wait', need: 'I would have to take it out' }]], ask = () => Q.filter(([k]) => !(k == 'fall' && (A.goal == 'fd' || A.goal == 'life')) && !(k == 'time' && A.goal == 'life'));
  // [for, against]. A line that starts with ! is enough by itself to say no.
  const weigh = () => {
    const y = [], n = [], r = A.live == 'res', fund = A.goal == 'out' || A.goal == 'in', L = (t, u, a) => [t, u, a];
    if (A.goal == 'out') r ? y.push(L('Global funds here are made for residents, and the fund handles the foreign shares and the Indian tax on them.', 'funds/outbound/', 'See global funds')) : n.push(L('Only a few global funds here name NRIs. A broker where you live may give you more choice.', 'funds/outbound/', 'See which ones do'));
    if (A.goal == 'in') r ? n.push(L('!Most India-focused funds here do not accept residents. A rupee mutual fund in India invests in the same companies.', 'funds/inbound/', 'See who each fund accepts')) : y.push(L('India-focused funds here are made for people abroad. You pay and are paid in dollars, and need no NRE or NRO account for the fund.', 'funds/inbound/', 'See India-focused funds'));
    if (A.goal == 'fd') { if (!r) y.push(L('You can book dollar deposits from 7 days to 5 years, and the interest is exempt from Indian tax for you.', 'fd-rates/', 'See the rates')); else if (A.time == 'a') y.push(L('You can book a dollar deposit below 180 days, at banks that accept residents.', 'fd-rates/', 'See the rates')); else n.push(L('!Residents can book only deposits below 180 days here.', 'learn/gift-city-for-residents/', 'Why there is a limit')); n.push(L('There is no DICGC deposit insurance in GIFT City, so the bank itself matters.', 'learn/is-gift-city-safe/', 'What protects you')); }
    if (A.goal == 'life') { y.push(L('Life cover is sold here in dollars. It suits a family whose future costs are in dollars.', 'insurance/', 'See the plans')); n.push(L('If your family will spend in rupees, a rupee plan avoids the exchange rate. Each insurer also has its own country list.', 'insurance/', 'Who can buy')); }
    if (fund) {
      if (A.amt == 'a') n.push(L(`!The smallest retail fund minimum is USD ${MIN}.`, 'learn/gift-city-minimum-investment/', 'Every published minimum')); else if (A.amt == 'b') n.push(L('Only some retail funds start this low.', 'learn/gift-city-minimum-investment/', 'See which ones')); else if (A.amt == 'c') y.push(L('Your amount is enough for most retail funds.', 'funds/', 'See the list')); else y.push(L('Retail funds and AIFs are both within reach. An AIF is sold in private and has different risks.', 'learn/gift-city-aif/', 'What is an AIF?'));
      if (A.time == 'a') n.push(L('!Six months is too short for a fund that holds shares. Most also charge you for leaving that early.', 'funds/costs/', 'What funds cost')); else if (A.time == 'b') n.push(L('Many funds charge for leaving in the first one to two years' + (A.goal == 'out' ? ', and tax inside a global fund is higher until 24 months have passed.' : '.'), 'lab/returns-calculator/', 'Work out what is left')); else y.push(L('You can stay past the time when most exit charges end.', 'lab/find-my-fund/', 'Match funds to your time'));
      if (A.fall == 'need') n.push(L('!Funds that hold shares do fall by 20% or more at times. Money you cannot leave alone does not belong in one.', 'learn/is-gift-city-safe/', 'What can go wrong')); else y.push(L('You can wait through a fall, which every fund of shares will have at some point.', 'learn/is-gift-city-safe/', 'Read the risks'));
    } else { if (A.goal == 'fd' && A.amt == 'a') n.push(L('Many banks ask for at least USD 1,000.', 'fd-rates/', 'Open a bank’s page to see its minimum')); }
    if (r && A.goal != 'in') n.push(L('You send the money under a yearly limit of USD 250,000, and your bank collects TCS on part of a large amount.', 'learn/gift-city-for-residents/', 'Limits and TCS')); if (!r) n.push(L('The country you live in may still tax you, whatever India does.', 'learn/gift-city-for-nri/', 'Check your country'));
    return [y, n];
  };
  const draw = focus => {
    const qs = ask(), next = qs.find(([k]) => !A[k]), log = $('chlog'), q = $('chq');
    log.replaceChildren(...qs.filter(([k]) => A[k]).map(([k, t, o]) => { const b = el('button', 'chb', 'Change'); b.type = 'button'; b.setAttribute('aria-label', 'Change: ' + t); b.onclick = () => { for (const [x] of Q.slice(Q.findIndex(z => z[0] == k))) delete A[x]; draw(1); }; return el('div', 'chr', null, [el('p', 'chs', t), el('p', 'cha', o[A[k]]), b]); }));
    if (next) { const [k, t, o] = next, bs = Object.entries(o).map(([v, n]) => { const b = el('button', 'btn btn-g', n); b.type = 'button'; b.onclick = () => { A[k] = v; draw(1); }; return b; }); q.replaceChildren(el('p', 'chs', `${qs.indexOf(next) + 1}. ${t}`), el('div', 'cho', null, bs)); if (focus) bs[0].focus({ preventScroll: true }); }
    else {
      const [y, n] = weigh(), no = n.some(x => x[0][0] == '!'), li = ([t, u, a]) => el('li', '', null, [t.replace(/^!/, '') + ' ', go(u, a)]), again = el('button', 'btn btn-g', 'Start again'); again.type = 'button'; again.onclick = () => { for (const k in A) delete A[k]; draw(1); };
      const v = el('p', 'verdict', no ? 'GIFT City does not fit what you described. The first reason is below.' : n.length > y.length ? 'It can work, but read what speaks against it first.' : 'It can fit what you described. Read both sides.'); v.tabIndex = -1; n.sort((a, b) => (b[0][0] == '!') - (a[0][0] == '!'));
      const P = (h, l) => l.length ? [el('section', 'chp', null, [el('h2', '', h), el('ul', 'b', null, l.map(li))])] : []; q.replaceChildren(v, el('div', 'ch2', null, no ? [...P('What speaks against it', n), ...P('What speaks for it', y)] : [...P('What speaks for it', y), ...P('What speaks against it', n)]), again); if (focus) v.focus({ preventScroll: true });
    }
    if (focus) q.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  draw();
}
let off = [];
const when = f => { addEventListener('who', f); off.push(f); };

function start() {
off.forEach(f => removeEventListener('who', f)); off = []; if (!window.pageLink) sentLink(); marks(); oldNav(); touched = false; tell();
  if ($('mine')) setTimeout(mine, 300);

  // After the third fund page in one visit, offer the Compare page once
  { const b = document.querySelector('#main [data-cmp]'), get = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} }; $('ctip')?.remove();
    if (b) { const l = (get('gcrOpen') || []).filter(n => n != b.dataset.cmp); l.push(b.dataset.cmp); put('gcrOpen', l.slice(-3));
      if (l.length > 2 && !get('gcrTip')) { const yes = el('button', 'btn btn-p', 'Compare them'), no = el('button', 'btn btn-g', 'Not now'), t = el('aside', '', null, [el('p', '', 'You have opened three funds. Would you like to see them side by side?'), yes, no]); t.id = 'ctip'; yes.type = no.type = 'button'; no.onclick = () => { put('gcrTip', 1); t.remove(); }; yes.onclick = () => { put('gcrTip', 1); keep('gcrCmp', JSON.stringify(l.slice(-3))); location.href = href('lab/compare/'); }; document.querySelector('#main .pgt').after(t); } } }

  if ($('faqL')) {
    const show = k => { for (const b of all('[data-lt]')) b.setAttribute('aria-pressed', b.dataset.lt == k); for (const d of all('[data-lq]')) d.hidden = d.dataset.lq != k; };
    for (const b of all('[data-lt]')) b.addEventListener('click', () => show(b.dataset.lt));
    $('faqAll').addEventListener('click', e => { const d = all('[data-lq]:not([hidden]) details'), on = d.some(x => !x.open); d.forEach(x => { x.open = on; }); e.target.textContent = on ? 'Close all' : 'Expand all'; });
  }

  if ($('cmpd')) {
    const D = read('cmpd'), S = [1, 2, 3].map(i => $('c' + i)), draw = () => {
      const F = S.map(s => D.funds.find(f => f.n == s.value)).filter((f, i, a) => f && a.indexOf(f) == i), out = $('cmpout'); keep('gcrCmp', JSON.stringify(F.map(f => f.n))); marks(); if (!window.pageLink) history.replaceState(null, '', pageUrl());
      if (!F.length) { out.innerHTML = '<p class="none">Choose a fund to begin.</p>'; return; }
      const T = document.createElement('table'), put = (r, t, h, u) => { const c = document.createElement(h ? 'th' : 'td'); if (u) { const a = document.createElement('a'); a.href = window.pageLink ? pageLink(u) : '../../' + u; a.textContent = t; c.append(a); } else c.textContent = t || 'Not available yet'; if (!t) c.className = 'no'; else c.classList.add('pre'); r.append(c); };
      const h = T.createTHead().insertRow(); put(h, 'Fact', 1); F.forEach(f => put(h, f.l, 1, f.u)); const B = T.createTBody(); D.rows.forEach((n, i) => { const r = B.insertRow(); put(r, n, 1); if (D.im[n]) { const b = el('button', 'im'); b.type = 'button'; [b.dataset.t, b.dataset.u] = D.im[n]; b.setAttribute('aria-label', `What does “${n}” mean?`); r.cells[0].append(b); } F.forEach(f => put(r, f.v[i])); });
      const w = document.createElement('div'); w.className = 'tw cmt'; w.tabIndex = 0; w.append(T); out.replaceChildren(w); if (F.some(f => /^AIF/.test(f.v[1])) && F.some(f => !/^AIF/.test(f.v[1]))) { const p = document.createElement('p'); p.className = 'srcn'; p.textContent = 'You are comparing a retail fund with an AIF. The minimum, the rules and the risks are different, so do not judge them by cost alone.'; out.prepend(p); }
    };
    const sent = (new URLSearchParams(location.search).get('f') || '').split(',').map(x => D.funds.find(f => slugOf(f) == x)?.n).filter(Boolean).slice(0, 3);
    (sent.length ? sent : picks()).forEach((n, i) => { S[i].value = n; }); S.forEach(s => s.addEventListener('change', draw)); $('cclear').addEventListener('click', () => { S.forEach(s => { s.value = ''; }); draw(); }); draw();
  }

  if ($('hometool')) {
    const V = read('usd'), n = V.length - 1, plot = $('hc'), show = () => {
      const i = +$('day').value, c = (V[n][1] / V[i][1] - 1) * 100, d = date(V[i][0]);
      dot(plot, plot.querySelector('.pt'), i, V); $('d1').textContent = d; $('r1').textContent = inr(V[i][1] * 1e4); $('day').setAttribute('aria-valuetext', d);
      $('saying').textContent = i == n ? 'This is the latest rate in our list.' : `The rupee value ${c < 0 ? 'fell' : 'rose'} by ${Math.abs(c).toFixed(1)}% between these two days.`;
    };
    $('day').addEventListener('input', show); show();
  }

  // NAV line on a fund page: move or use the arrow keys to read any day
  for (const P of all('.navp')) {
    const t0 = +P.dataset.t, V = P.dataset.v.split(' ').map(s => s.split(',').map(Number)), end = V[V.length - 1][0], lo = +P.dataset.lo, hi = +P.dataset.hi, pt = P.querySelector('.pt'), F = P.parentNode, last = V.length - 1; let at = last;
    const show = i => { at = Math.max(0, Math.min(last, i)); const [d, v] = V[at]; pt.style.left = d / end * 100 + '%'; pt.style.top = (hi - v) / (hi - lo) * 100 + '%'; F.querySelector('.nd').textContent = new Date((t0 + d) * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('Sept', 'Sep'); F.querySelector('.nv').textContent = v.toFixed(4); };
    P.addEventListener('pointermove', e => { const r = P.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * end; show(V.reduce((b, p, i) => Math.abs(p[0] - x) < Math.abs(V[b][0] - x) ? i : b, 0)); });
    P.addEventListener('pointerleave', () => show(last));
    P.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(at + k); } }); show(last);
  }

  if ($('fundfilter')) {
    const rows = all('.fgrp tbody tr'), home = rows.map(r => r.parentNode), MORE = ['fho', 'fco', 'fex', 'flo'], box = document.querySelector('#fundfilter .more');
    const mine = () => { $('live').value = H.dataset.who || ''; $('live').dispatchEvent(new Event('change', { bubbles: true })); }; when(mine); if (H.dataset.who) $('live').value = H.dataset.who;
    // A fact we do not have goes to the end of the list, whatever the order
    const by = { min: r => +r.dataset.min || 1e12, exit: r => r.dataset.end === '' ? 1e9 : +r.dataset.end, cost: r => r.dataset.cost === '' ? 1e9 : +r.dataset.cost }; let order = '';
    const draw = () => {
      const q = $('q').value.trim().toLowerCase(), who = $('live').value, kind = $('kind').value, max = +$('min').value, cls = $('cls').value, [ho, co, ex, lo] = MORE.map(i => $(i).value), more = MORE.filter(i => $(i).value).length; let n = 0;
      if ($('sort').value != order) { order = $('sort').value; const l = rows.map((r, i) => [r, i]); if (order) l.sort((a, b) => by[order](a[0]) - by[order](b[0]) || a[1] - b[1]); l.forEach(([r, i]) => home[i].append(r)); }
      for (const r of rows) {
        const d = r.dataset, ok = (!q || (r.cells[0].textContent + ' ' + d.house).toLowerCase().includes(q)) && (!who || d[who] == 'Yes') && (!kind || d.type == kind) && (!cls || d.cls == cls) && (!max || (+d.min && +d.min <= max)) && (!ho || d.house == ho) && (!co || (co == 'p' ? 'priced' in d : d.cost !== '' && +d.cost <= +co)) && (!ex || (d.end !== '' && +d.end <= +ex)) && (!lo || (d.lock !== '' && (lo == 'no') == (+d.lock == 0)));
        r.hidden = !ok; n += ok;
      }
      $('moren').textContent = more ? ` (${more} in use)` : ''; if (more) box.open = true;
      $('fundcount').textContent = n + (n == 1 ? ' fund' : ' funds') + (who ? ` open to ${who == 'nri' ? 'NRIs' : 'residents'}, going by the papers we have. Choose “Anywhere” to see all ${rows.length}.` : '') + (co || ex || lo ? `${who ? '' : '.'} Funds that do not state the facts you filter by are left out.` : ''); $('nofund').hidden = n > 0; for (const g of all('.fgrp')) { const k = all('tbody tr:not([hidden])', g).length; g.hidden = !k; g.querySelector('.cnt').textContent = k; }
    };
    on($('fundfilter'), draw); $('fclear').addEventListener('click', () => { for (const c of all('#fundfilter input,#fundfilter select')) c.value = ''; touched = false; draw(); $('q').focus(); });
  }

  // Cost table: a tap on a heading sorts by it. Blank figures stay at the end.
  if ($('costs')) {
    const T = $('costs'), body = T.tBodies[0], rows = [...body.rows];
    for (const b of all('[data-k]', T)) b.addEventListener('click', () => { const k = b.dataset.k, h = b.parentNode, up = h.ariaSort != 'ascending', num = k == 'd' || k == 'r', v = r => r.dataset[k];
      for (const x of all('th[aria-sort]', T)) x.removeAttribute('aria-sort'); h.setAttribute('aria-sort', up ? 'ascending' : 'descending');
      body.append(...[...rows].sort((a, c) => (v(a) === '') - (v(c) === '') || (num ? v(a) - v(c) : v(a) < v(c) ? -1 : v(a) > v(c) ? 1 : 0) * (up ? 1 : -1) || (a.dataset.n < c.dataset.n ? -1 : 1))); });
  }

  // New fund offers: open, coming or closed is worked out from today's date in India
  if ($('offers')) {
    const today = new Date(Date.now() + 198e5).toISOString().slice(0, 10); let open = 0;
    for (const o of all('#offers article')) { const a = o.dataset.opens, z = o.dataset.closes, soon = a > today, live = z && z >= today && !soon; open += !!live; o.querySelector('.st').textContent = soon ? 'Opens ' + visitDay(a) : live ? 'Open now' : z ? 'Closed' : 'Closing date not published'; o.querySelector('.st').classList.toggle('a', !!(live || soon)); o.querySelector('.calb').hidden = !(live || (soon && z));
      o.querySelector('[data-cal]').onclick = () => { const n = d => d.replace(/-/g, ''), next = new Date(Date.parse(z) + 864e5).toISOString().slice(0, 10), t = o.dataset.t.replace(/[,;\\]/g, '\\$&');
        const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GIFT City Radar//EN', 'BEGIN:VEVENT', `UID:${n(z)}-${t.replace(/\W+/g, '')}@giftcityradar.com`, `DTSTAMP:${n(today)}T000000Z`, `DTSTART;VALUE=DATE:${n(z)}`, `DTEND;VALUE=DATE:${n(next)}`, `SUMMARY:Last day of first offer: ${t}`, 'DESCRIPTION:From GIFT City Radar. Check the date with the fund house. Not advice.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:First offer closes in two days', 'TRIGGER:-P2D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
        save(new File([ics], 'gift-city-offer-last-day.ics', { type: 'text/calendar' })); toast('Open the file to add the date to your calendar.'); }; }
    $('nooffer').hidden = open > 0;
  }

  if ($('fmfund')) {
    const D = read('fmd'), IN = Object.fromEntries([...$('fw').options].map(o => [o.value, o.text])), names = { in: 'residents of India' };
    const mine = () => { const w = H.dataset.who, v = $('fw').value; if (w == 'res') $('fw').value = 'in'; else if (v == 'in') $('fw').value = 'gulf'; $('fw').dispatchEvent(new Event('change', { bubbles: true })); }; when(mine); if (H.dataset.who == 'nri') $('fw').value = 'gulf';
    on($('fmfund').querySelector('form'), () => {
      const at = $('fw').value, r = at == 'in', amt = val('fa', 1, 1e9), want = $('fi').value, stay = +$('fh').value, kind = $('fk').value, cost = $('fy').value, out = $('fmout'); $('fa-h').textContent = r ? 'Residents can send up to USD 250,000 in a financial year' : 'A fund can ask for more than its minimum';
      if (!(amt > 0)) { out.replaceChildren(el('p', 'none', 'Type an amount to begin.')); return; }
      const fit = [], may = [], no = { who: 0, min: 0, time: 0 };
      for (const f of D) {
        const [slug, , aif, side, nri, res, min, end, lock, priced, bar] = f, can = r ? res : nri, lim = stay == 6 ? 11 : stay, miss = [];
        if ((want && side && side != want) || (kind && (kind == 'a') != !!aif) || (cost && !priced)) continue;
        if (can == 'No' || bar.includes(at)) { no.who++; continue; } if (min > amt) { no.min++; continue; } if ((end != null && end > lim) || (lock && lock > lim)) { no.time++; continue; }
        if (can != 'Yes') miss.push(r ? 'whether residents can invest' : 'whether NRIs can invest'); if (!min) miss.push('the minimum'); if (end == null) miss.push('when the exit charge ends'); if (!side && want) miss.push('where it invests'); (miss.length ? may : fit).push([f, miss]);
      }
      const title = f => [go(`fund/${f[0]}/`, f[1]), ...(f[2] ? [el('i', 'atag', 'AIF')] : []), ...(f[11] ? [' †'] : [])], yrs = m => m % 12 ? `${m} ${m == 1 ? 'month' : 'months'}` : m == 12 ? '1 year' : `${m / 12} years`;
      const card = ([f]) => { const b = el('button', 'btn btn-g', null, [el('span', '', 'Compare')]); b.type = 'button'; b.dataset.cmp = f[12]; b.setAttribute('aria-pressed', 'false'); return el('li', '', null, [el('div', '', null, [el('b', '', null, title(f)), el('small', '', [`From ${usd(f[6])}`, f[7] ? `exit charge ends after ${yrs(f[7])}` : 'no exit charge', f[8] == null ? 'lock-in not stated' : f[8] ? `locked for ${yrs(f[8])}` : 'no lock-in', f[9] ? 'cost published' : 'cost not published'].join(' · '))]), b]); };
      const part = (h, l, hint, make) => l.length ? [el('details', 'acc', null, [el('summary', '', null, [el('h2', '', h), el('span', '', hint)]), el('div', '', null, [el('ul', 'b', null, l.map(make))])])] : [], why = [no.who && `${no.who} ${no.who == 1 ? 'is' : 'are'} closed to ${r ? 'residents of India' : 'you, going by where you live'}`, no.min && `${no.min} ${no.min == 1 ? 'needs' : 'need'} a larger amount`, no.time && `${no.time} would still charge you or hold your money when you want to leave`].filter(Boolean);
      const both = fit.some(x => x[0][2]) && fit.some(x => !x[0][2]);
      out.replaceChildren(el('p', 'verdict', fit.length ? `${fit.length} ${fit.length == 1 ? 'fund fits' : 'funds fit'} your answers.` : 'No fund fits all your answers.'), ...(fit.length ? [el('ul', 'fml2', null, fit.map(card))] : []), ...part(`${may.length} more may fit`, may, 'A fact is missing', ([f, m]) => el('li', '', null, [...title(f), `: we do not know ${m.join(', ').replace(/, ([^,]*)$/, ' or $1')}`])), ...(why.length ? [el('p', 'note', `Left out: ${why.join('. ')}.`.replace(/\. (\d)/g, '; $1'))] : []),
        ...(at == 'us' || at == 'ca' ? [el('p', 'srcn', `Each fund decides whether it takes investors from ${IN[at] == 'Canada' ? 'Canada' : 'the United States'}, and few say so on their page. Ask before you plan around any of these.`)] : []), ...(r && amt > 25e4 ? [el('p', 'srcn', 'This amount is above what one resident can send abroad in a financial year, USD 250,000 for all purposes together.')] : []), ...(both ? [el('p', 'note', 'An AIF is sold in private, and its rules and risks are different from a retail fund.')] : []), ...([...fit, ...may].some(x => x[0][11]) ? [el('p', 'note', '† Facts not from the fund house. Please double check before you decide.')] : []));
      marks();
    });
  }

  if ($('chat')) chat();

  // Lists with a search box and selects: fund managers, banks and news
  for (const f of all('form[data-list]')) {
    const id = f.dataset.list, box = $(id), rows = all('tbody tr, :scope > li', box), find = () => { const m = /^#q=(.+)/.exec(location.hash), q = $(id + '-q'); if (!m || !q) return; q.value = decodeURIComponent(m[1]); q.dispatchEvent(new Event('input', { bubbles: true })); f.scrollIntoView({ block: 'center' }); };
    addEventListener('hashchange', find); setTimeout(find);
    on(f, () => {
      let n = 0; const cap = +f.dataset.latest || 0, all0 = all('[data-by]', f).every(e => !e.value.trim());
      for (const r of rows) { const ok = all('[data-by]', f).every(e => { const v = e.value.trim(); return !v || (e.dataset.by == 'q' ? (r.cells ? r.cells[0] : r).textContent.toLowerCase().includes(v.toLowerCase()) : r.dataset[e.dataset.by] == v); }); n += ok; r.hidden = !ok || (cap && all0 && n > cap); }
      $(id + '-n').textContent = cap && all0 && n > cap ? `Latest ${cap} of ${n} ${f.dataset.many}. ${f.dataset.more || 'Choose a month, year or topic to see older ones.'}` : `${n} ${n == 1 ? f.dataset.one : f.dataset.many}`; $(id + '-0').hidden = n > 0; box.hidden = !n;
    });
  }

  if ($('fdlist')) {
    const body = $('fdlist').tBodies[0], first = [...body.rows], show = () => {
      const t = $('term').value;
      all('#fdlist [data-t]').forEach(c => c.classList.toggle('on', c.dataset.t == t)); { const c = document.querySelector(`#fdlist thead [data-t="${t}"]`), w = c.closest('.tw'); if (w) w.scrollLeft = c.offsetLeft - document.querySelector('#fdlist th').offsetWidth - 8; }
      const v = r => +r.querySelector(`[data-t="${t}"]`).dataset.v;
      body.append(...($('order').value == 'hi' ? [...first].sort((a, b) => v(b) - v(a)) : first));
    };
    // What changed in the table since the visitor last opened this page
    const now = Object.fromEntries(first.map(r => [r.cells[0].querySelector('a').textContent, all('[data-t]', r).map(c => c.firstChild?.nodeType == 3 ? c.firstChild.data.trim() : '')])), T = all('#fdlist thead [data-t]').map(c => c.textContent), old = before('gcrRates', now);
    if (old) { const items = []; for (const b in now) { const a = old.d[b]; if (!a) { items.push(el('li', '', 'New bank: ' + b)); continue; } const ch = T.map((t, i) => now[b][i] == a[i] ? '' : `${t} ${now[b][i] ? now[b][i] + '%' : 'no rate'} (was ${a[i] ? a[i] + '%' : 'no rate'})`).filter(Boolean); if (ch.length) items.push(el('li', '', null, [el('b', '', b + ': '), ch.slice(0, 3).join(', ') + (ch.length > 3 ? ` and ${ch.length - 3} more` : '')])); }
      if (items.length) { const box = el('div', 'snc'); $('fdlist').closest('.band').prepend(box); sinceBox(box, old.t, items, () => { unseen('gcrRates'); box.remove(); }); } }
    $('term').addEventListener('change', show); $('order').addEventListener('change', show); show();
  }

  if ($('calc')) {
    const B = read('banks'), fill = () => { const b = B[$('bank').value], own = !b.p, r = b.r[{ 1: 5, 2: 6 }[$('yrs').value] ?? 7]; $('calcpv').hidden = own; $('g').value = r.length ? Math.min(...r).toFixed(2) : '';
      $('g-h').textContent = r.length > 1 ? `${own ? 'The bank’s sheet' : 'A private source'} says ${r.map(x => x.toFixed(2)).join(' to ')}` : r.length ? (own ? 'Filled from the bank’s sheet' : 'From a private source, not the bank') : 'This bank lists no rate for this term'; };
    $('bank').addEventListener('change', fill); $('yrs').addEventListener('change', fill); fill();
    on($('calc').querySelector('form'), () => {
      const a = val('amt', 1), y = +$('yrs').value, g = val('g', 0, 15), f = val('fc', 0, 15), n = val('nre', 0, 15), x = val('fx', 1, 1000);
      if (!(a > 0) || !(x > 0)) { $('calcout').innerHTML = ''; $('calcsay').textContent = 'Type an amount and a dollar rate to see the result.'; return; }
      const G = a * grow(g, y, 2), F = a * grow(f, y, 2), N = a * x * grow(n, y, 4), even = N / G;
      const need = 'Type the rate to compare';
      $('calcout').innerHTML = row('GIFT City FD', isNaN(g) ? 'Rate needed' : usd(G), isNaN(g) ? need : `${usd(G - a)} interest`, 1) + row('FCNR deposit', isNaN(f) ? 'Rate needed' : usd(F), isNaN(f) ? need : `${usd(F - a)} interest`, 1) + row('NRE deposit', isNaN(n) ? 'Rate needed' : inr(N), isNaN(n) ? need : `${inr(N - a * x)} interest, in rupees`, 1) + (even ? row('Break-even rupee rate', '₹' + even.toFixed(2), 'Rupees for one dollar on the last day', 1) : '');
      const say = [];
      if (!isNaN(g) && !isNaN(f)) { const d = Math.round(G - F); say.push(d == 0 ? 'The two dollar deposits earn the same.' : `The ${d > 0 ? 'GIFT City' : 'FCNR'} deposit earns ${usd(Math.abs(d))} more.`); }
      if (even) { const m = (even / x - 1) * 100; say.push(m > 0 ? `The rupee has to fall to ₹${even.toFixed(2)}, about ${(((even / x) ** (1 / y) - 1) * 100).toFixed(1)}% a year, before the GIFT City deposit gives more rupees than NRE.` : 'At today’s exchange rate, the GIFT City deposit already gives as many rupees as NRE.'); }
      $('calcsay').textContent = say.join(' ') || 'Add your bank’s FCNR or NRE rate to compare.';
    });
  }

  if ($('rtm')) {
    const V = read('usd'), plot = $('tm'), pts = all('.pt', plot), show = e => {
      let i = +$('t1').value, j = +$('t2').value;
      if (i > j) { if (e?.target.id == 't1') $('t2').value = j = i; else $('t1').value = i = j; }
      dot(plot, pts[0], i, V); dot(plot, pts[1], j, V);
      const d1 = date(V[i][0]), d2 = date(V[j][0]); $('t1d').textContent = `${d1}, ₹${V[i][1].toFixed(2)}`; $('t2d').textContent = `${d2}, ₹${V[j][1].toFixed(2)}`; $('t1').setAttribute('aria-valuetext', d1); $('t2').setAttribute('aria-valuetext', d2);
      const a = val('ta', 1), r = val('ti', 0, 15);
      if (!(a > 0) || isNaN(r)) { $('rtmout').innerHTML = ''; $('rtmsay').textContent = 'Type an amount and an interest rate from 0 to 15.'; return; }
      const days = (new Date(V[j][0]) - new Date(V[i][0])) / 864e5, int = a * r / 100 * days / 365, fromRate = a * (V[j][1] - V[i][1]), fromInt = int * V[j][1], s = x => (x > 0 ? '+' : '') + inr(x);
      $('rtmout').innerHTML = row('Value at the start', inr(a * V[i][1]), usd(a)) + row('From interest', s(fromInt), `${usd(int)} over ${days} days`) + row('From the exchange rate', s(fromRate), 'No one paid you this. It is only the rupee moving') + row('Value at the end', inr((a + int) * V[j][1]), usd(a + int), 1);
      $('rtmsay').textContent = !days ? 'Choose two different days.' : Math.abs(fromRate) < 1 ? 'The exchange rate made no difference between these days.' : fromRate < 0 ? `The rupee got stronger, which took away ${inr(-fromRate)}${fromInt > 1 ? `, against ${inr(fromInt)} of interest` : ''}.` : `${Math.round(fromRate / (fromRate + fromInt) * 100)}% of the gain in rupees came from the exchange rate.`;
    };
    on($('rtm'), show);
  }

  if ($('lad')) {
    const B = read('banks'), plans = { nri: [['Every 3 months for a year', [3, 6, 9, 12]], ['Every 6 months for 2 years', [6, 12, 18, 24]], ['Every year for 3 years', [12, 24, 36]], ['Every year for 5 years', [12, 24, 36, 48, 60]]], res: [['Every month for 5 months', [1, 2, 3, 4, 5]], ['At 1, 3 and 5 months', [1, 3, 5]]] };
    const slot = m => m < 1 ? 0 : m < 3 ? 1 : m < 6 ? 2 : m < 9 ? 3 : m < 12 ? 4 : m < 24 ? 5 : m < 36 ? 6 : 7, term = m => m % 12 ? `${m} month${m > 1 ? 's' : ''}` : m == 12 ? '1 year' : m / 12 + ' years';
    if (H.dataset.who) $('lw').value = H.dataset.who; when(() => { if (H.dataset.who) { $('lw').value = H.dataset.who; $('lw').dispatchEvent(new Event('change', { bubbles: true })); } });
    const fill = () => { $('ls').innerHTML = plans[$('lw').value].map((p, i) => `<option value="${i}">${p[0]}</option>`).join(''); };
    $('lw').addEventListener('change', fill); fill();
    const final = (a, r, m) => m <= 12 ? a * (1 + r / 100 * m / 12) : a * grow(r, m / 12, 2);
    on($('lad').querySelector('form'), () => {
      const a = val('la', 1), months = plans[$('lw').value][$('ls').value || 0][1], b = B[$('lb').value]; $('ladpv').hidden = !b.p;
      if (!(a > 0)) { $('ladout').innerHTML = ''; $('ladsay').textContent = 'Type an amount to see the ladder.'; return; }
      const part = a / months.length, last = months[months.length - 1], rs = months.map(m => b.r[slot(m)].length ? Math.min(...b.r[slot(m)]) : NaN);
      const now = new Date(), when = m => new Date(Date.UTC(now.getFullYear(), now.getMonth() + m, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      $('ladout').innerHTML = months.map((m, i) => `<li style="--p:${m / last * 96}%"><p><b>${term(m)}</b><b class="num">${isNaN(rs[i]) ? 'No rate' : usd(final(part, rs[i], m))}</b></p><i></i><p><span>Free in ${when(m)}</span><span>${isNaN(rs[i]) ? 'This bank lists none' : rs[i].toFixed(2) + '% on ' + usd(part)}</span></p></li>`).join('');
      if (rs.some(isNaN)) { $('ladsay').textContent = `${b.b} has no published rate for one of these terms. Choose another bank or a shorter ladder.`; return; }
      const got = months.reduce((s, m, i) => s + final(part, rs[i], m) - part, 0);
      $('ladsay').textContent = `The first ${usd(part)} becomes free after ${term(months[0])}. The ladder earns ${usd(got)} by the end if you spend each part when it matures. Keeping it all for ${term(last)} would earn ${usd(final(a, rs[rs.length - 1], last) - a)}.`;
    });
  }
  if ($('oft')) on($('oft').querySelector('form'), () => {
    const a = val('oi', 1), v = val('ov', 0), m = +$('om').value, s = val('or', 0, 50), l = val('ol', 0, 50); $('omv').textContent = m;
    if (!(a > 0) || isNaN(v) || isNaN(s) || isNaN(l)) { $('oftout').innerHTML = ''; $('oftsay').textContent = 'Fill in every box to see the tax.'; return; }
    const g = Math.max(0, v - a), S = g * s / 100, L = g * l / 100, late = m > 24;
    $('oftout').innerHTML = row('Your gain', usd(v - a)) + row('Tax if you leave today', usd(late ? L : S), late ? 'Held for more than 24 months' : 'Held for 24 months or less') + row('You receive today', usd(v - (late ? L : S)), '', 1) + (late ? '' : row('After month 24, at the same value', usd(v - L), `Tax ${usd(L)}`, 1));
    $('oftsay').textContent = !g ? 'There is no gain, so there is no tax to pay on it.' : late ? `You are past the 24-month line. Leaving earlier could have cost ${usd(S - L)} more.` : `Leaving now could cost ${usd(S - L)} more tax than leaving after month 24. That is ${25 - m} more month${m == 24 ? '' : 's'}.`;
  });

  if ($('ret')) {
    const D = read('retd'), min = () => { const f = D.f[$('rf').value]; $('ra-h').textContent = `This fund’s minimum is USD ${f.m.toLocaleString('en-US')}`; }; $('rf').addEventListener('change', min); min();
    on($('ret').querySelector('form'), () => {
      const f = D.f[$('rf').value], a = val('ra', 1), m = val('rm', 1, 240), g = val('rg', -50, 30), x = val('rx', -20, 20);
      if (![a, m, g, x].every(Number.isFinite)) { $('retout').innerHTML = ''; $('retsay').textContent = 'Fill in every box to see the result. The yearly change can be from −50 to 30.'; return; }
      const end = a * (1 + g / 100) ** (m / 12), p = (f.x.find(y => m * 365 / 12 <= y[0]) || [0, 0])[1], cut = end * p / 100, tax = f.o ? Math.max(0, end - a) * (m > 24 ? D.L : D.S) / 100 : 0, got = end - cut - tax, fx = D.fx * (1 + x / 100) ** (m / 12);
      $('retout').innerHTML = row('Value before charges', usd(end), `${usd(end - a)} change`) + row('Exit charge', usd(cut), p ? `${p}% at this stage` : 'None at this stage') + row('Tax inside the fund', f.o ? usd(tax) : 'Not included', f.o ? (m > 24 ? '14.95% of the gain' : '42.74% of the gain') : 'Ask the fund house') + row('You receive', usd(got), '', 1) + row('In rupees', inr(got * fx), `At ₹${fx.toFixed(2)} for one dollar. You put in ${inr(a * D.fx)}`, 1);
      $('retsay').textContent = `${got < a ? `You would get back ${usd(a - got)} less than you put in.` : `Of ${usd(end - a)} the fund gained, ${usd(got - a)} reaches you.`}${f.o && m <= 24 && g > 0 ? ' Past 24 months the tax rate on the gain is much lower.' : ''}`;
    });
  }

  if ($('cii')) {
    const D = read('ciid'), base = document.querySelector('link[rel=stylesheet]').getAttribute('href').replace(/assets\/css.*/, ''), link = u => window.pageLink ? pageLink(u) : base + u;
    const notes = { gulf: 'Most Gulf countries do not tax personal investment income today, so Indian tax is usually the only one to check.', uk: 'The UK may tax income that India exempts. Ask a tax adviser there.', sg: 'Ask a Singapore tax adviser how income from India is treated for you.', us: 'The US taxes your worldwide income and has strict PFIC rules for foreign funds. Speak to a US tax adviser before you buy any fund.', ca: 'Canada taxes worldwide income and asks for foreign assets to be reported. Speak to an adviser there first.', au: 'Australia may tax income that India exempts. Ask a tax adviser there.', other: 'Ask the bank or fund house if it accepts your country, and an adviser there about tax.' };
    if (H.dataset.who) $('cw').value = H.dataset.who; when(() => { if (H.dataset.who) { $('cw').value = H.dataset.who; $('cw').dispatchEvent(new Event('change', { bubbles: true })); } });
    on($('cii').querySelector('form'), () => {
      const w = $('cw').value, at = $('cc').value, r = w == 'res'; $('cc').closest('.f').hidden = r;
      const no = f => !r && (D.bar[f[0]] || []).includes(at), L = D.f.filter(f => (r ? f[3] : f[2]) && !no(f)), X = [...D.f, ...D.g].filter(f => (r ? f[3] : f[2]) && no(f)), G = D.g.filter(f => (r ? f[3] : f[2]) && !no(f));
      const li = f => `<li><a href="${link(`fund/${f[0]}/`)}">${f[1].replace(/&/g, '&amp;')}</a>, ${f[4] ? 'global' : 'India-focused'}${f[5] ? `, from ${usd(f[5])}` : ''}</li>`;
      $('ciiout').innerHTML = `<p class="verdict">${r ? 'You can use the global funds below, short dollar deposits and some insurance plans.' : 'You can use the funds below, dollar deposits and some insurance plans.'}</p><div class="elig"><h3>${L.length} retail funds we have checked in full</h3><ul class="b">${L.map(li).join('')}</ul>${w == 'oci' ? '<p>These name NRIs. Ask each fund house to confirm for an OCI or a foreign citizen.</p>' : ''}${X.length ? `<p>Not open where you live: ${X.map(f => f[1]).join(', ')}.</p>` : ''}<h3>${G.length} AIFs, normally from USD 150,000</h3><ul class="b">${G.map(li).join('')}</ul><h3>Deposits</h3><p>${r ? 'Only below 180 days, and only at banks that accept residents.' : w == 'nri' ? 'From 7 days to 5 years, and longer at a few banks.' : 'Most banks we read accept OCIs. Some also accept other foreign citizens.'} <a href="${link('fd-rates/')}">See the rates</a></p><h3>Tax and limits</h3><p>${r ? 'You can send up to USD 250,000 in a financial year. Above ₹10 lakh, your bank collects 20% TCS, which you adjust in your return.' : notes[at]}</p></div>`;
    });
  }
  if (!window.pageLink) restore();
}
// App setup. The worker in sw.js keeps pages on the device; the page itself asks for a link's page as soon as a finger or the mouse is on it.
function appSetup() {
  const root = new URL(siteRoot() || './', location.href).href, alone = matchMedia('(display-mode:standalone)').matches || navigator.standalone, net = navigator.connection || {}, thrifty = net.saveData || /2g|3g/.test(net.effectiveType || ''), asked = new Set();
  const early = e => { const a = e.target.closest?.('a[href]'); if (!a || thrifty || a.origin != location.origin || !a.href.startsWith(root) || a.pathname == location.pathname || asked.has(a.pathname)) return; asked.add(a.pathname); fetch(a.origin + a.pathname, { priority: 'low' }).catch(() => {}); };
  document.addEventListener('touchstart', early, { passive: true }); let t; document.addEventListener('mouseover', e => { clearTimeout(t); if (e.target.closest?.('a[href]')) t = setTimeout(early, 60, e); }, { passive: true });
  if ('serviceWorker' in navigator && /^https:$|^http:$/.test(location.protocol)) {
    const sw = navigator.serviceWorker, go = async () => { try { await sw.register(root + 'sw.js', { scope: root }); const r = await sw.ready, last = +sessionStorage.getItem('gcrFill') || 0; if (net.saveData || Date.now() - last < 6e5) return; sessionStorage.setItem('gcrFill', Date.now()); const ask = () => r.active.postMessage(alone || (!phone() && !thrifty) ? 'all' : 'core'); window.requestIdleCallback ? requestIdleCallback(ask, { timeout: 5000 }) : setTimeout(ask, 500); } catch {} };
    if (document.readyState == 'complete') setTimeout(go, 1500); else addEventListener('load', () => setTimeout(go, 1500), { once: true });
    sw.addEventListener('message', e => { if (e.data != 'newer') return; toast('Newer figures are ready.'); clearTimeout(toast.t); const b = el('button', '', 'Show'); b.type = 'button'; b.onclick = () => location.reload(); $('toast').append(b); });
  }
  const b = $('install'), ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1); let offer; if (!b || alone) return; if (ios) b.hidden = false;
  addEventListener('beforeinstallprompt', e => { offer = e; b.hidden = false; }); addEventListener('appinstalled', () => { b.hidden = true; });
  b.addEventListener('click', async () => { if (offer) { offer.prompt(); await offer.userChoice; offer = null; b.hidden = true; } else { toast('Tap the Share button of your browser, then “Add to Home Screen”.'); clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').hidden = true; }, 9000); } });
}
if (!window.pageLink) appSetup();
for (const t of ['input', 'change']) document.addEventListener(t, e => { if (e.isTrusted && e.target.closest('#main')) touched = true; });
for (const t of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(t, e => { const b = e.target.closest?.('[data-share=pic],[data-share=pdf]:not([data-plain])'); if (b) kit(document.querySelector('link[rel=stylesheet]').getAttribute('href').replace(/assets\/css.*/, '')).then(r => r.warm()).catch(() => {}); }, { passive: true });
shell(); start(); window.startPage = start;
}
