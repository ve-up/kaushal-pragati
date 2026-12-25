/* Kaushal Pragati v2.0 – students come from the department list.
   Set-up step 3 / Masters → "जॉब रोल में छात्र चुनें": the VT ticks, for each VE batch, the students of that class (M-03).
   A student can be in one VE job role only (M-04); students already taken by another VT are not shown (M-05).
   Conflict → transfer request to the other VT (M-08). Wrong name / gender / DOB / father → correction request (M-12).
   VE status (studying / pass / fail / pass-out / left / transfer) is given by the VT (M-13). Mapping needs internet (M-15). */
'use strict';
var VE_ST = [['studying', 'पढ़ रहा है|Studying'], ['pass', 'VE पास – अगली कक्षा|VE pass – next class'], ['fail', 'VE फ़ेल – उसी कक्षा में|VE fail – same class'],
  ['passout', 'पास-आउट (कक्षा 10 / 12 पूरी)|Passed out (class 10 / 12 done)'], ['left', 'VE छोड़ा|Left VE'], ['transfer', 'स्कूल बदला|Changed school']];
function veStLabel(k) { var x = VE_ST.filter(function (r) { return r[0] === k; })[0]; return x ? LL(x[1]) : (k || ''); }
var CORR_F = [['name', 'नाम|Name'], ['father', 'पिता का नाम|Father\'s name'], ['gender', 'लिंग|Gender'], ['dob', 'जन्म-तिथि|Date of birth']];

/* save the batch on the server first (the server needs it to know the batch belongs to me) */
function pushSectionNow(sec) {
  return api('saveMaster', { kind: 'sections', rows: [sec] }, 30000).catch(function () {});
}
/* store students returned by the server on the phone (encrypted) */
function keepStudents(list) {
  if (!list || !list.length) return Promise.resolve();
  var ids = {}; list.forEach(function (x) { ids[x.id] = 1; });
  S.students = S.students.filter(function (x) { return !ids[x.id]; }).concat(list);
  return Promise.all(list.map(function (x) { return sealStudent(x).then(function (e) { return DB.put('students', e); }); }));
}

