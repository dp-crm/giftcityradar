/**
 * GIFT City Radar: daily NAVs of the Indian mutual funds that GIFT City funds invest in.
 *
 * Add this as another file (MasterNav) in the same Apps Script project as Export.gs and Returns.gs.
 * Script Properties: NAV_SHEET_ID (already there). Nothing new to add.
 * Run setUpMasterNav once. After that it runs every day at about 4 AM India time.
 *
 * Tabs used in the NAV history sheet:
 *   Master fund list  which GIFT City fund invests in which mutual fund. Edited by hand. Only rows with Fetch NAV = Yes are used.
 *   Master fund NAV   one row for each fund, plan and date. Regular and Direct are separate rows.
 *   GIFT vs master    every GIFT City class against every plan of its master fund. Rebuilt on every run.
 *   Fetch Log         one line for each run.
 * These figures stay in the sheet. The website does not show them.
 */
var MASTER_NAV = {
  latest: 'https://portal.amfiindia.com/spages/NAVAll.txt',
  history: 'https://portal.amfiindia.com/DownloadNAVHistoryReport_Po.aspx?frmdt=FROM&todt=TO',
  from: '01-Jan-2025', // same start as the GIFT City fund NAVs. The dollar value stays empty until the 'US Dollar rate' tab has a rate for the day
  width: 17
};

function setUpMasterNav() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'updateMasterNavs') ScriptApp.deleteTrigger(t); });
  updateMasterNavs();
  ScriptApp.newTrigger('updateMasterNavs').timeBased().everyDays(1).atHour(4).nearMinute(0).inTimezone('Asia/Kolkata').create();
}

/** The daily job. Also fills any days that were missed since the last run. */
function updateMasterNavs() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('NAV_SHEET_ID'));
  try {
    var list = masterList(masterTab(book, 'Master fund list').getDataRange().getDisplayValues());
    var navTab = masterTab(book, 'Master fund NAV');
    var stored = navTab.getDataRange().getDisplayValues();
    var feed = parseAmfi(amfiText(MASTER_NAV.latest));
    missedDays(stored, feed, list).forEach(function (day) {
      feed = parseAmfi(amfiText(historyLink(day, day))).concat(feed);
    });
    var result = mergeMasterNavs(stored, feed, list, masterRates(), masterToday());
    saveMasterNavs(navTab, result);
    compareTab(book, result.rows, list);
    masterLog(book, result.problems.length ? 'Check' : 'OK', result.newest, result.added + ' NAVs added, ' + result.changed + ' corrected.' +
      (result.problems.length ? ' Please check: ' + result.problems.join('; ') : ''));
  } catch (e) {
    masterLog(book, 'Error', '', String(e.message || e));
    throw e; // so that Google also emails the owner of the script
  } finally {
    lock.releaseLock();
  }
}

/**
 * Reads every NAV from MASTER_NAV.from again from AMFI, a week at a time: adds what is missing and checks what is there.
 * Run it once after setting up, and again after a new mutual fund is added to the list.
 * It stops after about four minutes. Run it again until the log says it is finished.
 */
function backfillMasterNavs() {
  var began = Date.now(), props = PropertiesService.getScriptProperties(), DAY = 864e5;
  var book = SpreadsheetApp.openById(props.getProperty('NAV_SHEET_ID'));
  var list = masterList(masterTab(book, 'Master fund list').getDataRange().getDisplayValues());
  var navTab = masterTab(book, 'Master fund NAV');
  var at = amfiDay(props.getProperty('MASTER_BACKFILL_AT') || MASTER_NAV.from), end = amfiDay(masterToday());
  var feed = [];
  while (at <= end && Date.now() - began < 240000) {
    var to = Math.min(at + 6 * DAY, end);
    feed = feed.concat(parseAmfi(amfiText(historyLink(at, to))).filter(function (r) { return list.byCode[r.code]; }));
    at = to + DAY;
  }
  var result = mergeMasterNavs(navTab.getDataRange().getDisplayValues(), feed, list, masterRates(), masterToday());
  saveMasterNavs(navTab, result);
  compareTab(book, result.rows, list);
  var done = at > end;
  if (done) props.deleteProperty('MASTER_BACKFILL_AT'); else props.setProperty('MASTER_BACKFILL_AT', showDay(at));
  masterLog(book, 'OK', result.newest, 'Older NAVs: ' + result.added + ' added. ' + (done ? 'Finished.' : 'Run backfillMasterNavs again to continue from ' + showDay(at) + '.'));
}

