# कौशल प्रगति (Kaushal Pragati) v2.0

व्यावसायिक शिक्षा (VE), उत्तर प्रदेश – VT का Android ऐप, डैशबोर्ड, Admin App और सत्यापन पेज।

| भाग | कहाँ |
|---|---|
| VT ऐप | Android APK – `https://github.com/ve-up/kaushal-pragati/releases/latest/download/KaushalPragati.apk` (Play Store पर नहीं; WhatsApp / Drive लिंक से बाँटें) |
| ऐप डाउनलोड पेज | `https://ve-up.github.io/kaushal-pragati/download/` |
| डैशबोर्ड | `https://ve-up.github.io/kaushal-pragati/dashboard/` |
| Admin App | `https://ve-up.github.io/kaushal-pragati/admin/` |
| सत्यापन (VC / DIOS) | `https://ve-up.github.io/kaushal-pragati/verify/` |
| सवाल-जवाब | `https://ve-up.github.io/kaushal-pragati/faq/` |
| सर्वर | Google Sheet + Apps Script (`gas/`) |

## पहली बार चालू करना – आपके 3 काम

### 1. नई Google Sheet + Apps Script (सर्वर)
1. Google Drive में नई Sheet बनाएँ: **"Kaushal Pragati v2.0 – Data"**।
2. **Extensions → Apps Script** खोलें। `gas/` फ़ोल्डर की सातों फ़ाइलें (`Code.gs`, `Admin.gs`, `Admin2.gs`, `Calc.gs`, `Dept.gs`, `Snapshot.gs`, `SnapV2.gs`) उसी नाम से बनाकर पेस्ट करें। (`Dashboard.gs` पुरानी शीट-डैशबोर्ड है – ज़रूरत न हो तो न डालें।)
3. **पाठ्यक्रम (157 जॉब रोल):** `curriculum/KP_Curriculum_Master_v2.xlsx` को Drive पर अपलोड करें → खोलें → **File → Save as Google Sheets**। नई शीट के URL से उसकी ID कॉपी करें।
   Apps Script में **Project Settings → Script Properties → Add**: `CUR_SHEET_ID` = वह ID।
4. ऊपर फ़ंक्शन सूची से **`setupSheet`** चुनकर **Run** करें (अनुमति माँगे तो Allow)। सारे टैब, नियम, Super Admin और रोज़/घंटे के काम (triggers) बन जाएँगे।
5. **Admin_Users** टैब में `kp_superadmin` की पंक्ति में *Password (plain)* कॉलम में अस्थायी पासवर्ड लिखें – पहले लॉगिन पर नया पासवर्ड बनाना होगा और यह कॉलम अपने-आप खाली हो जाएगा।
6. **Deploy → New deployment → Web app** – *Execute as: Me*, *Who has access: Anyone* → **Deploy**। मिला हुआ `/exec` वाला URL मुझे भेजें (या खुद `app/config.js` में `API_URL` पर लगाएँ और commit करें)।

### 2. GitHub Secrets (APK पर हस्ताक्षर)
Repo → **Settings → Secrets and variables → Actions → New repository secret** – ये चार:

| नाम | मान |
|---|---|
| `KP_KEYSTORE_B64` | `KP_KEYSTORE_B64.txt` फ़ाइल की पूरी लाइन |
| `KP_KEYSTORE_PASSWORD` | `passwords.txt` में लिखा |
| `KP_KEY_PASSWORD` | `passwords.txt` में लिखा |
| `KP_KEY_ALIAS` | `kp` |

> ⚠ keystore (`kaushal-pragati-release.jks`) और पासवर्ड **कभी repo में न डालें**। दो सुरक्षित जगह रखें (जैसे संस्था का Drive + पेन-ड्राइव)। यह खो गई तो नया APK पुराने के ऊपर अपडेट नहीं होगा – सबको ऐप हटाकर दोबारा लगाना पड़ेगा।

### 3. GitHub Pages
Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**। अगला push होते ही डैशबोर्ड / Admin / डाउनलोड पेज चालू।

