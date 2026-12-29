/**
 * Kaushal Pragati · Admin.gs (v1.3) – put this file in the SAME Apps Script project as Code.gs (raw data sheet).
 * Rules (calculation logic), lists, curriculum master (separate Google Sheet), admin users, change log,
 * and the "bootstrap" call through which the VT app receives rules + curriculum.
 */

var CURRICULUM_SHEET_ID = '1QDldIZsKu7kq3iKLxSvJAZIlmQwXlpYM6fREHvoauAg';   // "KP Curriculum Master"
var ADMIN_ROLES = ['SuperAdmin', 'StateViewer', 'DistrictViewer', 'VTPViewer', 'Verifier', 'PMUViewer', 'VCViewer', 'HOSViewer'];

/* -------- every editable rule: key, default, type, min, max, group, Hindi label, description -------- */
var RULE_DEFS = [
  ['complete_tick_pct', 100, 'number', 0, 100, 'LO पूरा होना', 'LO पूरा: थ्योरी टॉपिक और प्रायोगिक गतिविधियाँ टिक (%)', 'v2.0.1: LO अपने-आप "पूरा" तभी जब सत्रों में इतने % टॉपिक व इतनी % गतिविधियाँ टिक हो चुकी हों (अलग-अलग)'],
  ['verify_hours_pct', 50, 'number', 0, 100, 'LO पूरा होना', 'LO पूरा: न्यूनतम घंटे (% निर्धारित)', 'LO "पूरा" तभी जब दर्ज घंटे निर्धारित घंटों के इतने % हों (टॉपिक-सूची न हो तो 100%)'],
  ['verify_practical_pct', 50, 'number', 0, 100, 'LO पूरा होना', 'LO पूरा: प्रैक्टिकल घंटे (निर्धारित प्रैक्टिकल का %)', 'प्रायोगिक LO में दर्ज प्रैक्टिकल घंटे कम से कम इतने % हों'],
  ['verify_photo_required', true, 'bool', '', '', 'LO पूरा होना', 'LO पूरा: प्रायोगिक LO में फ़ोटो सहित प्रायोगिक सत्र ज़रूरी', 'हाँ = प्रायोगिक LO के लिए फ़ोटो वाला प्रायोगिक/मिश्रित सत्र अनिवार्य'],
  ['credit_cap_pct', 80, 'number', 0, 100, 'LO पूरा होना', 'अधूरे LO का अधिकतम क्रेडिट (% निर्धारित)', 'LO पूरा होने तक उसे अधिकतम इतना क्रेडिट'],
  ['pace_green', 90, 'number', 0, 200, 'Pace व स्थिति', '🟢 समय पर: Pace ≥ %', ''],
  ['pace_amber', 70, 'number', 0, 200, 'Pace व स्थिति', '🟡 थोड़ा पीछे: Pace ≥ % (इससे कम 🔴)', ''],
  ['fast_pct', 130, 'number', 100, 500, 'Pace व स्थिति', '⬆ बहुत तेज़: कवरेज बनाम समय > %', ''],
  ['drag_pct', 150, 'number', 100, 500, 'Pace व स्थिति', '🐢 लंबा खिंचा LO: घंटे > % निर्धारित', ''],
  ['practical_share_warn', 35, 'number', 0, 100, 'Pace व स्थिति', 'प्रायोगिक हिस्सा चेतावनी: < %', ''],
  ['remedial_exposure_pct', 65, 'number', 0, 100, 'छात्र', 'उपचारात्मक: एक्सपोज़र < %', ''],
  ['remedial_consecutive', 3, 'number', 1, 20, 'छात्र', 'उपचारात्मक: लगातार छूटे LO ≥', ''],
  ['attendance_warn_pct', 50, 'number', 0, 100, 'छात्र', 'सत्र चेतावनी (W3): उपस्थिति < %', ''],
  ['age_tolerance', 2, 'number', 0, 10, 'छात्र', 'उम्र चेतावनी: कक्षा+5 से ± वर्ष', ''],
  ['backdate_days', 2, 'number', 0, 30, 'फॉर्म नियम', 'दैनिक सत्र: पिछली तारीख अधिकतम (दिन)', 'V1'],
  ['activity_backdate_days', 2, 'number', 0, 60, 'फॉर्म नियम', 'गतिविधि फॉर्म: पिछली तारीख अधिकतम (दिन)', ''],
  ['ojt_backdate_days', 90, 'number', 0, 365, 'फॉर्म नियम', 'OJT: आरंभ तिथि अधिकतम पीछे (दिन)', ''],
  ['late_hour', 18, 'number', 0, 23, 'फॉर्म नियम', 'देर से एंट्री (W7): इस घंटे के बाद', '24-घंटे घड़ी'],
  ['max_lo_per_session', 2, 'number', 1, 5, 'फॉर्म नियम', 'एक सत्र में अधिकतम LO', ''],
  ['w4_theory_streak', 3, 'number', 1, 20, 'फॉर्म नियम', 'W4: प्रायोगिक LO में लगातार सिर्फ़-थ्योरी सत्र', ''],
  ['checkin_gps_required', true, 'bool', '', '', 'फॉर्म नियम', 'Check-in में लोकेशन (GPS) अनिवार्य', 'हाँ = लोकेशन न मिले तो Check-in नहीं होगा (मदद संदेश दिखेगा)'],
  ['checkin_required', true, 'bool', '', '', 'फॉर्म नियम', 'आज का दैनिक सत्र Check-in के बाद ही', ''],
  ['practical_photo_required', true, 'bool', '', '', 'फॉर्म नियम', 'प्रायोगिक/मिश्रित सत्र में फ़ोटो अनिवार्य (V11)', ''],
  ['min_void_reason_chars', 5, 'number', 1, 100, 'फॉर्म नियम', 'Void कारण: न्यूनतम अक्षर', ''],
  ['field_visit_default', 3, 'number', 0, 20, 'गतिविधि', 'फ़ील्ड/एक्सपोज़र विज़िट आवश्यक (यदि पाठ्यक्रम में न हो)', ''],
  ['reminder_hours', 48, 'number', 1, 240, 'लॉगिन व सुरक्षा', 'अनुस्मारक: इतने घंटे बाद', ''],
  ['offline_login_days', 30, 'number', 1, 180, 'लॉगिन व सुरक्षा', 'बिना इंटरनेट लॉगिन: अधिकतम दिन', ''],
  ['pin_idle_min', 5, 'number', 1, 120, 'लॉगिन व सुरक्षा', 'PIN दोबारा: इतने मिनट बाद', ''],
  ['term_start_default', '04-01', 'text', '', '', 'सत्र', 'डिफ़ॉल्ट सत्र आरंभ (MM-DD)', ''],
  ['term_end_default', '02-28', 'text', '', '', 'सत्र', 'डिफ़ॉल्ट सत्र समाप्ति (MM-DD)', ''],
  ['exam_min_coverage', 80, 'number', 0, 100, 'गतिविधि', 'साल के अंत का आकलन: न्यूनतम पाठ्यक्रम कवरेज (%)', 'इससे कम कवरेज पर आकलन हुआ तो डैशबोर्ड पर फ़्लैग'],
  ['freeze_days', 30, 'number', 0, 365, 'सुरक्षा', 'इतने दिन लॉगिन न हो तो VT खाता रुक जाए (0 = बंद)', 'Admin "अनलॉक" से खुलेगा (C-10)'],
  ['feat_hop', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: Hands on Practice (HoP)', 'नहीं = + मेनू में नहीं दिखेगा (H-02)'],
  ['feat_visit', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: इंडस्ट्री विज़िट', ''],
  ['feat_guest', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: अतिथि व्याख्यान', ''],
  ['feat_event', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: शैक्षणिक आकलन / CCE', ''],
  ['feat_remedial', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: उपचारात्मक सूची', ''],
  ['feat_exit', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: Exit Survey (कक्षा 10/12)', ''],
  ['feat_books', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: पाठ्य-पुस्तक उपलब्धता', ''],
  ['feat_attendance_report', true, 'bool', '', '', 'फ़ीचर स्विच', 'VT ऐप: मासिक उपस्थिति रिपोर्ट', ''],
  ['flags_off', '', 'text', '', '', 'फ़्लैग स्विच', 'डैशबोर्ड में न दिखाने वाले फ़्लैग (कोड, कॉमा से)', 'जैसे: late, oddtime (E-04)'],
  ['gl_target_per_batch', 4, 'number', 0, 50, 'गतिविधि', 'हर बैच के लिए साल में अतिथि व्याख्यान का लक्ष्य', 'डैशबोर्ड में "लक्ष्य बनाम हुआ" (LD-13)'],
  ['noentry_hours', 48, 'number', 12, 240, 'अनुपालन', 'इतने घंटे से एंट्री नहीं तो VTP सूची में', 'डैशबोर्ड सूचियाँ (H-10)'],
  ['visit_gps_required', true, 'bool', '', '', 'गतिविधि', 'फ़ील्ड विज़िट फ़ोटो के साथ लोकेशन (GPS) अनिवार्य', ''],
  ['visit_near_km', 1, 'number', 0, 50, 'गतिविधि', 'विज़िट फ़ोटो स्कूल के इतने किमी के अंदर हो तो फ़्लैग', 'स्कूल की जगह = VT के check-in की औसत लोकेशन'],
  ['bulk_backdate_n', 5, 'number', 2, 100, 'डेटा गुणवत्ता', 'एक दिन में इतनी या ज़्यादा पुरानी तारीख की एंट्री = फ़्लैग', 'जिस दिन भेजी गई उससे 1 दिन से पुरानी तारीख'],
  ['checkin_from', '07:00', 'text', '', '', 'डेटा गुणवत्ता', 'Check-in का सामान्य समय – से (HH:MM)', 'इससे पहले Check-in = फ़्लैग'],
  ['checkin_to', '16:00', 'text', '', '', 'डेटा गुणवत्ता', 'Check-in का सामान्य समय – तक (HH:MM)', 'इसके बाद Check-in = फ़्लैग'],
  ['risk_projected_pct', 85, 'number', 0, 100, 'गति (Pace)', 'जोखिम: सत्र-अंत पर अनुमानित कवरेज इससे कम', 'मौजूदा रफ़्तार से सत्र के अंत तक का अनुमान'],
  ['lo_hours_review_hi', 150, 'number', 100, 500, 'पाठ्यक्रम', 'LO घंटे समीक्षा: निर्धारित से इतना % ज़्यादा = फ़्लैग', ''],
  ['lo_hours_review_lo', 50, 'number', 0, 100, 'पाठ्यक्रम', 'LO घंटे समीक्षा: निर्धारित से इतना % कम = फ़्लैग', ''],
  ['login_max_fail', 5, 'number', 3, 20, 'लॉगिन व सुरक्षा', 'लगातार गलत पासवर्ड पर खाता लॉक', ''],
  ['login_lock_min', 15, 'number', 1, 1440, 'लॉगिन व सुरक्षा', 'खाता लॉक रहने का समय (मिनट)', ''],
  ['vt_notice', '', 'text', '', '', 'सत्र', 'सभी VT के होम पर सूचना (खाली = कुछ नहीं)', 'जैसे: नया सत्र – मास्टर्स → छात्र → "छात्र कार्रवाई" से छात्रों को अगली कक्षा में भेजें'],
  ['admin_dormant_days', 30, 'number', 7, 365, 'लॉगिन व सुरक्षा', 'एडमिन/डैशबोर्ड खाता इतने दिन इस्तेमाल न हो तो निष्क्रिय', 'Super Admin पर लागू नहीं']
];
var LIST_DEFAULTS = {
  not_held_reasons: [['Holiday', 'अवकाश', 'Holiday'], ['Exam', 'परीक्षा', 'Exam'], ['VT leave', 'VT अवकाश पर', 'VT on leave'], ['VT other duty', 'VT अन्य ड्यूटी पर', 'VT on other duty'], ['No students', 'छात्र उपस्थित नहीं', 'No students'], ['Lab not available', 'लैब/कक्ष उपलब्ध नहीं', 'Lab not available'], ['Event', 'कार्यक्रम / समारोह', 'Function / event'], ['Half day', 'आधा दिन (कक्षा नहीं लगी)', 'Half day (class not held)'], ['Other', 'अन्य', 'Other']],
  lab_reasons: [['Not sanctioned', 'लैब स्वीकृत नहीं', 'Lab not sanctioned'], ['Equipment not received', 'उपकरण नहीं मिले', 'Equipment not received'], ['No room', 'कमरा उपलब्ध नहीं', 'No room available'], ['Under construction', 'लैब निर्माणाधीन', 'Lab under construction'], ['Other', 'अन्य (लिखें)', 'Other (write)']],
  org_types: [['Industry', 'उद्योग / फ़ैक्ट्री', 'Industry / factory'], ['Workshop', 'वर्कशॉप / सर्विस सेंटर', 'Workshop / service centre'], ['Retail', 'दुकान / शोरूम / मॉल', 'Shop / showroom / mall'], ['Office', 'कार्यालय / IT कंपनी', 'Office / IT company'], ['Hospital', 'अस्पताल / क्लिनिक', 'Hospital / clinic'], ['Hotel', 'होटल / रेस्टोरेंट', 'Hotel / restaurant'], ['Farm', 'खेत / डेयरी / कृषि इकाई', 'Farm / dairy / agri unit'], ['Govt', 'सरकारी संस्थान', 'Government institution'], ['Training', 'ITI / प्रशिक्षण संस्थान', 'ITI / training institute'], ['Other', 'अन्य', 'Other']],
  leave_reasons: [['Transfer', 'दूसरे स्कूल में ट्रांसफ़र', 'Transferred to another school'], ['Dropout', 'पढ़ाई छोड़ दी', 'Dropped out of school'], ['Subject change', 'VE विषय बदला', 'Changed VE subject'], ['Other', 'अन्य', 'Other']],
  transport: [['school', 'स्कूल वाहन', 'School vehicle'], ['hired', 'किराए का वाहन', 'Hired vehicle'], ['public', 'बस / सार्वजनिक', 'Bus / public'], ['industry', 'उद्योग का वाहन', 'Industry vehicle'], ['walk', 'पैदल', 'Walking'], ['own', 'अपना साधन', 'Own']],
  nonteach: [['ptm', 'अभिभावक बैठक (PTM)', 'Parent-teacher meeting'], ['homevisit', 'सामुदायिक / गृह-भेंट', 'Community / home visit'], ['instvisit', 'शैक्षणिक संस्थान भेंट', 'Visit to an educational institute'], ['hopcoord', 'HoP / उद्योग समन्वय', 'HoP / industry coordination'], ['event', 'कार्यक्रम / मेला', 'Event / fair'], ['admin', 'स्कूल का प्रशासनिक काम', 'School admin work'], ['training', 'VT प्रशिक्षण', 'VT training']],
  leave_types: [['casual', 'आकस्मिक अवकाश (CL)', 'Casual leave'], ['medical', 'चिकित्सा अवकाश', 'Medical leave'], ['earned', 'अर्जित अवकाश', 'Earned leave'], ['maternity', 'मातृत्व / पितृत्व', 'Maternity / paternity'], ['unpaid', 'बिना वेतन', 'Unpaid leave'], ['duty', 'ऑन-ड्यूटी (प्रशिक्षण/बैठक)', 'On duty (training/meeting)']],
  holidays: [],
  vtps: [],
  help_videos: []
};
var LIST_NAMES = { vtps: 'VTP (प्रशिक्षण प्रदाता) – VT सेटअप की ड्रॉप-डाउन', holidays: 'राज्य अवकाश कैलेंडर (कोड = तारीख YYYY-MM-DD)', transport: 'आने-जाने के साधन (विज़िट/HoP)', nonteach: 'गैर-शिक्षण काम (दिन का प्रकार)', leave_types: 'VT अवकाश के प्रकार', not_held_reasons: 'सत्र न होने के कारण', lab_reasons: 'VE लैब न होने के कारण', org_types: 'संस्था के प्रकार', leave_reasons: 'छात्र के स्कूल छोड़ने के कारण', help_videos: 'मदद वीडियो (हिंदी नाम = शीर्षक, English = लिंक; सक्रिय वाले ही दिखते हैं)' };
var ADMIN_TABS = {
  Admin_Users: ['UserID', 'Name', 'Mobile', 'Email', 'Role', 'Scope', 'Password (plain – auto cleared)', 'PassHash', 'Active (Yes/No)', 'Tokens', 'Last Login', 'Created', 'Failed Logins', 'Locked Until', 'Must Change PW'],
  Rules: ['Key', 'Value', 'Type', 'Min', 'Max', 'Group', 'Label', 'Description', 'Default', 'Updated', 'Updated By'],
  Lists: ['List', 'Code', 'Hindi', 'English', 'Active', 'Order', 'Updated', 'Updated By'],
  Change_Log: ['Time', 'User', 'Source', 'Area', 'Item', 'Field', 'Old Value', 'New Value']
};
var CUR_TABS = {
  JobRoles: ['Code', 'Job Role', 'Sector', 'QP Code', 'Curriculum Year', 'Classes', 'Active', 'Updated', 'Updated By'],
  LOs: ['LO_ID', 'Job Role Code', 'Class', 'Part', 'Unit No', 'Unit Name', 'LO No', 'Learning Outcome', 'LO Title (Hindi)', 'Planned Hrs', 'Theory Hrs', 'Practical Hrs', 'Has Practical', 'Theory Topics', 'Practical Activities', 'Active', 'Updated', 'Updated By'],
  Events: ['Event_ID', 'Job Role Code', 'Class', 'Part', 'Event', 'Planned Hrs', 'Max Marks', 'Required Per Year', 'Evidence In App', 'Active', 'Updated', 'Updated By'],
  Equipment: ['Key', 'Job Role Code', 'Item', 'Active', 'Updated', 'Updated By']
};

/* ============ setup (called from setupSheet) ============ */
function setupAdmin_() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(ADMIN_TABS).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name), h = ADMIN_TABS[name];
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#5B1E6B').setFontColor('#FFFFFF').setWrap(true);
    sh.setFrozenRows(1);
  });
  var au = ss.getSheetByName('Admin_Users'); au.hideColumns(8); au.hideColumns(10);
  if (au.getLastRow() < 2) au.appendRow(['kp_superadmin', 'Super Admin', '', '', 'SuperAdmin', 'ALL', '', '', 'Yes', '', '', new Date()]);
  var rs = ss.getSheetByName('Rules'), have = {};
  if (rs.getLastRow() > 1) rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues().forEach(function (r) { have[r[0]] = 1; });
  var add = RULE_DEFS.filter(function (d) { return !have[d[0]]; }).map(function (d) { return [d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[1], new Date(), 'setup']; });
  if (add.length) rs.getRange(rs.getLastRow() + 1, 1, add.length, 11).setValues(add);
  var ls = ss.getSheetByName('Lists'), haveL = {};
  if (ls.getLastRow() > 1) ls.getRange(2, 1, ls.getLastRow() - 1, 2).getValues().forEach(function (r) { haveL[r[0] + '|' + r[1]] = 1; });
  var addL = [];
  Object.keys(LIST_DEFAULTS).forEach(function (n) { LIST_DEFAULTS[n].forEach(function (x, i) { if (!haveL[n + '|' + x[0]]) addL.push([n, x[0], x[1], x[2], 'Yes', i + 1, new Date(), 'setup']); }); });
  if (addL.length) ls.getRange(ls.getLastRow() + 1, 1, addL.length, 8).setValues(addL);
  if (addL.length && PropertiesService.getScriptProperties().getProperty('RULES_VER')) PropertiesService.getScriptProperties().setProperty('RULES_VER', String(Date.now()));   // phones fetch the new list items
  // curriculum sheet: headers check + edit trigger (protects IDs, logs direct edits, bumps version)
  try {
    var cs = curSheet_();
    Object.keys(CUR_TABS).forEach(function (n) { if (!cs.getSheetByName(n)) { var s2 = cs.insertSheet(n); s2.getRange(1, 1, 1, CUR_TABS[n].length).setValues([CUR_TABS[n]]); } });
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'onCurriculumEdit'; });
    if (!has) ScriptApp.newTrigger('onCurriculumEdit').forSpreadsheet(curSheet_().getId()).onEdit().create();
  } catch (e) { Logger.log('Curriculum sheet not reachable: ' + e); }
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('RULES_VER')) p.setProperty('RULES_VER', String(Date.now()));
  if (!p.getProperty('CUR_VER')) p.setProperty('CUR_VER', String(Date.now()));
  hashAdminPasswords();
  setupSnapshot_();
  addTheoryEvents_();
}
/* v1.7: every class gets a "Theory exam (Part A + B)" assessment – the theory marks were missing from the curriculum events.
   Max marks: classes 9–10 = 40 (Part A 10 + Part B 30), classes 11–12 = 50 (Part A 10 + Part B 40) as in the PSSCIVE scheme.
   Job roles whose events already have a written test of 40+ marks (e.g. MEP-Q0211) are skipped. Change marks in the Admin app if UP Board differs. */