// ---------- Google parts ----------

function masterTab(book, name) {
  var tab = book.getSheetByName(name);
  if (!tab) throw new Error('The tab "' + name + '" is missing');
  return tab;
}

function masterToday() { return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MMM-yyyy'); }

function historyLink(from, to) { return MASTER_NAV.history.replace('FROM', showDay(from)).replace('TO', showDay(to)); }

function amfiText(url) {
  var last = '';
  for (var i = 0; i < 3; i++) {
    if (i) Utilities.sleep(20000);
    try {
      var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (r.getResponseCode() === 200) return r.getContentText();
      last = 'answer ' + r.getResponseCode();
    } catch (e) { last = e.message; }
  }
  throw new Error('AMFI could not be read (' + last + ')');
}

function masterRates() {
  var tab = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('US Dollar rate');
  return tab ? tab.getRange(1, 1, tab.getLastRow(), 2).getDisplayValues() : [];
}

function saveMasterNavs(tab, result) {
  var rows = result.rows, need = rows.length + 1;
  if (!rows.length) throw new Error('No NAVs were found, so nothing was changed');
  if (tab.getMaxRows() < need) tab.insertRowsAfter(tab.getMaxRows(), need - tab.getMaxRows());
  // Rows are only ever added or corrected, never removed. Writing starts at the first row that is different.
  var at = result.start, count = rows.length - at;
  if (!count) return;
  tab.getRange(at + 2, 1, count, MASTER_NAV.width).setValues(rows.slice(at).map(function (r) { return r.map(masterCell); }));
  [[2, 'dd-mmm-yyyy'], [6, 'dd-mmm-yyyy'], [15, 'dd-mmm-yyyy'], [3, '#,##0.0000'], [14, '0.0000'], [16, '#,##0.000000']].forEach(function (f) {
    tab.getRange(at + 2, f[0], count, 1).setNumberFormat(f[1]);
  });
}

function compareTab(book, navRows, list) {
  var gift = book.getSheets().filter(function (s) { return /^[A-Z][a-z]{2} \d{4}$/.test(s.getName()); })
    .map(function (s) { return s.getDataRange().getDisplayValues(); });
  var rows = compareWithMaster(gift, navRows, list), tab = masterTab(book, 'GIFT vs master');
  if (tab.getMaxRows() < rows.length + 1) tab.insertRowsAfter(tab.getMaxRows(), rows.length + 1 - tab.getMaxRows());
  tab.getRange(2, 1, tab.getMaxRows() - 1, 15).clearContent();
  if (!rows.length) return;
  tab.getRange(2, 1, rows.length, 15).setValues(rows.map(function (r) { return r.map(masterCell); }));
  tab.getRange(2, 8, rows.length, 2).setNumberFormat('dd-mmm-yyyy');
  tab.getRange(2, 10, rows.length, 2).setNumberFormat('#,##0.0000');
  tab.getRange(2, 12, rows.length, 4).setNumberFormat('0.00%');
}

function masterLog(book, status, seen, note) {
  var tab = book.getSheetByName('Fetch Log');
  if (tab) tab.appendRow([Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MMM-yyyy HH:mm'), 'Master fund NAVs (AMFI)', status, seen, MASTER_NAV.latest, note]);
}

// ---------- The logic. Free of Google calls, so scripts/test-master-nav.js can check it. ----------

var MASTER_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Reads 24-Dec-2026 or 2026-12-24 as a day. NaN when it is not a date. */
function amfiDay(s) {
  s = String(s).trim();
  var m = /^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})$/.exec(s), i = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (i) return Date.UTC(+i[1], i[2] - 1, +i[3]);
  var month = m ? MASTER_MONTHS.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase()) : -1;
  return month < 0 ? NaN : Date.UTC(+m[3], month, +m[1]);
}

function showDay(t) { var d = new Date(t); return ('0' + d.getUTCDate()).slice(-2) + '-' + MASTER_MONTHS[d.getUTCMonth()] + '-' + d.getUTCFullYear(); }

function masterNumber(s) { s = String(s).replace(/,/g, '').trim(); return s && !isNaN(s) ? Number(s) : NaN; }

