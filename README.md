# luochenup.cn

[访问主页](https://luochenup.cn/) · [个人项目](https://luochenup.cn/projects/) · [进入博客](https://blog.luochenup.cn/articles)

落尘up 的个人主页以扎斯卡之夜为首图，另有湖畔暮色和冰岛极光两组摄影。点击缩略图、按左右方向键或在空白处横滑即可切换风景。右上角的「只看风景」可以隐藏界面，点关闭或按 Esc 返回。

站点使用无依赖的静态页面，由 Vercel 从 `main` 分支构建发布，绑定 `luochenup.cn`。`www.luochenup.cn` 以 308 跳转到根域名。

## 本地构建

本地请使用与 Vercel 一致的 Node.js 22.x。

```sh
npm run build
python3 -m http.server 4173 --directory dist
```

构建后访问 [本地首页](http://127.0.0.1:4173/)、[项目页](http://127.0.0.1:4173/projects/) 和 [404 页](http://127.0.0.1:4173/404.html)。`dist/` 还包含博客评论表情 `owo.json`、`robots.txt`、`sitemap.xml`、EdgeOne 响应头配置和站点资源。

`scripts/build.mjs` 为 `assets/` 下的文件、`style.css`、`main.js` 和 `projects.js` 生成含内容哈希的文件名，更新页面、脚本与样式里的资源地址，并检查引用是否有效。改图后重新构建即可。

## 从落尘发布台发布

将本仓库与 `blog`、`blog-platform` 并排放置，启动发布台，在[发布中心 → 个人主页](http://localhost:8080/admin/publish?target=HOME)查看变更、预演、确认发布或核验线上版本。其他目录可以在发布台配置 `PLATFORM_HOME_WORKSPACE_ROOT`。后台会检查首页精选、项目文章和表情图片在本地博客中的对应文件。主页和博客分开发布。

在本仓库使用 Node.js 22 也可直接运行以下命令。

```sh
npm test                  # 自动测试只使用临时 Git 仓库与本机 HTTP 服务
./deploy.sh --dry-run     # 不传参数时也只会在临时目录预演
./deploy.sh --verify      # 对照远端 main 只读核验当前站点
```

**`./deploy.sh --publish` 会正式推送上线。** 运行前请核对 `git status` 和 `git log origin/main..HEAD`。该命令将未忽略的工作区改动与未推送提交一起发布，只允许 `main` 和 `luochenup/luochenup-home` 的 GitHub 远端。未完成合并、部分暂存、符号链接、受限制的本地文件或过期的远端基线都会阻止发布。脚本在临时目录构建待推送的快照，构建通过后推送相同的提交，保留构建期间新增的本地编辑。原有 EdgeOne 工作流也会随 `main` 推送运行。

构建会在 HTML 中记录提交号 `home-revision` 与表情摘要 `home-owo-sha256`。Vercel 生产构建需要 `VERCEL_GIT_COMMIT_SHA`。主页脚本最多等待 300 秒，确认首页、项目页和 `/owo.json` 版本一致。旧页面首次更新前缺少版本标记，核验会失败。如果已推送但部署尚未完成，请等 Vercel 构建完成再核验，避免重复发布。单独运行 `--verify` 默认检查一轮。命令行可用 `HOME_DEPLOY_SITE_URL` 和 `HOME_DEPLOY_WAIT_SECONDS` 指定核验根地址和等待秒数。

## Vercel（当前）

- Git 仓库 `luochenup/luochenup-home`，生产分支 `main`
- Vercel 项目 `luochenups-projects/luochenup-home`
- 框架 `Other`，根目录 `/`
- Node.js `22.x`
- 安装命令 `npm ci --ignore-scripts`
- 构建命令 `npm run build`，输出目录 `dist`
- 项目设置保存在 `vercel.json`：静态资源长期缓存、首页重新校验、404 不缓存
- 域名：阿里云 `@` 和 `www` 的 CNAME 均指向 `d1705a9fed11879a.vercel-dns-017.com`；`www.luochenup.cn` 在 Vercel 中 308 跳转到 `luochenup.cn`
- `owo.json` 供博客 Twikoo 评论的表情面板使用（`EMOTION_CDN=https://luochenup.cn/owo.json`），由 `scripts/build.mjs` 复制到 `dist/`。`vercel.json` 仅为这个文件设置 `Access-Control-Allow-Origin: https://blog.luochenup.cn`，让博客可跨域读取并在每次使用前重新校验缓存。预演检查本地响应头配置，正式站点核验还会检查实际响应头
- 推送到 `main` 后由 Vercel 自动构建并发布；博客域名 `blog.luochenup.cn` 由独立项目 `luochenup/blog_vue_makers` 发布

## EdgeOne Makers（旧部署，回滚参考）

推送到 `main` 后，GitHub Actions 仍会调用 EdgeOne 部署钩子，自动构建并发布到 EdgeOne；但域名已不再指向 EdgeOne。钩子地址保存在 GitHub Actions Secret `EDGEONE_DEPLOY_HOOK` 中。`edgeone.json` 保留给 EdgeOne 使用，Vercel 构建不读取它。

## 项目页

维护 [data/projects.json](data/projects.json) 即可增减项目。每一项需要唯一的 `slug`、名称 `name` 和简介 `summary`。`slug` 使用小写字母、数字和连字符，也用于分享链接，例如 `/projects/#blog-platform-template`。设置 `featured` 为 `true` 可将项目排在前面。

`repo`、`releases`、`issues` 和 `articles` 使用 HTTPS 链接。`shots` 中每张图的 `asset` 填写 `assets/` 内的文件名，`alt` 描述界面，`label` 用作切换按钮的名称。首个项目使用[博客发布台公开仓库的脱敏截图](https://github.com/luochenup/blog-platform-template/tree/main/docs/screenshots/overview)。

`scripts/projects.mjs` 在构建时将项目写入 `projects/index.html` 模板。访客关闭 JavaScript 后仍可读到正文、打开截图和下载发行版。`projects.js` 提供截图切换、放大和拖动查看。

## 维护

首页文字、精选文章与元信息位于 `index.html`，共享布局与动画在 `style.css`，场景切换与交互在 `main.js`。修改场景时一并更新 `worlds`、首图的 `picture` 和底部缩略图。首页和项目页分别使用 `assets/share.jpg`、`assets/projects-share.jpg` 作为 1200 × 630 分享图。字体授权见 [Noto Serif SC](assets/NotoSerifSC-OFL.txt) 和 [Noto Sans SC](assets/NotoSansSC-OFL.txt)。

`robots.txt` 提供主域 Sitemap 地址，`sitemap.xml` 只收录首页与项目页，URL 与页面 canonical 保持一致；404 页保留 `noindex`，博客独立维护自己的 Sitemap。新增可收录页面时一并更新 `sitemap.xml` 与构建测试，不填写未经确认的修改日期。构建会复制这两个抓取文件，自动测试检查产物和 canonical，避免源码存在但发布产物遗漏。

环境音乐为 Shirfine 的《幻昼》（Illusionary Daytime），通过网易云音乐的公开播放入口提供，需要联网播放。页面不自动播放；点击右上角音乐按钮后开始循环播放，切到后台时暂停，返回后继续。音源配置在 `index.html` 的 `#ambient-music` 元素。

## 背景摄影

首页和 404 页使用的三组摄影来自 Pexels，遵循 [Pexels License](https://www.pexels.com/license/)。

- 扎斯卡之夜（印度）：[Vikash Singh](https://www.pexels.com/photo/lake-with-a-reflection-of-the-mountains-in-the-evening-24702428/)
- 湖畔暮色：[Eray](https://www.pexels.com/photo/silhouette-of-mountain-near-a-lake-during-sunset-7500089/)
- 冰岛极光：[Gylfi Gylfason](https://www.pexels.com/photo/photo-of-aurora-borealis-during-night-time-5805395/)

三组摄影各有 `wide`、`ultra`、`tablet` 和 `phone` 四种 WebP 画幅。更换照片时请同步更新 `main.js` 中的作者及来源链接和 `404.html` 中的署名。项目页横幅和分享图也沿用扎斯卡之夜的摄影。
