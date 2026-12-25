/* Kaushal Pragati v2.0 – day log (L-07 other work, L-08 leave type), L-09 monthly attendance report,
 * L-10 textbook availability, L-13 exit survey (class 10 / 12), G-03 "at this pace, done by …" */
'use strict';

/* ---------- day log: the day type, other work and leave also go to the server ---------- */
(function () {
  var _set = setDayInfo;
  setDayInfo = function (date, info) {
    var old = dayInfo(date);
    info = Object.assign({}, info);
    if (old.work && info.work === undefined) { info.work = old.work; info.workNote = old.workNote; }
    if (info.type === 'vtleave' && S._leave) { info.leaveType = S._leave.type; info.leaveNote = S._leave.note; S._leave = null; }
    else if (info.type === 'vtleave' && old.leaveType && !info.leaveType) { info.leaveType = old.leaveType; info.leaveNote = old.leaveNote; }
    if (info.type !== 'vtleave') { delete info.leaveType; delete info.leaveNote; }
    return _set(date, info).then(function () { return syncDayLog(date); });
  };
  // keep a whole year on the phone (was 30 days) – the monthly report needs it
  var _kv = kvSet;
  kvSet = function (k, v) {
    if (k === 'days' && S.days) { var keep = {}, lim = addDays(today(), -400); Object.keys(S.days).forEach(function (d) { if (d >= lim) keep[d] = S.days[d]; }); S.days = keep; v = keep; }
    return _kv(k, v);
  };
  var _cdt = changeDayType;
  changeDayType = function (date, type) {
    if (type !== 'vtleave') return _cdt(date, type);
    leaveModal(date, function (ok) { if (ok) _cdt(date, type); else viewDashboard(); });
  };
  var _db = diaryBlock;
  diaryBlock = function () {
    var h = _db(), di = dayInfo(today()), w = di.work || [];
    var names = w.map(function (c) { var p = listPairs('nonteach', c).filter(function (x) { return x[0] === c; })[0]; return p ? LL(p[1]) : c; });
    var line = '<div class="row wrap" style="gap:6px;margin:6px 0 2px">' + (di.type === 'vtleave' && di.leaveType ? '<span class="tag">🏖 ' + esc(leaveName(di.leaveType)) + '</span>' : '') +
      names.map(function (n) { return '<span class="tag">' + esc(n) + '</span>'; }).join('') +
      '<button class="btn ghost sm" id="dWork">+ ' + L('आज के अन्य काम', 'Other work today') + (w.length ? ' (' + w.length + ')' : '') + '</button></div>';
    var sh = stateHoliday(today()); if (sh) line = '<div class="alert info small">🎌 ' + L('आज राज्य अवकाश: ', 'State holiday today: ') + esc(sh) + (di.type === 'normal' ? ' – ' + L('कक्षा ली हो तो सामान्य रूप से भरें, नहीं तो दिन का प्रकार "अवकाश" चुनें।', 'if you took a class, fill it as usual; otherwise set the day type to "Holiday".') : '') + '</div>' + line;
    var i = h.indexOf('</select></div>'); return i < 0 ? h : h.slice(0, i + 15) + line + h.slice(i + 15);
  };
  var _bd = bindDiary;
  bindDiary = function () { _bd(); var b = $('#dWork'); if (b) b.onclick = function () { workModal(today()); }; };
})();
function leaveName(c) { var p = listPairs('leave_types', c).filter(function (x) { return x[0] === c; })[0]; return p ? LL(p[1]) : c; }
function syncDayLog(date) {
  var di = dayInfo(date);
  var rec = { id: 'DAY-' + S.user.uid + '-' + date, type: 'daylog', vt: S.user.uid, udise: S.profile && S.profile.udise, date: date, dayType: di.type, work: di.work || [], workNote: di.workNote || '', leaveType: di.leaveType || '', leaveNote: di.leaveNote || '', mpp: di.mpp || '', created: new Date().toISOString(), status: 'submitted' };
  return enqueue({ kind: 'record', record: rec });
}
function leaveModal(date, done) {
  modal('<h2>🏖 ' + L('VT अवकाश', 'VT leave') + ' – ' + fmtDate(date) + '</h2>' +
    '<label>' + L('अवकाश का प्रकार', 'Type of leave') + ' <span class="req">*</span></label><select id="lvT"><option value="">— ' + L('चुनें', 'Select') + ' —</option>' + listPairs('leave_types', dayInfo(date).leaveType).map(function (t) { return opt(t[0], LL(t[1]), dayInfo(date).leaveType); }).join('') + '</select>' +
    '<label>' + L('कारण', 'Reason') + ' <span class="req">*</span></label><input id="lvN" maxlength="150" value="' + esc(dayInfo(date).leaveNote || '') + '">' +
    '<p class="tiny muted">' + L('यह मासिक उपस्थिति रिपोर्ट (वेतन) में दिखेगा।', 'This shows in the monthly attendance (salary) report.') + '</p>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('आगे', 'Next') + '</button></div>', function (b) {
    $('#mNo', b).onclick = function () { closeModal(); done(false); };
    $('#mOk', b).onclick = function () {
      var t = $('#lvT', b).value, n = $('#lvN', b).value.trim();
      if (!t) return toast(L('अवकाश का प्रकार चुनें', 'Choose the leave type'));
      if (n.length < 3) return toast(L('कारण लिखें', 'Write the reason'));
      S._leave = { type: t, note: n }; closeModal(); done(true);
    };
  });
}
function workModal(date) {
  var di = dayInfo(date);
  modal('<h2>🧰 ' + L('आज के अन्य (गैर-शिक्षण) काम', 'Other (non-teaching) work today') + '</h2><p class="tiny muted">' + L('एक दिन में कई चुन सकते हैं।', 'You can pick several.') + '</p>' + chipsHtml('nt', listPairs('nonteach').filter(function (x) { return x[0] !== 'Other'; }).concat([['Other', 'अन्य|Other']]), di.work || []) +
    '<label>' + L('विवरण (वैकल्पिक)', 'Details (optional)') + '</label><textarea id="ntN" maxlength="300">' + esc(di.workNote || '') + '</textarea>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('सहेजें', 'Save') + '</button></div>', function (b) {
    bindChips(b); $('#mNo', b).onclick = closeModal;
    $('#mOk', b).onclick = function () {
      var w = chipVals(b, 'nt'), n = $('#ntN', b).value.trim();
      if (w.indexOf('Other') >= 0 && n.length < 3) return toast(L('"अन्य" का विवरण लिखें', 'Describe "Other"'));
      var info = Object.assign({}, dayInfo(date), { work: w, workNote: n });
      setDayInfo(date, info).then(function () { closeModal(); toast(L('सहेजा ✓', 'Saved ✓')); viewDashboard(); });
    };
  });
}