var _stuSec = null, _reqs = null;
function setupStudents(inMasters) {
  var secs = mySections();
  if (!_stuSec || !findSec(_stuSec) || findSec(_stuSec).active === false) _stuSec = secs[0] && secs[0].id;
  var sec = findSec(_stuSec), list = sec ? activeStudents(sec) : [];
  var head = inMasters ? '' : stepHeader(3).replace('<h1>', '<h1 style="margin-top:0">');
  var html = head +
    '<p class="small muted">' + L('विभाग ने हर कक्षा की छात्र-सूची दी है। अपने हर VE बैच के लिए उस कक्षा के छात्र टिक करें। जो छात्र किसी दूसरे VT ने पहले चुन लिया है, वह यहाँ नहीं दिखेगा। नाम या जानकारी गलत हो तो "सुधार अनुरोध" भेजें – आप खुद नहीं बदल सकते।',
      'The department has given the student list of every class. For each of your VE batches tick that class\'s students. A student already chosen by another VT is not shown. If a name/detail is wrong send a "correction request" – you cannot edit it yourself.') + '</p>' +
    '<div class="tabs">' + secs.map(function (s) { return '<button class="chip' + (s.id === _stuSec ? ' on' : '') + '" data-ssec="' + s.id + '">' + esc(s.cls + '-' + s.sec + ' · ' + s.jrName.split(' (')[0]) + ' (' + activeStudents(s).length + ')</button>'; }).join('') + '</div>' +
    (sec ? '<div class="row wrap" style="margin:8px 0"><button class="btn teal sm" id="stuPick">☑ ' + L('विभाग की सूची से छात्र चुनें', 'Choose students from department list') + '</button>' +
      '<button class="btn ghost sm" id="stuVe">🎓 ' + L('VE स्थिति', 'VE status') + '</button></div>' +
      (list.length ? '<div class="scroll-x"><table class="tbl"><tr><th>' + L('नाम', 'Name') + '</th><th>' + L('लिंग', 'Sex') + '</th><th>' + L('VE स्थिति', 'VE status') + '</th><th></th></tr>' +
        list.map(function (st) { return '<tr><td>' + esc(st.name) + '<div class="tiny muted">' + esc(st.parent || '') + (st.deptSec ? ' · ' + L('सेक्शन ', 'Sec ') + esc(st.deptSec) : '') + '</div><div class="tiny muted">' + esc(st.id) + '</div></td><td>' + esc(st.gender || '') + '</td><td class="tiny">' + esc(veStLabel(st.veStatus || 'studying')) + '</td><td><button class="btn ghost sm" data-sdet="' + st.id + '">⋯</button></td></tr>'; }).join('') + '</table></div>'
        : '<div class="alert">' + L('इस बैच में अभी कोई छात्र नहीं चुना गया – "विभाग की सूची से छात्र चुनें" दबाएँ।', 'No students chosen for this batch yet – tap "Choose students from department list".') + '</div>') : '') +
    '<p class="tiny muted">' + L('नया दाख़िला सूची में नहीं है? अपने VTP / Admin को बताएँ – विभाग की अगली सूची में आ जाएगा।', 'New admission not in the list? Tell your VTP / Admin – it will come in the next department list.') + '</p>' +
    '<div id="reqBox"></div>' +
    (inMasters ? '' : stepButtons(3, stepDone(3)));
  if (inMasters) return { html: html, bind: function () { bindStudents(sec, true); } };
  render('<div class="card">' + html + '</div>');
  bindStudents(sec, false);
  bindStepNav(3, function () { if (!stepDone(3)) { toast(L('हर VE बैच में कम से कम 1 छात्र चुनें', 'Choose at least 1 student in every VE batch')); return false; } });
}
function bindStudents(sec, inMasters) {
  var again = function () { if (inMasters) viewMasters(); else setupStudents(); };
  $$('[data-ssec]').forEach(function (b) { b.onclick = function () { _stuSec = b.dataset.ssec; again(); }; });
  if (sec) {
    $('#stuPick').onclick = function () { chooseStudents(sec, again); };
    $('#stuVe').onclick = function () { veStatusModal(sec, again); };
    $$('[data-sdet]').forEach(function (b) { b.onclick = function () { studentDetail(S.students.filter(function (x) { return x.id === b.dataset.sdet; })[0], sec, again); }; });
  }
  loadRequests(again);
}