function addTheoryEvents_() {
  var p = PropertiesService.getScriptProperties(); if (p.getProperty('THEORY_EV_V17')) return;
  try {
    var cs = curSheet_(), sh = cs.getSheetByName('Events'), last = sh.getLastRow(); if (last < 2) return;
    var v = sh.getRange(2, 1, last - 1, 10).getValues(), have = {}, skip = {}, classes = {};
    v.forEach(function (r) { var k = r[1] + '|' + r[2]; classes[k] = 1; if (/^Theory/i.test(r[4])) have[k] = 1; if (/Written/i.test(r[4]) && Number(r[6]) >= 40) skip[k] = 1; });
    var add = Object.keys(classes).filter(function (k) { return !have[k] && !skip[k]; }).map(function (k) {
      var x = k.split('|'), c = Number(x[1]);
      return [x[0] + '-C' + c + '-EV-THEORY', x[0], c, 'B – Theory', 'Theory exam (Part A + B)', 3, c >= 11 ? 50 : 40, 1, 'Marks entry', 'Yes', new Date(), 'setup v1.7'];
    });
    if (add.length) { sh.getRange(last + 1, 1, add.length, 12).setValues(add); bump_('CUR_VER'); logChange_('setup', 'v1.7', 'Curriculum', 'Events', 'Theory exam', '', add.length + ' added'); }
    p.setProperty('THEORY_EV_V17', String(Date.now()));
  } catch (e) { Logger.log('Theory events not added: ' + e); }
}
function bump_(k) { var v = String(Date.now()); PropertiesService.getScriptProperties().setProperty(k, v); CacheService.getScriptCache().remove('cur_all'); return v; }
function ver_(k) { return PropertiesService.getScriptProperties().getProperty(k) || '0'; }
function logChange_(user, source, area, item, field, oldV, newV) {
  sheet_('Change_Log').appendRow([new Date(), user, source, area, item, field, String(oldV === undefined ? '' : oldV), String(newV === undefined ? '' : newV)]);
}

