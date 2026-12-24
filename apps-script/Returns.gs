/**
 * GIFT City Radar: works out returns, rolling returns and ranks from the NAV history.
 *
 * Add this as a second file (Returns) in the same Apps Script project as Export.gs.
 * Project Settings > Script Properties: NAV_SHEET_ID (already there) and RETURN_SHEET_ID.
 * Run setUpDailyReturns once. It fills the sheet and then runs every night at about 12:20 AM India time.
 *
 * Return tab: one row for each fund class, replaced every night.
 * Ranking tab: rows of the current month are replaced every night. Older months are never touched.
 * These figures stay in the sheet. The website does not show returns or ranks.
 */
var PERIODS = [['1 Day', 'd', 1], ['1 Week', 'd', 7], ['1 Month', 'm', 1], ['3 Month', 'm', 3], ['6 Month', 'm', 6], ['12 Month', 'm', 12], ['2 Yr', 'm', 24], ['3 Yr', 'm', 36], ['5 Yr', 'm', 60]];

function setUpDailyReturns() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'updateReturns') ScriptApp.deleteTrigger(t); });
  updateReturns();
  ScriptApp.newTrigger('updateReturns').timeBased().everyDays(1).atHour(0).nearMinute(20).inTimezone('Asia/Kolkata').create();
}

function updateReturns() {
  var props = PropertiesService.getScriptProperties();
  var tabs = SpreadsheetApp.openById(props.getProperty('NAV_SHEET_ID')).getSheets()
    .filter(function (s) { return /^[A-Z][a-z]{2} \d{4}$/.test(s.getName()); })
    .map(function (s) { return s.getDataRange().getDisplayValues(); });
  var master = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Investment Schemes').getDataRange().getDisplayValues();
  var out = computeReturns(tabs, master);
  if (!out.returns.length) throw new Error('No NAVs were found, so nothing was changed');

  var book = SpreadsheetApp.openById(props.getProperty('RETURN_SHEET_ID'));
  var ret = book.getSheetByName('Return'), rank = book.getSheetByName('Ranking');
  var need = out.returns.length + 1;
  if (ret.getMaxRows() < need) ret.insertRowsAfter(ret.getMaxRows(), need - ret.getMaxRows());
  ret.getRange(2, 1, ret.getMaxRows() - 1, 21).clearContent();
  ret.getRange(2, 2, out.returns.length, 1).setNumberFormat('@');
  ret.getRange(2, 1, out.returns.length, 21).setValues(out.returns);
  ret.getRange(2, 3, out.returns.length, 18).setNumberFormat('0.00%');

  // Keep earlier months, replace this month
  var old = rank.getDataRange().getDisplayValues().slice(1).filter(function (r) { return r[0] && r[0] !== out.month; });
  var rows = old.concat(out.ranking);
  if (rank.getMaxRows() < rows.length + 1) rank.insertRowsAfter(rank.getMaxRows(), rows.length + 1 - rank.getMaxRows());
  rank.getRange(2, 1, rank.getMaxRows() - 1, 21).clearContent();
  if (rows.length) {
    rank.getRange(2, 1, rows.length, 1).setNumberFormat('@');
    rank.getRange(2, 1, rows.length, 21).setValues(rows);
  }
}

