/**
 * Kaushal Pragati · Snapshot.gs (v1.4) – same project as Code.gs / Admin.gs / Calc.gs.
 * Builds the Dashboard App data once an hour (and on "refresh now"), using the rules set in the Admin app
 * and the curriculum from "KP Curriculum Master". Serves each dashboard user only the part in their scope.
 */
var SNAP_COOLDOWN_MIN = 10, SNAP_FORMAT = 10, RAW_DAYS = 60;   // bump when the snapshot layout changes: an older stored snapshot is then rebuilt
var COMMENT_TAB = ['Comment ID', 'Created', 'By User', 'By Name', 'By Role', 'Target Type', 'Target ID', 'Target Label', 'Section ID', 'VT ID', 'UDISE', 'District', 'VTP', 'Comment', 'Status', 'VT Reply', 'Reply At', 'Closed By', 'Closed At', 'Updated', 'Assigned To', 'Due Date', 'Action Taken'];

function setupSnapshot_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('Comments') || ss.insertSheet('Comments');
  if (sh.getLastRow() < 1 || String(sh.getRange(1, 1).getValue()) !== COMMENT_TAB[0] || String(sh.getRange(1, COMMENT_TAB.length).getValue()) !== COMMENT_TAB[COMMENT_TAB.length - 1]) {
    sh.getRange(1, 1, 1, COMMENT_TAB.length).setValues([COMMENT_TAB]).setFontWeight('bold').setBackground('#5B1E6B').setFontColor('#FFFFFF'); sh.setFrozenRows(1);
  }
  var lg = ss.getSheetByName('Dash_Refresh_Log') || ss.insertSheet('Dash_Refresh_Log');
  if (lg.getLastRow() < 1) lg.getRange(1, 1, 1, 5).setValues([['Time', 'By', 'Trigger', 'Seconds', 'Result']]).setFontWeight('bold');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'hourlySnapshot') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hourlySnapshot').timeBased().everyHours(1).create();
  snapFolder_();
}
function snapFolder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('F_Snapshot');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var root = p.getProperty('PHOTO_ROOT'), f = root ? DriveApp.getFolderById(root).createFolder('KP Dashboard Snapshot') : DriveApp.createFolder('KP Dashboard Snapshot');
  p.setProperty('F_Snapshot', f.getId()); return f;
}
function hourlySnapshot() { buildSnapshot_('auto'); }

/* ---------- helpers ---------- */
function s_date_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Kolkata', 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function s_r1_(x) { return Math.round((Number(x) || 0) * 10) / 10; }
function s_add_(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'); }
function s_week_(iso) { var d = new Date(iso + 'T00:00:00'), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd'); }
function s_fileId_(url) { var m = String(url || '').match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/); return m ? (m[1] || m[2]) : ''; }
function s_ttPeriods_(sec, date) {
  var list = (sec.tt || []).filter(function (t) { return t.from <= date; }).sort(function (a, b) { return a.from < b.from ? 1 : -1; });
  if (!list.length) return null; var wd = new Date(date + 'T00:00:00').getDay();
  return wd === 0 ? 0 : Number(list[0].d[wd - 1]) || 0;
}
function s_km_(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; }
function s_cmpVer_(a, b) { var x = String(a || '0').split('.'), y = String(b || '0').split('.'); for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (Number(x[i]) || 0) - (Number(y[i]) || 0); if (d) return d > 0 ? 1 : -1; } return 0; }
function L2_(t) { return t; }
function L_(t) { return { visit: 'Field visit', guest: 'Guest lecture', ojt: 'OJT', event: 'Assessment' }[t] || t; }
function s_ts_(v) { return v instanceof Date ? v.getTime() : (v ? new Date(v).getTime() || 0 : 0); }