/* ============ direct edits in the curriculum sheet ============ */
function onCurriculumEdit(e) {
  var sh = e.range.getSheet(), name = sh.getName();
  if (!CUR_TABS[name] || e.range.getRow() < 2) return;
  var user = (e.user && e.user.getEmail && e.user.getEmail()) || 'Sheet';
  if (e.range.getColumn() === 1 && e.oldValue !== undefined && e.oldValue !== '' && e.range.getNumRows() === 1) {
    e.range.setValue(e.oldValue);   // IDs are locked
    logChange_(user, 'Sheet (reverted)', 'Curriculum', name, 'ID', e.value, e.oldValue + ' (ID बदला नहीं जा सकता)');
    return;
  }
  var h = CUR_TABS[name], c = e.range.getColumn(), rows = e.range.getNumRows();
  for (var i = 0; i < rows; i++) {
    var r = e.range.getRow() + i, id = sh.getRange(r, 1).getValue();
    logChange_(user, 'Sheet', 'Curriculum', name + ':' + id, rows === 1 && e.range.getNumColumns() === 1 ? h[c - 1] : 'multiple cells', rows === 1 ? e.oldValue : '', rows === 1 ? e.value : '(paste)');
    sh.getRange(r, h.indexOf('Updated') + 1, 1, 2).setValues([[new Date(), user]]);
  }
  bump_('CUR_VER');
}

/* ============ rules & lists ============ */
function getRules_() {
  var out = {}; RULE_DEFS.forEach(function (d) { out[d[0]] = d[1]; });
  var sh = sheet_('Rules'); if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
    if (!r[0]) return;
    out[r[0]] = r[2] === 'number' ? Number(r[1]) : r[2] === 'bool' ? (r[1] === true || String(r[1]).toLowerCase() === 'true' || r[1] === 'Yes') : String(r[1]);
  });
  return out;
}
function getLists_() {
  var out = {}, sh = sheet_('Lists');
  Object.keys(LIST_DEFAULTS).forEach(function (n) { out[n] = []; });
  if (!sh || sh.getLastRow() < 2) { Object.keys(LIST_DEFAULTS).forEach(function (n) { out[n] = LIST_DEFAULTS[n].map(function (x) { return { code: x[0], hi: x[1], en: x[2], active: true }; }); }); return out; }
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().sort(function (a, b) { return a[5] - b[5]; }).forEach(function (r) {
    if (!r[0]) return; (out[r[0]] = out[r[0]] || []).push({ code: String(r[1]), hi: String(r[2]), en: String(r[3]), active: r[4] !== 'No', order: r[5] });
  });
  return out;
}

