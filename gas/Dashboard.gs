/**
 * Kaushal Pragati – Management Dashboard (State / District)  ·  v1.5
 * Paste this whole file into Extensions > Apps Script of the DASHBOARD Google Sheet ("KP Pilot Data Analysis").
 * It is separate from the raw data sheet; it only READS the raw data sheet.
 *
 * First time:
 *   1) Run  setupDashboard()  (approve permissions) – builds all tabs, filters, charts and the daily 7 am refresh.
 *   2) Tab "सेटिंग्स": check the Raw data sheet ID and the Curriculum sheet ID.
 *      All thresholds now come from the Admin app (raw sheet tab "Rules"); the curriculum comes from "KP Curriculum Master".
 *   3) Menu  KP डैशबोर्ड > अभी ताज़ा करें.
 * Filters (row 4 of "डैशबोर्ड") apply to every tab instantly.
 */

var DASH = {
  RAW_ID_DEFAULT: '1UwxttErgj8zG9k7-mvxNw_ThKd9NmUgnhq6OQAq-Oog',
  CUR_ID_DEFAULT: '1QDldIZsKu7kq3iKLxSvJAZIlmQwXlpYM6fREHvoauAg',
  TZ: 'Asia/Kolkata',
  ALL: 'सभी',
  NAVY: '#1D3256', TEAL: '#1E8481', GOLD: '#E7A740', RED: '#7E1B1E', PEARL: '#F2ECE0', POWDER: '#C3CDEB',
  T: { set: 'सेटिंग्स', dash: 'डैशबोर्ड', sec: 'सेक्शन स्थिति', rank: 'ज़िला व स्कूल रैंकिंग', plo: 'शेष LO', pact: 'शेष गतिविधियाँ', vt: 'VT अनुपालन', rem: 'उपचारात्मक छात्र', cmp: 'ऐप बनाम डैशबोर्ड', how: 'गणना विधि',
       dSec: '_sections', dVt: '_vt', dPlo: '_pending_lo', dPact: '_pending_act', dRem: '_remedial', cur: '_cur', curEv: '_cur_events' },
  FILTERS: [['ज़िला', 'district', 2], ['ब्लॉक', 'block', 4], ['विद्यालय', 'school', 6], ['VT', 'vt', 8], ['VTP', 'vtp', 10], ['जॉब रोल', 'jobRole', 12], ['कक्षा', 'cls', 14]]
};

/* ============ menu & setup ============ */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('KP डैशबोर्ड')
    .addItem('अभी ताज़ा करें (raw data से)', 'refreshDashboard')
    .addItem('फ़िल्टर रीसेट करें', 'resetFilters')
    .addSeparator()
    .addItem('डैशबोर्ड बनाएँ / मरम्मत करें', 'setupDashboard')
    .addToUi();
}

function setupDashboard() {
  var ss = SpreadsheetApp.getActive();
  var order = [DASH.T.dash, DASH.T.sec, DASH.T.rank, DASH.T.plo, DASH.T.pact, DASH.T.vt, DASH.T.rem, DASH.T.cmp, DASH.T.how, DASH.T.set,
    DASH.T.dSec, DASH.T.dVt, DASH.T.dPlo, DASH.T.dPact, DASH.T.dRem, DASH.T.cur, DASH.T.curEv];
  order.forEach(function (n, i) { var sh = ss.getSheetByName(n) || ss.insertSheet(n); ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); if (n.charAt(0) === '_') sh.hideSheet(); });
  var s1 = ss.getSheetByName('Sheet1'); if (s1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
  buildSettings_(); buildMethod_(); buildDashboardLayout_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'refreshDashboard') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('refreshDashboard').timeBased().everyDays(1).atHour(7).inTimezone(DASH.TZ).create();
  ss.setActiveSheet(ss.getSheetByName(DASH.T.dash));
  try { SpreadsheetApp.getUi().alert('डैशबोर्ड तैयार है। "सेटिंग्स" tab में App link जाँचें, फिर मेनू KP डैशबोर्ड > अभी ताज़ा करें।'); } catch (e) {}
}

