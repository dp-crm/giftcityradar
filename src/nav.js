// NAV history: joins the saved history to the plans, and draws the NAV part of every fund page.
// We print the NAVs as published. No return is worked out here, because returns stay off the site for now.
const MIN = 10; // days of NAV before we draw a line
module.exports = c => {
  const { esc, dayS, acc, trust, history, classes, M } = c;
  const time = d => Date.parse(d) / 864e5, mon = d => M[d.slice(5, 7) - 1].slice(0, 3);
  // The history can be a day ahead of the sheet, so the newest NAV wins.
  // Classes that have a NAV but are not in the scheme list yet go to f.more, by their name in the NAV sheet.
  const join = f => { f.more = Object.keys(classes).filter(n => n.startsWith(f.name + ' - ')).map(n => { const h = classes[n].navs, z = h[h.length - 1]; return { plan: n.slice(f.name.length + 3).replace(/^Class /, '').replace(/ - Class /, ', ').replace(' (Accredited)', ''), hist: h, nav: z[1], navDate: z[0], navSource: classes[n].source }; });
    for (const p of f.plans || []) { const h = p.hist = history[p.id] || [], z = h[h.length - 1]; if (z && (!p.navDate || z[0] > p.navDate)) { p.navDate = z[0]; p.nav = z[1]; } } };
  const main = plans => [...plans].filter(p => p.hist.length >= MIN).sort((a, b) => b.hist.length - a.hist.length || (b.plan == 'Direct') - (a.plan == 'Direct'))[0];
  const nice = (lo, hi) => { const raw = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(x => x * e).find(x => x >= raw); return s; };
  const plot = (h, name) => {
    const W = 640, H = 260, v = h.map(x => x[1]), t = h.map(x => time(x[0])), a = Math.min(...v), b = Math.max(...v), step = nice(a, b), lo = a - (b - a) * .08, hi = b + (b - a) * .08, t0 = t[0], t1 = t[t.length - 1];
    const X = d => +((d - t0) / (t1 - t0) * W).toFixed(1), Y = y => +(H - (y - lo) / (hi - lo) * H).toFixed(1), dec = step < .1 ? 2 : step < 1 ? 1 : 0, ticks = [];
    for (let y = Math.ceil(lo / step) * step; y <= hi; y += step) ticks.push(y);
    let xs = h.filter(([d], i) => i && h[i - 1][0].slice(0, 7) != d.slice(0, 7)).map(x => x[0]), long = xs.length > 1;
    if (long) { const k = Math.ceil(xs.length / (t1 - t0 > 365 ? 4 : 5)); xs = xs.filter((_, i) => i % k == 0); } else xs = [h[0][0], h[Math.floor(h.length / 2)][0]];
    xs = xs.filter(d => X(time(d)) < W * (t1 - t0 > 365 ? .85 : .92));
    return `<div class="plot navp" tabindex="0" data-lo="${lo}" data-hi="${hi}" data-t="${t0}" data-v="${h.map((x, i) => t[i] - t0 + ',' + x[1]).join(' ')}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="NAV of ${esc(name)} in US dollars. It was ${v[0].toFixed(4)} on ${dayS(h[0][0])} and ${v[v.length - 1].toFixed(4)} on ${dayS(h[h.length - 1][0])}. The lowest was ${a.toFixed(4)} and the highest ${b.toFixed(4)}.">${ticks.map(y => `<path d="M0 ${Y(y)}H${W}" class="gl"/>`).join('')}<path fill="none" class="ln" stroke-width="2" stroke-linejoin="round" d="M${h.map((x, i) => X(t[i]) + ' ' + Y(x[1])).join('L')}"/></svg><i class="pt"></i>${ticks.map(y => `<span class="y" style="top:${(Y(y) / H * 100).toFixed(1)}%">${y.toFixed(dec)}</span>`).join('')}${xs.map(d => `<span class="x" style="left:${(X(time(d)) / W * 100).toFixed(1)}%">${long ? mon(d) + (t1 - t0 > 365 ? ' ’' + d.slice(2, 4) : d.slice(5, 7) == '01' ? ' ' + d.slice(0, 4) : '') : +d.slice(8) + ' ' + mon(d)}</span>`).join('')}</div>`;
  };
  // plans: those with a NAV. label: the name of a plan. extra: a closing sentence.
  const box = (plans, label, th, extra) => {
    const m = main(plans); let out = `<table class="plain r nt"><thead><tr><th scope="col">${th}</th><th scope="col">NAV, USD</th><th scope="col">Date</th></tr></thead><tbody>${plans.map(p => `<tr><th scope="row">${label(p)}</th><td>${p.nav.toFixed(4)}</td><td>${dayS(p.navDate)}</td></tr>`).join('')}</tbody></table>`;
    // Too few days for a line, but more than one or two: show them all, one column for each day
    const dec = d => Math.max(2, ...plans.map(p => String((p.hist.find(x => x[0] == d) || [])[1] || '').split('.')[1]?.length || 0));
    const few = m ? [] : [...new Set(plans.flatMap(p => p.hist.map(x => x[0])))].sort().reverse();
    if (few.length > 2 && few.length < MIN) out += `<h3>Earlier NAVs</h3><table class="plain r"><thead><tr><th scope="col">${th}</th>${few.slice(1).map(d => `<th scope="col">${dayS(d)}</th>`).join('')}</tr></thead><tbody>${plans.map(p => `<tr><th scope="row">${label(p)}</th>${few.slice(1).map(d => { const x = p.hist.find(x => x[0] == d); return `<td>${x ? x[1].toFixed(dec(d)) : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    if (m) {
      const h = m.hist, cols = plans.filter(p => p.hist.length >= MIN), ends = [...new Set(h.map(x => x[0].slice(0, 7)))].map(k => { const l = h.filter(x => x[0].startsWith(k)); return l[l.length - 1][0]; }).reverse(), at = (p, d) => (p.hist.find(x => x[0] == d) || [])[1];
      out += `<h3>NAV since ${dayS(h[0][0])}</h3><figure class="navf">${plot(h, label(m))}<figcaption class="navr" aria-live="polite"><span>${th == 'Class' ? 'Class ' : ''}${label(m)}, <span class="nd">${dayS(m.hist[h.length - 1][0])}</span></span> <b class="nv">${h[h.length - 1][1].toFixed(4)}</b></figcaption></figure><p class="note">${h.length} days of NAV, as the fund house published them. The scale does not start at zero, so small moves look large.${h[0][0] < '2025-01-10' ? ' Our record starts in January 2025. The fund is older.' : ''}${/long-term/.test(m.navBasis || '') ? ' The fund prints two redemption NAVs. This is the long-term one.' : ''}</p>
${ends.length > 1 ? `<table class="plain r${cols.length > 3 ? '' : ' nt'}"><thead><tr><th scope="col">Month’s last NAV</th>${cols.map(p => `<th scope="col">${label(p)}</th>`).join('')}</tr></thead><tbody>${ends.map(d => `<tr><th scope="row">${dayS(d)}</th>${cols.map(p => `<td>${at(p, d) ? at(p, d).toFixed(4) : d < p.hist[0][0] ? '<span class="no" title="No NAV listed yet">–</span>' : '<span class="no">Not available yet</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table>${cols.some(p => ends.some(d => d < p.hist[0][0])) ? '<p class="note">A dash means that the fund house lists no NAV that early for it.</p>' : ''}` : ''}`;
    }
    const last = plans.map(p => p.navDate).sort().pop();
    return acc(m ? 'NAV and its history' : 'Latest NAV', dayS(last), `<p class="srcn" data-nav="${last}" hidden><span><b></b> The fund house may have published a newer one. Check its own page before you use this figure.</span></p>${out}<p class="note">${m ? 'A short past does not tell you what comes next.' : few.length > 2 ? 'A few days’ values are not a track record.' : 'One day’s value is not a track record.'}${extra ? ' ' + extra : ''}</p>`);
  };
  const all = f => [...(f.plans || []).filter(p => p.nav), ...(f.more || [])];
  return { join, box, all, has: f => all(f).some(p => p.hist.length >= MIN) };
};
