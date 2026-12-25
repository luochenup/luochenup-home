const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const icon = id => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;

function href(url) {
  if (new URL(url).protocol !== 'https:') throw new Error(`Invalid project link: ${url}`);
  return escape(url);
}

function shotLink({ asset, label, alt, width, height }) {
  if (!/^[a-zA-Z0-9_-]+\.(?:webp|png|jpg|avif)$/.test(asset) || !alt) {
    throw new Error(`Invalid project screenshot or missing alt text: ${asset}`);
  }
  const size = Number.isInteger(width) && Number.isInteger(height) ? ` width="${width}" height="${height}"` : '';
  return `<a class="shot" href="/assets/${asset}" data-label="${escape(label || alt)}">
          <img src="/assets/${asset}" alt="${escape(alt)}"${size}>${icon('expand')}
        </a>`;
}

function articleLink({ url, title, teaser }) {
  return `<a class="project-article" href="${href(url)}">
          ${icon('book')}<span>${escape(title)}</span>${teaser ? `<small>${escape(teaser)}</small>` : ''}${icon('external')}
        </a>`;
}

function renderProject(project) {
  const { slug, name, summary, details, stack = [], releases, repo, issues, note, shots = [], articles = [] } = project;
  const kicker = project.englishName || project.category;
  const actions = [
    releases && `<a class="primary" href="${href(releases)}">${icon('download')}下载发行版</a>`,
    repo && `<a class="source" href="${href(repo)}">${icon('github')}查看源码</a>`,
    issues && `<a class="issues" href="${href(issues)}">问题反馈${icon('external')}</a>`,
  ].filter(Boolean);
  const copy = [
    kicker && `<p class="project-kicker">${escape(kicker)}</p>`,
    `<h2 id="${slug}-name">${escape(name)}</h2>`,
    `<p class="project-summary">${escape(summary)}</p>`,
    details && `<p class="project-details">${escape(details)}</p>`,
    stack.length && `<ul class="stack" aria-label="技术栈">${stack.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`,
    actions.length && `<div class="project-actions">${actions.join('')}</div>`,
    releases && note && `<p class="project-note">${escape(note)}</p>`,
  ].filter(Boolean);
  const sections = [
    `<div class="project-copy">\n        ${copy.join('\n        ')}\n      </div>`,
    shots.length && `<div class="gallery" role="group" aria-label="${escape(name)}截图">\n        ${shots.map(shotLink).join('\n        ')}\n      </div>`,
    articles.length && `<div class="project-articles">\n        ${articles.map(articleLink).join('\n        ')}\n      </div>`,
  ].filter(Boolean);
  return `<article class="project" id="${slug}" aria-labelledby="${slug}-name">
      ${sections.join('\n      ')}
    </article>`;
}

export function renderProjects(projects) {
  const slugs = new Set();
  for (const { slug, name, summary } of projects) {
    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slugs.has(slug) || !name || !summary) {
      throw new Error(`data/projects.json: check unique slug, name and summary for ${slug}`);
    }
    slugs.add(slug);
  }
  return projects.toSorted((a, b) => Boolean(b.featured) - Boolean(a.featured)).map(renderProject).join('\n    ');
}
