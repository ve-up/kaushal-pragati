/* Kaushal Pragati v2.0 – VT app additions
   G-07 streak + working days · G-08 weekly / monthly / annual report (PDF) · G-01 weekly report on WhatsApp
   G-09 "not sent" warning (24 h / 3 days) · G-16 mobile number cleaning · H-09 smaller photos · H-15 voice typing hint
   A8-07 age warning only for Admin · A3-06 department / VTP notes on Home */
'use strict';

/* ---------- G-16: +91 / 0 / spaces removed before checking a mobile number ---------- */
function cleanMobile(m) { m = String(m || '').replace(/[\s\-()]/g, ''); if (/^\+?91\d{10}$/.test(m)) m = m.replace(/^\+?91/, ''); if (/^0\d{10}$/.test(m)) m = m.slice(1); return m; }
(function () {
  var _me = mobileError;
  mobileError = function (m, required) { return _me(cleanMobile(m), required); };
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || t.tagName !== 'INPUT') return;
    if (/mob|Mob|contact|Contact|trM|hosMobile/.test(t.id || '') || t.getAttribute('inputmode') === 'numeric' && t.maxLength === 10) { var c = cleanMobile(t.value); if (c !== t.value && /^\d{10}$/.test(c)) t.value = c; }
  }, true);
})();

/* ---------- H-09: smaller photos (less data, faster sync) ---------- */
(function () {
  var _ci = compressImage;
  compressImage = function (file, maxDim, quality) { var md = maxDim <= 700 ? Math.min(maxDim, 480) : Math.min(maxDim, 900); return _ci(file, md, Math.min(quality || 0.6, 0.5)); };
})();

/* ---------- A8-07: the age check is for Admin (dashboard data quality) – not shown to the VT ---------- */
ageWarning = function () { return ''; };

