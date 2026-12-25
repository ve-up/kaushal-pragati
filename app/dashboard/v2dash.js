/* Kaushal Pragati Dashboard v2.0 (P4): scope strip (LD-01), more filters (LD-03), insights + actions + story (LD-17 / LD-18 / B-01),
 * comparison & ranking by VTP / sector / job role / district (B-03, LD-05/06/09/10/11/12/13/14/15), lists (M-17, H-10, LD-22),
 * bulk comments (G-06), reports (H-07 HOS, H-12 monthly, B-18 WhatsApp, L-09 attendance), raw data download (B-15). */
'use strict';

/* ---------- filters: sector, funding, school category, management ---------- */
FKEYS.push(['sector', 'सेक्टर|Sector', function (s) { return s.sector; }], ['funding', 'फ़ंडिंग|Funding', function (s) { return s.funding; }], ['category', 'स्कूल श्रेणी|School category', function (s) { return s.category; }], ['management', 'प्रबंधन|Management', function (s) { return s.management; }]);
(function () {
  var _fh = filtersHtml;
  filtersHtml = function () {   // hide filters that have no values in the data (e.g. funding before the school list is uploaded)
    var d = document.createElement('div'); d.innerHTML = _fh();
    $$('select[data-f]', d).forEach(function (s) { if (s.options.length <= 1 && !A.f[s.dataset.f]) s.remove(); });
    return d.innerHTML;
  };
})();

/* ---------- E-04: quality flags switched off by the Admin (rule flags_off) are not shown ---------- */
(function () { var _pr = prepare; prepare = function (D) { _pr(D); var off = String((D.meta.rules || {}).flags_off || '').split(/[,\s]+/).filter(Boolean); if (off.length) D.quality = D.quality.filter(function (q) { return off.indexOf(q[0]) < 0; }); }; })();

/* ---------- LD-01: the same scope strip on every page ---------- */
function V2() { return A.data.v2 || { schools: {}, map: { schools: [] }, daylog: {}, exit: {}, books: {} }; }
function scopeStrip(S) {
  var n = function (f) { return uniq(S.map(f)).length; }, st = sum(S, function (s) { return s.students; }), g = sum(S, function (s) { return s.girlsN !== undefined ? s.girlsN : s.girls; });
  var hos = uniq(S.filter(function (s) { return s.hos; }).map(function (s) { return s.udise; })).length;
  var it = [[n(function (s) { return s.udise; }), 'स्कूल|Schools'], [n(function (s) { return s.vt; }), 'VT'], [n(function (s) { return s.vtp; }), 'VTP'], [n(function (s) { return s.sector; }), 'सेक्टर|Sectors'], [n(function (s) { return s.jr; }), 'जॉब रोल|Job roles'], [S.length, 'बैच|Batches'], [st.toLocaleString('en-IN'), 'छात्र|Students'], [pct(g, st) + '%', 'बालिकाएँ|Girls'], [hos || '—', 'प्रधानाचार्य|HOS']];
  return '<div class="v2strip">' + it.map(function (x) { return '<span><b>' + x[0] + '</b> ' + esc(LL(x[1])) + '</span>'; }).join('') + '</div>';
}
(function () {
  var _rp = renderPage;
  renderPage = function () {
    _rp();
    var c = $('#content'); if (!c || !A.data || !A.data.sections.length || A.page === 'comments') return;
    var d = document.createElement('div'); d.innerHTML = scopeStrip(SEC()); c.insertBefore(d.firstChild, c.firstChild);
  };
})();

