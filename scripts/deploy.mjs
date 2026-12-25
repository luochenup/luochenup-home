import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { blogOrigin, checkBlogAccess, checkRelease, isRevision, siteOrigin } from './release-checks.mjs';

const root = resolve(import.meta.dirname, '..');
const main = 'refs/heads/main';
const site = process.env.HOME_DEPLOY_SITE_URL ?? 'https://luochenup.cn';
const log = message => console.log(`[home] ${message}`);
const fail = message => { throw new Error(message); };
const split = output => output.split('\0').filter(Boolean);
const read = (dir, name) => readFileSync(join(dir, name));
const gitEnv = { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' };
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES']) {
  delete gitEnv[key];
}
function git(args, env = gitEnv) {
  return execFileSync('git', args, {
    cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: 90_000, maxBuffer: 16 * 1024 * 1024,
  });
}
const rev = ref => git(['rev-parse', '--verify', ref]).trim();
const branch = () => git(['branch', '--show-current']).trim();
const index = () => git(['ls-files', '--stage', '-z']);

function remoteHead() {
  const allowed = /^(?:git@github\.com:|https:\/\/github\.com\/|ssh:\/\/git@github\.com\/)luochenup\/luochenup-home(?:\.git)?$/;
  for (const flags of [[], ['--push']]) {
    const url = git(['remote', 'get-url', '--all', ...flags, 'origin']).trim();
    if (!allowed.test(url)) fail('请确认 origin 的读取和推送地址都只指向 luochenup/luochenup-home。');
  }
  const head = git(['ls-remote', '--exit-code', 'origin', main]).split(/\s/)[0];
  if (!isRevision(head)) fail('无法获取个人主页远端 main 版本。');
  return head;
}

function checkPath(name) {
  const reserved = /^(?:\.env.*|\.ssh|\.aws|\.npmrc|\.netrc|\.git-credentials|\.vercel|\.edgeone|\.idea|\.blogops|dist|node_modules|id_rsa.*|id_ed25519.*|.*(?:credentials|service-account).*\.json|.*\.(?:pem|key|p12|pfx|keystore|log))$/i;
  if (name.split('/').some(part => reserved.test(part))) fail(`包含不可发布的本地文件：${name}`);
}

// Equivalent to PublishWorkspaces.reviewId. Hash the actual checkout, including untracked
// assets and executable bits. A background edit cannot silently enter a confirmed release.
function reviewId(head, base, dir, names) {
  const digest = createHash('sha256').update(`${head}\0${base}\0`);
  for (const name of names.sort()) {
    const path = join(dir, name);
    digest.update(`${name}\0${lstatSync(path).mode & 0o111 ? 'x' : '-'}`);
    digest.update(createHash('sha256').update(readFileSync(path)).digest());
  }
  return digest.digest('hex');
}

function snapshot(temp, dry, head) {
  const env = { ...gitEnv, GIT_INDEX_FILE: join(temp, 'index') };
  // A preview writes neither refs nor objects into the real repository.
  if (dry) {
    env.GIT_OBJECT_DIRECTORY = join(temp, 'objects');
    mkdirSync(env.GIT_OBJECT_DIRECTORY);
    env.GIT_ALTERNATE_OBJECT_DIRECTORIES = resolve(root, git(['rev-parse', '--git-path', 'objects']).trim());
  }
  const run = (...args) => git(args, env);
  for (const name of split(git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']))) {
    const path = join(root, name);
    if (!existsSync(path)) continue;
    checkPath(name);
    if (!lstatSync(path).isFile() || realpathSync(path) !== path) fail(`不支持符号链接、子仓库或特殊文件：${name}`);
  }
  run('read-tree', head);
  run('add', '-A', '--', '.');
  const names = split(run('ls-files', '--stage', '-z')).map(entry => {
    if (!/^100(?:644|755) /.test(entry)) fail('主页发布只允许普通文件。');
    const name = entry.slice(entry.indexOf('\t') + 1);
    checkPath(name);
    return name;
  });
  const tree = run('write-tree').trim();
  const dir = join(temp, 'build');
  run('checkout-index', '--all', `--prefix=${dir}/`);
  log(`已提取 ${names.length} 个源码文件，使用 Node ${process.version}。`);
  return { tree, dir, names };
}

function build(dir, revision) {
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: tmpdir(), CI: '1', HOME_REVISION: revision };
  const run = (cmd, args) => execFileSync(cmd, args, { cwd: dir, env, stdio: 'inherit' });
  try {
    for (const file of ['main.js', 'projects.js']) run(process.execPath, ['--check', file]);
    const emojiHeaders = JSON.parse(read(dir, 'vercel.json')).headers.find(rule => rule.source === '/owo.json');
    checkBlogAccess(emojiHeaders?.headers.find(header => header.key.toLowerCase() === 'access-control-allow-origin')?.value);
    run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline']);
    run('npm', ['run', 'build']);
    checkRelease({
      home: read(dir, 'dist/index.html').toString(), projects: read(dir, 'dist/projects/index.html').toString(),
      emoji: read(dir, 'dist/owo.json'), notFound: read(dir, 'dist/404.html').toString(),
    }, revision);
    log('首页、项目页、404 页面、资源引用和评论表情检查通过。');
  } catch (error) {
    fail(`隔离构建失败，请检查上方输出。${error.message.split('\n')[0]}`);
  }
}