/* ---------- L-09: VT monthly attendance report (for salary) ---------- */
function monthlyAttendance(ym) {
  var y = +ym.slice(0, 4), mo = +ym.slice(5, 7), start = ym + '-01', end = ym + '-' + ('0' + new Date(y, mo, 0).getDate()).slice(-2);
  var rows = [], tot = { present: 0, leave: {}, holiday: 0, sunday: 0, absent: 0, classes: 0, work: 0 };
  for (var d = start; d <= end && d <= today(); d = addDays(d, 1)) {
    var wd = new Date(d + 'T00:00:00').getDay(), di = (S.days || {})[d] || { type: 'normal' };
    var ci = (S.checkins || []).filter(function (c) { return c.date === d; })[0];
    var ses = S.forms.filter(function (f) { return f.type === 'session' && f.status === 'submitted' && f.date === d && f.held; }).length;
    var acts = S.forms.filter(function (f) { return f.type === 'activity' && f.status === 'submitted' && f.stage !== 'plan' && f.date === d; }).length;
    var st;
    if (di.type === 'vtleave') { st = '🏖 ' + leaveName(di.leaveType || '') ; tot.leave[di.leaveType || '?'] = (tot.leave[di.leaveType || '?'] || 0) + 1; }
    else if (ci || ses || acts || (di.work || []).length) { st = '✅ ' + L('उपस्थित', 'Present'); tot.present++; }
    else if (di.type === 'holiday') { st = '🎌 ' + L('अवकाश', 'Holiday'); tot.holiday++; }
    else if (wd === 0) { st = L('रविवार', 'Sunday'); tot.sunday++; }
    else { st = '— ' + L('दर्ज नहीं', 'Not recorded'); tot.absent++; }
    tot.classes += ses; if ((di.work || []).length) tot.work++;
    rows.push({ d: d, wd: wd, st: st, ci: ci ? ci.time || '✓' : '', ses: ses, acts: acts, type: di.type, work: (di.work || []).map(function (c) { var p = listPairs('nonteach', c).filter(function (x) { return x[0] === c; })[0]; return p ? LL(p[1]) : c; }).join(', '), note: di.leaveNote || di.workNote || '' });
  }
  return { ym: ym, rows: rows, tot: tot };
}
function monthlyAttendanceHtml(m) {
  var p = S.profile || {}, W = LANG === 'hi' ? ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var lv = Object.keys(m.tot.leave).map(function (k) { return esc(leaveName(k)) + ': ' + m.tot.leave[k]; }).join(', ') || '0';
  return '<div class="small"><b>' + L('VT मासिक उपस्थिति', 'VT monthly attendance') + ' – ' + esc(monthName(m.ym)) + '</b><br>' + esc(p.name || '') + ' (' + esc(S.user.uid) + ') · ' + esc(p.school || '') + ' · ' + esc(p.vtp || '') + '</div>' +
    '<div class="grid3 small" style="margin:8px 0"><div>' + L('उपस्थित दिन', 'Days present') + '<br><b>' + m.tot.present + '</b></div><div>' + L('अवकाश', 'Leave') + '<br><b>' + lv + '</b></div><div>' + L('दर्ज नहीं', 'Not recorded') + '<br><b' + (m.tot.absent ? ' style="color:var(--red)"' : '') + '>' + m.tot.absent + '</b></div></div>' +
    '<table class="tbl small"><tr><th>' + L('तारीख', 'Date') + '</th><th>' + L('स्थिति', 'Status') + '</th><th>Check-in</th><th>' + L('कक्षा', 'Classes') + '</th><th>' + L('अन्य काम / कारण', 'Other work / reason') + '</th></tr>' +
    m.rows.map(function (r) { return '<tr' + (r.wd === 0 ? ' class="muted"' : '') + '><td>' + fmtDate(r.d) + ' ' + W[r.wd] + '</td><td>' + r.st + '</td><td>' + esc(r.ci) + '</td><td>' + (r.ses || '') + (r.acts ? ' +' + r.acts : '') + '</td><td class="tiny">' + esc([r.work, r.note].filter(String).join(' · ')) + '</td></tr>'; }).join('') + '</table>' +
    '<p class="tiny muted">' + L('उपस्थित = उस दिन Check-in, कक्षा, गतिविधि या अन्य काम दर्ज। VT हस्ताक्षर: ________  प्रधानाचार्य हस्ताक्षर: ________', 'Present = check-in, class, activity or other work recorded that day. VT signature: ________  Principal signature: ________') + '</p>';
}
function monthlyAttendanceModal() {
  var t = today(), opts = [];
  for (var i = 0; i < 12; i++) { var dt = new Date(t.slice(0, 7) + '-01T00:00:00'); dt.setMonth(dt.getMonth() - i); var ym = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2); opts.push(opt(ym, monthName(ym), t.slice(0, 7))); }
  modal('<h2>🗓 ' + L('मासिक उपस्थिति रिपोर्ट (वेतन हेतु)', 'Monthly attendance report (for salary)') + '</h2><select id="maM">' + opts.join('') + '</select><div id="maBody" style="margin-top:10px"></div>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('बंद करें', 'Close') + '</button><button class="btn ghost" id="maShare">WhatsApp</button><button class="btn" id="maPdf">PDF</button></div>', function (b) {
    function draw() { $('#maBody', b).innerHTML = monthlyAttendanceHtml(monthlyAttendance($('#maM', b).value)); }
    $('#maM', b).onchange = draw; draw(); $('#mNo', b).onclick = closeModal;
    $('#maShare', b).onclick = function () { var m = monthlyAttendance($('#maM', b).value), lv = Object.keys(m.tot.leave).map(function (k) { return leaveName(k) + ' ' + m.tot.leave[k]; }).join(', ');
      shareText(L('VT मासिक उपस्थिति – ', 'VT monthly attendance – ') + monthName(m.ym) + '\n' + (S.profile.name || '') + ' · ' + (S.profile.school || '') + '\n' + L('उपस्थित: ', 'Present: ') + m.tot.present + '\n' + L('अवकाश: ', 'Leave: ') + (lv || 0) + '\n' + L('दर्ज नहीं: ', 'Not recorded: ') + m.tot.absent + '\n' + L('कक्षाएँ: ', 'Classes: ') + m.tot.classes); };
    $('#maPdf', b).onclick = function () { printHtml(L('मासिक उपस्थिति', 'Monthly attendance') + ' ' + $('#maM', b).value, $('#maBody', b).innerHTML); };
  });
}
function printHtml(title, body) {
  var css = '<style>body{font-family:"Noto Sans Devanagari",Arial,sans-serif;font-size:12px;margin:18px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:3px 5px;text-align:left}.grid3{display:flex;gap:20px}.muted{color:#777}.tiny{font-size:10px}</style>';
  var doc = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title>' + css + '</head><body>' + body + '</body></html>';
  if (window.KP_APK && typeof downloadFile === 'function') return downloadFile(title.replace(/[^\w\u0900-\u097F -]/g, '') + '.html', doc, 'text/html');
  var w = window.open('', '_blank'); if (!w) return toast(L('पॉप-अप रुका – अनुमति दें', 'Pop-up blocked – allow it')); w.document.write(doc + '<script>setTimeout(function(){print()},300)<\/script>'); w.document.close();
}

