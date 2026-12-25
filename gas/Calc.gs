/**
 * Kaushal Pragati · Calc.gs (v1.3) – same project as Code.gs.
 * Server copy of the app's calculation (same rules). Used by the Admin app's "असर देखें" preview,
 * and later by the Dashboard App snapshot.
 */
function c_read_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0];
  return v.slice(1).filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {}; h.forEach(function (k, i) { o[k] = r[i]; }); try { o._raw = JSON.parse(r[h.length - 1] || '{}'); } catch (e) { o._raw = {}; } return o;
  });
}
function c_owner_(x) { return x.vt || String(x.id || '').split('-')[0]; }
function c_days_(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5); }
function c_pct_(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }

/** Per-section results for the given rules. */
/* impact preview for the Admin app: the same calculation as the dashboard snapshot (Snapshot.gs), not saved */
function calcSummary_(R) {
  var O = buildSnapshot_('preview', R), o = { sections: O.sections.length, loVerified: 0, loClaimed: 0, loGoing: 0, loStarted: 0, loNot: 0, ok: 0, slow: 0, behind: 0, na: 0, remedial: 0, students: 0, P: 0, C: 0, hours: 0, exp: 0, bySec: {} };
  O.sections.forEach(function (s) { o.loVerified += s.lo.v; o.loClaimed += s.lo.c; o.loGoing += s.lo.g; o.loStarted += s.lo.s; o.loNot += s.lo.n; o[s.status]++; o.remedial += s.remedial; o.students += s.students; o.P += s.P; o.C += s.C; o.hours += s.hours; o.exp += s.expected; o.bySec[s.id] = s.status; });
  o.coverage = c_pct_(o.C, o.P); o.pace = o.exp > 0 ? Math.round(o.hours / o.exp * 100) : null;
  return o;
}
