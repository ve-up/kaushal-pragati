/* Kaushal Pragati v2.0 (P5) – Admin: more system-health checks (C-08), test-entry archive / restore / undo (C-11, G-10),
 * frozen VT list (C-10). Routed from Admin.gs. */

function healthV2_(base) {
  var R = getRules_(), fz = Number(R.freeze_days) || 0, now = Date.now(), frozen = [], locked = [], never = 0, oldApp = [];
  var sh = sheet_('Users'), last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, Math.min(13, sh.getMaxColumns())).getValues().forEach(function (r) {
    if (!r[0] || /^no$/i.test(String(r[5]))) return;
    var ll = r[7] instanceof Date ? r[7].getTime() : 0, lk = r[11] instanceof Date ? r[11].getTime() : Number(r[11]) || 0;
    if (!ll) never++; else if (fz && now - ll > fz * 864e5) frozen.push([String(r[0]), String(r[1]), Utilities.formatDate(new Date(ll), 'Asia/Kolkata', 'dd-MM-yyyy')]);
    if (lk > now) locked.push([String(r[0]), String(r[1])]);
  });
  try { c_read_('Section_Summary').forEach(function (x) { var v = String(x._raw.appVersion || ''); if (v && s_cmpVer_(v, APP_VERSION) < 0) oldApp.push([String(x._raw.vt || x['VT ID'] || ''), v]); }); } catch (e) {}
  var ul = sheet_('Upload_Log'), deptAt = '', masterAt = '';
  if (ul && ul.getLastRow() > 1) ul.getRange(2, 1, ul.getLastRow() - 1, 4).getValues().forEach(function (r) { var t = r[1] instanceof Date ? Utilities.formatDate(r[1], 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : String(r[1]); if (r[3] === 'students') deptAt = t; if (r[3] === 'places' || r[3] === 'experts') masterAt = t; });
  var mr = readReqs_('Map_Requests'), cr = readReqs_('Corr_Requests');
  var seen = {}; oldApp = oldApp.filter(function (x) { if (seen[x[0]]) return false; seen[x[0]] = 1; return true; });
  base.v2 = { frozen: frozen, locked: locked, neverLogged: never, oldApp: oldApp, deptAt: deptAt, masterAt: masterAt, freezeDays: fz,
    pendingTransfers: mr.filter(function (q) { return /Pending|Escalated/i.test(q['Status (Pending/Approved/Rejected/Escalated)']); }).length,
    pendingCorr: cr.filter(function (q) { return /Pending/i.test(q.Status); }).length, archived: Math.max(0, (sheet_('Archive_Test') ? sheet_('Archive_Test').getLastRow() : 1) - 1) };
  return base;
}

/* ---------- C-11 / G-10: move a VT's test entries out of the data (and back) ---------- */
var ARCH_TABS = { Sessions: 'Date', Activities: 'Date', Records: 'Date', Checkins: 'Date', Day_Log: 'Date', Exit_Survey: 'Date' };
function archTab_() { var sh = sheet_('Archive_Test'); if (!sh) { sh = SpreadsheetApp.getActive().insertSheet('Archive_Test'); sh.appendRow(['Batch', 'Archived At', 'By', 'Tab', 'VT ID', 'Date', 'Note', 'Restored At', 'Row JSON']); sh.setFrozenRows(1); } return sh; }
function archDate_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Kolkata', 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function testArchive_(a, req) {
  var vt = String(req.vt || '').trim().toLowerCase(), from = String(req.from || ''), to = String(req.to || '9999'), out = { ok: true, found: {}, total: 0 };
  if (!vt) return { ok: false, error: 'vt' };
  var hits = [];
  Object.keys(ARCH_TABS).forEach(function (tab) {
    var sh = sheet_(tab); if (!sh || sh.getLastRow() < 2) return;
    var h = TABS[tab], iv = h.indexOf('VT ID'), id = h.indexOf(ARCH_TABS[tab]), v = sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues();
    v.forEach(function (r, i) { var d = archDate_(r[id]); if (String(r[iv]).trim().toLowerCase() === vt && d >= from && d <= to) hits.push({ tab: tab, row: i + 2, d: d, r: r }); });
    out.found[tab] = hits.filter(function (x) { return x.tab === tab; }).length;
  });
  out.total = hits.length;
  if (!req.commit || !hits.length) return out;
  var batch = 'T' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMddHHmmss'), at = archTab_(), now = new Date();
  at.getRange(at.getLastRow() + 1, 1, hits.length, 9).setValues(hits.map(function (x) { return [batch, now, a.uid, x.tab, req.vt, x.d, String(req.note || '').slice(0, 200), '', JSON.stringify(x.r.map(function (c) { return c instanceof Date ? { $d: c.getTime() } : c; }))]; }));
  // delete from the bottom so row numbers stay right
  hits.sort(function (x, y) { return x.tab === y.tab ? y.row - x.row : (x.tab < y.tab ? -1 : 1); }).forEach(function (x) { sheet_(x.tab).deleteRow(x.row); });
  logChange_(a.uid, 'Admin App', 'Test entries', req.vt, 'archive', from + '..' + to, hits.length + ' rows · ' + batch);
  out.batch = batch; out.committed = true; return out;
}
function testBatches_() {
  var sh = sheet_('Archive_Test'); if (!sh || sh.getLastRow() < 2) return { ok: true, batches: [] };
  var b = {}; sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues().forEach(function (r) { var k = String(r[0]); var o = b[k] = b[k] || { batch: k, at: r[1] instanceof Date ? r[1].getTime() : 0, by: String(r[2]), vt: String(r[4]), from: archDate_(r[5]), to: archDate_(r[5]), rows: 0, restored: !!r[7], note: String(r[6]) }; o.rows++; var d = archDate_(r[5]); if (d < o.from) o.from = d; if (d > o.to) o.to = d; });
  return { ok: true, batches: Object.keys(b).map(function (k) { return b[k]; }).sort(function (x, y) { return y.at - x.at; }) };
}
function testRestore_(a, req) {
  var sh = sheet_('Archive_Test'); if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'none' };
  var batch = String(req.batch || ''), v = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues(), n = 0, now = new Date();
  if (req.undoLast) { var bl = testBatches_().batches.filter(function (x) { return !x.restored; }); if (!bl.length) return { ok: false, error: 'none' }; batch = bl[0].batch; }
  v.forEach(function (r, i) {
    if (String(r[0]) !== batch || r[7]) return;
    var row = JSON.parse(r[8]).map(function (c) { return c && c.$d ? new Date(c.$d) : c; });
    sheet_(String(r[3])).appendRow(row); sh.getRange(i + 2, 8).setValue(now); n++;
  });
  logChange_(a.uid, 'Admin App', 'Test entries', batch, 'restore', '', n + ' rows');
  return { ok: true, restored: n, batch: batch };
}
function adminV2_(a, req) {
  var act = req.action;
  if (act === 'adminTestArchive') return testArchive_(a, req);
  if (act === 'adminTestBatches') return testBatches_();
  if (act === 'adminTestRestore') return testRestore_(a, req);
  return { ok: false, error: 'unknown_action' };
}
