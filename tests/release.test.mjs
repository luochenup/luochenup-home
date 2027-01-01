import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { blogOrigin, checkBlogAccess, checkEmoji, checkRelease, sha256, siteOrigin } from '../scripts/release-checks.mjs';

const revision = 'a'.repeat(40);
const emoji = JSON.stringify({ 常用: { type: 'emoji', container: [{ icon: '😊' }] } });
function page(id, version = revision) {
  return '<meta name="home-revision" content="' + version + '">' +
    '<meta name="home-owo-sha256" content="' + sha256(emoji) + '"><main id="' + id + '"></main>';
}

test('checks the exact revision, rendered page and emoji payload, including the local 404', () => {
  const valid = { home: page('home'), projects: page('projects'), notFound: page('main'), emoji };
  checkRelease(valid, revision);
  const check = patch => () => checkRelease({ ...valid, ...patch }, revision);
  assert.throws(() => checkRelease(valid, 'local'), /提交版本/);
  assert.throws(check({ home: '<main id="home"></main>' }), /首页缺少版本/);
  assert.throws(check({ projects: page('projects', 'b'.repeat(40)) }), /项目页仍是/);
  assert.throws(check({ projects: page('projects') + '<!-- PROJECTS -->' }), /模板/);
  assert.throws(check({ notFound: page('home') }), /404/);
  assert.throws(check({ emoji: emoji.replace('😊', '😃') }), /owo.json/);
});

test('allows the blog to read only the public emoji table cross-origin', () => {
  const headers = JSON.parse(readFileSync(resolve(import.meta.dirname, '../vercel.json'))).headers;
  const rules = headers.filter(rule => rule.headers.some(header => header.key === 'Access-Control-Allow-Origin'));
  assert.deepEqual(rules.map(rule => rule.source), ['/owo.json']);
  const origin = rules[0].headers.find(header => header.key === 'Access-Control-Allow-Origin').value;
  assert.equal(origin, blogOrigin);
  checkBlogAccess(origin);
  assert.throws(() => checkBlogAccess(null), /跨域/);
  assert.throws(() => checkBlogAccess('https://other.invalid'), /跨域/);
});

test('rejects invalid emoji groups and invalid deployment URL settings', () => {
  assert.equal(checkEmoji(Buffer.from(emoji)), sha256(emoji));
  for (const data of ['{}', '[]', 'null', '{"猫":{"container":[{"icon":" "}]}}', 'not json']) {
    assert.throws(() => checkEmoji(data));
  }
  assert.equal(siteOrigin('https://luochenup.cn/'), 'https://luochenup.cn');
  assert.equal(siteOrigin('http://127.0.0.1:8081'), 'http://127.0.0.1:8081');
  for (const url of ['file:///tmp', 'https://example.test/path', 'https://id:pass@example.test', 'https://x/?key=value', 'http://x:0/', '']) {
    assert.throws(() => siteOrigin(url), /HOME_DEPLOY_SITE_URL/);
  }
});

// Every git command runs in a private test directory with no inherited repo or SSH
// configuration. Only the local transport below can reach the temporary bare repo.
function fixture(t) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'home-test-')));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const cwd = join(temp, 'home');
  const remote = join(temp, 'remote.git');
  const source = resolve(import.meta.dirname, '..');
  mkdirSync(cwd);
  const path = file => join(cwd, file);
  const env = {
    PATH: process.env.PATH, HOME: temp, TMPDIR: temp, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_ALLOW_PROTOCOL: 'ssh', GIT_SSH_VARIANT: 'simple', GIT_SSH_COMMAND: '"' + join(temp, 'local-transport') + '"',
    HOME_DEPLOY_SITE_URL: 'http://127.0.0.1:1', HOME_DEPLOY_WAIT_SECONDS: '0',
  };
  writeFileSync(join(temp, 'local-transport'), [
    '#!/bin/sh', 'set -eu', 'case "$*" in',
    '  *git-upload-pack*) exec git upload-pack "$HOME/remote.git" ;;',
    '  *git-receive-pack*) exec git receive-pack "$HOME/remote.git" ;;',
    '  *) exit 64 ;;', 'esac', '',
  ].join('\n'), { mode: 0o755 });
  const git = (...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();
  const bare = (...args) => git('--git-dir=' + remote, ...args);
  const write = (name, text) => writeFileSync(path(name), text);
  const run = (args, extra = {}) => promisify(execFile)(process.execPath, ['scripts/deploy.mjs', ...args], {
    cwd, env: { ...env, ...extra }, timeout: 30_000, encoding: 'utf8',
  });
  for (const name of ['deploy.sh', 'scripts', 'package.json', 'package-lock.json', 'assets', 'index.html',
    'projects', 'data', 'owo.json', '404.html', 'style.css', 'main.js', 'projects.js', 'edgeone.json', 'vercel.json',
    'robots.txt', 'sitemap.xml', '.gitignore']) {
    cpSync(join(source, name), path(name), { recursive: true });
  }
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Offline test');
  git('add', '-A');
  git('commit', '-qm', 'initial');
  git('init', '--bare', '-q', '-b', 'main', remote);
  git('remote', 'add', 'origin', 'git@github.com:luochenup/luochenup-home.git');
  git('push', '-qu', 'origin', 'main');
  return { temp, env, path, git, bare, write, run };
}