## नया APK कैसे बनता है
1. `app/apk-version.json` में `version` (जैसे `2.0.1`) और `code` (जैसे `20001`) बढ़ाएँ; ज़रूरी अपडेट हो तो `min` भी।
2. `app/config.js` में `APP_VERSION` वही करें।
3. Commit करके टैग लगाएँ: `git tag v2.0.1 && git push --tags` (या GitHub → Actions → **Build APK → Run workflow**)।
4. 10–15 मिनट में Releases में `KaushalPragati.apk` आ जाएगा। फ़ोन वाले ऐप खुलने पर खुद "नया APK डाउनलोड करें" बताएँगे।

## चालू करने के बाद (Admin App में)
1. **विभाग की सूची** → छात्र सूची अपलोड (जब तक असली सूची न आए, `KP_Dept_List_Template.xlsx` डेमो सूची है; *Job Role Code* कॉलम से स्कूल के जॉब रोल तय होते हैं) और स्कूल सूची (प्रधानाचार्य, फ़ंडिंग, *VE Job Roles*)।
2. **सूचियाँ → VTP** – VT सेटअप की VTP ड्रॉप-डाउन। **Users** → हर VT का खाता (User ID, नाम, मोबाइल, पासवर्ड)। स्कूल, VTP, सेक्टर, जॉब रोल VT खुद ऐप में चुनता है – स्कूल सिर्फ़ विभाग की सूची से (UDISE के 2–3 अंक या नाम से खोज)। स्कूल सूची में न हो तो VT का अनुरोध **अनुरोध** टैब में आता है।
3. **स्थान / विशेषज्ञ** → ब्लॉक-स्तर उद्योग व वक्ता सूची (टेम्पलेट से)।
4. **अवकाश कैलेंडर**, **गणना नियम → फ़ीचर स्विच** देखें।
5. VT को डाउनलोड पेज का लिंक WhatsApp पर भेजें।

## फ़ोल्डर
* `app/` – वेब फ़ाइलें (VT ऐप का कोड भी यहीं; `mobile/` इसे APK में बदलता है)
* `mobile/` – Capacitor (Android) प्रोजेक्ट, पैकेज `veup.kaushalpragati`, Android 8+
* `gas/` – Apps Script सर्वर
* `curriculum/` – पाठ्यक्रम मास्टर (157 जॉब रोल)
* `tools/` – डेमो सूची बनाने की स्क्रिप्ट; `old-url-redirect/` – पुराने पते पर लगाने के लिए सूचना पेज
* `.github/workflows/` – APK बनाना और Pages पर डालना

## v2.0 में क्या नया है
विभाग की छात्र-सूची से छात्र चुनना (स्थायी KP ID, टकराव पर स्थानांतरण अनुरोध, सुधार अनुरोध, VE स्थिति), प्रगति टैब, ऊपर ⚙ Settings, लॉगिन पेज पर FAQ व टिकट, Hands on Practice / इंडस्ट्री विज़िट (LO-वार, परिवहन, सुपरवाइज़र, मुख्य सीख, स्टाइपेंड, बीच में छोड़ा), CCE मासिक व LO-वार, ब्लॉक-स्तर स्थान/विशेषज्ञ मास्टर (स्थान-ID, दूरी), दिन-लॉग (अवकाश प्रकार, गैर-शिक्षण काम), मासिक उपस्थिति रिपोर्ट, पाठ्य-पुस्तक, Exit Survey, 157 जॉब रोल पाठ्यक्रम; डैशबोर्ड में दायरा पट्टी, मुख्य बातें व कार्रवाई, तुलना व टॉप/बॉटम 5, सूचियाँ, एक साथ कई VT को टिप्पणी, मासिक निदेशालय रिपोर्ट, प्रधानाचार्य सार; Admin में विभाग सूची अपलोड, अनुरोध, कैलेंडर, टेस्ट एंट्री अलग करना, नई भूमिकाएँ (PMU, VC, HOS), फ़ीचर स्विच, 30 दिन पर खाता रोकना।