/* the list of one class from the department (online) */
function chooseStudents(sec, after) {
  if (!needOnline()) return;
  modal('<h2>' + L('छात्र चुनें', 'Choose students') + '</h2><p class="small muted">' + esc(secLabel(sec)) + '</p><div class="splash small">' + L('विभाग की सूची आ रही है…', 'Loading department list…') + '</div>');
  $('#modalBox').classList.add('sheet');
  pushSectionNow(sec).then(function () { return api('deptStudents', { cls: sec.cls, batchId: sec.id }, 45000); }).then(function (r) {
    if (!r || !r.ok) throw new Error(r && r.error === 'no_school' ? L('पहले चरण 1 में स्कूल चुनें', 'Choose your school in step 1 first') : L('सूची नहीं मिली', 'List not received'));
    if (r.school) { S.deptSchool = r.school; kvSet('deptSchool', r.school); }
    var rows = r.students || [], q = '', fsec = '';
    var secsOf = {}; rows.forEach(function (x) { if (x.deptSec) secsOf[x.deptSec] = 1; });
    var chosen = {}; rows.forEach(function (x) { if (x.mapped === 'this') chosen[x.kpid] = true; });
    var before = Object.assign({}, chosen);
    function draw() {
      var vis = rows.filter(function (x) { return (!fsec || x.deptSec === fsec) && (!q || (x.name + ' ' + x.father + ' ' + x.pen).toLowerCase().indexOf(q) >= 0); });
      var n = Object.keys(chosen).filter(function (k) { return chosen[k]; }).length;
      $('#csList').innerHTML = vis.length ? vis.map(function (x) {
        var other = x.mapped === 'mineOther';
        return '<label class="list-item' + (other ? ' muted' : '') + '" style="cursor:' + (other ? 'default' : 'pointer') + '"><input type="checkbox" data-ck="' + x.kpid + '"' + (chosen[x.kpid] ? ' checked' : '') + (other ? ' disabled' : '') + ' style="width:22px;height:22px;margin-right:8px">' +
          '<div class="grow"><b class="small">' + esc(x.name) + '</b> <span class="tiny muted">' + esc(x.gender || '') + (x.deptSec ? ' · ' + L('सेक्शन ', 'Sec ') + esc(x.deptSec) : '') + '</span><div class="tiny muted">' + esc(x.father || '') + (x.dob ? ' · ' + fmtDate(x.dob) : '') + (x.pen ? ' · PEN …' + esc(x.pen) : '') + '</div>' +
          (other ? '<div class="tiny" style="color:var(--teal)">' + L('आपके दूसरे बैच में: ', 'In your other batch: ') + esc(x.mappedJr || x.mappedBatch) + '</div>' : '') + '</div></label>';
      }).join('') : '<div class="alert small">' + L('कोई छात्र नहीं', 'No students') + '</div>';
      $('#csCount').textContent = L('चुने गए: ', 'Chosen: ') + n;
      $$('[data-ck]').forEach(function (c) { c.onchange = function () { chosen[c.dataset.ck] = c.checked; $('#csCount').textContent = L('चुने गए: ', 'Chosen: ') + Object.keys(chosen).filter(function (k) { return chosen[k]; }).length; }; });
    }
    $('#modalBox').innerHTML = '<h2>' + L('छात्र चुनें', 'Choose students') + '</h2><p class="small muted">' + esc(secLabel(sec)) + ' · ' + L('कक्षा ', 'Class ') + sec.cls + L(' के कुल ', ': total ') + r.total + (r.takenByOthers ? L(' · दूसरे VT के पास: ', ' · with other VTs: ') + r.takenByOthers : '') + '</p>' +
      '<div class="row" style="gap:6px"><input id="csQ" placeholder="' + L('नाम / पिता / PEN से खोजें', 'Search name / father / PEN') + '" style="flex:2">' +
      '<select id="csSec" style="flex:1"><option value="">' + L('सभी सेक्शन', 'All sections') + '</option>' + Object.keys(secsOf).sort().map(function (k) { return opt(k, L('सेक्शन ', 'Sec ') + k, ''); }).join('') + '</select></div>' +
      '<div class="row between" style="margin:6px 0"><label class="tick small"><input type="checkbox" id="csAll"> ' + L('दिख रहे सभी चुनें', 'Choose all shown') + '</label><b class="small" id="csCount"></b></div>' +
      '<div id="csList" style="max-height:52vh;overflow:auto"></div>' +
      '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('सहेजें', 'Save') + '</button></div>';
    var b = $('#modalBox');
    $('#csQ', b).oninput = function () { q = this.value.trim().toLowerCase(); draw(); };
    $('#csSec', b).onchange = function () { fsec = this.value; draw(); };
    $('#csAll', b).onchange = function () { var on = this.checked; $$('[data-ck]').forEach(function (c) { if (!c.disabled) chosen[c.dataset.ck] = on; }); draw(); };
    $('#mNo', b).onclick = closeModal;
    $('#mOk', b).onclick = function () {
      var add = Object.keys(chosen).filter(function (k) { return chosen[k] && !before[k]; }), rem = Object.keys(before).filter(function (k) { return !chosen[k]; });
      if (!add.length && !rem.length) { closeModal(); return; }
      var go = function (reason) {
        this && (this.disabled = true);
        api('mapStudents', { batchId: sec.id, batch: sec, add: add, remove: rem.map(function (k) { return { kpid: k, reason: reason || '' }; }) }, 60000).then(function (m) {
          if (!m || !m.ok) throw new Error(m && m.error || 'map');
          var gone = {}; (m.removed || []).forEach(function (k) { gone[k] = 1; });
          S.students.forEach(function (x) { if (gone[x.id] && x.secId === sec.id) { x.active = false; x.removedOn = today(); } });
          return keepStudents((m.added || []).concat(S.students.filter(function (x) { return gone[x.id] && x.secId === sec.id; }))).then(function () {
            closeModal();
            if (m.conflicts && m.conflicts.length) conflictModal(sec, m.conflicts, after);
            else { toast(L('सहेजा गया ✓', 'Saved ✓')); after(); }
          });
        }).catch(function (e) { toast(L('सहेजा नहीं जा सका: ', 'Could not save: ') + (e.message || e), 4000); });
      };
      if (rem.length) promptBox(L(rem.length + ' छात्र बैच से हटेंगे', rem.length + ' students will be removed from the batch'), L('हटाने का कारण (जैसे गलती से चुना)', 'Reason (e.g. chosen by mistake)'), 5).then(function (why) { if (why) go(why); });
      else go('');
    };
    draw();
  }).catch(function (e) { closeModal(); toast(e.message || String(e), 4000); });
}
/* M-08: the student is with another VT – ask that VT to transfer */
function conflictModal(sec, list, after) {
  modal('<h2>⚠ ' + L('ये छात्र पहले से दूसरे VT के पास हैं', 'These students are already with another VT') + '</h2>' +
    list.map(function (c) { return '<div class="list-item" style="cursor:default"><div class="grow"><b class="small">' + esc(c.name) + '</b><div class="tiny muted">' + L('पहले से: ', 'Already: ') + esc(c.jr) + ' – VT ' + esc(c.vt) + '</div></div><button class="btn ghost sm" data-treq="' + c.kpid + '">' + L('स्थानांतरण माँगें', 'Ask transfer') + '</button></div>'; }).join('') +
    '<p class="tiny muted">' + L('अनुरोध उस VT को जाएगा। 7 दिन में जवाब न मिले तो VTP / Admin तय करेंगे।', 'The request goes to that VT. If there is no answer in 7 days, VTP / Admin decide.') + '</p>' +
    '<div class="btns"><button class="btn" id="mOk">' + L('ठीक है', 'OK') + '</button></div>', function (b) {
    $('#mOk', b).onclick = function () { closeModal(); after(); };
    $$('[data-treq]', b).forEach(function (btn) {
      btn.onclick = function () {
        var c = list.filter(function (x) { return x.kpid === btn.dataset.treq; })[0];
        promptBox(L('स्थानांतरण अनुरोध – ', 'Transfer request – ') + c.name, L('कारण (जैसे छात्र ने यह जॉब रोल चुना है)', 'Reason (e.g. the student chose this job role)'), 5).then(function (why) {
          if (!why) return conflictModal(sec, list, after);
          api('transferReq', { kpid: c.kpid, name: c.name, udise: S.profile.udise, toBatch: sec.id, toBatchObj: { id: sec.id, jr: sec.jr, jrName: sec.jrName, cls: sec.cls, sec: sec.sec, udise: sec.udise }, reason: why }, 30000).then(function (r) {
            toast(r && r.ok ? L('अनुरोध भेजा गया ✓ (', 'Request sent ✓ (') + r.id + ')' : L('नहीं भेजा जा सका', 'Could not send'), 3500);
            list = list.filter(function (x) { return x.kpid !== c.kpid; });
            if (list.length) conflictModal(sec, list, after); else after();
          });
        });
      };
    });
  });
}
/* one student: details (read-only), correction request, remove from batch */
function studentDetail(st, sec, after) {
  if (!st) return;
  var rows = [[L('नाम', 'Name'), st.name], [L('पिता', 'Father'), st.parent], [L('माता', 'Mother'), st.mother], [L('लिंग', 'Gender'), st.gender], [L('जन्म-तिथि', 'DOB'), fmtDate(st.dob)], [L('सामाजिक वर्ग', 'Category'), st.cat], ['CWSN', st.cwsn], ['PEN', st.pen], ['SRN', st.srn], [L('विभाग का सेक्शन', 'Dept section'), st.deptSec], ['KP ID', st.id], [L('VE स्थिति', 'VE status'), veStLabel(st.veStatus || 'studying')]];
  modal('<h2>' + esc(st.name) + '</h2><table class="tbl">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return '<tr><td class="small muted">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>' +
    '<p class="tiny muted">' + L('यह जानकारी विभाग की सूची से है – गलत हो तो सुधार अनुरोध भेजें, Admin जाँचकर ठीक करेंगे।', 'These details are from the department list – if wrong, send a correction request; Admin will check and fix.') + '</p>' +
    '<div class="btns"><button class="btn ghost" id="sdCorr">✎ ' + L('सुधार अनुरोध', 'Correction request') + '</button><button class="btn ghost red" id="sdRem">✕ ' + L('बैच से हटाएँ', 'Remove from batch') + '</button><button class="btn" id="mOk">' + L('बंद करें', 'Close') + '</button></div>', function (b) {
    $('#mOk', b).onclick = closeModal;
    $('#sdCorr', b).onclick = function () { corrModal(st, after); };
    $('#sdRem', b).onclick = function () {
      if (!needOnline()) return;
      promptBox(L('बैच से हटाएँ – ', 'Remove from batch – ') + st.name, L('कारण (जैसे गलती से चुना)। VE छोड़ा हो तो "VE स्थिति" से "VE छोड़ा" चुनें।', 'Reason (e.g. chosen by mistake). If the student left VE, use "VE status" → "Left VE".'), 5).then(function (why) {
        if (!why) return;
        api('mapStudents', { batchId: sec.id, batch: sec, remove: [{ kpid: st.id, reason: why }] }, 45000).then(function (m) {
          if (!m || !m.ok) throw new Error('map');
          st.active = false; st.removedOn = today(); return keepStudents([st]);
        }).then(function () { toast(L('हटाया गया ✓', 'Removed ✓')); after(); }, function () { toast(L('हटाया नहीं जा सका', 'Could not remove')); });
      });
    };
  });
}
function corrModal(st, after) {
  if (!needOnline()) return;
  modal('<h2>' + L('सुधार अनुरोध', 'Correction request') + '</h2><p class="small muted">' + esc(st.name) + ' · ' + esc(st.id) + '</p>' +
    '<label>' + L('क्या गलत है', 'What is wrong') + '</label><select id="crF">' + CORR_F.map(function (f) { return opt(f[0], LL(f[1]), 'name'); }).join('') + '</select>' +
    '<label>' + L('अभी लिखा है', 'Currently') + '</label><input id="crOld" disabled>' +
    '<label>' + L('सही क्या है', 'Correct value') + ' <span class="req">*</span></label><input id="crNew" maxlength="80">' +
    '<label>' + L('कारण / प्रमाण (जैसे "प्रवेश रजिस्टर में यही है")', 'Reason / proof (e.g. "admission register says so")') + ' <span class="req">*</span></label><input id="crWhy" maxlength="200">' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('भेजें', 'Send') + '</button></div>', function (b) {
    function cur() { var f = $('#crF', b).value; $('#crOld', b).value = f === 'father' ? (st.parent || '') : f === 'dob' ? (st.dob || '') : (st[f] || ''); $('#crNew', b).type = f === 'dob' ? 'date' : 'text'; }
    $('#crF', b).onchange = cur; cur();
    $('#mNo', b).onclick = closeModal;
    $('#mOk', b).onclick = function () {
      var f = $('#crF', b).value, nv = $('#crNew', b).value.trim(), why = $('#crWhy', b).value.trim();
      if (!nv) return toast(L('सही जानकारी भरें', 'Enter the correct value'));
      if (why.length < 5) return toast(L('कारण कम से कम 5 अक्षर का लिखें', 'Reason must be at least 5 letters'));
      api('corrReq', { kpid: st.id, name: st.name, udise: S.profile.udise, field: f, oldVal: $('#crOld', b).value, newVal: nv, reason: why }, 30000).then(function (r) {
        if (!r || !r.ok) throw new Error(r && r.error);
        closeModal(); toast(L('अनुरोध भेजा गया ✓ – Admin के जवाब के बाद सूची में दिखेगा', 'Request sent ✓ – shows in the list after Admin approves'), 4000); after && after();
      }).catch(function () { toast(L('नहीं भेजा जा सका', 'Could not send')); });
    };
  });
}
/* M-13: VE status of the batch's students (replaces the old "student action" for VE) */
function veStatusModal(sec, after) {
  var list = S.students.filter(function (s) { return s.secId === sec.id && (s.active !== false || ['pass', 'fail', 'passout', 'left', 'transfer'].indexOf(s.veStatus) >= 0); }).sort(byRoll);
  if (!list.length) return toast(L('इस बैच में कोई छात्र नहीं', 'No students in this batch'));
  var choice = {}; list.forEach(function (s) { choice[s.id] = s.veStatus || 'studying'; });
  modal('<h2>🎓 ' + L('VE स्थिति', 'VE status') + '</h2><p class="small muted">' + esc(secLabel(sec)) + '. ' + L('विभाग की सूची बोर्ड परीक्षा के आधार पर बनती है – VE की स्थिति आप दें। सत्र के अंत (मार्च–अप्रैल) में भरें, या जब कोई छात्र VE छोड़े।', 'The department list is based on the board exam – you give the VE status. Fill at session end (March–April), or when a student leaves VE.') + '</p>' +
    '<div class="row wrap" style="gap:6px;margin-bottom:6px"><span class="small">' + L('सभी को:', 'All:') + '</span>' + VE_ST.slice(0, 4).map(function (v) { return '<button class="btn ghost sm" data-all="' + v[0] + '">' + esc(LL(v[1]).split(' –')[0]) + '</button>'; }).join('') + '</div>' +
    '<div style="max-height:46vh;overflow:auto">' + list.map(function (s) { return '<div class="list-item" style="cursor:default"><div class="grow small"><b>' + esc(s.name) + '</b><div class="tiny muted">' + esc(s.parent || '') + '</div></div><select data-ves="' + s.id + '" style="max-width:52%">' + VE_ST.map(function (v) { return opt(v[0], LL(v[1]), choice[s.id]); }).join('') + '</select></div>'; }).join('') + '</div>' +
    '<label>' + L('टिप्पणी (छोड़ा / स्कूल बदला हो तो कारण)', 'Remark (reason if left / changed school)') + '</label><input id="vesWhy" maxlength="200">' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('सहेजें', 'Save') + '</button></div>', function (b) {
    $('#mNo', b).onclick = closeModal;
    $$('[data-all]', b).forEach(function (x) { x.onclick = function () { $$('[data-ves]', b).forEach(function (s) { s.value = x.dataset.all; }); }; });
    $('#mOk', b).onclick = function () {
      var why = $('#vesWhy', b).value.trim(), changed = [], passouts = [];
      $$('[data-ves]', b).forEach(function (el) {
        var st = list.filter(function (x) { return x.id === el.dataset.ves; })[0], v = el.value; if (!st || v === (st.veStatus || 'studying')) return;
        if ((v === 'left' || v === 'transfer') && why.length < 5) { changed = null; return; }
        st.veStatus = v; st.statusOn = today(); st.statusRemark = why; st.updated = Date.now();
        st.active = ['passout', 'left', 'transfer'].indexOf(v) < 0;
        if (!st.active) { st.leftOn = today(); st.leftReason = why || veStLabel(v); st.status = v === 'passout' ? 'passout' : 'left'; }
        if (v === 'passout') passouts.push(st);
        changed && changed.push(st);
      });
      if (changed === null) return toast(L('VE छोड़ा / स्कूल बदला के लिए कारण लिखें', 'Write the reason for left / changed school'));
      if (!changed.length) { closeModal(); return; }
      keepStudents(changed).then(function () { return saveMasters('students', changed); }).then(function () {
        closeModal(); toast(L('सहेजा गया ✓', 'Saved ✓'));
        if (passouts.length && typeof tracerConsentModal === 'function') tracerConsentModal(passouts); else after();
      });
    };
  });
}