/* ---------- L-10: textbook / material availability (once a year, per batch) ---------- */
function bookRec(sec) { var id = 'BOOK-' + sec.id + '-' + academicYear(); return S.forms.filter(function (f) { return f.id === id; })[0] || null; }
function booksModal(sec) {
  var r = bookRec(sec) || { id: 'BOOK-' + sec.id + '-' + academicYear(), type: 'books', vt: S.user.uid, ay: academicYear() };
  var n = activeStudents(sec).length;
  modal('<h2>📚 ' + L('पाठ्य-पुस्तक / सामग्री', 'Textbooks / material') + '</h2><p class="small muted">' + esc(secLabel(sec)) + ' · ' + academicYear() + '</p>' +
    '<label>' + L('छात्रों के लिए किताब', 'Student textbook') + ' <span class="req">*</span></label><div class="seg" id="bkA">' + [['all', 'सबको मिली|All got it'], ['some', 'कुछ को|Some'], ['none', 'नहीं मिली|Not received']].map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + (r.avail === x[0] ? 'on' : '') + '">' + LL(x[1]) + '</button>'; }).join('') + '</div>' +
    '<div class="grid2"><div><label>' + L('कितनी किताबें मिलीं', 'Books received') + '</label><input id="bkN" type="number" min="0" max="500" inputmode="numeric" value="' + esc(r.count === undefined ? '' : r.count) + '" placeholder="' + n + '"></div><div><label>' + L('कब मिलीं', 'Received on') + '</label><input id="bkD" type="date" max="' + today() + '" value="' + esc(r.recvDate || '') + '"></div></div>' +
    '<label>' + L('VT के लिए शिक्षक-पुस्तिका / पाठ्यक्रम', 'Teacher handbook / curriculum for VT') + '</label><div class="seg" id="bkT">' + [['yes', 'है|Available'], ['no', 'नहीं|No']].map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + (r.teacher === x[0] ? 'on' : '') + '">' + LL(x[1]) + '</button>'; }).join('') + '</div>' +
    '<label>' + L('टिप्पणी', 'Remarks') + '</label><input id="bkR" maxlength="200" value="' + esc(r.remarks || '') + '">' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('सहेजें', 'Save') + '</button></div>', function (b) {
    ['#bkA', '#bkT'].forEach(function (q) { $$(q + ' button', b).forEach(function (x) { x.onclick = function () { $$(q + ' button', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; }); });
    $('#mNo', b).onclick = closeModal;
    $('#mOk', b).onclick = function () {
      var a = $('#bkA .on', b); if (!a) return toast(L('किताब की स्थिति चुनें', 'Choose the textbook status'));
      var c = Object.assign({}, r, { avail: a.dataset.v, count: $('#bkN', b).value === '' ? undefined : num($('#bkN', b).value), recvDate: $('#bkD', b).value, teacher: ($('#bkT .on', b) || {}).dataset ? $('#bkT .on', b).dataset.v : '', remarks: $('#bkR', b).value.trim(), date: today(), enrolled: n });
      if (c.avail !== 'none' && !c.recvDate) return toast(L('किताब मिलने की तारीख भरें', 'Enter the date received'));
      stampSec(c, sec); c.created = c.created || new Date().toISOString();
      submitForm(c).then(function () { closeModal(); toast(L('सहेजा ✓', 'Saved ✓')); viewPragati(); });
    };
  });
}