test('build ships crawler discovery files matching the public pages and their canonical links', t => {
  const { path, env } = fixture(t);
  execFileSync(process.execPath, ['scripts/build.mjs'], {
    cwd: path(''), env: { ...env, HOME_REVISION: revision },
  });
  const readBuild = file => readFileSync(path('dist/' + file), 'utf8');
  const robots = readBuild('robots.txt');
  const sitemap = readBuild('sitemap.xml');
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Sitemap: https:\/\/luochenup\.cn\/sitemap\.xml$/m);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/m);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(urls, ['https://luochenup.cn/', 'https://luochenup.cn/projects/']);
  const home = readBuild('index.html');
  const projects = readBuild('projects/index.html');
  for (const [html, canonical] of [[home, urls[0]], [projects, urls[1]]]) {
    const links = [...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)];
    assert.deepEqual(links.map(match => match[1]), [canonical]);
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/i);
    assert.match(html, /<a[^>]+href="\/"/);
    assert.match(html, /<a[^>]+href="\/projects\/"/);
  }
  const notFound = readBuild('404.html');
  assert.match(notFound, /<meta name="robots" content="noindex, nofollow">/);
  checkRelease({ home, projects, notFound, emoji: readBuild('owo.json') }, revision);
});

test('build exposes a single direct public resource link on the homepage only', t => {
  const { path, env } = fixture(t);
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: path(''), env });
  const readBuild = file => readFileSync(path('dist/' + file), 'utf8');
  const home = readBuild('index.html');
  const host = /teleg[.]new[.]tg/gi;
  assert.equal(home.match(host)?.length, 1);
  const link = home.match(/<a\b([^>]*\shref\s*=\s*["']https:\/\/teleg\.new\.tg\/["'][^>]*)>([\s\S]*?)<\/a>/i);
  assert.ok(link, 'use a plain anchor to the public landing page');
  assert.match(link[1], /\sreferrerpolicy\s*=\s*["']no-referrer["']/i);
  assert.doesNotMatch(link[1], /\s(?:data-dialog|target|onclick|download|ping)(?=[\s=]|$)/i);
  assert.match(link[2], /TG 群资源与限时活动/);
  assert.match(link[2], /工具 · 教程 · 群内福利/);
  assert.match(link[2], /查看群内目录/);
  assert.match(link[2], /加入资源共享群并完成验证后查看/);
  for (const page of ['projects/index.html', '404.html']) assert.doesNotMatch(readBuild(page), host);
  for (const asset of readdirSync(path('dist/assets'))) {
    if (/\.(js|css)$/.test(asset)) assert.doesNotMatch(readBuild('assets/' + asset), host, asset);
  }
});

test('default preview leaves real index, commits, objects, ignored files and dist intact', async t => {
  const { temp, git, path, write, run, bare } = fixture(t);
  mkdirSync(path('dist'));
  mkdirSync(path('.blogops'));
  write('dist/index.html', 'existing build');
  write('.blogops/local', 'local only');
  write('.env.local', 'local only');
  write('中文 文件.md', 'first');
  git('add', '中文 文件.md');
  write('中文 文件.md', 'second');
  const before = () => [git('rev-parse', 'HEAD'), bare('rev-parse', 'main'), git('count-objects', '-v'),
    sha256(readFileSync(path('.git/index'))), readFileSync(path('dist/index.html'), 'utf8')];
  const original = before();
  assert.match((await run([])).stdout, /隔离预演通过，未推送/);
  assert.deepEqual(before(), original);
  assert(!readdirSync(temp).some(name => name.startsWith('luochenup-home-')));
  await assert.rejects(run(['--publish']), /只暂存了部分修改/);
});

test('build rejects broken references, invalid source files and invalid production revisions', async t => {
  const { git, path, run, env, bare, write } = fixture(t);
  const head = git('rev-parse', 'HEAD');
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.mjs'], {
    cwd: path(''), env: { ...env, VERCEL_ENV: 'production' }, stdio: 'pipe',
  }), /VERCEL_GIT_COMMIT_SHA/);
  appendFileSync(path('index.html'), '<img src="assets/missing.webp">');
  await assert.rejects(run(['--publish']), /missing asset/);
  assert.equal(git('rev-parse', 'HEAD'), head);
  assert.equal(bare('rev-parse', 'main'), head);
  write('local.p12', 'fixture');
  await assert.rejects(run(['--dry-run']), /不可发布/);
  rmSync(path('local.p12'));
  symlinkSync('index.html', path('link.html'));
  await assert.rejects(run(['--dry-run']), /符号链接/);
});

