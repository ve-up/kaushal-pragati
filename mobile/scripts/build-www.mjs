// Copies the VT web app (../app) into ./www for the APK. Admin, dashboard and verify stay on GitHub Pages only.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', '..', 'app'), out = join(here, '..', 'www');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const skip = new Set(['admin', 'dashboard', 'verify', 'download', 'sw.js', 'manifest.webmanifest']);
for (const name of ['index.html', 'config.js', 'kpupdate.js', 'js', 'css', 'icons', 'data', 'fonts', 'img']) {
  if (skip.has(name) || !existsSync(join(src, name))) continue;
  cpSync(join(src, name), join(out, name), { recursive: true });
}
// mark the build as the APK build (used by js/native.js)
const idx = join(out, 'index.html');
writeFileSync(idx, readFileSync(idx, 'utf8').replace('<head>', '<head>\n<script>window.KP_APK=true;</script>'));
console.log('www ready:', out);
