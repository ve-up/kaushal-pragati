/* Kaushal Pragati v2.0 – Department student list (student + school master) and VE batch mapping.
   M-01 dept list = master · M-02 KP ID for every student (PEN/SRN or name+father+DOB is the matching key)
   M-03 VT ticks students into a VE batch · M-04 one student = one VE job role per year · M-05 students taken by another VT are not offered
   M-08 conflicts -> transfer request (VTP / Admin after 7 days) · M-12 correction requests · M-13 VE status by VT · M-14 Admin upload with preview
   The old "Students" tab is still written (one row per mapped student) so every older calculation keeps working. */

var DEPT_STU_COLS = ['kpid', 'ay', 'udise', 'school', 'district', 'block', 'cls', 'deptSec', 'name', 'gender', 'dob', 'father', 'mother', 'cat', 'cwsn', 'pen', 'srn', 'mobile'];
var VE_STATUS = { studying: 'पढ़ रहा है', pass: 'VE पास – अगली कक्षा', fail: 'VE फ़ेल – उसी कक्षा में', passout: 'पास-आउट (10 / 12)', left: 'VE छोड़ा', transfer: 'स्कूल बदला' };

/* UDISE as the app keeps it: digits only, no leading zero (09151108704 -> 9151108704) */
function normUdise_(v) { return String(v === undefined || v === null ? '' : v).replace(/\D/g, '').replace(/^0+/, ''); }
function normTxt_(v) { return String(v === undefined || v === null ? '' : v).toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, ''); }
function normDob_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Kolkata', 'yyyy-MM-dd');
  var s = String(v || '').trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s;
}
function normGender_(g) { g = String(g || '').trim().toLowerCase(); if (/^(m|male|boy|b|बालक|लड़का|पुरुष)/.test(g)) return 'M'; if (/^(f|female|girl|g|बालिका|लड़की|महिला)/.test(g)) return 'F'; if (g) return 'T'; return ''; }
/* matching key across uploads / years: PEN, else SRN, else school + name + father + DOB */
function stuKeys_(r) {
  var k = [];
  if (normTxt_(r.pen)) k.push('P:' + normTxt_(r.pen));
  if (normTxt_(r.srn)) k.push('S:' + normTxt_(r.srn));
  k.push('N:' + normTxt_(r.udise) + '|' + normTxt_(r.name) + '|' + normTxt_(r.father) + '|' + normDob_(r.dob));
  return k;
}
function newKpId_(udise, taken) {
  var ch = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', yy = academicYear_().slice(2, 4), id;
  do { id = 'KP-' + udise + '-' + yy + '-'; for (var i = 0; i < 4; i++) id += ch.charAt(Math.floor(Math.random() * ch.length)); } while (taken[id]);
  taken[id] = 1; return id;
}
function academicYear_() { var d = new Date(), y = d.getFullYear(); if (d.getMonth() < 3) y--; return y + '-' + String(y + 1).slice(2); }
function ts_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm'); }