function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function today_() { return Utilities.formatDate(new Date(), DASH.TZ, 'yyyy-MM-dd'); }
function header_(sh, row, col, values, color) { sh.getRange(row, col, 1, values.length).setValues([values]).setFontWeight('bold').setBackground(color || DASH.NAVY).setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle'); }

function buildSettings_() {
  var sh = sheet_(DASH.T.set), keep = sh.getLastRow() > 1 ? sh.getRange(2, 2, 8, 1).getValues() : null;
  sh.clear();
  header_(sh, 1, 1, ['सेटिंग', 'मान', 'विवरण']);
  var rows = [
    ['Raw data sheet ID या link', keep && keep[0][0] || DASH.RAW_ID_DEFAULT, '"KP Pilot Data" (Code.gs वाली) शीट का ID या पूरा link'],
    ['Snapshot file ID (अपने-आप)', '', 'सर्वर की हर घंटे बनने वाली snapshot.json – खाली छोड़ें, अपने-आप मिल जाती है'],
    ['Pace: समय पर (≥ %)', '', 'Admin App के नियम से (अपने-आप भरता है)'],
    ['Pace: थोड़ा पीछे (≥ %)', '', 'Admin App के नियम से'],
    ['बहुत तेज़ (कवरेज बनाम समय > %)', '', 'Admin App के नियम से'],
    ['उपचारात्मक: एक्सपोज़र < %', '', 'Admin App के नियम से'],
    ['अंतिम ताज़ा', keep && keep[6][0] || '', 'अपने-आप भरता है'],
    ['स्थिति', keep && keep[7][0] || '', 'अपने-आप भरता है']
  ];
  sh.getRange(2, 1, rows.length, 3).setValues(rows);
  sh.setColumnWidth(1, 240); sh.setColumnWidth(2, 380); sh.setColumnWidth(3, 420); sh.setFrozenRows(1);
  sh.getRange(2, 2, 2, 1).setBackground('#FFF8E1'); sh.getRange(4, 2, 4, 1).setBackground('#EEEEEE');
}
/* thresholds: raw sheet tab "Rules" (set in the Admin app); defaults if missing */
var DR = { verify_hours_pct: 50, complete_tick_pct: 100, verify_photo_required: true, credit_cap_pct: 80, pace_green: 90, pace_amber: 70, fast_pct: 130, remedial_exposure_pct: 65, remedial_consecutive: 3, field_visit_default: 3, term_start_default: '04-01', term_end_default: '02-28' };
function sheetId_(ref) { ref = String(ref || '').trim(); var m = ref.match(/\/d\/([\w-]+)/); return m ? m[1] : ref; }
function setting_(i) { return sheet_(DASH.T.set).getRange(i + 1, 2).getValue(); }
function setStatus_(msg) { var sh = sheet_(DASH.T.set); sh.getRange(8, 2).setValue(Utilities.formatDate(new Date(), DASH.TZ, 'dd-MM-yyyy HH:mm')); sh.getRange(9, 2).setValue(msg); }

function buildDashboardLayout_() {
  var sh = sheet_(DASH.T.dash);
  sh.clear(); sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  sh.setHiddenGridlines(true);
  sh.setColumnWidth(1, 16);
  for (var c = 2; c <= 15; c++) sh.setColumnWidth(c, 96);
  sh.getRange('B1').setValue('कौशल प्रगति – प्रबंधन डैशबोर्ड (राज्य / ज़िला)').setFontSize(16).setFontWeight('bold').setFontColor(DASH.NAVY).setFontFamily('Roboto Slab');
  sh.getRange('B2').setValue('अंतिम ताज़ा: —').setFontColor('#666666');
  DASH.FILTERS.forEach(function (f) {
    sh.getRange(3, f[2]).setValue(f[0]).setFontWeight('bold').setFontColor(DASH.NAVY);
    sh.getRange(4, f[2], 1, 2).merge().setValue(DASH.ALL).setBackground('#FFF8E1').setBorder(true, true, true, true, false, false, DASH.GOLD, SpreadsheetApp.BorderStyle.SOLID);
  });
  sh.getRange('P3').setValue('↻ फ़िल्टर बदलते ही सभी tabs अपडेट होते हैं').setFontColor('#666666').setFontSize(8);
  sh.setFrozenRows(4);
}

function buildMethod_() {
  var sh = sheet_(DASH.T.how); sh.clear();
  header_(sh, 1, 1, ['आँकड़ा', 'ऐप में गणना (VT के फ़ोन पर)', 'डैशबोर्ड में गणना (इस शीट में)', 'अंतर क्यों आ सकता है']);
  var R = [
    ['कहाँ गणना होती है', 'VT के फ़ोन पर (engine.js)', 'सर्वर पर, हर घंटे (Snapshot.gs – वही engine.js कोड) – यह शीट सिर्फ़ snapshot दिखाती है', 'फ़ोन और सर्वर एक ही कोड चलाते हैं; अंतर सिर्फ़ डेटा के अंतर से (sync बाकी, पुराना ऐप, दूसरे फ़ोन की एंट्री)'],
    ['LO के थ्योरी/प्रैक्टिकल घंटे', 'हर सत्र में VT हर LO के थ्योरी व प्रैक्टिकल पीरियड भरता है × मिनट/पीरियड', 'वही', 'v1.5 से पहले की एंट्री: सत्र प्रकार से (मिश्रित = आधा-आधा, 2 LO = बराबर)'],
    ['पुनरावृत्ति (Revision)', 'अलग गिने जाते हैं – कुल शिक्षण घंटों में, LO प्रगति/सत्यापन/Pace में नहीं', 'वही', '—'],
    ['LO स्थिति (5)', 'VT की आख़िरी चुनी स्थिति: शुरू नहीं / शुरू हुआ / जारी / पूर्ण – असत्यापित / पूर्ण – सत्यापित', 'वही', '—'],
    ['पूर्ण – सत्यापित', 'पूर्ण + कुल घंटे ≥ X% + प्रायोगिक LO में प्रैक्टिकल घंटे ≥ Y% व फ़ोटो सहित प्रैक्टिकल सत्र + थ्योरी टिक ≥ Z% + प्रायोगिक टिक ≥ Z% (X, Y, Z Admin App के नियम)', 'वही', '—'],
    ['प्रगति % (LO / इकाई / कवरेज)', 'क्रेडिट ÷ निर्धारित घंटे; सत्यापित = 100%, बाकी = दर्ज घंटे, अधिकतम निर्धारित का C%', 'वही', '—'],
    ['थ्योरी / प्रैक्टिकल %', 'हर LO के घंटे उसकी निर्धारित थ्योरी/प्रैक्टिकल सीमा तक ÷ कुल निर्धारित', 'वही', 'पाठ्यक्रम में बँटवारा न हो: प्रायोगिक LO 50-50, बाकी थ्योरी'],
    ['Pace %', 'उपयोगी घंटे (हर LO अपनी सीमा तक, पुनरावृत्ति बिना) ÷ अब तक अपेक्षित घंटे', 'वही', '—'],
    ['स्थिति 🟢🟡🔴', 'Pace ≥ हरी सीमा समय पर; पीली–हरी के बीच थोड़ा पीछे; पीली से नीचे बहुत पीछे (Admin App)', 'वही', '—'],
    ['उपचारात्मक छात्र', 'एक्सपोज़र < सीमा या लगातार N+ LO छूटे (Admin App)', 'वही', '—'],
    ['ऐप बनाम डैशबोर्ड', 'ऐप हर sync के बाद अपने आँकड़े "Section_Summary" में भेजता है', 'कवरेज (±0.5), घंटे (±0.1), Pace (±1) की तुलना', 'कारण कॉलम देखें']
  ];
  sh.getRange(2, 1, R.length, 4).setValues(R).setWrap(true).setVerticalAlignment('top');
  [200, 330, 330, 300].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setFrozenRows(1);
}

/* ============ refresh: read raw sheet, compute, store ============ */
function refreshDashboard() {
  var t0 = Date.now();
  try {
    var O = readSnapshotFile_();
    Object.keys(O.meta.rules || {}).forEach(function (k) { DR[k] = O.meta.rules[k]; });
    sheet_(DASH.T.set).getRange(4, 2, 4, 1).setValues([[DR.pace_green], [DR.pace_amber], [DR.fast_pct], [DR.remedial_exposure_pct]]);
    var out = fromSnapshot_(O);
    writeData_(DASH.T.dSec, SEC_COLS, out.sections);
    writeData_(DASH.T.dVt, VT_COLS, out.vts);
    writeData_(DASH.T.dPlo, PLO_COLS, out.plo);
    writeData_(DASH.T.dPact, PACT_COLS, out.pact);
    writeData_(DASH.T.dRem, REM_COLS, out.rem);
    var snapAt = Utilities.formatDate(new Date(O.meta.at), DASH.TZ, 'dd-MM-yyyy HH:mm');
    sheet_(DASH.T.dash).getRange('B2').setValue('आँकड़े (सर्वर snapshot): ' + snapAt + '  ·  ' + out.sections.length + ' सेक्शन · ' + out.vts.length + ' VT');
    setStatus_('ठीक (' + Math.round((Date.now() - t0) / 1000) + ' सेकंड) – snapshot ' + snapAt);
    updateFilterOptions_(); render_();
  } catch (e) {
    setStatus_('त्रुटि: ' + e.message);
    throw e;
  }
}
/* the server (Snapshot.gs in "KP Pilot Data") calculates everything; this sheet only shows it – so all three views use one calculation */
function readSnapshotFile_() {
  var sh = sheet_(DASH.T.set), id = String(sh.getRange(3, 2).getValue() || '').trim(), f = null;
  if (id) { try { f = DriveApp.getFileById(sheetId_(id)); } catch (e) { f = null; } }
  if (!f) {
    var it = DriveApp.getFilesByName('snapshot.json'), best = null;
    while (it.hasNext()) { var x = it.next(); if (!best || x.getLastUpdated() > best.getLastUpdated()) best = x; }
    if (!best) throw new Error('snapshot.json नहीं मिली – "KP Pilot Data" के Apps Script में hourlySnapshot एक बार चलाएँ');
    f = best; sh.getRange(3, 2).setValue(f.getId());
  }
  return JSON.parse(f.getBlob().getDataAsString());
}
var LV_HI = { v: 'पूर्ण – सत्यापित', c: 'पूर्ण – असत्यापित', g: 'जारी', s: 'शुरू हुआ', n: 'शुरू नहीं' };
var WHY_HI = { h: 'कुल घंटे कम', x: 'प्रैक्टिकल घंटे कम', p: 'फ़ोटो सहित प्रैक्टिकल सत्र नहीं', t: 'थ्योरी टॉपिक टिक कम', q: 'प्रायोगिक गतिविधि टिक कम' };
function fromSnapshot_(O) {
  var out = { sections: [], vts: [], plo: [], pact: [], rem: [] }, sec = {}, G = DR.pace_green, A = DR.pace_amber;
  O.sections.forEach(function (s) {
    sec[s.id] = s;
    var ap = s.app || {};
    out.sections.push([s.id, s.district, s.block, s.school + ' (' + s.udise + ')', s.udise, s.vt + ' – ' + s.vtName, s.vtName, s.vtp, s.sector, s.jrName + (s.partial ? ' ⚠' : ''), s.cls, s.sec, s.students,
      s.P, s.C, s.cov, pct_(s.CA, s.PA), pct_(s.CB, s.PB), s.thP, s.thA, pct_(s.thA, s.thP), s.prP, s.prA, pct_(s.prA, s.prP), s.hours, s.ts, s.te, Math.round(s.el), s.expected, s.pace === null ? '' : s.pace, statusOf_(s.pace === null ? '' : s.pace, G, A), s.cvt === null ? '' : s.cvt, s.fast ? '⬆ बहुत तेज़' : '', s.eta,
      s.held, s.notHeld, s.att, s.exp === null ? '' : s.exp, s.remedial, s.lo.v, s.lo.c, (s.lo.s || 0) + (s.lo.g || 0), s.lo.n, s.evDone, s.evReq, s.fvDone, s.fvReq, s.ojt, s.gl, s.last, s.actPending, s.actTotal,
      s.app ? ap.cov : '', s.app ? ap.hours : '', s.app ? ap.pace : '', s.app ? String(ap.at || '').slice(0, 16).replace('T', ' ') : '', s.app ? ap.pending : '', s.match, s.match === 'OK' ? '✓ मेल खाता है' : s.match === 'NA' ? 'ऐप का सारांश नहीं मिला' : s.diff, s.sessions, s.voids,
      s.lo.g || 0, s.lo.s || 0, s.total, s.rev, s.partial ? 'हाँ' : '']);
  });
  function dims(s) { return [s.district, s.block, s.school + ' (' + s.udise + ')', s.udise, s.vt + ' – ' + s.vtName, s.vtp, s.jrName, s.cls, s.sec]; }
  O.lo.forEach(function (r) {
    var s = sec[r[0]], l = O.los[r[1]]; if (!s || !l || r[4] === 'v') return;
    out.plo.push(dims(s).concat([l[0], l[1], l[2], l[3], l[4], l[6], r[2], LV_HI[r[4]], String(r[7] || '').split('').map(function (c) { return WHY_HI[c]; }).join('; ')]));
  });
  O.pact.forEach(function (r) { var s = sec[r[0]]; if (s) out.pact.push(dims(s).concat([r[1] === 'visit' ? 'फ़ील्ड / एक्सपोज़र विज़िट' : r[1] === 'ojt' ? 'OJT / इंटर्नशिप' : r[2], r[3], r[4], r[4] - r[3]])); });
  O.rem.forEach(function (r) { var s = sec[r[0]]; if (s) out.rem.push(dims(s).concat([r[1], '', r[2], r[3], r[4], r[5], r[6]])); });
  O.vts.forEach(function (v) {
    var flags = []; if (v.hoursSince === null || v.hoursSince > (DR.reminder_hours || 48)) flags.push((DR.reminder_hours || 48) + ' घंटे से एंट्री नहीं'); if (!v.today) flags.push('आज Check-in नहीं'); if (v.pending) flags.push('फ़ोन पर sync बाकी');
    out.vts.push([v.vt + ' – ' + v.name, v.name, v.district, v.block, (v.school || '') + ' (' + v.udise + ')', v.udise, v.vtp, v.sections, v.last, v.hoursSince === null ? '' : v.hoursSince, v.today ? 'हाँ' : 'नहीं', v.checkinDays, v.workDays, v.checkinPct, v.latePct,
      v.lastSync ? Utilities.formatDate(new Date(v.lastSync), DASH.TZ, 'dd-MM-yyyy HH:mm') : '', v.pending, flags.join('; ')]);
  });
  return out;
}

function readTab_(ss, name) {
  var sh = ss.getSheetByName(name); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0];
  return v.slice(1).filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {}; h.forEach(function (k, i) { o[k] = r[i]; });
    try { o._raw = JSON.parse(r[h.length - 1] || '{}'); } catch (e) { o._raw = {}; }
    return o;
  });
}