/* transfer / correction requests of this VT (shown under the student list) */
function loadRequests(after) {
  var box = $('#reqBox'); if (!box) return;
  if (!isOnline() || !apiReady() || S.user.demo) { if (_reqs) drawRequests(after); return; }
  api('myRequests', {}, 30000).then(function (r) { if (r && r.ok) { _reqs = r; kvSet('myRequests', r); drawRequests(after); } }).catch(function () {});
}
function drawRequests(after) {
  var box = $('#reqBox'); if (!box || !_reqs) return;
  var me = S.user.uid.toLowerCase(), ST = 'Status (Pending/Approved/Rejected/Escalated)';
  var inc = _reqs.transfers.filter(function (t) { return t['From VT'].toLowerCase() === me && (t[ST] === 'Pending' || t[ST] === 'Escalated'); });
  var out = _reqs.transfers.filter(function (t) { return t['To VT'].toLowerCase() === me; }).slice(-10).reverse();
  var cor = _reqs.corrections.slice(-10).reverse();
  if (!inc.length && !out.length && !cor.length) { box.innerHTML = ''; return; }
  var stx = function (s) { return { Pending: '⏳ ' + L('बाकी', 'Pending'), Escalated: '⬆ VTP / Admin', Approved: '✅ ' + L('मंज़ूर', 'Approved'), Rejected: '✕ ' + L('अस्वीकार', 'Rejected') }[s] || s; };
  box.innerHTML = '<h3 style="margin-top:14px">' + L('अनुरोध', 'Requests') + '</h3>' +
    inc.map(function (t) { return '<div class="alert warn small"><b>' + esc(t['Student Name']) + '</b> – VT ' + esc(t['To VT']) + L(' अपने बैच में चाहते हैं', ' wants this student') + '<div class="tiny">' + esc(t.Reason) + ' · ' + esc(t.Created) + '</div><div class="row" style="gap:6px;margin-top:6px"><button class="btn sm" data-tok="' + t.ID + '">✓ ' + L('दे दें', 'Give') + '</button><button class="btn ghost sm" data-tno="' + t.ID + '">✕ ' + L('मना करें', 'Refuse') + '</button></div></div>'; }).join('') +
    (out.length || cor.length ? '<details><summary class="small">' + L('मेरे भेजे अनुरोध', 'My requests') + ' (' + (out.length + cor.length) + ')</summary>' +
      out.map(function (t) { return '<div class="small lo-row">↔ ' + esc(t['Student Name']) + ' · ' + stx(t[ST]) + '<div class="tiny muted">' + esc(t.Created) + '</div></div>'; }).join('') +
      cor.map(function (c) { return '<div class="small lo-row">✎ ' + esc(c['Student Name']) + ' – ' + esc(c.Field) + ': ' + esc(c['Correct Value']) + ' · ' + stx(c.Status) + '</div>'; }).join('') + '</details>' : '');
  $$('[data-tok],[data-tno]', box).forEach(function (b) {
    b.onclick = function () {
      if (!needOnline()) return;
      var id = b.dataset.tok || b.dataset.tno, yes = !!b.dataset.tok;
      api('transferAct', { id: id, approve: yes }, 30000).then(function (r) {
        if (!r || !r.ok) throw new Error();
        if (yes) { var t = inc.filter(function (x) { return x.ID === id; })[0]; S.students.forEach(function (x) { if (t && x.id === t['KP Student ID']) { x.active = false; x.removedOn = today(); x.leftReason = L('स्थानांतरण', 'Transfer'); keepStudents([x]); } }); }
        toast(yes ? L('छात्र दूसरे VT को दिया गया ✓', 'Student given to the other VT ✓') : L('मना किया ✓', 'Refused ✓')); _reqs = null; after();
      }).catch(function () { toast(L('नहीं हो सका', 'Could not do it')); });
    };
  });
}