/* ============ curriculum read (app JSON format) ============ */
function curSheet_() { var id = PropertiesService.getScriptProperties().getProperty('CUR_SHEET_ID') || CURRICULUM_SHEET_ID; return SpreadsheetApp.openById(id); }   // v2.0: set Script Property CUR_SHEET_ID to the new curriculum sheet
function readCurTab_(cs, name) {
  var sh = cs.getSheetByName(name); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, CUR_TABS[name].length).getValues();
  return v.filter(function (r) { return r[0] !== ''; });
}
function yes_(v) { return v === true || String(v).toLowerCase() === 'yes' || String(v).toLowerCase() === 'true'; }
function splitList_(v) { return String(v || '').split(' | ').map(function (x) { return x.trim(); }).filter(Boolean); }
function readCurriculum_() {
  var cs = curSheet_(), roles = {}, out = { jobroles: [], cur: {} };
  readCurTab_(cs, 'JobRoles').forEach(function (r) {
    var j = { code: String(r[0]), name: String(r[1]), sector: String(r[2]), qp: String(r[3]), year: String(r[4]), classes: String(r[5]).split(',').map(function (x) { return Number(x); }).filter(Boolean), active: r[6] !== 'No', los: 0 };
    roles[j.code] = j; out.jobroles.push(j); out.cur[j.code] = { code: j.code, name: j.name, los: [], events: [], equipment: [] };
  });
  readCurTab_(cs, 'LOs').forEach(function (r) {
    var c = out.cur[String(r[1])]; if (!c) return;
    var lo = { id: String(r[0]), c: Number(r[2]), p: String(r[3]), u: Number(r[4]), un: String(r[5]), n: Number(r[6]), s: String(r[7]), h: String(r[8] || ''), ph: Number(r[9]) || 0, th: Number(r[10]) || 0, prh: Number(r[11]) || 0, pr: yes_(r[12]), tt: splitList_(r[13]), pa: splitList_(r[14]), active: r[15] !== 'No' };
    c.los.push(lo); if (lo.active) roles[c.code].los++;
  });
  readCurTab_(cs, 'Events').forEach(function (r) {
    var c = out.cur[String(r[1])]; if (!c || r[9] === 'No') return;
    c.events.push({ id: String(r[0]), c: Number(r[2]), part: String(r[3]), name: String(r[4]), hrs: Number(r[5]) || 0, max: Number(r[6]) || 0, req: Number(r[7]) || 0, ev: String(r[8]) });
  });
  readCurTab_(cs, 'Equipment').forEach(function (r) { var c = out.cur[String(r[1])]; if (c && r[3] !== 'No') c.equipment.push(String(r[2])); });
  out.version = ver_('CUR_VER');
  return out;
}

/* ============ VT app: rules + lists + curriculum in one call ============ */
function bootstrap_(u, req) {
  var out = { ok: true, rulesVer: ver_('RULES_VER'), curVer: ver_('CUR_VER') };
  if (String(req.rulesVer) !== out.rulesVer) { out.rules = getRules_(); out.lists = getLists_(); }
  if (String(req.curVer) !== out.curVer || req.force) {
    // v2.0 H-06: 157 job roles / ~13k LOs – serve from the script cache (per job role) and read the sheet only on a miss
    var cc = CacheService.getScriptCache(), v = out.curVer, codes = req.codes || [], keys = ['jr_' + v].concat(codes.map(function (k) { return 'cur_' + v + '_' + k; }));
    var hit = cc.getAll(keys), allHit = !!hit['jr_' + v] && codes.every(function (k) { return hit['cur_' + v + '_' + k]; });
    if (allHit) { out.jobroles = JSON.parse(hit['jr_' + v]); out.cur = {}; codes.forEach(function (k) { out.cur[k] = JSON.parse(hit['cur_' + v + '_' + k]); }); return out; }
    var c = readCurriculum_(); out.jobroles = c.jobroles; out.cur = {};
    codes.forEach(function (code) { if (c.cur[code]) out.cur[code] = c.cur[code]; });
    try {
      var put = {}, jr = JSON.stringify(c.jobroles); if (jr.length < 95000) put['jr_' + v] = jr;
      Object.keys(c.cur).forEach(function (k) { var t = JSON.stringify(c.cur[k]); if (t.length < 95000) put['cur_' + v + '_' + k] = t; });
      var ks = Object.keys(put); for (var i = 0; i < ks.length; i += 30) { var part = {}; ks.slice(i, i + 30).forEach(function (k) { part[k] = put[k]; }); cc.putAll(part, 21600); }
    } catch (e) {}
  }
  return out;
}

/* ============ admin auth ============ */
function hashAdminPasswords() {
  var sh = sheet_('Admin_Users'), last = sh.getLastRow(); if (last < 2) return;
  var v = sh.getRange(2, 1, last - 1, 12).getValues();
  v.forEach(function (r, i) { if (r[0] && r[6]) { sh.getRange(i + 2, 7).setValue(''); sh.getRange(i + 2, 8).setValue(hash_('admin:' + r[0], String(r[6]))); if (sh.getMaxColumns() >= 15) sh.getRange(i + 2, 15).setValue('Yes'); } });
}
function findAdmin_(uid) {
  var sh = sheet_('Admin_Users'), last = sh.getLastRow(); if (last < 2) return null;
  var v = sh.getRange(2, 1, last - 1, Math.min(15, sh.getMaxColumns())).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim().toLowerCase() === String(uid || '').trim().toLowerCase())
    return { row: i + 2, uid: String(v[i][0]).trim(), name: v[i][1], role: String(v[i][4]), scope: String(v[i][5]), plain: String(v[i][6]), hash: v[i][7], active: String(v[i][8] || 'Yes'), tokens: String(v[i][9] || ''), sh: sh,
      lastLogin: s_ts_(v[i][10]), created: s_ts_(v[i][11]), fails: Number(v[i][12]) || 0, lockUntil: s_ts_(v[i][13]), must: /^yes$/i.test(String(v[i][14] || '')) };
  return null;
}
function adminLogin_(req) {
  var app = req.app === 'dash' ? 'Dashboard' : 'Admin app';
  var a = findAdmin_(req.uid); if (!a) { loginLog_(app, req.uid, '', 'wrong', 'unknown id'); return { ok: false, error: 'wrong' }; }
  if (/^no$/i.test(a.active)) { loginLog_(app, a.uid, a.role, 'inactive'); return { ok: false, error: 'inactive' }; }
  if (a.lockUntil > Date.now()) { loginLog_(app, a.uid, a.role, 'locked'); return { ok: false, error: 'locked', minutes: Math.ceil((a.lockUntil - Date.now()) / 60000) }; }
  var pw = String(req.pw || ''), good = a.hash ? a.hash === hash_('admin:' + a.uid, pw) : (a.plain !== '' && a.plain === pw);
  if (!good) { var f = loginFail_(a.sh, a.row, a.fails, [13, 14]); loginLog_(app, a.uid, a.role, f.error); return f; }
  // v1.7: accounts not used for N days are switched off (not Super Admin)
  var dd = secRule_('admin_dormant_days', 30), lastUse = a.lastLogin || a.created;
  if (a.role !== 'SuperAdmin' && lastUse && Date.now() - lastUse > dd * 864e5) {
    a.sh.getRange(a.row, 9).setValue('No'); a.sh.getRange(a.row, 10).setValue('');
    logChange_('system', 'v1.7', 'Users', 'admin:' + a.uid, 'Active', 'Yes', 'No (unused ' + dd + '+ days)'); loginLog_(app, a.uid, a.role, 'dormant', 'deactivated');
    return { ok: false, error: 'dormant', days: dd };
  }
  if (!a.hash) { a.sh.getRange(a.row, 7).setValue(''); a.sh.getRange(a.row, 8).setValue(hash_('admin:' + a.uid, pw)); a.must = true; if (a.sh.getMaxColumns() >= 15) a.sh.getRange(a.row, 15).setValue('Yes'); }
  var token = Utilities.getUuid() + '.' + (Date.now() + 12 * 3600e3);   // admin sessions: 12 hours
  var list = (a.tokens ? a.tokens.split(',') : []).filter(validToken_); list.push(token); list = list.slice(-5);
  a.sh.getRange(a.row, 10).setValue(list.join(',')); a.sh.getRange(a.row, 11).setValue(new Date());
  if (a.fails || a.lockUntil) a.sh.getRange(a.row, 13, 1, 2).setValues([[0, '']]);
  loginLog_(app, a.uid, a.role, 'ok', a.must ? 'must change password' : '');
  return { ok: true, token: token, mustChange: a.must, user: { uid: a.uid, name: a.name, role: a.role, scope: a.scope } };
}
function adminAuth_(req) {
  var a = findAdmin_(req.auid); if (!a || /^no$/i.test(a.active) || !req.atoken) return null;
  if ((a.tokens ? a.tokens.split(',') : []).indexOf(req.atoken) < 0 || !validToken_(req.atoken)) return null;
  return a;
}