function writeData_(name, cols, rows) {
  var sh = sheet_(name); sh.clearContents();
  sh.getRange(1, 1, 1, cols.length).setValues([cols]);
  if (rows.length) sh.getRange(2, 1, rows.length, cols.length).setValues(rows);
}
function readData_(name) {
  var sh = sheet_(name); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0];
  return v.slice(1).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i]; }); return o; });
}

/* ---------- the calculation (same rules as the app, see tab "गणना विधि") ---------- */
var SEC_COLS = ['secId', 'district', 'block', 'school', 'udise', 'vt', 'vtName', 'vtp', 'sector', 'jobRole', 'cls', 'sec', 'students', 'P', 'credit', 'cov', 'covA', 'covB', 'thP', 'thA', 'thPct', 'prP', 'prA', 'prPct', 'hours', 'termStart', 'termEnd', 'elapsed', 'expected', 'pace', 'status', 'covVsTime', 'fast', 'eta', 'held', 'notHeld', 'att', 'expAvg', 'remedial', 'loV', 'loC', 'loS', 'loN', 'evDone', 'evReq', 'fvDone', 'fvReq', 'ojt', 'gl', 'lastSession', 'actPending', 'actTotal', 'appCov', 'appHours', 'appPace', 'appAt', 'appPending', 'match', 'reason', 'sessions', 'voids', 'loG', 'loStarted', 'totalHours', 'revisionHours', 'partial'];
var VT_COLS = ['vt', 'vtName', 'district', 'block', 'school', 'udise', 'vtp', 'sections', 'lastSession', 'hoursSince', 'checkinToday', 'checkinDays', 'workDays', 'checkinPct', 'latePct', 'lastSync', 'appPending', 'flags'];
var PLO_COLS = ['district', 'block', 'school', 'udise', 'vt', 'vtp', 'jobRole', 'cls', 'sec', 'part', 'unit', 'unitName', 'loNo', 'lo', 'planned', 'logged', 'state', 'reason'];
var PACT_COLS = ['district', 'block', 'school', 'udise', 'vt', 'vtp', 'jobRole', 'cls', 'sec', 'activity', 'done', 'required', 'pending'];
var REM_COLS = ['district', 'block', 'school', 'udise', 'vt', 'vtp', 'jobRole', 'cls', 'sec', 'kpId', 'roll', 'gender', 'exposure', 'attendance', 'missed', 'maxRun'];

