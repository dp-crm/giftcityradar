/* GIFT City Radar report kit. Draws every picture (canvas) and PDF (jsPDF) from one list of blocks. Loaded only when someone taps Picture or PDF.
   Look: warm paper, navy serif headline, navy table head, gold accent, our logo at the top right. Page width is 1080 units in both.
   Blocks: {t:'p'|'small'|'h'|'ul'|'table'|'chart'}. A picture is one tall sheet, a PDF flows over A4 pages. */
(() => {
const here = document.currentScript.src.replace(/report\.js.*/, ''), W = 1080, X = 56, TW = W - 2 * X;
const PAPER = '#fbf9f4', NAVY = '#14284a', INK = '#1b2433', MUT = '#5b6675', GRID = '#c6ccd6', ZEBRA = '#f0f3f8', GOLD = '#c5a568', CHIP = { Yes: ['#cfdfe8', '#17324f'], None: ['#cfdfe8', '#17324f'], No: ['#f0e3c5', '#5f460f'] };
const once = {}, keep = (k, f) => once[k] ??= f().catch(e => { delete once[k]; throw e; });
const script = n => keep(n, () => new Promise((ok, no) => { const s = document.createElement('script'); s.src = here + n; s.onload = ok; s.onerror = () => no(Error(n)); document.head.append(s); }));
const image = n => keep(n, () => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(n)); i.src = here + n; }));
const bytes = n => keep('b' + n, async () => { const r = await fetch(here + n); if (!r.ok) throw Error(n); return r.arrayBuffer(); });
const FONT = [['GcrSans', 'inter-400.ttf', 'n'], ['GcrBold', 'inter-600.ttf', 'b'], ['GcrSerif', 'serif-600.ttf', 's']], FAM = Object.fromEntries(FONT.map(f => [f[2], f[0]]));
const fonts = () => keep('fonts', () => Promise.all(FONT.map(async ([n, f]) => document.fonts.add(await new FontFace(n, await bytes(f)).load()))));
// Characters the report fonts do not have are written in a plain way, so no empty box is ever printed
const clean = s => String(s ?? '').replace(/→/g, 'to').replace(/[↗↓↑›]/g, '').replace(/≈/g, 'about ').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/[^\n\x20-\xff\u2010-\u2026\u20ac\u20b9\u2122\u2212]/g, '');

