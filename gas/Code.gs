/**
 * Kaushal Pragati – VE Course Tracking (Pilot)  ·  Backend v1.1
 * Paste this whole file into Extensions > Apps Script of the RAW DATA Google Sheet ("KP Pilot Data").
 * v1.3: the same project also needs the files Admin.gs and Calc.gs (File > + > Script).
 * First time / after update:
 *   1) Run  setupSheet()  (approve permissions). Creates/repairs tabs, photo + backup folders, daily backup trigger.
 *   2) Deploy > Manage deployments > Edit > Version: New version > Deploy   (URL stays the same).
 *   3) Only once before the pilot: menu  Kaushal Pragati > Demo डेटा हटाएँ  (clears all data tabs, keeps Users).
 * Users tab: UserID (no "-" in ID), VT Name, Mobile, Password (plain; auto-hashed at first login or via menu).
 */

var APP_VERSION = '2.0.1';   // v1.7: also sent to phones as appLatest – an older app shows the "update" banner
var TOKEN_DAYS = 60;
var BACKUP_KEEP_DAYS = 30;
var SYNCLOG_KEEP_DAYS = 180;

var TABS = {
  Users: ['UserID', 'VT Name', 'Mobile', 'Password (plain – auto cleared)', 'PassHash', 'Active (Yes/No)', 'Tokens', 'Last Login', 'Created', 'Must Change PW', 'Failed Logins', 'Locked Until', 'Revoked At', 'Created By', 'UDISE', 'VTP', 'VC', 'Sector', 'Job Roles', 'District', 'Block'],
  VT_Profile: ['VT ID', 'VT Name', 'Mobile', 'UDISE', 'School', 'District', 'Block', 'Block Source', 'VTP', 'Joining Date', 'Term Start', 'Term End', 'Setup Complete', 'Updated', 'VC', 'Sector', 'Changes by VT (with reason)', 'Raw JSON'],
  Sections: ['Section ID', 'Current VT ID', 'UDISE', 'Job Role Code', 'Job Role', 'Sector', 'Class', 'Section', 'Periods / Week', 'Minutes / Period', 'Start Date (if different)', 'Academic Year', 'Active', 'VT History', 'Updated', 'Raw JSON'],
  Students: ['KP Student ID', 'UDISE', 'Section ID', 'Added By VT', 'Job Role', 'Class', 'Section', 'Student Name', 'Roll No', 'Gender', 'Father / Mother Name', 'UDISE+ ID / PEN', 'Social Category', 'CWSN', 'Date of Birth', 'Age (1 Apr)', 'Mobile', 'Active', 'Updated', 'Status (left / passout)', 'Leave Reason', 'Left On', 'Raw JSON'],
  Equipment: ['Key', 'UDISE', 'Job Role', 'Item', 'Status', 'Updated By VT', 'Updated', 'Raw JSON'],
  Checkins: ['Record ID', 'VT ID', 'UDISE', 'Date', 'Time', 'Latitude', 'Longitude', 'Accuracy (m)', 'Selfie', 'Device Created', 'Server Synced', 'Raw JSON'],
  Sessions: ['Record ID', 'VT ID', 'UDISE', 'Section ID', 'Job Role', 'Class', 'Section', 'Date', 'Session Held', 'Reason Not Held', 'Periods', 'Minutes / Period', 'Hours', 'Session Type', 'LO 1', 'LO 2', 'LO Status', 'Topics Ticked', 'Enrolled', 'Present', 'Absent Student IDs', 'Practical Photo', 'Equipment Used', 'Remarks', 'Warnings', 'Duplicate Of', 'Late Entry', 'Device Created', 'Server Synced', 'Status', 'Void Reason', 'Raw JSON'],
  Activities: ['Record ID', 'VT ID', 'UDISE', 'Section ID', 'Job Role', 'Class', 'Section', 'Activity Type', 'Event ID', 'Event Name', 'Date', 'End Date', 'Org ID', 'Organisation', 'Expert ID', 'Resource Person', 'Topic', 'Hours', 'Days', 'Enrolled', 'Present', 'Absent Student IDs', 'OJT Days (per student)', 'Marks (per student)', 'Max Marks', 'CCE Marks (per student)', 'Portfolio Checked (per student)', 'Project Title', 'Photo', 'Remarks', 'Device Created', 'Server Synced', 'Status', 'Void Reason',
    'Stage', 'Units', 'Start Time', 'End Time', 'Latitude', 'Longitude', 'GPS Accuracy (m)', 'Supervisor', 'Supervisor Mobile', 'Supervisor Rating', 'Coverage % (at assessment)', 'Re-test Reason', 'Saw / Learnt', 'App Version', 'Raw JSON'],
  Activity_Students: ['Key', 'Record ID', 'KP Student ID', 'VT ID', 'UDISE', 'Section ID', 'Job Role', 'Class', 'Section', 'Activity Type', 'Event Name', 'Date', 'Present', 'OJT Days', 'Marks', 'Max Marks', 'CCE Marks', 'Portfolio Checked', 'Status', 'Server Synced'],
  VE_Lab: ['Key', 'UDISE', 'Job Role Code', 'Job Role', 'VE Lab', 'Reason (if No)', 'Remarks', 'Updated By VT', 'Updated', 'Raw JSON'],
  Organisations: ['Org ID', 'District', 'Block', 'Name', 'Contact Person / Owner', 'Contact No', 'Email', 'Type', 'Sectors', 'Can Offer', 'Address', 'Pin Code', 'Created By VT', 'Updated', 'MoU', 'MoU Date', 'MoU Document', 'OJT Seats / Year', 'Place ID', 'Added By', 'Distance from schools (km)', 'Raw JSON'],
  Experts: ['Expert ID', 'District (list)', 'Name', 'Designation', 'Contact No', 'Email', 'Expert Type', 'Org ID', 'Organisation / Shop', 'Expert District', 'Block', 'Address', 'Expertise / Sector', 'Created By VT', 'Updated', 'Place ID', 'Added By', 'Raw JSON'],
  Section_Summary: ['Section ID', 'VT ID', 'UDISE', 'Job Role', 'Class', 'Section', 'App Computed At', 'App Version', 'Coverage %', 'Part A %', 'Part B %', 'Theory Hrs', 'Theory Planned', 'Practical Hrs', 'Practical Planned', 'Hours Logged', 'Expected Hrs Till Date', 'Pace %', 'Status', 'Sessions Held', 'Sessions Total', 'Void Count', 'Pending Sync On Phone', 'Attendance %', 'Exposure %', 'Remedial Students', 'LO Verified', 'LO Claimed', 'LO Started', 'LO Not Started', 'Raw JSON'],
  Void_Log: ['Record ID', 'Record Type', 'VT ID', 'Reason', 'Voided At (device)', 'Logged At (server)'],
  Sync_Log: ['Server Time', 'VT ID', 'Action', 'Record ID', 'Result', 'Seconds'],
  Login_Log: ['Time', 'App', 'User ID', 'Role', 'Result', 'Detail'],
  Records: ['ID', 'Type', 'VT ID', 'UDISE', 'Section ID', 'Job Role', 'Class', 'Date', 'Summary', 'Status', 'Device Created', 'Server Synced', 'Raw JSON'],
  Competency: ['Key', 'Record ID', 'VT ID', 'UDISE', 'Section ID', 'Job Role', 'Class', 'Unit / Assessment', 'KP Student ID', 'Level (C=competent, N=not yet, A=absent)', 'Re-assessment', 'Date', 'Server Synced'],
  Verifications: ['ID', 'Visit Date', 'Time', 'By User', 'By Name', 'Role', 'Section ID', 'VT ID', 'UDISE', 'District', 'VT Present', 'Class Running', 'Head Count', 'LO Seen', 'Lab', 'Register Present (prev. day)', 'Students Asked', 'Correct', 'Partly', 'Wrong', 'Latitude', 'Longitude', 'GPS Accuracy', 'Photo', 'Remarks', 'Server Synced', 'Raw JSON'],
  // v2.0 – department student / school list and VE batch mapping (Dept.gs)
  Dept_Students: ['KP Student ID', 'Academic Year', 'UDISE', 'School', 'District', 'Block', 'Class', 'Dept Section', 'Student Name', 'Gender', 'Date of Birth', 'Father Name', 'Mother Name', 'Social Category', 'CWSN', 'PEN', 'SRN', 'Mobile', 'In Latest List', 'Upload Version', 'Updated', 'Std Name', 'Std Gender', 'Std DOB', 'Std Father', 'Job Role Code', 'Raw JSON'],
  Dept_Schools: ['UDISE', 'School', 'District', 'Block', 'HOS Name', 'HOS Mobile', 'Funding (Samagra / PM Shri)', 'School Category', 'Management', 'VE Approval Year', 'Latitude', 'Longitude', 'Upload Version', 'Updated', 'VE Job Roles', 'Raw JSON'],
  VE_Map: ['Key', 'KP Student ID', 'Academic Year', 'UDISE', 'Batch ID', 'Job Role Code', 'Job Role', 'Class', 'VT ID', 'Mapped On', 'Removed On', 'Remove Reason', 'VE Status', 'VE Status Date', 'VE Status Remark', 'Updated'],
  Map_Requests: ['ID', 'Created', 'KP Student ID', 'Student Name', 'UDISE', 'From VT', 'From Batch', 'To VT', 'To Batch', 'Reason', 'Status (Pending/Approved/Rejected/Escalated)', 'Decided By', 'Decided At', 'Note'],
  Corr_Requests: ['ID', 'Created', 'KP Student ID', 'Student Name', 'UDISE', 'VT ID', 'Field', 'Current Value', 'Correct Value', 'Reason', 'Status', 'Decided By', 'Decided At', 'Note'],
  Upload_Log: ['Version', 'Time', 'By', 'Kind', 'File', 'Rows', 'New', 'Changed', 'Missing (not in new list)', 'Note'],
  Master_History: ['Kind', 'ID', 'Place ID', 'Superseded On', 'By', 'Old JSON'],
  School_Requests: ['ID', 'Created', 'VT ID', 'VT Name', 'Mobile', 'UDISE', 'School', 'District', 'Block', 'Reason', 'Status', 'Decided By', 'Decided On', 'Note', 'Raw JSON'],   // v2.0.1: school not in the department list
  Day_Log: ['Key', 'VT ID', 'UDISE', 'Date', 'Day Type', 'Other Work', 'Leave Type', 'Note', 'Synced', 'Raw JSON'],   // v2.0 L-07 / L-08 / L-09
  Exit_Survey: ['Key', 'VT ID', 'UDISE', 'Student ID', 'Batch', 'Job Role', 'Class', 'Academic Year', 'Date', 'Next', 'Career', 'Liked VE (1-5)', 'Useful', 'Opinion', 'Synced', 'Raw JSON'],   // v2.0 L-13   // v2.0 G-15: a corrected place keeps its ID; the old version is kept here as Superseded
  Feedback: ['ID', 'Created', 'VT ID', 'UDISE', 'District', 'VTP', 'Kind', 'Category', 'Text', 'Survey Answers', 'Photo', 'App Version', 'Device', 'Screen', 'Status', 'Reply', 'Replied By', 'Replied At', 'Server Synced', 'Raw JSON']
};