/* ---------- LD-17 / LD-18 / B-01: what stands out, what to do, the story ---------- */
function today_v2() { return A.data.meta.today || new Date().toISOString().slice(0, 10); }
function v2Facts(S) {
  var g = agg(S), V = A.data.vts.filter(function (v) { return S.some(function (s) { return s.vt === v.vt; }); });
  var noEntryH = RL.noentry_hours || 48, silent = V.filter(function (v) { return v.hoursSince === null || v.hoursSince > noEntryH; });
  var byVtp = groupBy(S, function (s) { return s.vtp; }), worst = null;
  Object.keys(byVtp).forEach(function (k) { var a = agg(byVtp[k]); if (a.pace !== null && byVtp[k].length >= 2 && (!worst || a.pace < worst.pace)) worst = { k: k, pace: a.pace, n: byVtp[k].length, behind: a.st.behind }; });
  var behind = S.filter(function (s) { return s.status === 'behind'; }), labNo = S.filter(function (s) { return s.lab === 'no'; }).length, labNR = S.filter(function (s) { return !s.lab; }).length;
  var booksNR = S.filter(function (s) { return !s.books; }).length, glT = (RL.gl_target_per_batch === undefined ? 4 : RL.gl_target_per_batch) * S.length, glD = sum(S, function (s) { return s.gl; });
  var st = sum(S, function (s) { return s.students; }), girls = sum(S, function (s) { return s.girlsN !== undefined ? s.girlsN : s.girls; });
  var m = new Date(today_v2() + 'T00:00:00').getMonth(), exitDue = [11, 0, 1].indexOf(m) >= 0, exitB = S.filter(function (s) { return s.cls === 10 || s.cls === 12; }), exitN = sum(exitB, function (s) { return s.exitN || 0; }), exitS = sum(exitB, function (s) { return s.students; });
  return { g: g, V: V, silent: silent, worst: worst, behind: behind, labNo: labNo, labNR: labNR, booksNR: booksNR, glT: glT, glD: glD, st: st, girls: girls, exitDue: exitDue, exitN: exitN, exitS: exitS, chkLow: V.filter(function (v) { return v.checkinPct < 50; }) };
}
function v2Insights(S) {
  var F = v2Facts(S), g = F.g, out = [];
  out.push(L('पाठ्यक्रम कवरेज <b>' + g.cov + '%</b> है, जबकि सत्र का <b>' + g.el + '%</b> समय बीत चुका है – ' + (g.pace === null ? 'Pace अभी नहीं।' : 'कुल Pace <b>' + g.pace + '%</b>।'), 'Course coverage is <b>' + g.cov + '%</b> with <b>' + g.el + '%</b> of the term gone – ' + (g.pace === null ? 'no pace yet.' : 'overall pace <b>' + g.pace + '%</b>.')));
  if (F.worst) out.push(L('सबसे बड़ा जोखिम: <b>' + esc(F.worst.k) + '</b> – Pace ' + F.worst.pace + '% (' + F.worst.n + ' बैच, ' + F.worst.behind + ' पीछे)।', 'Biggest risk: <b>' + esc(F.worst.k) + '</b> – pace ' + F.worst.pace + '% (' + F.worst.n + ' batches, ' + F.worst.behind + ' behind).'));
  var gaps = [[F.silent.length, F.V.length, L('VT की ' + (RL.noentry_hours || 48) + ' घंटे से कोई एंट्री नहीं', 'VTs with no entry for ' + (RL.noentry_hours || 48) + ' h')], [F.booksNR, S.length, L('बैच में पाठ्य-पुस्तक की जानकारी नहीं', 'batches with no textbook report')], [F.labNR, S.length, L('बैच में लैब की जानकारी नहीं', 'batches with no lab report')]].sort(function (a, b) { return pct(b[0], b[1]) - pct(a[0], a[1]); })[0];
  if (gaps[0]) out.push(L('सबसे बड़ी डेटा कमी: ', 'Biggest data gap: ') + '<b>' + gaps[0] + ' / ' + gaps[1] + '</b> ' + gaps[2] + '.');
  return out;
}
function v2Actions(S) {
  var F = v2Facts(S), act = [], amber = RL.pace_amber || 70;
  var byVtp = groupBy(S, function (s) { return s.vtp; });
  Object.keys(byVtp).forEach(function (k) { var n = byVtp[k].filter(function (s) { return s.pace !== null && s.pace < amber; }).length; if (n >= 2) act.push([n, L('<b>' + esc(k) + '</b>: ' + n + ' बैच की Pace ' + amber + '% से कम – VTP से बात करें', '<b>' + esc(k) + '</b>: ' + n + ' batches with pace below ' + amber + '% – talk to the VTP')]); });
  if (F.silent.length) act.push([F.silent.length, L(F.silent.length + ' VT की ' + (RL.noentry_hours || 48) + ' घंटे से एंट्री नहीं – "सूचियाँ" से WhatsApp सूची भेजें', F.silent.length + ' VTs silent for ' + (RL.noentry_hours || 48) + ' h – send the WhatsApp list from "Lists"')]);
  if (F.chkLow.length) act.push([F.chkLow.length, L(F.chkLow.length + ' VT का Check-in 50% से कम', F.chkLow.length + ' VTs with check-in below 50%')]);
  if (F.glT && F.glD < F.glT * 0.5) act.push([F.glT - F.glD, L('अतिथि व्याख्यान लक्ष्य का सिर्फ़ ' + pct(F.glD, F.glT) + '% (' + F.glD + '/' + F.glT + ')', 'Guest lectures only ' + pct(F.glD, F.glT) + '% of target (' + F.glD + '/' + F.glT + ')')]);
  if (F.labNo) act.push([F.labNo, L(F.labNo + ' बैच में VE लैब नहीं – "VE लैब" पेज पर कारण देखें', F.labNo + ' batches have no VE lab – see reasons on the lab page')]);
  if (F.exitDue && F.exitS && F.exitN < F.exitS) act.push([F.exitS - F.exitN, L('Exit Survey (कक्षा 10/12): ' + F.exitN + '/' + F.exitS + ' – फ़रवरी तक पूरा कराएँ', 'Exit survey (class 10/12): ' + F.exitN + '/' + F.exitS + ' – complete by February')]);
  var mp = V2().map || {}; if (mp.pendingTransfers || mp.escalated) act.push([mp.escalated || 1, L('छात्र स्थानांतरण अनुरोध: ' + (mp.pendingTransfers || 0) + ' बाकी, ' + (mp.escalated || 0) + ' VTP/Admin के पास', 'Student transfer requests: ' + (mp.pendingTransfers || 0) + ' pending, ' + (mp.escalated || 0) + ' escalated')]);
  return act.sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
}
function v2Story(S) {
  var F = v2Facts(S), g = F.g, sch = uniq(S.map(function (s) { return s.udise; })).length;
  return L(sch + ' स्कूलों के ' + S.length + ' VE बैच में ' + F.st.toLocaleString('en-IN') + ' छात्र (' + pct(F.girls, F.st) + '% बालिकाएँ) पढ़ रहे हैं। अब तक पाठ्यक्रम का ' + g.cov + '% हुआ है; ' + g.st.ok + ' बैच समय पर, ' + g.st.slow + ' थोड़ा पीछे और ' + g.st.behind + ' काफ़ी पीछे हैं। ' +
    F.V.length + ' में से ' + (F.V.length - F.silent.length) + ' VT पिछले ' + (RL.noentry_hours || 48) + ' घंटे में सक्रिय रहे। अतिथि व्याख्यान ' + F.glD + ' हुए (लक्ष्य ' + F.glT + ')' + (F.labNo ? ', और ' + F.labNo + ' बैच अभी बिना VE लैब के हैं' : '') + '।',
    S.length + ' VE batches in ' + sch + ' schools teach ' + F.st.toLocaleString('en-IN') + ' students (' + pct(F.girls, F.st) + '% girls). ' + g.cov + '% of the course is covered; ' + g.st.ok + ' batches on track, ' + g.st.slow + ' slightly and ' + g.st.behind + ' well behind. ' +
    (F.V.length - F.silent.length) + ' of ' + F.V.length + ' VTs were active in the last ' + (RL.noentry_hours || 48) + ' h. ' + F.glD + ' guest lectures held (target ' + F.glT + ')' + (F.labNo ? ', and ' + F.labNo + ' batches still have no VE lab' : '') + '.');
}
function insightCard(S) {
  var ins = v2Insights(S), act = v2Actions(S);
  return '<div class="card v2ins"><h2>💡 ' + L('मुख्य बातें', 'Key insights') + '</h2><ul>' + ins.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
    (act.length ? '<h3>✅ ' + L('कार्रवाई ज़रूरी', 'Action needed') + '</h3><ol class="small">' + act.slice(0, 6).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' : '') + '</div>';
}
['summary', 'brief'].forEach(function (pg) {
  var _f = PAGE_FN[pg];
  PAGE_FN[pg] = function (c) {
    _f(c); var S = SEC(); if (!S.length) return;
    var d = document.createElement('div');
    d.innerHTML = (pg === 'brief' ? '<div class="card"><h2>📖 ' + L('अभी की कहानी', 'The story so far') + '</h2><p class="small" style="line-height:1.7">' + esc(v2Story(S)) + '</p><div class="btns"><button class="btn ghost sm" id="v2StoryWa">WhatsApp</button></div></div>' : '') + insightCard(S);
    while (d.lastChild) c.insertBefore(d.lastChild, c.firstChild);
    var w = $('#v2StoryWa'); if (w) w.onclick = function () { waOpen('', L('कौशल प्रगति – ', 'Kaushal Pragati – ') + fmtD(today_v2()) + '\n' + v2Story(S)); };
  };
});

/* ---------- B-03: comparison & ranking by any dimension ---------- */
var DIMS = [['vtp', 'VTP'], ['sector', 'सेक्टर|Sector'], ['jr', 'जॉब रोल|Job role'], ['district', 'ज़िला|District'], ['cls', 'कक्षा|Class'], ['funding', 'फ़ंडिंग|Funding'], ['category', 'स्कूल श्रेणी|School category']];
function dimLabel(dim, k, list) { if (dim === 'jr') return (list[0] || {}).jrName || k; if (dim === 'cls') return L('कक्षा ', 'Class ') + k; return k || '—'; }
function groupRow(dim, k, list) {
  var a = agg(list), st = a.students, g = sum(list, function (s) { return s.girlsN !== undefined ? s.girlsN : s.girls; });
  var cat = {}; list.forEach(function (s) { Object.keys(s.cat || {}).forEach(function (c) { cat[c] = (cat[c] || 0) + s.cat[c]; }); });
  var vts = uniq(list.map(function (s) { return s.vt; })), V = vts.map(function (v) { return A.data.vtById[v]; }).filter(Boolean);
  var chk = V.length ? r1(sum(V, function (v) { return v.checkinPct; }) / V.length) : null, attN = list.filter(function (s) { return s.att !== null && s.att !== undefined; });
  var band = { a: 0, b: 0, c: 0, d: 0 }; list.forEach(function (s) { var p = s.cov; if (p >= 100) band.a++; else if (p >= 75) band.b++; else if (p >= 50) band.c++; else band.d++; });
  var rep = { a: 0, b: 0, c: 0, d: 0 }; V.forEach(function (v) { var p = v.checkinPct; if (p >= 90) rep.a++; else if (p >= 75) rep.b++; else if (p >= 50) rep.c++; else rep.d++; });
  var glT = (RL.gl_target_per_batch === undefined ? 4 : RL.gl_target_per_batch) * list.length, ex = list.filter(function (s) { return s.cls === 10 || s.cls === 12; });
  return { k: k, label: dimLabel(dim, k, list), schools: uniq(list.map(function (s) { return s.udise; })).length, vts: vts.length, n: list.length, students: st, girls: pct(g, st),
    sc: pct((cat.SC || 0) + (cat.ST || 0), st), obc: pct(cat.OBC || 0, st), cov: a.cov, pace: a.pace, behind: a.st.behind, bands: band, att: attN.length ? r1(sum(attN, function (s) { return s.att; }) / attN.length) : null,
    chk: chk, rep: rep, lab: pct(list.filter(function (s) { return s.lab === 'yes'; }).length, list.length), labNR: list.filter(function (s) { return !s.lab; }).length,
    books: pct(list.filter(function (s) { return s.books; }).length, list.length), gl: sum(list, function (s) { return s.gl; }), glT: glT, glP: pct(sum(list, function (s) { return s.gl; }), glT),
    iv: sum(list, function (s) { return s.fvDone; }), ivR: sum(list, function (s) { return s.fvReq; }), hop: list.filter(function (s) { return s.ojt > 0; }).length,
    exit: ex.length ? pct(sum(ex, function (s) { return s.exitN || 0; }), sum(ex, function (s) { return s.students; })) : null, list: list };
}
var METRICS = [['cov', 'कवरेज %|Coverage %'], ['pace', 'Pace %'], ['att', 'छात्र उपस्थिति %|Student attendance %'], ['chk', 'VT Check-in %'], ['girls', 'बालिकाएँ %|Girls %'], ['glP', 'अतिथि व्याख्यान % लक्ष्य|Guest lectures % of target'], ['lab', 'लैब है %|Lab available %'], ['books', 'किताब रिपोर्ट %|Books reported %'], ['exit', 'Exit Survey %']];
PAGE_FN.compare = function (c) {
  var S = SEC(), dim = A.sub.cmpDim || 'vtp', met = A.sub.cmpMet || 'cov';
  var G = groupBy(S, function (s) { return String(s[dim] === undefined ? '' : s[dim]); }), rows = Object.keys(G).map(function (k) { return groupRow(dim, k, G[k]); });
  c.innerHTML = '<div class="card"><div class="tools"><b>' + L('किस आधार पर:', 'Compare by:') + '</b>' + DIMS.map(function (d) { return '<button class="btn sm ' + (d[0] === dim ? '' : 'ghost') + '" data-dim="' + d[0] + '">' + esc(LL(d[1])) + '</button>'; }).join('') + '</div></div>' +
    card('cmpT', '📋 ' + L('तुलना तालिका', 'Comparison table'), 'ranking') +
    '<div class="grid2">' + card('cmpTop', '🏆 ' + L('टॉप 5 / बॉटम 5', 'Top 5 / bottom 5'), '', '<select id="cmpMet" style="width:auto">' + METRICS.map(function (m) { return opt(m[0], LL(m[1]), met); }).join('') + '</select>') + card('cmpC', '📊 ' + L('चार्ट', 'Chart'), '') + '</div>' +
    '<div class="grid2">' + card('cmpBand', '🎯 ' + L('पाठ्यक्रम पूर्णता बैंड (बैच)', 'Course completion bands (batches)'), 'coverage') + card('cmpRep', '📍 ' + L('VT रिपोर्टिंग बैंड (Check-in %)', 'VT reporting bands (check-in %)'), 'checkin') + '</div>';
  $$('[data-dim]').forEach(function (b) { b.onclick = function () { A.sub.cmpDim = b.dataset.dim; PAGE_FN.compare(c); }; });
  var P = function (v) { return v === null || v === undefined ? '—' : v + '%'; };
  table(body('cmpT'), 'cmp_' + dim, [
    { l: LL(DIMS.filter(function (d) { return d[0] === dim; })[0][1]), v: function (r) { return r.label; } },
    { l: L('स्कूल', 'Schools'), v: function (r) { return r.schools; }, num: 1 }, { l: 'VT', v: function (r) { return r.vts; }, num: 1 }, { l: L('बैच', 'Batches'), v: function (r) { return r.n; }, num: 1 },
    { l: L('छात्र', 'Students'), v: function (r) { return r.students; }, num: 1 }, { l: L('बालिका %', 'Girls %'), v: function (r) { return r.girls; }, num: 1 }, { l: 'SC/ST %', v: function (r) { return r.sc; }, num: 1 }, { l: 'OBC %', v: function (r) { return r.obc; }, num: 1 },
    { l: L('कवरेज %', 'Coverage %'), v: function (r) { return r.cov; }, num: 1 }, { l: 'Pace %', v: function (r) { return r.pace; }, num: 1 }, { l: L('पीछे', 'Behind'), v: function (r) { return r.behind; }, num: 1 },
    { l: L('उपस्थिति %', 'Attend. %'), v: function (r) { return r.att; }, num: 1 }, { l: 'Check-in %', v: function (r) { return r.chk; }, num: 1 },
    { l: L('लैब %', 'Lab %'), v: function (r) { return r.lab; }, num: 1 }, { l: L('किताब रिपोर्ट %', 'Books rep. %'), v: function (r) { return r.books; }, num: 1 },
    { l: L('अतिथि व्याख्यान', 'Guest lect.'), v: function (r) { return r.gl + ' / ' + r.glT; }, s: function (r) { return r.glP; }, num: 1 }, { l: L('विज़िट', 'Visits'), v: function (r) { return r.iv + ' / ' + r.ivR; }, s: function (r) { return pct(r.iv, r.ivR); }, num: 1 },
    { l: L('HoP बैच', 'HoP batches'), v: function (r) { return r.hop; }, num: 1 }, { l: 'Exit %', v: function (r) { return r.exit; }, num: 1 }
  ], rows, { sort: 4, onRow: function (r) { if (dim === 'vtp' || dim === 'district' || dim === 'jr' || dim === 'cls' || dim === 'sector') { A.f[dim === 'cls' ? 'cls' : dim] = r.k; renderTop(); renderPage(); } } });
  function top() {
    var m = A.sub.cmpMet || 'cov', has = rows.filter(function (r) { return r[m] !== null && r[m] !== undefined; }).sort(function (a, b) { return b[m] - a[m]; });
    var li = function (r, i) { return '<div class="brief-r"><b>' + (i + 1) + '.</b> ' + esc(r.label) + ' <span class="pill">' + P(r[m]) + '</span> <span class="tiny muted">' + r.n + ' ' + L('बैच', 'batches') + '</span></div>'; };
    body('cmpTop').innerHTML = has.length < 2 ? '<p class="small muted">' + L('तुलना के लिए कम से कम 2 समूह चाहिए', 'Need at least 2 groups') + '</p>' : has.length <= 5 ? '<h3>' + L('क्रम (ऊपर सबसे अच्छा)', 'Ranking (best first)') + '</h3>' + has.map(li).join('') : '<div class="grid2"><div><h3>⬆ ' + L('टॉप 5', 'Top 5') + '</h3>' + has.slice(0, 5).map(li).join('') + '</div><div><h3>⬇ ' + L('बॉटम 5', 'Bottom 5') + '</h3>' + has.slice(-5).reverse().map(function (r, i) { return li(r, has.length - 1 - i); }).join('') + '</div></div>';
    chart(body('cmpC'), 'cmpc', { type: 'bar', data: { labels: has.slice(0, 25).map(function (r) { return String(r.label).slice(0, 22); }), datasets: [{ label: LL(METRICS.filter(function (x) { return x[0] === m; })[0][1]), data: has.slice(0, 25).map(function (r) { return r[m]; }), backgroundColor: COL.teal }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } } } }, has.length > 8 ? 'tall' : '');
  }
  top(); $('#cmpMet').onchange = function () { A.sub.cmpMet = this.value; top(); };
  var stack = function (id, key, labels, colors) { chart(body(id), id + 'c', { type: 'bar', data: { labels: rows.map(function (r) { return String(r.label).slice(0, 18); }), datasets: ['a', 'b', 'c', 'd'].map(function (k, i) { return { label: labels[i], data: rows.map(function (r) { return r[key][k]; }), backgroundColor: colors[i] }; }) }, options: { scales: { x: { stacked: true }, y: { stacked: true } } } }); };
  stack('cmpBand', 'bands', ['100%+', '75–99%', '50–74%', '< 50%'], [COL.teal, COL.powder, COL.gold, COL.red]);
  stack('cmpRep', 'rep', ['≥ 90%', '75–89%', '50–74%', '< 50%'], [COL.teal, COL.powder, COL.gold, COL.red]);
};

