/* Kaushal Pragati v2.0 – extra dashboard data (P4): school master fields on every section (LD-03 / LD-20 / LD-21),
 * gender & social category (LD-06, B-13), textbooks (LD-08), exit survey (LD-14), VT day log (L-08 / L-09),
 * department-list mapping lists (M-17), HOS details (H-07). Called by buildSnapshotNow_ just before it saves. */

/* read only some columns of a big tab (Dept_Students can have ~2 lakh rows) */
function v2cols_(tab, names) {
  var sh = sheet_(tab); if (!sh || sh.getLastRow() < 2) return [];
  var h = TABS[tab], n = sh.getLastRow() - 1, idx = names.map(function (x) { return h.indexOf(x); });
  var lo = Math.min.apply(null, idx) + 1, hi = Math.max.apply(null, idx) + 1;
  var v = sh.getRange(2, lo, n, hi - lo + 1).getValues();
  return v.map(function (r) { return idx.map(function (i) { return r[i - lo + 1]; }); });
}
function v2s_(x) { return String(x === undefined || x === null ? '' : x).replace(/^'/, '').trim(); }

function snapV2_(O, ctx) {
  var ay = academicYear_(), T = ctx.T;
  var V = O.v2 = { ay: ay, schools: {}, daylog: {}, exit: {}, books: {}, map: { schools: [], pendingTransfers: 0, escalated: 0, pendingCorr: 0, notMappedStudents: 0, deptStudents: 0 }, hos: 0 };

  // school master from the department
  v2cols_('Dept_Schools', ['UDISE', 'School', 'District', 'Block', 'HOS Name', 'HOS Mobile', 'Funding (Samagra / PM Shri)', 'School Category', 'Management', 'VE Approval Year']).forEach(function (r) {
    var u = normUdise_(r[0]); if (!u) return;
    V.schools[u] = { school: v2s_(r[1]), district: v2s_(r[2]), block: v2s_(r[3]), hos: v2s_(r[4]), hosMobile: v2s_(r[5]).replace(/\D/g, '').slice(-10), funding: v2s_(r[6]), category: v2s_(r[7]), management: v2s_(r[8]), approval: v2s_(r[9]) };
    if (v2s_(r[4])) V.hos++;
  });

  // students: gender + social category + CWSN per batch
  var bySec = {};
  Object.keys(ctx.stuU || {}).forEach(function (u) { (ctx.stuU[u] || []).forEach(function (s) {
    if (s.active === false) return;
    var b = bySec[s.secId] = bySec[s.secId] || { M: 0, F: 0, O: 0, cat: {}, cwsn: 0 };
    var g = s.gender === 'F' ? 'F' : s.gender === 'M' ? 'M' : 'O'; b[g]++;
    var c = String(s.cat || '').toUpperCase().replace(/[^A-Z]/g, '') || 'NA'; if (/^GEN/.test(c)) c = 'GEN'; b.cat[c] = (b.cat[c] || 0) + 1;
    if (/^(y|yes|हाँ|1|true)/i.test(String(s.cwsn || ''))) b.cwsn++;
  }); });

  // textbooks (L-10) and exit survey (L-13)
  c_read_('Records').forEach(function (r) { var x = r._raw; if (x.type === 'books' && x.status !== 'void' && (!x.ay || x.ay === ay)) V.books[x.secId] = { avail: x.avail, count: x.count === undefined ? '' : x.count, recv: x.recvDate || '', teacher: x.teacher || '' }; });
  c_read_('Exit_Survey').forEach(function (r) { var x = r._raw; if (x.ay && x.ay !== ay) return; var e = V.exit[x.secId] = V.exit[x.secId] || { n: 0, next: {}, career: {}, like: 0, useful: {} }; var a = x.answers || {}; e.n++;
    e.next[a.next] = (e.next[a.next] || 0) + 1; e.career[a.career] = (e.career[a.career] || 0) + 1; e.like += Number(a.like) || 0; e.useful[a.useful] = (e.useful[a.useful] || 0) + 1; });

  // VT day log: this month + last month – leave by type, other work days
  var m0 = T.slice(0, 7), dm = new Date(T + 'T00:00:00'); dm.setMonth(dm.getMonth() - 1); var m1 = Utilities.formatDate(dm, 'Asia/Kolkata', 'yyyy-MM');
  c_read_('Day_Log').forEach(function (r) { var x = r._raw, vt = String(r['VT ID'] || x.vt || ''), mo = String(x.date || '').slice(0, 7); if (mo !== m0 && mo !== m1) return;
    var d = V.daylog[vt] = V.daylog[vt] || {}; var k = d[mo] = d[mo] || { leave: {}, holiday: 0, work: 0, workTypes: {} };
    if (x.dayType === 'vtleave') k.leave[x.leaveType || '?'] = (k.leave[x.leaveType || '?'] || 0) + 1;
    if (x.dayType === 'holiday') k.holiday++;
    if ((x.work || []).length) { k.work++; x.work.forEach(function (w) { k.workTypes[w] = (k.workTypes[w] || 0) + 1; }); } });

  // department list vs mapping (M-17)
  var mapped = {}; v2cols_('VE_Map', ['KP Student ID', 'Academic Year', 'Removed On']).forEach(function (r) { if (v2s_(r[1]) === ay && !r[2]) mapped[v2s_(r[0])] = 1; });
  var perSchool = {};
  v2cols_('Dept_Students', ['KP Student ID', 'Academic Year', 'UDISE', 'Class', 'Gender', 'In Latest List']).forEach(function (r) {
    if (v2s_(r[1]) !== ay || /^no$/i.test(v2s_(r[5]))) return;
    var u = normUdise_(r[2]), p = perSchool[u] = perSchool[u] || { udise: u, total: 0, mapped: 0, byCls: {} }; p.total++; V.map.deptStudents++;
    var c = String(r[3]); p.byCls[c] = p.byCls[c] || [0, 0]; p.byCls[c][0]++;
    if (mapped[v2s_(r[0])]) { p.mapped++; p.byCls[c][1]++; } else V.map.notMappedStudents++;
  });
  var secU = {}; O.sections.forEach(function (s) { secU[normUdise_(s.udise)] = (secU[normUdise_(s.udise)] || 0) + 1; });
  Object.keys(perSchool).forEach(function (u) { var p = perSchool[u], sm = V.schools[u] || {}; V.map.schools.push([u, sm.school || '', sm.district || '', sm.block || '', p.total, p.mapped, p.total - p.mapped, secU[u] || 0, JSON.stringify(p.byCls)]); });
  Object.keys(V.schools).forEach(function (u) { if (!perSchool[u] && !secU[u]) { var sm = V.schools[u]; V.map.schools.push([u, sm.school, sm.district, sm.block, 0, 0, 0, 0, '{}']); } });
  readReqs_('Map_Requests').forEach(function (q) { var st = String(q['Status (Pending/Approved/Rejected/Escalated)'] || q.Status || ''); if (/Pending/i.test(st)) V.map.pendingTransfers++; if (/Escalated/i.test(st)) V.map.escalated++; });
  readReqs_('Corr_Requests').forEach(function (q) { if (/Pending/i.test(String(q.Status || ''))) V.map.pendingCorr++; });

  // put the master fields on every section (filters + breakdowns run in the browser)
  O.sections.forEach(function (s) {
    var sm = V.schools[normUdise_(s.udise)] || {}, g = bySec[s.id] || { M: 0, F: 0, O: 0, cat: {}, cwsn: 0 };
    s.funding = sm.funding || ''; s.category = sm.category || ''; s.management = sm.management || ''; s.hos = sm.hos || ''; s.hosMobile = sm.hosMobile || '';
    s.boys = g.M; s.girlsN = g.F; s.cat = g.cat; s.cwsn = g.cwsn;
    s.books = (V.books[s.id] || {}).avail || '';
    s.exitN = (V.exit[s.id] || {}).n || 0;
  });
}