/* ============ admin API ============ */
function adminHandle_(req) {
  if (req.action === 'adminLogin') return adminLogin_(req);
  var a = adminAuth_(req); if (!a) return { ok: false, error: 'auth' };
  var super_ = a.role === 'SuperAdmin', act = req.action;
  if (act.indexOf('dash') === 0) return dashHandle_(a, req);
  if (act.indexOf('ver') === 0) return verHandle_(a, req);   // v1.9 B1: field verification (all roles, own scope)
  if (act === 'adminMe') return { ok: true, user: { uid: a.uid, name: a.name, role: a.role, scope: a.scope }, rulesVer: ver_('RULES_VER'), curVer: ver_('CUR_VER'), curSheet: 'https://docs.google.com/spreadsheets/d/' + curSheet_().getId() };
  if (act === 'adminChangePassword') {
    if (a.hash !== hash_('admin:' + a.uid, String(req.oldPw || ''))) return { ok: false, error: 'wrong' };
    var np = String(req.newPw || '');
    if (np.length < 8) return { ok: false, error: 'short' };
    if (!/\d/.test(np) || !/[A-Za-z]/.test(np) || np === String(req.oldPw) || np.toLowerCase() === a.uid.toLowerCase()) return { ok: false, error: 'weak' };
    a.sh.getRange(a.row, 8).setValue(hash_('admin:' + a.uid, np)); if (a.sh.getMaxColumns() >= 15) a.sh.getRange(a.row, 15).setValue('');
    a.sh.getRange(a.row, 10).setValue(req.atoken);   // other sessions end
    logChange_(a.uid, 'Admin App', 'Users', a.uid, 'password', '', '(changed)'); loginLog_('Admin', a.uid, a.role, 'password changed'); return { ok: true };
  }
  if (a.role === 'VTPViewer' && /^admin(Users|SaveUser|Unlock|VtLogoutAll|BulkUsers)$/.test(act)) return vtpAct_(a, req);   // v1.8 E3
  if (!super_) return { ok: false, error: 'forbidden' };
  if (/^admin(DeptUpload|DeptInfo|MapReqs|MapReqAct|MasterUpload)$/.test(act)) return adminDept_(a, req);   // v2.0
  if (act === 'adminBulkUsers') return bulkUsers_(a, req);
  if (act === 'adminHealth') return healthV2_(health_());
  if (/^adminTest(Archive|Batches|Restore)$/.test(act)) return adminV2_(a, req);   // v2.0 C-11 / G-10
  if (act === 'adminSessionInfo') return sessionInfo_();
  if (act === 'adminArchive') return archive_(a, req);
  if (act === 'adminCurVersions') return curVersions_();
  if (act === 'adminCurVersionSave') return curVersionSave_(a, String(req.note || ''), String(req.from || ''));
  if (act === 'adminCurRestore') return curRestore_(a, req);
  if (act === 'adminGetRules') return { ok: true, defs: RULE_DEFS, values: getRules_(), version: ver_('RULES_VER') };
  if (act === 'adminPreviewRules') return { ok: true, before: calcSummary_(getRules_()), after: calcSummary_(Object.assign(getRules_(), req.values || {})) };
  if (act === 'adminSaveRules') {
    var sh = sheet_('Rules'), v = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues(), changed = 0, badKeys = [];
    Object.keys(req.values || {}).forEach(function (k) {
      var d = RULE_DEFS.filter(function (x) { return x[0] === k; })[0]; if (!d) { badKeys.push(k); return; }
      if (d[2] === 'number') { var x = Number(req.values[k]); if (String(req.values[k]) === '' || isNaN(x) || (d[3] !== '' && x < d[3]) || (d[4] !== '' && x > d[4])) badKeys.push(d[6] + ' (' + d[3] + '–' + d[4] + ')'); }
    });
    if (badKeys.length) return { ok: false, error: 'range', message: 'सीमा से बाहर: ' + badKeys.join(', ') };
    v.forEach(function (r, i) {
      if (!(r[0] in (req.values || {}))) return;
      var nv = req.values[r[0]], def = RULE_DEFS.filter(function (d) { return d[0] === r[0]; })[0];
      if (def && def[2] === 'number') { nv = Number(nv); if (isNaN(nv) || (def[3] !== '' && nv < def[3]) || (def[4] !== '' && nv > def[4])) return; }
      if (String(nv) === String(r[1])) return;
      sh.getRange(i + 2, 2).setValue(nv); sh.getRange(i + 2, 10, 1, 2).setValues([[new Date(), a.uid]]);
      logChange_(a.uid, 'Admin App', 'Rules', r[0], 'Value', r[1], nv); changed++;
    });
    // v2.0.1: a rule added in a new version (e.g. complete_tick_pct) may not have a row yet – add it
    var have = {}; v.forEach(function (r) { have[r[0]] = 1; });
    Object.keys(req.values || {}).forEach(function (k) {
      var d = RULE_DEFS.filter(function (x) { return x[0] === k; })[0]; if (!d || have[k]) return;
      var nv = d[2] === 'number' ? Number(req.values[k]) : d[2] === 'bool' ? (req.values[k] === true || String(req.values[k]) === 'true') : req.values[k];
      sh.appendRow([d[0], nv, d[2], d[3], d[4], d[5], d[6], d[7], d[1], new Date(), a.uid]); logChange_(a.uid, 'Admin App', 'Rules', k, 'Value', '', nv); changed++;
    });
    return { ok: true, changed: changed, version: changed ? bump_('RULES_VER') : ver_('RULES_VER') };
  }
  if (act === 'adminGetLists') return { ok: true, lists: getLists_(), names: LIST_NAMES };
  if (act === 'adminSaveList') {
    var ls = sheet_('Lists'), name = req.list; if (!LIST_NAMES[name]) return { ok: false, error: 'list' };
    var all = ls.getLastRow() > 1 ? ls.getRange(2, 1, ls.getLastRow() - 1, 8).getValues() : [], idx = {};
    all.forEach(function (r, i) { if (r[0] === name) idx[r[1]] = i + 2; });
    (req.items || []).forEach(function (it, k) {
      var code = String(it.code || '').trim(); if (!code || !it.hi) return;
      var row = [name, code, it.hi, it.en || it.hi, it.active === false ? 'No' : 'Yes', k + 1, new Date(), a.uid];
      if (idx[code]) {
        var old = ls.getRange(idx[code], 1, 1, 6).getValues()[0];
        if (old[2] !== row[2] || old[3] !== row[3] || old[4] !== row[4] || old[5] !== row[5]) { ls.getRange(idx[code], 1, 1, 8).setValues([row]); logChange_(a.uid, 'Admin App', 'Lists', name + ':' + code, 'item', old.slice(2, 5).join(' / '), row.slice(2, 5).join(' / ')); }
      } else { ls.appendRow(row); logChange_(a.uid, 'Admin App', 'Lists', name + ':' + code, 'added', '', it.hi); }
    });
    return { ok: true, version: bump_('RULES_VER') };
  }
  if (act === 'adminCurRoles') { var c = readCurriculum_(); return { ok: true, jobroles: c.jobroles, version: c.version, sheet: 'https://docs.google.com/spreadsheets/d/' + curSheet_().getId() }; }
  if (act === 'adminCurRole') { var c2 = readCurriculum_(); return { ok: true, cur: c2.cur[req.code] || null, role: c2.jobroles.filter(function (j) { return j.code === req.code; })[0] || null, version: c2.version }; }
  if (act === 'adminCurSave') return curSave_(a, req);
  if (act === 'adminUsers') return listUsers_();
  if (act === 'adminSaveUser') return saveUser_(a, req);
  if (act === 'adminLog') {
    var lg = sheet_('Change_Log'), n = lg.getLastRow() - 1; if (n < 1) return { ok: true, rows: [] };
    var take = Math.min(n, Number(req.limit) || 300);
    return { ok: true, rows: lg.getRange(lg.getLastRow() - take + 1, 1, take, 8).getValues().reverse().map(function (r) { r[0] = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : r[0]; return r; }) };
  }
  if (act === 'adminOverview') return overview_();
  if (act === 'adminLoginLog') {
    var ll = sheet_('Login_Log'), n2 = ll ? ll.getLastRow() - 1 : 0; if (n2 < 1) return { ok: true, rows: [] };
    var take2 = Math.min(n2, Number(req.limit) || 500);
    return { ok: true, rows: ll.getRange(ll.getLastRow() - take2 + 1, 1, take2, 6).getValues().reverse().map(function (r) { r[0] = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : r[0]; return r; }) };
  }
  if (act === 'adminVtLogoutAll') {   // lost / shared phone: every device of this VT must log in again (data on phones is kept)
    var vu = findUser_(req.uid2); if (!vu) return { ok: false, error: 'uid' };
    vu.sh.getRange(vu.row, 7).setValue(''); vu.sh.getRange(vu.row, 13).setValue(new Date());
    logChange_(a.uid, 'Admin App', 'Users', 'vt:' + vu.uid, 'logout all devices', '', new Date()); loginLog_('Admin app', vu.uid, 'VT', 'logged out from all devices', 'by ' + a.uid);
    return { ok: true };
  }
  if (act === 'adminUnlock') {
    if (req.kind === 'admin') { var au = findAdmin_(req.uid2); if (!au) return { ok: false, error: 'uid' }; au.sh.getRange(au.row, 13, 1, 2).setValues([[0, '']]); }
    else { var uu = findUser_(req.uid2); if (!uu) return { ok: false, error: 'uid' }; uu.sh.getRange(uu.row, 11, 1, 2).setValues([[0, '']]); uu.sh.getRange(uu.row, 8).setValue(new Date()); }   // v2.0: also lifts the 30-day freeze
    logChange_(a.uid, 'Admin App', 'Users', req.kind + ':' + req.uid2, 'unlock', '', ''); return { ok: true };
  }
  return { ok: false, error: 'unknown_action' };
}