function pct_(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }
function r1_(x) { return Math.round(x * 10) / 10; }
function days_(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5); }
function addDays_(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, DASH.TZ, 'yyyy-MM-dd'); }
function ownerOf_(x) { return x.vt || String(x.id || '').split('-')[0]; }
function dstr_(v) { return v instanceof Date ? Utilities.formatDate(v, DASH.TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function ayStart_(iso) { var d = new Date(iso + 'T00:00:00'), y = d.getFullYear(); if (d.getMonth() < 3) y--; return y; }
function statusOf_(p, g, a) { if (p === '' || p === null) return '⚪ अभी नहीं'; if (p >= g) return '🟢 समय पर'; if (p >= a) return '🟡 थोड़ा पीछे'; return '🔴 बहुत पीछे'; }

/* ============ filters ============ */
function filterValues_() { var sh = sheet_(DASH.T.dash), o = {}; DASH.FILTERS.forEach(function (f) { o[f[1]] = String(sh.getRange(4, f[2]).getValue() || DASH.ALL); }); return o; }
function passes_(row, fv, keys) {
  return (keys || ['district', 'block', 'school', 'vt', 'vtp', 'jobRole', 'cls']).every(function (k) { return fv[k] === DASH.ALL || fv[k] === '' || row[k] === undefined || String(row[k]) === fv[k]; });
}
function updateFilterOptions_() {
  var sh = sheet_(DASH.T.dash), rows = readData_(DASH.T.dSec), fv = filterValues_(), keys = DASH.FILTERS.map(function (f) { return f[1]; });
  keys.forEach(function (k, i) {
    var upper = keys.slice(0, i), opts = {};
    rows.forEach(function (r) { if (passes_(r, fv, upper) && r[k] !== '') opts[String(r[k])] = 1; });
    var list = [DASH.ALL].concat(Object.keys(opts).sort(function (a, b) { return isNaN(a) || isNaN(b) ? a.localeCompare(b) : a - b; }));
    var cell = sh.getRange(4, DASH.FILTERS[i][2]);
    cell.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list.slice(0, 500), true).setAllowInvalid(false).build());
    if (list.indexOf(fv[k]) < 0) { cell.setValue(DASH.ALL); fv[k] = DASH.ALL; }
  });
}
function resetFilters() { var sh = sheet_(DASH.T.dash); DASH.FILTERS.forEach(function (f) { sh.getRange(4, f[2]).setValue(DASH.ALL); }); updateFilterOptions_(); render_(); }

function onEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== DASH.T.dash || e.range.getRow() !== 4) return;
  updateFilterOptions_(); render_();
}

/* ============ render all visible tabs from the stored data ============ */
function render_() {
  var fv = filterValues_(), S = readData_(DASH.T.dSec).filter(function (r) { return passes_(r, fv); });
  renderDashboard_(S, fv);
  renderSections_(S);
  renderRanking_(S, fv);
  renderList_(DASH.T.plo, readData_(DASH.T.dPlo).filter(function (r) { return passes_(r, fv); }), PLO_COLS,
    ['ज़िला', 'ब्लॉक', 'विद्यालय', 'UDISE', 'VT', 'VTP', 'जॉब रोल', 'कक्षा', 'सेक्शन', 'भाग', 'इकाई', 'इकाई का नाम', 'LO', 'Learning outcome', 'निर्धारित घंटे', 'दर्ज घंटे', 'स्थिति', 'सत्यापित न होने का कारण'], 'शेष LO / इकाइयाँ (सत्यापित-पूर्ण नहीं)');
  renderList_(DASH.T.pact, readData_(DASH.T.dPact).filter(function (r) { return passes_(r, fv); }), PACT_COLS,
    ['ज़िला', 'ब्लॉक', 'विद्यालय', 'UDISE', 'VT', 'VTP', 'जॉब रोल', 'कक्षा', 'सेक्शन', 'गतिविधि', 'हुईं', 'आवश्यक', 'शेष'], 'शेष गतिविधियाँ (परीक्षा, वाइवा, पोर्टफोलियो, CCE, विज़िट, OJT)');
  renderList_(DASH.T.vt, readData_(DASH.T.dVt).filter(function (r) { return passes_(r, fv, ['district', 'block', 'school', 'vt', 'vtp']); }), VT_COLS,
    ['VT', 'नाम', 'ज़िला', 'ब्लॉक', 'विद्यालय', 'UDISE', 'VTP', 'सेक्शन', 'अंतिम सत्र एंट्री', 'घंटे पहले', 'आज Check-in', 'Check-in दिवस', 'कार्य दिवस', 'Check-in %', 'देर से एंट्री %', 'अंतिम sync', 'फ़ोन पर sync बाकी', 'ध्यान दें'], 'VT अनुपालन');
  renderList_(DASH.T.rem, readData_(DASH.T.dRem).filter(function (r) { return passes_(r, fv); }), REM_COLS,
    ['ज़िला', 'ब्लॉक', 'विद्यालय', 'UDISE', 'VT', 'VTP', 'जॉब रोल', 'कक्षा', 'सेक्शन', 'KP Student ID', 'रोल', 'लिंग', 'एक्सपोज़र %', 'उपस्थिति %', 'छूटे LO', 'लगातार छूटे'], 'उपचारात्मक छात्र (नाम नहीं – KP ID से VT ऐप में देखें)');
  renderCompare_(S);
}