/* ---------- lists: M-17 mapping, H-10 silent VTs, LD-22 drill-throughs, G-06 bulk comment ---------- */
function waOpen(mobile, text) { var m = String(mobile || '').replace(/\D/g, '').slice(-10); window.open('https://wa.me/' + (m ? '91' + m : '') + '?text=' + encodeURIComponent(text), '_blank'); }
function copyText(t) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast(L('कॉपी हुआ ✓', 'Copied ✓')); }); }
PAGE_FN.lists = function (c) {
  var S = SEC(), ss = secSet(S), mp = V2().map || {}, H = RL.noentry_hours || 48;
  var ud = {}; S.forEach(function (s) { ud[s.udise] = 1; });
  var anyF = FKEYS.some(function (k) { return A.f[k[0]]; });
  var mrows = (mp.schools || []).filter(function (r) { return !anyF || ud[r[0]]; });
  var V = A.data.vts.filter(function (v) { return S.some(function (s) { return s.vt === v.vt; }); }), silent = V.filter(function (v) { return v.hoursSince === null || v.hoursSince > H; });
  c.innerHTML = '<div class="kpis">' + kpi((mp.deptStudents || 0).toLocaleString('en-IN'), L('विभाग की सूची में छात्र', 'Students in dept list'), '', 'teal') + kpi((mp.notMappedStudents || 0).toLocaleString('en-IN'), L('VE बैच में नहीं', 'Not in a VE batch'), '', mp.notMappedStudents ? 'gold' : 'teal') +
    kpi(mrows.filter(function (r) { return r[7] === 0; }).length, L('स्कूल – कोई VT मैपिंग नहीं', 'Schools – no VT mapping'), '', 'red') + kpi((mp.pendingTransfers || 0) + ' / ' + (mp.escalated || 0), L('स्थानांतरण: बाकी / ऊपर भेजे', 'Transfers: pending / escalated'), '', 'purple') + kpi(mp.pendingCorr || 0, L('सुधार अनुरोध बाकी', 'Corrections pending'), '', '') + '</div>' +
    '<div class="card"><h2>🔎 ' + L('सीधी सूचियाँ', 'Quick lists') + '</h2><div class="btns" style="justify-content:flex-start;flex-wrap:wrap"><button class="btn ghost sm" data-dl="nolab">🔬 ' + L('लैब नहीं – विवरण', 'No lab – details') + '</button><button class="btn ghost sm" data-dl="lowchk">📍 ' + L('50% से कम Check-in वाले VT', 'VTs with check-in < 50%') + '</button><button class="btn ghost sm" data-dl="slow">📚 ' + L('VT सिलेबस विवरण (पीछे)', 'VT syllabus detail (behind)') + '</button></div><div id="dlBody"></div></div>' +
    card('lsSilent', '⏰ ' + L(H + ' घंटे से एंट्री नहीं', 'No entry for ' + H + ' h') + ' (' + silent.length + ')', '', '<button class="btn ghost sm" id="slWa">WhatsApp ' + L('सूची', 'list') + '</button><button class="btn ghost sm" id="slCopy">' + L('कॉपी', 'Copy') + '</button>') +
    card('lsMap', '🗂 ' + L('मैपिंग अधूरी – स्कूल', 'Mapping incomplete – schools'), '') +
    card('lsBulk', '💬 ' + L('कई VT को एक साथ टिप्पणी', 'One comment to many VTs'), '');
  table(body('lsSilent'), 'silent', [{ l: 'VTP', v: function (v) { return v.vtp; } }, { l: 'VT', v: function (v) { return v.vt + ' – ' + v.name; } }, { l: L('स्कूल', 'School'), v: function (v) { return v.school; } }, { l: L('ज़िला', 'District'), v: function (v) { return v.district; } },
    { l: L('आख़िरी सत्र', 'Last session'), v: function (v) { return fmtD(v.last); } }, { l: L('घंटे पहले', 'Hours ago'), v: function (v) { return v.hoursSince === null ? '—' : v.hoursSince; }, s: function (v) { return v.hoursSince === null ? 1e9 : v.hoursSince; }, num: 1 },
    { l: '', v: function () { return ''; }, h: function (v) { return v.mobile ? '<button class="btn ghost sm" data-wa="' + esc(v.vt) + '">WhatsApp</button>' : ''; } }], silent, { sort: 5,
    after: function (t) { $$('[data-wa]', t).forEach(function (b) { b.onclick = function () { var v = A.data.vtById[b.dataset.wa]; waOpen(v.mobile, L('नमस्ते ' + v.name + ' जी, कौशल प्रगति ऐप में पिछले ' + H + ' घंटे से कोई एंट्री नहीं आई है। कृपया आज की कक्षा भरें और ↻ से sync करें। धन्यवाद।', 'Hello ' + v.name + ', no entry has come in Kaushal Pragati for ' + H + ' hours. Please fill today\'s class and sync. Thank you.')); }; }); } });
  var silentText = function () { var g = groupBy(silent, function (v) { return v.vtp; }); return L('कौशल प्रगति – ' + H + ' घंटे से एंट्री नहीं (' + fmtD(today_v2()) + ')', 'Kaushal Pragati – no entry for ' + H + ' h (' + fmtD(today_v2()) + ')') + '\n' + Object.keys(g).sort().map(function (k) { return '\n*' + k + '* (' + g[k].length + ')\n' + g[k].map(function (v) { return '• ' + v.name + ' (' + v.vt + ') – ' + v.school + ' – ' + (v.last ? fmtD(v.last) : '—'); }).join('\n'); }).join('\n'); };
  $('#slWa').onclick = function () { waOpen('', silentText()); }; $('#slCopy').onclick = function () { copyText(silentText()); };
  table(body('lsMap'), 'mapsch', [{ l: 'UDISE', v: function (r) { return r[0]; } }, { l: L('स्कूल', 'School'), v: function (r) { return r[1] || (A.data.sections.filter(function (s) { return s.udise === r[0]; })[0] || {}).school || ''; } }, { l: L('ज़िला', 'District'), v: function (r) { return r[2]; } }, { l: L('ब्लॉक', 'Block'), v: function (r) { return r[3]; } },
    { l: L('विभाग सूची', 'Dept list'), v: function (r) { return r[4]; }, num: 1 }, { l: L('बैच में', 'Mapped'), v: function (r) { return r[5]; }, num: 1 }, { l: L('बाकी', 'Not mapped'), v: function (r) { return r[6]; }, num: 1 }, { l: L('बैच', 'Batches'), v: function (r) { return r[7]; }, num: 1 },
    { l: L('कक्षा-वार (सूची/बैच)', 'Class-wise (list/mapped)'), v: function (r) { try { var o = JSON.parse(r[8]); return Object.keys(o).map(function (k) { return k + ': ' + o[k][0] + '/' + o[k][1]; }).join(' · '); } catch (e) { return ''; } } }], mrows.filter(function (r) { return r[6] > 0 || r[7] === 0; }), { sort: 6 });
  // G-06
  var vsel = {};
  body('lsBulk').innerHTML = '<p class="tiny muted">' + L('ऊपर के फ़िल्टर से VT चुनें, फिर नीचे टिक करें।', 'Narrow with the filters above, then tick VTs below.') + '</p><div class="tools"><button class="btn ghost sm" id="bkAll">' + L('सभी चुनें', 'Select all') + '</button><button class="btn ghost sm" id="bkSilent">' + L('सिर्फ़ बिना एंट्री वाले', 'Only silent VTs') + '</button><span class="tiny" id="bkN"></span></div><div id="bkList" class="bk-list"></div>' +
    '<label>' + L('विषय', 'Subject') + '</label><input id="bkL" maxlength="120"><label>' + L('टिप्पणी', 'Comment') + '</label><textarea id="bkT" maxlength="1000"></textarea><label class="tick"><input type="checkbox" id="bkVtp"> ' + L('VTP को ज़िम्मेदार बनाएँ', 'Make the VTP responsible') + '</label><label>' + L('अंतिम तिथि (वैकल्पिक)', 'Due date (optional)') + '</label><input type="date" id="bkD" style="max-width:200px"><div class="btns"><button class="btn" id="bkGo">' + L('भेजें', 'Send') + '</button></div>';
  function drawV() { $('#bkList').innerHTML = V.map(function (v) { return '<label class="tick small"><input type="checkbox" data-bk="' + esc(v.vt) + '"' + (vsel[v.vt] ? ' checked' : '') + '> ' + esc(v.vt + ' – ' + v.name + ' · ' + v.vtp + ' · ' + v.school) + '</label>'; }).join(''); $$('[data-bk]').forEach(function (x) { x.onchange = function () { vsel[x.dataset.bk] = x.checked; cnt(); }; }); cnt(); }
  function cnt() { $('#bkN').textContent = Object.keys(vsel).filter(function (k) { return vsel[k]; }).length + ' ' + L('चुने', 'selected'); }
  drawV();
  $('#bkAll').onclick = function () { V.forEach(function (v) { vsel[v.vt] = true; }); drawV(); };
  $('#bkSilent').onclick = function () { vsel = {}; silent.forEach(function (v) { vsel[v.vt] = true; }); drawV(); };
  $('#bkGo').onclick = function () {
    var vts = Object.keys(vsel).filter(function (k) { return vsel[k]; }), t = $('#bkT').value.trim(); if (!vts.length) return toast(L('VT चुनें', 'Select VTs')); if (t.length < 3) return toast(ERR.text || L('टिप्पणी लिखें', 'Write the comment'));
    var b = this; b.disabled = true;
    api('dashCommentBulk', { vts: vts, text: t, label: $('#bkL').value.trim(), toVtp: $('#bkVtp').checked, due: $('#bkD').value }).then(function (r) { b.disabled = false; if (!r.ok) return fail(r); toast(r.sent + L(' VT को टिप्पणी भेजी ✓', ' VTs got the comment ✓')); load(true); });
  };
  $$('[data-dl]').forEach(function (b) { b.onclick = function () {
    var k = b.dataset.dl, h = $('#dlBody');
    if (k === 'nolab') table(h, 'dl_nolab', [{ l: L('स्कूल', 'School'), v: function (s) { return s.schoolLabel; } }, { l: L('बैच', 'Batch'), v: function (s) { return s.secLabel; } }, { l: 'VT', v: function (s) { return s.vtLabel; } }, { l: L('कारण', 'Reason'), v: function (s) { return s.lab === 'no' ? listLabel('lab_reasons', s.labReason) : L('रिपोर्ट नहीं', 'Not reported'); } }], S.filter(function (s) { return s.lab !== 'yes'; }));
    if (k === 'lowchk') table(h, 'dl_lowchk', [{ l: 'VTP', v: function (v) { return v.vtp; } }, { l: 'VT', v: function (v) { return v.vt + ' – ' + v.name; } }, { l: L('स्कूल', 'School'), v: function (v) { return v.school; } }, { l: 'Check-in %', v: function (v) { return v.checkinPct; }, num: 1 }, { l: L('दिन', 'Days'), v: function (v) { return v.checkinDays + ' / ' + v.workDays; } }], V.filter(function (v) { return v.checkinPct < 50; }), { sort: 3, dir: 1 });
    if (k === 'slow') table(h, 'dl_slow', [{ l: 'VT', v: function (s) { return s.vtLabel; } }, { l: L('बैच', 'Batch'), v: function (s) { return s.secLabel; } }, { l: L('कवरेज %', 'Coverage %'), v: function (s) { return s.cov; }, num: 1 }, { l: 'Pace %', v: function (s) { return s.pace; }, num: 1 }, { l: L('आख़िरी सत्र', 'Last'), v: function (s) { return fmtD(s.last); } }, { l: L('अनुमानित पूरा', 'ETA'), v: function (s) { return fmtD(s.eta); } }], S.filter(function (s) { return s.status === 'behind' || s.status === 'slow'; }), { sort: 3, dir: 1 });
  }; });
};