test('refuses stale confirmations, unexpected remotes, partial history and unsupported modes', async t => {
  const { git, bare, run, write } = fixture(t);
  const initial = bare('rev-parse', 'main');
  write('note.md', 'changed after confirmation');
  await assert.rejects(run(['--publish'], { HOME_DEPLOY_REVIEW_ID: '0'.repeat(64) }), /清单后重新确认/);
  await assert.rejects(run(['--fast']), /用法/);
  git('update-ref', 'refs/remotes/origin/main', initial);
  write('private.p12', 'test');
  git('add', 'private.p12');
  git('commit', '-qm', 'files');
  git('rm', '-q', 'private.p12');
  git('commit', '-qm', 'remove');
  await assert.rejects(run(['--publish']), /不可发布/);
  git('remote', 'set-url', '--push', 'origin', 'git@github.com:luochenup/other.git');
  await assert.rejects(run(['--publish']), /origin/);
  assert.equal(bare('rev-parse', 'main'), initial);
});

test('publishes only the built snapshot, preserves subsequent edits and verifies exactly that commit', async t => {
  const { git, bare, run, path, write } = fixture(t);
  const initial = bare('rev-parse', 'main');
  write('notes.md', 'confirmed');
  writeFileSync(path('../remote.git/hooks/pre-receive'),
    '#!/bin/sh\nprintf "newer" > "$HOME/home/notes.md"\n', { mode: 0o755 });
  let stale = false;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const current = bare('rev-parse', 'main');
    if (url.pathname === '/projects/') return res.writeHead(308, { Location: '/projects' }).end();
    if (url.pathname === '/owo.json' && !url.search && req.headers.origin === blogOrigin) return res.end(emoji);
    if (url.pathname === '/projects') return res.end(page('projects', stale ? initial : current));
    if (url.pathname === '/') return res.end(page('home', current));
    res.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const config = { HOME_DEPLOY_SITE_URL: 'http://127.0.0.1:' + server.address().port };
  const { stdout } = await run(['--publish'], config);
  const head = git('rev-parse', 'HEAD');
  assert.notEqual(head, initial);
  assert.equal(bare('rev-parse', 'main'), head);
  assert(stdout.includes('[home] 已核验 ' + head));
  assert.equal(bare('show', 'main:notes.md'), 'confirmed');
  assert.equal(git('show', ':notes.md'), 'confirmed');
  assert.equal(readFileSync(path('notes.md'), 'utf8'), 'newer');
  assert.equal(git('status', '--porcelain'), 'M notes.md');
  await assert.rejects(run(['--verify'], { ...config, HOME_DEPLOY_EXPECTED_REVISION: initial }), /远端 main 已变化/);
  stale = true;
  await assert.rejects(run(['--verify'], config), /项目页仍是/);
  assert.equal(bare('rev-parse', 'main'), head);
});
