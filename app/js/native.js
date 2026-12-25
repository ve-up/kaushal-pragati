/* Kaushal Pragati v2.0 – Android (Capacitor) bridge.
   In the web version (GitHub Pages) this file does nothing.
   In the APK it replaces the few browser features that an Android WebView lacks:
   file download, share, print, reminder notifications, the back button and the GPS permission. */
(function () {
  'use strict';
  var C = window.Capacitor;
  window.IS_APK = !!(window.KP_APK && C && C.isNativePlatform && C.isNativePlatform());
  if (!window.IS_APK) return;
  var P = C.Plugins || {};

  function b64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1] || ''); };
      r.onerror = rej; r.readAsDataURL(blob);
    });
  }
  /* write a file into the app cache and open the Android share sheet (save to Files / Drive / WhatsApp …) */
  function saveAndShare(name, blob, title) {
    if (!P.Filesystem || !P.Share) { toast('Share not available'); return Promise.resolve(); }
    return b64(blob).then(function (data) {
      return P.Filesystem.writeFile({ path: name, data: data, directory: 'CACHE' });
    }).then(function (w) {
      return P.Share.share({ title: title || name, url: w.uri, dialogTitle: title || name });
    }).catch(function (e) { if (!/cancel/i.test(String(e && e.message))) toast(L('फ़ाइल नहीं बन सकी: ', 'Could not save file: ') + (e && e.message)); });
  }
  window.KPN = { saveAndShare: saveAndShare };

  window.downloadFile = function (name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain' });
    return saveAndShare(name, blob, name);
  };
  window.shareText = function (text) {
    if (P.Share) return P.Share.share({ text: text, dialogTitle: L('भेजें', 'Share') }).catch(function () {});
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  };
  /* WebView cannot print: we make a self-contained HTML copy of the page and share it –
     opened in Chrome it can be printed or saved as PDF */
  window.print = function () {
    var css = [].slice.call(document.querySelectorAll('style')).map(function (s) { return s.textContent; }).join('\n');
    var linked = '';
    try { [].slice.call(document.styleSheets).forEach(function (ss) { try { [].slice.call(ss.cssRules).forEach(function (r) { linked += r.cssText + '\n'; }); } catch (e) {} }); } catch (e) {}
    var main = document.getElementById('main'); if (!main) return;
    var html = '<!doctype html><html lang="' + document.documentElement.lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>कौशल प्रगति</title><style>' + linked + css +
      ' .btn,.btns,#bottomnav,#topbar{display:none!important} body{background:#fff}</style></head><body><main id="main">' + main.innerHTML + '</main><script>setTimeout(function(){window.print()},600)<\/script></body></html>';
    var d = new Date(), stamp = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
    saveAndShare('KP_' + stamp + '.html', new Blob([html], { type: 'text/html' }), L('PDF / प्रिंट – Chrome में खोलें', 'PDF / print – open in Chrome'));
  };

  /* reminders: Android local notification instead of the browser one */
  window.maybeNotify = function () {
    try {
      if (!P.LocalNotifications || localStorage.getItem('kp_notif_on') !== '1') return;
      var last = Number(localStorage.getItem('kp_notified') || 0); if (Date.now() - last < CFG.REMINDER_HOURS * 36e5) return;
      var r = typeof reminders === 'function' ? reminders() : []; if (!r.length) return;
      localStorage.setItem('kp_notified', Date.now());
      P.LocalNotifications.schedule({ notifications: [{ id: 1, title: L('कौशल प्रगति – अनुस्मारक', 'Kaushal Pragati – reminder'), body: r[0], schedule: { at: new Date(Date.now() + 1000) } }] }).catch(function () {});
    } catch (e) {}
  };
  window.KPN.askNotif = function () {
    if (!P.LocalNotifications) return Promise.resolve(false);
    return P.LocalNotifications.requestPermissions().then(function (p) {
      var ok = p && p.display === 'granted'; localStorage.setItem('kp_notif_on', ok ? '1' : '0'); return ok;
    }).catch(function () { return false; });
  };
  window.KPN.notifOn = function () { return localStorage.getItem('kp_notif_on') === '1'; };

  /* GPS: ask Android for location permission once (the WebView then answers navigator.geolocation) */
  if (P.Geolocation && P.Geolocation.requestPermissions) {
    window.KPN.askGeo = function () { return P.Geolocation.requestPermissions().catch(function () {}); };
    document.addEventListener('DOMContentLoaded', function () { setTimeout(window.KPN.askGeo, 2500); });
  }

  /* Android back button: go back inside the app; on the home page ask before closing */
  if (P.App) {
    P.App.addListener('backButton', function () {
      if (document.getElementById('modal') && !document.getElementById('modal').classList.contains('hidden')) { closeModal(); return; }
      var top = (location.hash || '#dashboard').slice(1).split('/')[0];
      if (top && top !== 'dashboard' && top !== 'login') { history.back(); return; }
      if (window._kpExitAsk && Date.now() - window._kpExitAsk < 2500) { P.App.exitApp(); return; }
      window._kpExitAsk = Date.now(); toast(L('बंद करने के लिए फिर से "पीछे" दबाएँ', 'Press back again to close'));
    });
  }
  /* open links to WhatsApp / Drive / GitHub outside the app */
  window.KPN.openOut = function (url) { if (P.Browser) return P.Browser.open({ url: url }); window.open(url, '_blank'); };
})();