/* ---- two pens with the same calls ---- */
const canvasPen = c => ({
  wd: (t, px, f = 'n') => { c.font = `${px}px ${FAM[f]}`; return c.measureText(t).width; },
  text(t, x, y, px, f = 'n', col = INK, al = 'left') { c.font = `${px}px ${FAM[f]}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(t, x, y + px * .8); },
  rect(x, y, w, h, col, r = 0) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
  line(p, col, lw) { c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); },
  img(n, i, x, y, w, h) { c.drawImage(i, x, y, w, h); }, link() {} });
const pdfPen = (d, K) => { const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), font = (px, f) => { d.setFont(FAM[f], 'normal'); d.setFontSize(px * K * 72 / 25.4); };
  return { wd: (t, px, f = 'n') => { font(px, f); return d.getTextWidth(t) / K; },
    text(t, x, y, px, f = 'n', col = INK, al = 'left') { if (!t) return; font(px, f); d.setTextColor(...rgb(col)); d.text(t, x * K, (y + px * .8) * K, { align: al }); },
    rect(x, y, w, h, col, r = 0) { d.setFillColor(...rgb(col)); r ? d.roundedRect(x * K, y * K, w * K, h * K, r * K, r * K, 'F') : d.rect(x * K, y * K, w * K, h * K, 'F'); },
    line(p, col, lw) { d.setDrawColor(...rgb(col)); d.setLineWidth(lw * K); d.setLineJoin('round'); d.lines(p.slice(1).map((q, i) => [(q[0] - p[i][0]) * K, (q[1] - p[i][1]) * K]), p[0][0] * K, p[0][1] * K); },
    img(n, i, x, y, w, h) { d.addImage(flat(i, w, h), 'PNG', x * K, y * K, w * K, h * K, n, 'FAST'); }, link(x, y, w, h, url) { d.link(x * K, y * K, w * K, h * K, { url }); } }; };
const flat = (i, w, h) => { const c = document.createElement('canvas'); c.width = w * 2.5; c.height = h * 2.5; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; };

/* ---- the sheet: puts the blocks one under another ---- */
function sheet(G, d, art, logo, S, turn) {
  // S: sizes. turn(y, need) starts a new PDF page when the block does not fit, and returns the y to go on from
  const wrap = (t, w, px, f) => { const out = []; for (const part of clean(t).split('\n')) { let cur = ''; for (let q of part.split(/\s+/).filter(Boolean)) { while (G.wd(q, px, f) > w && q.length > 4) { let n = q.length - 1; while (n > 1 && G.wd(q.slice(0, n), px, f) > w - (cur ? G.wd(cur + ' ', px, f) : 0)) n--; if (n < 4 && cur) { out.push(cur); cur = ''; continue; } out.push((cur ? cur + ' ' : '') + q.slice(0, n)); cur = ''; q = q.slice(n); } const n = cur ? cur + ' ' + q : q; if (cur && G.wd(n, px, f) > w) { out.push(cur); cur = q; } else cur = n; } if (cur) out.push(cur); } return out; };
  const para = (t, x, y, w, px, f, col, lh = 1.45) => { for (const l of wrap(t, w, px, f)) { y = turn(y, px * lh); G.text(l, x, y + px * (lh - 1) / 2, px, f, col); y += px * lh; } return y; };
  const lw = S.logo, lh = lw * 724 / 2400; G.img('logo', logo, W - X - lw, 40, lw, lh);
  const a = S.art, tx = art ? X + a + 34 : X, tw = W - X - tx, top = art ? 40 + lh + 26 : 40 + lh + 30; if (art) G.img('art', art, X - 10, 44, a, a);
  let px = S.title; while (px > S.title * .6 && wrap(d.title, tw, px, 's').length > 3) px -= 2;
  let y = para(d.title, tx, top, tw, px, 's', NAVY, 1.18); if (d.sub) y = para(d.sub, tx, y + 8, tw, S.small, 'b', '#846423');
  y = Math.max(y, art ? 44 + a : 0) + 22; if (d.intro) y = para(d.intro, X, y, TW, S.text, 'n', INK) + 16;
  for (const b of d.blocks) {
    if (b.t == 'h') { y = turn(y + 14, S.head * 1.4 + S.text * 3); G.rect(X, y + 4, 6, S.head * 1.15, GOLD); y = para(b.x, X + 20, y, TW - 20, S.head, 's', NAVY, 1.3) + 6; }
    else if (b.t == 'p') y = para(b.x, X, y, TW, S.text, 'n', INK) + 8;
    else if (b.t == 'b') y = para(b.x, X, y + 4, TW, S.text, 'b', NAVY) + 4;
    else if (b.t == 'small') y = para(b.x, X, y, TW, S.small, 'n', MUT) + 8;
    else if (b.t == 'ul') { for (const i of b.x) { const [t, u] = [].concat(i); y = turn(y, S.text * 1.45); G.rect(X + 4, y + S.text * .55, 7, 7, GOLD); const y0 = y, y1 = para(t, X + 26, y, TW - 26, S.text, 'n', u ? '#1f4e80' : INK); if (u && y1 > y0) G.link(X, y0, TW, y1 - y0, u); y = y1 + 5; } y += 6; }
    else if (b.t == 'chart') y = chart(b, y) + 12; else if (b.t == 'table') y = table(b, y) + 14;
  }
  function chart(b, y) {
    const H = 300; y = turn(y, H + 50); const x0 = X + 4, w = TW - 96, v = b.pts.map(p => p[1]), t0 = b.pts[0][0], t1 = b.pts[b.pts.length - 1][0], lo = b.lo, hi = b.hi, Y = q => y + 10 + (hi - q) / (hi - lo) * H;
    b.ticks.forEach(q => { G.line([[x0, Y(q)], [x0 + w, Y(q)]], GRID, 1.5); G.text(String(q), x0 + w + 12, Y(q) - S.small * .5, S.small, 'n', MUT); });
    G.line(b.pts.map(p => [x0 + (p[0] - t0) / (t1 - t0) * w, Y(p[1])]), GOLD, 4); G.text(clean(b.from), x0, y + H + 20, S.small, 'n', MUT); G.text(clean(b.to), x0 + w, y + H + 20, S.small, 'n', MUT, 'right'); return y + H + 50;
  }
  function table(b, y) {
    const n = Math.max(b.head?.length || 0, ...b.rows.map(r => r.length)), P = n > 8 ? S.pad * .6 : S.pad, px = S.cell * (n > 8 ? .76 : n > 5 ? .82 : 1);
    // Column widths follow the longest text, within limits, so a short column leaves room for a long one
    const want = Array.from({ length: n }, (_, i) => Math.min(b.wide?.[i] || TW * .62, Math.max(...[b.head || [], ...b.rows].map((r, k) => Math.max(...clean(r[i]).split('\n').map(l => G.wd(l, px, k ? 'n' : 'b')))), 40) + 2 * P + 6)), word = want.map((w, i) => Math.min(w, TW * .3, Math.max(...[b.head || [], ...b.rows].flatMap((r, k) => clean(r[i]).split(/\s+/).map(q => G.wd(q, px, k && i ? 'n' : 'b')))) + 2 * P + 2)), least = want.map((w, i) => Math.max(word[i], Math.min(w, n > 5 ? 0 : TW * .9 / n))), sum = a => a.reduce((x, z) => x + z, 0);
    const over = sum(want) - TW, room = sum(want) - sum(least), cw = over > 0 ? want.map((w, i) => w - (room ? (w - least[i]) * Math.min(1, over / room) : 0)) : want.map(w => w + (TW - sum(want)) / n), fix = TW / sum(cw), cx = cw.map((w, i) => X + sum(cw.slice(0, i)) * fix);
    const row = (r, k, f) => { const L = Array.from({ length: n }, (_, i) => wrap(r[i], cw[i] * fix - 2 * P, px, f || (i || !b.bold ? 'n' : 'b'))), h = Math.max(1, ...L.map(l => l.length)) * px * 1.35 + 2 * P * .8;
      return { h, draw(y) { G.rect(X, y, TW, h, f ? NAVY : k % 2 ? ZEBRA : '#ffffff'); L.forEach((l, i) => { const chip = !f && i && l.length == 1 && CHIP[l[0]], mid = i && !b.left, x = mid ? cx[i] + cw[i] * fix / 2 : cx[i] + P, y0 = y + (h - l.length * px * 1.35) / 2; if (chip) { const w = G.wd(l[0], px, 'b') + 30; G.rect(mid ? x - w / 2 : x, y0 - 3, w, px * 1.35 + 6, chip[0], 8); G.text(l[0], mid ? x : x + 15, y0 + px * .18, px, 'b', chip[1], mid ? 'center' : 'left'); } else l.forEach((s, j) => G.text(s, x, y0 + j * px * 1.35 + px * .18, px, f || (i || !b.bold ? 'n' : 'b'), f ? '#ffffff' : INK, mid ? 'center' : 'left')); if (i) G.line([[cx[i], y], [cx[i], y + h]], f ? '#51617e' : GRID, 1.5); }); G.line([[X, y + h], [X + TW, y + h]], GRID, 1.5); } }; };
    const head = b.head && row(b.head, 0, 'b'), rows = b.rows.map((r, i) => row(r, i)); let y0 = turn(y, (head?.h || 0) + (rows[0]?.h || 0)); y = y0; const side = () => { for (const x of [X, X + TW]) G.line([[x, y0], [x, y]], GRID, 1.5); G.line([[X, y0], [X + TW, y0]], GRID, 1.5); };
    if (head) { head.draw(y); y += head.h; }
    for (const r of rows) { const t = turn(y, r.h, side); if (t != y) { y = y0 = t; if (head) { head.draw(y); y += head.h; } } r.draw(y); y += r.h; }
    if (b.foot) { const L = wrap(b.foot, TW - 2 * P, S.small, 'n'), h = L.length * S.small * 1.4 + 1.4 * P, t = turn(y, h, side); if (t != y) y = y0 = t; G.rect(X, y, TW, h, '#ffffff'); L.forEach((l, i) => G.text(l, X + P, y + P * .7 + i * S.small * 1.4 + 2, S.small, 'n', MUT)); y += h; G.line([[X, y], [X + TW, y]], GRID, 1.5); }
    side(); return y;
  }
  return y;
}
const qr = (G, url, x, y, s) => { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), k = s / (n + 4); G.rect(x, y, s, s, '#ffffff'); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) G.rect(x + (c + 2) * k, y + (r + 2) * k, k + .3, k + .3, NAVY); };
const NOTE = 'For education only. Not advice, an offer or a recommendation. Any investment can lose money. Past figures do not tell you what comes next. The official document decides if it differs from what is written here.';
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), site = u => { const x = new URL(u); return (x.hostname + x.pathname).replace(/^www\./, '').replace(/\/$/, ''); };
const ready = d => Promise.all([fonts(), script('qrcode.js'), image('logo.svg'), d.art ? image(`art-${d.art}.svg`) : null]);

async function picture(d) {
  const [, , logo, art] = await ready(d), S = { logo: 400, art: 300, title: 62, text: 27, small: 20, head: 34, cell: 25, pad: 16 }, k = 1.5;
  const all = (G, H) => { let y = sheet(G, d, art, logo, S, y => y) + 8; const w = TW - 150, L = t => { const out = []; let cur = ''; for (const q of clean(t).split(' ')) { const n = cur ? cur + ' ' + q : q; if (G.wd(n, 19) > w && cur) { out.push(cur); cur = q; } else cur = n; } return out.concat(cur); };
    G.line([[X, y], [X + TW, y]], GOLD, 3); y += 16; const y0 = y; for (const t of L(NOTE)) { G.text(t, X, y, 19, 'n', MUT); y += 27; } y += 6; G.text(clean(`${d.by}  ·  Made on ${today()}`), X, y, 19, 'n', MUT); y += 30; { const t = site(d.url); let p = 24; while (p > 15 && G.wd(t, p, 'b') > w) p--; G.text(t, X, y, p, 'b', NAVY); } y += 34; if (H) qr(G, d.url, X + TW - 128, y0, 128); return Math.max(y, y0 + 128) + 34; };
  const probe = document.createElement('canvas').getContext('2d'), P = canvasPen(probe), dry = { ...P, text() {}, rect() {}, line() {}, img() {} }, H = Math.ceil(all(dry, 0));
  const c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); all(canvasPen(g), H);
  const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(Error('picture')), 'image/jpeg', .92)); return new File([b], d.file + '.jpg', { type: 'image/jpeg' });
}
async function pdf(d, z = 1) {
  const [, , logo, art] = await ready(d); await script('jspdf.js');
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), K = 210 / W, H = 297 / K, END = H - 96, b64 = a => { let s = ''; const u = new Uint8Array(a); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  for (const [n, f] of FONT) { doc.addFileToVFS(f, b64(await bytes(f))); doc.addFont(f, n, 'normal'); }
  const G = pdfPen(doc, K), S = { logo: 330, art: 190, title: 44, text: 20 * z, small: 16 * z, head: 27 * z, cell: 18.5 * z, pad: 12 * z };
  const paper = () => G.rect(0, 0, W, H, PAPER); paper();
  const turn = (y, need, before) => { if (y + Math.min(need, END - 140) <= END) return y; before?.(); doc.addPage(); paper(); G.img('logo', logo, W - X - 190, 30, 190, 190 * 724 / 2400); let t = clean(d.title); while (G.wd(t, 18, 'b') > TW - 220) t = t.slice(0, -2); G.text(t, X, 52, 18, 'b', NAVY); G.line([[X, 98], [W - X, 98]], GOLD, 2.5); return 120; };
  let y = sheet(G, d, art, logo, S, turn); y = turn(y + 6, 150);
  // Only the closing note (or a line or two) on the last page: set the text a little smaller so it fits, once or twice
  if (doc.getNumberOfPages() > 1 && y < 300 && z > .85) return pdf(d, z - .07); qr(G, d.url, X, y, 120); G.link(X, y, 120, 120, d.url);
  { let cur = '', yy = y + 4; const w = TW - 144; for (const q of NOTE.split(' ').concat('\n')) { const n = cur ? cur + ' ' + q : q; if (q == '\n' || G.wd(n, 16) > w) { G.text(cur, X + 144, yy, 16, 'n', MUT); yy += 24; cur = q; } else cur = n; } G.text('Open this page for the latest facts and links', X + 144, yy + 8, 16, 'b', NAVY); }
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); G.line([[X, H - 72], [W - X, H - 72]], GRID, 1.5); G.text(clean(`${d.by}  ·  Made on ${today()}`), X, H - 58, 15, 'n', MUT); let u = site(d.url); G.text(u, X, H - 36, 15, 'b', NAVY); G.link(X, H - 38, 600, 22, d.url); G.text(`Page ${i} of ${n}`, W - X, H - 58, 15, 'n', MUT, 'right'); }
  doc.setProperties({ title: d.title, author: 'GIFT City Radar', subject: d.url }); return new File([doc.output('blob')], d.file + '.pdf', { type: 'application/pdf' });
}
/* ---- reads the open page, so a report always says what the page says ---- */
const $ = (s, r = document) => r.querySelector(s), all = (s, r = document) => [...r.querySelectorAll(s)];
const text = e => { if (!e) return ''; const c = e.cloneNode(true); all('.sr,svg,script,button,[hidden]', c).forEach(x => x.remove()); all('small,br', c).forEach(x => x.before('\n')); return (/pre/.test(getComputedStyle(e).whiteSpace) ? c.textContent : c.textContent.replace(/[ \t\r]*\n[ \t\r]*(?=\S)/g, '\n')).replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim(); };
const seen = e => !e.hidden && getComputedStyle(e).display != 'none';
const grid = t => ({ t: 'table', bold: 1, head: t.tHead && [...t.tHead.rows[0].cells].map(text), rows: [...t.tBodies].flatMap(b => [...b.rows]).filter(r => !r.hidden).map(r => [...r.cells].map(text)) });
const facts = e => ({ t: 'table', bold: 1, left: 1, wide: [340], rows: all(':scope > div', e).map(c => { const [a, ...b] = [...c.children].map(text).filter(Boolean); return [a, b.join('\n')]; }) });
const chart = e => { const t0 = +e.dataset.t, pts = e.dataset.v.split(' ').map(x => x.split(',').map(Number)), day = n => new Date((t0 + n) * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); return { t: 'chart', pts, lo: +e.dataset.lo, hi: +e.dataset.hi, ticks: all('.y', e).map(x => +x.textContent), from: day(pts[0][0]), to: day(pts[pts.length - 1][0]) }; };
const ladder = e => ({ t: 'table', bold: 1, head: ['Part', 'You receive', 'Free in', 'Rate'], rows: all('li', e).map(l => { const s = all('b,span', l).map(text); return [s[0], s[1], s[2].replace('Free in ', ''), s[3]]; }) });
function walk(e, out = []) {
  for (const c of e.children) {
    if (/^(H1|FORM|SCRIPT|NAV|BUTTON|svg|STYLE)$/i.test(c.tagName) || c.matches('.go2,.crumb,.disc,.hw3,.btn,.tags,.chips,.sub,.lead,.lbH,.s.dark,.accl,.navr,.ask,figure.chart') || c.hidden || (c.matches('section') && $('.go2', c))) continue;
    if (c.matches('details')) { out.push({ t: 'h', x: text($('h2', c)) }); walk(c.lastElementChild, out); }
    else if (c.tagName == 'H2') out.push({ t: 'h', x: text(c) }); else if (c.tagName == 'H3') out.push({ t: 'b', x: text(c) });
    else if (c.tagName == 'P') { const x = text(c); if (x) out.push({ t: c.matches('.note,.cap,.sm,.by,.srcn') ? 'small' : 'p', x }); }
    else if (c.tagName == 'TABLE') out.push(grid(c)); else if (c.matches('.facts,dl')) { if (c.children.length) out.push(facts(c)); } else if (c.matches('.ladder')) { if (c.children.length) out.push(ladder(c)); }
    else if (c.matches('.navp')) out.push(chart(c));
    else if (c.matches('.nwl')) for (const l of [...c.children].filter(seen)) out.push({ t: 'b', x: text($('h2', l)) }, { t: 'small', x: all('.tag', l).map(text).join(', ') }, { t: 'p', x: text(l.lastElementChild) });
    else if (c.matches('.spread')) out.push({ t: 'table', bold: 1, head: ['Term', 'Lowest, % a year', 'Highest, % a year'], rows: [...c.children].map(l => all('span,em', l).map(text)) });
    else if (c.matches('.qbars')) out.push({ t: 'table', bold: 1, rows: [...c.children].map(l => all('span,b', l).map(text)) });
    else if (/^[UO]L$/.test(c.tagName)) out.push({ t: 'ul', x: [...c.children].filter(seen).map(l => { const a = all('a', l); return [text(l).replace(/\n/g, ', '), a.length == 1 && /^http/.test(a[0].getAttribute('href')) ? a[0].href : '']; }) });
    else if (c.children.length) walk(c, out); else if (text(c)) out.push({ t: 'p', x: text(c) });
  }
  return out.filter((b, i) => b.t != 'h' || (out[i + 1] && out[i + 1].t != 'h'));
}
const field = f => { const i = $('input,select', f), l = $('label', f); if (!i || !seen(f)) return; const v = i.tagName == 'SELECT' ? i.selectedOptions[0]?.textContent : i.type == 'range' ? '' : i.value && Number(i.value).toLocaleString('en-US', { maximumFractionDigits: 3 }); return v && [text(l), v]; };
const typed = m => all('form .f', m).map(field).filter(Boolean).concat(all('input[type=range]', m).map(i => text($(`label[for="${i.id}"]`)).split(/:\s*/)));
function describe(kind, url, by) {
  const m = $('#main .fp'), h = text($('h1', m)), base = { title: h, url, by, file: 'GIFT-City-Radar-' + (location.pathname.split('/').filter(Boolean).pop() || 'page'), blocks: [] }, lab = $('form.form', m) && $('.lbH', m), art = lab ? 'tool' : $('.nwl', m) || /\/news\//.test(location.pathname) ? 'news' : $('#cmpf') ? 'compare' : 'fund';
  if (kind == 'pdf') { const b = walk(m); if (lab) b.splice(Math.max(0, b.findIndex(x => x.t == 'table')), 0, { t: 'h', x: 'What was entered' }, { t: 'table', bold: 1, rows: typed(m) }, { t: 'h', x: 'The result' }); return { ...base, art, intro: text($('.sub,.lead', m)), blocks: b }; }
  if ($('#rep')) { const r = JSON.parse($('#rep').textContent); return { ...base, art, title: r.t, sub: r.s, intro: r.i, blocks: [{ t: 'table', bold: 1, left: 1, wide: [330], head: ['Fact', 'What we found'], rows: r.r, foot: r.f }] }; }
  if ($('#cmpf')) { const g = grid($('#cmpout table')); g.head[0] = ''; g.rows = g.rows.filter(r => r.slice(1).some(x => x != 'Not available yet')); g.foot = 'Facts are from fund house papers, except where marked †. “Not available yet” means we do not have the fact. The fund page lists every source.'; return { ...base, art, title: g.head.slice(1).join(', ').replace(/, ([^,]*)$/, ' and $1'), sub: 'GIFT City funds side by side', intro: 'Facts only, with no score and no ranking. Funds that hold different things cannot be judged by cost alone.', blocks: [g] }; }
  if (art == 'news') { const l = all('.nwl > li', m).filter(seen).slice(0, 5); if (l.length) return { ...base, art, title: 'GIFT City news', sub: `Latest ${l.length} from our news page`, blocks: l.flatMap(x => [{ t: 'h', x: text($('h2', x)) }, { t: 'small', x: all('.tag', x).map(text).reverse().join('  ·  ') }, { t: 'p', x: text(x.lastElementChild) }]) };
    const p = all('article > *', m), at = p.findIndex(x => /means for you/.test(x.textContent)); return { ...base, art, sub: text($('.by', m)), intro: text($('.sub', m)), blocks: [{ t: 'h', x: 'What it means for you' }, { t: 'p', x: text(p[at + 1]) }, { t: 'small', x: 'Source: ' + text(p[p.length - 1]) }] }; }
  const res = $('dl.res', m), lad = $('.ladder', m), fund = $('#rf'), rows = typed(m).filter(r => !/^Fund, /.test(r[0])), say = text($('.verdict', m));
  return { ...base, art, intro: say, blocks: [{ t: 'b', x: 'What was entered' }, { t: 'table', bold: 1, rows }, { t: 'b', x: 'The result' }, lad ? ladder(lad) : facts(res), ...all('.srcn', m).filter(seen).map(x => ({ t: 'small', x: text(x) })), { t: 'small', x: (fund ? 'The yearly changes were typed in by the person who made this picture. They are examples, not forecasts. The exit charge is that of the fund they chose. ' : '') + 'A calculation from the figures above. Your real result will differ.' }] };
}
window.gcrReport = { make: (kind, url, by) => (kind == 'pdf' ? pdf : picture)(describe(kind, url, by)), warm: () => Promise.all([fonts(), script('qrcode.js'), image('logo.svg')]) };
})();