/* ---------------- Setup, menu, backup, reset ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Kaushal Pragati')
    .addItem('पासवर्ड सुरक्षित करें (Hash passwords)', 'hashPlainPasswords')
    .addItem('Setup / Repair tabs', 'setupSheet')
    .addItem('अभी बैकअप लें', 'dailyBackup')
    .addItem('Admin पासवर्ड सुरक्षित करें', 'hashAdminPasswords')
    .addSeparator()
    .addItem('Demo डेटा हटाएँ (पायलट से पहले एक बार)', 'resetDemoData')
    .addToUi();
}

function setupSheet() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var h = TABS[name];
    migrateTab_(sh, h);
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#1D3256').setFontColor('#FFFFFF').setWrap(true);
    sh.setFrozenRows(1);
    if (h[h.length - 1] === 'Raw JSON') sh.hideColumns(h.length);
  });
  var users = ss.getSheetByName('Users'); users.hideColumns(5); users.hideColumns(7);
  var def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SALT')) p.setProperty('SALT', Utilities.getUuid());
  if (!p.getProperty('PHOTO_ROOT')) {
    var root = DriveApp.createFolder('Kaushal Pragati – Photos');
    p.setProperty('PHOTO_ROOT', root.getId());
    ['Selfies', 'Practical', 'Activities'].forEach(function (n) { p.setProperty('F_' + n, root.createFolder(n).getId()); });
  }
  ['Feedback', 'Verification', 'Documents'].forEach(function (n) { if (!p.getProperty('F_' + n)) p.setProperty('F_' + n, DriveApp.getFolderById(p.getProperty('PHOTO_ROOT')).createFolder(n).getId()); });   // v1.8
  if (!p.getProperty('BACKUP_ROOT')) p.setProperty('BACKUP_ROOT', DriveApp.createFolder('Kaushal Pragati – Backups').getId());
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'dailyBackup'; });
  if (!has) ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(2).create();
  hashPlainPasswords();
  setupAdmin_();
}

/** If a tab's header differs from the current version, move every existing row to the new column positions by header name. */
function migrateTab_(sh, h) {
  var lastC = sh.getLastColumn(), lastR = sh.getLastRow();
  if (lastR < 1 || lastC < 1) return;
  var old = sh.getRange(1, 1, 1, lastC).getValues()[0].map(String);
  if (old.join('|') === h.join('|') || !old[0]) return;
  if (lastR > 1) {
    var data = sh.getRange(2, 1, lastR - 1, lastC).getValues();
    var map = h.map(function (k) { var i = old.indexOf(k); if (i < 0 && k === 'District (list)') i = old.indexOf('District'); if (i < 0 && k === 'Organisation / Shop') i = old.indexOf('Organisation'); return i; });
    var rows = data.map(function (r) { return map.map(function (i) { return i >= 0 ? r[i] : ''; }); });
    sh.getRange(2, 1, lastR - 1, Math.max(lastC, h.length)).clearContent();
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(2, 1, rows.length, h.length).setValues(rows);
  }
  sh.showColumns(1, sh.getMaxColumns());
}