function sumOf_(rows, k) { return rows.reduce(function (s, r) { return s + (Number(r[k]) || 0); }, 0); }
function card_(sh, row, col, label, value, sub, color) {
  sh.getRange(row, col, 1, 3).merge().setValue(label).setFontSize(9).setFontColor('#555555').setBackground('#FFFFFF');
  sh.getRange(row + 1, col, 1, 3).merge().setValue(value).setFontSize(18).setFontWeight('bold').setFontColor(DASH.NAVY).setBackground('#FFFFFF').setFontFamily('Roboto Slab');
  sh.getRange(row + 2, col, 1, 3).merge().setValue(sub || '').setFontSize(8).setFontColor('#777777').setBackground('#FFFFFF');
  sh.getRange(row, col, 3, 1).setBorder(null, true, null, null, null, null, color || DASH.TEAL, SpreadsheetApp.BorderStyle.SOLID_THICK);
}
function renderDashboard_(S, fv) {
  var sh = sheet_(DASH.T.dash), V = readData_(DASH.T.dVt).filter(function (r) { return passes_(r, fv, ['district', 'block', 'school', 'vt', 'vtp']); });
  sh.getRange(6, 1, 200, 16).breakApart().clear();
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  var P = sumOf_(S, 'P'), C = sumOf_(S, 'credit'), thP = sumOf_(S, 'thP'), thA = sumOf_(S, 'thA'), prP = sumOf_(S, 'prP'), prA = sumOf_(S, 'prA'), hrs = sumOf_(S, 'hours'), exp = sumOf_(S, 'expected');
  var schools = {}, vts = {}; S.forEach(function (r) { schools[r.udise] = 1; vts[r.vt] = 1; });
  var pace = exp > 0 ? Math.round(hrs / exp * 100) : '', G = Number(setting_(3)) || DR.pace_green, A = Number(setting_(4)) || DR.pace_amber;
  var cd = sumOf_(V, 'checkinDays'), wd = sumOf_(V, 'workDays');
  var cards = [
    ['विद्यालय', Object.keys(schools).length, 'VT ' + Object.keys(vts).length + ' · सेक्शन ' + S.length, DASH.NAVY],
    ['छात्र', sumOf_(S, 'students'), 'सक्रिय नामांकन', DASH.NAVY],
    ['पाठ्यक्रम कवरेज', pct_(C, P) + '%', r1_(C) + ' / ' + r1_(P) + ' घंटे क्रेडिट', DASH.TEAL],
    ['Pace', pace === '' ? '—' : pace + '%', statusOf_(pace, G, A) + ' · ' + r1_(hrs) + ' / ' + r1_(exp) + ' अपेक्षित घंटे', pace !== '' && pace < A ? DASH.RED : pace !== '' && pace < G ? DASH.GOLD : DASH.TEAL],
    ['थ्योरी घंटे पूर्ण', pct_(thA, thP) + '%', r1_(thA) + ' / ' + r1_(thP) + ' घंटे', DASH.NAVY],
    ['प्रैक्टिकल घंटे पूर्ण', pct_(prA, prP) + '%', r1_(prA) + ' / ' + r1_(prP) + ' घंटे', DASH.GOLD],
    ['छात्र उपस्थिति', (S.length ? r1_(S.reduce(function (s, r) { return s + Number(r.att || 0) * Number(r.held || 0); }, 0) / Math.max(1, sumOf_(S, 'held'))) : 0) + '%', 'हुए सत्रों में (सत्र-भारित)', DASH.TEAL],
    ['VT Check-in', pct_(cd, wd) + '%', cd + ' / ' + wd + ' कार्य-दिवस', pct_(cd, wd) < 80 ? DASH.RED : DASH.TEAL],
    ['फ़ील्ड / एक्सपोज़र विज़िट', Math.min(sumOf_(S, 'fvDone'), sumOf_(S, 'fvReq')) + ' / ' + sumOf_(S, 'fvReq'), 'हर सेक्शन में 3 आवश्यक', DASH.GOLD],
    ['परीक्षा / वाइवा / CCE आदि', sumOf_(S, 'evDone') + ' / ' + sumOf_(S, 'evReq'), 'Events Master के अनुसार', DASH.NAVY],
    ['OJT / अतिथि व्याख्यान', sumOf_(S, 'ojt') + ' / ' + sumOf_(S, 'gl'), 'OJT एंट्री · व्याख्यान', DASH.TEAL],
    ['उपचारात्मक छात्र', sumOf_(S, 'remedial'), 'एक्सपोज़र कम या 3+ LO छूटे', sumOf_(S, 'remedial') ? DASH.RED : DASH.TEAL],
    ['शेष LO', sumOf_(S, 'loC') + sumOf_(S, 'loS') + sumOf_(S, 'loN'), '✓ सत्यापित ' + sumOf_(S, 'loV') + ' · ◉ ' + sumOf_(S, 'loC') + ' · ◐ ' + sumOf_(S, 'loS') + ' · ○ ' + sumOf_(S, 'loN'), DASH.GOLD],
    ['शेष गतिविधियाँ', sumOf_(S, 'actPending'), 'कुल ' + sumOf_(S, 'actTotal') + ' आवश्यक में से', DASH.GOLD],
    ['सत्र हुए / नहीं हुए', sumOf_(S, 'held') + ' / ' + sumOf_(S, 'notHeld'), 'दर्ज दैनिक सत्र', DASH.NAVY],
    ['ऐप बनाम डैशबोर्ड अंतर', S.filter(function (r) { return r.match === 'DIFF'; }).length, 'मेल ' + S.filter(function (r) { return r.match === 'OK'; }).length + ' · सारांश नहीं ' + S.filter(function (r) { return r.match === 'NA'; }).length, S.some(function (r) { return r.match === 'DIFF'; }) ? DASH.RED : DASH.TEAL]
  ];
  cards.forEach(function (c, i) { card_(sh, 6 + Math.floor(i / 4) * 4, 2 + (i % 4) * 3 + (i % 4 > 1 ? 1 : 0), c[0], c[1], c[2], c[3]); });
  // status distribution + district table
  var r0 = 23;
  sh.getRange(r0, 2).setValue('कोर्स स्थिति (सेक्शन)').setFontWeight('bold').setFontColor(DASH.NAVY).setFontSize(12);
  var st = ['🟢 समय पर', '🟡 थोड़ा पीछे', '🔴 बहुत पीछे', '⚪ अभी नहीं'].map(function (k) { var n = S.filter(function (r) { return r.status === k; }).length; return [k, n, S.length ? pct_(n, S.length) / 100 : 0]; });
  header_(sh, r0 + 1, 2, ['स्थिति', 'सेक्शन', '%']);
  sh.getRange(r0 + 2, 2, 4, 3).setValues(st); sh.getRange(r0 + 2, 4, 4, 1).setNumberFormat('0%');
  sh.getRange(r0 + 2, 2, 4, 1).setBackgrounds([['#D4EFE9'], ['#FDE9C8'], ['#F2D6D6'], ['#ECECEC']]);
  var fast = S.filter(function (r) { return r.fast; }).length;
  sh.getRange(r0 + 6, 2).setValue(fast ? '⬆ बहुत तेज़ (जाँचें): ' + fast + ' सेक्शन' : '').setFontColor(DASH.RED);
  sh.insertChart(sh.newChart().setChartType(Charts.ChartType.PIE).addRange(sh.getRange(r0 + 1, 2, 5, 2)).setPosition(r0, 6, 0, 0)
    .setOption('title', 'कोर्स स्थिति').setOption('pieHole', 0.45).setOption('colors', ['#1E8481', '#E7A740', '#7E1B1E', '#B5B5AF']).setOption('width', 380).setOption('height', 240).build());
  // district-wise
  var d0 = 37, by = {}, level = fv.district === DASH.ALL ? 'district' : 'school', title = level === 'district' ? 'ज़िला-वार प्रगति' : 'विद्यालय-वार प्रगति (' + fv.district + ')';
  S.forEach(function (r) { var k = r[level]; var o = by[k] = by[k] || { P: 0, C: 0, h: 0, e: 0, n: 0, beh: 0, rem: 0, thA: 0, thP: 0, prA: 0, prP: 0 }; o.P += +r.P; o.C += +r.credit; o.h += +r.hours; o.e += +r.expected; o.n++; if (/🔴/.test(r.status)) o.beh++; o.rem += +r.remedial; o.thA += +r.thA; o.thP += +r.thP; o.prA += +r.prA; o.prP += +r.prP; });
  sh.getRange(d0, 2).setValue(title).setFontWeight('bold').setFontColor(DASH.NAVY).setFontSize(12);
  header_(sh, d0 + 1, 2, [level === 'district' ? 'ज़िला' : 'विद्यालय', 'सेक्शन', 'कवरेज %', 'Pace %', 'थ्योरी %', 'प्रैक्टिकल %', 'बहुत पीछे', 'उपचारात्मक']);
  var drows = Object.keys(by).sort().map(function (k) { var o = by[k]; return [k, o.n, pct_(o.C, o.P), o.e > 0 ? Math.round(o.h / o.e * 100) : '', pct_(o.thA, o.thP), pct_(o.prA, o.prP), o.beh, o.rem]; });
  if (drows.length) {
    sh.getRange(d0 + 2, 2, drows.length, 8).setValues(drows);
    sh.insertChart(sh.newChart().setChartType(Charts.ChartType.BAR).addRange(sh.getRange(d0 + 1, 2, drows.length + 1, 1)).addRange(sh.getRange(d0 + 1, 4, drows.length + 1, 2))
      .setPosition(d0, 11, 0, 0).setOption('title', 'कवरेज व Pace %').setOption('colors', ['#1E8481', '#E7A740']).setOption('width', 420).setOption('height', Math.max(220, 40 * drows.length + 80)).build());
  } else sh.getRange(d0 + 2, 2).setValue('इस फ़िल्टर में कोई डेटा नहीं');
}

