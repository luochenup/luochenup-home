import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { renderProjects } from './projects.mjs';
import { checkEmoji, isRevision, sha256 } from './release-checks.mjs';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
const assetsDir = join(root, 'assets');
const outputAssets = join(output, 'assets');

const fingerprint = data => sha256(data).slice(0, 10);
const revision = process.env.VERCEL_GIT_COMMIT_SHA || process.env.HOME_REVISION || 'local';
if (!isRevision(revision) && (revision !== 'local' || process.env.VERCEL_ENV === 'production')) {
  throw new Error('Invalid or missing homepage revision. Check VERCEL_GIT_COMMIT_SHA.');
}
const emoji = readFileSync(join(root, 'owo.json'));
const emojiDigest = checkEmoji(emoji);

function replaceRequired(text, from, to, file) {
  if (!text.includes(from)) throw new Error(`${file}: expected to find ${from}`);
  return text.replaceAll(from, () => to);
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

// 2. Fingerprint styles and scripts after resolving their own asset references.
const read = file => readFileSync(join(root, file), 'utf8');
const files = new Map();
function bundle(file) {
  const text = rewriteAssetRefs(read(file));
  const ext = extname(file);
  const path = `assets/${file.slice(0, -ext.length)}.${fingerprint(text)}${ext}`;
  files.set(path, text);
  return `/${path}`;
}
const stylesheet = bundle('style.css');
const scripts = {
  'index.html': 'main.js',
  'projects/index.html': 'projects.js',
};

// 3. Render the catalog before rewriting asset URLs, including all screenshot links.
for (const file of ['index.html', '404.html', 'projects/index.html']) {
  let html = replaceRequired(read(file), '</head>',
    `  <meta name="home-revision" content="${revision}">\n  <meta name="home-owo-sha256" content="${emojiDigest}">\n</head>`, file);
  if (file === 'projects/index.html') {
    const projects = JSON.parse(read('data/projects.json'));
    html = replaceRequired(html, '<!-- PROJECTS -->', renderProjects(projects), file);
  }
  const prefix = file === 'index.html' ? '' : '/';
  html = replaceRequired(html, `href="${prefix}style.css"`, `href="${stylesheet}"`, file);
  const script = scripts[file];
  if (script) html = replaceRequired(html, `src="${prefix}${script}"`, `src="${bundle(script)}"`, file);
  files.set(file, rewriteAssetRefs(html));
}

// 4. Fail the build instead of shipping a missing or unhashed reference.
for (const [file, text] of files) {
  for (const [, name] of text.matchAll(/assets\/([A-Za-z0-9._-]+)/g)) {
    if (!outputNames.has(name) && !files.has(`assets/${name}`)) {
      throw new Error(`${file}: references missing asset assets/${name}`);
    }
  }
}
mkdirSync(join(output, 'projects'), { recursive: true });
for (const [file, text] of files) writeFileSync(join(output, file), text);
// Keep root discovery files in the deployed output, not just the source tree.
for (const file of ['edgeone.json', 'robots.txt', 'sitemap.xml']) {
  writeFileSync(join(output, file), readFileSync(join(root, file)));
}
// Twikoo loads this emoji table from the root domain (EMOTION_CDN=https://luochenup.cn/owo.json).
writeFileSync(join(output, 'owo.json'), emoji);

console.log(`Built static site in ${output}`);
console.log(`  ${assetNames.size} fingerprinted assets, ${[...files.keys()].join(', ')}`);