async function verify(revision, timeout) {
  const expected = process.env.HOME_DEPLOY_EXPECTED_REVISION;
  if (expected && revision !== expected) fail('远端 main 已变化，不能用其他版本确认原任务。');
  log(`核验版本 ${revision}`);
  const deadline = Date.now() + timeout * 1000;
  async function get(path, redirects = 0, emoji = false) {
    const url = new URL(path, site);
    // Check the exact public URL fetched by the blog, including cross-origin access.
    const headers = { 'Cache-Control': 'no-cache' };
    if (emoji) headers.Origin = blogOrigin;
    else url.searchParams.set('__release', revision);
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000), redirect: 'manual', headers });
    if (response.status !== 200) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (redirects < 3 && location && [301, 302, 303, 307, 308].includes(response.status)) {
        const next = new URL(location, url);
        if (next.origin === url.origin && !next.username && !next.password) return get(next, redirects + 1, emoji);
      }
      fail(`${path} 返回异常，HTTP ${response.status}`);
    }
    if (emoji && url.origin === 'https://luochenup.cn') checkBlogAccess(response.headers.get('access-control-allow-origin'));
    return response.text();
  }
  for (;;) {
    try {
      const [home, projects, emoji] = await Promise.all([get('/'), get('/projects/'), get('/owo.json', 0, true)]);
      checkRelease({ home, projects, emoji }, revision);
      log(`已核验 ${revision}`);
      log(`已确认 ${site} 上线，首页、项目页和评论表情与 ${revision.slice(0, 10)} 一致。`);
      return;
    } catch (error) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) fail(`线上核验未通过，${error.message}。请检查 Vercel 部署和站点地址。`);
      log(`等待 Vercel 部署，${error.message}`);
      await wait(Math.min(5000, remaining));
    }
  }
}

function prepare(temp, dry) {
  const head = rev('HEAD');
  const staged = index();
  if (git(['ls-files', '-u']).length || ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'rebase-apply', 'rebase-merge'].some(
    name => existsSync(resolve(root, git(['rev-parse', '--git-path', name]).trim())))) fail('请先完成正在进行的合并或变基。');
  if (!dry && branch() !== 'main') fail('请切换到个人主页的 main 分支。');
  const base = dry ? head : remoteHead();
  if (!dry) {
    if (base !== rev('refs/remotes/origin/main') || git(['merge-base', base, head]).trim() !== base) {
      fail('本地落后于远端或远端已变化，请先同步 origin/main。');
    }
    // Inspect history too, including a private file later deleted in an unpushed commit.
    for (const name of split(git(['log', '-m', '--format=', '--no-renames', '--name-only', '-z', '--diff-filter=AMT', `${base}..${head}`]))) checkPath(name);
  }
  const { tree, dir, names } = snapshot(temp, dry, head);
  let revision = head;
  if (!dry) {
    const expected = process.env.HOME_DEPLOY_REVIEW_ID;
    if (expected && reviewId(head, base, dir, names) !== expected) fail('文件已变化，请刷新主页变更清单后重新确认。');
    const stagedDiff = ref => split(git(['diff', '--cached', '--no-renames', '--name-only', '-z', ref]));
    const changed = new Set(stagedDiff(tree));
    if (stagedDiff(head).some(name => changed.has(name))) fail('有文件只暂存了部分修改，请先整理暂存区。');
    if (tree !== rev('HEAD^{tree}')) {
      revision = git(['commit-tree', tree, '-p', head, '-m', `Publish homepage ${new Date().toISOString()}`]).trim();
    }
    if (revision === base) fail('主页没有待发布的变更。');
    console.log(git(['diff', '--stat', base, revision]));
  }
  build(dir, revision);
  if (dry) return log('个人主页隔离预演通过，未推送。');
  if (remoteHead() !== base) fail('构建期间远端已变化，请同步后再发布。');
  const unchanged = () => branch() === 'main' && rev('HEAD') === head && index() === staged;
  if (!unchanged()) fail('构建期间本地分支、提交或暂存区变化，请重新确认。');
  // Push exactly the built object. Never stage new edits, force-push or rewrite worktree files.
  git(['push', '--no-follow-tags', 'origin', `${revision}:${main}`]);
  log(`已推送 ${revision}`);
  if (revision !== head) {
    if (!unchanged()) fail('推送期间本地状态有变化，已保留本地工作区。请核对 origin/main。');
    git(['update-ref', '-m', '发布个人主页', main, revision, head]);
    git(['read-tree', '-i', '-m', head, revision]);
  }
  return revision;
}

async function run() {
  const args = process.argv.slice(2);
  const mode = args[0] || '--dry-run';
  siteOrigin(site);
  if (args.length > 1 || !['--dry-run', '--publish', '--verify'].includes(mode)) fail('用法：./deploy.sh [--dry-run | --publish | --verify]');
  if (git(['rev-parse', '--show-toplevel']).trim() !== root) fail('发布脚本必须位于主页仓库根目录。');
  const timeout = Number(process.env.HOME_DEPLOY_WAIT_SECONDS ?? (mode === '--publish' ? 300 : 0));
  if (!Number.isSafeInteger(timeout) || timeout < 0) fail('等待时间必须为非负整数。');
  if (mode === '--verify') return verify(remoteHead(), timeout);
  const temp = mkdtempSync(join(tmpdir(), 'luochenup-home-'));
  let revision;
  try {
    revision = prepare(temp, mode === '--dry-run');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  if (revision) await verify(revision, timeout);
}

run().catch(error => {
  console.error(`[home] 错误：${error.message.split('\n')[0]}`);
  process.exitCode = 1;
});