function hashPlainPasswords() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Users');
  var last = sh.getLastRow(); if (last < 2) return;
  var v = sh.getRange(2, 1, last - 1, 9).getValues();
  v.forEach(function (r, i) {
    var uid = String(r[0]).trim(), pw = String(r[3]);
    if (uid && pw) {
      sh.getRange(i + 2, 4).setValue('');
      sh.getRange(i + 2, 5).setValue(hash_(uid, pw));
      sh.getRange(i + 2, 10).setValue('Yes');   // v1.7: a password typed in the sheet must be changed at first login
      if (!r[5]) sh.getRange(i + 2, 6).setValue('Yes');
      if (!r[8]) sh.getRange(i + 2, 9).setValue(new Date());
    }
  });
}

/** Daily: copy of this spreadsheet into the Backups folder (last 30 kept) + Sync_Log older than 180 days removed. */
function dailyBackup() {
  var ss = SpreadsheetApp.getActive(), p = PropertiesService.getScriptProperties();
  var folder = DriveApp.getFolderById(p.getProperty('BACKUP_ROOT'));
  var stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' – backup – ' + stamp, folder);
  var limit = Date.now() - BACKUP_KEEP_DAYS * 864e5, files = folder.getFiles();
  while (files.hasNext()) { var f = files.next(); if (f.getDateCreated().getTime() < limit) f.setTrashed(true); }
  var log = ss.getSheetByName('Sync_Log'), last = log.getLastRow();
  if (last > 1) {
    var cut = Date.now() - SYNCLOG_KEEP_DAYS * 864e5, v = log.getRange(2, 1, last - 1, 1).getValues(), n = 0;
    for (var i = 0; i < v.length; i++) { var t = v[i][0] instanceof Date ? v[i][0].getTime() : Date.parse(v[i][0]); if (t && t < cut) n++; else break; }
    if (n) log.deleteRows(2, n);
  }
}

/** One-time before the pilot: clears every data tab (Users kept), rewrites headers, logs out all devices. */
function resetDemoData() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Demo डेटा हटाएँ?', 'Users tab को छोड़कर सभी tabs का डेटा हट जाएगा और सभी फ़ोन लॉग-आउट होंगे। (बैकअप पहले बन जाएगा)', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  try { dailyBackup(); } catch (e) {}
  var ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(function (name) {
    if (name === 'Users') return;
    var sh = ss.getSheetByName(name); if (!sh) return;
    sh.clear(); sh.showColumns(1, sh.getMaxColumns());
  });
  var u = ss.getSheetByName('Users'), last = u.getLastRow();
  if (last > 1) u.getRange(2, 7, last - 1, 1).clearContent();
  PropertiesService.getScriptProperties().setProperty('DATA_EPOCH', String(Date.now()));
  setupSheet();
  ui.alert('हो गया। अब VT ऐप में दोबारा लॉगिन करेंगे तो नया सेटअप शुरू होगा।');
}

/* ---------------- HTTP ---------------- */

function doGet() { return json_({ ok: true, app: 'Kaushal Pragati API', version: APP_VERSION, time: new Date().toISOString() }); }

/* v1.9.1: only actions that WRITE wait for the shared lock – reading (bootstrap, pull, dashboard, admin lists…) never queues.
   Sync_Log keeps writes, errors and slow calls only (it was filling up with background reads). */
var READ_ACTIONS = { ping: 1, bootstrap: 1, pull: 1, comments: 1, inventory: 1, dashData: 1, dashPhoto: 1, dashSecDetail: 1, verPlan: 1, deptStudents: 1, myRequests: 1, schoolList: 1, schoolInfo: 1, mySchoolReq: 1, adminDeptInfo: 1, adminMapReqs: 1,
  adminMe: 1, adminTestBatches: 1, adminUsers: 1, adminGetRules: 1, adminGetLists: 1, adminLog: 1, adminLoginLog: 1, adminOverview: 1, adminHealth: 1,
  adminSessionInfo: 1, adminCurVersions: 1, adminCurRoles: 1, adminCurRole: 1, adminPreviewRules: 1, dashRefresh: 1 };   // dashRefresh has its own lock
var LOG_SLOW_SEC = 5;
function doPost(e) {
  var t0 = Date.now(), req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  var a = String(req.action || ''), lock = null, who = req.uid || req.auid || '';
  var done = function (out, id) {
    var sec = Math.round((Date.now() - t0) / 100) / 10;
    if (!READ_ACTIONS[a] || !out.ok || sec >= LOG_SLOW_SEC) {
      if (!(out.ok === false && (out.error === 'auth' || out.error === 'revoked' || out.error === 'cooldown'))) log_(who, a, id || '', out.ok ? 'ok' : (out.error || 'error'), sec);
    }
    return json_(out);
  };
  try {
    if (!READ_ACTIONS[a]) { lock = LockService.getScriptLock(); lock.waitLock(25000); }
    if (a === 'ping') return json_({ ok: true, time: new Date().toISOString(), epoch: epoch_(), version: APP_VERSION });
    if (a === 'login') return done(login_(req), '');
    if (a === 'publicTicket') return done(publicTicket_(req), '');   // v2.0 L-01: help before login
    if (a.indexOf('admin') === 0 || a.indexOf('dash') === 0 || a.indexOf('ver') === 0) { var ar = adminHandle_(req); ar.appLatest = APP_VERSION; return done(ar, req.id || req.secId || ''); }
    var user = auth_(req);
    if (!user) return json_({ ok: false, error: revokedFor_(req) ? 'revoked' : 'auth' });
    var out;
    if (a === 'changePassword') out = changePassword_(user, req);
    else if (a === 'saveMaster') out = saveMaster_(user, req);
    else if (a === 'sync') out = syncRecord_(user, req.record);
    else if (a === 'batch') out = batch_(user, req.items || []);
    else if (a === 'pull') out = pull_(user, req);
    else if (a === 'bootstrap') out = bootstrap_(user, req);
    else if (a === 'comments' || a === 'commentReply') out = vtComments_(user, req);
    else if (a === 'inventory') out = inventory_(user, req);
    else if (a === 'deptStudents') out = deptStudents_(user, req);      // v2.0 M-03
    else if (a === 'schoolList') out = schoolList_(user, req);          // v2.0.1: VT chooses the school from the department list
    else if (a === 'schoolInfo') out = schoolInfo_(user, req);
    else if (a === 'schoolReq') out = schoolReq_(user, req);
    else if (a === 'mySchoolReq') out = mySchoolReq_(user);
    else if (a === 'mapStudents') out = mapStudents_(user, req);
    else if (a === 'veStatus') out = veStatus_(user, req);              // v2.0 M-13
    else if (a === 'transferReq') out = transferReq_(user, req);        // v2.0 M-08
    else if (a === 'transferAct') out = decideTransfer_(user.uid, req.id, !!req.approve, req.note, false);
    else if (a === 'corrReq') out = corrReq_(user, req);                // v2.0 M-12
    else if (a === 'myRequests') out = myRequests_(user);
    else out = { ok: false, error: 'unknown_action' };
    out.epoch = epoch_(); out.rulesVer = ver_('RULES_VER'); out.curVer = ver_('CUR_VER'); out.appLatest = APP_VERSION;
    return done(out, a === 'batch' ? (req.items || []).length + ' items' : ((req.record && req.record.id) || req.kind || ''));
  } catch (err) {
    var where = String(err && err.stack || '').split('\n').filter(function (l) { return /\.gs:\d+/.test(l) || /at /.test(l); }).slice(0, 2).join(' ← ').replace(/\s+/g, ' ');
    try { log_(who, a, '', 'ERROR ' + String(err).slice(0, 200) + ' @ ' + where.slice(0, 200), Math.round((Date.now() - t0) / 100) / 10); } catch (x) {}
    return json_({ ok: false, error: 'server', message: String(err) + (where ? ' @ ' + where : '') });
  } finally {
    if (lock) try { lock.releaseLock(); } catch (x) {}
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function epoch_() { return PropertiesService.getScriptProperties().getProperty('DATA_EPOCH') || '0'; }

function batch_(u, items) {
  var results = items.map(function (it) {
    try {
      if (it.kind === 'master') return saveMaster_(u, { kind: it.mkind, rows: it.rows });
      if (it.kind === 'record') return syncRecord_(u, it.record);
      return { ok: false, error: 'kind' };
    } catch (e) { return { ok: false, error: 'server', message: String(e) }; }
  });
  return { ok: true, results: results };
}

/* ---------------- Auth ---------------- */

function hash_(uid, pw) {
  var salt = PropertiesService.getScriptProperties().getProperty('SALT') || 'kp';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, uid.toLowerCase() + ':' + pw + ':' + salt, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}

function findUser_(uid) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Users');
  var last = sh.getLastRow(); if (last < 2) return null;
  var w = Math.min(13, sh.getMaxColumns()), v = sh.getRange(2, 1, last - 1, w).getValues();
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === String(uid).trim().toLowerCase()) {
      return { row: i + 2, uid: String(v[i][0]).trim(), name: v[i][1], mobile: String(v[i][2]), plain: String(v[i][3]), hash: v[i][4], active: String(v[i][5] || 'Yes'), tokens: String(v[i][6] || ''), sh: sh,
        must: /^yes$/i.test(String(v[i][9] || '')), fails: Number(v[i][10]) || 0, lockUntil: s_ts_(v[i][11]), revokedAt: s_ts_(v[i][12]), lastLogin: s_ts_(v[i][7]) };
    }
  }
  return null;
}