/* ---------- reports: H-12 monthly, H-07 HOS weekly, B-18 VT message, L-09 VT attendance, B-15 raw data ---------- */
function progressText(list, title) {
  var a = agg(list);
  return title + '\n' + fmtD(today_v2()) + '\n' + list.map(function (s) { return '• ' + s.jrName + ' ' + s.cls + '-' + s.sec + ': ' + L('कवरेज ', 'coverage ') + s.cov + '%' + (s.pace !== null ? ', Pace ' + s.pace + '%' : '') + ', ' + L('उपस्थिति ', 'attendance ') + (s.att === null || s.att === undefined ? '—' : s.att + '%') + ', ' + L('विज़िट ', 'visits ') + s.fvDone + '/' + s.fvReq + ', ' + L('अतिथि व्याख्यान ', 'guest lect. ') + s.gl; }).join('\n') + '\n' + L('कुल कवरेज ', 'Overall coverage ') + a.cov + '%';
}
function monthlyReportHtml(S) {
  var g = agg(S), F = v2Facts(S), byV = groupBy(S, function (s) { return s.vtp; }), byD = groupBy(S, function (s) { return s.district; });
  var tr = function (G, dim) { return Object.keys(G).sort().map(function (k) { var r = groupRow(dim, k, G[k]); return '<tr><td>' + esc(k) + '</td><td>' + r.schools + '</td><td>' + r.n + '</td><td>' + r.students + '</td><td>' + r.girls + '%</td><td>' + r.cov + '%</td><td>' + (r.pace === null ? '—' : r.pace + '%') + '</td><td>' + (r.chk === null ? '—' : r.chk + '%') + '</td><td>' + r.gl + '/' + r.glT + '</td><td>' + r.iv + '/' + r.ivR + '</td></tr>'; }).join(''); };
  var th = '<tr><th></th><th>' + L('स्कूल', 'Schools') + '</th><th>' + L('बैच', 'Batches') + '</th><th>' + L('छात्र', 'Students') + '</th><th>' + L('बालिका', 'Girls') + '</th><th>' + L('कवरेज', 'Coverage') + '</th><th>Pace</th><th>Check-in</th><th>' + L('अतिथि व्याख्यान', 'Guest lect.') + '</th><th>' + L('विज़िट', 'Visits') + '</th></tr>';
  return '<h1>' + L('कौशल प्रगति – मासिक निदेशालय रिपोर्ट', 'Kaushal Pragati – monthly directorate report') + '</h1><p>' + fmtD(today_v2()) + ' · ' + L('आँकड़े: ', 'data as of ') + fmtDT(A.data.meta.at) + '</p>' + scopeStrip(S) +
    '<h2>' + L('सार', 'Summary') + '</h2><p>' + esc(v2Story(S)) + '</p><ul>' + v2Insights(S).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
    '<h2>' + L('कार्रवाई ज़रूरी', 'Action needed') + '</h2><ol>' + v2Actions(S).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' +
    '<h2>VTP</h2><table>' + th + tr(byV, 'vtp') + '</table><h2>' + L('ज़िला', 'District') + '</h2><table>' + th + tr(byD, 'district') + '</table>' +
    '<p class="small">' + L('बैच समय पर / थोड़ा पीछे / पीछे: ', 'Batches on track / slightly behind / behind: ') + g.st.ok + ' / ' + g.st.slow + ' / ' + g.st.behind + ' · ' + L('बिना लैब: ', 'No lab: ') + F.labNo + ' · ' + L('किताब रिपोर्ट नहीं: ', 'Books not reported: ') + F.booksNR + '</p>';
}
function printDoc(title, html) {
  var w = window.open('', '_blank'); if (!w) return toast(L('पॉप-अप रुका – अनुमति दें', 'Pop-up blocked – allow it'));
  w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:"Noto Sans Devanagari",Arial,sans-serif;font-size:12px;margin:20px;color:#222}h1{font-size:18px;color:#1D3256}h2{font-size:14px;color:#1E8481;margin-top:16px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:3px 6px;text-align:left}.v2strip span{display:inline-block;margin-right:14px}</style></head><body>' + html + '<script>setTimeout(function(){print()},400)<\/script></body></html>');
  w.document.close();
}
PAGE_FN.reports = function (c) {
  var S = SEC(), schools = groupBy(S, function (s) { return s.udise; }), vts = groupBy(S, function (s) { return s.vt; });
  var t = today_v2(), months = []; for (var i = 0; i < 2; i++) { var d = new Date(t + 'T00:00:00'); d.setMonth(d.getMonth() - i); months.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); }
  var mo = A.sub.repMonth || months[0];
  c.innerHTML = '<div class="grid2"><div class="card"><h2>🏛 ' + L('मासिक निदेशालय रिपोर्ट', 'Monthly directorate report') + '</h2><p class="small muted">' + L('चुने गए फ़िल्टर के अनुसार – बटन दबाने पर बनती है।', 'Uses the current filters – made when you press the button.') + '</p><div class="btns"><button class="btn" id="rpMonth">📄 PDF / ' + L('प्रिंट', 'Print') + '</button></div></div>' +
    '<div class="card"><h2>🏫 ' + L('प्रधानाचार्य को साप्ताहिक सार', 'Weekly summary to the principal') + '</h2><select id="rpSch"><option value="">— ' + L('स्कूल चुनें', 'Choose school') + ' —</option>' + Object.keys(schools).map(function (u) { return opt(u, schools[u][0].schoolLabel, ''); }).join('') + '</select><div class="btns"><button class="btn ghost sm" id="rpHosWa">WhatsApp ' + L('प्रधानाचार्य को', 'to principal') + '</button><button class="btn ghost sm" id="rpHosPdf">PDF</button></div><p class="tiny muted" id="rpHosInfo"></p></div></div>' +
    '<div class="card"><h2>📲 ' + L('VT प्रगति संदेश (WhatsApp)', 'VT progress message (WhatsApp)') + '</h2><select id="rpVt"><option value="">— VT —</option>' + Object.keys(vts).sort().map(function (v) { return opt(v, vts[v][0].vtLabel, ''); }).join('') + '</select><div class="btns"><button class="btn ghost sm" id="rpVtWa">WhatsApp</button></div></div>' +
    card('rpAtt', '🗓 ' + L('VT मासिक उपस्थिति (वेतन हेतु)', 'VT monthly attendance (for salary)'), 'checkin', '<select id="rpMo" style="width:auto">' + months.map(function (m) { return opt(m, m, mo); }).join('') + '</select>') +
    '<div class="card"><h2>⬇ ' + L('कच्चा डेटा डाउनलोड (सिर्फ़ देखने हेतु)', 'Raw data download (view only)') + '</h2><p class="tiny muted">' + L('हर डाउनलोड दर्ज होता है। छात्र-स्तर का डेटा सिर्फ़ राज्य / Super Admin।', 'Every download is logged. Student-level data only for State / Super Admin.') + '</p><div class="btns" style="justify-content:flex-start;flex-wrap:wrap">' +
    [['raw_sec', 'बैच|Batches'], ['raw_vt', 'VT'], ['raw_ses', 'सत्र (60 दिन)|Sessions (60 days)'], ['raw_act', 'गतिविधियाँ|Activities'], ['raw_chk', 'Check-in'], ['raw_lab', 'लैब|Labs']].map(function (x) { return '<button class="btn ghost sm" data-raw="' + x[0] + '">' + esc(LL(x[1])) + '</button>'; }).join('') + '</div><div id="rawBody"></div></div>';
  $('#rpMonth').onclick = function () { api('dashLogDownload', { what: 'monthly report', rows: S.length }).catch(function () {}); printDoc('KP monthly report', monthlyReportHtml(S)); };
  var schSel = function () { var u = $('#rpSch').value; return u ? schools[u] : null; };
  $('#rpSch').onchange = function () { var l = schSel(); $('#rpHosInfo').textContent = l ? (l[0].hos ? L('प्रधानाचार्य: ', 'Principal: ') + l[0].hos : L('प्रधानाचार्य का विवरण विभाग की सूची में नहीं', 'No principal details in the dept list')) : ''; };
  var hosText = function (l) { return progressText(l, L('कौशल प्रगति – साप्ताहिक सार: ', 'Kaushal Pragati – weekly summary: ') + l[0].school + (l[0].hos ? '\n' + L('आदरणीय ', 'Dear ') + l[0].hos : '')); };
  $('#rpHosWa').onclick = function () { var l = schSel(); if (!l) return toast(L('स्कूल चुनें', 'Choose a school')); waOpen(l[0].hosMobile, hosText(l)); };
  $('#rpHosPdf').onclick = function () { var l = schSel(); if (!l) return toast(L('स्कूल चुनें', 'Choose a school')); printDoc('HOS summary', '<pre style="font-family:inherit;font-size:13px">' + esc(hosText(l)) + '</pre>'); };
  $('#rpVtWa').onclick = function () { var v = $('#rpVt').value; if (!v) return toast(L('VT चुनें', 'Choose a VT')); var x = A.data.vtById[v] || {}; waOpen(x.mobile, progressText(vts[v], L('कौशल प्रगति – आपकी प्रगति', 'Kaushal Pragati – your progress') + ' (' + (x.name || v) + ')')); };
  // L-09
  function att() {
    var m = $('#rpMo').value, dl = V2().daylog || {}, chk = {}; A.data.checkins.forEach(function (c2) { if (String(c2[1]).slice(0, 7) === m) (chk[c2[0]] = chk[c2[0]] || {})[c2[1]] = 1; });
    var y = +m.slice(0, 4), mm = +m.slice(5, 7), days = new Date(y, mm, 0).getDate(), wd = 0; for (var d2 = 1; d2 <= days; d2++) { var ds = m + '-' + ('0' + d2).slice(-2); if (ds <= t && new Date(ds + 'T00:00:00').getDay() !== 0) wd++; }
    var rows = Object.keys(vts).map(function (v) { var x = A.data.vtById[v] || {}, L1 = (dl[v] || {})[m] || { leave: {}, holiday: 0, work: 0 }, lv = sum(Object.keys(L1.leave), function (k) { return L1.leave[k]; }); return { vt: v, name: x.name || '', vtp: x.vtp || '', school: x.school || '', chk: Object.keys(chk[v] || {}).length, wd: wd, leave: lv, leaveTxt: Object.keys(L1.leave).map(function (k) { return listLabel('leave_types', k) + ' ' + L1.leave[k]; }).join(', '), hol: L1.holiday, work: L1.work }; });
    table(body('rpAtt'), 'vtatt_' + m, [{ l: 'VTP', v: function (r) { return r.vtp; } }, { l: 'VT', v: function (r) { return r.vt + ' – ' + r.name; } }, { l: L('स्कूल', 'School'), v: function (r) { return r.school; } }, { l: L('Check-in दिन', 'Check-in days'), v: function (r) { return r.chk; }, num: 1 }, { l: L('कार्य-दिवस', 'Working days'), v: function (r) { return r.wd; }, num: 1 },
      { l: L('अवकाश', 'Leave'), v: function (r) { return r.leave; }, num: 1 }, { l: L('अवकाश प्रकार', 'Leave types'), v: function (r) { return r.leaveTxt; } }, { l: L('स्कूल अवकाश', 'School holidays'), v: function (r) { return r.hol; }, num: 1 }, { l: L('अन्य काम वाले दिन', 'Other-work days'), v: function (r) { return r.work; }, num: 1 },
      { l: L('दर्ज नहीं', 'Not recorded'), v: function (r) { return Math.max(0, r.wd - r.chk - r.leave - r.hol); }, num: 1 }], rows, { sort: 9 });
  }
  att(); $('#rpMo').onchange = function () { A.sub.repMonth = this.value; att(); };
  $$('[data-raw]').forEach(function (b) { b.onclick = function () {
    var k = b.dataset.raw, h = $('#rawBody'), ss = secSet(S);
    if (k === 'raw_sec') table(h, k, ['id', 'udise', 'school', 'district', 'block', 'vtp', 'vt', 'vtName', 'sector', 'jr', 'jrName', 'cls', 'sec', 'students', 'girls', 'cov', 'pace', 'status', 'att', 'held', 'fvDone', 'fvReq', 'gl', 'ojt', 'lab', 'books', 'exitN', 'funding', 'category'].map(function (f) { return { l: f, v: function (s) { return s[f]; } }; }), S);
    if (k === 'raw_vt') table(h, k, ['vt', 'name', 'vtp', 'udise', 'school', 'district', 'block', 'sections', 'last', 'hoursSince', 'checkinDays', 'workDays', 'checkinPct', 'entries', 'late', 'voids', 'appVer'].map(function (f) { return { l: f, v: function (v) { return v[f]; } }; }), A.data.vts.filter(function (v) { return S.some(function (s) { return s.vt === v.vt; }); }));
    var arr = function (list, n) { return Array.apply(null, Array(n)).map(function (x, i) { return { l: 'c' + i, v: function (r) { return Array.isArray(r[i]) ? r[i].join(' ') : r[i]; } }; }); };
    if (k === 'raw_ses') table(h, k, arr(A.data.sessions, 19), A.data.sessions.filter(function (r) { return ss[r[1]]; }));
    if (k === 'raw_act') table(h, k, arr(A.data.acts, 24), A.data.acts.filter(function (r) { return ss[r[1]]; }));
    if (k === 'raw_chk') table(h, k, arr(A.data.checkins, 4), A.data.checkins.filter(function (r) { return S.some(function (s) { return s.vt === r[0]; }); }));
    if (k === 'raw_lab') table(h, k, arr(A.data.labs, 8), A.data.labs);
  }; });
};