/* ---------- the snapshot ---------- */
/* v1.9.1: snapshot builds have their own lock (not the shared write lock), so VTs can keep sending data meanwhile */
function snapLock_() { try { var l = LockService.getDocumentLock(); if (l) return l; } catch (e) {} return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {} }; }
function buildSnapshot_(by, rules) {
  if (by === 'preview') return buildSnapshotNow_(by, rules);
  var lk = snapLock_(); if (!lk.tryLock(90000)) throw new Error('snapshot busy – try again in a minute');
  try { return buildSnapshotNow_(by, rules); } finally { try { lk.releaseLock(); } catch (e) {} }
}
/* v1.9.1 S3: the built snapshot is also kept in the script cache (in pieces), so the dashboard does not read Drive every time */
var SNAP_PIECE = 30000;
function snapCachePut_(json, at) {
  try {
    var c = CacheService.getScriptCache(), o = {}, n = Math.ceil(json.length / SNAP_PIECE);
    if (n > 300) return;   // very large – Drive only
    for (var i = 0; i < n; i++) o['snap_' + i] = json.slice(i * SNAP_PIECE, (i + 1) * SNAP_PIECE);
    o.snap_n = at + '|' + n; c.putAll(o, 21600);
  } catch (e) {}
}
function snapCacheGet_() {
  try {
    var c = CacheService.getScriptCache(), m = String(c.get('snap_n') || '').split('|'); if (m.length < 2) return null;
    if (m[0] !== String(PropertiesService.getScriptProperties().getProperty('SNAP_AT') || '')) return null;
    var keys = []; for (var i = 0; i < Number(m[1]); i++) keys.push('snap_' + i);
    var got = c.getAll(keys), parts = keys.map(function (k) { return got[k]; });
    if (parts.some(function (x) { return x === null || x === undefined; })) return null;
    return JSON.parse(parts.join(''));
  } catch (e) { return null; }
}
function buildSnapshotNow_(by, rules) {
  var t0 = Date.now(), R = rules || getRules_(), curAll = readCurriculum_(), cur = curAll.cur, T = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  var users = {}; c_read_('Users').forEach(function (u) { users[String(u.UserID)] = { name: String(u['VT Name'] || ''), mobile: String(u.Mobile || '') }; });
  var prof = {}, profU = {}; c_read_('VT_Profile').forEach(function (p) { var r = p._raw; r.vt = String(p['VT ID']); prof[r.vt] = r; if (!profU[r.udise]) profU[r.udise] = r; });
  var stuU = {}; c_read_('Students').forEach(function (s) { var r = s._raw; (stuU[r.udise] = stuU[r.udise] || []).push(r); });
  var sesSec = {}, sesVt = {}, syncVt = {}, syncSec = {};
  var allSes = c_read_('Sessions').map(function (s) { var r = s._raw; r.status = s.Status === 'Void' ? 'void' : (r.status || 'submitted'); r.voidReason = s['Void Reason'] || r.voidReason || ''; r.dupOf = s['Duplicate Of'] || r.dupOf || ''; r._sync = s_ts_(s['Server Synced']); r._vt = String(s['VT ID']); return r; });
  allSes.forEach(function (r) { (sesSec[r.secId] = sesSec[r.secId] || []).push(r); (sesVt[r._vt] = sesVt[r._vt] || []).push(r); if (r._sync > (syncVt[r._vt] || 0)) syncVt[r._vt] = r._sync; if (r._sync > (syncSec[r.secId] || 0)) syncSec[r.secId] = r._sync; });
  var allAct = c_read_('Activities').map(function (a) { var r = a._raw; r.status = a.Status === 'Void' ? 'void' : (r.status || 'submitted'); r._vt = String(a['VT ID']); r._sync = s_ts_(a['Server Synced']); if (r._sync > (syncVt[r._vt] || 0)) syncVt[r._vt] = r._sync; return r; });
  var actSec = {}, planSec = {}; allAct.forEach(function (r) { if (r.status === 'void') return; if (r.stage === 'plan') { (planSec[r.secId] = planSec[r.secId] || []).push(r); return; } (actSec[r.secId] = actSec[r.secId] || []).push(r); });
  var chk = c_read_('Checkins').map(function (c) { var r = c._raw; r._vt = String(c['VT ID']); r.date = r.date || s_date_(c.Date); var s = s_ts_(c['Server Synced']); if (s > (syncVt[r._vt] || 0)) syncVt[r._vt] = s; return r; });
  var chkVt = {}; chk.forEach(function (c) { (chkVt[c._vt] = chkVt[c._vt] || {})[c.date] = 1; });
  // v1.7: school location = median of the VT's check-in GPS points (accuracy ≤ 200 m)
  var home = {}, pts = {}; chk.forEach(function (c) { if (c.lat && (!c.acc || Number(c.acc) <= 200)) (pts[c._vt] = pts[c._vt] || []).push([Number(c.lat), Number(c.lng)]); });
  Object.keys(pts).forEach(function (v) { var a = pts[v], la = a.map(function (x) { return x[0]; }).sort(), ln = a.map(function (x) { return x[1]; }).sort(), m = Math.floor(a.length / 2); home[v] = { lat: la[m], lng: ln[m] }; });
  var labs = {}; c_read_('VE_Lab').forEach(function (l) { labs[l._raw.udise + '|' + l._raw.jr] = l._raw; });
  var appSum = {}; c_read_('Section_Summary').forEach(function (x) { appSum[String(x['Section ID'])] = x._raw; });

  var O = { meta: { format: SNAP_FORMAT, at: Date.now(), today: T, by: by, rulesVer: ver_('RULES_VER'), curVer: ver_('CUR_VER'), rules: R, lists: getLists_() },
    sections: [], los: {}, lo: [], miss: [], pact: [], rem: [], vts: [], weeks: [], sessions: [], acts: [], checkins: [], labs: [], equip: [], orgs: [], experts: [], quality: [], marks: [], low: [], sup: {}, appLatest: APP_VERSION,
    comp: [], cases: [], tracer: [], verif: [], orgx: {} };
  var loUsed = {}, R2 = Object.assign({ verify_practical_pct: 50 }, R);
  // sections: from the Sections tab, plus any section that has entries but is missing there (rebuilt from the entries, marked partial)
  var secRows = c_read_('Sections').map(function (r) { return r._raw; }).filter(function (x) { return x && x.id; }), known = {};
  secRows.forEach(function (x) { known[x.id] = 1; });
  var orphan = {};
  allSes.concat(allAct).forEach(function (f) {
    if (!f.secId || known[f.secId] || f.status === 'void') return;
    var o = orphan[f.secId] = orphan[f.secId] || { id: f.secId, vt: f._vt || c_owner_({ id: f.secId }), udise: String(f.udise || ''), jrName: f.jrName || '', cls: Number(f.cls) || 0, sec: f.sec || '', active: true, partial: true };
    (f.los || []).forEach(function (id) { if (!o.jr) o.jr = String(id).split('-C')[0]; var mc = String(id).match(/-C(\d+)-/); if (!o.cls && mc) o.cls = Number(mc[1]); });
  });
  Object.keys(appSum).forEach(function (k) { var x = appSum[k]; if (known[k] || !x) return; var o = orphan[k] = orphan[k] || { id: k, vt: c_owner_({ id: k }), udise: String(x.udise || ''), jrName: x.jrName || '', cls: Number(x.cls) || 0, sec: x.sec || '', active: true, partial: true }; if (!o.jr) { var j = curAll.jobroles.filter(function (r) { return r.name === o.jrName; })[0]; if (j) o.jr = j.code; } });
  Object.keys(orphan).forEach(function (k) { var o = orphan[k]; if (!o.jr) { var j = curAll.jobroles.filter(function (r) { return r.name === o.jrName; })[0]; if (j) o.jr = j.code; } secRows.push(o); O.quality.push(['nosec', o.id, '', '', o.vt]); });
  secRows.forEach(function (sec) {
    if (sec.active === false) return;
    var c = cur[sec.jr], vt = c_owner_(sec), p = prof[vt] || profU[sec.udise] || {}, u = users[vt] || {};
    if (!sec.udise && p.udise) sec.udise = p.udise;
    var los = c ? c.los.filter(function (l) { return l.c === Number(sec.cls) && l.active !== false; }) : [];
    var studs = (stuU[sec.udise] || []).filter(function (s) { return s.secId === sec.id || (s.prevSecs || []).indexOf(sec.id) >= 0; });
    var active = studs.filter(function (s) { return s.secId === sec.id && s.active !== false; });
    function rosterOn(d) { return studs.filter(function (s) { return (!s.joined || s.joined <= d) && (!s.leftOn || s.leftOn >= d) && (s.secId === sec.id || (s.secTo && s.secTo[sec.id] && s.secTo[sec.id] >= d)); }); }
    var all = sesSec[sec.id] || [], ses = all.filter(function (f) { return f.status !== 'void'; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.created).localeCompare(String(b.created)); });
    var lab = labs[sec.udise + '|' + sec.jr] || null, noLab = lab && lab.lab === 'no';
    var held = 0, pres = 0, poss = 0, last = '', noLabPrac = 0, wk = {};
    ses.forEach(function (f) {
      if (f.date > last) last = f.date;
      var w = s_week_(f.date); wk[w] = wk[w] || { th: 0, pr: 0, rev: 0, held: 0, not: 0, pres: 0, poss: 0 };
      if (!f.held) { wk[w].not++; return; }
      held++; pres += Number(f.present) || 0; poss += Number(f.enrolled) || 0;
      var tt = kpSessionTotals(f); wk[w].th += tt.th; wk[w].pr += tt.pr; wk[w].rev += tt.rev; wk[w].held++; wk[w].pres += Number(f.present) || 0; wk[w].poss += Number(f.enrolled) || 0;
      if (noLab && tt.pr > 0) noLabPrac++;
    });
    var eng = kpLoEngine(los, ses, R2, rosterOn), core = kpSectionCore(eng);
    eng.order.forEach(function (id) {
      var x = eng.map[id], l = x.lo; loUsed[id] = l;
      // [secId, loId, logged h, sessions, state v/c/g/s/n, progress %, theory tick %, why, first, last, flag, theory h, practical h, theory %, practical %, revision h, practical tick %]
      O.lo.push([sec.id, l.id, s_r1_(x.A), x.n, x.st, x.pct, Math.round(x.tickT * 100), x.why, x.first, x.lastDate, x.rush ? 'rush' : x.drag ? 'drag' : x.full ? 'full' : '', s_r1_(x.thA), s_r1_(x.prA), x.thPct, x.prPct, s_r1_(x.rev), Math.round(x.tickP * 100)]);
      if (x.rush) O.quality.push(['rush', sec.id, l.id, x.lastDate, s_r1_(x.A) + '/' + x.plan.ph]);
      if (x.drag) O.quality.push(['drag', sec.id, l.id, x.lastDate, s_r1_(x.A) + '/' + x.plan.ph]);
      if (x.full) O.quality.push(['full', sec.id, l.id, x.lastDate, s_r1_(x.A) + '/' + x.plan.ph]);
    });
    var P = core.P, C = core.C, hours = core.useful, cov = c_pct_(C, P);
    var y = new Date(T + 'T00:00:00').getMonth() < 3 ? Number(T.slice(0, 4)) - 1 : Number(T.slice(0, 4));
    var ts = sec.start || p.termStart || (y + '-' + R.term_start_default), te = p.termEnd || ((y + 1) + '-' + R.term_end_default);
    ts = String(ts).slice(0, 10); te = String(te).slice(0, 10);
    var total = Math.max(1, c_days_(ts, te)), gone = c_days_(ts, T), el = Math.max(0, Math.min(1, gone / total));
    var expd = P * el, pace = expd > 0 ? Math.round(hours / expd * 100) : null, cvt = el > 0 ? Math.round(cov / (el * 100) * 100) : null;
    var status = pace === null ? 'na' : pace >= R.pace_green ? 'ok' : pace >= R.pace_amber ? 'slow' : 'behind';
    var eta = (hours > 0 && gone > 0) ? s_add_(ts, Math.round(gone * P / hours)) : '';
    // timetable: scheduled vs held periods, reasons, entries missing after the back-date window
    var schedP = 0, heldP = 0, missN = 0, reasons = {}, byDate = {}, ttFrom = (sec.tt || []).map(function (t) { return t.from; }).sort()[0] || '';
    all.forEach(function (f) { if (f.status !== 'void') byDate[f.date] = f; });
    if (ttFrom) {
      var cutoff = s_add_(T, -(Number(R.backdate_days) || 2) - 1);
      for (var dd = ttFrom > ts ? ttFrom : ts, guard = 0; dd <= T && guard < 400; dd = s_add_(dd, 1), guard++) {
        var sp = s_ttPeriods_(sec, dd); if (!sp) continue;
        schedP += sp; var fx = byDate[dd];
        if (fx && fx.held) heldP += Math.min(sp, Number(fx.periods) || sp);
        else if (fx) { var rc = fx.reason || 'Other'; reasons[rc] = (reasons[rc] || 0) + sp; }
        else if (dd <= cutoff) { missN++; O.miss.push([sec.id, dd, sp]); }
      }
      all.forEach(function (f) { if (f.status !== 'void' && f.held && f.ttReason) O.quality.push(['ttdiff', sec.id, f.id, f.date, f.ttReason + ' · ' + (f.periods || 0) + '/' + (f.ttPeriods === undefined ? '?' : f.ttPeriods)]); });
    }
    // activities
    var acts = actSec[sec.id] || [], evs = c ? c.events.filter(function (e) { return e.c === Number(sec.cls); }) : [];
    var evDone = 0, evReq = 0, actPending = 0, actTotal = 0;
    evs.filter(function (e) { return e.name !== 'Field visit' && !/^On-the-job/.test(e.name); }).forEach(function (e) {
      var d = acts.filter(function (a) { return a.atype === 'event' && a.eventId === e.id; }).length, rq = e.req || 1;
      evDone += Math.min(d, rq); evReq += rq; actTotal++;
      if (d < rq) { actPending++; O.pact.push([sec.id, 'event', e.part.split(' – ')[0] + ' · ' + e.name, d, rq]); }
    });
    var plans = planSec[sec.id] || [], fvPlan = plans.filter(function (a) { return a.atype === 'visit'; }).length, ojtPlan = plans.filter(function (a) { return a.atype === 'ojt'; }).length;
    var fvE = evs.filter(function (e) { return e.name === 'Field visit'; })[0], fvReq = fvE ? (fvE.req || R.field_visit_default) : R.field_visit_default, fvDone = acts.filter(function (a) { return a.atype === 'visit'; }).length;
    actTotal++; if (fvDone < fvReq) { actPending++; O.pact.push([sec.id, 'visit', 'Field / exposure visit', fvDone, fvReq, fvPlan]); }
    var ojt = acts.filter(function (a) { return a.atype === 'ojt'; }).length, hasOjt = evs.some(function (e) { return /^On-the-job/.test(e.name); });
    if (hasOjt) { actTotal++; if (!ojt) { actPending++; O.pact.push([sec.id, 'ojt', 'OJT / Internship', 0, 1, ojtPlan]); } }
    plans.forEach(function (a) { if (a.atype === 'ojt' && a.supMobile) O.sup[a.id] = String(a.supMobile); var due = a.atype === 'ojt' ? (a.endDate || a.date) : a.date; if (due < T) O.quality.push([a.atype === 'ojt' ? 'ojtlate' : 'visitlate', sec.id, a.id, due, (a.place || '') + ' · ' + L_(a.atype)]); });
    // assessments: marks per event, low scorers (KP ID only), coverage at the time of a year-end assessment
    acts.filter(function (a) { return a.atype === 'event' && (a.evKind === 'marks' || a.evKind === 'cce') && Number(a.maxMarks) > 0; }).forEach(function (a) {
      var ps = a.perStudent || {}, ks = Object.keys(ps).filter(function (k) { return ps[k] !== '' && !isNaN(Number(ps[k])); }), mx = Number(a.maxMarks), tot = 0, low = 0;
      ks.forEach(function (k) { var m = Number(ps[k]); tot += m; if (m < mx * 0.33) { low++; O.low.push([sec.id, k, a.eventName || '', m, mx, a.date]); } });
      O.marks.push([sec.id, a.id, a.eventId || '', a.eventName || '', a.date, mx, ks.length, ks.length ? s_r1_(tot / ks.length / mx * 100) : null, low, a.cov ? a.cov.cov : '', a.yearEnd ? 'ALL' : (a.units || []).join(','), a.evKind, a.reexam || '']);
      if (ks.length >= 5 && ks.every(function (k) { return Number(ps[k]) === Number(ps[ks[0]]); })) O.quality.push(['samemk', sec.id, a.id, a.date, (a.eventName || '') + ' · ' + ps[ks[0]] + '/' + mx]);
    });
    acts.filter(function (a) { return a.atype === 'event'; }).forEach(function (a) {
      if (a.yearEnd && a.cov && a.cov.cov < (Number(R.exam_min_coverage) || 80)) O.quality.push(['lowcov', sec.id, a.id, a.date, (a.eventName || '') + ' · ' + a.cov.cov + '%']);
      if (a.reexam) O.quality.push(['retest', sec.id, a.id, a.date, (a.eventName || '') + ' · ' + a.reexam]);
      if ((a.untaught || []).length) O.quality.push(['untaught', sec.id, a.id, a.date, (a.eventName || '') + ' · ' + a.untaught.join(', ').replace(/\|/g, '-')]);
    });
    acts.forEach(function (a) {
      var h = Number(a.hours) || 0;
      if (a.atype === 'visit' && a.t1 && (h < 1 || h > 8)) O.quality.push(['durodd', sec.id, a.id, a.date, L_('visit') + ' ' + h + ' h']);
      if (a.atype === 'guest' && h && (h < 0.5 || h > 3)) O.quality.push(['durodd', sec.id, a.id, a.date, L_('guest') + ' ' + h + ' h']);
      if (a.atype === 'visit' && a.t1) {
        if (!a.geo || !a.geo.lat) O.quality.push(['visitnogps', sec.id, a.id, a.date, a.place || '']);
        else { var hm = home[vt]; if (hm) { var km = s_km_(hm.lat, hm.lng, a.geo.lat, a.geo.lng); if (km < (Number(R.visit_near_km) || 1)) O.quality.push(['visitnear', sec.id, a.id, a.date, (a.place || '') + ' · ' + s_r1_(km) + ' km']); } }
      }
      if (a.atype === 'ojt' && a.supMobile) O.sup[a.id] = String(a.supMobile);
    });
    var gl = acts.filter(function (a) { return a.atype === 'guest'; }).length;
    // students
    var taught = eng.order.filter(function (id) { return eng.map[id].n > 0; }).sort(function (a, b) { return eng.map[a].first < eng.map[b].first ? -1 : 1; });
    var denom = taught.reduce(function (s2, id) { return s2 + eng.map[id].plan.ph; }, 0), expSum = 0, expN = 0, remedial = 0, girls = 0;
    active.forEach(function (st) {
      if (st.gender === 'F') girls++;
      var got = 0, miss = 0, run = 0, maxRun = 0;
      taught.forEach(function (id) { var x = eng.map[id]; if (x.present[st.id]) { got += x.plan.ph; run = 0; } else { miss++; run++; maxRun = Math.max(maxRun, run); } });
      var heldFor = ses.filter(function (f) { return f.held && (!st.joined || st.joined <= f.date); }), pr = heldFor.filter(function (f) { return (f.absent || []).indexOf(st.id) < 0; }).length;
      if (denom > 0) {
        var e = c_pct_(got, denom); expSum += e; expN++;
        if (e < R.remedial_exposure_pct || maxRun >= R.remedial_consecutive) { remedial++; O.rem.push([sec.id, st.id, st.gender || '', e, c_pct_(pr, heldFor.length), miss, maxRun]); }
      }
    });
    // weekly rows: [secId, week, hours (th+pr), theory, practical, held, not held, present, possible, revision]
    Object.keys(wk).forEach(function (w) { var x = wk[w]; O.weeks.push([sec.id, w, s_r1_(x.th + x.pr), s_r1_(x.th), s_r1_(x.pr), x.held, x.not, x.pres, x.poss, s_r1_(x.rev)]); });
    // app vs server
    var ap = appSum[sec.id], match = 'NA', diff = [], voids = all.length - ses.length;
    if (ap) {
      if (Math.abs((ap.cov || 0) - cov) > 0.5) diff.push('cov ' + ap.cov + '/' + cov);
      if (Math.abs((ap.hours || 0) - s_r1_(hours)) > 0.1) diff.push('hrs ' + ap.hours + '/' + s_r1_(hours));
      if (ap.pace !== null && ap.pace !== undefined && pace !== null && Math.abs(ap.pace - pace) > 1) diff.push('pace ' + ap.pace + '/' + pace);
      match = diff.length ? 'DIFF' : 'OK';
      if (diff.length) {
        if (ap.engine !== 2) diff.push('old app version');
        if (ap.pending > 0) diff.push('pending ' + ap.pending);
        if (ap.sessions !== undefined && ap.sessions !== ses.length) diff.push('sessions ' + ap.sessions + '/' + ses.length);
        if (ap.at && syncSec[sec.id] && new Date(ap.at).getTime() < syncSec[sec.id] - 5 * 60000) diff.push('stale');
      }
    }
    O.sections.push({ id: sec.id, vt: vt, vtName: u.name || p.name || '', udise: String(sec.udise || ''), school: p.school || '', district: p.district || '', block: p.block || '', vtp: p.vtp || '', partial: !!sec.partial,
      sector: sec.sector || (curAll.jobroles.filter(function (j) { return j.code === sec.jr; })[0] || {}).sector || '', jr: sec.jr || '', jrName: sec.jrName || (c && c.name) || sec.jr || '?', cls: Number(sec.cls), sec: sec.sec,
      students: active.length, girls: girls, P: s_r1_(P), C: s_r1_(C), cov: cov, PA: s_r1_(core.PA), CA: s_r1_(core.CA), PB: s_r1_(core.PB), CB: s_r1_(core.CB),
      thP: s_r1_(core.thP), thA: s_r1_(core.thU), prP: s_r1_(core.prP), prA: s_r1_(core.prU), thRaw: s_r1_(core.thA), prRaw: s_r1_(core.prA), hours: s_r1_(hours),
      total: s_r1_(core.total), rev: s_r1_(core.rev), extra: s_r1_(core.extra), inactive: s_r1_(core.inactive), planFix: core.fix,
      ts: ts, te: te, el: Math.round(el * 1000) / 10, expected: s_r1_(expd), pace: pace, status: status, cvt: cvt, fast: cvt !== null && cvt > R.fast_pct, eta: eta,
      held: held, notHeld: ses.length - held, att: c_pct_(pres, poss), exp: expN ? s_r1_(expSum / expN) : null, remedial: remedial, lo: core.cnt, loTotal: los.length,
      evDone: evDone, evReq: evReq, fvDone: fvDone, fvReq: fvReq, ojt: ojt, hasOjt: hasOjt, gl: gl, actPending: actPending, actTotal: actTotal, last: last,
      lab: lab ? lab.lab : '', labReason: lab ? (lab.reason === 'Other' ? (lab.reasonOther || 'Other') : lab.reason) || '' : '', noLabPrac: noLabPrac,
      tt: !!ttFrom, schedP: schedP, heldP: heldP, heldPct: schedP ? c_pct_(heldP, schedP) : null, missN: missN, reasons: reasons,
      app: ap ? { cov: ap.cov, hours: ap.hours, pace: ap.pace, at: ap.at, pending: ap.pending, ver: ap.appVersion } : null, match: match, diff: diff.join('; '), sessions: ses.length, voids: voids });
    if (noLabPrac) O.quality.push(['nolab', sec.id, '', last, String(noLabPrac)]);
    if (match === 'DIFF') O.quality.push(['appdiff', sec.id, '', '', diff.join('; ')]);
  });
  // LO dictionary: [part, unit, unit name, LO no, outcome, Hindi title, planned h, planned theory, planned practical, practical LO 0/1, curriculum hours fixed ('split'/'scale'/'')]
  Object.keys(loUsed).forEach(function (id) { var l = loUsed[id], pl = kpPlan(l); O.los[id] = [l.p, l.u, l.un, l.n, l.s, l.h || '', pl.ph, s_r1_(pl.th), s_r1_(pl.pr), pl.needPr ? 1 : 0, pl.fix]; });
  var secById = {}; O.sections.forEach(function (s) { secById[s.id] = s; });

  // sessions (for profile, photos, quality) – only sections that are in the snapshot
  allSes.forEach(function (f) {
    if (!secById[f.secId]) return;
    var tt = kpSessionTotals(f);
    O.sessions.push([f.id, f.secId, f.date, f.held ? 1 : 0, f.held ? s_r1_(f.hours) : 0, f.stype || '', (f.los || []).join(','), f.present || 0, f.enrolled || 0, s_fileId_(f.photo), f.late ? 1 : 0, (f.warnings || []).join('; '), f.status === 'void' ? 1 : 0, f.voidReason || '', f.reason ? f.reason + (f.reasonOther ? ': ' + f.reasonOther : '') : '', String(f.remarks || '').slice(0, 200), s_r1_(tt.th), s_r1_(tt.pr), s_r1_(tt.rev)]);
    if (f.status === 'void') { O.quality.push(['void', f.secId, f.id, f.date, f.voidReason || '']); return; }
    if (f.dupOf) O.quality.push(['dup', f.secId, f.id, f.date, String(f.dupOf)]);
    if (f.late) O.quality.push(['late', f.secId, f.id, f.date, '']);
    if (f.held && tt.pr > 0 && !f.photo) O.quality.push(['nophoto', f.secId, f.id, f.date, '']);
  });
  allAct.forEach(function (a) {
    if (!secById[a.secId]) return;
    // [0 id, secId, type, date, end, event, orgId, place, expertId, person, topic, present, enrolled, days, photo, void, 16 stage, units, hours, rating, cov %, re-test, year-end 1/0, supervisor name]
    O.acts.push([a.id, a.secId, a.atype, a.date, a.endDate || '', a.eventName || '', a.orgId || '', a.place || '', a.expertId || '', a.person || '', a.topic || '', a.present || 0, a.enrolled || 0, a.days || '', s_fileId_(a.photo), a.status === 'void' ? 1 : 0,
      a.stage === 'plan' ? 'plan' : 'done', a.yearEnd ? 'ALL' : (a.units || []).join(','), Number(a.hours) || 0, a.rating || '', a.cov ? a.cov.cov : '', a.reexam || '', a.yearEnd ? 1 : 0, a.supName || '']);
  });
  // v1.7: same photo used in two records · many back-dated entries sent on one day · app version per VT
  var ph = {}, R3 = Number(R.bulk_backdate_n) || 5, back = {}, appV = {};
  function seen_(hash, vt, secId, id, date, kind) { if (!hash) return; (ph[hash] = ph[hash] || []).push([vt, secId, id, date, kind]); }
  allSes.forEach(function (f) { if (f.status === 'void' || !secById[f.secId]) return; seen_(f.phash, f._vt, f.secId, f.id, f.date, 'session'); });
  allAct.forEach(function (a) { if (a.status === 'void' || !secById[a.secId]) return; seen_(a.phash, a._vt, a.secId, a.id, a.date, a.atype); });
  chk.forEach(function (c) { seen_(c.phash, c._vt, '', c.id, c.date, 'checkin'); });
  Object.keys(ph).forEach(function (k) { var L2 = ph[k]; if (L2.length < 2) return; L2.forEach(function (x, i) { var o = L2[i ? 0 : 1]; O.quality.push(['dupphoto', x[1], x[2], x[3], x[0] + ' · ' + x[4] + ' = ' + o[4] + ' ' + o[3] + ' (' + o[2] + ')']); }); });
  allSes.concat(allAct).forEach(function (f) {
    var vt = f._vt, at = f.submittedAt ? Number(f.submittedAt) : s_ts_(f.created); if (!vt || !at || f.status === 'void' || f.stage === 'plan') return;
    var sd = Utilities.formatDate(new Date(at), 'Asia/Kolkata', 'yyyy-MM-dd');
    if (f.date && f.date < s_add_(sd, -1)) { var b = back[vt + '|' + sd] = back[vt + '|' + sd] || { n: 0, sec: f.secId, ids: [] }; b.n++; b.ids.push(f.date); }
    if (f.appVer && (!appV[vt] || s_cmpVer_(f.appVer, appV[vt].v) > 0 || at > appV[vt].at)) appV[vt] = { v: f.appVer, at: at };
  });
  chk.forEach(function (c) { var at = s_ts_(c.created); if (c.appVer && (!appV[c._vt] || at > appV[c._vt].at)) appV[c._vt] = { v: c.appVer, at: at }; });
  // ---------- v1.9 C1 + C2: competency per unit and remedial cases ----------
  var recs = c_read_('Records').map(function (x) { var r = x._raw; r._vt = String(x['VT ID']); return r; }).filter(function (r) { return r.status !== 'void' && (!r.secId || secById[r.secId] || r.type === 'tracer'); });
  recs.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (Number(a.submittedAt) || 0) - (Number(b.submittedAt) || 0); });
  var ev9 = [], lastLv = {};
  recs.filter(function (r) { return r.type === 'competency'; }).forEach(function (r) {
    var c3 = { C: 0, N: 0, A: 0 }; Object.keys(r.perStudent || {}).forEach(function (k) { var l = r.perStudent[k]; c3[l] = (c3[l] || 0) + 1; if (l !== 'A') { lastLv[r.secId + '|' + r.unit + '|' + k] = l; ev9.push({ sec: r.secId, s: k, k: r.unit, t: l, d: r.date }); } });
    if (!r.re) {
      O.comp.push([r.secId, r.unit, r.date, c3.C, c3.N, c3.A, r.id]);
      var pres = c3.C + c3.N; if (pres >= 5 && !c3.N) O.quality.push(['allcomp', r.secId, r.id, r.date, String(r.unit).replace('|', '-') + ' · ' + c3.C + '/' + pres]);
      if (Number(r.durationSec) && Number(r.durationSec) < 60 && pres >= 5) O.quality.push(['fastcomp', r.secId, r.id, r.date, String(r.unit).replace('|', '-') + ' · ' + r.durationSec + ' s']);
    }
  });
  allAct.forEach(function (a) { if (a.status === 'void' || a.atype !== 'event' || !secById[a.secId] || !(Number(a.maxMarks) > 0)) return; Object.keys(a.perStudent || {}).forEach(function (k) { var m = Number(a.perStudent[k]); if (!isNaN(m) && m < Number(a.maxMarks) * 0.33) ev9.push({ sec: a.secId, s: k, k: 'EV:' + a.eventId, t: 'N', d: a.date }); }); });
  ev9.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  var cs9 = {}; ev9.forEach(function (e) { var k = e.sec + '|' + e.s + '|' + e.k, o = cs9[k]; if (e.t === 'N') { if (!o || o.c) cs9[k] = { sec: e.sec, s: e.s, k: e.k, f: e.d, c: '' }; } else if (o && !o.c) o.c = e.d; });
  var remS = {}; recs.filter(function (r) { return r.type === 'remedial'; }).forEach(function (r) { (r.students || []).forEach(function (st) { (r.units || []).forEach(function (u) { var k = r.secId + '|' + st + '|' + u; remS[k] = (remS[k] || 0) + 1; }); }); });
  Object.keys(cs9).forEach(function (k) { var o = cs9[k]; O.cases.push([o.sec, o.s, o.k, o.f, o.c, remS[k] || 0, o.c ? c_days_(o.f, o.c) : c_days_(o.f, T)]); });
  // ---------- v1.9 C3: alumni follow-up (no phone numbers in the dashboard) ----------
  var stuSec = {}; c_read_('Students').forEach(function (x) { var r = x._raw; stuSec[r.id] = r; });
  recs.filter(function (r) { return r.type === 'tracer'; }).forEach(function (r) { var st = stuSec[r.stuId] || {}, sc = secById[r.secId || st.secId]; if (!sc) return; O.tracer.push([sc.id, r.stuId, r.round, r.date, r.contacted, r.now || '', r.sameSector || '', r.income || '', st.passYear || '']); });
  var alumni = Object.keys(stuSec).filter(function (k) { var r = stuSec[k]; return r.status === 'passout' && secById[r.secId]; });
  O.alumni = alumni.map(function (k) { var r = stuSec[k]; return [r.secId, k, r.leftOn || '', r.tracerConsent ? 1 : 0, r.passYear || '']; });
  // ---------- v1.9 C4: partnership details + "join again" answers ----------
  c_read_('Organisations').forEach(function (o) { var r = o._raw; O.orgx[r.id] = [r.mou || '', r.mouDate || '', r.seats === undefined ? '' : r.seats, s_fileId_(r.mouPhoto)]; });
  // v2.0.1: "join again next year" = one answer per school, kept in the organisation master
  c_read_('Organisations').forEach(function (o) { var g = s_again_(o._raw.again); if (g) (O.orgx[o._raw.id] = O.orgx[o._raw.id] || ['', '', '', '']).push(g); });
  // ---------- v1.9 B1: field verification – compared with the VT's own entries of that day ----------
  var sesBy = {}; allSes.forEach(function (f) { if (f.status !== 'void') sesBy[f.secId + '|' + f.date] = f; });
  var chkBy = {}; chk.forEach(function (c) { chkBy[c._vt + '|' + c.date] = c; });
  c_read_('Verifications').forEach(function (x) {
    var v = x._raw, sc = secById[v.secId]; if (!sc) return;
    var vt = c_owner_(sc), f = sesBy[v.secId + '|' + v.date], ck = chkBy[vt + '|' + v.date], score = 100, why = [];
    var held = f && f.held !== false, headApp = held ? Number(f.present) || 0 : null, headV = Number(v.head);
    if (v.vtPresent === 'no' && (held || ck)) { score -= 50; why.push('VT absent but entry made'); }
    if (v.running === 'yes' && !held) { score -= 30; why.push('class seen, no session entry'); }
    if (v.running === 'no' && held) { score -= 30; why.push('no class seen, session entered'); }
    var diff = held && v.running === 'yes' && headV > 0 ? Math.round(Math.abs(headApp - headV) / headV * 100) : null;
    if (diff !== null && diff > 20) { score -= 25; why.push('attendance diff ' + diff + '%'); } else if (diff !== null && diff > 10) { score -= 10; why.push('attendance diff ' + diff + '%'); }
    var loM = held && v.lo ? ((f.los || []).indexOf(v.lo) >= 0 ? 1 : 0) : '';
    if (loM === 0) { score -= 15; why.push('LO differs'); }
    if (v.vtPresent === 'yes' && !ck) { score -= 10; why.push('no check-in'); }
    var hm = home[vt], km = hm && v.geo && v.geo.lat ? s_r1_(s_km_(hm.lat, hm.lng, v.geo.lat, v.geo.lng)) : '';
    if (km !== '' && km > 1) { score -= 10; why.push('verifier ' + km + ' km from school'); }
    score = Math.max(0, score);
    var asked = (v.students || []).filter(function (q) { return q.r && q.r !== 'absent'; }), right = asked.filter(function (q) { return q.r === 'right'; }).length, part = asked.filter(function (q) { return q.r === 'part'; }).length;
    var stuPct = asked.length ? Math.round((right + part / 2) / asked.length * 100) : null;
    O.verif.push([v.id, v.secId, v.date, v.byName || v.by, v.role || '', score, v.vtPresent, v.running, isNaN(headV) ? '' : headV, headApp === null ? '' : headApp, loM, held ? 1 : 0, ck ? 1 : 0, km, stuPct, asked.length, s_fileId_(v.photo), v.remarks || '', vt, why.join('; '), v.lab || '']);
    if (score < 70) O.quality.push(['vermis', v.secId, v.id, v.date, score + ' · ' + why.join('; ')]);
  });
  // v1.8 B6: one phone used by two or more VTs · check-in outside school hours
  var dev = {}; allSes.concat(allAct).concat(chk).forEach(function (f) { if (f.devId && f._vt) (dev[f.devId] = dev[f.devId] || {})[f._vt] = f.date || ''; });
  Object.keys(dev).forEach(function (d) { var v = Object.keys(dev[d]); if (v.length > 1) v.forEach(function (x) { O.quality.push(['shareddev', '', '', dev[d][x], x + ' · इसी फ़ोन पर (same phone): ' + v.filter(function (y) { return y !== x; }).join(', ')]); }); });
  var tf = String(R.checkin_from || '07:00'), tt = String(R.checkin_to || '16:00');
  chk.forEach(function (c) { if (c.time && (c.time < tf || c.time > tt)) O.quality.push(['oddtime', '', c.id, c.date, c._vt + ' · ' + c.time]); });
  Object.keys(back).forEach(function (k) { var b = back[k], p2 = k.split('|'); if (b.n >= R3) O.quality.push(['bulkback', '', '', p2[1], p2[0] + ' · ' + b.n + ' ' + 'entries · ' + b.ids.sort()[0] + '…' + b.ids.sort().pop()]); });
  // VT compliance
  var secByVt = {}; O.sections.forEach(function (s) { (secByVt[s.vt] = secByVt[s.vt] || []).push(s); });
  var pendVt = {}; Object.keys(appSum).forEach(function (k) { var a = appSum[k]; if (a && secById[k]) pendVt[secById[k].vt] = (pendVt[secById[k].vt] || 0) + (Number(a.pending) || 0); });
  Object.keys(prof).forEach(function (vt) {
    var p = prof[vt], u = users[vt] || {}, mine = (sesVt[vt] || []).filter(function (f) { return f.status !== 'void'; }), last = '', late = 0, voids = (sesVt[vt] || []).length - mine.length;
    mine.forEach(function (f) { if (f.date > last) last = f.date; if (f.late) late++; });
    var days = Object.keys(chkVt[vt] || {}).sort(), start = p.setupAt ? Utilities.formatDate(new Date(p.setupAt), 'Asia/Kolkata', 'yyyy-MM-dd') : (days[0] || T);
    var wd = 0; for (var d = start; d <= T && wd < 400; d = s_add_(d, 1)) if (new Date(d + 'T00:00:00').getDay() !== 0) wd++;
    var hs = last ? Math.round((Date.now() - new Date(last + 'T12:00:00').getTime()) / 36e5) : null;
    O.vts.push({ vt: vt, name: u.name || p.name || '', mobile: u.mobile || p.mobile || '', udise: String(p.udise || ''), school: p.school || '', district: p.district || '', block: p.block || '', vtp: p.vtp || '',
      sections: (secByVt[vt] || []).length, last: last, hoursSince: hs, today: !!(chkVt[vt] || {})[T], checkinDays: days.length, workDays: wd, checkinPct: c_pct_(days.length, wd),
      schedP: (secByVt[vt] || []).reduce(function (t, x) { return t + x.schedP; }, 0), heldP: (secByVt[vt] || []).reduce(function (t, x) { return t + x.heldP; }, 0), missN: (secByVt[vt] || []).reduce(function (t, x) { return t + x.missN; }, 0), tt: (secByVt[vt] || []).some(function (x) { return x.tt; }),
      entries: mine.length, late: late, latePct: c_pct_(late, mine.length), voids: voids, lastSync: syncVt[vt] || 0, pending: pendVt[vt] || 0, appVer: appV[vt] ? appV[vt].v : '' });
    if (appV[vt] && s_cmpVer_(appV[vt].v, APP_VERSION) < 0) O.quality.push(['oldapp', '', '', '', vt + ' · ' + appV[vt].v + ' < ' + APP_VERSION]);
  });
  chk.forEach(function (c) {
    var p = prof[c._vt]; if (!p) return;
    O.checkins.push([c._vt, c.date, c.time || '', c.acc || '', s_fileId_(c.selfie)]);
    if (!c.lat) O.quality.push(['nogps', '', c.id || '', c.date, c._vt + ' · ' + (c.locError || '—')]);
    else if (Number(c.acc) > 200) O.quality.push(['gps', '', c.id || '', c.date, c._vt + ' · ' + Math.round(c.acc) + ' m']);
  });
  // lab + equipment
  Object.keys(labs).forEach(function (k) { var l = labs[k], p = profU[l.udise] || {}; O.labs.push([String(l.udise), l.jr, l.jrName || l.jr, l.lab, l.reason === 'Other' ? (l.reasonOther || 'Other') : (l.reason || ''), l.remarks || '', p.district || '', p.vtp || '']); });
  c_read_('Equipment').forEach(function (e) { var r = e._raw; O.equip.push([String(r.udise), r.jr, r.item, r.status || '', r.custom ? 1 : 0]); });
  // industry
  c_read_('Organisations').forEach(function (o) { var r = o._raw; O.orgs.push([r.id, r.district || '', r.block || '', r.name || '', r.otype || '', (r.sectors || []).join(', '), (r.offers || []).join(', '), r.createdBy || '']); });
  c_read_('Experts').forEach(function (x) { var r = x._raw; O.experts.push([r.id, r.district || '', r.name || '', r.designation || '', r.shop ? 'Independent' : 'Org', r.orgName || r.shop || '', r.expertise || '', r.indDistrict || r.district || '', r.createdBy || '', s_again_(r.again) || '']); });

  try { if (typeof snapV2_ === 'function') snapV2_(O, { stuU: stuU, prof: prof, T: T }); } catch (e) { O.v2err = String(e && e.message || e); }   // v2.0 P4
  if (by === 'preview') return O;
  var json = JSON.stringify(O), f = snapFolder_(), it = f.getFilesByName('snapshot.json');
  if (it.hasNext()) it.next().setContent(json); else f.createFile('snapshot.json', json, 'application/json');
  PropertiesService.getScriptProperties().setProperty('SNAP_AT', String(O.meta.at));
  try { CacheService.getScriptCache().remove('snap_meta'); } catch (e) {}
  snapCachePut_(json, String(O.meta.at));
  if (by === 'preview') return O;
  var lg = sheet_('Dash_Refresh_Log'); if (lg) lg.appendRow([new Date(), by, by === 'auto' ? 'hourly' : 'button', Math.round((Date.now() - t0) / 100) / 10, O.sections.length + ' sections']);
  return O;
}
function readSnapshot_() {
  var C = snapCacheGet_(); if (C && C.meta && C.meta.format === SNAP_FORMAT) return C;
  var it = snapFolder_().getFilesByName('snapshot.json');
  if (!it.hasNext()) return buildSnapshot_('first');
  var O = null; try { O = JSON.parse(it.next().getBlob().getDataAsString()); } catch (e) { O = null; }
  if (!O || !O.meta || O.meta.format !== SNAP_FORMAT) return buildSnapshot_('format');   // made by an older version – rebuild
  snapCachePut_(JSON.stringify(O), String(O.meta.at));
  return O;
}