/** The arithmetic. Free of Google calls, so scripts/test-returns.js can check it. */
function computeReturns(navTabs, master) {
  var DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var col = function (head, name) { return head.findIndex(function (h) { return String(h).toLowerCase().indexOf(name.toLowerCase()) === 0; }); };
  var parse = function (s) { var m = /^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})$/.exec(String(s).trim()); return m ? Date.UTC(+m[3], MON.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase()), +m[1]) : NaN; };
  var show = function (t) { var d = new Date(t); return ('0' + d.getUTCDate()).slice(-2) + '-' + MON[d.getUTCMonth()] + '-' + d.getUTCFullYear(); };
  // The same day some months earlier. 31 March less one month is the last day of February.
  var back = function (t, unit, n) {
    if (unit === 'd') return t - n * DAY;
    var d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() - n, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(d.getUTCDate(), last));
  };

  var head = master[0], idAt = col(head, 'Scheme ID'), typeAt = col(head, 'Type'), nameAt = col(head, 'Scheme name'), type = {}, idOf = {};
  if (idAt < 0 || typeAt < 0 || nameAt < 0) throw new Error('Investment Schemes needs the columns Scheme name, Type and Scheme ID');
  master.slice(1).forEach(function (r) { if (r[idAt]) { type[r[idAt]] = r[typeAt]; idOf[r[nameAt]] = r[idAt]; } });

  var funds = {};
  navTabs.forEach(function (tab) {
    if (!tab.length) return;
    var h = tab[0], n = col(h, 'Scheme name'), d = col(h, 'Date'), v = col(h, 'NAV'), i = col(h, 'Scheme ID');
    if (n < 0 || d < 0 || v < 0) throw new Error('A NAV tab has lost its Scheme name, Date or NAV heading');
    tab.slice(1).forEach(function (r) {
      var t = parse(r[d]), nav = Number(String(r[v]).replace(/,/g, '')), id = (i >= 0 && r[i]) || idOf[r[n]] || '';
      if (!r[n] || isNaN(t) || !(nav > 0)) return;
      var key = id || r[n], f = funds[key] || (funds[key] = { name: r[n], id: id, navs: {} });
      f.navs[t] = nav;
    });
  });

  var list = Object.keys(funds).map(function (k) {
    var f = funds[k];
    f.t = Object.keys(f.navs).map(Number).sort(function (a, b) { return a - b; });
    f.v = f.t.map(function (t) { return f.navs[t]; });
    return f;
  });
  // Return for the period ending at entry e. Blank when there is no NAV close enough to the start date.
  var one = function (f, e, p) {
    var s = -1, goal = back(f.t[e], p[1], p[2]);
    if (p[2] === 1 && p[1] === 'd') s = e - 1; // 1 Day means the previous published NAV, which may be before a weekend
    else for (var i = e - 1; i >= 0; i--) if (f.t[i] <= goal) { s = i; break; }
    if (s < 0 || goal - f.t[s] > (p[1] === 'd' && p[2] === 1 ? 4 : 7) * DAY) return '';
    var g = f.v[e] / f.v[s], years = p[1] === 'm' ? p[2] / 12 : 0;
    return (years > 1 ? Math.pow(g, 1 / years) : g) - 1; // above one year: yearly compounded
  };
  var newest = Math.max.apply(null, list.map(function (f) { return f.t[f.t.length - 1]; }));
  list.forEach(function (f) {
    var last = f.t.length - 1;
    f.point = PERIODS.map(function (p) { return one(f, last, p); });
    // Rolling: the average of every such period in our record. At least five are needed.
    f.roll = PERIODS.map(function (p) {
      var got = f.t.map(function (_, e) { return one(f, e, p); }).filter(function (x) { return x !== ''; });
      return got.length >= 5 ? got.reduce(function (a, b) { return a + b; }, 0) / got.length : '';
    });
    f.fresh = newest - f.t[last] <= 10 * DAY;
    f.group = type[f.id] || '';
  });
  list.sort(function (a, b) { return a.name < b.name ? -1 : 1; });

  // India-focused and global funds are ranked apart. Old NAVs and groups of fewer than four are not ranked.
  var ranks = {};
  ['Inbound', 'Outbound'].forEach(function (g) {
    PERIODS.forEach(function (_, k) {
      var in_ = list.filter(function (f) { return f.group === g && f.fresh && f.point[k] !== ''; });
      if (in_.length < 4) return;
      in_.forEach(function (f) {
        var place = 1 + in_.filter(function (o) { return o.point[k] > f.point[k] + 1e-12; }).length;
        (ranks[f.id] = ranks[f.id] || {})[k] = [place, 'Q' + Math.min(4, Math.floor((place - 1) / in_.length * 4) + 1)];
      });
    });
  });
  var d = new Date(newest), month = MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  return {
    month: month,
    returns: list.map(function (f) { return [f.name, show(f.t[f.t.length - 1])].concat(f.point, f.roll, [f.id]); }),
    ranking: list.filter(function (f) { return ranks[f.id]; }).map(function (f) {
      var cells = [];
      PERIODS.forEach(function (_, k) { cells = cells.concat(ranks[f.id][k] || ['', '']); });
      return [month, f.name].concat(cells, [f.id]);
    })
  };
}

if (typeof module !== 'undefined') module.exports = { computeReturns: computeReturns };