/** Dates go into the sheet as Google's own day numbers, so no time zone can shift them. */
function masterCell(v) {
  var t = typeof v === 'string' && /^\d{2}-[A-Z][a-z]{2}-\d{4}$/.test(v) ? amfiDay(v) : NaN;
  return isNaN(t) ? v : t / 864e5 + 25569;
}

function masterCol(head, name) {
  var at = head.findIndex(function (h) { return String(h).toLowerCase().indexOf(name.toLowerCase()) === 0; });
  if (at < 0) throw new Error('Column not found: ' + name);
  return at;
}

/** Reads AMFI's daily file and its history report. Their columns are in a different order, so they are found by heading. */
function parseAmfi(text) {
  var lines = String(text).split(/\r?\n/), at = null, out = [];
  lines.forEach(function (line) {
    var c = line.split(';').map(function (x) { return x.trim(); });
    if (/^Scheme Code$/i.test(c[0])) {
      var find = function (re) { return c.findIndex(function (h) { return re.test(h); }); };
      at = { name: find(/^(Scheme|NAV) Name/i), plan: find(/^Plan$/i), option: find(/^Option$/i), isin: find(/ISIN Growth/i), nav: find(/^Net Asset Value/i), date: find(/^Date$/i), n: c.length };
      if (at.name < 0 || at.nav < 0 || at.date < 0) throw new Error('AMFI has changed its file layout: ' + line);
      return;
    }
    if (!at || c.length !== at.n || !/^\d+$/.test(c[0])) return;
    var nav = masterNumber(c[at.nav]), day = amfiDay(c[at.date]);
    if (!(nav > 0) || isNaN(day)) return; // N.A.
    out.push({ code: c[0], name: c[at.name].replace(/\s+/g, ' '), plan: at.plan < 0 ? '' : c[at.plan], option: at.option < 0 ? '' : c[at.option], isin: at.isin < 0 ? '' : c[at.isin].replace(/^-$/, ''), nav: nav, day: day });
  });
  if (!at) throw new Error('AMFI did not send a NAV file');
  return out;
}

/** The hand-kept list, as links (GIFT fund to mutual fund) and as one entry for each AMFI code. */
function masterList(values) {
  var h = values[0], col = {
    gift: masterCol(h, 'GIFT City fund'), how: masterCol(h, 'How it invests'), fund: masterCol(h, 'Master mutual fund'), house: masterCol(h, 'Mutual fund house'),
    regular: masterCol(h, 'AMFI code (Regular'), direct: masterCol(h, 'AMFI code (Direct'), fetch: masterCol(h, 'Fetch NAV')
  };
  var out = { links: [], byCode: {} };
  values.slice(1).forEach(function (r) {
    if (!/^yes$/i.test(String(r[col.fetch]).trim())) return;
    var regular = String(r[col.regular]).trim(), direct = String(r[col.direct]).trim();
    [[regular, direct ? 'Regular' : 'ETF (one NAV)'], [direct, 'Direct']].forEach(function (p) {
      if (!/^\d+$/.test(p[0])) return;
      out.links.push({ gift: r[col.gift].trim(), how: r[col.how], fund: r[col.fund].trim(), plan: p[1], code: p[0] });
      var e = out.byCode[p[0]] || (out.byCode[p[0]] = { fund: r[col.fund].trim(), house: r[col.house].trim(), plan: p[1], gifts: [] });
      if (e.gifts.indexOf(r[col.gift].trim()) < 0) e.gifts.push(r[col.gift].trim());
    });
  });
  return out;
}

/** Weekdays between the newest stored date and the newest AMFI date that the sheet never saw. At most ten. */
function missedDays(stored, feed, list) {
  var DAY = 864e5, have = {}, last = 0, newest = 0, out = [];
  if (stored.length < 2) return out;
  var d = masterCol(stored[0], 'Date');
  stored.slice(1).forEach(function (r) { var t = amfiDay(r[d]); if (t) { have[t] = 1; last = Math.max(last, t); } });
  feed.forEach(function (r) { if (list.byCode[r.code]) newest = Math.max(newest, r.day); });
  for (var t = last + DAY; t < newest; t += DAY) if (!have[t] && new Date(t).getUTCDay() % 6) out.push(t);
  if (out.length) out.unshift(last); // some funds publish a day late, so read the last stored day again too
  return out.slice(-10);
}

