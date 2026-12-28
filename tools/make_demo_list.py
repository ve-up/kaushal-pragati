"""Demo department list (students + schools) in the format the Admin app uploads.
Used until the department sends the real list (H-01). All names are made up.
Usage: python3 tools/make_demo_list.py [out.xlsx] [udise,udise,...]"""
import json, random, sys, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
random.seed(2026)
BOYS = 'Aman Ankit Arjun Aryan Ayush Deepak Gaurav Harsh Karan Mohit Nitin Pankaj Rahul Rajat Ravi Rohit Sachin Sahil Shivam Sumit Suraj Vikas Vishal Yash Abhishek Anuj Dev Kunal Manish Prince'.split()
GIRLS = 'Aarti Anjali Anshika Ayushi Deepika Divya Gunjan Jyoti Kajal Khushi Komal Muskan Neha Nisha Pooja Priya Radhika Riya Sakshi Shalini Shivani Sneha Sonam Tanya Vandana Kavita Mansi Payal Rani Simran'.split()
MEN = 'Ramesh Suresh Rajesh Mahesh Dinesh Mukesh Rakesh Santosh Ashok Vinod Manoj Anil Sunil Pramod Rajendra Ram Shyam Kailash Vijay Sanjay'.split()
WOMEN = 'Sunita Geeta Sita Rekha Usha Meena Kamla Savitri Shanti Pushpa Asha Kiran Lalita Manju Neelam Poonam Rita Saroj Suman Urmila'.split()
SUR = 'Kumar Yadav Verma Singh Gupta Maurya Rawat Pal Rajput Shukla Mishra Prajapati Kashyap Saini Lodhi Gautam Rathore Chauhan'.split()
CATS = ['GEN'] * 2 + ['OBC'] * 5 + ['SC'] * 3 + ['ST']
DEF = ['9270916505', '9270802606', '9270101911', '9270707205', '9270208004', '9270503803', '9270200604', '9270607404']   # 8 Lucknow schools (pilot suggestion)
def main():
    out = sys.argv[1] if len(sys.argv) > 1 else 'KP_Demo_Dept_List.xlsx'
    pick = sys.argv[2].split(',') if len(sys.argv) > 2 else DEF
    sch = {s[0]: s for s in json.load(open('app/data/schools.json'))}
    y = datetime.date.today().year if datetime.date.today().month >= 4 else datetime.date.today().year - 1
    wb = Workbook(); ws = wb.active; ws.title = 'Students'
    H = ['UDISE', 'School', 'District', 'Block', 'Class', 'Section', 'Student Name', 'Gender', 'Date of Birth', 'Father Name', 'Mother Name', 'Social Category', 'CWSN', 'PEN', 'SRN', 'Mobile', 'Job Role Code']
    # v2.0.1: every school runs 2 job roles (one for 9–10, one for 11–12); a student's row carries his VE job role
    JR910 = ['CON-Q0102', 'SSC-Q2212', 'BWS-Q0101', 'RAS-Q0101', 'MEP-Q0202']; JR1112 = ['RAS-Q0104', 'MEP-Q0211', 'BWS-Q0102', 'SSC-Q2210', 'ASC-Q1402']
    jrs = {u: (JR910[k % len(JR910)], JR1112[k % len(JR1112)]) for k, u in enumerate(pick)}
    BL = ['CHINHAT', 'BAKSHI KA TALAB', 'KAKORI', 'MAL', 'MALIHABAD', 'MOHANLALGANJ', 'SAROJINI NAGAR', 'GOSAINGANJ']
    blk = {u: (sch.get(u, [0, 0, 0, ''])[3] or BL[k % len(BL)]) for k, u in enumerate(pick)}
    ws.append(H); pen = 30000000000; n = 0
    for u in pick:
        s = sch.get(u, [u, 'DEMO SCHOOL ' + u, 'LUCKNOW', ''])
        for cls in (9, 10, 11, 12):
            for sec in (['A', 'B'] if cls in (9, 11) else ['A']):
                for i in range(random.randint(28, 42)):
                    g = random.choice('MMMFF'); fn = random.choice(BOYS if g == 'M' else GIRLS); sur = random.choice(SUR)
                    age = cls + 5 + random.choice([0, 0, 0, 1, 1, -0])
                    dob = datetime.date(y - age, random.randint(1, 12), random.randint(1, 28))
                    pen += random.randint(1, 999); n += 1
                    ws.append(['0' + u, s[1], s[2], blk[u], cls, sec, (fn + ' ' + sur).upper(), g, dob.strftime('%d/%m/%Y'),
                               (random.choice(MEN) + ' ' + sur).upper(), (random.choice(WOMEN) + ' ' + ('Devi' if random.random() < .5 else sur)).upper(),
                               random.choice(CATS), 'Yes' if random.random() < .02 else 'No', str(pen) if random.random() < .9 else '', 'SRN' + str(n).zfill(6), '', jrs[u][0] if cls <= 10 else jrs[u][1]])
    ws2 = wb.create_sheet('Schools')
    ws2.append(['UDISE', 'School', 'District', 'Block', 'HOS Name', 'HOS Mobile', 'Funding (Samagra / PM Shri)', 'School Category', 'Management', 'VE Approval Year', 'VE Job Roles'])
    for u in pick:
        s = sch.get(u, [u, 'DEMO SCHOOL ' + u, 'LUCKNOW', ''])
        ws2.append(['0' + u, s[1], s[2], blk[u], 'DEMO PRINCIPAL ' + u[-3:], '', random.choice(['Samagra Shiksha', 'Samagra Shiksha', 'PM Shri']), 'Secondary / Sr. Secondary', 'Govt.', random.choice(['2014-15', '2017-18', '2019-20', '2022-23']), ', '.join(jrs[u])])
    for w in (ws, ws2):
        for c in w[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='1D3256'); c.alignment = Alignment(wrap_text=True)
        w.freeze_panes = 'A2'
        for col in w.columns: w.column_dimensions[col[0].column_letter].width = 16
    ws3 = wb.create_sheet('पढ़ें')
    for line in ['यह डेमो सूची है – नाम काल्पनिक हैं। विभाग की असली सूची इसी कॉलम-क्रम में Admin App → "विभाग की सूची" से अपलोड करें।',
                 'Students: हर छात्र की एक पंक्ति (कक्षा 9–12)। UDISE 11 अंक (0 से शुरू) या 10 अंक – दोनों चलेंगे।',
                 'पहचान: PEN → नहीं तो SRN → नहीं तो स्कूल + नाम + पिता + जन्म-तिथि। हर छात्र की KP ID अपने-आप बनती है और हर साल वही रहती है।',
                 'Job Role Code: छात्र का VE जॉब रोल (जैसे CON-Q0102 या CON/Q0102)। VT ऐप में उस स्कूल के यही जॉब रोल दिखेंगे; कॉलम खाली हो तो सेक्टर के सारे।',
                 'Schools: स्कूल व प्रधानाचार्य (HOS) का विवरण, फ़ंडिंग (Samagra / PM Shri), VE Job Roles (स्कूल में स्वीकृत जॉब रोल, कॉमा से)।',
                 'VT ऐप में स्कूल सिर्फ़ इसी सूची से चुना जाता है (UDISE के 2–3 अंक या नाम से खोज)। स्कूल न मिले तो VT Admin को अनुरोध भेजता है।']:
        ws3.append([line])
    ws3.column_dimensions['A'].width = 120
    wb.save(out); print(out, n, 'students', len(pick), 'schools')
main()