/* curriculum edit from the Admin app – writes straight into the curriculum sheet */
function curSave_(a, req) {
  // v1.8 E4: before the first curriculum change of a day the whole curriculum is saved as a version (can be restored)
  var pp = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  if (pp.getProperty('CURV_DAY') !== day) { try { curVersionSave_(a, 'अपने-आप – बदलाव से पहले (auto, before edit)', ''); } catch (e) {} pp.setProperty('CURV_DAY', day); }
  var kind = req.kind, row = req.row || {}, cs = curSheet_();
  var tab = { role: 'JobRoles', lo: 'LOs', event: 'Events', equipment: 'Equipment' }[kind]; if (!tab) return { ok: false, error: 'kind' };
  var sh = cs.getSheetByName(tab), h = CUR_TABS[tab], last = sh.getLastRow(), ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var vals;
  if (kind === 'role') vals = [row.code, row.name, row.sector, row.qp, row.year, (row.classes || []).join(','), row.active === false ? 'No' : 'Yes'];
  else if (kind === 'lo') {
    if (!row.id) { // new LO: ID built once and then locked
      var base = row.jr + '-C' + row.c + '-' + row.p + '-U' + row.u + '-LO' + row.n, id = base, k = 2;
      while (ids.indexOf(id) >= 0) id = base + '-' + (k++);
      row.id = id;
    }
    vals = [row.id, row.jr, row.c, row.p, row.u, row.un, row.n, row.s, row.h || '', row.ph, row.th, row.prh, row.pr ? 'Yes' : 'No', (row.tt || []).join(' | '), (row.pa || []).join(' | '), row.active === false ? 'No' : 'Yes'];
  } else if (kind === 'event') {
    if (!row.id) { var b2 = row.jr + '-C' + row.c + '-EV-' + String(row.name).replace(/[^A-Za-z0-9]/g, '').slice(0, 12), id2 = b2, k2 = 2; while (ids.indexOf(id2) >= 0) id2 = b2 + '-' + (k2++); row.id = id2; }
    vals = [row.id, row.jr, row.c, row.part, row.name, row.hrs, row.max, row.req, row.ev, row.active === false ? 'No' : 'Yes'];
  } else {
    row.id = row.id || (row.jr + '|' + row.item);
    vals = [row.id, row.jr, row.item, row.active === false ? 'No' : 'Yes'];
  }
  if (kind === 'role' && !vals[0]) return { ok: false, error: 'code' };
  var at = ids.indexOf(String(vals[0]));
  if (at >= 0) {
    var old = sh.getRange(at + 2, 1, 1, vals.length).getValues()[0];
    vals.forEach(function (v, i) { if (String(old[i]) !== String(v)) logChange_(a.uid, 'Admin App', 'Curriculum', tab + ':' + vals[0], h[i], old[i], v); });
    sh.getRange(at + 2, 1, 1, vals.length).setValues([vals]);
    sh.getRange(at + 2, h.indexOf('Updated') + 1, 1, 2).setValues([[new Date(), a.uid]]);
  } else {
    sh.getRange(last + 1, 1, 1, h.length).setValues([vals.concat([new Date(), a.uid])]);
    logChange_(a.uid, 'Admin App', 'Curriculum', tab + ':' + vals[0], 'added', '', kind === 'lo' ? row.s : (row.name || row.item));
  }
  return { ok: true, id: vals[0], version: bump_('CUR_VER') };
}

