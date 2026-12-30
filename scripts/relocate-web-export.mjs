// Makes the static web export relocatable: Expo emits root-absolute asset URLs
// ("/_expo/...", "/assets/...") which break when dist/ is opened directly from disk
// or hosted under a sub-path. Rewriting them to relative URLs keeps `npx serve dist`,
// GitHub Pages, and double-clicking dist/index.html all working.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const indexPath = path.join(dist, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error(`[web-relocate] missing ${indexPath} – run "npx expo export --platform web" first`);
  process.exit(1);
}

let index = fs.readFileSync(indexPath, 'utf8');
index = index.replace(/(src|href)="\/(_expo\/[^"]+)"/g, '$1="./$2"');
index = index.replace('<html lang="en">', '<html lang="fr">');
fs.writeFileSync(indexPath, index);

const bundleDir = path.join(dist, '_expo', 'static', 'js', 'web');
let touched = 0;
for (const file of fs.readdirSync(bundleDir).filter(name => name.endsWith('.js'))) {
  const bundlePath = path.join(bundleDir, file);
  let bundle = fs.readFileSync(bundlePath, 'utf8');
  const before = bundle;
  bundle = bundle.replace(/(["'`])\/assets\//g, '$1./assets/');
  // Async route/chunk map entries (e.g. the lazy web-only Studio layer) are emitted as
  // root-absolute "/_expo/static/js/web/…" too; make them relative for file:// and sub-paths.
  bundle = bundle.replace(/(["'`])\/_expo\//g, '$1./_expo/');
  if (bundle !== before) {
    fs.writeFileSync(bundlePath, bundle);
    touched += 1;
  }
}
// The Studio CSS references its art with root-absolute "/art/..." URLs. The CSS lives two
// levels below dist/ (_expo/static/css), so rewrite them to ../../../art/... for file:// use.
const cssDir = path.join(dist, '_expo', 'static', 'css');
let cssTouched = 0;
if (fs.existsSync(cssDir)) {
  for (const file of fs.readdirSync(cssDir).filter(name => name.endsWith('.css'))) {
    const cssPath = path.join(cssDir, file);
    let css = fs.readFileSync(cssPath, 'utf8');
    const before = css;
    css = css.replace(/url\((["']?)\/art\//g, 'url($1../../../art/');
    if (css !== before) {
      fs.writeFileSync(cssPath, css);
      cssTouched += 1;
    }
  }
}
console.log(`[web-relocate] index.html patched, ${touched} bundle(s) and ${cssTouched} stylesheet(s) rewritten in ${dist}`);
