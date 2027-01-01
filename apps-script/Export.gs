/**
 * GIFT City Radar: gives the website the approved columns of the private sheets.
 *
 * Paste this into the "Gift city Scheme" sheet: Extensions > Apps Script.
 * Project Settings > Script Properties: add NAV_SHEET_ID (the ID of the NAV history sheet)
 * and NEWS_SHEET_ID (the ID of the "Gift city news" sheet).
 * Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *
 * Only what buildExport() returns can be read through the web address. Remarks,
 * contact names, emails, phone numbers and sheet IDs never leave the sheet. An AIF is sent only when
 * column "IFSCA registration no." has its number, and its terms only when they came from the fund house,
 * a bank or a distributor's own papers.
 */
function doGet() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var read = function (b, name) {
    var s = b.getSheetByName(name);
    return s ? s.getDataRange().getDisplayValues() : [];
  };
  var navId = PropertiesService.getScriptProperties().getProperty('NAV_SHEET_ID');
  var nav = [];
  if (navId) {
    // One tab per month, such as "Dec 2026". The last two are enough for the latest NAV.
    SpreadsheetApp.openById(navId).getSheets()
      .filter(function (s) { return /^[A-Z][a-z]{2} \d{4}$/.test(s.getName()); })
      .sort(function (a, b) { return new Date('1 ' + b.getName()) - new Date('1 ' + a.getName()); })
      .slice(0, 2)
      .forEach(function (s) { nav = nav.concat(s.getDataRange().getDisplayValues()); });
  }
  var newsId = PropertiesService.getScriptProperties().getProperty('NEWS_SHEET_ID');
  var newsBook = newsId ? SpreadsheetApp.openById(newsId) : null;
  var out = buildExport({
    news: newsBook ? read(newsBook, 'News') : [],
    market: newsBook ? read(newsBook, 'Market numbers') : [],
    schemes: read(book, 'Investment Schemes'),
    banks: read(book, 'Banking products'),
    entities: read(book, 'Fund Management Entities'),
    insurance: read(book, 'Insurance Products'),
    usd: read(book, 'US Dollar rate'),
    nav: nav
  });
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Turns raw tab values into the public data. Tested by scripts/test-export.js, so keep it free of Google calls. */
function buildExport(tabs) {
  // Reads columns by heading, so moving a column in the sheet does not break the site.
  var rows = function (values, wanted) {
    if (!values || !values.length) throw new Error('A tab is missing or empty');
    var head = values[0].map(function (h) { return String(h).toLowerCase(); });
    var at = {};
    Object.keys(wanted).forEach(function (key) {
      at[key] = head.findIndex(function (h) { return h.indexOf(wanted[key].toLowerCase()) === 0; });
      if (at[key] < 0) throw new Error('Column not found: ' + wanted[key]);
    });
    return values.slice(1).map(function (r) {
      var o = {};
      Object.keys(at).forEach(function (key) { o[key] = String(r[at[key]] == null ? '' : r[at[key]]).trim(); });
      return o;
    });
  };
  // Working notes in brackets, such as "(verify)", stay in the sheet.
  var tidy = function (s) {
    s = s.replace(/\s*\((?=[^)]*(per |verify|check PPM|FAQ|not stated|latest shown|NFO|every business))[^)]*\)/gi, '').trim();
    return /^not stated/i.test(s) ? '' : s;
  };
  var link = function (s) { var m = /https:\/\/[^\s|]+/.exec(s); return m ? m[0] : ''; };
  var months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  var iso = function (s) {
    var m = /(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})/.exec(s);
    if (m) return m[3] + '-' + ('0' + months[m[2].toLowerCase()]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = /\d{4}-\d{2}-\d{2}/.exec(s);
    return m ? m[0] : '';
  };

  // Retail funds only, one entry per fund with its plans inside.
  var funds = [], byName = {}, planOf = {};
  rows(tabs.schemes, {
    name: 'Scheme name', house: 'Fund House', currency: 'Currency', type: 'Type', nri: 'NRI/OCI', resident: 'Residents allowed',
    min: 'Minimum investment', structure: 'Structure', tax: 'Taxation', site: 'Website link', cost: 'Expense Ratio',
    source: 'Source / Last verified', exit: 'Exit load', lock: 'Lock-in', redeem: 'Redemption frequency', id: 'Scheme ID'
  }).forEach(function (r) {
    if (r.structure !== 'Retail' || !r.name) return;
    var plan = /direct/i.test(r.name.split(' - ').pop()) ? 'Direct' : /regular|distributor/i.test(r.name.split(' - ').pop()) ? 'Regular' : '';
    var name = plan ? r.name.replace(/ - [^-]*$/, '') : r.name;
    var f = byName[name];
    if (!f) {
      f = byName[name] = { name: name, house: r.house.replace(/ \((IFSC|GIFT City|GIFT IFSC|PPFAS GIFT)\)$/, ''), currency: '', type: '', nri: '', resident: '',
        min: 0, minText: '', tax: '', site: '', exit: '', lock: '', redeem: '', source: '', checked: '', plans: [] };
      funds.push(f);
    }
    var put = function (key, value) { if (value && !f[key]) f[key] = value; };
    put('currency', r.currency); put('type', r.type); put('nri', r.nri); put('resident', r.resident);
    put('minText', tidy(r.min)); put('tax', tidy(r.tax)); put('site', link(r.site));
    put('exit', tidy(r.exit)); put('lock', tidy(r.lock)); put('redeem', tidy(r.redeem)); put('source', link(r.source));
    var m = /USD ([\d,]+)/.exec(r.min);
    if (m && !f.min) f.min = Number(m[1].replace(/,/g, ''));
    var seen = iso(r.source.split(/checked/i).pop());
    if (seen > f.checked) f.checked = seen;
    var p = { plan: plan, cost: tidy(r.cost), id: r.id };
    f.plans.push(p);
    if (r.id) planOf[r.id] = p;
  });

  // Latest NAV of each retail plan.
  if (tabs.nav && tabs.nav.length) {
    rows(tabs.nav, { date: 'Date', nav: 'NAV', source: 'Source link', basis: 'NAV basis', id: 'Scheme ID' }).forEach(function (r) {
      var p = planOf[r.id], day = iso(r.date), value = Number(r.nav);
      if (p && day && value > 0 && (!p.navDate || day > p.navDate)) { p.nav = value; p.navDate = day; p.navBasis = r.basis; p.navSource = link(r.source); }
    });
  }

  // AIFs: one entry per IFSCA registration number, with its share classes inside. Name, category and date come from the directory.
  var directory = {};
  rows(tabs.entities, { kind: 'Sub Category', reg: 'Registration', date: 'Date of Registration' }).forEach(function (r) {
    if (/AIF/.test(r.reg)) directory[r.reg.replace(/\u2011/g, '-')] = r;
  });
  var aifs = [], byReg = {}, classOf = {};
  var hasReg = String(tabs.schemes[0]).toLowerCase().indexOf('ifsca registration no') >= 0;
  if (hasReg) rows(tabs.schemes, {
    name: 'Scheme name', house: 'Fund House', currency: 'Currency', type: 'Type', nri: 'NRI/OCI', resident: 'Residents allowed',
    min: 'Minimum investment', structure: 'Structure', tax: 'Taxation', cost: 'Expense Ratio', source: 'Source / Last verified', exit: 'Exit load',
    lock: 'Lock-in', redeem: 'Redemption frequency', remarks: 'Remarks', id: 'Scheme ID', reg: 'IFSCA registration no'
  }).forEach(function (r) {
    r.reg = r.reg.replace(/\u2011/g, '-');
    var entry = directory[r.reg];
    if (r.structure !== 'AIF' || !r.name || !entry) return;
    var cut = / - ((?:Class|Direct|Regular|Strategic).*)$/.exec(r.name), f = byReg[r.reg];
    if (!f) {
      var number = /AIF([123])/.exec(r.reg);
      f = byReg[r.reg] = { name: cut ? r.name.slice(0, cut.index) : r.name, reg: r.reg, date: iso(entry.date),
        kind: /Angel/i.test(entry.kind) ? 'Angel' : (/Category (I+)\b/.exec(entry.kind) || [])[1] || (number ? ['I', 'II', 'III'][number[1] - 1] : '') };
      // Terms copied from third-party lists, or a manager guessed from the fund's name, stay in the sheet.
      if (!/third-party (list|aggregator|altport)|IFSCA directory|not published on page/i.test(r.remarks)) {
        f.house = r.house.replace(/ \((IFSC|GIFT City|GIFT IFSC|IFSC Branch)\)$/i, '').replace(/ \(IFSC Branch\)$/i, '');
        f.currency = r.currency; f.type = r.type; f.nri = r.nri; f.resident = r.resident; f.min = 0; f.tax = tidy(r.tax); f.exit = ''; f.lock = tidy(r.lock); f.redeem = tidy(r.redeem);
        f.source = link(r.source); f.checked = ''; f.plans = [];
      }
      aifs.push(f);
    }
    if (!f.plans) return;
    var m = /USD ([\d,]+)/.exec(r.min), least = m ? Number(m[1].replace(/,/g, '')) : 0, seen = iso(r.source.split(/checked/i).pop());
    var p = { plan: cut ? cut[1].replace(/^Class /, '') : '', min: least, minText: tidy(r.min), cost: tidy(r.cost), exit: tidy(r.exit), id: r.id };
    if (least && least < 150000 && /accredited/i.test(r.min + r.name)) p.accredited = true;
    // IFSCA sets USD 150,000 for everyone who is not an accredited investor, so smaller classes do not set the fund's minimum.
    if (least >= 150000 && (!f.min || least < f.min)) f.min = least;
    if (seen > f.checked) f.checked = seen;
    if (p.exit && !f.exit) f.exit = p.exit;
    f.plans.push(p);
    if (r.id) classOf[r.id] = p;
  });
  if (tabs.nav && tabs.nav.length) {
    rows(tabs.nav, { date: 'Date', nav: 'NAV', source: 'Source link', id: 'Scheme ID' }).forEach(function (r) {
      var p = classOf[r.id], day = iso(r.date), value = Number(r.nav);
      if (p && day && value > 0 && (!p.navDate || day > p.navDate)) { p.nav = value; p.navDate = day; p.navSource = link(r.source); }
    });
  }
  // Every NAV of the months read above, so that a day written late still reaches the history: { 'GC-0001': [['2026-12-01', 10.5], ...] }
  var navs = {};
  if (tabs.nav && tabs.nav.length) {
    rows(tabs.nav, { date: 'Date', nav: 'NAV', id: 'Scheme ID' }).forEach(function (r) {
      var day = iso(r.date), value = Number(r.nav);
      if ((planOf[r.id] || classOf[r.id]) && day && value > 0) (navs[r.id] = navs[r.id] || []).push([day, value]);
    });
  }
  // Classes that have a NAV but no Scheme ID yet, by their exact name in the NAV sheet: 'Fund name - Class'. A name that does not
  // begin with a published fund's name stays in the sheet. So do HDFC's NAVs, whose website allows
  // personal use only.
  var classes = {}, known = funds.concat(aifs.filter(function (f) { return f.plans; })).map(function (f) { return f.name + ' - '; });
  if (tabs.nav && tabs.nav.length) {
    rows(tabs.nav, { name: 'Scheme name', date: 'Date', nav: 'NAV', source: 'Source link', id: 'Scheme ID' }).forEach(function (r) {
      var day = iso(r.date), value = Number(r.nav);
      if (r.id || !day || !(value > 0) || /^HDFC/i.test(r.name) || !known.some(function (k) { return r.name.indexOf(k) === 0; })) return;
      var c = classes[r.name] = classes[r.name] || { source: link(r.source), navs: [] };
      if (/factsheet/i.test(c.source)) c.source = link(r.source) || c.source;
      c.navs.push([day, value]);
    });
  }
  // The index each plan is compared with, and whose index it is. Rows marked probable, internal or not confirmed stay in the
  // sheet. The note in the source column never leaves it, only the link.
  var benchmarks = {};
  if (String(tabs.schemes[0]).toLowerCase().indexOf('benchmark index') >= 0) {
    rows(tabs.schemes, { id: 'Scheme ID', index: 'Benchmark index', source: 'Benchmark source' }).forEach(function (r) {
      var of = (/^(fund's own|underlying fund|master fund)/i.exec(r.source) || [''])[0].toLowerCase().split(' ')[0];
      if (!(planOf[r.id] || classOf[r.id]) || !r.index || !of || /^not (stated|confirmed)/i.test(r.index) || /internal|probable|to confirm|not confirmed|likely/i.test(r.source)) return;
      var m = /^(.*?)\s*\(secondary: (.*)\)$/.exec(r.index), u = /https:\/\/(?:[^|]+?\.pdf|[^\s|]+)/i.exec(r.source);
      benchmarks[r.id] = { index: m ? m[1] : r.index, second: m ? m[2] : '', of: of === "fund's" ? (/no formal benchmark/i.test(r.source) ? 'informal' : 'own') : of, source: u ? u[0].replace(/ /g, '%20') : '' };
    });
  }
  aifs.sort(function (a, b) { return a.date === b.date ? (a.name < b.name ? -1 : 1) : a.date < b.date ? 1 : -1; });

  // Deposit rates only where the figures came from the bank itself.
  var banks = rows(tabs.banks, {
    bank: 'Bank', t0: '7 days', t1: '1 to <3', t2: '3 to <6', t3: '6 to <9', t4: '9 to <12', t5: '1 to <2', t6: '2 to <3', t7: '3 to 5',
    asOn: 'Rates as on', source: 'Source address (bank', kind: 'Source type'
  }).filter(function (r) { return r.bank; });
  var rated = banks.filter(function (r) { return r.t0 || r.t2 || r.t5; });
  var deposits = rated.filter(function (r) { return /^bank's own/i.test(r.kind); }).map(function (r) {
    return { bank: r.bank, asOn: /not stated/i.test(r.asOn) ? '' : iso(r.asOn), read: /read/i.test(r.asOn) ? iso(r.asOn) : '', source: link(r.source),
      rates: [r.t0, r.t1, r.t2, r.t3, r.t4, r.t5, r.t6, r.t7].map(function (x) {
        return x ? x.split('-').map(Number).filter(function (n) { return n > 0; }) : [];
      }) };
  }).sort(function (a, b) { return a.bank < b.bank ? -1 : 1; });

  var usd = rows(tabs.usd, { d: 'Date', v: 'USD/INR' }).map(function (r) { return [iso(r.d), Number(r.v)]; })
    .filter(function (r) { return r[0] && r[1] > 0; });

  var insurers = {}, plans = 0;
  rows(tabs.insurance, { name: 'Insurance scheme', house: 'Company' }).forEach(function (r) {
    if (r.house) insurers[r.house] = 1;
    if (r.name && !/^no gift city/i.test(r.name)) plans++;
  });
  // Fund managers: name, category, registration number, date and website only. The directory files one fund under managers, so AIF numbers are left out.
  var entities = rows(tabs.entities, { name: 'Entity Name', kind: 'Sub Category', reg: 'Registration', date: 'Date of Registration', site: 'Website' });
  var web = function (s) { var m = /https?:\/\/[^\s|@]+/.exec(s); return m ? m[0] : ''; };
  var same = function (s) { return s.toLowerCase().replace(/ifsc branch|[^a-z0-9]/g, ''); };
  var pms = {};
  entities.forEach(function (r) { if (/Portfolio/.test(r.kind)) { pms[same(r.name)] = 1; pms[r.reg] = 1; } });
  var managers = entities.filter(function (r) { return r.name && /FME/.test(r.kind) && !/\/AIF/.test(r.reg); }).map(function (r) {
    return { name: r.name, kind: /Authorised/.test(r.kind) ? 'Authorised' : /Non-Retail/i.test(r.kind) ? 'Non-retail' : 'Retail', reg: r.reg.replace(/\u2011/g, '-'), date: iso(r.date), pms: !!(pms[same(r.name)] || pms[r.reg]), site: web(r.site) };
  }).sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });

  // News and quarterly numbers, from the "Gift city news" sheet. Only rows marked Publish leave the sheet.
  var news = !tabs.news || !tabs.news.length ? [] : rows(tabs.news, {
    date: 'Date', headline: 'Headline', slug: 'Page address', category: 'Category', summary: 'Summary', details: 'Details', you: 'What it means',
    who: 'Who it is for', sourceName: 'Source name', source: 'Source link', related: 'Read next', status: 'Status', added: 'Added on'
  }).filter(function (r) { return /^publish$/i.test(r.status) && r.headline; }).map(function (r) {
    return { date: iso(r.date), slug: r.slug, category: r.category, headline: r.headline, summary: r.summary, details: r.details.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(String),
      you: r.you, who: r.who, sourceName: r.sourceName, source: link(r.source), related: r.related.split(',').map(function (p) { return p.trim(); }).filter(String), added: iso(r.added) };
  });
  var figure = function (s) { s = s.replace(/,/g, ''); return s && !isNaN(s) ? Number(s) : null; };
  var market = !tabs.market || !tabs.market.length ? [] : rows(tabs.market, {
    asOn: 'As on', bank: 'Bank assets', nonRetail: 'Non-retail', retail: 'Retail funds', managers: 'Fund managers', schemes: 'Funds and schemes', investors: 'Fund investors', source: 'Source link'
  }).filter(function (r) { return iso(r.asOn) && figure(r.bank); }).map(function (r) {
    return { asOn: iso(r.asOn), bank: figure(r.bank), nonRetail: figure(r.nonRetail), retail: figure(r.retail), managers: figure(r.managers), schemes: figure(r.schemes), investors: figure(r.investors), source: link(r.source) };
  }).sort(function (a, b) { return a.asOn < b.asOn ? -1 : 1; });

  return {
    made: new Date().toISOString().slice(0, 10),
    counts: { managers: managers.length, retailFunds: funds.length, aifs: aifs.length, banks: banks.filter(function (r) { return !/Securities/.test(r.bank); }).length, banksWithRates: rated.length, insurers: Object.keys(insurers).length, insurancePlans: plans },
    funds: funds, aifs: aifs, deposits: deposits, usd: usd, managers: managers, news: news, market: market, navs: navs, classes: classes, benchmarks: benchmarks
  };
}

if (typeof module !== 'undefined') module.exports = { buildExport: buildExport };