function listUsers_() {
  var au = sheet_('Admin_Users'), u = sheet_('Users'), admins = [], vts = [];
  var dd = secRule_('admin_dormant_days', 30), now = Date.now();
  function f_(d) { return d ? Utilities.formatDate(new Date(d), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : ''; }
  if (au.getLastRow() > 1) au.getRange(2, 1, au.getLastRow() - 1, Math.min(15, au.getMaxColumns())).getValues().forEach(function (r) { if (!r[0]) return; var lu = s_ts_(r[10]) || s_ts_(r[11]);
    admins.push({ uid: r[0], name: r[1], mobile: String(r[2]), email: r[3], role: r[4], scope: r[5], active: r[8] !== 'No', lastLogin: f_(r[10]), locked: s_ts_(r[13]) > now, must: /^yes$/i.test(String(r[14] || '')), idleDays: lu ? Math.floor((now - lu) / 864e5) : null, dormantDays: dd }); });
  var PI = TABS.Users.indexOf('UDISE');
  if (u.getLastRow() > 1) u.getRange(2, 1, u.getLastRow() - 1, Math.min(TABS.Users.length, u.getMaxColumns())).getValues().forEach(function (r) { if (r[0]) vts.push({ udise: String(r[PI] || '').replace(/^'/, ''), vtp: r[PI + 1] || '', vc: r[PI + 2] || '', sector: r[PI + 3] || '', jobRoles: r[PI + 4] || '', district: r[PI + 5] || '', block: r[PI + 6] || '', uid: r[0], name: r[1], mobile: String(r[2]), active: r[5] !== 'No', pending: !!r[3], lastLogin: f_(r[7]), must: /^yes$/i.test(String(r[9] || '')), locked: s_ts_(r[11]) > now, devices: String(r[6] || '').split(',').filter(validToken_).length, revokedAt: f_(r[12]) }); });
  return { ok: true, admins: admins, vts: vts, roles: ADMIN_ROLES };
}
function saveUser_(a, req) {
  var r = req.row || {}, uid = String(r.uid || '').trim();
  if (!uid || uid.indexOf('-') >= 0 || uid.length < 3) return { ok: false, error: 'uid' };
  if (req.kind === 'admin') {
    if (ADMIN_ROLES.indexOf(r.role) < 0) return { ok: false, error: 'role' };
    var ex = findAdmin_(uid), sh = sheet_('Admin_Users');
    if (ex && ex.uid === a.uid && (r.role !== 'SuperAdmin' || r.active === false)) return { ok: false, error: 'self' };
    var vals = [uid, r.name || '', "'" + (r.mobile || ''), r.email || '', r.role, r.scope || (r.role === 'SuperAdmin' || r.role === 'StateViewer' ? 'ALL' : ''), '', ex ? ex.hash : '', r.active === false ? 'No' : 'Yes'];
    if (req.newPassword) { if (String(req.newPassword).length < 8) return { ok: false, error: 'short' }; vals[7] = hash_('admin:' + uid, String(req.newPassword)); }
    if (!ex && !req.newPassword) return { ok: false, error: 'password' };
    if (ex) { sh.getRange(ex.row, 1, 1, 9).setValues([vals]); if (req.newPassword || r.active === false) sh.getRange(ex.row, 10).setValue(''); if (req.newPassword) sh.getRange(ex.row, 13, 1, 3).setValues([[0, '', ex.uid === a.uid ? '' : 'Yes']]); if (r.active !== false && /^no$/i.test(ex.active)) sh.getRange(ex.row, 11).setValue(new Date()); }
    else sh.appendRow(vals.concat(['', '', new Date(), 0, '', 'Yes']));
    logChange_(a.uid, 'Admin App', 'Users', 'admin:' + uid, ex ? 'updated' : 'added', '', r.role + ' · ' + vals[5] + (req.newPassword ? ' · password set' : '') + (r.active === false ? ' · inactive' : ''));
    return { ok: true };
  }
  var u = findUser_(uid), us = sheet_('Users');
  var v2 = [uid, r.name || '', "'" + (r.mobile || ''), '', u ? u.hash : '', r.active === false ? 'No' : 'Yes'];
  if (req.newPassword) { if (String(req.newPassword).length < 6) return { ok: false, error: 'short' }; v2[4] = hash_(uid, String(req.newPassword)); }
  if (!u && !req.newPassword) return { ok: false, error: 'password' };
  if (u) { us.getRange(u.row, 1, 1, 6).setValues([v2]); if (req.newPassword || r.active === false) us.getRange(u.row, 7).setValue(''); if (req.newPassword) us.getRange(u.row, 10, 1, 3).setValues([['Yes', 0, '']]); }
  else us.appendRow(v2.concat(['', '', new Date(), 'Yes', 0, '', '', a.uid]));
  writePreset_(uid, r);   // v2.0 A2-01
  logChange_(a.uid, 'Admin App', 'Users', 'vt:' + uid, u ? 'updated' : 'added', '', (req.newPassword ? 'password reset' : '') + (r.active === false ? ' inactive' : ''));
  return { ok: true };
}
/* v2.0: school / VTP / VC / sector / job roles that the Admin sets for a VT */
function writePreset_(uid, r) {
  if (!('udise' in r) && !('vtp' in r) && !('jobRoles' in r)) return;
  var u = findUser_(uid); if (!u) return;
  var i = TABS.Users.indexOf('UDISE') + 1, need = i + 6;
  if (u.sh.getMaxColumns() < need) u.sh.insertColumnsAfter(u.sh.getMaxColumns(), need - u.sh.getMaxColumns());
  var jr = Array.isArray(r.jobRoles) ? r.jobRoles.join(', ') : String(r.jobRoles || '');
  u.sh.getRange(u.row, i, 1, 7).setValues([[r.udise ? "'" + normUdise_(r.udise) : '', r.vtp || '', r.vc || '', r.sector || '', jr, r.district || '', r.block || '']]);
}
function overview_() {
  function n(t) { var s = sheet_(t); return s ? Math.max(0, s.getLastRow() - 1) : 0; }
  var log = sheet_('Sync_Log'), lastSync = log.getLastRow() > 1 ? log.getRange(log.getLastRow(), 1).getValue() : '';
  return { ok: true, counts: { vts: n('Users'), profiles: n('VT_Profile'), sections: n('Sections'), students: n('Students'), sessions: n('Sessions'), activities: n('Activities'), checkins: n('Checkins'), orgs: n('Organisations'), experts: n('Experts') },
    lastSync: lastSync ? Utilities.formatDate(new Date(lastSync), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : '', rulesVer: ver_('RULES_VER'), curVer: ver_('CUR_VER') };
}


/* ======================= v1.8 – E1 bulk users · E2 new session · E3 VTP rights · E4 curriculum versions · E5 system health ======================= */
function randPw_() { var c = 'abcdefghjkmnpqrstuvwxyz', d = '23456789', o = ''; for (var i = 0; i < 6; i++) o += c.charAt(Math.floor(Math.random() * c.length)); return o.charAt(0).toUpperCase() + o.slice(1) + d.charAt(Math.floor(Math.random() * d.length)) + d.charAt(Math.floor(Math.random() * d.length)); }
/* VTP viewer: may reset / unlock / log out / create VTs of its own VTP only */
function vtpVts_(a) {
  var out = {}, us = sheet_('Users'), n = us.getLastRow() - 1; if (n < 1) return out;
  var v = us.getRange(2, 1, n, Math.min(14, us.getMaxColumns())).getValues();
  v.forEach(function (r) { var uid = String(r[0]); if (!uid) return; var p = profileOf_(uid); if ((p && String(p.vtp || '').trim() === String(a.scope || '').trim()) || String(r[13] || '') === a.uid) out[uid.toLowerCase()] = 1; });
  return out;
}
function vtpAct_(a, req) {
  var mine = vtpVts_(a), act = req.action, uid2 = String(req.uid2 || (req.row && req.row.uid) || '').toLowerCase();
  if (act === 'adminUsers') { var L = listUsers_(); return { ok: true, admins: [], vts: L.vts.filter(function (v) { return mine[String(v.uid).toLowerCase()]; }), roles: [], vtp: true }; }
  if (act === 'adminBulkUsers') return bulkUsers_(a, { vts: req.vts || [], admins: [] });
  if (act === 'adminSaveUser') { if (req.kind === 'admin') return { ok: false, error: 'forbidden' }; if (findUser_(uid2) && !mine[uid2]) return { ok: false, error: 'forbidden' }; return saveUser_(a, req); }
  if (!mine[uid2]) return { ok: false, error: 'forbidden' };
  if (act === 'adminUnlock') { req.kind = 'vt'; }
  return adminHandleVt_(a, req);
}
function adminHandleVt_(a, req) {
  if (req.action === 'adminVtLogoutAll') { var vu = findUser_(req.uid2); if (!vu) return { ok: false, error: 'uid' }; vu.sh.getRange(vu.row, 7).setValue(''); vu.sh.getRange(vu.row, 13).setValue(new Date()); logChange_(a.uid, 'Admin App', 'Users', 'vt:' + vu.uid, 'logout all devices', '', new Date()); loginLog_('Admin app', vu.uid, 'VT', 'logged out from all devices', 'by ' + a.uid); return { ok: true }; }
  if (req.action === 'adminUnlock') { var uu = findUser_(req.uid2); if (!uu) return { ok: false, error: 'uid' }; uu.sh.getRange(uu.row, 11, 1, 2).setValues([[0, '']]); logChange_(a.uid, 'Admin App', 'Users', 'vt:' + req.uid2, 'unlock', '', ''); return { ok: true }; }
  return { ok: false, error: 'unknown_action' };
}
/* E1: many users at once (from the Excel template). Blank password = a random one; every new user must change it at first login */
function bulkUsers_(a, req) {
  var res = [], seen = {};
  function bad(kind, uid, msg) { res.push({ kind: kind, uid: uid, ok: false, msg: msg }); }
  (req.vts || []).forEach(function (r) {
    var uid = String(r.uid || '').trim(), mob = String(r.mobile || '').replace(/\D/g, '');
    if (!uid || uid.indexOf('-') >= 0 || uid.length < 3) return bad('vt', uid, 'User ID गलत (3+ अक्षर, "-" नहीं)');
    if (seen[uid.toLowerCase()]) return bad('vt', uid, 'फ़ाइल में दोहराव'); seen[uid.toLowerCase()] = 1;
    if (findUser_(uid)) return bad('vt', uid, 'पहले से मौजूद – छोड़ा');
    if (!String(r.name || '').trim()) return bad('vt', uid, 'नाम नहीं');
    if (mob && !/^[6-9]\d{9}$/.test(mob)) return bad('vt', uid, 'मोबाइल गलत');
    var pw = String(r.password || '').trim() || randPw_(); if (pw.length < 6) return bad('vt', uid, 'पासवर्ड 6+ अक्षर');
    sheet_('Users').appendRow([uid, String(r.name).trim(), mob ? "'" + mob : '', '', hash_(uid, pw), 'Yes', '', '', new Date(), 'Yes', 0, '', '', a.uid]);
    writePreset_(uid, r);
    res.push({ kind: 'vt', uid: uid, ok: true, password: pw, name: r.name });
  });
  (req.admins || []).forEach(function (r) {
    var uid = String(r.uid || '').trim();
    if (!uid || uid.indexOf('-') >= 0 || uid.length < 3) return bad('admin', uid, 'User ID गलत');
    if (seen['a:' + uid.toLowerCase()]) return bad('admin', uid, 'फ़ाइल में दोहराव'); seen['a:' + uid.toLowerCase()] = 1;
    if (findAdmin_(uid)) return bad('admin', uid, 'पहले से मौजूद – छोड़ा');
    if (ADMIN_ROLES.indexOf(r.role) < 0 || r.role === 'SuperAdmin') return bad('admin', uid, 'भूमिका गलत (StateViewer / DistrictViewer / VTPViewer / Verifier)');
    if (r.role !== 'StateViewer' && !String(r.scope || '').trim()) return bad('admin', uid, 'दायरा (ज़िला / VTP) नहीं');
    var pw = String(r.password || '').trim() || randPw_() + 'x'; if (pw.length < 8) return bad('admin', uid, 'पासवर्ड 8+ अक्षर');
    sheet_('Admin_Users').appendRow([uid, String(r.name || '').trim(), r.mobile ? "'" + r.mobile : '', r.email || '', r.role, r.role === 'StateViewer' ? 'ALL' : String(r.scope).trim(), '', hash_('admin:' + uid, pw), 'Yes', '', '', new Date(), 0, '', 'Yes']);
    res.push({ kind: 'admin', uid: uid, ok: true, password: pw, name: r.name });
  });
  logChange_(a.uid, 'Admin App', 'Users', 'bulk', 'added', '', res.filter(function (x) { return x.ok; }).length + ' users');
  return { ok: true, results: res };
}
/* E5: system health */
function health_() {
  var ss = SpreadsheetApp.getActive(), p = PropertiesService.getScriptProperties(), cells = 0, tabs = [];
  ss.getSheets().forEach(function (sh) { var c = sh.getMaxRows() * sh.getMaxColumns(); cells += c; tabs.push([sh.getName(), Math.max(0, sh.getLastRow() - 1), c]); });
  tabs.sort(function (x, y) { return y[2] - x[2]; });
  var log = sheet_('Sync_Log'), errs = [], n = log ? log.getLastRow() - 1 : 0, cut = Date.now() - 7 * 864e5, errN = 0, slow = [];
  if (n > 0) { var take = Math.min(n, 3000); log.getRange(log.getLastRow() - take + 1, 1, take, Math.min(6, log.getMaxColumns())).getValues().forEach(function (r) { var t = r[0] instanceof Date ? r[0].getTime() : Date.parse(r[0]); if (t < cut) return; if (/error|fail|exception/i.test(String(r[4]))) { errN++; errs.push([Utilities.formatDate(new Date(t), 'Asia/Kolkata', 'dd-MM HH:mm'), r[1], r[2], String(r[4]).slice(0, 160)]); } var sec = Number(r[5]); if (sec > 0) slow.push([Utilities.formatDate(new Date(t), 'Asia/Kolkata', 'dd-MM HH:mm'), r[1], r[2], sec]); }); }
  slow.sort(function (x, y) { return y[3] - x[3]; });   // v1.9.1 S7: slowest calls of the last 7 days
  var rl = ss.getSheetByName('Dash_Refresh_Log'), lastBuild = rl && rl.getLastRow() > 1 ? rl.getRange(rl.getLastRow(), 1, 1, 5).getValues()[0] : null;
  var snapAt = Number(p.getProperty('SNAP_AT') || 0), lastBackup = 0;
  try { var it = DriveApp.getFolderById(p.getProperty('BACKUP_ROOT')).getFiles(); while (it.hasNext()) { var f = it.next(); lastBackup = Math.max(lastBackup, f.getDateCreated().getTime()); } } catch (e) {}
  var trig = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  var stale = [];
  try { var O = scopedSnapshot_({ uid: 'health', role: 'SuperAdmin', scope: 'ALL' }); (O.vts || []).forEach(function (v) { if (!v.lastSync || Date.now() - v.lastSync > 7 * 864e5) stale.push([v.vt, v.name || '', v.lastSync || 0, v.pending || 0]); }); } catch (e) {}
  return { ok: true, cells: cells, cellLimit: 10000000, tabs: tabs.slice(0, 8), driveUsed: DriveApp.getStorageUsed(), driveLimit: DriveApp.getStorageLimit(), errN: errN, errs: errs.slice(-15).reverse(), snapAt: snapAt,
    lastBuild: lastBuild ? [Utilities.formatDate(new Date(lastBuild[0]), 'Asia/Kolkata', 'dd-MM HH:mm'), lastBuild[3], String(lastBuild[4])] : null, lastBackup: lastBackup, triggers: trig, stale: stale, slow: slow.slice(0, 5), appVersion: APP_VERSION, owner: Session.getEffectiveUser().getEmail() };
}
/* E2: new academic session */
function archiveFolder_(key, name) { var p = PropertiesService.getScriptProperties(); if (!p.getProperty(key)) p.setProperty(key, DriveApp.createFolder(name).getId()); return DriveApp.getFolderById(p.getProperty(key)); }
function sessionInfo_() {
  var st = sheet_('Students'), n = st.getLastRow() - 1, by = {}, h = TABS.Students;
  if (n > 0) st.getRange(2, 1, n, h.length - 1).getValues().forEach(function (r) { var k = 'Class ' + r[h.indexOf('Class')] + ' · ' + (r[h.indexOf('Active')] === 'No' ? (r[h.indexOf('Status (left / passout)')] || 'inactive') : 'active'); by[k] = (by[k] || 0) + 1; });
  var f = archiveFolder_('ARCHIVE_ROOT', 'Kaushal Pragati – सत्र संग्रह (Archive)'), list = [], it = f.getFiles();
  while (it.hasNext()) { var x = it.next(); list.push([x.getName(), x.getUrl(), x.getDateCreated().getTime()]); }
  var R = getRules_();
  return { ok: true, students: by, archives: list.sort(function (a, b) { return b[2] - a[2]; }), termStart: R.term_start_default, termEnd: R.term_end_default, notice: R.vt_notice || '' };
}
function archive_(a, req) {
  var ss = SpreadsheetApp.getActive(), stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
  var f = archiveFolder_('ARCHIVE_ROOT', 'Kaushal Pragati – सत्र संग्रह (Archive)');
  var copy = DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' – सत्र संग्रह ' + String(req.label || '') + ' – ' + stamp, f);
  logChange_(a.uid, 'Admin App', 'Session', 'archive', 'created', '', copy.getUrl());
  return { ok: true, url: copy.getUrl(), name: copy.getName() };
}
/* E4: curriculum versions (a full copy of the curriculum file) */
function curVersionSheet_() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Cur_Versions');
  if (!sh) { sh = ss.insertSheet('Cur_Versions'); sh.getRange(1, 1, 1, 7).setValues([['Saved', 'By', 'Note', 'Effective From', 'File URL', 'File ID', 'CUR_VER']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function curVersionSave_(a, note, from) {
  var f = archiveFolder_('CURV_ROOT', 'Kaushal Pragati – पाठ्यक्रम संस्करण (Curriculum versions)'), src = DriveApp.getFileById(curSheet_().getId()), stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm');
  var copy = src.makeCopy(src.getName() + ' – संस्करण ' + stamp, f);
  curVersionSheet_().appendRow([new Date(), a.uid, note, from, copy.getUrl(), copy.getId(), ver_('CUR_VER')]);
  return { ok: true, url: copy.getUrl() };
}
function curVersions_() {
  var sh = curVersionSheet_(), n = sh.getLastRow() - 1; if (n < 1) return { ok: true, rows: [] };
  return { ok: true, rows: sh.getRange(2, 1, n, 7).getValues().map(function (r) { return [r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Kolkata', 'dd-MM-yyyy HH:mm') : r[0], r[1], r[2], r[3] instanceof Date ? Utilities.formatDate(r[3], 'Asia/Kolkata', 'yyyy-MM-dd') : r[3], r[4], r[5]]; }).reverse() };
}
/* restore: the current curriculum is first saved as a version, then the chosen version's tabs are copied back */
function curRestore_(a, req) {
  var id = String(req.fileId || ''); if (!/^[\w-]{20,}$/.test(id)) return { ok: false, error: 'id' };
  var ok = curVersions_().rows.some(function (r) { return r[5] === id; }); if (!ok) return { ok: false, error: 'forbidden' };
  curVersionSave_(a, 'अपने-आप – पुनर्स्थापना से पहले (auto, before restore)', '');
  var from = SpreadsheetApp.openById(id), to = curSheet_();
  Object.keys(CUR_TABS).forEach(function (t) {
    var s1 = from.getSheetByName(t), s2 = to.getSheetByName(t); if (!s1 || !s2) return;
    var v = s1.getDataRange().getValues(); s2.clearContents(); if (v.length) s2.getRange(1, 1, v.length, v[0].length).setValues(v);
  });
  bump_('CUR_VER'); logChange_(a.uid, 'Admin App', 'Curriculum', 'restore', 'restored', '', id);
  return { ok: true };
}