function renderSections_(S) {
  var sh = sheet_(DASH.T.sec); sh.clear();
  sh.getRange(1, 1).setValue('सेक्शन-वार संयुक्त कोर्स स्थिति').setFontWeight('bold').setFontSize(13).setFontColor(DASH.NAVY);
  var H = ['स्थिति', 'ज़िला', 'विद्यालय', 'VT', 'जॉब रोल', 'कक्षा', 'सेक्शन', 'छात्र', 'कवरेज %', 'Part A %', 'Part B %', 'थ्योरी %', 'प्रैक्टिकल %', 'Pace %', 'कवरेज बनाम समय %', 'तेज़?', 'दर्ज घंटे', 'अपेक्षित घंटे', 'सत्र का बीता %', 'अनुमानित पूर्णता', 'सत्र हुए', 'नहीं हुए', 'उपस्थिति %', 'एक्सपोज़र %', 'उपचारात्मक', 'LO ✓', 'LO ◉', 'LO ◐', 'LO ○', 'विज़िट', 'परीक्षा आदि', 'OJT', 'अतिथि व्याख्यान', 'अंतिम सत्र', 'VTP', 'ब्लॉक'];
  header_(sh, 3, 1, H);
  var rows = S.slice().sort(function (a, b) { return (Number(a.pace) || 0) - (Number(b.pace) || 0); }).map(function (r) {
    return [r.status, r.district, r.school, r.vt, r.jobRole, r.cls, r.sec, r.students, r.cov, r.covA, r.covB, r.thPct, r.prPct, r.pace, r.covVsTime, r.fast, r.hours, r.expected, r.elapsed, r.eta, r.held, r.notHeld, r.att, r.expAvg, r.remedial, r.loV, r.loC, r.loS, r.loN, r.fvDone + '/' + r.fvReq, r.evDone + '/' + r.evReq, r.ojt, r.gl, r.lastSession, r.vtp, r.block];
  });
  if (rows.length) {
    sh.getRange(4, 1, rows.length, H.length).setValues(rows);
    sh.getRange(4, 1, rows.length, 1).setBackgrounds(rows.map(function (r) { return [/🟢/.test(r[0]) ? '#D4EFE9' : /🟡/.test(r[0]) ? '#FDE9C8' : /🔴/.test(r[0]) ? '#F2D6D6' : '#ECECEC']; }));
  } else sh.getRange(4, 1).setValue('इस फ़िल्टर में कोई डेटा नहीं');
  sh.setFrozenRows(3); sh.setFrozenColumns(1); sh.setColumnWidth(1, 120); sh.setColumnWidth(3, 220); sh.setColumnWidth(5, 180);
}

