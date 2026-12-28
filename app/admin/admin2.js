/* Kaushal Pragati Admin App v2.0 (P5): department list upload (students + schools), place / expert master upload,
 * transfer & correction requests, test-entry archive / restore / undo (C-11, G-10), holiday calendar (C-07),
 * VT preset fields (A2-01), new roles (C-05), more health checks + download (C-08), login chart (C-09). */
'use strict';
TABS.splice(1, 0, ['dept', 'विभाग की सूची'], ['requests', 'अनुरोध'], ['masters', 'स्थान / विशेषज्ञ']);
TABS.splice(TABS.length - 2, 0, ['calendar', 'अवकाश कैलेंडर'], ['tests', 'टेस्ट एंट्री']);
Object.assign(ROLE_LABEL, { PMUViewer: 'PMU (राज्य)', VCViewer: 'VC (ज़िला)', HOSViewer: 'प्रधानाचार्य (HOS – स्कूल)' });

(function () {
  var _sh = show;
  show = function () {
    var ext = { dept: tabDept, requests: tabRequests, masters: tabMasters, calendar: tabCalendar, tests: tabTests };
    if (ext[A.tab] && A.user.role === 'SuperAdmin') {
      render('<div class="anav">' + TABS.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (A.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="body"><p class="muted">लोड हो रहा है…</p></div>');
      $$('.anav button').forEach(function (b) { b.onclick = function () { A.tab = b.dataset.t; show(); }; });
      return ext[A.tab]();
    }
    _sh();
    if (A.tab === 'health') setTimeout(healthV2Block, 700);
    if (A.tab === 'logins') setTimeout(loginChart, 700);
  };
})();
function loadX2() { return window.XLSX ? Promise.resolve(window.XLSX) : new Promise(function (res, rej) { var s = document.createElement('script'); s.src = '../js/lib/xlsx.full.min.js'; s.onload = function () { res(window.XLSX); }; s.onerror = function () { loadX().then(res, rej); }; document.head.appendChild(s); }); }
function readSheetRows(file, sheetHint) {
  return loadX2().then(function (X) { return file.arrayBuffer().then(function (buf) {
    var wb = X.read(buf, { type: 'array', cellDates: false }), name = wb.SheetNames.filter(function (n) { return sheetHint && n.toLowerCase().indexOf(sheetHint) >= 0; })[0] || wb.SheetNames[0];
    return X.utils.sheet_to_json(wb.Sheets[name], { defval: '', raw: false });
  }); });
}
function pick(r, names) { var ks = Object.keys(r); for (var i = 0; i < names.length; i++) { var k = ks.filter(function (x) { return x.trim().toLowerCase() === names[i].toLowerCase(); })[0]; if (k !== undefined && r[k] !== '') return String(r[k]).trim(); } return ''; }
var MAP_STU = { udise: ['UDISE', 'UDISE Code'], school: ['School', 'School Name', 'स्कूल'], district: ['District', 'ज़िला'], block: ['Block', 'ब्लॉक'], cls: ['Class', 'कक्षा'], deptSec: ['Section', 'Dept Section', 'सेक्शन'], name: ['Student Name', 'Name', 'छात्र का नाम'], gender: ['Gender', 'लिंग'], dob: ['Date of Birth', 'DOB', 'जन्म तिथि'], father: ['Father Name', "Father's Name", 'पिता का नाम'], mother: ['Mother Name', "Mother's Name", 'माता का नाम'], cat: ['Social Category', 'Category', 'वर्ग'], cwsn: ['CWSN'], pen: ['PEN'], srn: ['SRN'], mobile: ['Mobile', 'मोबाइल'], jr: ['Job Role Code', 'Job Role', 'QP Code', 'जॉब रोल'] };
var MAP_SCH = { udise: ['UDISE'], school: ['School', 'School Name'], district: ['District'], block: ['Block'], hosName: ['HOS Name', 'Principal', 'प्रधानाचार्य'], hosMobile: ['HOS Mobile', 'Principal Mobile'], funding: ['Funding (Samagra / PM Shri)', 'Funding'], category: ['School Category', 'Category'], management: ['Management'], approvalYear: ['VE Approval Year', 'Approval Year'], jobRoles: ['VE Job Roles', 'Job Role Codes', 'Job Roles', 'जॉब रोल'] };
var MAP_ORG = { name: ['Name', 'Organisation', 'संस्था'], district: ['District', 'ज़िला'], block: ['Block', 'ब्लॉक'], owner: ['Contact Person', 'Owner', 'संपर्क व्यक्ति'], contact: ['Mobile', 'Contact No', 'मोबाइल'], email: ['Email'], type: ['Type', 'प्रकार'], sectors: ['Sectors', 'Sector', 'सेक्टर'], offers: ['Offers', 'Can Offer', 'सुविधा'], address: ['Address', 'पता'], pin: ['PIN', 'Pin Code'], mou: ['MoU'], seats: ['OJT Seats', 'HoP Seats', 'Seats'] };
var MAP_EXP = { name: ['Name', 'नाम'], district: ['District', 'ज़िला'], block: ['Block', 'ब्लॉक'], designation: ['Designation', 'पद'], mobile: ['Mobile', 'मोबाइल'], email: ['Email'], organisation: ['Organisation', 'संस्था'], sector: ['Sector', 'Expertise', 'सेक्टर'], address: ['Address', 'पता'] };
function mapRows(rows, M) { return rows.map(function (r) { var o = {}; Object.keys(M).forEach(function (k) { o[k] = pick(r, M[k]); }); return o; }).filter(function (o) { return Object.keys(o).some(function (k) { return o[k]; }); }); }
function previewHtml(p, what) {
  return '<div class="card"><h3>पूर्वावलोकन – ' + esc(what) + '</h3><div class="grid3 small"><div>कुल पंक्तियाँ<br><b>' + p.total + '</b></div><div>सही<br><b>' + p.valid + '</b></div><div>गलत<br><b style="color:var(--red)">' + p.errorCount + '</b></div><div>नए<br><b>' + (p.newCount || 0) + '</b></div><div>बदले<br><b>' + (p.changed || 0) + '</b></div>' +
    (p.same !== undefined ? '<div>वैसे ही<br><b>' + p.same + '</b></div>' : '') + (p.missing !== undefined ? '<div>पुरानी सूची में थे, नई में नहीं<br><b>' + p.missing + '</b></div>' : '') + '</div>' +
    (p.errors && p.errors.length ? '<details style="margin-top:8px"><summary class="small">गलत पंक्तियाँ (' + p.errorCount + ')</summary><table class="tbl small"><tr><th>पंक्ति</th><th>नाम</th><th>समस्या</th></tr>' + p.errors.slice(0, 200).map(function (e) { return '<tr><td>' + e.line + '</td><td>' + esc(e.name || '') + '</td><td>' + esc(e.problem) + '</td></tr>'; }).join('') + '</table></details>' : '') +
    '<p class="tiny muted">गलत पंक्तियाँ अपलोड नहीं होंगी – फ़ाइल सुधारकर दोबारा चुन सकते हैं।</p><div class="btns"><button class="btn ghost" id="upNo">रद्द करें</button><button class="btn teal" id="upGo"' + (p.valid ? '' : ' disabled') + '>✓ ' + p.valid + ' पंक्तियाँ अपलोड करें</button></div></div>';
}
function uploadFlow(host, opts) {
  // opts: { fileInput, sheet, map, action, extra, what, done }
  var file = opts.fileInput.files[0]; if (!file) return;
  host.innerHTML = '<p class="muted">फ़ाइल पढ़ी जा रही है…</p>';
  readSheetRows(file, opts.sheet).then(function (raw) {
    var rows = mapRows(raw, opts.map); if (!rows.length) { host.innerHTML = '<div class="alert err">फ़ाइल में पंक्तियाँ नहीं मिलीं / कॉलम के नाम टेम्पलेट जैसे नहीं।</div>'; return; }
    var big = rows.length > 4000;
    host.innerHTML = '<p class="muted">सर्वर पर जाँच हो रही है (' + rows.length + ' पंक्तियाँ)…</p>';
    return api(opts.action, Object.assign({ rows: rows, fileName: file.name }, opts.extra || {})).then(function (p) {
      if (!p.ok) return fail(p);
      host.innerHTML = previewHtml(p, opts.what) + (big ? '<p class="tiny muted">बड़ी फ़ाइल – अपलोड में 1-2 मिनट लग सकते हैं।</p>' : '');
      $('#upNo', host).onclick = function () { host.innerHTML = ''; opts.fileInput.value = ''; };
      $('#upGo', host).onclick = function () {
        this.disabled = true; this.textContent = 'अपलोड हो रहा है…';
        api(opts.action, Object.assign({ rows: rows, fileName: file.name, commit: true }, opts.extra || {})).then(function (c) {
          if (!c.ok) return fail(c); memoClear(); toast('अपलोड पूरा ✓ ' + (c.version || ''));
          host.innerHTML = '<div class="alert">✓ अपलोड पूरा – संस्करण ' + esc(c.version || '') + '. VT ऐप अगले sync पर नई सूची देखेंगे।</div>'; if (opts.done) opts.done(c);
        });
      };
    });
  }).catch(function (e) { host.innerHTML = '<div class="alert err">' + esc(e.message || e) + '</div>'; });
}
function templateBtn(name, sheets) { return loadX2().then(function (X) { var wb = X.utils.book_new(); sheets.forEach(function (s) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s[1]), s[0]); }); X.writeFile(wb, name); }); }