/** RBI rate for a day. On a bank holiday the previous rate is used, but only once a later rate shows that it was a holiday. */
function rateFor(rates) {
  var list = rates.map(function (r) { return [amfiDay(r[0]), masterNumber(r[1])]; }).filter(function (r) { return r[0] && r[1] > 0; }).sort(function (a, b) { return a[0] - b[0]; });
  return function (day) {
    var lo = 0, hi = list.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (list[mid][0] <= day) lo = mid + 1; else hi = mid; }
    var r = list[lo - 1];
    if (!r || day - r[0] > 6 * 864e5 || (r[0] !== day && lo === list.length)) return null;
    return r;
  };
}

/** Adds new NAVs, corrects changed ones, and fills dollar values once the RBI rate is there. */
function mergeMasterNavs(stored, feed, list, rates, today) {
  var h = stored[0], dateAt = masterCol(h, 'Date'), navAt = masterCol(h, 'NAV'), codeAt = masterCol(h, 'AMFI code');
  if (h.length < MASTER_NAV.width || dateAt !== 1 || navAt !== 2 || codeAt !== 11) throw new Error('The columns of Master fund NAV were moved');
  var rows = stored.slice(1).filter(function (r) { return r[0]; }).map(function (r) { return r.slice(0, MASTER_NAV.width); });
  var at = {}, added = 0, changed = 0, problems = [], seen = {}, told = {}, newest = 0, rate = rateFor(rates);
  rows.forEach(function (r, i) { at[r[codeAt] + '|' + amfiDay(r[dateAt])] = i; });
  var tell = function (code, text) { if (!told[code]) { told[code] = 1; problems.push(text); } };

  feed.forEach(function (f) {
    var m = list.byCode[f.code];
    if (!m) return;
    seen[f.code] = 1;
    var etf = m.plan.indexOf('ETF') === 0, plan = /direct/i.test(f.plan) ? 'Direct' : /regular/i.test(f.plan) ? 'Regular' : '';
    // A wrong code in the list must not put a Direct NAV on a Regular row, or an IDCW NAV on a Growth row.
    if (!etf && plan && plan !== m.plan) return tell(f.code, m.fund + ' ' + f.code + ' is the ' + plan + ' plan, not ' + m.plan);
    if (!etf && /idcw|dcw|dividend|bonus|payout|re-?invest/i.test(f.option)) return tell(f.code, m.fund + ' ' + f.code + ' is not the Growth option');
    newest = Math.max(newest, f.day);
    var key = f.code + '|' + f.day, i = at[key];
    if (i !== undefined) {
      if (Math.abs(masterNumber(rows[i][navAt]) - f.nav) > 0.00006) { rows[i][navAt] = f.nav; rows[i][5] = today; rows[i][15] = ''; changed++; }
      // Older rows were first loaded from a public copy of AMFI's data. Once AMFI's own file has the day, it becomes the source.
      if (rows[i][4] !== MASTER_NAV.latest) { rows[i][4] = MASTER_NAV.latest; rows[i][5] = today; rows[i][6] = etf ? 'ETF NAV' : 'Growth option'; }
      return;
    }
    at[key] = rows.length;
    rows.push([m.fund + (etf ? '' : ' - ' + m.plan + ' Plan - Growth'), showDay(f.day), f.nav, 'INR', MASTER_NAV.latest, today, etf ? 'ETF NAV' : 'Growth option', m.plan, 'Single NAV',
      m.house, 'MF-' + f.code, f.code, f.isin, '', '', '', m.gifts.join(' | ')]);
    added++;
  });

  rows.forEach(function (r) {
    var m = list.byCode[r[codeAt]], nav = masterNumber(r[navAt]), x = r[15] === '' ? rate(amfiDay(r[dateAt])) : null;
    if (x) { r[13] = x[1]; r[14] = showDay(x[0]); r[15] = Math.round(nav / x[1] * 1e6) / 1e6; }
    if (m) r[16] = m.gifts.join(' | ');
    // Text from the sheet goes back as numbers
    [2, 13, 15].forEach(function (c) { var n = masterNumber(r[c]); if (!isNaN(n)) r[c] = n; });
    r[codeAt] = Number(r[codeAt]);
  });
  if (feed.length) Object.keys(list.byCode).forEach(function (c) { if (!seen[c]) problems.push('No NAV from AMFI for ' + list.byCode[c].fund + ' ' + list.byCode[c].plan + ' ' + c); });
  rows.sort(function (a, b) { return amfiDay(a[1]) - amfiDay(b[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); });
  var same = function (a, b) { return String(a) === String(b) || (typeof a === 'number' && Math.abs(a - masterNumber(b)) < 1e-7); };
  var start = 0, old = stored.slice(1);
  while (start < rows.length && old[start] && rows[start].every(function (v, c) { return same(v, old[start][c]); })) start++;
  return { rows: rows, start: start, added: added, changed: changed, problems: problems, newest: newest ? showDay(newest) : '' };
}

/**
 * Every class of a GIFT City fund against every plan of the mutual fund it invests in.
 * The GIFT fund is in dollars and the mutual fund in rupees, so the mutual fund is also shown in dollars.
 * Changes are plain changes between the two dates, not yearly figures.
 */
function compareWithMaster(giftTabs, navRows, list) {
  var DAY = 864e5, PERIODS = [['1 Month', 1], ['3 Month', 3], ['6 Month', 6], ['1 Year', 12], ['Since first common date', 0]];
  var classes = {}, master = {}, out = [];
  var series = function (o) { o.t = Object.keys(o.navs).map(Number).sort(function (a, b) { return a - b; }); return o; };
  giftTabs.forEach(function (tab) {
    if (tab.length < 2) return;
    var h = tab[0], n = masterCol(h, 'Scheme name'), d = masterCol(h, 'Date'), v = masterCol(h, 'NAV'), cur = masterCol(h, 'Currency'), id = masterCol(h, 'Scheme ID');
    tab.slice(1).forEach(function (r) {
      var t = amfiDay(r[d]), nav = masterNumber(r[v]);
      if (!r[n] || !t || !(nav > 0) || (r[cur] && r[cur] !== 'USD')) return;
      var c = classes[r[n]] || (classes[r[n]] = { name: r[n], id: '', navs: {} });
      c.navs[t] = nav; if (r[id]) c.id = r[id];
    });
  });
  Object.keys(classes).forEach(function (k) { series(classes[k]); });
  navRows.forEach(function (r) {
    var c = String(r[11]), usd = masterNumber(r[15]);
    if (!(usd > 0)) return;
    var m = master[c] || (master[c] = { navs: {} });
    m.navs[amfiDay(r[1])] = [masterNumber(r[2]), usd];
  });
  Object.keys(master).forEach(function (k) { series(master[k]); });
  // Newest entry on or before a day, not older than a week
  var before = function (s, day) { for (var i = s.t.length - 1; i >= 0; i--) if (s.t[i] <= day) return day - s.t[i] <= 7 * DAY ? s.t[i] : 0; return 0; };
  var monthsBack = function (t, n) { var d = new Date(t), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n + 1, 0)).getUTCDate(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, Math.min(d.getUTCDate(), last)); };

  list.links.forEach(function (link) {
    var m = master[link.code];
    if (!m) return;
    Object.keys(classes).filter(function (n) { return n === link.gift || n.indexOf(link.gift + ' - ') === 0; }).sort().forEach(function (n) {
      var g = classes[n], days = g.t.filter(function (t) { return m.navs[t]; });
      if (days.length < 2) return;
      var to = days[days.length - 1];
      PERIODS.forEach(function (p) {
        var from = p[1] ? before({ t: days }, monthsBack(to, p[1])) : days[0];
        if (!from || from === to) return;
        var a = g.navs[to] / g.navs[from] - 1, inr = m.navs[to][0] / m.navs[from][0] - 1, usd = m.navs[to][1] / m.navs[from][1] - 1;
        out.push([n, g.id, link.how, link.fund, link.plan, Number(link.code), p[0], showDay(from), showDay(to), g.navs[from], g.navs[to], a, inr, usd, a - usd]);
      });
    });
  });
  return out;
}

if (typeof module !== 'undefined') module.exports = { parseAmfi: parseAmfi, masterList: masterList, missedDays: missedDays, rateFor: rateFor, mergeMasterNavs: mergeMasterNavs, compareWithMaster: compareWithMaster, masterCell: masterCell, amfiDay: amfiDay, showDay: showDay };
