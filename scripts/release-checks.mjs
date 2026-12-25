import { createHash } from 'node:crypto';

export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const isRevision = value => /^[0-9a-f]{40}$/.test(value);
export const blogOrigin = 'https://blog.luochenup.cn';

export function siteOrigin(value) {
  let url;
  try { url = new URL(value); } catch { /* Use one message without echoing the input. */ }
  if (!url || !/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(value) || url.port === '0') {
    throw new Error('HOME_DEPLOY_SITE_URL 应为不含账号、路径或参数的 HTTP(S) 站点地址');
  }
  return url.origin;
}

export function checkBlogAccess(origin) {
  if (origin !== blogOrigin && origin !== '*') throw new Error('博客无法跨域读取 /owo.json，请检查 Vercel 响应头');
}

export function checkEmoji(bytes) {
  const packs = JSON.parse(bytes.toString());
  if (!packs || Array.isArray(packs) || !Object.keys(packs).length) throw new Error('owo.json 没有表情分组');
  for (const [name, pack] of Object.entries(packs)) {
    if (!name || !Array.isArray(pack?.container) || !pack.container.length ||
        !pack.container.every(item => typeof item?.icon === 'string' && item.icon.trim())) {
      throw new Error(`owo.json 中的表情分组不完整：${name}`);
    }
  }
  return sha256(bytes);
}

// The two HTML documents and the mutable emoji URL must belong to the same build.
export function checkRelease({ home, projects, emoji, notFound }, revision) {
  if (!isRevision(revision)) throw new Error('缺少有效的主页提交版本');
  const digest = checkEmoji(emoji);
  const pages = [['首页', 'home', home], ['项目页', 'projects', projects]];
  if (notFound !== undefined) pages.push(['404 页面', 'main', notFound]);
  for (const [page, id, html] of pages) {
    const seen = html.match(/<meta name="home-revision" content="([^"]+)"/i)?.[1];
    if (seen !== revision) throw new Error(`${page}${seen ? '仍是 ' + seen.slice(0, 10) : '缺少版本标记'}，预期 ${revision.slice(0, 10)}`);
    if (!html.includes(`<main id="${id}"`) || html.includes('<!-- PROJECTS -->')) {
      throw new Error(`${page}缺少正文或项目模板未渲染`);
    }
    if (!html.includes(`<meta name="home-owo-sha256" content="${digest}"`)) {
      throw new Error(`${page}与 /owo.json 的版本不一致`);
    }
  }
}