/* ---------- H-15: "speak instead of typing" hint under remark boxes ---------- */
(function () {
  var hint = function () {
    $$('textarea:not([data-mic])').forEach(function (t) {
      t.setAttribute('data-mic', '1');
      var d = document.createElement('div'); d.className = 'mic-hint'; d.textContent = '🎤 ' + L('टाइप करने के बजाय कीबोर्ड के mic बटन से बोलकर लिखें', 'Tip: use the keyboard mic to speak instead of typing');
      t.parentNode && t.parentNode.insertBefore(d, t.nextSibling);
    });
  };
  new MutationObserver(function () { clearTimeout(hint._t); hint._t = setTimeout(hint, 150); }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* ---------- G-09: entries not sent for 24 hours (amber) / 3 days (red) ---------- */
function oldestUnsent() {
  var t = Infinity;
  (S.outbox || []).forEach(function (o) { var c = o.created || o.at || (o.record && o.record.created) || 0; if (c && c < t) t = c; });
  return t === Infinity ? 0 : t;
}
function unsentBar() {
  var bar = $('#unsentBar'), t = oldestUnsent(), age = t ? (Date.now() - t) / 36e5 : 0;
  if (!t || age < 24) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'unsentBar'; var tb = $('#topbar'); tb && tb.parentNode.insertBefore(bar, tb.nextSibling); bar.onclick = function () { syncNow(true); }; }
  var days = Math.floor(age / 24);
  bar.className = age >= 72 ? '' : 'amber';
  bar.textContent = (age >= 72 ? '⚠ ' : '⏳ ') + L((S.outbox || []).length + ' एंट्री ' + (days >= 1 ? days + ' दिन' : '24 घंटे') + ' से सर्वर पर नहीं गईं – इंटरनेट चालू करके यहाँ दबाएँ', (S.outbox || []).length + ' entries not sent for ' + (days >= 1 ? days + ' day(s)' : '24 hours') + ' – turn on internet and tap here');
  if (age >= 72 && !sessionStorage.getItem('kp_unsentPop')) {
    sessionStorage.setItem('kp_unsentPop', '1');
    setTimeout(function () { alertBox(L('एंट्री सर्वर पर नहीं गईं', 'Entries not sent'), '<p>' + L('आपकी कुछ एंट्री 3 दिन से ज़्यादा समय से फ़ोन में ही हैं। फ़ोन खो जाए या ऐप हट जाए तो ये खो सकती हैं। आज ही इंटरनेट चालू करके ↻ दबाएँ।', 'Some entries have stayed on the phone for over 3 days. If the phone is lost they can be lost. Turn on internet today and tap ↻.') + '</p>'); }, 1500);
  }
}
setInterval(unsentBar, 60000);
document.addEventListener('DOMContentLoaded', function () { setTimeout(unsentBar, 3000); });
(function () { var _os = window.onSynced; Object.defineProperty(window, 'onSynced', { configurable: true, get: function () { return function () { try { unsentBar(); } catch (e) {} if (_os) _os.apply(this, arguments); }; }, set: function (fn) { _os = fn; } }); })();

/* ---------- G-07: streak of days with an entry + this month's working days ---------- */
function entryDays() {
  var d = {};
  myForms().forEach(function (f) { if (f.status !== 'void' && f.status !== 'draft' && f.date) d[f.date] = 1; });
  (S.checkins || []).forEach(function (c) { if (c.date) d[c.date] = 1; });
  return d;
}
function streakLine() {
  var d = entryDays(), n = 0, day = today(), guard = 0;
  if (!d[day]) day = addDays(day, -1);
  while (guard++ < 400) {
    var wd = new Date(day + 'T00:00:00').getDay(), di = typeof dayInfo === 'function' ? dayInfo(day) : { type: 'normal' };
    if (d[day]) n++; else if (wd !== 0 && di.type !== 'holiday') break;
    day = addDays(day, -1);
  }
  var m = today().slice(0, 7), work = Object.keys(d).filter(function (x) { return x.slice(0, 7) === m; }).length;
  return '<div class="card tight row" style="gap:10px"><span style="font-size:1.5rem">🔥</span><div class="grow"><b>' + L('लगातार ' + n + ' कार्य-दिवस एंट्री', n + ' working days in a row') + '</b><div class="small muted">' + L('इस महीने ' + work + ' दिन एंट्री हुई', work + ' days with entries this month') + '</div></div></div>';
}

/* ---------- G-08 / G-01: VT's own report ---------- */
function periodRange(kind) {
  var T = today();
  if (kind === 'week') { var ws = weekStart(T); return { from: ws, to: addDays(ws, 5), label: L('सप्ताह ', 'Week ') + fmtDate(ws) + ' – ' + fmtDate(addDays(ws, 5)) }; }
  if (kind === 'month') return { from: T.slice(0, 7) + '-01', to: T, label: L('माह ', 'Month ') + T.slice(0, 7) };
  var p = S.profile || {}; return { from: p.termStart || academicYear().slice(0, 4) + '-04-01', to: T, label: L('सत्र ', 'Session ') + academicYear() };
}
function reportData(kind) {
  var r = periodRange(kind), rows = [], tot = { held: 0, notHeld: 0, hours: 0, th: 0, pr: 0, los: 0, pres: 0, enr: 0, visits: 0, hop: 0, guest: 0, assess: 0 };
  mySections().forEach(function (sec) {
    var x = { sec: sec, held: 0, notHeld: 0, hours: 0, th: 0, pr: 0, los: 0, pres: 0, enr: 0, visits: 0, hop: 0, guest: 0, assess: 0 };
    sessionsOf(sec).filter(function (f) { return f.date >= r.from && f.date <= r.to; }).forEach(function (f) {
      if (!f.held) { x.notHeld++; return; }
      x.held++; x.hours += num(f.hours); var h = num(f.mpp) / 60;
      Object.keys(f.split || {}).forEach(function (k) { x.th += (f.split[k].th || 0) * h; x.pr += (f.split[k].pr || 0) * h; });
      x.los += Object.keys(f.done || {}).length; x.pres += num(f.present); x.enr += num(f.enrolled);
    });
    myForms().filter(function (f) { return f.type === 'activity' && f.secId === sec.id && f.status !== 'void' && f.status !== 'draft' && f.date >= r.from && f.date <= r.to; }).forEach(function (f) {
      if (f.atype === 'visit') x.visits++; else if (f.atype === 'ojt') x.hop++; else if (f.atype === 'guest') x.guest++; else x.assess++;
    });
    rows.push(x); Object.keys(tot).forEach(function (k) { tot[k] += x[k]; });
  });
  var ck = (S.checkins || []).filter(function (c) { return c.date >= r.from && c.date <= r.to; }).length;
  return { range: r, rows: rows, tot: tot, checkins: ck };
}
function reportHtml(d) {
  var p = S.profile || {}, pct = function (a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; };
  return '<h2 style="margin:0">' + L('VT रिपोर्ट', 'VT report') + ' – ' + esc(d.range.label) + '</h2><p class="small">' + esc(p.name) + ' (' + esc(S.user.uid) + ') · ' + esc(p.school) + ' · VTP ' + esc(p.vtp || '') + '</p>' +
    '<p class="small">📍 Check-in: <b>' + d.checkins + '</b> ' + L('दिन', 'days') + '</p>' +
    '<div class="scroll-x"><table class="tbl"><tr><th>' + L('VE बैच', 'VE batch') + '</th><th>' + L('सत्र', 'Sessions') + '</th><th>' + L('घंटे (थ्यो./प्रै.)', 'Hours (Th/Pr)') + '</th><th>' + L('पूरे LO', 'LOs done') + '</th><th>' + L('उपस्थिति', 'Attendance') + '</th><th>' + L('विज़िट / HoP / अतिथि / आकलन', 'Visit / HoP / Guest / Assess.') + '</th></tr>' +
    d.rows.map(function (x) { return '<tr><td class="small">' + esc(secLabel(x.sec)) + '</td><td>' + x.held + (x.notHeld ? ' <span class="tiny muted">(+' + x.notHeld + ' ' + L('नहीं', 'not') + ')</span>' : '') + '</td><td>' + r1(x.hours) + ' <span class="tiny muted">(' + r1(x.th) + '/' + r1(x.pr) + ')</span></td><td>' + x.los + '</td><td>' + pct(x.pres, x.enr) + '</td><td>' + [x.visits, x.hop, x.guest, x.assess].join(' / ') + '</td></tr>'; }).join('') +
    '<tr><th>' + L('कुल', 'Total') + '</th><th>' + d.tot.held + '</th><th>' + r1(d.tot.hours) + '</th><th>' + d.tot.los + '</th><th>' + pct(d.tot.pres, d.tot.enr) + '</th><th>' + [d.tot.visits, d.tot.hop, d.tot.guest, d.tot.assess].join(' / ') + '</th></tr></table></div>' +
    '<p class="tiny muted">' + L('कौशल प्रगति ऐप से बनी · ', 'Made by Kaushal Pragati app · ') + fmtDT(Date.now()) + '</p>';
}
function reportText(d) {
  var p = S.profile || {};
  return '📋 ' + L('कौशल प्रगति – ', 'Kaushal Pragati – ') + d.range.label + '\n' + p.name + ' · ' + p.school + '\n📍 Check-in: ' + d.checkins + ' ' + L('दिन', 'days') + '\n\n' +
    d.rows.map(function (x) { return '▪ ' + secLabel(x.sec) + '\n  ' + L('सत्र ', 'Sessions ') + x.held + ' · ' + r1(x.hours) + L(' घं.', ' h') + ' (' + L('थ्यो. ', 'Th ') + r1(x.th) + ' / ' + L('प्रै. ', 'Pr ') + r1(x.pr) + ')\n  ' + L('पूरे LO ', 'LOs done ') + x.los + ' · ' + L('उपस्थिति ', 'Attendance ') + (x.enr ? Math.round(x.pres / x.enr * 100) + '%' : '—') + (x.visits + x.hop + x.guest ? '\n  ' + L('विज़िट ', 'Visits ') + x.visits + ' · HoP ' + x.hop + ' · ' + L('अतिथि ', 'Guest ') + x.guest : ''); }).join('\n');
}
function reportButtons() {
  return '<div class="card"><h3 style="margin-top:0">📋 ' + L('मेरी रिपोर्ट', 'My report') + '</h3><div class="row wrap" style="gap:6px">' +
    '<button class="btn ghost sm" data-rep="week">' + L('साप्ताहिक', 'Weekly') + '</button><button class="btn ghost sm" data-rep="month">' + L('मासिक', 'Monthly') + '</button><button class="btn ghost sm" data-rep="year">' + L('वार्षिक', 'Annual') + '</button>' +
    '<button class="btn teal sm" id="repWa">🟢 ' + L('साप्ताहिक रिपोर्ट WhatsApp पर', 'Weekly report on WhatsApp') + '</button></div></div>';
}
function bindReportButtons() {
  $$('[data-rep]').forEach(function (b) {
    b.onclick = function () {
      var d = reportData(b.dataset.rep);
      modal('<div id="repBody">' + reportHtml(d) + '</div><div class="btns"><button class="btn ghost" id="repShare">WhatsApp</button><button class="btn ghost" id="repPdf">PDF / ' + L('प्रिंट', 'Print') + '</button><button class="btn" id="mOk">' + L('बंद करें', 'Close') + '</button></div>', function (m) {
        $('#mOk', m).onclick = closeModal;
        $('#repShare', m).onclick = function () { shareText(reportText(d)); };
        $('#repPdf', m).onclick = function () { var keep = $('#main').innerHTML; $('#main').innerHTML = $('#repBody', m).innerHTML; closeModal(); window.print(); setTimeout(function () { viewPragati(); }, 800); };
      });
    };
  });
  var w = $('#repWa'); if (w) w.onclick = function () { shareText(reportText(reportData('week'))); };
}

/* ---------- A3-06: latest note from the department / VTP on Home ---------- */
function deptNotesHtml() {
  var all = (S.comments || []).filter(function (c) { return c.status !== 'Closed'; }), oc = all.slice(-1)[0];
  if (!oc) return '';
  var un = all.filter(function (c) { return !c.reply; }).length;
  return '<a class="alert info" href="#comments" style="display:block;text-decoration:none;color:inherit">💬 <b>' + L('विभाग / VTP की टिप्पणी', 'Note from department / VTP') + ' (' + all.length + (un ? ' · ' + L('जवाब बाकी ', 'reply pending ') + un : '') + ')</b><div class="small" style="margin-top:2px"><b>' + esc(oc.byName || L('अधिकारी', 'Official')) + ':</b> ' + esc(String(oc.text || '').slice(0, 140)) + (oc.label ? ' <span class="tiny muted">(' + esc(oc.label) + ')</span>' : '') + '</div>' + (oc.due ? '<div class="tiny">' + L('अंतिम तिथि ', 'Due ') + fmtDate(oc.due) + '</div>' : '') + '</a>';
}

/* ---------- A11-04 / L-01: FAQ (also on the login page) and a ticket before login ---------- */
var KP_FAQ = [
  ['पासवर्ड भूल गया / खाता लॉक हो गया', 'अपने VTP या Admin से "पासवर्ड रीसेट / अनलॉक" कराएँ। 5 बार गलत पासवर्ड पर खाता 15 मिनट के लिए लॉक होता है। नीचे से टिकट भी भेज सकते हैं।'],
  ['नया पासवर्ड कैसा हो?', '8 से 30 अक्षर – कम से कम एक बड़ा अक्षर (A-Z), एक छोटा अक्षर (a-z), एक अंक (0-9) और एक विशेष चिह्न (@ # ! आदि)। जैसे: Kaushal@2026'],
  ['बिना इंटरनेट काम करेगा?', 'हाँ। पहली बार लॉगिन के लिए इंटरनेट चाहिए। उसके बाद सारी एंट्री फ़ोन में रहती है और नेट आते ही अपने-आप सर्वर पर चली जाती है। हर 30 दिन में कम से कम एक बार इंटरनेट से खोलें।'],
  ['छात्र का नाम गलत है / छात्र सूची में नहीं है', 'छात्र विभाग की सूची से आते हैं – आप खुद नहीं बदल सकते। गलती हो तो मास्टर्स → छात्र → छात्र पर ⋯ → "सुधार अनुरोध"। नया दाख़िला सूची में न हो तो VTP / Admin को बताएँ।'],
  ['कोई छात्र दूसरे VT के पास दिख रहा है', 'छात्र चुनते समय "पहले से दूसरे VT के पास" आए तो "स्थानांतरण माँगें" दबाएँ। अनुरोध उस VT को जाता है; 7 दिन में जवाब न मिले तो VTP / Admin तय करते हैं।'],
  ['Check-in में लोकेशन नहीं मिल रही', 'फ़ोन का GPS / Location चालू करें, खुले में जाएँ और "फिर कोशिश" दबाएँ। ऐप को Location की अनुमति दें (फ़ोन Settings → Apps → कौशल प्रगति → Permissions)।'],
  ['ऐप अपडेट कैसे करें?', 'नया संस्करण आने पर ऐप खुद बताता है – "नया APK डाउनलोड करें" दबाएँ, फ़ाइल खोलें और Install / Update करें। आपका डेटा सुरक्षित रहता है। पहली बार फ़ोन "Unknown apps" की अनुमति माँगेगा – Allow करें।'],
  ['एंट्री सर्वर पर नहीं जा रही (लाल पट्टी)', 'इंटरनेट चालू करके ऊपर ↻ दबाएँ। फिर भी न जाए तो Settings → "सारा डेटा दोबारा भेजें" दबाएँ, या शिकायत भेजें।'],
  ['गलत एंट्री भेज दी', 'मेरे फॉर्म → वह एंट्री खोलें → Void (कारण लिखें) → फिर नई सही एंट्री भरें।'],
  ['छुट्टी के दिन भी कक्षा ली', 'दिन का प्रकार "अवकाश" होने पर भी दैनिक सत्र भरा जा सकता है – "सत्र हुआ: हाँ" चुनें।']
];
function faqModal() {
  modal('<h2>❓ ' + L('अक्सर पूछे जाने वाले सवाल', 'Frequently asked questions') + '</h2>' + KP_FAQ.map(function (q) { return '<details class="lo-row"><summary class="small"><b>' + esc(q[0]) + '</b></summary><p class="small">' + esc(q[1]) + '</p></details>'; }).join('') +
    '<div class="btns"><button class="btn" id="mOk">' + L('बंद करें', 'Close') + '</button></div>', function (b) { $('#mOk', b).onclick = closeModal; });
}
function loginTicketModal() {
  if (!isOnline() || !apiReady()) return toast(L('टिकट भेजने के लिए इंटरनेट चाहिए', 'Internet needed to raise a ticket'));
  modal('<h2>📨 ' + L('लॉगिन में दिक़्क़त – टिकट', 'Login problem – ticket') + '</h2>' +
    '<label>' + L('आपका नाम', 'Your name') + ' <span class="req">*</span></label><input id="ptN" maxlength="60">' +
    '<label>' + L('मोबाइल', 'Mobile') + ' <span class="req">*</span></label><input id="ptM" type="tel" inputmode="tel" maxlength="16">' +
    '<label>' + L('यूज़र आईडी (अगर पता हो)', 'User ID (if known)') + '</label><input id="ptU" maxlength="30" value="' + esc(($('#lUid') || {}).value || '') + '">' +
    '<label>' + L('दिक़्क़त', 'Problem') + '</label><select id="ptT">' + [['pw', 'पासवर्ड भूल गया|Forgot password'], ['lock', 'खाता लॉक है|Account locked'], ['noid', 'यूज़र आईडी नहीं मिली|No user ID'], ['other', 'अन्य|Other']].map(function (t) { return opt(t[0], LL(t[1]), 'pw'); }).join('') + '</select>' +
    '<label>' + L('विवरण', 'Details') + ' <span class="req">*</span></label><textarea id="ptX" maxlength="600"></textarea>' +
    '<div class="btns"><button class="btn ghost" id="mNo">' + L('रद्द करें', 'Cancel') + '</button><button class="btn" id="mOk">' + L('भेजें', 'Send') + '</button></div>', function (b) {
    $('#mNo', b).onclick = closeModal;
    $('#mOk', b).onclick = function () {
      var n = $('#ptN', b).value.trim(), m = cleanMobile($('#ptM', b).value), x = $('#ptX', b).value.trim();
      if (!n) return toast(L('नाम भरें', 'Enter name')); var me = mobileError(m, true); if (me) return toast(me);
      if (x.length < 10) return toast(L('कम से कम 10 अक्षर लिखें', 'Write at least 10 characters'));
      api('publicTicket', { name: n, mobile: m, uid: $('#ptU', b).value.trim(), topic: $('#ptT', b).selectedOptions[0].textContent, text: x, appVer: CFG.APP_VERSION }, 30000).then(function (r) {
        if (!r || !r.ok) throw new Error(r && r.error === 'cooldown' ? L('आज के 3 टिकट हो चुके – कल कोशिश करें', '3 tickets today already – try tomorrow') : L('नहीं भेजा जा सका', 'Could not send'));
        alertBox(L('टिकट दर्ज ✓', 'Ticket recorded ✓'), '<p>' + L('टोकन नंबर:', 'Token number:') + '</p><p style="font-size:1.4rem;font-weight:700">' + esc(r.token) + '</p><p class="small muted">' + L('Admin / VTP आपके मोबाइल पर संपर्क करेंगे।', 'Admin / VTP will contact you on your mobile.') + '</p>');
      }).catch(function (e) { toast(e.message || String(e), 4000); });
    };
  });
}