/* ---------- department list (students + schools) ---------- */
function tabDept() {
  api('adminDeptInfo').then(function (r) {
    if (!r.ok) return fail(r);
    body('<div class="card"><h2>विभाग की छात्र सूची</h2><p class="small">शैक्षणिक वर्ष <b>' + esc(r.ay) + '</b> · सर्वर पर <b>' + r.students + '</b> छात्र, <b>' + r.schools + '</b> स्कूल।</p>' +
      '<p class="tiny muted">हर छात्र को एक स्थायी KP ID मिलता है (नाम + पिता के नाम से, PEN/SRN हो तब भी)। दोबारा अपलोड करने पर वही छात्र पहचाने जाते हैं; नए जुड़ते हैं; जो नई सूची में नहीं, वे "सूची में नहीं" दिखते हैं (हटते नहीं)।</p>' +
      '<div class="btns" style="justify-content:flex-start"><a class="btn ghost sm" href="KP_Dept_List_Template.xlsx" download>⇩ टेम्पलेट / डेमो सूची</a><button class="btn sm" id="dpStu">⇪ छात्र सूची अपलोड</button><button class="btn ghost sm" id="dpSch">⇪ स्कूल सूची (प्रधानाचार्य, फ़ंडिंग) अपलोड</button></div>' +
      '<input type="file" id="dpFS" accept=".xlsx,.xls,.csv" class="hidden"><input type="file" id="dpFC" accept=".xlsx,.xls,.csv" class="hidden"><div id="dpOut"></div></div>' +
      '<div class="card"><h3>अपलोड इतिहास</h3><div class="scroll-x"><table class="tbl small"><tr><th>संस्करण</th><th>समय</th><th>किसने</th><th>प्रकार</th><th>फ़ाइल</th><th>पंक्तियाँ</th><th>नए</th><th>बदले</th><th>सूची में नहीं</th><th>टिप्पणी</th></tr>' +
      (r.logs || []).map(function (l) { return '<tr>' + l.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div></div>');
    $('#dpStu').onclick = function () { $('#dpFS').click(); };
    $('#dpSch').onclick = function () { $('#dpFC').click(); };
    $('#dpFS').onchange = function () { uploadFlow($('#dpOut'), { fileInput: this, sheet: 'student', map: MAP_STU, action: 'adminDeptUpload', extra: {}, what: 'छात्र सूची', done: function () { setTimeout(function () { if (A.tab === 'dept') tabDept(); }, 1500); } }); };
    $('#dpFC').onchange = function () { uploadFlow($('#dpOut'), { fileInput: this, sheet: 'school', map: MAP_SCH, action: 'adminDeptUpload', extra: { kind: 'schools' }, what: 'स्कूल सूची', done: function () { setTimeout(function () { if (A.tab === 'dept') tabDept(); }, 1500); } }); };
  }).catch(function (e) { toast(e.message); });
}

/* ---------- transfer & correction requests ---------- */
function tabRequests() {
  api('adminMapReqs').then(function (r) {
    if (!r.ok) return fail(r);
    var st = function (q) { return q['Status (Pending/Approved/Rejected/Escalated)'] || q.Status || ''; }, open = function (q) { return /Pending|Escalated/i.test(st(q)); };
    var T = r.transfers || [], C = r.corrections || [];
    var row = function (q, kind) {
      return '<tr><td class="small">' + esc(q.ID) + '<br><span class="tiny muted">' + esc(q.Created) + '</span></td><td>' + esc(q['Student Name']) + '<br><span class="tiny muted">' + esc(q['KP Student ID']) + '</span></td>' +
        (kind === 'transfer' ? '<td class="small">' + esc(q['From VT']) + ' → ' + esc(q['To VT']) + '<br><span class="tiny muted">' + esc(q['To Batch']) + '</span></td>' : '<td class="small">' + esc(q.Field) + ': ' + esc(q['Current Value']) + ' → <b>' + esc(q['Correct Value']) + '</b><br><span class="tiny muted">' + esc(q['VT ID']) + '</span></td>') +
        '<td class="small">' + esc(q.Reason) + '</td><td><span class="badge ' + (open(q) ? 'draft' : '') + '">' + esc(st(q)) + '</span>' + (q['Decided By'] ? '<br><span class="tiny muted">' + esc(q['Decided By']) + '</span>' : '') + '</td>' +
        '<td>' + (open(q) ? '<button class="btn teal sm" data-ra="' + kind + '|' + esc(q.ID) + '|1">✓ स्वीकार</button> <button class="btn ghost sm" data-ra="' + kind + '|' + esc(q.ID) + '|0">✕ अस्वीकार</button>' : '') + '</td></tr>';
    };
    var tbl = function (list, kind, head) { return '<div class="scroll-x"><table class="tbl"><tr><th>ID</th><th>छात्र</th><th>' + head + '</th><th>कारण</th><th>स्थिति</th><th></th></tr>' + (list.length ? list.map(function (q) { return row(q, kind); }).join('') : '<tr><td colspan="6" class="muted">कोई अनुरोध नहीं</td></tr>') + '</table></div>'; };
    var showAll = !!A.reqAll, fT = showAll ? T : T.filter(open), fC = showAll ? C : C.filter(open);
    var SR = r.schools || [], fS = showAll ? SR : SR.filter(function (q) { return q.Status === 'Pending'; });
    var srHtml = '<div class="card"><h2>स्कूल जोड़ने के अनुरोध (' + SR.filter(function (q) { return q.Status === 'Pending'; }).length + ' बाकी)</h2><p class="tiny muted">VT का स्कूल विभाग की सूची में नहीं था। स्वीकार करने पर स्कूल "स्कूल सूची" में जुड़ जाएगा और VT आगे बढ़ सकेगा।</p><div class="scroll-x"><table class="tbl"><tr><th>ID</th><th>VT</th><th>स्कूल</th><th>ज़िला / ब्लॉक</th><th>टिप्पणी</th><th>स्थिति</th><th></th></tr>' +
      (fS.length ? fS.map(function (q) { return '<tr><td class="small">' + esc(q.ID) + '<br><span class="tiny muted">' + esc(q.Created) + '</span></td><td class="small">' + esc(q['VT ID']) + '<br>' + esc(q['VT Name']) + '<br><span class="tiny">' + esc(q.Mobile) + '</span></td><td class="small"><b>' + esc(q.School) + '</b><br>UDISE ' + esc(q.UDISE) + '</td><td class="small">' + esc(q.District) + ' / ' + esc(q.Block) + '</td><td class="small">' + esc(q.Reason) + '</td><td><span class="badge ' + (q.Status === 'Pending' ? 'draft' : '') + '">' + esc(q.Status) + '</span>' + (q.Note ? '<br><span class="tiny">' + esc(q.Note) + '</span>' : '') + '</td><td>' + (q.Status === 'Pending' ? '<button class="btn teal sm" data-sr="' + esc(q.ID) + '|1">✓ स्वीकार</button> <button class="btn ghost sm" data-sr="' + esc(q.ID) + '|0">✕ अस्वीकार</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted">कोई अनुरोध नहीं</td></tr>') + '</table></div></div>';
    body(srHtml + '<div class="card"><div class="row between"><h2 style="margin:0">छात्र स्थानांतरण अनुरोध (' + T.filter(open).length + ' बाकी)</h2><label class="tick small"><input type="checkbox" id="rqAll"' + (showAll ? ' checked' : '') + '> सभी दिखाएँ</label></div><p class="tiny muted">जिस VT के पास छात्र है वह 7 दिन में जवाब न दे तो अनुरोध "Escalated" होकर यहाँ आता है।</p>' + tbl(fT, 'transfer', 'VT → VT') + '</div>' +
      '<div class="card"><h2>छात्र विवरण सुधार अनुरोध (' + C.filter(open).length + ' बाकी)</h2>' + tbl(fC, 'corr', 'सुधार') + '</div>');
    $('#rqAll').onchange = function () { A.reqAll = this.checked; tabRequests(); };
    $$('[data-sr]').forEach(function (b) { b.onclick = function () {
      var k = b.dataset.sr.split('|'), approve = k[1] === '1', q = SR.filter(function (x) { return x.ID === k[0]; })[0], extra = {};
      if (approve) { var jr = prompt('इस स्कूल के स्वीकृत जॉब रोल कोड (कॉमा से, वैकल्पिक – जैसे CON-Q0102):', ''); if (jr === null) return; extra.jobRoles = jr; var nm = prompt('स्कूल का नाम (सुधारें अगर ज़रूरी):', q.School); if (nm === null) return; extra.school = nm; }
      var note = approve ? '' : prompt('अस्वीकार करने का कारण (VT को दिखेगा):', ''); if (!approve && note === null) return;
      api('adminMapReqAct', Object.assign({ kind: 'school', id: k[0], approve: approve, note: note || '' }, extra)).then(function (x) { if (!x.ok) return fail(x); toast(approve ? 'स्कूल जुड़ा ✓' : 'अस्वीकार ✓'); memoClear(); tabRequests(); });
    }; });
    $$('[data-ra]').forEach(function (b) { b.onclick = function () {
      var k = b.dataset.ra.split('|'), approve = k[2] === '1';
      var note = approve ? '' : prompt('अस्वीकार करने का कारण (VT को दिखेगा):', '');
      if (!approve && note === null) return;
      api('adminMapReqAct', { kind: k[0] === 'corr' ? 'corr' : 'transfer', id: k[1], approve: approve, note: note || '' }).then(function (x) { if (!x.ok) return fail(x); toast(approve ? 'स्वीकार ✓' : 'अस्वीकार ✓'); memoClear(); tabRequests(); });
    }; });
  }).catch(function (e) { toast(e.message); });
}

/* ---------- place (industry) & expert masters ---------- */
function tabMasters() {
  body('<div class="card"><h2>स्थान (उद्योग) मास्टर – ब्लॉक स्तर</h2><p class="small">Hands on Practice / इंडस्ट्री विज़िट के स्थान। हर स्थान को स्थायी स्थान-ID (HP-/IV-) मिलता है; सुधार पर पुराना संस्करण "Superseded" रहता है। VT ऐसे स्थान पर सिर्फ़ अपने स्कूल से दूरी जोड़ सकते हैं।</p>' +
    '<div class="btns" style="justify-content:flex-start"><button class="btn ghost sm" id="msTO">⇩ टेम्पलेट</button><button class="btn sm" id="msUO">⇪ स्थान सूची अपलोड</button></div><input type="file" id="msFO" accept=".xlsx,.xls,.csv" class="hidden"><div id="msOutO"></div></div>' +
    '<div class="card"><h2>विशेषज्ञ / अतिथि वक्ता मास्टर – ब्लॉक स्तर</h2><div class="btns" style="justify-content:flex-start"><button class="btn ghost sm" id="msTE">⇩ टेम्पलेट</button><button class="btn sm" id="msUE">⇪ विशेषज्ञ सूची अपलोड</button></div><input type="file" id="msFE" accept=".xlsx,.xls,.csv" class="hidden"><div id="msOutE"></div></div>');
  $('#msTO').onclick = function () { templateBtn('KP_Places_Template.xlsx', [['Places', [['Name', 'District', 'Block', 'Contact Person', 'Mobile', 'Email', 'Type', 'Sectors', 'Offers', 'Address', 'PIN', 'MoU', 'HoP Seats'], ['Sharma Auto Service', 'LUCKNOW', 'Chinhat', 'R. Sharma', '9876500000', '', 'Workshop', 'Automotive', 'Visit, OJT', 'Faizabad Road', '226028', 'Yes', '10']]], ['पढ़ें', [['Offers में: Visit (इंडस्ट्री विज़िट), OJT (Hands on Practice), Guest (अतिथि व्याख्यान) – कॉमा से अलग।'], ['Type: Industry, Workshop, Retail, Office, Hospital, Hotel, Farm, Other']]]]); };
  $('#msTE').onclick = function () { templateBtn('KP_Experts_Template.xlsx', [['Experts', [['Name', 'District', 'Block', 'Designation', 'Mobile', 'Email', 'Organisation', 'Sector', 'Address'], ['Dr. A. Verma', 'LUCKNOW', 'Chinhat', 'Senior Technician', '9876500001', '', 'Sharma Auto Service', 'Automotive', '']]]]); };
  $('#msUO').onclick = function () { $('#msFO').click(); }; $('#msUE').onclick = function () { $('#msFE').click(); };
  $('#msFO').onchange = function () { uploadFlow($('#msOutO'), { fileInput: this, sheet: 'place', map: MAP_ORG, action: 'adminMasterUpload', extra: { kind: 'org' }, what: 'स्थान सूची' }); };
  $('#msFE').onchange = function () { uploadFlow($('#msOutE'), { fileInput: this, sheet: 'expert', map: MAP_EXP, action: 'adminMasterUpload', extra: { kind: 'expert' }, what: 'विशेषज्ञ सूची' }); };
}

/* ---------- C-07: state holiday calendar (stored as the "holidays" list) ---------- */
function tabCalendar() {
  api('adminGetLists').then(function (r) {
    if (!r.ok) return fail(r);
    var items = ((r.lists || {}).holidays || []).slice().sort(function (a, b) { return a.code < b.code ? -1 : 1; });
    function draw() {
      body('<div class="card"><h2>राज्य अवकाश कैलेंडर</h2><p class="small muted">VT ऐप उस दिन "आज राज्य अवकाश" दिखाएगा; VT फिर भी कक्षा ले सकता है (प्रधानाचार्य से बात करके)।</p>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap"><input type="date" id="hcD" style="max-width:170px"><input id="hcN" placeholder="अवकाश का नाम (हिंदी)" style="max-width:260px"><input id="hcE" placeholder="English name" style="max-width:200px"><button class="btn sm" id="hcAdd">+ जोड़ें</button><button class="btn ghost sm" id="hcX">⇪ Excel से (Date, Name)</button><input type="file" id="hcF" class="hidden" accept=".xlsx,.xls,.csv"></div>' +
        '<table class="tbl small" style="margin-top:10px"><tr><th>तारीख</th><th>दिन</th><th>नाम</th><th>English</th><th></th></tr>' + items.map(function (h, i) { return '<tr><td>' + esc(h.code) + '</td><td>' + (['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'][new Date(h.code + 'T00:00:00').getDay()] || '') + '</td><td>' + esc(h.hi) + '</td><td>' + esc(h.en || '') + '</td><td><button class="btn ghost sm" data-hdel="' + i + '">हटाएँ</button></td></tr>'; }).join('') + '</table>' +
        '<div class="btns"><button class="btn teal" id="hcSave">सहेजें (' + items.length + ')</button></div></div>');
      $('#hcAdd').onclick = function () { var d = $('#hcD').value, n = $('#hcN').value.trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !n) return toast('तारीख और नाम भरें'); items = items.filter(function (x) { return x.code !== d; }).concat([{ code: d, hi: n, en: $('#hcE').value.trim() || n, active: true }]).sort(function (a, b) { return a.code < b.code ? -1 : 1; }); draw(); };
      $$('[data-hdel]').forEach(function (b) { b.onclick = function () { items.splice(+b.dataset.hdel, 1); draw(); }; });
      $('#hcX').onclick = function () { $('#hcF').click(); };
      $('#hcF').onchange = function () { var f = this.files[0]; if (!f) return; readSheetRows(f).then(function (rows) { rows.forEach(function (r2) { var d = pick(r2, ['Date', 'तारीख']), n = pick(r2, ['Name', 'नाम', 'Holiday']); var m = d.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); if (m) d = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); if (/^\d{4}-\d{2}-\d{2}$/.test(d) && n) { items = items.filter(function (x) { return x.code !== d; }); items.push({ code: d, hi: n, en: pick(r2, ['English']) || n, active: true }); } }); items.sort(function (a, b) { return a.code < b.code ? -1 : 1; }); draw(); toast(items.length + ' अवकाश'); }); };
      $('#hcSave').onclick = function () { api('adminSaveList', { list: 'holidays', items: items }).then(function (s) { if (!s.ok) return fail(s); toast('कैलेंडर सहेजा ✓'); }); };
    }
    draw();
  }).catch(function (e) { toast(e.message); });
}

/* ---------- C-11 / G-10: test entries ---------- */
function tabTests() {
  api('adminTestBatches').then(function (r) {
    if (!r.ok) return fail(r);
    body('<div class="card"><h2>टेस्ट / गलत एंट्री अलग करें</h2><p class="small muted">प्रशिक्षण या जाँच के दौरान भरी गई एंट्री (सत्र, गतिविधि, Check-in, दिन-लॉग, Exit Survey) एक VT और तारीखों के लिए डेटा से हटाकर "Archive_Test" में रखी जाती हैं – डैशबोर्ड में नहीं गिनी जातीं। कभी भी वापस ला सकते हैं।</p>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><input id="taV" placeholder="VT User ID" style="max-width:160px"><label class="small">से <input type="date" id="taF"></label><label class="small">तक <input type="date" id="taT"></label><input id="taN" placeholder="टिप्पणी (जैसे प्रशिक्षण 12 जुलाई)" style="max-width:260px"><button class="btn sm" id="taGo">गिनें</button></div><div id="taOut"></div></div>' +
      '<div class="card"><div class="row between"><h2 style="margin:0">अलग की गई एंट्री</h2>' + (r.batches.some(function (b) { return !b.restored; }) ? '<button class="btn ghost sm" id="taUndo">↶ आख़िरी बदलाव वापस</button>' : '') + '</div><table class="tbl small"><tr><th>बैच</th><th>कब</th><th>किसने</th><th>VT</th><th>तारीखें</th><th>पंक्तियाँ</th><th>टिप्पणी</th><th></th></tr>' +
      (r.batches.length ? r.batches.map(function (b) { return '<tr><td>' + esc(b.batch) + '</td><td>' + fmtVer(b.at) + '</td><td>' + esc(b.by) + '</td><td>' + esc(b.vt) + '</td><td>' + esc(b.from + ' – ' + b.to) + '</td><td>' + b.rows + '</td><td>' + esc(b.note) + '</td><td>' + (b.restored ? '<span class="badge">वापस आ गई</span>' : '<button class="btn ghost sm" data-tre="' + esc(b.batch) + '">वापस लाएँ</button>') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="muted">अभी कुछ नहीं</td></tr>') + '</table></div>');
    var q = function (commit) { return { vt: $('#taV').value.trim(), from: $('#taF').value || '0000', to: $('#taT').value || '9999', note: $('#taN').value.trim(), commit: commit }; };
    $('#taGo').onclick = function () {
      var p = q(false); if (!p.vt) return toast('VT User ID भरें');
      api('adminTestArchive', p).then(function (x) {
        if (!x.ok) return fail(x);
        $('#taOut').innerHTML = '<div class="alert">' + Object.keys(x.found).filter(function (k) { return x.found[k]; }).map(function (k) { return k + ': <b>' + x.found[k] + '</b>'; }).join(' · ') + ' — कुल <b>' + x.total + '</b></div>' + (x.total ? '<div class="btns"><button class="btn red" id="taDo">इन ' + x.total + ' पंक्तियों को अलग करें</button></div>' : '');
        var d = $('#taDo'); if (d) d.onclick = function () { confirmBox('टेस्ट एंट्री अलग करें?', '<p>' + x.total + ' पंक्तियाँ डेटा से हटकर Archive_Test में जाएँगी। बाद में "वापस लाएँ" से लौट सकती हैं।</p>', 'हाँ, अलग करें', 'red').then(function (ok) { if (!ok) return; api('adminTestArchive', q(true)).then(function (c) { if (!c.ok) return fail(c); toast(c.total + ' पंक्तियाँ अलग ✓'); memoClear(); tabTests(); }); }); };
      });
    };
    var u = $('#taUndo'); if (u) u.onclick = function () { api('adminTestRestore', { undoLast: true }).then(function (x) { if (!x.ok) return fail(x); toast(x.restored + ' पंक्तियाँ वापस ✓'); memoClear(); tabTests(); }); };
    $$('[data-tre]').forEach(function (b) { b.onclick = function () { api('adminTestRestore', { batch: b.dataset.tre }).then(function (x) { if (!x.ok) return fail(x); toast(x.restored + ' पंक्तियाँ वापस ✓'); memoClear(); tabTests(); }); }; });
  }).catch(function (e) { toast(e.message); });
}

/* ---------- C-05: HOS / VC / PMU scope in the admin user form (v2.0.1: VT preset removed) ---------- */
(function () {
  var _um = userModal;
  userModal = function (kind, x) {
    _um(kind, x);
    var box = $('#modalBox');
    if (kind === 'admin') {   // HOS = one or more school UDISE codes; PMU = whole state; VC = districts
      var rs = $('#uR', box); if (!rs) return;
      var scopes = String((x && x.scope) || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      var draw2 = function () { var r = rs.value, sb = $('#uScope', box); if (r === 'HOSViewer') sb.innerHTML = '<label>स्कूल UDISE (कॉमा से)</label><input id="uU" value="' + esc(scopes.join(', ')) + '">'; else if (r === 'VCViewer') { rs.dispatchEvent(new Event('x')); sb.innerHTML = '<label>ज़िले (एक या अधिक)</label><div class="chips" style="max-height:200px;overflow:auto">' + A.districts.map(function (d) { return '<label class="chip"><input type="checkbox" class="uD" value="' + esc(d) + '"' + (scopes.indexOf(d) >= 0 ? ' checked' : '') + '> ' + esc(d) + '</label>'; }).join('') + '</div>'; } else if (r === 'PMUViewer') sb.innerHTML = '<p class="small muted">दायरा: पूरा राज्य (ALL)</p>'; };
      var prev = rs.onchange; rs.onchange = function () { prev && prev(); draw2(); }; draw2();
      var ok = $('#mOk', box), prevOk = ok.onclick;
      ok.onclick = function () {
        var r = rs.value;
        if (r === 'HOSViewer' || r === 'VCViewer' || r === 'PMUViewer') {
          var row = { uid: $('#uI', box).value.trim(), name: $('#uN', box).value.trim(), mobile: $('#uM', box).value.trim(), active: $('#uA', box).checked, email: $('#uE', box).value.trim(), role: r };
          row.scope = r === 'HOSViewer' ? ($('#uU', box).value || '').split(/[,\s]+/).filter(Boolean).join(', ') : r === 'VCViewer' ? $$('.uD', box).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }).join(', ') : 'ALL';
          if (!row.uid || !row.name) return toast('User ID और नाम भरें'); if (!row.scope) return toast('दायरा चुनें');
          return api('adminSaveUser', { kind: 'admin', row: row, newPassword: $('#uP', box).value || '' }).then(function (s) { if (!s.ok) return fail(s); closeModal(); toast('सहेजा ✓'); tabUsers(); });
        }
        return prevOk.call(this);
      };
      return;
    }
    // v2.0.1: no VT preset – the VT chooses school, VTP, sector and job role in the app
  };
})();

/* ---------- C-08: more health checks + download ---------- */
function healthV2Block() {
  api('adminHealth').then(function (r) {
    if (!r.ok || !r.v2 || !$('#body')) return; var v = r.v2;
    var st = function (bad, warn) { return bad ? '🔴' : warn ? '🟡' : '🟢'; };
    var rows = [
      [st(false, v.frozen.length > 0), 'रुके खाते (' + v.freezeDays + ' दिन से लॉगिन नहीं)', v.frozen.length, 'Users → "अनलॉक" से खोलें'],
      [st(false, v.locked.length > 0), 'लॉक खाते (गलत पासवर्ड)', v.locked.length, ''],
      [st(false, v.neverLogged > 0), 'जिन VT ने कभी लॉगिन नहीं किया', v.neverLogged, ''],
      [st(v.oldApp.length > 10, v.oldApp.length > 0), 'पुराने ऐप वर्ज़न वाले VT', v.oldApp.length, 'नया APK WhatsApp पर भेजें'],
      [st(!v.deptAt, false), 'विभाग की छात्र सूची – आख़िरी अपलोड', v.deptAt || 'अभी नहीं', ''],
      [st(false, !v.masterAt), 'स्थान / विशेषज्ञ मास्टर – आख़िरी अपलोड', v.masterAt || 'अभी नहीं', ''],
      [st(v.pendingTransfers > 20, v.pendingTransfers > 0), 'छात्र स्थानांतरण अनुरोध बाकी', v.pendingTransfers, '"अनुरोध" टैब'],
      [st(v.pendingCorr > 20, v.pendingCorr > 0), 'सुधार अनुरोध बाकी', v.pendingCorr, '"अनुरोध" टैब'],
      ['ℹ', 'अलग की गई टेस्ट पंक्तियाँ', v.archived, '"टेस्ट एंट्री" टैब']
    ];
    var d = document.createElement('div'); d.className = 'card';
    d.innerHTML = '<div class="row between"><h2 style="margin:0">v2.0 जाँच</h2><button class="btn ghost sm" id="hDl">⇩ Excel</button></div><table class="tbl"><tr><th></th><th>जाँच</th><th>स्थिति</th><th>सुझाव</th></tr>' + rows.map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + esc(x[2]) + '</td><td class="small">' + x[3] + '</td></tr>'; }).join('') + '</table>' +
      (v.frozen.length ? '<details><summary class="small">रुके खाते</summary><table class="tbl small">' + v.frozen.map(function (f) { return '<tr><td>' + esc(f[0]) + '</td><td>' + esc(f[1]) + '</td><td>' + esc(f[2]) + '</td></tr>'; }).join('') + '</table></details>' : '');
    $('#body').insertBefore(d, $('#body').firstChild.nextSibling);
    $('#hDl').onclick = function () { loadX2().then(function (X) { var wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['जाँच', 'स्थिति']].concat(rows.map(function (x) { return [x[1], x[2]]; })).concat([[], ['रुके खाते']]).concat(v.frozen).concat([[], ['पुराना ऐप']]).concat(v.oldApp).concat([[], ['7 दिन से sync नहीं']]).concat(r.stale || [])), 'Health'); X.writeFile(wb, 'KP_Health_' + new Date().toISOString().slice(0, 10) + '.xlsx'); }); };
  });
}

/* ---------- C-09: login summary chart (last 14 days) above the login log ---------- */
function loginChart() {
  api('adminLoginLog').then(function (r) {
    if (!r.ok || !$('#body')) return;
    var rows = r.rows || r.log || [], days = {}, today = new Date();
    for (var i = 13; i >= 0; i--) { var d = new Date(today); d.setDate(d.getDate() - i); days[d.toISOString().slice(0, 10)] = { ok: 0, bad: 0 }; }
    rows.forEach(function (x) { var t = String(x[0] || x.time || ''), dd = t.slice(0, 10); var m = t.match(/^(\d{2})-(\d{2})-(\d{4})/); if (m) dd = m[3] + '-' + m[2] + '-' + m[1]; if (!days[dd]) return; var res = String(x[4] || x.result || ''); if (/^ok/i.test(res)) days[dd].ok++; else days[dd].bad++; });
    var mx = Math.max.apply(null, Object.keys(days).map(function (k) { return days[k].ok + days[k].bad; }).concat([1]));
    var d = document.createElement('div'); d.className = 'card';
    d.innerHTML = '<h3>पिछले 14 दिन के लॉगिन</h3><div class="lgchart">' + Object.keys(days).map(function (k) { var x = days[k]; return '<div class="lgcol" title="' + k + ': सफल ' + x.ok + ', असफल ' + x.bad + '"><div class="lgbar"><i class="bad" style="height:' + (x.bad / mx * 100) + '%"></i><i class="ok" style="height:' + (x.ok / mx * 100) + '%"></i></div><span>' + k.slice(8) + '</span></div>'; }).join('') + '</div><p class="tiny muted">हरा = सफल · लाल = असफल / लॉक / रुका</p>';
    $('#body').insertBefore(d, $('#body').firstChild);
  });
}