function renderRanking_(S, fv) {
  var sh = sheet_(DASH.T.rank); sh.clear();
  var V = readData_(DASH.T.dVt), vtBy = {}; V.forEach(function (v) { vtBy[v.vt] = v; });
  function agg(key) {
    var by = {};
    S.forEach(function (r) {
      var o = by[r[key]] = by[r[key]] || { n: 0, P: 0, C: 0, h: 0, e: 0, el: 0, stu: 0, rem: 0, ap: 0, at: 0, plo: 0, vts: {}, beh: 0 };
      o.n++; o.P += +r.P; o.C += +r.credit; o.h += +r.hours; o.e += +r.expected; o.el += +r.elapsed; o.stu += +r.students; o.rem += +r.remedial; o.ap += +r.actPending; o.at += +r.actTotal;
      o.plo += (+r.loC) + (+r.loS) + (+r.loN); o.vts[r.vt] = 1; if (/🔴/.test(r.status)) o.beh++;
    });
    return Object.keys(by).map(function (k) {
      var o = by[k], pace = o.e > 0 ? Math.min(100, o.h / o.e * 100) : 100, cov = pct_(o.C, o.P), elp = o.n ? o.el / o.n : 0, cvt = elp > 0 ? Math.min(100, cov / elp * 100) : 100;
      var cd = 0, wd = 0; Object.keys(o.vts).forEach(function (v) { var x = vtBy[v]; if (x) { cd += +x.checkinDays; wd += +x.workDays; } });
      var chk = wd ? cd / wd * 100 : 100, remP = o.stu ? o.rem / o.stu * 100 : 0, actP = o.at ? o.ap / o.at * 100 : 0;
      var score = Math.round(((100 - pace) + (100 - cvt) + remP + actP + (100 - Math.min(100, chk))) / 5);
      return [k, score, o.n, Math.round(pace), cov, Math.round(cvt), o.beh, o.plo, o.ap, o.rem, Math.round(remP), Math.round(chk)];
    }).sort(function (a, b) { return b[1] - a[1]; });
  }
  var H = ['पीछे होने का स्कोर (0–100)', 'सेक्शन', 'Pace %', 'कवरेज %', 'कवरेज बनाम समय %', 'बहुत पीछे सेक्शन', 'शेष LO', 'शेष गतिविधियाँ', 'उपचारात्मक छात्र', 'उपचारात्मक %', 'VT Check-in %'];
  sh.getRange(1, 1).setValue('पीछे चल रहे ज़िले व विद्यालय – अधिक स्कोर = अधिक ध्यान चाहिए (गणना: "गणना विधि" tab)').setFontWeight('bold').setFontColor(DASH.NAVY).setFontSize(12);
  sh.getRange(3, 1).setValue('ज़िला-वार').setFontWeight('bold');
  header_(sh, 4, 1, ['ज़िला'].concat(H));
  var d = agg('district'); if (d.length) sh.getRange(5, 1, d.length, H.length + 1).setValues(d);
  var r2 = 6 + Math.max(1, d.length) + 1;
  sh.getRange(r2, 1).setValue('विद्यालय-वार').setFontWeight('bold');
  header_(sh, r2 + 1, 1, ['विद्यालय'].concat(H));
  var s = agg('school'); if (s.length) sh.getRange(r2 + 2, 1, s.length, H.length + 1).setValues(s);
  [[5, d.length], [r2 + 2, s.length]].forEach(function (x) {
    if (!x[1]) return;
    sh.getRange(x[0], 2, x[1], 1).setBackgrounds(sh.getRange(x[0], 2, x[1], 1).getValues().map(function (v) { return [v[0] >= 50 ? '#F2D6D6' : v[0] >= 30 ? '#FDE9C8' : '#D4EFE9']; }));
  });
  sh.setColumnWidth(1, 260); sh.setFrozenColumns(1);
}

function renderList_(name, rows, cols, heads, title) {
  var sh = sheet_(name); sh.clear();
  sh.getRange(1, 1).setValue(title + '  ·  ' + rows.length + ' पंक्तियाँ').setFontWeight('bold').setFontSize(12).setFontColor(DASH.NAVY);
  header_(sh, 3, 1, heads);
  if (rows.length) sh.getRange(4, 1, Math.min(rows.length, 20000), cols.length).setValues(rows.slice(0, 20000).map(function (r) { return cols.map(function (c) { return r[c]; }); }));
  else sh.getRange(4, 1).setValue('इस फ़िल्टर में कुछ शेष नहीं ✓');
  sh.setFrozenRows(3);
}

function renderCompare_(S) {
  var sh = sheet_(DASH.T.cmp); sh.clear();
  sh.getRange(1, 1).setValue('ऐप बनाम डैशबोर्ड – हर सेक्शन के आँकड़ों का मिलान (कारण सहित)').setFontWeight('bold').setFontSize(12).setFontColor(DASH.NAVY);
  var H = ['मिलान', 'विद्यालय', 'VT', 'जॉब रोल', 'कक्षा', 'सेक्शन', 'कवरेज % (डैशबोर्ड)', 'कवरेज % (ऐप)', 'घंटे (डैशबोर्ड)', 'घंटे (ऐप)', 'Pace % (डैशबोर्ड)', 'Pace % (ऐप)', 'सत्र (सर्वर)', 'Void (सर्वर)', 'ऐप सारांश समय', 'फ़ोन पर sync बाकी', 'कारण'];
  header_(sh, 3, 1, H);
  var order = { DIFF: 0, NA: 1, OK: 2 };
  var rows = S.slice().sort(function (a, b) { return order[a.match] - order[b.match]; }).map(function (r) {
    return [r.match === 'OK' ? '✓ मेल' : r.match === 'DIFF' ? '✗ अंतर' : '— सारांश नहीं', r.school, r.vt, r.jobRole, r.cls, r.sec, r.cov, r.appCov, r.hours, r.appHours, r.pace, r.appPace, r.sessions, r.voids, r.appAt, r.appPending, r.reason];
  });
  if (rows.length) {
    sh.getRange(4, 1, rows.length, H.length).setValues(rows);
    sh.getRange(4, 1, rows.length, H.length).setBackgrounds(rows.map(function (r) { var c = /✗/.test(r[0]) ? '#F7E1E1' : /—/.test(r[0]) ? '#F5F5F5' : '#FFFFFF'; return H.map(function () { return c; }); }));
  }
  sh.setColumnWidth(17, 520); sh.getRange(4, 17, Math.max(1, rows.length), 1).setWrap(true); sh.setFrozenRows(3);
}
