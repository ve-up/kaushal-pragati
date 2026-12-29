import json, subprocess, os, sys, threading, http.server, functools
sys.path.insert(0, '/home/claude/t')
os.environ['CURJSON'] = '/home/claude/t/cur.json'
import api_test as A
from api_test import P, RAW, T
from playwright.sync_api import sync_playwright
APP = '/home/claude/kaushal-pragati/app'; WEB = 8790
h = functools.partial(type('Q', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None}), directory=APP)
web = http.server.ThreadingHTTPServer(('127.0.0.1', WEB), h); threading.Thread(target=web.serve_forever, daemon=True).start()
srv = A.start(); errs = []
try:
    Ad = P({'action': 'adminLogin', 'uid': 'kp_superadmin', 'pw': 'TestPass#1'})
    a = {'auid': 'kp_superadmin', 'atoken': Ad['token']}
    D = A.dept_rows(); P(dict(a, action='adminDeptUpload', rows=D['Students'], commit=True)); P(dict(a, action='adminDeptUpload', kind='schools', rows=D['Schools'], commit=True))
    P(dict(a, action='adminSaveList', list='vtps', items=[{'code': 'VTP-A', 'hi': 'VTP Alpha Skills', 'en': 'VTP Alpha Skills', 'active': True}, {'code': 'VTP-B', 'hi': 'VTP Beta Edu', 'en': 'VTP Beta Edu', 'active': True}]))
    v2 = P({'action': 'login', 'uid': 'VT02', 'pw': 'pass123'}); t2 = {'uid': 'VT02', 'token': v2['token']}
    sl = P(dict(t2, action='schoolList'))['schools']; s0 = sl[0]
    P(dict(t2, action='saveMaster', kind='profile', rows=[{'name': 'Sita', 'udise': s0[0], 'school': s0[1], 'district': s0[2], 'block': s0[3], 'vtp': 'VTP Beta Edu', 'setupDone': True}]))
    P(dict(t2, action='saveMaster', kind='sections', rows=[{'id': 'VT02-S1', 'vt': 'VT02', 'udise': s0[0], 'jr': s0[4][0], 'jrName': 'X', 'sector': 'X', 'cls': json.load(open('/home/claude/kaushal-pragati/app/data/jobroles.json'))[[j['code'] for j in json.load(open('/home/claude/kaushal-pragati/app/data/jobroles.json'))].index(s0[4][0])]['classes'][0], 'sec': 'A', 'ppw': 6, 'mpp': 40, 'active': True}]))
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 820}, geolocation={'latitude': 26.85, 'longitude': 80.95, 'accuracy': 15}, permissions=['geolocation'])
        import re; cfg = re.sub(r"API_URL:\s*'[^']*'", "API_URL: 'http://localhost:%d'" % A.PORT, open(APP + '/config.js').read())
        ctx.route('**/config.js', lambda r: r.fulfill(body=cfg, content_type='application/javascript'))
        ctx.route('**/sw.js', lambda r: r.fulfill(status=404, body=''))
        v = ctx.new_page(); v.on('pageerror', lambda e: errs.append(str(e))); v.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        v.goto('http://localhost:%d/index.html' % WEB); v.wait_for_selector('#lGo')
        v.fill('#lUid', 'VT01'); v.fill('#lPw', 'pass123'); v.click('#lGo')
        v.wait_for_selector('#fpN', timeout=20000); v.fill('#fpN', 'Vt01@Pass9'); v.fill('#fpN2', 'Vt01@Pass9'); v.click('#fpOk')
        v.wait_for_selector('#sUdise', timeout=40000); v.wait_for_timeout(800)
        body = v.inner_text('#main')
        T('no Admin pre-filled card', 'Admin द्वारा पहले से भरा' not in body)
        opts = v.eval_on_selector_all('#pVtp option', 'os=>os.map(o=>o.value)'); T('VTP list from Admin list', 'VTP Alpha Skills' in opts and 'VTP Beta Edu' in opts, opts)
        T('school request button', v.query_selector('#sReq') is not None)
        v.fill('#sUdise', s0[0][3:6]); v.wait_for_timeout(400)
        T('UDISE 3-digit search shows schools', len(v.query_selector_all('#sSugg [data-u]')) >= 1)
        v.fill('#sUdise', s0[0][-5:]); v.wait_for_timeout(300); v.click('#sSugg [data-u]'); v.wait_for_timeout(400)
        ch = v.inner_text('#sChosen'); T('preview: class-wise students + approved job roles', 'कक्षा 9' in ch and 'स्वीकृत जॉब रोल' in ch, ch)
        T('district/block locked note', 'बदले नहीं जा सकते' in ch)
        # name search without district
        v.fill('#sFilter', s0[1][:6]); v.wait_for_timeout(300); T('name search across districts', len(v.query_selector_all('#sSchool option')) >= 2)
        v.fill('#pName', 'Ram'); v.fill('#pMob', '9876543210'); v.select_option('#pVtp', 'VTP Alpha Skills')
        v.click('#stNext'); v.wait_for_timeout(300); print('TOAST', v.inner_text('#toast')); v.wait_for_timeout(2200)
        T('step 2 reached', v.query_selector('#secAdd') is not None, v.inner_text('#main')[:200])
        pr = v.evaluate('S.profile'); T('profile saved with school job roles', pr.get('udise') == s0[0] and pr.get('schoolJr') == s0[4], pr)
        v.click('#secAdd'); v.wait_for_selector('#mSector'); sec_opts = v.eval_on_selector_all('#mSector option', 'os=>os.map(o=>o.value).filter(Boolean)')
        T('sectors only of approved job roles', len(sec_opts) <= 2, sec_opts)
        J = s0[4][0]; secName = v.evaluate("c=>role(c).sector", J); cls0 = str(v.evaluate("c=>role(c).classes[0]", J)); print('JR', J, secName, cls0, s0[4], sec_opts)
        v.select_option('#mSector', secName); v.wait_for_timeout(200)
        jr_opts = v.eval_on_selector_all('#mRole option', 'os=>os.map(o=>o.value).filter(Boolean)'); T('job roles of this school only', set(jr_opts) <= set(s0[4]) and J in jr_opts, jr_opts)
        v.select_option('#mRole', J); v.select_option('#mCls', cls0); v.click('#modalBox #mOk'); v.wait_for_timeout(800); print('TOAST2', v.inner_text('#toast'), v.evaluate('JSON.stringify(S.schoolInfo && S.schoolInfo.batches)'))
        T('duplicate warning (other VT has CON 9)', 'पहले से है' in v.inner_text('#modalBox') and 'Sita' in v.inner_text('#modalBox'), v.inner_text('#modalBox')[:200])
        v.click('#modalBox .btn.red'); v.wait_for_timeout(2500)
        T('batch added after "add anyway"', any(x['jr'] == J for x in v.evaluate('mySections()')))
        # rest of setup: students from dept list, equipment, confirm
        v.click('#stNext'); v.wait_for_timeout(2500)
        if v.query_selector('#stuPick'):
            v.click('#stuPick'); v.wait_for_selector('#csAll', timeout=20000); v.wait_for_timeout(500); v.click('#csAll'); v.click('#modalBox #mOk'); v.wait_for_timeout(3000)
            for i in range(2):
                if v.is_visible('#modalBox #mOk'): v.click('#modalBox #mOk'); v.wait_for_timeout(800)
        T('students chosen from dept list', len(v.evaluate('S.students')) > 10, len(v.evaluate('S.students')))
        v.click('#stNext'); v.wait_for_timeout(2500)
        v.click('[data-lab] button[data-v=yes]'); v.wait_for_timeout(1200); eqn = len(v.query_selector_all('[data-eqd], .lo-row')); T('equipment step lists items', eqn > 5, eqn)
        for x in v.query_selector_all('[data-all]')[:1]: x.click(); v.wait_for_timeout(800)
        v.click('#stNext'); v.wait_for_timeout(1500)
        if v.query_selector('#stDone'): v.click('#stDone'); v.wait_for_timeout(3000)
        T('setup done', v.evaluate('isSetupDone()'), v.inner_text('#main')[:150])

        # ================= v2.0.1 =================
        P(dict(a, action='adminSaveRules', values={'checkin_required': False, 'verify_hours_pct': 0, 'verify_practical_pct': 0, 'verify_photo_required': False, 'practical_photo_required': False}))
        rr = P(dict(a, action='adminGetRules')); T('new rule complete_tick_pct = 100', rr['values'].get('complete_tick_pct') == 100 and 'rush_pct' not in [d[0] for d in rr['defs']], rr['values'].get('complete_tick_pct'))
        v.evaluate("S.rules && (S.rules.checkin_required=false, S.rules.verify_hours_pct=0, S.rules.verify_practical_pct=0, S.rules.verify_photo_required=false, S.rules.practical_photo_required=false)")
        v.evaluate("location.hash='#form/session'"); v.wait_for_timeout(1500)
        main = v.inner_text('#main')
        T('no "LO complete" button', v.query_selector('.donebtn') is None and 'यह LO पूरा हुआ' not in main)
        T('pending note shown', v.query_selector('.lonote') is not None and 'बाकी' in v.inner_text('.lonote'), main[:300])
        # attendance: folded summary with all present
        T('attendance folded with summary', v.query_selector('#attFold') is not None and not v.evaluate("document.getElementById('attFold').open") and 'उपस्थित' in v.inner_text('#attCount'))
        v.click('#attFold summary'); v.wait_for_timeout(200)
        rows = v.query_selector_all('#attGrid button'); n = len(rows)
        full = v.evaluate("Array.from(document.querySelectorAll('#attGrid .nm')).every(e=>e.scrollWidth<=e.clientWidth+1)")
        T('one row per student, full names not cut', n > 10 and full, n)
        name0 = rows[0].query_selector('.nm').inner_text(); rows[0].click(); v.wait_for_timeout(100)
        T('tap row -> absent, summary names it', 'अनुपस्थित' in v.inner_text('#attCount') and name0[:6] in v.inner_text('#attCount') and rows[0].query_selector('.pa').inner_text() == 'A')
        v.click('#attAllA'); T('all absent', v.inner_text('#attCount').startswith('उपस्थित 0/'))
        v.click('#attAllP'); T('all present', ('उपस्थित %d/%d' % (n, n)) in v.inner_text('#attCount'))
        if v.query_selector('#attQ'):
            v.fill('#attQ', name0[:4].lower()); T('search filters rows', len([r for r in rows if r.is_visible()]) < n); v.fill('#attQ', '')
        # choose a practical card so equipment appears
        v.click('[data-ct="0"] button[data-v="pr"]'); v.wait_for_timeout(600)
        T('equipment folded checklist', v.query_selector('#eqFold') is not None and 'उपकरण:' in v.inner_text('#eqCount'))
        v.click('#eqFold summary'); v.click('#eqAll'); v.wait_for_timeout(100)
        neq = v.evaluate("document.querySelectorAll('[data-eqp]').length"); T('select all equipment', v.evaluate("Array.from(document.querySelectorAll('[data-eqp]')).every(c=>c.checked)") and neq > 0, neq)
        v.evaluate("document.getElementById('attFold').open=true"); v.query_selector('.meter').scroll_into_view_if_needed(); v.screenshot(path='/home/claude/t/s1.png', full_page=True)
        T('equipment full names wrap (not cut)', v.evaluate("Array.from(document.querySelectorAll('.eqrow span')).every(e=>e.scrollWidth<=e.clientWidth+1)"))
        # tick every item of the LO -> note says complete
        v.click('[data-ct="0"] button[data-v="mix"]'); v.wait_for_timeout(600)
        for i in range(40):
            if not v.evaluate("(()=>{var c=document.querySelector('[data-tick]:not(:checked)'); if(!c) return false; c.click(); return true;})()"): break
            v.wait_for_timeout(300)
        v.evaluate("document.querySelectorAll('.meter details').forEach(d=>d.open=true)")
        v.evaluate("document.getElementById('attFold').open=false; var e=document.getElementById('eqFold'); if(e) e.open=false"); v.screenshot(path='/home/claude/t/s2.png', full_page=True)
        T('all ticked -> "will be complete" note', 'पूरा हो जाएगा' in v.inner_text('.lonote'), v.inner_text('.lonote'))
        v.click('#fSubmit'); v.wait_for_timeout(800)
        if v.is_visible('#modalBox #mOk'): v.click('#modalBox #mOk')
        v.wait_for_timeout(2500)
        last = v.evaluate("S.forms.filter(f=>f.type==='session').slice(-1)[0]")
        T('submitted with loStatus Completed (calculated)', last and last['status'] == 'submitted' and list(last['loStatus'].values()) == ['Completed'], last and last.get('loStatus'))
        sec = last['secId']; lid = last['los'][0]
        T('LO state complete in table', v.evaluate("([s,l])=>loTable(findSec(s)).map[l].state", [sec, lid]) == 'verified')
        # activity visit form: no next-year question
        v.evaluate("location.hash='#form/visit'"); v.wait_for_timeout(1500)
        T('visit form has no next-year question', v.query_selector('#aAgain') is None and 'अगले साल' not in v.inner_text('#main'))
        # masters: an org added by another VT -> "my school" with next-year answer
        oid = 'ORG-T-1'; P(dict(t2, action='saveMaster', kind='org', rows=[{'id': oid, 'district': v.evaluate('S.profile.district'), 'block': 'X', 'name': 'Test Industry', 'owner': 'A', 'contact': '9876500000', 'otype': 'Industry', 'sectors': ['X'], 'offers': ['Visit'], 'address': 'Some road 12', 'pin': '226001'}]))
        v.evaluate("restoreFromServer(true)"); v.wait_for_timeout(2500)
        v.evaluate("_mTab='orgs'; location.hash='#masters'; viewMasters()"); v.wait_for_timeout(800)
        T('masters: "my school" button for other VT org', v.query_selector('[data-eorg="%s"]' % oid) is not None and 'मेरा स्कूल' in v.inner_text('[data-eorg="%s"]' % oid))
        v.click('[data-eorg="%s"]' % oid); v.wait_for_selector('#oAgain'); v.click('#oAgain button[data-v="yes"]'); v.fill('#oDist', '4'); v.click('#modalBox #mOk'); v.wait_for_timeout(2500)
        raw = [r for r in RAW('Organisations') if r[0] == oid][0]; js = json.loads(raw[-1]); ud = v.evaluate('S.profile.udise')
        T('server kept owner data + merged my answer', js.get('again', {}).get(ud) == 'yes' and js['name'] == 'Test Industry' and js['createdBy'] == 'VT02', js.get('again'))
        # expert by other VT -> again modal
        P(dict(t2, action='saveMaster', kind='expert', rows=[{'id': 'EXP-T-1', 'district': v.evaluate('S.profile.district'), 'name': 'Dr Test', 'designation': 'Engineer', 'contact': '9876500001', 'expertise': 'X', 'block': 'X', 'shop': 'Shop', 'indDistrict': 'LUCKNOW', 'address': 'Road 1'}]))
        v.evaluate("restoreFromServer(true)"); v.wait_for_timeout(2500); v.evaluate("_mTab='experts'; viewMasters()"); v.wait_for_timeout(600)
        v.click('[data-eexp="EXP-T-1"]'); v.wait_for_selector('#xAgain'); v.click('#xAgain button[data-v="maybe"]'); v.click('#modalBox #mOk'); v.wait_for_timeout(2500)
        xr = json.loads([r for r in RAW('Experts') if r[0] == 'EXP-T-1'][0][-1]); T('expert next-year answer saved', xr.get('again', {}).get(ud) == 'maybe' and xr['name'] == 'Dr Test', xr.get('again'))
        # dashboard snapshot carries the counts
        d = P(dict(a, action='dashRefresh')); dd = P(dict(a, action='dashData'))
        data = dd.get('data') or dd; ox = (data.get('orgx') or {}).get(oid); ex = [x for x in data.get('experts', []) if x[0] == 'EXP-T-1']
        T('snapshot: org join-again counts', ox and len(ox) > 4 and ox[4]['yes'] == 1, ox)
        T('snapshot: expert again counts', ex and ex[0][9] and ex[0][9]['maybe'] == 1, ex and ex[0][9:])
        b.close()
finally:
    srv.kill(); web.shutdown()
print('ERRORS', [e for e in errs if 'Failed to load resource' not in e and '404' not in e][:5])
print('\nRESULT', A.ok, 'passed', A.fail, 'failed')
