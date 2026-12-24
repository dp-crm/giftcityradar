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

function start() {
  // Home: the two buttons mark the matching column
  for (const a of all('.hero [data-who]')) a.addEventListener('click', () => { all('.cmp')[0].dataset.who = a.dataset.who; });

  if ($('hometool')) {
    const V = read('usd'), n = V.length - 1, plot = $('hc'), show = () => {
      const i = +$('day').value, c = (V[n][1] / V[i][1] - 1) * 100, d = date(V[i][0]);
      dot(plot, plot.querySelector('.pt'), i, V); $('d1').textContent = d; $('r1').textContent = inr(V[i][1] * 1e4); $('day').setAttribute('aria-valuetext', d);
      $('saying').textContent = i == n ? 'This is the latest rate in our list.' : `The rupee value ${c < 0 ? 'fell' : 'rose'} by ${Math.abs(c).toFixed(1)}% between these two days.`;
    };
    $('day').addEventListener('input', show); show();
  }

  if ($('fundfilter')) {
    const rows = all('#fundlist tbody tr');
    on($('fundfilter'), () => {
      const q = $('q').value.trim().toLowerCase(), who = $('live').value, kind = $('kind').value, max = +$('min').value; let n = 0;
      for (const r of rows) {
        const ok = (!q || r.cells[0].textContent.toLowerCase().includes(q)) && (!who || r.dataset[who] == 'Yes') && (!kind || r.dataset.type == kind) && (!max || (+r.dataset.min && +r.dataset.min <= max));
        r.hidden = !ok; n += ok;
      }
      $('fundcount').textContent = n + (n == 1 ? ' fund' : ' funds') + (who ? ', only where the fund house says you can invest' : ''); $('nofund').hidden = n > 0; $('fundlist').hidden = !n;
    });
  }

  if ($('fdlist')) {
    const body = $('fdlist').tBodies[0], first = [...body.rows], show = () => {
      const t = $('term').value;
      all('#fdlist [data-t]').forEach(c => c.classList.toggle('on', c.dataset.t == t));
      const v = r => +r.querySelector(`[data-t="${t}"]`).dataset.v;
      body.append(...($('order').value == 'hi' ? [...first].sort((a, b) => v(b) - v(a)) : first));
    };
    $('term').addEventListener('change', show); $('order').addEventListener('change', show); show();
  }

  if ($('calc')) {
    const B = read('banks'), fill = () => { const r = B[$('bank').value].r[{ 1: 5, 2: 6 }[$('yrs').value] ?? 7]; $('g').value = r.length ? Math.min(...r).toFixed(2) : '';
      $('g-h').textContent = r.length > 1 ? `The bank’s sheet says ${r.map(x => x.toFixed(2)).join(' to ')}` : r.length ? 'Filled from the bank’s sheet' : 'This bank lists no rate for this term'; };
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
    const fill = () => { $('ls').innerHTML = plans[$('lw').value].map((p, i) => `<option value="${i}">${p[0]}</option>`).join(''); };
    $('lw').addEventListener('change', fill); fill();
    const final = (a, r, m) => m <= 12 ? a * (1 + r / 100 * m / 12) : a * grow(r, m / 12, 2);
    on($('lad').querySelector('form'), () => {
      const a = val('la', 1), months = plans[$('lw').value][$('ls').value || 0][1], b = B[$('lb').value];
      if (!(a > 0)) { $('ladout').innerHTML = ''; $('ladsay').textContent = 'Type an amount to see the ladder.'; return; }
      const part = a / months.length, last = months[months.length - 1], rs = months.map(m => b.r[slot(m)].length ? Math.min(...b.r[slot(m)]) : NaN);
      const now = new Date(), when = m => new Date(Date.UTC(now.getFullYear(), now.getMonth() + m, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      $('ladout').innerHTML = months.map((m, i) => `<li style="--p:${m / last * 96}%"><p><b>${term(m)}</b><b class="num">${isNaN(rs[i]) ? 'No rate' : usd(final(part, rs[i], m))}</b></p><i></i><p><span>Free in ${when(m)}</span><span>${isNaN(rs[i]) ? 'This bank lists none' : rs[i].toFixed(2) + '% on ' + usd(part)}</span></p></li>`).join('');
      if (rs.some(isNaN)) { $('ladsay').textContent = `${b.b} has no published rate for one of these terms. Choose another bank or a shorter ladder.`; return; }
      const got = months.reduce((s, m, i) => s + final(part, rs[i], m) - part, 0);
      $('ladsay').textContent = `The first ${usd(part)} becomes free after ${term(months[0])}. The ladder earns ${usd(got)} by the end if you spend each part when it matures. Keeping it all for ${term(last)} would earn ${usd(final(a, rs[rs.length - 1], last) - a)}.`;
    });
  }
}
document.querySelector('.menu div').addEventListener('click', () => { document.querySelector('.menu').open = false; });
document.addEventListener('keydown', e => { if (e.key == 'Escape') document.querySelector('.menu').open = false; });
start(); window.startPage = start;
}
