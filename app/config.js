// Kaushal Pragati – configuration
// Paste the Apps Script Web App URL (ending in /exec) below after deployment.
window.KP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbwtnJ2UBNh0eiscXkuRrvyVs_enIKy7FgMssKyJ3HbWjQbfSjiMHdJdi1Lr8PgVf80/exec',
  APP_VERSION: '2.0.1',
  PAGES_URL: 'https://ve-up.github.io/kaushal-pragati/',   // dashboard / admin / verify / apk-version.json
  OFFLINE_LOGIN_DAYS: 30,      // must come online at least once in these many days
  BACKDATE_DAYS: 2,            // daily session entry window (V1)
  REMINDER_HOURS: 48,          // reminder when no entry / unsynced for this long
  LATE_HOUR: 18                // entries after 6 pm are marked late (W7)
};
