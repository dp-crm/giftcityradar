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
function who(w) { H.dataset.who = w; keep('gcrWho', w); marks(); dispatchEvent(new CustomEvent('who')); }
function marks() { for (const b of all('.plan [data-who]')) b.setAttribute('aria-pressed', b.dataset.who == H.dataset.who); for (const b of all('[data-cmp]')) { const on = picks().includes(b.dataset.cmp); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Added' : 'Compare'; } }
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
  const find = async () => {
    const t = q.value.trim().toLowerCase(); if (t.length < 2) return hide();
    list ??= fetch(base + 'assets/search.json').then(r => r.json()); let L; try { L = await list; } catch { list = null; return; } if (q.value.trim().toLowerCase() != t) return;
    const hit = L.filter(x => t.split(/\s+/).every(w => x[1].toLowerCase().includes(w))).sort((a, b) => a[1].toLowerCase().indexOf(t) - b[1].toLowerCase().indexOf(t)).slice(0, 8);
    dd.replaceChildren(...hit.map(([u, n, k]) => { const a = document.createElement('a'), s = document.createElement('small'); a.href = window.pageLink ? pageLink(u) : root + u; a.role = 'option'; a.textContent = n; s.textContent = k; a.append(s); return a; }));
    if (!hit.length) { const p = document.createElement('p'); p.textContent = 'Nothing matches. Try a fund house or a bank name.'; dd.append(p); } sel = -1; dd.hidden = false; q.setAttribute('aria-expanded', 'true');
  };
  q.addEventListener('input', find); q.addEventListener('focus', find); dd.addEventListener('click', () => { q.value = ''; hide(); });
  q.addEventListener('keydown', e => { const a = all('a', dd); if (!a.length || dd.hidden) return; if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key == 'ArrowDown' ? 1 : -1) + a.length) % a.length; a.forEach((x, i) => x.classList.toggle('on', i == sel)); } if (e.key == 'Enter') (a[sel] || a[0]).click(); });

  document.addEventListener('click', async e => {
    const w = e.target.closest('[data-who]'); if (w && w != H) who(w.dataset.who);
    const c = e.target.closest('[data-cmp]'); if (c) { let l = picks(), n = c.dataset.cmp; if (l.includes(n)) l = l.filter(x => x != n); else if (l.length > 2) return toast('You can compare up to three funds. Clear one on the Compare page first.'); else l.push(n); keep('gcrCmp', JSON.stringify(l)); marks(); toast(l.includes(n) ? `Added. ${l.length} of 3 funds on the Compare page.` : 'Removed from Compare.'); }
    const o = e.target.closest('[data-openall]'); if (o) { const d = all('.acc'), on = d.some(x => !x.open); d.forEach(x => { x.open = on; }); o.textContent = on ? 'Close all' : 'Open all'; }
    const h = e.target.closest('[data-ask]'); if (h) h.href = `https://wa.me/${h.dataset.ask}?text=` + encodeURIComponent(`Hi, I was reading “${document.querySelector('#main h1').textContent.trim()}” on GIFT City Radar and would like to understand it better.\n${pageUrl()}\n\nMy question: `);
    const s = e.target.closest('[data-share]'); if (s) share(s, e, base);
  });
  marks();
}
let off = [];
const when = f => { addEventListener('who', f); off.push(f); };

function start() {
off.forEach(f => removeEventListener('who', f)); off = []; if (!window.pageLink) sentLink(); marks(); oldNav(); touched = false;

  if ($('faqL')) {
    const show = k => { for (const b of all('[data-lt]')) b.setAttribute('aria-pressed', b.dataset.lt == k); for (const d of all('[data-lq]')) d.hidden = d.dataset.lq != k; };
    for (const b of all('[data-lt]')) b.addEventListener('click', () => show(b.dataset.lt));
    $('faqAll').addEventListener('click', e => { const d = all('[data-lq]:not([hidden]) details'), on = d.some(x => !x.open); d.forEach(x => { x.open = on; }); e.target.textContent = on ? 'Close all' : 'Expand all'; });
  }

  if ($('cmpd')) {
    const D = read('cmpd'), S = [1, 2, 3].map(i => $('c' + i)), draw = () => {
      const F = S.map(s => D.funds.find(f => f.n == s.value)).filter((f, i, a) => f && a.indexOf(f) == i), out = $('cmpout'); keep('gcrCmp', JSON.stringify(F.map(f => f.n))); if (!window.pageLink) history.replaceState(null, '', pageUrl());
      if (!F.length) { out.innerHTML = '<p class="none">Choose a fund to begin.</p>'; return; }
      const T = document.createElement('table'), put = (r, t, h, u) => { const c = document.createElement(h ? 'th' : 'td'); if (u) { const a = document.createElement('a'); a.href = window.pageLink ? pageLink(u) : '../../' + u; a.textContent = t; c.append(a); } else c.textContent = t || 'Not available yet'; if (!t) c.className = 'no'; else c.classList.add('pre'); r.append(c); };
      const h = T.createTHead().insertRow(); put(h, 'Fact', 1); F.forEach(f => put(h, f.l, 1, f.u)); const B = T.createTBody(); D.rows.forEach((n, i) => { const r = B.insertRow(); put(r, n, 1); F.forEach(f => put(r, f.v[i])); });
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
    const rows = all('.fgrp tbody tr');
    const mine = () => { $('live').value = H.dataset.who || ''; $('live').dispatchEvent(new Event('change', { bubbles: true })); }; when(mine); if (H.dataset.who) $('live').value = H.dataset.who;
    on($('fundfilter'), () => {
      const q = $('q').value.trim().toLowerCase(), who = $('live').value, kind = $('kind').value, max = +$('min').value, cls = $('cls').value; let n = 0;
      for (const r of rows) {
        const ok = (!q || r.cells[0].textContent.toLowerCase().includes(q)) && (!who || r.dataset[who] == 'Yes') && (!kind || r.dataset.type == kind) && (!cls || r.dataset.cls == cls) && (!max || (+r.dataset.min && +r.dataset.min <= max));
        r.hidden = !ok; n += ok;
      }
      $('fundcount').textContent = n + (n == 1 ? ' fund' : ' funds') + (who ? ` open to ${who == 'nri' ? 'NRIs' : 'residents'}, going by the papers we have. Choose “Anywhere” to see all ${rows.length}.` : ''); $('nofund').hidden = n > 0; for (const g of all('.fgrp')) { const k = all('tbody tr:not([hidden])', g).length; g.hidden = !k; g.querySelector('.cnt').textContent = k; }
    });
  }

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
for (const t of ['input', 'change']) document.addEventListener(t, e => { if (e.isTrusted && e.target.closest('#main')) touched = true; });
for (const t of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(t, e => { const b = e.target.closest?.('[data-share=pic],[data-share=pdf]:not([data-plain])'); if (b) kit(document.querySelector('link[rel=stylesheet]').getAttribute('href').replace(/assets\/css.*/, '')).then(r => r.warm()).catch(() => {}); }, { passive: true });
shell(); start(); window.startPage = start;
}