/* ---------- scope: what one dashboard user may see ---------- */
function scopeOf_(a) {
  var parts = String(a.scope || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (a.role === 'SuperAdmin' || a.role === 'StateViewer' || a.role === 'PMUViewer' || parts.indexOf('ALL') >= 0) return { all: true };
  if (a.role === 'HOSViewer') { var uu = {}; parts.forEach(function (x) { uu[normUdise_(x)] = 1; }); return { udise: uu }; }   // v2.0 C-05: principal sees own school
  if (a.role === 'VCViewer') { var dd = {}; parts.forEach(function (x) { dd[x.toUpperCase()] = 1; }); return { district: dd }; }
  if (a.role === 'DistrictViewer' || a.role === 'Verifier') { var d = {}; parts.forEach(function (x) { d[x.toUpperCase()] = 1; }); return { district: d }; }
  if (a.role === 'VTPViewer') { var v = {}; parts.forEach(function (x) { v[x] = 1; }); return { vtp: v }; }
  return { none: true };
}
function inScope_(sc, district, vtp, udise) {
  if (sc.all) return true; if (sc.none) return false;
  if (sc.udise) return !!sc.udise[normUdise_(udise)];
  if (sc.district) return !!sc.district[String(district || '').toUpperCase()];
  return !!sc.vtp[String(vtp || '')];
}
function scopedSnapshot_(a) {
  var O = readSnapshot_(), sc = scopeOf_(a), sup = a.role === 'SuperAdmin';
  if (sc.all && sup) return O;
  var keep = {}, vts = {}, ud = {};
  O.sections = O.sections.filter(function (s) { var k = inScope_(sc, s.district, s.vtp, s.udise); if (k) { keep[s.id] = 1; vts[s.vt] = 1; ud[s.udise] = 1; } return k; });
  function bySec(arr, i) { return (arr || []).filter(function (r) { return keep[r[i]]; }); }
  O.marks = bySec(O.marks, 0); O.low = bySec(O.low, 0); O.comp = bySec(O.comp || [], 0); O.cases = bySec(O.cases || [], 0); O.tracer = bySec(O.tracer || [], 0); O.alumni = bySec(O.alumni || [], 0); O.verif = bySec(O.verif || [], 1); if (!sup) O.sup = {};   // supervisor mobile numbers: Super Admin only
  O.lo = bySec(O.lo, 0); O.miss = bySec(O.miss, 0); O.pact = bySec(O.pact, 0); O.rem = bySec(O.rem, 0); O.weeks = bySec(O.weeks, 0); O.sessions = bySec(O.sessions, 1); O.acts = bySec(O.acts, 1);
  ['vts', 'checkins', 'labs', 'equip', 'orgs', 'experts', 'quality', 'miss', 'lo', 'pact', 'rem', 'weeks', 'sessions', 'acts'].forEach(function (k) { O[k] = O[k] || []; }); O.los = O.los || {};
  O.vts = O.vts.filter(function (v) { return vts[v.vt] || inScope_(sc, v.district, v.vtp); });
  O.vts.forEach(function (v) { vts[v.vt] = 1; });
  if (O.v2) {   // v2.0: department lists, school master and day log only for the user's area
    var V = O.v2, sch = {};
    Object.keys(V.schools || {}).forEach(function (u) { var x = V.schools[u]; if (ud[u] || (sc.district && sc.district[String(x.district).toUpperCase()])) sch[u] = sup ? x : Object.assign({}, x, { hosMobile: '' }); });
    V.schools = sch; V.map.schools = (V.map.schools || []).filter(function (r) { return sch[r[0]] || ud[r[0]]; });
    var dl = {}; Object.keys(V.daylog || {}).forEach(function (k) { if (vts[k]) dl[k] = V.daylog[k]; }); V.daylog = dl;
    ['books', 'exit'].forEach(function (k) { var o = {}; Object.keys(V[k] || {}).forEach(function (id) { if (keep[id]) o[id] = V[k][id]; }); V[k] = o; });
    V.hos = Object.keys(sch).filter(function (u) { return sch[u].hos; }).length;
    if (!sup) O.sections.forEach(function (s) { s.hosMobile = ''; });
  }
  O.checkins = O.checkins.filter(function (c) { return vts[c[0]]; }).map(function (c) { return sup ? c : [c[0], c[1], c[2], c[3], '']; });   // selfies: Super Admin only
  O.labs = O.labs.filter(function (l) { return ud[l[0]] || inScope_(sc, l[6], l[7]); });
  O.equip = O.equip.filter(function (e) { return ud[e[0]]; });
  if (!sc.all) {
    var ds = {}; O.sections.forEach(function (s) { ds[String(s.district).toUpperCase()] = 1; });
    O.orgs = O.orgs.filter(function (o) { return ds[String(o[1]).toUpperCase()]; });
    O.experts = O.experts.filter(function (x) { return String(x[1]).toUpperCase().split(/,\s*/).some(function (d) { return ds[d]; }) || ds[String(x[7]).toUpperCase()]; });
  }
  O.quality = O.quality.filter(function (q) { return q[1] ? keep[q[1]] : vts[String(q[4]).split(' · ')[0]]; });
  var used = {}; O.lo.forEach(function (r) { used[r[1]] = 1; }); Object.keys(O.los).forEach(function (k) { if (!used[k]) delete O.los[k]; });
  return O;
}

/* ---------- comments ---------- */
function readComments_() {
  var sh = sheet_('Comments'); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, COMMENT_TAB.length).getValues().filter(function (r) { return r[0]; }).map(function (r, i) {
    return { row: i + 2, id: String(r[0]), at: s_ts_(r[1]), by: String(r[2]), byName: String(r[3]), byRole: String(r[4]), type: String(r[5]), target: String(r[6]), label: String(r[7]), secId: String(r[8]), vt: String(r[9]), udise: String(r[10]).replace(/^'/, ''), district: String(r[11]), vtp: String(r[12]),
      text: String(r[13]), status: String(r[14] || 'Open'), reply: String(r[15] || ''), replyAt: s_ts_(r[16]), closedBy: String(r[17] || ''), closedAt: s_ts_(r[18]),
      assignee: String(r[20] || ''), due: r[21] instanceof Date ? Utilities.formatDate(r[21], 'Asia/Kolkata', 'yyyy-MM-dd') : String(r[21] || ''), action: String(r[22] || '') };
  });
}
function publicComment_(c) { var o = {}; Object.keys(c).forEach(function (k) { if (k !== 'row') o[k] = c[k]; }); return o; }

/* ---------- dashboard API (called from adminHandle_ for dash* actions) ---------- */
function dashHandle_(a, req) {
  var act = req.action, sc = scopeOf_(a);
  if (act === 'dashData') {
    var O = scopedSnapshot_(a); O.meta.user = { uid: a.uid, name: a.name, role: a.role, scope: a.scope };
    // v1.9.1 S4: raw sessions / check-ins only for the last RAW_DAYS days (totals are already computed in the snapshot); older ones on request (dashSecDetail)
    var cut = s_add_(O.meta.today || Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd'), -RAW_DAYS);
    O.meta.rawFrom = cut; O.meta.rawOld = O.sessions.filter(function (r) { return r[2] < cut; }).length + O.checkins.filter(function (c) { return c[1] < cut; }).length;
    O.sessions = O.sessions.filter(function (r) { return r[2] >= cut; }); O.checkins = O.checkins.filter(function (c) { return c[1] >= cut; });
    O.comments = readComments_().filter(function (c) { return inScope_(sc, c.district, c.vtp, c.udise); }).map(publicComment_);
    var fbs = readFeedback_().filter(function (f) { return inScope_(sc, f.district, f.vtp, f.udise); });
    O.feedback = fbs.filter(function (f) { return f.kind === 'feedback'; }).map(function (f) { var o = publicComment_(f); delete o.answers; return o; });
    O.survey = surveyAgg_(fbs.filter(function (f) { return f.kind === 'survey'; }), a.role === 'SuperAdmin' || a.role === 'StateViewer');
    return { ok: true, data: O };
  }
  if (act === 'dashSecDetail') {   // v1.9.1: full (older) sessions + check-ins for the sections of one profile
    var D = scopedSnapshot_(a), want = {}, vtw = {};
    (req.secIds || []).forEach(function (x) { want[x] = 1; });
    D.sections.forEach(function (s) { if (want[s.id]) vtw[s.vt] = 1; });
    return { ok: true, sessions: D.sessions.filter(function (r) { return want[r[1]]; }), checkins: D.checkins.filter(function (c) { return vtw[c[0]]; }) };
  }
  if (act === 'dashRefresh') {
    var at = Number(PropertiesService.getScriptProperties().getProperty('SNAP_AT') || 0), wait = SNAP_COOLDOWN_MIN * 60000 - (Date.now() - at);
    if (wait > 0) return { ok: false, error: 'cooldown', wait: Math.ceil(wait / 60000), at: at };
    var lk = snapLock_(); if (!lk.tryLock(500)) return { ok: false, error: 'busy' };   // a refresh is already running
    try { buildSnapshotNow_(a.uid); } finally { try { lk.releaseLock(); } catch (e) {} }
    return { ok: true };
  }
  if (act === 'dashPhoto') {
    var id = String(req.id || ''); if (!/^[\w-]{20,}$/.test(id)) return { ok: false, error: 'id' };
    var S = scopedSnapshot_(a), okId = S.sessions.some(function (r) { return r[9] === id; }) || S.acts.some(function (r) { return r[14] === id; }) || (a.role === 'SuperAdmin' && S.checkins.some(function (r) { return r[4] === id; }));
    if (!okId) return { ok: false, error: 'forbidden' };
    var b = DriveApp.getFileById(id).getBlob();
    return { ok: true, src: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
  }
  if (act === 'dashComment') {
    var S2 = scopedSnapshot_(a), s = S2.sections.filter(function (x) { return x.id === req.secId; })[0];
    if (!s) return { ok: false, error: 'forbidden' };
    var text = String(req.text || '').trim().slice(0, 1000); if (text.length < 3) return { ok: false, error: 'text' };
    var cid = 'C' + Date.now().toString(36).toUpperCase();
    sheet_('Comments').appendRow([cid, new Date(), a.uid, a.name, a.role, req.type || 'section', req.target || s.id, String(req.label || '').slice(0, 200), s.id, s.vt, "'" + s.udise, s.district, s.vtp, text, 'Open', '', '', '', '', new Date(), String(req.assignee || '').slice(0, 80), /^\d{4}-\d{2}-\d{2}$/.test(req.due || '') ? req.due : '', '']);
    return { ok: true, id: cid };
  }
  if (act === 'dashCommentBulk') {   // v2.0 G-06: one comment to many VTs at once (one per VT, on their first batch); VTP can be made responsible
    var S5 = scopedSnapshot_(a), want5 = {}; (req.vts || []).forEach(function (v) { want5[String(v)] = 1; });
    var text5 = String(req.text || '').trim().slice(0, 1000); if (text5.length < 3) return { ok: false, error: 'text' };
    var firstSec = {}; S5.sections.forEach(function (x) { if (want5[x.vt] && !firstSec[x.vt]) firstSec[x.vt] = x; });
    var sh5 = sheet_('Comments'), n5 = 0, grp = 'G' + Date.now().toString(36).toUpperCase();
    Object.keys(firstSec).slice(0, 500).forEach(function (vt, i) { var x = firstSec[vt];
      sh5.appendRow([grp + '-' + i, new Date(), a.uid, a.name, a.role, 'bulk', grp, String(req.label || '').slice(0, 200), x.id, x.vt, "'" + x.udise, x.district, x.vtp, text5, 'Open', '', '', '', '', new Date(), req.toVtp ? 'VTP: ' + x.vtp : String(req.assignee || '').slice(0, 80), /^\d{4}-\d{2}-\d{2}$/.test(req.due || '') ? req.due : '', '']); n5++; });
    return { ok: true, sent: n5, group: grp };
  }
  if (act === 'dashCommentStatus') {
    var c = readComments_().filter(function (x) { return x.id === req.id; })[0];
    if (!c || !inScope_(sc, c.district, c.vtp, c.udise)) return { ok: false, error: 'forbidden' };
    if (c.by !== a.uid && a.role !== 'SuperAdmin') return { ok: false, error: 'owner' };
    var close = req.status === 'Closed', sh = sheet_('Comments');
    sh.getRange(c.row, 15).setValue(close ? 'Closed' : 'Open'); sh.getRange(c.row, 18, 1, 3).setValues([[close ? a.uid : '', close ? new Date() : '', new Date()]]);
    return { ok: true };
  }
  if (act === 'dashCommentAction') {   // v1.8 D3: who acts, by when, what was done
    var c3 = readComments_().filter(function (x) { return x.id === req.id; })[0];
    if (!c3 || !inScope_(sc, c3.district, c3.vtp)) return { ok: false, error: 'forbidden' };
    var sh3 = sheet_('Comments'); sh3.getRange(c3.row, 21, 1, 3).setValues([[String(req.assignee || '').slice(0, 80), /^\d{4}-\d{2}-\d{2}$/.test(req.due || '') ? req.due : '', String(req.actionTaken || '').slice(0, 500)]]); sh3.getRange(c3.row, 20).setValue(new Date());
    return { ok: true };
  }
  if (act === 'dashFeedbackReply') {   // v1.8 A7
    var fb = readFeedback_().filter(function (x) { return x.id === req.id; })[0];
    if (!fb || !inScope_(sc, fb.district, fb.vtp)) return { ok: false, error: 'forbidden' };
    var shf = sheet_('Feedback'); shf.getRange(fb.row, 15, 1, 4).setValues([[req.close ? 'Closed' : 'Open', String(req.text || '').slice(0, 1000), a.name || a.uid, new Date()]]);
    return { ok: true };
  }
  if (act === 'dashLogDownload') { loginLog_('Dashboard', a.uid, a.role, 'download', String(req.what || '').slice(0, 120) + (req.rows ? ' · ' + req.rows + ' rows' : '')); return { ok: true }; }
  return { ok: false, error: 'unknown_action' };
}

/* ---------- v1.8: VT complaints / suggestions and monthly survey ---------- */
function readFeedback_() {
  var sh = sheet_('Feedback'); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 18).getValues().filter(function (r) { return r[0]; }).map(function (r, i) {
    var ans = {}; try { ans = r[9] ? JSON.parse(r[9]) : {}; } catch (e) {}
    return { row: i + 2, id: String(r[0]), at: s_ts_(r[1]), vt: String(r[2]), udise: String(r[3]).replace(/^'/, ''), district: String(r[4]), vtp: String(r[5]), kind: String(r[6]), cat: String(r[7]), text: String(r[8]), answers: ans,
      photo: s_fileId_(r[10]), appVer: String(r[11]), status: String(r[14] || 'Open'), reply: String(r[15] || ''), repliedBy: String(r[16] || ''), repliedAt: s_ts_(r[17]) };
  });
}
/* counts per month × question × option; free-text answers only for Super Admin / State */
function surveyAgg_(rows, texts) {
  var out = {};
  rows.forEach(function (f) {
    var m = String(f.answers && f.answers.month || '') || Utilities.formatDate(new Date(f.at || Date.now()), 'Asia/Kolkata', 'yyyy-MM'), o = out[m] = out[m] || { n: 0, q: {}, texts: [] };
    o.n++;
    Object.keys(f.answers || {}).forEach(function (k) { var v = f.answers[k]; if (k === 'need') { if (texts && v) o.texts.push(String(v).slice(0, 300)); return; } (o.q[k] = o.q[k] || {})[v] = (o.q[k][v] || 0) + 1; });
  });
  return out;
}

/* ---------- VT side: comments about my sections ---------- */
function vtComments_(u, req) {
  if (req.action === 'commentReply') {
    var c = readComments_().filter(function (x) { return x.id === req.id; })[0];
    if (!c || c.vt !== u.uid) return { ok: false, error: 'forbidden' };
    var sh = sheet_('Comments'); sh.getRange(c.row, 16, 1, 2).setValues([[String(req.text || '').slice(0, 1000), new Date()]]); sh.getRange(c.row, 20).setValue(new Date());
    return { ok: true };
  }
  var vfr = c_read_('Verifications').filter(function (x) { return String(x['VT ID']) === u.uid; }).map(function (x) { var v = x._raw; return { id: 'VER-' + v.id, at: s_ts_(x['Server Synced']), byName: v.byName || '', byRole: v.role || '', type: 'verify', label: '✅ ' + 'सत्यापन', secId: v.secId, text: 'आपके सेक्शन का ज़मीनी सत्यापन हुआ: ' + v.date, status: 'Answered', reply: '', replyAt: 0, noReply: true }; });   // only the date, never the score
  var fbr = readFeedback_().filter(function (f) { return f.vt === u.uid && f.kind === 'feedback' && f.reply; }).map(function (f) { return { id: f.id, at: f.repliedAt, byName: f.repliedBy, byRole: '', type: 'feedback', label: '📨 ' + f.text.slice(0, 80), secId: '', text: f.reply, status: 'Answered', reply: '', replyAt: 0, noReply: true }; });
  return { ok: true, comments: readComments_().filter(function (c) { return c.vt === u.uid; }).map(function (c) { return { id: c.id, at: c.at, byName: c.byName, byRole: c.byRole, type: c.type, label: c.label, secId: c.secId, text: c.text, status: c.status, reply: c.reply, replyAt: c.replyAt, assignee: c.assignee, due: c.due }; }).concat(fbr).concat(vfr) };
}

/* v2.0.1: { udise: yes/maybe/no } -> counts */
function s_again_(a) { if (!a || typeof a !== 'object') return null; var g = { yes: 0, maybe: 0, no: 0 }, n = 0; Object.keys(a).forEach(function (k) { if (g[a[k]] !== undefined) { g[a[k]]++; n++; } }); return n ? g : null; }
/* ===== KP LO ENGINE v2 =====
 * One calculation for LO / unit / section progress, used word-for-word by the VT app (app/js/engine.js)
 * and by the server (copied into gas/Snapshot.gs between the ENGINE markers). Do not edit only one copy.
 * R = rules object (Admin app), plain ES5 so it runs in Apps Script and on old phones.
 */
/* planned theory / practical hours of an LO; fixes curriculum rows where th + prh does not add up to ph */
function kpPlan(lo) {
  var ph = Number(lo.ph) || 0, th = Number(lo.th) || 0, pr = Number(lo.prh) || 0, s = th + pr, fix = '';
  if (s <= 0.05) { fix = 'split'; if (lo.pr) { th = ph / 2; pr = ph / 2; } else { th = ph; pr = 0; } }
  else if (Math.abs(s - ph) > 0.05) { fix = 'scale'; th = ph * th / s; pr = ph * pr / s; }
  return { ph: ph, th: th, pr: pr, fix: fix, needPr: pr > 0.05 };
}
/* period cards (v1.6): each period = one LO + theory / practical / half-half / revision; returns periods per LO */
function kpCardSplit(cards) {
  var o = {};
  (cards || []).forEach(function (c) {
    if (!c || !c.lo) return; var x = o[c.lo] = o[c.lo] || { th: 0, pr: 0, rev: 0 };
    if (c.t === 'th') x.th += 1; else if (c.t === 'pr') x.pr += 1; else if (c.t === 'mix') { x.th += 0.5; x.pr += 0.5; } else if (c.t === 'rev') x.rev += 1;
  });
  return o;
}
/* per-LO hours of one held session: { loId: { th, pr, rev } } */
function kpSessionSplit(f) {
  var out = {}, los = f.los || [], h = Number(f.hours) || 0, mpp = Number(f.mpp) || 0;
  if (!f.held || !los.length) return out;
  var split = f.cards && f.cards.length ? kpCardSplit(f.cards) : f.split;
  if (split && mpp) {
    los.forEach(function (id) { var s = split[id] || {}; out[id] = { th: (Number(s.th) || 0) * mpp / 60, pr: (Number(s.pr) || 0) * mpp / 60, rev: (Number(s.rev) || 0) * mpp / 60 }; });
    return out;
  }
  if (f.stype === 'Revision') { los.forEach(function (id) { out[id] = { th: 0, pr: 0, rev: h / los.length }; }); return out; }
  var share = h / los.length, k = f.stype === 'Practical' ? 1 : f.stype === 'Mixed' ? 0.5 : 0;   // records made before v1.5
  los.forEach(function (id) { out[id] = { th: share * (1 - k), pr: share * k, rev: 0 }; });
  return out;
}
/* theory / practical / revision hours of a whole session (for weekly charts) */
function kpSessionTotals(f) {
  var o = { th: 0, pr: 0, rev: 0 }, sp = kpSessionSplit(f);
  Object.keys(sp).forEach(function (id) { o.th += sp[id].th; o.pr += sp[id].pr; o.rev += sp[id].rev; });
  if (f.held && (!f.los || !f.los.length)) o.th += Number(f.hours) || 0;
  return o;
}
/* v2.0.1: what is still missing before an LO counts as complete (empty = complete).
 * h = total hours below verify_hours_pct of planned (or below 100% when the curriculum has no topic list)
 * x = practical hours below verify_practical_pct · p = no practical session with photo
 * t / q = theory topics / practical activities ticked below complete_tick_pct (default 100%) */
function kpLoMissing(x, R) {
  var lo = x.lo, pl = x.plan, P = pl.ph, nt = (lo.tt || []).length, np = (lo.pa || []).length, tT = 0, tP = 0, w = [];
  var tick = (R.complete_tick_pct === undefined ? 100 : R.complete_tick_pct) / 100, vh = (R.verify_hours_pct === undefined ? 50 : R.verify_hours_pct) / 100, vp = (R.verify_practical_pct === undefined ? 50 : R.verify_practical_pct) / 100;
  Object.keys(x.ticks).forEach(function (k) { var t = k.split('|')[1]; if (t === 't') tT++; else if (t === 'p') tP++; });
  x.tickT = nt ? Math.min(1, tT / nt) : 1; x.tickP = np ? Math.min(1, tP / np) : 1;
  if (!x.n) return ['h'];
  if (x.A < (nt || np ? vh : 1) * P - 0.001) w.push('h');
  if (pl.needPr && x.prA < vp * pl.pr - 0.001) w.push('x');
  if (pl.needPr && R.verify_photo_required && !x.prac) w.push('p');
  if (nt && x.tickT < tick - 0.0001) w.push('t');
  if (np && x.tickP < tick - 0.0001) w.push('q');
  return w;
}
/* LO table of one section.
 * los: active LOs of the class; sessions: non-void sessions sorted by date (+created);
 * rosterOn(date) -> students on roll that day (optional, for exposure) */
function kpLoEngine(los, sessions, R, rosterOn) {
  var m = {}, order = [], other = { rev: 0, inactive: 0 };
  los.forEach(function (lo) {
    m[lo.id] = { lo: lo, plan: kpPlan(lo), A: 0, thA: 0, prA: 0, rev: 0, n: 0, ticks: {}, prac: false, last: '', first: '', lastDate: '', present: {}, theoryStreak: 0 };
    order.push(lo.id);
  });
  sessions.forEach(function (f) {
    if (!f.held) return;
    var sp = kpSessionSplit(f), ab = {}, roster = null;
    (f.absent || []).forEach(function (x) { ab[x] = 1; });
    Object.keys(sp).forEach(function (id) {
      var x = m[id], s = sp[id];
      if (!x) { other.inactive += s.th + s.pr + s.rev; return; }
      if (s.rev) { x.rev += s.rev; other.rev += s.rev; }                 // revision: no progress, ticks or status
      if (s.th + s.pr <= 0) return;
      x.thA += s.th; x.prA += s.pr; x.A += s.th + s.pr; x.n++;
      if (!x.first) x.first = f.date; x.lastDate = f.date;
      (f.ticks || []).forEach(function (t) { if (t.indexOf(id + '|') === 0) x.ticks[t] = 1; });
      if (s.pr > 0 && f.photo) x.prac = true;
      x.theoryStreak = s.pr > 0 ? 0 : x.theoryStreak + 1;
      if (rosterOn) { roster = roster || rosterOn(f.date); roster.forEach(function (stu) { if (!ab[stu.id]) x.present[stu.id] = 1; }); }
      if (!x.doneDate && !kpLoMissing(x, R).length) x.doneDate = f.date;   // v2.0.1: complete on the day every condition is met
    });
  });
  order.forEach(function (id) {
    var x = m[id], pl = x.plan, P = pl.ph, miss = kpLoMissing(x, R);
    x.noItems = !(x.lo.tt || []).length && !(x.lo.pa || []).length;
    x.verified = x.claimed = !!x.doneDate;                              // v2.0.1: no button – completion is calculated
    x.why = x.verified || !x.n ? '' : miss.join('');                    // what is still pending
    x.st = x.verified ? 'v' : !x.n ? 'n' : x.n > 1 ? 'g' : 's';
    x.credit = x.verified ? P : Math.min(x.A, R.credit_cap_pct / 100 * P);
    x.pct = P ? Math.round(x.credit / P * 100) : 0;
    x.useful = Math.min(x.A, P); x.extra = Math.max(0, x.A - P);
    x.thU = Math.min(x.thA, pl.th); x.prU = Math.min(x.prA, pl.pr);
    x.thPct = pl.th > 0.05 ? Math.round(x.thU / pl.th * 100) : null; x.prPct = pl.pr > 0.05 ? Math.round(x.prU / pl.pr * 100) : null;
    x.ratio = P ? x.A / P : 0;
    x.rush = false; x.drag = x.ratio > R.drag_pct / 100;
    x.full = !x.verified && x.n > 0 && x.A >= P;                        // planned hours done, topics / conditions still pending
  });
  return { map: m, order: order, other: other };
}
/* section totals from the LO table */
function kpSectionCore(eng) {
  var o = { PA: 0, CA: 0, PB: 0, CB: 0, P: 0, C: 0, thP: 0, prP: 0, thA: 0, prA: 0, thU: 0, prU: 0, useful: 0, extra: 0, rev: eng.other.rev, inactive: eng.other.inactive, cnt: { v: 0, c: 0, g: 0, s: 0, n: 0 }, fix: 0 };
  eng.order.forEach(function (id) {
    var x = eng.map[id], pl = x.plan;
    if (x.lo.p === 'A') { o.PA += pl.ph; o.CA += x.credit; } else { o.PB += pl.ph; o.CB += x.credit; }
    o.thP += pl.th; o.prP += pl.pr; o.thA += x.thA; o.prA += x.prA; o.thU += x.thU; o.prU += x.prU; o.useful += x.useful; o.extra += x.extra;
    o.cnt[x.st]++; if (pl.fix) o.fix++;
  });
  o.P = o.PA + o.PB; o.C = o.CA + o.CB; o.total = o.thA + o.prA + o.rev + o.inactive;
  return o;
}
/* unit roll-up: progress % = credit / planned, theory/practical % capped per LO, 5-level status */
function kpUnits(eng) {
  var U = {}, keys = [];
  eng.order.forEach(function (id) {
    var x = eng.map[id], lo = x.lo, k = lo.p + '|' + lo.u;
    if (!U[k]) { U[k] = { part: lo.p, u: lo.u, name: lo.un || '', ids: [], ph: 0, credit: 0, th: 0, pr: 0, thU: 0, prU: 0, st: { v: 0, c: 0, g: 0, s: 0, n: 0 } }; keys.push(k); }
    var u = U[k]; u.ids.push(id); u.ph += x.plan.ph; u.credit += x.credit; u.th += x.plan.th; u.pr += x.plan.pr; u.thU += x.thU; u.prU += x.prU; u.st[x.st]++;
  });
  return keys.map(function (k) {
    var u = U[k], n = u.ids.length;
    u.pct = u.ph ? Math.round(u.credit / u.ph * 100) : 0;
    u.thPct = u.th > 0.05 ? Math.round(u.thU / u.th * 100) : null; u.prPct = u.pr > 0.05 ? Math.round(u.prU / u.pr * 100) : null;
    u.status = u.st.n === n ? 'n' : u.st.v === n ? 'v' : u.st.v + u.st.c === n ? 'c' : (u.st.g || u.st.c || u.st.v) ? 'g' : 's';
    return u;
  }).sort(function (a, b) { return a.part === b.part ? a.u - b.u : (a.part < b.part ? -1 : 1); });
}
/* ===== END KP LO ENGINE ===== */


/* ======================= v1.9 B1: field verification (VC / DIOS / VTP / state) ======================= */
function verHandle_(a, req) {
  var act = req.action, sc = scopeOf_(a);
  if (sc.none) return { ok: false, error: 'forbidden' };
  if (act === 'verPlan') {
    var O = scopedSnapshot_(a), month = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM'), secIds = {}; O.sections.forEach(function (s) { secIds[s.id] = s; });
    var stu = {}; c_read_('Students').forEach(function (x) { var r = x._raw; if (secIds[r.secId] && r.active !== false && x.Active !== 'No') (stu[r.secId] = stu[r.secId] || []).push([r.id, r.roll, r.name]); });
    var cur = readCurriculum_().cur, los = {};
    O.sections.forEach(function (s) {
      var c = cur[s.jr], taught = (O.lo || []).filter(function (r) { return r[0] === s.id && r[4] !== 'n'; }).map(function (r) { return r[1]; });
      los[s.id] = c ? c.los.filter(function (l) { return taught.indexOf(l.id) >= 0; }).slice(-15).map(function (l) { return [l.id, l.p + '-' + l.u + '.' + l.n + ' ' + (l.h || l.s), (l.tt || []).slice(0, 4)]; }) : [];
    });
    // suggestion: about 10% of VTs (at least 1) each month – VTs with more data-quality flags come up more often; not those already verified this month
    var qn = {}; (O.quality || []).forEach(function (q) { var s = q[1] && secIds[q[1]]; var vt = s ? s.vt : String(q[4]).split(' · ')[0]; qn[vt] = (qn[vt] || 0) + 1; });
    var done = {}; (O.verif || []).forEach(function (v) { if (String(v[2]).slice(0, 7) === month) done[v[18]] = 1; });
    var vts = Object.keys(O.sections.reduce(function (m, s) { m[s.vt] = 1; return m; }, {})).filter(function (v) { return !done[v]; });
    function h(x) { var y = 2166136261; for (var i = 0; i < x.length; i++) { y ^= x.charCodeAt(i); y = (y * 16777619) >>> 0; } return y / 4294967296; }
    vts.sort(function (p, q) { return h(month + a.uid + p) / (1 + (qn[p] || 0)) - h(month + a.uid + q) / (1 + (qn[q] || 0)); });
    var nPick = Math.max(1, Math.ceil(vts.length * 0.1));
    return { ok: true, month: month, suggest: vts.slice(0, nPick).map(function (v) { return [v, qn[v] || 0]; }),
      sections: O.sections.map(function (s) { return { id: s.id, vt: s.vt, vtName: s.vtName, school: s.school, udise: s.udise, district: s.district, block: s.block, jrName: s.jrName, cls: s.cls, sec: s.sec }; }),
      students: stu, los: los, mine: (O.verif || []).filter(function (v) { return String(v[2]).slice(0, 7) === month; }).map(function (v) { return [v[0], v[1], v[2], v[3]]; }) };
  }
  if (act === 'verSubmit') {
    var v = req.record || {}, O2 = scopedSnapshot_(a), s2 = O2.sections.filter(function (x) { return x.id === v.secId; })[0];
    if (!s2 || !v.id || !/^\d{4}-\d{2}-\d{2}$/.test(v.date || '')) return { ok: false, error: 'forbidden' };
    var sh = sheet_('Verifications'); if (idIndex_(sh)[v.id]) return { ok: true, id: v.id };
    v.by = a.uid; v.byName = a.name; v.role = a.role;
    var url = savePhoto_(v.photo, 'Verification', v.id + '.jpg'); v.photo = url;
    var asked = v.students || [];
    sh.appendRow([v.id, v.date, v.time || '', a.uid, a.name, a.role, v.secId, s2.vt, "'" + s2.udise, s2.district, v.vtPresent, v.running, v.head, v.loLabel || '', v.lab || '', v.register === undefined ? '' : v.register, asked.length,
      asked.filter(function (q) { return q.r === 'right'; }).length, asked.filter(function (q) { return q.r === 'part'; }).length, asked.filter(function (q) { return q.r === 'wrong'; }).length,
      v.geo ? v.geo.lat : '', v.geo ? v.geo.lng : '', v.geo ? v.geo.acc : '', url, String(v.remarks || '').slice(0, 300), new Date(), JSON.stringify(v)]);
    return { ok: true, id: v.id };
  }
  return { ok: false, error: 'unknown_action' };
}