function readDept_() {
  var sh = sheet_('Dept_Students'), last = sh.getLastRow(), w = TABS.Dept_Students.length;
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, w).getValues().map(function (r, i) {
    var o = {}; DEPT_STU_COLS.forEach(function (c, j) { o[c] = r[j] instanceof Date ? normDob_(r[j]) : String(r[j]).replace(/^'/, ''); });
    o.inList = String(r[18]) !== 'No'; o.row = i + 2; o.jr = String(r[w - 2] || '');
    // corrected values (M-12) win over the department's text
    if (r[21]) o.name = String(r[21]); if (r[22]) o.gender = String(r[22]); if (r[23]) o.dob = normDob_(r[23]); if (r[24]) o.father = String(r[24]);
    return o;
  });
}
/* rows of one school (TextFinder on the UDISE column – fast even with lakhs of rows) */
function deptRowsOf_(udise, ay) {
  var sh = sheet_('Dept_Students'), last = sh.getLastRow(), w = TABS.Dept_Students.length; if (last < 2) return [];
  var cells = sh.getRange(2, 3, last - 1, 1).createTextFinder(String(udise)).matchEntireCell(true).findAll();
  return cells.map(function (c) {
    var r = sh.getRange(c.getRow(), 1, 1, w).getValues()[0], o = {};
    DEPT_STU_COLS.forEach(function (k, j) { o[k] = r[j] instanceof Date ? normDob_(r[j]) : String(r[j]).replace(/^'/, ''); });
    o.inList = String(r[18]) !== 'No'; o.row = c.getRow(); o.jr = String(r[w - 2] || '');
    if (r[21]) o.name = String(r[21]); if (r[22]) o.gender = String(r[22]); if (r[23]) o.dob = normDob_(r[23]); if (r[24]) o.father = String(r[24]);
    return o;
  }).filter(function (o) { return o.inList && (!ay || o.ay === ay); });
}
function deptSchool_(udise) {
  var sh = sheet_('Dept_Schools'); if (!sh || sh.getLastRow() < 2) return null;
  var c = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(String(udise)).matchEntireCell(true).findNext(); if (!c) return null;
  var r = sh.getRange(c.getRow(), 1, 1, TABS.Dept_Schools.length).getValues()[0];
  return { udise: String(r[0]).replace(/^'/, ''), school: r[1], district: r[2], block: r[3], hosName: r[4], hosMobile: String(r[5]).replace(/^'/, ''), funding: r[6], category: r[7], management: r[8], approvalYear: r[9], lat: r[10], lng: r[11], jobRoles: String(r[14] || '').split(/[,\s]+/).filter(String) };
}
/* active mappings of one year: kpid -> {row, batch, vt, jr} */
function mapIndex_(ay) {
  var sh = sheet_('VE_Map'), last = sh.getLastRow(), out = {}; if (last < 2) return out;
  sh.getRange(2, 1, last - 1, 16).getValues().forEach(function (r, i) {
    if (String(r[2]) !== ay || r[10]) return;   // other year or removed
    out[String(r[1]).replace(/^'/, '')] = { row: i + 2, key: r[0], batch: String(r[4]), jr: String(r[5]), jrName: String(r[6]), cls: r[7], vt: String(r[8]), status: String(r[12] || 'studying') };
  });
  return out;
}

/* ---------- Admin: upload the department list (preview first, then commit) ---------- */
function deptUpload_(a, req) {
  if (req.kind === 'schools') return deptUploadSchools_(a, req);
  var rows = req.rows || [], ay = String(req.ay || academicYear_()), errors = [], clean = [];
  rows.forEach(function (r, i) {
    var o = {
      udise: normUdise_(r.udise), school: r.school || '', district: r.district || '', block: r.block || '',
      cls: Number(r.cls) || 0, deptSec: String(r.deptSec || '').trim(), name: String(r.name || '').trim(), gender: normGender_(r.gender), dob: normDob_(r.dob),
      father: String(r.father || '').trim(), mother: String(r.mother || '').trim(), cat: String(r.cat || '').trim(), cwsn: String(r.cwsn || '').trim(),
      pen: String(r.pen || '').trim(), srn: String(r.srn || '').trim(), mobile: String(r.mobile || '').replace(/\D/g, '').slice(-10), ay: ay,
      jr: normJr_(r.jr)
    };
    var e = [];
    if (o.udise.length < 9 || o.udise.length > 11) e.push('UDISE');
    if (o.cls < 9 || o.cls > 12) e.push('कक्षा 9–12');
    if (!o.name) e.push('नाम');
    if (!o.father && !o.pen && !o.srn) e.push('पिता का नाम / PEN / SRN');
    if (e.length) errors.push({ line: i + 2, name: o.name, problem: e.join(', ') }); else clean.push(o);
  });
  var have = readDept_(), byKey = {}, taken = {};
  have.forEach(function (h) { taken[h.kpid] = 1; stuKeys_(h).forEach(function (k) { if (!byKey[k]) byKey[k] = h; }); });
  var schools = {}; clean.forEach(function (o) { schools[o.udise] = 1; });
  var seen = {}, out = { ok: true, total: rows.length, valid: clean.length, errors: errors.slice(0, 200), errorCount: errors.length, newCount: 0, changed: 0, same: 0, missing: 0, dupInFile: 0, schools: Object.keys(schools).length };
  var writes = [], adds = [];
  clean.forEach(function (o) {
    var m = null; stuKeys_(o).some(function (k) { return (m = byKey[k]); });
    if (m && seen[m.kpid]) { out.dupInFile++; return; }
    if (m) {
      seen[m.kpid] = 1; o.kpid = m.kpid;
      var diff = ['cls', 'deptSec', 'name', 'gender', 'dob', 'father', 'pen', 'srn', 'mobile', 'cat', 'cwsn', 'jr'].some(function (f) { return String(m[f] || '') !== String(o[f] || ''); }) || m.ay !== ay || !m.inList;
      if (diff) out.changed++; else out.same++;
      writes.push({ row: m.row, o: o });
    } else { o.kpid = newKpId_(o.udise, taken); seen[o.kpid] = 1; out.newCount++; adds.push(o); }
  });
  // students of these schools who are not in the new list
  var gone = have.filter(function (h) { return schools[h.udise] && !seen[h.kpid] && h.inList; });
  out.missing = gone.length;
  out.sample = adds.slice(0, 5).map(function (o) { return [o.kpid, o.name, o.cls, o.school || o.udise]; });
  if (!req.commit) return out;
  var sh = sheet_('Dept_Students'), w = TABS.Dept_Students.length, ver = 'U' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm'), now = new Date();
  function rowOf(o) {
    var r = DEPT_STU_COLS.map(function (c) { var v = o[c] === undefined ? '' : o[c]; return (c === 'udise' || c === 'pen' || c === 'srn' || c === 'mobile' || c === 'kpid') && v !== '' ? "'" + v : v; });
    while (r.length < w) r.push('');
    r[18] = 'Yes'; r[19] = ver; r[20] = now; r[w - 2] = o.jr || ''; r[w - 1] = JSON.stringify(o); return r;
  }
  writes.forEach(function (x) {
    var keepStd = sh.getRange(x.row, 22, 1, 4).getValues()[0], r = rowOf(x.o);
    r[21] = keepStd[0]; r[22] = keepStd[1]; r[23] = keepStd[2]; r[24] = keepStd[3];
    sh.getRange(x.row, 1, 1, w).setValues([r]);
  });
  if (adds.length) sh.getRange(sh.getLastRow() + 1, 1, adds.length, w).setValues(adds.map(rowOf));
  gone.forEach(function (h) { sh.getRange(h.row, 19).setValue('No'); });
  sheet_('Upload_Log').appendRow([ver, now, a.uid, 'students', String(req.fileName || ''), rows.length, out.newCount, out.changed, out.missing, 'errors: ' + errors.length + ', schools: ' + out.schools]);
  logChange_(a.uid, 'Admin App', 'Dept list', ver, 'upload', '', out.newCount + ' new / ' + out.changed + ' changed / ' + out.missing + ' not in list');
  bump_('DEPT_VER'); out.version = ver; out.committed = true;
  return out;
}
/* job role code as in the curriculum: CON/Q0102 → CON-Q0102 */
function normJr_(v) { return String(v || '').trim().toUpperCase().replace(/\s+/g, '').replace(/\//g, '-'); }
function deptUploadSchools_(a, req) {
  var rows = req.rows || [], errors = [], clean = [];
  rows.forEach(function (r, i) {
    var o = { udise: normUdise_(r.udise), school: String(r.school || '').trim(), district: r.district || '', block: r.block || '', hosName: r.hosName || '', hosMobile: String(r.hosMobile || '').replace(/\D/g, '').slice(-10), funding: r.funding || '', category: r.category || '', management: r.management || '', approvalYear: r.approvalYear || '', lat: r.lat || '', lng: r.lng || '', jobRoles: String(r.jobRoles || '').split(/[,;|]+/).map(normJr_).filter(String).join(', ') };
    if (o.udise.length < 9 || o.udise.length > 11 || !o.school) errors.push({ line: i + 2, name: o.school, problem: 'UDISE / स्कूल का नाम' }); else clean.push(o);
  });
  var sh = sheet_('Dept_Schools'), idx = idIndex_(sh), out = { ok: true, total: rows.length, valid: clean.length, errors: errors.slice(0, 200), errorCount: errors.length, newCount: 0, changed: 0 };
  clean.forEach(function (o) { if (idx["'" + o.udise] || idx[o.udise]) out.changed++; else out.newCount++; });
  if (!req.commit) return out;
  var ver = 'S' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm'), now = new Date();
  clean.forEach(function (o) {
    var r = ["'" + o.udise, o.school, o.district, o.block, o.hosName, o.hosMobile ? "'" + o.hosMobile : '', o.funding, o.category, o.management, o.approvalYear, o.lat, o.lng, ver, now, o.jobRoles, JSON.stringify(o)];
    var at = idx["'" + o.udise] || idx[o.udise];
    if (at) sh.getRange(at, 1, 1, r.length).setValues([r]); else { sh.appendRow(r); idx[o.udise] = sh.getLastRow(); }
  });
  sheet_('Upload_Log').appendRow([ver, now, a.uid, 'schools', String(req.fileName || ''), rows.length, out.newCount, out.changed, '', 'errors: ' + errors.length]);
  logChange_(a.uid, 'Admin App', 'Dept schools', ver, 'upload', '', out.newCount + ' new / ' + out.changed + ' changed');
  bump_('DEPT_VER'); out.version = ver; out.committed = true; return out;
}

/* ---------- VT: list of the school's students for one class (for "जॉब रोल में छात्र चुनें") ---------- */
function deptStudents_(u, req) {
  var prof = profileOf_(u.uid), udise = String((prof && prof.udise) || req.udise || ''), ay = String(req.ay || academicYear_());
  if (!udise) return { ok: false, error: 'no_school' };
  var cls = Number(req.cls) || 0, batch = String(req.batchId || ''), map = mapIndex_(ay);
  var list = deptRowsOf_(udise, ay).filter(function (o) { return !cls || Number(o.cls) === cls; });
  var out = [], hidden = 0;
  list.forEach(function (o) {
    var m = map[o.kpid];
    if (m && m.batch !== batch && m.vt.toLowerCase() !== u.uid.toLowerCase()) { hidden++; return; }   // M-05: taken by another VT – not offered
    out.push({ kpid: o.kpid, name: o.name, father: o.father, gender: o.gender, dob: o.dob, cls: Number(o.cls), deptSec: o.deptSec, pen: o.pen ? String(o.pen).slice(-4) : '', cat: o.cat, cwsn: o.cwsn,
      mapped: m ? (m.batch === batch ? 'this' : 'mineOther') : '', mappedBatch: m ? m.batch : '', mappedJr: m ? m.jrName : '' });
  });
  out.sort(function (x, y) { return (x.deptSec + x.name).localeCompare(y.deptSec + y.name); });
  return { ok: true, students: out, takenByOthers: hidden, total: list.length, ay: ay, school: deptSchool_(udise) };
}
/* VT (or Admin for a VT): add / remove students of one VE batch – online only (M-15) */
function mapStudents_(u, req) {
  var ay = String(req.ay || academicYear_()), batch = String(req.batchId || ''), sec = req.batch || {};
  if (!batch || !sec.jr) return { ok: false, error: 'batch' };
  var prof = profileOf_(u.uid), udise = String((prof && prof.udise) || sec.udise || '');
  var map = mapIndex_(ay), rows = {}, now = new Date(), msh = sheet_('VE_Map');
  deptRowsOf_(udise, ay).forEach(function (o) { rows[o.kpid] = o; });
  var added = [], conflicts = [], removed = [], stuRows = [];
  (req.add || []).forEach(function (kpid) {
    var o = rows[kpid]; if (!o) return;
    var m = map[kpid];
    if (m && m.batch === batch) { added.push(studentObj_(o, sec, u.uid, m.status)); return; }
    if (m) { conflicts.push({ kpid: kpid, name: o.name, vt: m.vt, jr: m.jrName, batch: m.batch }); return; }   // M-04
    msh.appendRow([kpid + '|' + ay + '|' + batch, "'" + kpid, ay, "'" + udise, batch, sec.jr, sec.jrName || '', sec.cls, u.uid, now, '', '', 'studying', '', '', now]);
    map[kpid] = { batch: batch, vt: u.uid, jr: sec.jr, jrName: sec.jrName, status: 'studying', row: msh.getLastRow() };
    var so = studentObj_(o, sec, u.uid, 'studying'); added.push(so); stuRows.push(so);
  });
  (req.remove || []).forEach(function (x) {
    var kpid = x.kpid || x, m = map[kpid]; if (!m || m.batch !== batch) return;
    msh.getRange(m.row, 11, 1, 2).setValues([[now, String(x.reason || 'गलती से जोड़ा')]]); msh.getRange(m.row, 16).setValue(now);
    removed.push(kpid);
    var o = rows[kpid]; if (o) { var so = studentObj_(o, sec, u.uid, 'removed'); so.active = false; so.removedOn = ts_(now); stuRows.push(so); }
  });
  writeCompatStudents_(stuRows, u.uid);
  return { ok: true, added: added, removed: removed, conflicts: conflicts };
}
/* the phone's student record (same fields as v1.x, id = KP ID) */
function studentObj_(o, sec, vt, status) {
  return { id: o.kpid, kpid: o.kpid, udise: o.udise, secId: sec.id, jr: sec.jr, jrName: sec.jrName, cls: Number(o.cls), sec: sec.sec, deptSec: o.deptSec, name: o.name, roll: o.deptSec ? o.deptSec : '',
    gender: o.gender, parent: o.father, mother: o.mother, pen: o.pen, srn: o.srn, cat: o.cat, cwsn: o.cwsn, dob: o.dob, mobile: o.mobile, active: status !== 'removed' && status !== 'left' && status !== 'transfer' && status !== 'passout',
    veStatus: status, addedBy: vt, fromDept: true, created: Date.now(), updated: Date.now() };
}
function writeCompatStudents_(list, uid) {
  if (!list.length) return;
  var t = now_();
  upsertRows_('Students', list.map(function (s) {
    return [s.id, "'" + txt_(s.udise), s.secId, txt_(s.addedBy) || uid, s.jrName, s.cls, s.sec, s.name, s.roll, s.gender, txt_(s.parent), txt_(s.pen), txt_(s.cat), txt_(s.cwsn), txt_(s.dob), ageOn1Apr_(s.dob), txt_(s.mobile), s.active === false ? 'No' : 'Yes', t, VE_STATUS[s.veStatus] || txt_(s.veStatus), txt_(s.leftReason), txt_(s.leftOn || s.removedOn), JSON.stringify(s)];
  }));
}
/* M-13: VE status by the VT – also moves the old Students row */
function veStatus_(u, req) {
  var ay = String(req.ay || academicYear_()), map = mapIndex_(ay), msh = sheet_('VE_Map'), now = new Date(), done = 0;
  (req.items || []).forEach(function (x) {
    var m = map[x.kpid]; if (!m || m.vt.toLowerCase() !== u.uid.toLowerCase()) return;
    if (!VE_STATUS[x.status]) return;
    msh.getRange(m.row, 13, 1, 4).setValues([[x.status, x.date || ts_(now).slice(0, 10), String(x.remark || ''), now]]); done++;
  });
  return { ok: true, saved: done };
}

/* ---------- M-08: transfer requests ---------- */
function transferReq_(u, req) {
  var ay = String(req.ay || academicYear_()), map = mapIndex_(ay), m = map[req.kpid];
  if (!m) return { ok: false, error: 'not_mapped' };
  var id = 'TR-' + Date.now().toString(36).toUpperCase();
  sheet_('Map_Requests').appendRow([id, new Date(), "'" + req.kpid, String(req.name || ''), "'" + String(req.udise || ''), m.vt, m.batch, u.uid, String(req.toBatch || ''), String(req.reason || ''), 'Pending', '', '', JSON.stringify({ ay: ay, toBatchObj: req.toBatchObj || null })]);
  return { ok: true, id: id };
}
function readReqs_(tab) {
  var sh = sheet_(tab), last = sh.getLastRow(), w = TABS[tab].length; if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, w).getValues().map(function (r, i) { var o = { row: i + 2 }; TABS[tab].forEach(function (h, j) { o[h] = r[j] instanceof Date ? ts_(r[j]) : String(r[j]).replace(/^'/, ''); }); return o; });
}
/* requests that concern this VT (incoming = someone wants my student; outgoing = I asked) */
function myRequests_(u) {
  var me = u.uid.toLowerCase();
  var tr = readReqs_('Map_Requests').filter(function (r) { return r['From VT'].toLowerCase() === me || r['To VT'].toLowerCase() === me; }).slice(-60);
  var cr = readReqs_('Corr_Requests').filter(function (r) { return r['VT ID'].toLowerCase() === me; }).slice(-60);
  return { ok: true, transfers: tr.map(function (r) { delete r.row; return r; }), corrections: cr.map(function (r) { delete r.row; return r; }) };
}
/* approve / reject: the VT who holds the student, or VTP / Admin (then also escalated ones) */
function decideTransfer_(who, id, approve, note, isAdmin) {
  var list = readReqs_('Map_Requests'), r = list.filter(function (x) { return x.ID === id; })[0];
  if (!r || (r['Status (Pending/Approved/Rejected/Escalated)'] !== 'Pending' && r['Status (Pending/Approved/Rejected/Escalated)'] !== 'Escalated')) return { ok: false, error: 'state' };
  if (!isAdmin && r['From VT'].toLowerCase() !== String(who).toLowerCase()) return { ok: false, error: 'forbidden' };
  var sh = sheet_('Map_Requests'), now = new Date();
  sh.getRange(r.row, 11, 1, 4).setValues([[approve ? 'Approved' : 'Rejected', who, now, String(note || '')]]);
  if (approve) {
    var extra = {}; try { extra = JSON.parse(r.Note || '{}'); } catch (e) {}
    var ay = extra.ay || academicYear_(), map = mapIndex_(ay), m = map[r['KP Student ID']], msh = sheet_('VE_Map');
    if (m) { msh.getRange(m.row, 11, 1, 2).setValues([[now, 'स्थानांतरण ' + id]]); msh.getRange(m.row, 16).setValue(now); }
    var b = extra.toBatchObj || { id: r['To Batch'], jr: '', jrName: '', cls: '' };
    msh.appendRow([r['KP Student ID'] + '|' + ay + '|' + b.id, "'" + r['KP Student ID'], ay, "'" + r.UDISE, b.id, b.jr, b.jrName, b.cls, r['To VT'], now, '', '', 'studying', '', '', now]);
    var o = deptRowsOf_(r.UDISE, ay).filter(function (x) { return x.kpid === r['KP Student ID']; })[0];
    if (o) writeCompatStudents_([studentObj_(o, b, r['To VT'], 'studying')], r['To VT']);
  }
  return { ok: true };
}
/* requests older than 7 days go to VTP / Admin (called from the daily trigger and from the Admin list) */
function escalateOld_() {
  var sh = sheet_('Map_Requests'), days = secRule_('transfer_escalate_days', 7);
  readReqs_('Map_Requests').forEach(function (r) {
    if (r['Status (Pending/Approved/Rejected/Escalated)'] !== 'Pending') return;
    var t = new Date(String(r.Created).replace(' ', 'T') + ':00+05:30').getTime();
    if (t && Date.now() - t > days * 864e5) sh.getRange(r.row, 11).setValue('Escalated');
  });
}

/* ---------- M-12: correction requests ---------- */
var CORR_FIELDS = { name: ['नाम', 22], gender: ['लिंग', 23], dob: ['जन्म-तिथि', 24], father: ['पिता का नाम', 25] };
function corrReq_(u, req) {
  if (!CORR_FIELDS[req.field]) return { ok: false, error: 'field' };
  if (String(req.reason || '').trim().length < 5) return { ok: false, error: 'reason' };
  var id = 'CR-' + Date.now().toString(36).toUpperCase();
  sheet_('Corr_Requests').appendRow([id, new Date(), "'" + req.kpid, String(req.name || ''), "'" + String(req.udise || ''), u.uid, CORR_FIELDS[req.field][0], String(req.oldVal || ''), String(req.newVal || ''), String(req.reason || ''), 'Pending', '', '', req.field]);
  return { ok: true, id: id };
}
function decideCorr_(a, id, approve, note) {
  var r = readReqs_('Corr_Requests').filter(function (x) { return x.ID === id; })[0];
  if (!r || r.Status !== 'Pending') return { ok: false, error: 'state' };
  var sh = sheet_('Corr_Requests'); sh.getRange(r.row, 11, 1, 3).setValues([[approve ? 'Approved' : 'Rejected', a.uid, new Date()]]);
  if (note) sh.getRange(r.row, 14).setValue(r.Note + ' | ' + note);
  if (approve) {
    var f = String(r.Note || '').split(' | ')[0], col = CORR_FIELDS[f] && CORR_FIELDS[f][1]; if (!col) return { ok: true };
    var ds = sheet_('Dept_Students'), c = ds.getRange(2, 1, Math.max(1, ds.getLastRow() - 1), 1).createTextFinder(r['KP Student ID']).matchEntireCell(false).findNext();
    if (c) ds.getRange(c.getRow(), col).setValue(f === 'gender' ? normGender_(r['Correct Value']) : r['Correct Value']);
    logChange_(a.uid, 'Admin App', 'Dept list', r['KP Student ID'], CORR_FIELDS[f][0], r['Current Value'], r['Correct Value']);
    // refresh the old Students row so phones get the new value on next pull
    var ay = academicYear_(), m = mapIndex_(ay)[r['KP Student ID']];
    if (m) { var o = deptRowsOf_(r.UDISE, ay).filter(function (x) { return x.kpid === r['KP Student ID']; })[0]; var secRow = rawSection_(m.batch) || { id: m.batch, jr: m.jr, jrName: m.jrName, cls: m.cls, sec: '' }; if (o) writeCompatStudents_([studentObj_(o, secRow, m.vt, m.status)], m.vt); }
  }
  return { ok: true };
}
function rawSection_(id) { var sh = sheet_('Sections'), ix = idIndex_(sh); return ix[id] ? rawAt_('Sections', ix[id]) : null; }

/* ---------- Admin lists ---------- */
function adminDept_(a, req) {
  var act = req.action;
  if (act === 'adminDeptUpload') return deptUpload_(a, req);
  if (act === 'adminDeptInfo') {
    var lg = sheet_('Upload_Log'), n = lg.getLastRow() - 1;
    var logs = n > 0 ? lg.getRange(2, 1, n, 10).getValues().reverse().slice(0, 30).map(function (r) { r[1] = ts_(r[1]); return r; }) : [];
    var ds = sheet_('Dept_Students'), schools = sheet_('Dept_Schools');
    return { ok: true, students: Math.max(0, ds.getLastRow() - 1), schools: Math.max(0, schools.getLastRow() - 1), logs: logs, ay: academicYear_() };
  }
  if (act === 'adminMapReqs') { escalateOld_(); return { ok: true, transfers: readReqs_('Map_Requests').reverse().slice(0, 300), corrections: readReqs_('Corr_Requests').reverse().slice(0, 300), schools: readReqs_('School_Requests').reverse().slice(0, 300) }; }
  if (act === 'adminMasterUpload') return masterUpload_(a, req);
  if (act === 'adminMapReqAct' && req.kind === 'school') return decideSchool_(a, req);
  if (act === 'adminMapReqAct') return req.kind === 'corr' ? decideCorr_(a, req.id, !!req.approve, req.note) : decideTransfer_(a.uid, req.id, !!req.approve, req.note, true);
  return { ok: false, error: 'unknown_action' };
}

/* ---------- v2.0 A7-07 / A9-05 / A9-06: Admin uploads the block-level place (industry) and expert masters ---------- */
function masterUpload_(a, req) {
  var k = req.kind === 'expert' ? 'expert' : 'org', tab = k === 'org' ? 'Organisations' : 'Experts', rows = req.rows || [], errors = [], clean = [];
  var ix = idIndex_(sheet_(tab)), byName = {};
  Object.keys(ix).forEach(function (id) { try { var r = rawAt_(tab, ix[id]); byName[(String(r.district) + '|' + String(r.name)).toLowerCase()] = r; } catch (e) {} });
  rows.forEach(function (r, i) {
    var mob = String(r.contact || r.mobile || '').replace(/\D/g, '').slice(-10), name = String(r.name || '').trim(), dist = String(r.district || '').trim(), blk = String(r.block || '').trim();
    var bad = [];
    if (!name) bad.push('नाम'); if (!dist) bad.push('ज़िला'); if (!blk) bad.push('ब्लॉक'); if (mob && !/^[6-9]\d{9}$/.test(mob)) bad.push('मोबाइल');
    if (bad.length) { errors.push({ line: i + 2, name: name, problem: bad.join(', ') }); return; }
    var old = byName[(dist + '|' + name).toLowerCase()];
    var split = function (v) { return String(v || '').split(/[,|]/).map(function (x) { return x.trim(); }).filter(String); };
    var o = k === 'org'
      ? { name: name, district: dist, block: blk, owner: String(r.owner || r.contactPerson || ''), contact: mob, email: String(r.email || ''), otype: String(r.type || r.otype || 'Other'), sectors: split(r.sectors), offers: split(r.offers || 'Visit'), address: String(r.address || ''), pin: String(r.pin || '').replace(/\D/g, '').slice(0, 6), mou: /^y|हाँ/i.test(String(r.mou || '')) ? 'yes' : (r.mou ? 'no' : ''), seats: r.seats === '' || r.seats === undefined ? '' : Number(r.seats) }
      : { name: name, district: dist, block: blk, designation: String(r.designation || ''), contact: mob, email: String(r.email || ''), orgName: '', shop: String(r.organisation || r.shop || ''), indDistrict: dist, address: String(r.address || ''), expertise: String(r.sector || r.expertise || '') };
    o.id = old ? old.id : (k === 'org' ? 'ORG-ADM-' : 'EXP-ADM-') + Utilities.getUuid().slice(0, 8);
    o.placeId = old && old.placeId || ''; o.adminUploaded = true; o.createdBy = old && old.createdBy || a.uid; o.updated = Date.now(); o._old = !!old;
    clean.push(o);
  });
  var out = { ok: true, total: rows.length, valid: clean.length, newCount: clean.filter(function (o) { return !o._old; }).length, changed: clean.filter(function (o) { return o._old; }).length, errors: errors.slice(0, 200), errorCount: errors.length };
  if (!req.commit) return out;
  clean.forEach(function (o) { delete o._old; });
  var res = saveMasterRows_(a.uid, k, clean, true);
  var ver = 'M' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyyMMdd-HHmm');
  sheet_('Upload_Log').appendRow([ver, new Date(), a.uid, k === 'org' ? 'places' : 'experts', String(req.fileName || ''), rows.length, out.newCount, out.changed, '', 'errors: ' + errors.length]);
  bump_('MASTER_VER');
  out.committed = true; out.version = ver; out.saved = res.saved; return out;
}

/* ---------- v2.0.1: VT chooses school / VTP / sector / job role himself; schools come from the department list ---------- */
/* compact list: [udise, school, district, block, jobRoles[], {class: students}] – cached per department-list version */
function schoolList_(u, req) {
  var ver = ver_('DEPT_VER') + '-' + academicYear_(), cc = CacheService.getScriptCache();
  if (req.ver && req.ver === ver) return { ok: true, ver: ver, same: true };
  var n = Number(cc.get('sl_' + ver + '_n') || 0);
  if (n) { var parts = cc.getAll(Array.apply(null, Array(n)).map(function (x, i) { return 'sl_' + ver + '_' + i; })), txt = '', okAll = true;
    for (var i = 0; i < n; i++) { var p = parts['sl_' + ver + '_' + i]; if (!p) { okAll = false; break; } txt += p; }
    if (okAll) return { ok: true, ver: ver, schools: JSON.parse(txt) }; }
  var ay = academicYear_(), by = {};
  v2cols_('Dept_Students', ['UDISE', 'School', 'District', 'Block', 'Class', 'In Latest List', 'Academic Year', 'Job Role Code']).forEach(function (r) {
    if (v2s_(r[6]) !== ay || /^no$/i.test(v2s_(r[5]))) return;
    var ud = normUdise_(r[0]); if (!ud) return;
    var o = by[ud] = by[ud] || [ud, v2s_(r[1]), v2s_(r[2]).toUpperCase(), v2s_(r[3]), {}, {}];
    var c = String(Number(r[4]) || ''); if (c) o[5][c] = (o[5][c] || 0) + 1;
    var j = v2s_(r[7]); if (j) o[4][j] = 1;
  });
  v2cols_('Dept_Schools', ['UDISE', 'School', 'District', 'Block', 'VE Job Roles']).forEach(function (r) {
    var ud = normUdise_(r[0]); if (!ud) return;
    var o = by[ud] = by[ud] || [ud, '', '', '', {}, {}];
    if (v2s_(r[1])) o[1] = v2s_(r[1]); if (v2s_(r[2])) o[2] = v2s_(r[2]).toUpperCase(); if (v2s_(r[3])) o[3] = v2s_(r[3]);
    String(r[4] || '').split(/[,\s]+/).filter(String).forEach(function (j) { o[4][j] = 1; });
  });
  var list = Object.keys(by).map(function (k) { var o = by[k]; o[4] = Object.keys(o[4]).sort(); return o; }).filter(function (o) { return o[1]; }).sort(function (a, b) { return a[2] === b[2] ? (a[1] < b[1] ? -1 : 1) : (a[2] < b[2] ? -1 : 1); });
  try { var t = JSON.stringify(list), k = 0, put = {}; for (var i2 = 0; i2 < t.length; i2 += 90000) put['sl_' + ver + '_' + (k++)] = t.slice(i2, i2 + 90000); put['sl_' + ver + '_n'] = String(k); var ks = Object.keys(put); for (var j2 = 0; j2 < ks.length; j2 += 20) { var part = {}; ks.slice(j2, j2 + 20).forEach(function (x) { part[x] = put[x]; }); cc.putAll(part, 21600); } } catch (e) {}
  return { ok: true, ver: ver, schools: list };
}
/* one school: class-wise students, approved job roles and the VE batches other VTs already run there (duplicate warning) */
function schoolInfo_(u, req) {
  var ud = normUdise_(req.udise); if (!ud) return { ok: false, error: 'udise' };
  var ay = academicYear_(), rows = deptRowsOf_(ud, ay), cls = {}, jrs = {};
  rows.forEach(function (o) { cls[o.cls] = (cls[o.cls] || 0) + 1; if (o.jr) jrs[o.jr] = 1; });
  var sch = deptSchool_(ud); if (sch) (sch.jobRoles || []).forEach(function (j) { jrs[j] = 1; });
  var sh = sheet_('Sections'), last = sh.getLastRow(), batches = [], w = TABS.Sections.length, names = {};
  try { var us = sheet_('Users'); if (us.getLastRow() > 1) us.getRange(2, 1, us.getLastRow() - 1, 2).getValues().forEach(function (r) { names[String(r[0]).toLowerCase()] = String(r[1]); }); } catch (e) {}
  if (last > 1) sh.getRange(2, 1, last - 1, w).getValues().forEach(function (r) {
    var x; try { x = JSON.parse(r[w - 1]); } catch (e) { return; }
    if (!x || x.active === false || normUdise_(x.udise) !== ud || String(x.vt).toLowerCase() === u.uid.toLowerCase()) return;
    batches.push({ id: x.id, vt: x.vt, vtName: names[String(x.vt).toLowerCase()] || '', jr: x.jr, jrName: x.jrName, cls: x.cls, sec: x.sec });
  });
  return { ok: true, udise: ud, school: sch, classes: cls, jobRoles: Object.keys(jrs).sort(), batches: batches, students: rows.length };
}
/* school not in the list → request to the Admin; the VT waits until it is approved */
function schoolReq_(u, req) {
  var ud = normUdise_(req.udise), name = String(req.school || '').trim(), why = String(req.reason || '').trim();
  if (ud.length < 9 || ud.length > 11 || name.length < 3 || !req.district) return { ok: false, error: 'fields' };
  var open = readReqs_('School_Requests').filter(function (r) { return r['VT ID'].toLowerCase() === u.uid.toLowerCase() && r.Status === 'Pending'; });
  if (open.length) return { ok: false, error: 'pending', id: open[0].ID };
  var id = 'SR-' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();
  var o = { id: id, vt: u.uid, udise: ud, school: name, district: String(req.district).toUpperCase(), block: String(req.block || ''), reason: why, mobile: String(req.mobile || '') };
  sheet_('School_Requests').appendRow([id, new Date(), u.uid, String(req.vtName || u.name || ''), o.mobile ? "'" + o.mobile : '', "'" + ud, name, o.district, o.block, why, 'Pending', '', '', '', JSON.stringify(o)]);
  return { ok: true, id: id };
}
function mySchoolReq_(u) {
  var l = readReqs_('School_Requests').filter(function (r) { return r['VT ID'].toLowerCase() === u.uid.toLowerCase(); });
  var r = l[l.length - 1]; if (!r) return { ok: true, req: null };
  return { ok: true, req: { id: r.ID, udise: r.UDISE, school: r.School, district: r.District, block: r.Block, status: r.Status, note: r.Note, created: r.Created } };
}
function decideSchool_(a, req) {
  var r = readReqs_('School_Requests').filter(function (x) { return x.ID === req.id; })[0];
  if (!r || r.Status !== 'Pending') return { ok: false, error: 'state' };
  var sh = sheet_('School_Requests'), now = new Date(), approve = !!req.approve;
  sh.getRange(r.row, 11, 1, 4).setValues([[approve ? 'Approved' : 'Rejected', a.uid, now, String(req.note || '')]]);
  if (approve) deptUploadSchools_(a, { commit: true, fileName: 'school request ' + r.ID, rows: [{ udise: r.UDISE, school: req.school || r.School, district: req.district || r.District, block: req.block || r.Block, jobRoles: req.jobRoles || '' }] });
  logChange_(a.uid, 'Admin App', 'School request', r.ID, approve ? 'approve' : 'reject', r.UDISE, String(req.note || ''));
  return { ok: true };
}