/* ---------- L-13: exit survey for class 10 and 12 (December – February) ---------- */
var EXIT_Q = [
  ['next', 'आगे क्या करेगा/करेगी?|What next?', [['study_same', 'आगे पढ़ाई – यही VE विषय|Study on – same VE subject'], ['study_other', 'आगे पढ़ाई – दूसरा विषय|Study on – other subject'], ['iti', 'ITI / पॉलिटेक्निक / डिप्लोमा|ITI / polytechnic / diploma'], ['job', 'नौकरी|Job'], ['self', 'अपना काम|Self-employment'], ['undecided', 'तय नहीं|Not decided']]],
  ['career', 'किस क्षेत्र में करियर?|Career interest', [['same_sector', 'इसी सेक्टर में|This sector'], ['other_sector', 'दूसरा सेक्टर|Other sector'], ['govt', 'सरकारी नौकरी|Government job'], ['undecided', 'तय नहीं|Not decided']]],
  ['like', 'VE विषय कैसा लगा?|How was the VE subject?', [['5', 'बहुत अच्छा|Very good'], ['4', 'अच्छा|Good'], ['3', 'ठीक|OK'], ['2', 'कम|Poor'], ['1', 'बिल्कुल नहीं|Not at all']]],
  ['useful', 'क्या VE से काम/कौशल सीखा?|Did VE teach a useful skill?', [['yes', 'हाँ|Yes'], ['some', 'थोड़ा|A little'], ['no', 'नहीं|No']]]
];
function exitDue(sec) { var m = new Date().getMonth(); return (+sec.cls === 10 || +sec.cls === 12) && [11, 0, 1].indexOf(m) >= 0; }
function exitOf(stuId) { return S.forms.filter(function (f) { return f.type === 'exit' && f.stuId === stuId && f.status === 'submitted' && f.ay === academicYear(); })[0] || null; }
function exitSurveyModal(sec) {
  var list = activeStudents(sec), i = 0;
  var pendIdx = list.map(function (s, k) { return exitOf(s.id) ? -1 : k; }).filter(function (k) { return k >= 0; }); if (pendIdx.length) i = pendIdx[0];
  function draw(b) {
    var s = list[i], ex = exitOf(s.id) || {}, a = ex.answers || {};
    $('#exBody', b).innerHTML = '<div class="row between"><b>' + esc(s.roll + ' · ' + s.name) + '</b><span class="tiny muted">' + (i + 1) + '/' + list.length + (ex.id ? ' · ✓' : '') + '</span></div>' +
      EXIT_Q.map(function (q) { return '<label>' + LL(q[1]) + ' <span class="req">*</span></label><div class="chips" data-exq="' + q[0] + '">' + q[2].map(function (o) { return '<button type="button" class="chip' + (a[q[0]] === o[0] ? ' on' : '') + '" data-v="' + o[0] + '">' + esc(LL(o[1])) + '</button>'; }).join('') + '</div>'; }).join('') +
      '<label>' + L('छात्र की राय / सुझाव', 'Student\'s opinion / suggestion') + '</label><textarea id="exOp" maxlength="300">' + esc(a.opinion || '') + '</textarea>';
    $$('[data-exq] .chip', b).forEach(function (c) { c.onclick = function () { $$('.chip', c.parentNode).forEach(function (x) { x.classList.toggle('on', x === c); }); }; });
  }
  modal('<h2>🎓 Exit Survey – ' + esc(secLabel(sec)) + '</h2><p class="tiny muted">' + L('कक्षा 10 / 12 के हर छात्र से (दिसंबर–फ़रवरी)। बाद में 3/6 माह की पूर्व-छात्र कॉल में इससे मिलान होगा।', 'Every class 10 / 12 student (Dec–Feb). The 3/6-month alumni calls compare against it.') + '</p><div id="exBody"></div>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('बंद करें', 'Close') + '</button><button class="btn ghost" id="exSkip">' + L('अगला →', 'Next →') + '</button><button class="btn" id="mOk">' + L('सहेजें व अगला', 'Save & next') + '</button></div>', function (b) {
    draw(b); $('#mNo', b).onclick = function () { closeModal(); viewPragati(); };
    $('#exSkip', b).onclick = function () { i = (i + 1) % list.length; draw(b); };
    $('#mOk', b).onclick = function () {
      var s = list[i], ans = {}, miss = [];
      EXIT_Q.forEach(function (q) { var on = $('[data-exq="' + q[0] + '"] .chip.on', b); if (on) ans[q[0]] = on.dataset.v; else miss.push(LL(q[1])); });
      if (miss.length) return toast(L('जवाब चुनें: ', 'Pick an answer: ') + miss[0]);
      ans.opinion = $('#exOp', b).value.trim();
      var old = exitOf(s.id), rec = Object.assign({}, old || {}, { id: (old && old.id) || ('EXIT-' + s.id + '-' + academicYear()), type: 'exit', vt: S.user.uid, stuId: s.id, ay: academicYear(), date: today(), answers: ans, created: (old && old.created) || new Date().toISOString() });
      stampSec(rec, sec);
      submitForm(rec).then(function () { toast(L('सहेजा ✓', 'Saved ✓')); if (i < list.length - 1) { i++; draw(b); } else { closeModal(); viewPragati(); } });
    };
  });
}