/* v1.7 security rules (editable in the Admin app) */
function secRule_(k, d) { try { var r = getRules_(); return r[k] !== undefined && r[k] !== '' ? Number(r[k]) : d; } catch (e) { return d; } }
function loginLog_(app, uid, role, result, detail) { try { var sh = sheet_('Login_Log'); if (sh) sh.appendRow([new Date(), app, uid, role || '', result, detail || '']); } catch (e) {} }
/* wrong password counter: after N wrong tries the account is locked for M minutes. cols = [failedCol, lockCol] (1-based) */
function loginFail_(sh, row, fails, cols) {
  var max = secRule_('login_max_fail', 5), mins = secRule_('login_lock_min', 15), n = fails + 1;
  if (n >= max) { sh.getRange(row, cols[0], 1, 2).setValues([[0, new Date(Date.now() + mins * 60000)]]); return { ok: false, error: 'locked', minutes: mins }; }
  sh.getRange(row, cols[0]).setValue(n); return { ok: false, error: 'wrong', left: max - n };
}

function login_(req) {
  var u = findUser_(req.uid || '');
  if (!u) { loginLog_('VT app', req.uid, 'VT', 'wrong', 'unknown id'); return { ok: false, error: 'wrong' }; }
  if (/^no$/i.test(u.active.trim())) { loginLog_('VT app', u.uid, 'VT', 'inactive'); return { ok: false, error: 'inactive' }; }
  if (u.lockUntil > Date.now()) { loginLog_('VT app', u.uid, 'VT', 'locked'); return { ok: false, error: 'locked', minutes: Math.ceil((u.lockUntil - Date.now()) / 60000) }; }
  var fz = Number(getRules_().freeze_days) || 0;   // v2.0 C-10: not used for N days → frozen until the Admin unlocks
  if (fz > 0 && u.lastLogin && u.hash && Date.now() - u.lastLogin > fz * 864e5) { loginLog_('VT app', u.uid, 'VT', 'frozen'); return { ok: false, error: 'frozen', days: fz }; }
  var pw = String(req.pw || '');
  var good = u.hash ? (u.hash === hash_(u.uid, pw)) : (u.plain !== '' && u.plain === pw);
  if (!good) { var f = loginFail_(u.sh, u.row, u.fails, [11, 12]); loginLog_('VT app', u.uid, 'VT', f.error); return f; }
  if (!u.hash) { u.sh.getRange(u.row, 4).setValue(''); u.sh.getRange(u.row, 5).setValue(hash_(u.uid, pw)); u.sh.getRange(u.row, 10).setValue('Yes'); u.must = true; }
  var token = Utilities.getUuid() + '.' + (Date.now() + TOKEN_DAYS * 864e5);
  var list = u.tokens ? u.tokens.split(',') : [];
  list = list.filter(validToken_); list.push(token); list = list.slice(-3);
  u.sh.getRange(u.row, 7).setValue(list.join(','));
  u.sh.getRange(u.row, 8).setValue(new Date());
  if (u.fails || u.lockUntil) u.sh.getRange(u.row, 11, 1, 2).setValues([[0, '']]);
  loginLog_('VT app', u.uid, 'VT', 'ok', u.must ? 'must change password' : '');
  return { ok: true, token: token, mustChange: u.must, user: { uid: u.uid, name: u.name, mobile: String(u.mobile).replace(/^'/, '') }, preset: presetOf_(u.uid), serverTime: new Date().toISOString(), epoch: epoch_() };
}

function validToken_(t) { var p = String(t).split('.'); return p.length === 2 && Number(p[1]) > Date.now(); }
function tokenIssued_(t, days) { return Number(String(t).split('.')[1] || 0) - days * 864e5; }

function auth_(req) {
  var u = findUser_(req.uid || '');
  if (!u || /^no$/i.test(u.active.trim()) || !req.token) return null;
  var list = u.tokens ? u.tokens.split(',') : [];
  if (list.indexOf(req.token) < 0 || !validToken_(req.token)) return null;
  return u;
}
/* the token was valid but the admin pressed "log out all devices" after it was issued */
function revokedFor_(req) {
  var u = findUser_(req.uid || ''); if (!u || !u.revokedAt || !req.token) return false;
  return validToken_(req.token) && tokenIssued_(req.token, TOKEN_DAYS) <= u.revokedAt;
}

function changePassword_(u, req) {
  if (u.hash !== hash_(u.uid, String(req.oldPw || ''))) return { ok: false, error: 'wrong' };
  var np = String(req.newPw || '');
  // v2.0 A1-02: 8–30 characters with capital + small letter + digit + special sign
  if (np.length < 8 || np.length > 30) return { ok: false, error: 'short' };
  if (!strongPw_(np) || np.toLowerCase() === u.uid.toLowerCase() || np === String(req.oldPw)) return { ok: false, error: 'weak' };
  u.sh.getRange(u.row, 5).setValue(hash_(u.uid, np));
  u.sh.getRange(u.row, 10).setValue('');
  u.sh.getRange(u.row, 7).setValue(req.token);   // other phones are logged out after a password change
  loginLog_('VT app', u.uid, 'VT', 'password changed');
  return { ok: true };
}

/* v2.0 L-01: a VT who cannot log in can still raise a ticket (no password needed; max 3 per user ID per day) */
function publicTicket_(req) {
  var uid = String(req.uid || '').trim().slice(0, 30), mob = String(req.mobile || '').replace(/\D/g, '').slice(-10), text = String(req.text || '').trim().slice(0, 600);
  if (!/^[6-9]\d{9}$/.test(mob) || text.length < 10) return { ok: false, error: 'input' };
  var c = CacheService.getScriptCache(), k = 'pt_' + (uid || mob).toLowerCase(), n = Number(c.get(k) || 0);
  if (n >= 3) return { ok: false, error: 'cooldown' };
  c.put(k, String(n + 1), 86400);
  var tok = 'T-' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyMM') + '-' + Utilities.getUuid().slice(0, 5).toUpperCase();
  sheet_('Feedback').appendRow(['FB-' + tok, new Date().toISOString(), uid || '(no login)', '', '', '', 'login-help', 'लॉगिन से पहले [' + tok + '] · ' + String(req.topic || ''), text + ' · नाम: ' + String(req.name || '').slice(0, 60) + ' · मोबाइल: ' + mob, '', '', String(req.appVer || ''), '', 'login page', 'Open', '', '', '', new Date(), JSON.stringify({ token: tok, uid: uid, mobile: mob, name: req.name })]);
  return { ok: true, token: tok };
}
function strongPw_(p) { return /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p); }
/* v2.0 A2-01: what the Admin filled for this VT (school, VTP, VC, sector, job roles) – the phone pre-fills set-up with it */
function presetOf_(uid) {
  var u = findUser_(uid); if (!u) return null;
  var w = TABS.Users.length, r = u.sh.getRange(u.row, 1, 1, Math.min(w, u.sh.getMaxColumns())).getValues()[0], i = TABS.Users.indexOf('UDISE');
  if (r.length <= i) return null;
  var p = { udise: String(r[i] || '').replace(/^'/, ''), vtp: String(r[i + 1] || ''), vc: String(r[i + 2] || ''), sector: String(r[i + 3] || ''), jobRoles: String(r[i + 4] || '').split(/[,|]/).map(function (x) { return x.trim(); }).filter(String), district: String(r[i + 5] || ''), block: String(r[i + 6] || '') };
  if (!p.udise && !p.vtp && !p.jobRoles.length) return null;
  var ds = p.udise ? deptSchool_(p.udise) : null; if (ds) { p.school = ds.school; p.district = p.district || ds.district; p.block = p.block || ds.block; }
  return p;
}

/* ---------------- Sheet helpers ---------------- */

function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function col_(tab, name) { return TABS[tab].indexOf(name); }

function idIndex_(sh) {
  var last = sh.getLastRow(), map = {};
  if (last < 2) return map;
  sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { map[String(r[0])] = i + 2; });
  return map;
}

function upsertRows_(name, rows) {
  if (!rows.length) return;
  var sh = sheet_(name), idx = idIndex_(sh), add = [];
  rows.forEach(function (r) {
    var at = idx[String(r[0])];
    if (at) sh.getRange(at, 1, 1, r.length).setValues([r]); else add.push(r);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
}

function rawAt_(tab, row) { var w = TABS[tab].length; try { return JSON.parse(sheet_(tab).getRange(row, w).getValue() || '{}'); } catch (e) { return {}; } }

function cnt_(o, v) { return Object.keys(o || {}).filter(function (k) { return o[k] === v; }).length; }
function txt_(v) { return (v === undefined || v === null) ? '' : v; }
function loStatusText_(o) { if (!o || typeof o !== 'object') return txt_(o); return Object.keys(o).map(function (k) { return k + ': ' + o[k]; }).join('; '); }
function now_() { return new Date(); }
function ageOn1Apr_(dob) {
  if (!dob) return '';
  var d = new Date(dob + 'T00:00:00'), t = new Date(), y = t.getMonth() < 3 ? t.getFullYear() - 1 : t.getFullYear(), ref = new Date(y, 3, 1);
  var a = ref.getFullYear() - d.getFullYear(); if (ref < new Date(ref.getFullYear(), d.getMonth(), d.getDate())) a--; return a;
}
function profileOf_(uid) {
  var sh = sheet_('VT_Profile'), last = sh.getLastRow(); if (last < 2) return null;
  var v = sh.getRange(2, 1, last - 1, TABS.VT_Profile.length).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === uid) { try { return JSON.parse(v[i][v[i].length - 1]); } catch (e) { return null; } }
  return null;
}

/* ---------------- Masters ---------------- */

function saveMaster_(u, req) {
  var k = req.kind, rows = req.rows || [], uid = u.uid, t = now_(), out = { ok: true, saved: 0 };
  if (k === 'profile') {
    var p = rows[0] || {};
    upsertRows_('VT_Profile', [[uid, txt_(p.name), txt_(p.mobile), "'" + txt_(p.udise), txt_(p.school), txt_(p.district), txt_(p.block), p.blockByVt ? 'VT' : 'Preload', txt_(p.vtp), txt_(p.joining), txt_(p.termStart), txt_(p.termEnd), p.setupDone ? 'Yes' : 'No', t, txt_(p.vc), txt_(p.sector), (p.changes || []).map(function (c) { return c.field + ': ' + c.from + ' → ' + c.to + ' (' + c.reason + ')'; }).join(' | '), JSON.stringify(p)]]);
    out.saved = 1;
  } else if (k === 'sections') {
    upsertRows_('Sections', rows.map(function (s) {
      return [s.id, txt_(s.vt) || uid, "'" + txt_(s.udise), s.jr, s.jrName, s.sector, s.cls, s.sec, s.ppw, s.mpp, txt_(s.start), s.ay, s.active === false ? 'No' : 'Yes', (s.vtHistory || []).map(function (h) { return h.vt + ' (' + h.from + ')'; }).join(' → '), t, JSON.stringify(s)];
    }));
    out.saved = rows.length;
  } else if (k === 'students') {
    var sh = sheet_('Students'), idx = idIndex_(sh), ok = [], conflicts = [];
    var veItems = [], denied = [];
    rows = rows.filter(function (s) {   // v2.0: students come only from the department list (mapStudents); the phone may update status fields
      if (!idx[s.id] && !s.fromDept) { denied.push(s.id); return false; }
      if (s.veStatus) veItems.push({ kpid: s.id, status: s.veStatus, date: s.leftOn || s.statusOn || '', remark: s.leftReason || s.statusRemark || '' });
      return true;
    });
    if (veItems.length) veStatus_(u, { items: veItems });
    out.denied = denied;
    rows.forEach(function (s) { if (s.consentPhoto && String(s.consentPhoto).indexOf('data:') === 0) s.consentPhoto = savePhoto_(s.consentPhoto, 'Documents', s.id + '-consent.jpg'); });   // v2.0 A8-05
    rows.forEach(function (s) {
      var at = idx[s.id];
      if (at) { var ex = rawAt_('Students', at); if (ex.created && s.created && String(ex.created) !== String(s.created) && ex.udise === s.udise && ex.name !== s.name) { conflicts.push(s.id); return; } }
      ok.push(s);
    });
    upsertRows_('Students', ok.map(function (s) {
      return [s.id, "'" + txt_(s.udise), s.secId, txt_(s.addedBy) || uid, s.jrName, s.cls, s.sec, s.name, s.roll, s.gender, txt_(s.parent), txt_(s.pen), txt_(s.cat), txt_(s.cwsn), txt_(s.dob), ageOn1Apr_(s.dob), txt_(s.mobile), s.active === false ? 'No' : 'Yes', t, txt_(s.status), txt_(s.leftReason), txt_(s.leftOn), JSON.stringify(s)];
    }));
    out.saved = ok.length; out.conflicts = conflicts;
  } else if (k === 'equipment') {
    upsertRows_('Equipment', rows.map(function (e) {
      return [e.udise + '|' + e.jr + '|' + e.item, "'" + txt_(e.udise), e.jrName, e.item, e.status, uid, t, JSON.stringify(e)];
    }));
    out.saved = rows.length;
  } else if (k === 'org' || k === 'expert') {
    var mr = saveMasterRows_(uid, k, rows); out.saved = mr.saved; out.denied = mr.denied;
  } else if (k === 'lab') {
    upsertRows_('VE_Lab', rows.map(function (l) {
      return [l.udise + '|' + l.jr, "'" + txt_(l.udise), l.jr, txt_(l.jrName), l.lab === 'yes' ? 'Yes' : 'No', l.lab === 'no' ? (l.reason === 'Other' ? 'Other: ' + txt_(l.reasonOther) : txt_(l.reason)) : '', txt_(l.remarks), uid, t, JSON.stringify(l)];
    }));
    out.saved = rows.length;
  } else if (k === 'summary') {
    upsertRows_('Section_Summary', rows.map(function (x) {
      return [x.secId, uid, "'" + txt_(x.udise), x.jrName, x.cls, x.sec, x.at, x.appVersion, x.cov, x.covA, x.covB, x.thA, x.thP, x.prA, x.prP, x.hours, x.expected, txt_(x.pace), txt_(x.status), x.held, x.sessions, x.voids, x.pending, x.att, txt_(x.exp), x.remedial, x.loV, x.loC, x.loS, x.loN, JSON.stringify(x)];
    }));
    out.saved = rows.length;
  } else return { ok: false, error: 'kind' };
  return out;
}

/* ---------------- Transactions ---------------- */

function savePhoto_(dataUrl, folderKey, name) {
  if (!dataUrl || String(dataUrl).indexOf('data:') !== 0) return txt_(dataUrl);
  var m = String(dataUrl).match(/^data:(.+?);base64,(.*)$/);
  if (!m) return '';
  var folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('F_' + folderKey));
  var existing = folder.getFilesByName(name);
  if (existing.hasNext()) return existing.next().getUrl();
  return folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name)).getUrl();
}

function findDuplicateSession_(r) {
  var sh = sheet_('Sessions'), last = sh.getLastRow(); if (last < 2) return '';
  var h = TABS.Sessions, v = sh.getRange(2, 1, last - 1, h.length - 1).getValues();
  var cSec = h.indexOf('Section ID'), cDate = h.indexOf('Date'), cSt = h.indexOf('Status');
  for (var i = 0; i < v.length; i++) {
    var d = v[i][cDate] instanceof Date ? Utilities.formatDate(v[i][cDate], 'Asia/Kolkata', 'yyyy-MM-dd') : String(v[i][cDate]);
    if (String(v[i][0]) !== r.id && String(v[i][cSec]) === r.secId && d === r.date && v[i][cSt] !== 'Void') return String(v[i][0]);
  }
  return '';
}

function syncRecord_(u, r) {
  if (!r || !r.id || !r.type) return { ok: false, error: 'record' };
  var uid = u.uid, t = now_(), raw;
  if (r.type === 'feedback' || r.type === 'survey') {   // v1.8: complaint / suggestion and monthly survey
    var pf = profileOf_(uid) || {}, furl = r.photo ? savePhoto_(r.photo, 'Feedback', r.id + '.jpg') : '';
    raw = JSON.parse(JSON.stringify(r)); raw.photo = furl;
    var sh0 = sheet_('Feedback'), at0 = idIndex_(sh0)[r.id];
    if (at0) return { ok: true, id: r.id };   // never overwrite the status / reply
    sh0.appendRow([r.id, r.created, uid, "'" + txt_(r.udise || pf.udise), txt_(pf.district), txt_(pf.vtp), r.type, txt_(r.category || r.fbType) + (r.page ? ' › ' + r.page : '') + (r.token ? ' [' + r.token + ']' : ''), txt_(r.text), r.answers ? JSON.stringify(r.answers) : '', furl, txt_(r.appVer), txt_(r.devId), txt_(r.screen), 'Open', '', '', '', t, JSON.stringify(raw)]);
    return { ok: true, id: r.id };
  }
  if (r.type === 'daylog') {   // v2.0 L-07 / L-08
    upsertRows_('Day_Log', [[r.id, uid, "'" + txt_(r.udise), txt_(r.date), txt_(r.dayType), (r.work || []).join(', '), txt_(r.leaveType), txt_(r.leaveNote || r.workNote), t, JSON.stringify(r)]]);
    return { ok: true, id: r.id };
  }
  if (r.type === 'exit') {   // v2.0 L-13
    var an = r.answers || {};
    upsertRows_('Exit_Survey', [[r.id, uid, "'" + txt_(r.udise), txt_(r.stuId), txt_(r.secId), txt_(r.jrName), txt_(r.cls), txt_(r.ay), txt_(r.date), txt_(an.next), txt_(an.career), txt_(an.like), txt_(an.useful), txt_(an.opinion), t, JSON.stringify(r)]]);
    return { ok: true, id: r.id };
  }
  if (r.type === 'competency' || r.type === 'remedial' || r.type === 'tracer' || r.type === 'books') {   // v1.9 C1–C3
    var sum0 = r.type === 'competency' ? (r.re ? 're-assess ' : '') + String(r.unit || '') + ' · C ' + cnt_(r.perStudent, 'C') + ' / N ' + cnt_(r.perStudent, 'N') + ' / A ' + cnt_(r.perStudent, 'A')
      : r.type === 'remedial' ? (r.units || []).join(', ') + ' · ' + (r.students || []).length + ' students · ' + r.minutes + ' min'
      : r.type === 'books' ? 'books: ' + r.avail + (r.count !== undefined ? ' (' + r.count + ')' : '') + (r.recvDate ? ' · ' + r.recvDate : '') + ' · teacher book: ' + txt_(r.teacher)
      : r.stuId + ' · ' + r.round + 'm · ' + r.contacted + (r.now ? ' · ' + r.now : '');
    raw = JSON.parse(JSON.stringify(r)); raw.sync = 'synced';
    upsertRows_('Records', [[r.id, r.type, uid, "'" + txt_(r.udise), txt_(r.secId), txt_(r.jrName), txt_(r.cls), txt_(r.date), sum0, r.status === 'void' ? 'Void' : 'Submitted', txt_(r.created), t, JSON.stringify(raw)]]);
    if (r.type === 'competency') upsertRows_('Competency', Object.keys(r.perStudent || {}).map(function (k) { return [r.id + '|' + k, r.id, uid, "'" + txt_(r.udise), r.secId, txt_(r.jrName), txt_(r.cls), txt_(r.unit), k, r.perStudent[k], r.re ? 'Yes' : '', r.date, t]; }));
    return { ok: true, id: r.id };
  }
  if (r.type === 'checkin') {
    var url = savePhoto_(r.selfie, 'Selfies', r.id + '.jpg');
    raw = JSON.parse(JSON.stringify(r)); raw.selfie = url; raw.sync = 'synced';
    upsertRows_('Checkins', [[r.id, uid, "'" + txt_(r.udise), r.date, r.time, r.lat, r.lng, r.acc, url, r.created, t, JSON.stringify(raw)]]);
    return { ok: true, id: r.id, urls: { selfie: url } };
  }
  if (r.type === 'session') {
    var purl = savePhoto_(r.photo, 'Practical', r.id + '.jpg');
    var dup = r.status === 'void' ? '' : findDuplicateSession_(r);
    raw = JSON.parse(JSON.stringify(r)); raw.photo = purl; raw.sync = 'synced'; raw.dupOf = dup;
    upsertRows_('Sessions', [[r.id, txt_(r.vt) || uid, "'" + txt_(r.udise), r.secId, r.jrName, r.cls, r.sec, r.date, r.held ? 'Yes' : 'No', txt_(r.reason) + (r.reasonOther ? ': ' + r.reasonOther : ''),
      txt_(r.periods), txt_(r.mpp), txt_(r.hours), txt_(r.stype), txt_((r.los || [])[0]), txt_((r.los || [])[1]), loStatusText_(r.loStatus),
      (r.ticks || []).length, txt_(r.enrolled), txt_(r.present), (r.absent || []).join(', '), purl, (r.equip || []).join('; '), txt_(r.remarks),
      (r.warnings || []).join('; '), dup, r.late ? 'Yes' : 'No', r.created, t, r.status === 'void' ? 'Void' : 'Active', txt_(r.voidReason), JSON.stringify(raw)]]);
    return { ok: true, id: r.id, urls: { photo: purl }, dupOf: dup };
  }
  if (r.type === 'activity') {
    var aurl = savePhoto_(r.photo, 'Activities', r.id + '.jpg');
    raw = JSON.parse(JSON.stringify(r)); raw.photo = aurl; raw.sync = 'synced';
    var ps = r.perStudent || {}, kind = r.atype === 'ojt' ? 'ojt' : (r.evKind || '');
    function list_(pred) { return Object.keys(ps).filter(pred || function () { return true; }).map(function (k) { return k + ': ' + ps[k]; }).join('; '); }
    var absent = (r.absent || []).slice();
    if (r.atype === 'ojt') absent = (r.roster || []).filter(function (id) { return !(Number(ps[id]) > 0); });
    var st = r.status === 'void' ? 'Void' : 'Active';
    upsertRows_('Activities', [[r.id, txt_(r.vt) || uid, "'" + txt_(r.udise), r.secId, r.jrName, r.cls, r.sec, r.atype, txt_(r.eventId), txt_(r.eventName), r.date, txt_(r.endDate),
      txt_(r.orgId), txt_(r.place), txt_(r.expertId), txt_(r.person) + (r.designation ? ' – ' + r.designation : ''), r.evKind === 'project' ? '' : txt_(r.topic), txt_(r.hours), txt_(r.days), txt_(r.enrolled), txt_(r.present),
      absent.join(', '), kind === 'ojt' ? list_() : '', kind === 'marks' ? list_() : '', txt_(r.maxMarks), kind === 'cce' ? list_() : '', kind === 'yn' ? list_() : '', r.evKind === 'project' ? txt_(r.topic) : '',
      aurl, txt_(r.remarks), r.created, t, st, txt_(r.voidReason),
      r.stage === 'plan' ? 'Plan' : 'Done', (r.yearEnd ? 'ALL' : (r.units || []).join(', ').replace(/\|/g, '-')), txt_(r.t1), txt_(r.t2), r.geo ? txt_(r.geo.lat) : '', r.geo ? txt_(r.geo.lng) : '', r.geo ? txt_(r.geo.acc) : '',
      txt_(r.supName), r.supMobile ? "'" + r.supMobile : '', txt_(r.rating), r.cov ? r.cov.cov : '', txt_(r.reexam), (r.saw || []).join('; '), txt_(r.appVer), JSON.stringify(raw)]]);
    if (r.stage === 'plan') return { ok: true, id: r.id, urls: { photo: aurl } };   // plan only: student rows are written when it is completed
    // one row per student per activity (long format for analysis)
    var ab = {}; absent.forEach(function (id) { ab[id] = 1; });
    var roster = (r.roster && r.roster.length) ? r.roster : Object.keys(ps).concat(absent);
    var seen = {};
    upsertRows_('Activity_Students', roster.filter(function (id) { if (seen[id]) return false; seen[id] = 1; return true; }).map(function (id) {
      var v = ps[id];
      return [r.id + '|' + id, r.id, id, txt_(r.vt) || uid, "'" + txt_(r.udise), r.secId, r.jrName, r.cls, r.sec, r.atype, txt_(r.eventName), r.date, ab[id] ? 'No' : 'Yes',
        kind === 'ojt' ? txt_(v) : '', kind === 'marks' ? txt_(v) : '', kind === 'marks' ? txt_(r.maxMarks) : '', kind === 'cce' ? txt_(v) : '', kind === 'yn' ? (v === 'Y' ? 'Yes' : ab[id] ? '' : 'No') : '', st, t];
    }));
    return { ok: true, id: r.id, urls: { photo: aurl } };
  }
  if (r.type === 'void') {
    var tab = r.target === 'session' ? 'Sessions' : 'Activities';
    var sh = sheet_(tab), at = idIndex_(sh)[r.targetId];
    if (at) {
      var h = TABS[tab];
      sh.getRange(at, h.indexOf('Status') + 1).setValue('Void');
      sh.getRange(at, h.indexOf('Void Reason') + 1).setValue(r.reason);
      var rawCell = sh.getRange(at, h.length), o = JSON.parse(rawCell.getValue() || '{}');
      o.status = 'void'; o.voidReason = r.reason; rawCell.setValue(JSON.stringify(o));
    }
    if (r.target !== 'session') {
      var as = sheet_('Activity_Students'), al = as.getLastRow();
      if (al > 1) { var ids = as.getRange(2, 2, al - 1, 1).getValues(), cs = TABS.Activity_Students.indexOf('Status') + 1; ids.forEach(function (x, i) { if (String(x[0]) === r.targetId) as.getRange(i + 2, cs).setValue('Void'); }); }
    }
    upsertRows_('Void_Log', [[r.targetId, r.target, uid, r.reason, r.created, t]]);
    return { ok: true, id: r.id, applied: !!at };
  }
  return { ok: false, error: 'type' };
}

/* ---------------- Pull: school-owned data ---------------- */

function pull_(u, req) {
  var uid = u.uid, prof = profileOf_(uid);
  var udise = String(req.udise || (prof && prof.udise) || ''), district = String(req.district || (prof && prof.district) || '');
  function rows(tab, test) {
    var sh = sheet_(tab), last = sh.getLastRow(); if (last < 2) return [];
    var w = TABS[tab].length, v = sh.getRange(2, 1, last - 1, w).getValues();
    return v.filter(test).map(function (r) { try { return JSON.parse(r[w - 1]); } catch (e) { return null; } }).filter(Boolean);
  }
  // v2.0 M-15 / A1-09: phone keeps only students of this VT's batches; every pull (restore) is logged
  var mySec = {}; (function () { var sh = sheet_('Sections'), last = sh.getLastRow(); if (last < 2) return; var c1 = col_('Sections', 'Current VT ID'), cu = col_('Sections', 'UDISE'); sh.getRange(2, 1, last - 1, TABS.Sections.length).getValues().forEach(function (r) { if (String(r[cu]).replace(/^'/, '') === udise && String(r[c1]).toLowerCase() === uid.toLowerCase()) mySec[String(r[0])] = 1; }); })();
  log_(uid, 'pull (server → phone)', udise, req.restore ? 'restore by VT' : 'login / auto', 0);
  function byCol(tab, name, val) { var c = col_(tab, name); return function (r) { return val !== '' && String(r[c]).replace(/^'/, '') === val; }; }
  return { ok: true, data: {
    profile: prof,
    preset: presetOf_(uid),                       // v2.0 A2-01
    deptSchool: udise ? deptSchool_(udise) : null, // v2.0 A9-01 school + HOS
    sections: rows('Sections', byCol('Sections', 'UDISE', udise)),
    students: rows('Students', byCol('Students', 'UDISE', udise)).filter(function (st) { return mySec[st.secId]; }),   // v2.0 M-15: only my batches' students on the phone
    equipment: rows('Equipment', byCol('Equipment', 'UDISE', udise)),
    sessions: rows('Sessions', byCol('Sessions', 'UDISE', udise)),
    activities: rows('Activities', byCol('Activities', 'UDISE', udise)),
    checkins: rows('Checkins', byCol('Checkins', 'VT ID', uid)),
    records: rows('Records', byCol('Records', 'UDISE', udise)).concat(rows('Exit_Survey', byCol('Exit_Survey', 'UDISE', udise))),
    daylog: rows('Day_Log', byCol('Day_Log', 'VT ID', uid)),
    labs: rows('VE_Lab', byCol('VE_Lab', 'UDISE', udise)),
    orgs: rows('Organisations', byCol('Organisations', 'District', district)),
    experts: rows('Experts', byCol('Experts', 'District (list)', district))
  } };
}

function log_(uid, action, id, result, sec) {
  try { sheet_('Sync_Log').appendRow([new Date(), uid, action, id, result, sec === undefined ? '' : sec]); } catch (e) {}
}

/* self-heal: tell the phone which of its records the server does not have (e.g. rows deleted by hand) */
function inventory_(u, req) {
  var inv = req.inv || {}, miss = {};
  function have(tab) { var sh = sheet_(tab); return sh ? idIndex_(sh) : {}; }
  if (inv.profile) miss.profile = !have('VT_Profile')[u.uid];
  [['secs', 'Sections'], ['stu', 'Students'], ['labs', 'VE_Lab'], ['ses', 'Sessions'], ['act', 'Activities'], ['chk', 'Checkins']].forEach(function (k) {
    var list = inv[k[0]] || []; if (!list.length) return;
    var ix = have(k[1]); miss[k[0]] = list.filter(function (id) { return !ix[String(id)]; });
  });
  var n = (miss.profile ? 1 : 0); Object.keys(miss).forEach(function (k) { if (miss[k] && miss[k].length) n += miss[k].length; });
  if (n) log_(u.uid, 'inventory', '', 'missing ' + n);
  return { ok: true, missing: miss, count: n };
}

/* v2.0 G-15: every place / person in the masters gets its own permanent ID */
function placeId_(k, o) {
  var pre = k === 'expert' ? 'EX' : ((o.offers || []).indexOf('OJT') >= 0 ? 'HP' : 'IV');
  var d = String(o.district || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'UP', b = String(o.block || '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'XX';
  return pre + '-' + d + '-' + b + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 5).toUpperCase();
}
/* a shared place / resource person (Admin's or another VT's): a VT can only add his own school's distance and next-year answer (v2.0.1) */
function mergeDistances_(ex, o) { var x = JSON.parse(JSON.stringify(ex)); x.distances = Object.assign({}, ex.distances || {}, o.distances || {}); x.again = Object.assign({}, ex.again || {}, o.again || {}); return x; }

function saveMasterRows_(uid, k, rows, isAdmin) {
  var t = now_();
    var tab = k === 'org' ? 'Organisations' : 'Experts', ix = idIndex_(sheet_(tab)), keep = [], denied = [];
    rows.forEach(function (o) {
      var at = ix[o.id];
      if (at) { var ex = rawAt_(tab, at); if (!isAdmin && (ex.adminUploaded || ex.createdBy) && ex.createdBy !== uid) { o = mergeDistances_(ex, o); } sheet_('Master_History').appendRow([k, o.id, txt_(ex.placeId), new Date(), uid, JSON.stringify(ex)]); o.placeId = o.placeId || ex.placeId; o.distances = Object.assign({}, ex.distances || {}, o.distances || {}); }
      if (!o.placeId) o.placeId = placeId_(k, o);
      o.createdBy = o.createdBy || uid; keep.push(o);
    });
    upsertRows_(tab, keep.map(function (o) {
      return k === 'org'
        ? [o.id, o.district, txt_(o.block), o.name, txt_(o.owner), "'" + txt_(o.contact), txt_(o.email), txt_(o.otype), (o.sectors || []).join(', '), (o.offers || []).join(', '), txt_(o.address), "'" + txt_(o.pin), o.createdBy, t, txt_(o.mou), txt_(o.mouDate), (o.mouPhoto = savePhoto_(o.mouPhoto, 'Documents', o.id + '-mou.jpg')), txt_(o.seats), txt_(o.placeId), o.adminUploaded ? 'Admin' : 'VT', distTxt_(o.distances), JSON.stringify(o)]
        : [o.id, o.district, o.name, txt_(o.designation), "'" + txt_(o.contact), txt_(o.email), o.orgId ? 'Linked to organisation' : 'Independent', txt_(o.orgId), txt_(o.orgId ? o.orgName : o.shop), txt_(o.orgId ? o.district : o.indDistrict), txt_(o.block), txt_(o.address), txt_(o.expertise), o.createdBy, t, txt_(o.placeId), o.adminUploaded ? 'Admin' : 'VT', JSON.stringify(o)];
    }));
    return { saved: keep.length, denied: denied };
}
function distTxt_(d) { return Object.keys(d || {}).map(function (u) { return u + ': ' + d[u]; }).join('; '); }
