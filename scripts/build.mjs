import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
const assetsDir = join(root, 'assets');
const outputAssets = join(output, 'assets');

const fingerprint = data => createHash('sha256').update(data).digest('hex').slice(0, 10);

function replaceRequired(text, from, to, file) {
  if (!text.includes(from)) throw new Error(`${file}: expected to find ${from}`);
  return text.replaceAll(from, to);
}

rmSync(output, { recursive: true, force: true });
mkdirSync(outputAssets, { recursive: true });

// 1. Copy every asset under a content-hashed name, e.g. orbit-wide.5d99082035.webp.
//    Changing a file changes its URL, so the long-lived cache headers stay safe.
const assetNames = new Map();
const outputNames = new Set();
for (const name of readdirSync(assetsDir).sort()) {
  const source = join(assetsDir, name);
  if (!statSync(source).isFile()) throw new Error(`assets/${name}: only files are supported at the top level of assets/`);
  const data = readFileSync(source);
  const ext = extname(name);
  // Drop a hash left over from an earlier manual rename, so the name never stacks hashes.
  const prefix = name.slice(0, -ext.length).replace(/\.[0-9a-f]{10,}$/, '');
  const hashed = `${prefix}.${fingerprint(data)}${ext}`;
  if (outputNames.has(hashed)) throw new Error(`assets/${name}: name collision for ${hashed}`);
  outputNames.add(hashed);
  writeFileSync(join(outputAssets, hashed), data);
  assetNames.set(name, hashed);
}

// Longest names first so one filename cannot partially rewrite another.
const assetPairs = [...assetNames].sort((a, b) => b[0].length - a[0].length);
function rewriteAssetRefs(text) {
  let result = text;
  for (const [from, to] of assetPairs) result = result.replaceAll(`assets/${from}`, `assets/${to}`);
  return result;
}

// 2. Rewrite local asset references in HTML, CSS and JS, and fingerprint the CSS/JS too
//    so a stale cached script can never point at the previous build's hashed images.
const index = rewriteAssetRefs(readFileSync(join(root, 'index.html'), 'utf8'));
const notFound = rewriteAssetRefs(readFileSync(join(root, '404.html'), 'utf8'));
const css = rewriteAssetRefs(readFileSync(join(root, 'style.css'), 'utf8'));
const js = rewriteAssetRefs(readFileSync(join(root, 'main.js'), 'utf8'));

const cssName = `style.${fingerprint(css)}.css`;
const jsName = `main.${fingerprint(js)}.js`;
writeFileSync(join(outputAssets, cssName), css);
writeFileSync(join(outputAssets, jsName), js);

const html = replaceRequired(index, 'href="style.css"', `href="assets/${cssName}"`, 'index.html');
const page = replaceRequired(html, 'src="main.js"', `src="assets/${jsName}"`, 'index.html');
writeFileSync(join(output, 'index.html'), page);
writeFileSync(join(output, '404.html'), notFound);
writeFileSync(join(output, 'edgeone.json'), readFileSync(join(root, 'edgeone.json')));
// Twikoo loads this emoji table from the root domain (EMOTION_CDN=https://luochenup.cn/owo.json).
writeFileSync(join(output, 'owo.json'), readFileSync(join(root, 'owo.json')));

// 3. Fail the build instead of shipping a dangling or unhashed asset reference.
for (const [file, text] of [
  ['index.html', page],
  ['404.html', notFound],
  [`assets/${cssName}`, css],
  [`assets/${jsName}`, js],
]) {
  for (const [, name] of text.matchAll(/assets\/([A-Za-z0-9._-]+)/g)) {
    if (!existsSync(join(outputAssets, name))) throw new Error(`${file}: references missing asset assets/${name}`);
  }
}

console.log(`Built static site in ${output}`);
console.log(`  ${assetNames.size} fingerprinted assets, ${cssName}, ${jsName}`);