/* ---------- B-08: profile – choose VTP first, then VT, then school, then district ---------- */
(function () {
  var _pf = PAGE_FN.profile;
  PAGE_FN.profile = function (c) {
    _pf(c);
    var pS = $('#pS'), pV = $('#pV'); if (!pS || !pV || $('#pVtp')) return;
    var vtps = uniq(SEC().map(function (s) { return s.vtp; })).sort(), dists = uniq(SEC().map(function (s) { return s.district; })).sort();
    var mk = function (id, label, list, key) { var s = document.createElement('select'); s.id = id; s.style.width = 'auto'; s.innerHTML = '<option value="">— ' + label + ' —</option>' + list.map(function (v) { return opt(v, v, A.f[key] || ''); }).join(''); s.onchange = function () { A.f[key] = this.value; A.sub.profile = null; renderTop(); renderPage(); }; return s; };
    var vtpSel = mk('pVtp', 'VTP', vtps, 'vtp'), dSel = mk('pDist', L('ज़िला', 'District'), dists, 'district');
    pS.parentNode.insertBefore(vtpSel, pS); pS.parentNode.insertBefore(pV, pS); pS.parentNode.appendChild(dSel);
  };
})();

/* ---------- pages + help ---------- */
PAGES.splice(3, 0, ['compare', '⚖', 'तुलना व टॉप/बॉटम|Compare & top/bottom'], ['lists', '📋', 'सूचियाँ व टिप्पणी|Lists & bulk comment']);
PAGES.splice(PAGES.length - 1, 0, ['reports', '🧾', 'रिपोर्ट व डाउनलोड|Reports & downloads']);