/* ---------- G-03: at this pace, when will the course be complete? ---------- */
function projectedEnd(x) {
  if (!x || !x.cov || x.cov <= 0) return null;
  var t = termOf(x.sec), el = daysBetween(t.start, today()); if (el < 14) return null;
  var need = Math.round(el * 100 / x.cov), d = addDays(t.start, need);
  return { date: d, ok: d <= t.end, end: t.end };
}
function projLine(x) {
  var p = projectedEnd(x); if (!p) return '';
  return '<div class="tiny" style="margin-top:2px;color:' + (p.ok ? 'var(--teal, #0a7)' : 'var(--red)') + '">⏳ ' + L('इसी रफ़्तार से पूरा: ', 'At this pace, complete by: ') + fmtDate(p.date) + (p.ok ? ' ✓' : ' ⚠ ' + L('(सत्र-अंत ', '(term ends ') + fmtDate(p.end) + ')') + '</div>';
}

/* ---------- extra cards on the Progress tab ---------- */
function v2PragatiExtras() {
  var secs = mySections(), h = '<div class="card"><h2 style="margin-top:0">🧾 ' + L('अन्य', 'More') + '</h2><div class="btns" style="justify-content:flex-start;flex-wrap:wrap">' +
    (featOn('attendance_report') ? '<button class="btn ghost sm" id="pgAtt">🗓 ' + L('मासिक उपस्थिति (वेतन)', 'Monthly attendance (salary)') + '</button>' : '') + '</div>';
  if (featOn('books')) h += '<h3>📚 ' + L('पाठ्य-पुस्तक', 'Textbooks') + '</h3>' + secs.map(function (sec) { var r = bookRec(sec); return '<div class="row between small" style="margin:4px 0"><span>' + esc(secLabel(sec)) + ': ' + (r ? (r.avail === 'all' ? '✅ ' + L('सबको मिली', 'all got it') : r.avail === 'some' ? '🟡 ' + L('कुछ को', 'some') + (r.count !== undefined ? ' (' + r.count + ')' : '') : '🔴 ' + L('नहीं मिली', 'not received')) : '<span class="muted">' + L('दर्ज नहीं', 'not recorded') + '</span>') + '</span><button class="btn ghost sm" data-books="' + sec.id + '">' + (r ? L('बदलें', 'Change') : L('भरें', 'Fill')) + '</button></div>'; }).join('');
  var ex = secs.filter(function (s) { return +s.cls === 10 || +s.cls === 12; });
  if (ex.length && featOn('exit')) h += '<h3>🎓 Exit Survey</h3>' + ex.map(function (sec) { var l = activeStudents(sec), d = l.filter(function (s) { return exitOf(s.id); }).length; return '<div class="row between small" style="margin:4px 0"><span>' + esc(secLabel(sec)) + ': ' + d + '/' + l.length + (exitDue(sec) && d < l.length ? ' <span class="badge void">' + L('अभी भरें', 'due now') + '</span>' : '') + '</span><button class="btn ghost sm" data-exit="' + sec.id + '">' + L('खोलें', 'Open') + '</button></div>'; }).join('');
  return h + '</div>';
}
function bindPragatiExtras() {
  var a = $('#pgAtt'); if (a) a.onclick = monthlyAttendanceModal;
  $$('[data-books]').forEach(function (b) { b.onclick = function () { booksModal(findSec(b.dataset.books)); }; });
  $$('[data-exit]').forEach(function (b) { b.onclick = function () { var sec = findSec(b.dataset.exit); if (!activeStudents(sec).length) return toast(L('इस बैच में छात्र नहीं', 'No students in this batch')); exitSurveyModal(sec); }; });
}
