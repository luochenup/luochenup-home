# luochenup.cn

[访问主页](https://luochenup.cn/) · [进入博客](https://blog.luochenup.cn/)

落尘up 的个人主页，使用原创星空、暮色与极光场景。站点是无依赖静态页面，由 Vercel 从 `main` 分支构建发布，绑定 `luochenup.cn`；`www.luochenup.cn` 以 308 跳转到根域名。

## 本地构建

```sh
npm run build
python3 -m http.server 4173 --directory dist
```

构建输出位于 `dist/`，包含首页、独立 404 页、评论表情 `owo.json`、EdgeOne 响应头配置与站点资源。正式站点由 Vercel 绑定 `luochenup.cn`，博客在 `blog.luochenup.cn`。

构建会为 `assets/` 下的每个文件追加内容哈希（例如 `orbit-wide.5d99082035.webp`），并自动重写 `index.html`、`404.html`、`style.css`、`main.js` 里的引用；`style.css` 与 `main.js` 也会以哈希文件名输出到 `assets/`。所以资源内容一变 URL 就变，`/assets/*` 可以长期使用 `immutable` 缓存，而 `index.html` 每次都重新校验。修改图片后直接重新构建即可，无需手动改文件名或加版本参数；如果引用了不存在的资源，构建会直接报错。

## Vercel（当前）

- Git 仓库 `luochenup/luochenup-home`，生产分支 `main`
- Vercel 项目 `luochenups-projects/luochenup-home`
- 框架 `Other`，根目录 `/`
- Node.js `22.x`
- 安装命令 `npm ci --ignore-scripts`
- 构建命令 `npm run build`，输出目录 `dist`
- 项目设置保存在 `vercel.json`：静态资源长期缓存、首页重新校验、404 不缓存
- 域名：阿里云 `@` 和 `www` 的 CNAME 均指向 `d1705a9fed11879a.vercel-dns-017.com`；`www.luochenup.cn` 在 Vercel 中 308 跳转到 `luochenup.cn`
- `owo.json` 供博客 Twikoo 评论的表情面板使用（`EMOTION_CDN=https://luochenup.cn/owo.json`），由 `scripts/build.mjs` 复制到 `dist/`
- 推送到 `main` 后由 Vercel 自动构建并发布；博客域名 `blog.luochenup.cn` 由独立项目 `luochenup/blog_vue_makers` 发布

## EdgeOne Makers（旧部署，回滚参考）

推送到 `main` 后，GitHub Actions 仍会调用 EdgeOne 部署钩子，自动构建并发布到 EdgeOne；但域名已不再指向 EdgeOne。钩子地址保存在 GitHub Actions Secret `EDGEONE_DEPLOY_HOOK` 中。`edgeone.json` 保留给 EdgeOne 使用，Vercel 构建不读取它。

环境音乐为 Shirfine 的《幻昼》（Illusionary Daytime），通过网易云音乐的公开播放入口提供，需要联网播放。页面不自动播放；点击右上角音乐按钮后开始循环播放，切到后台时暂停，返回后继续。音源配置在 `index.html` 的 `#ambient-music` 元素。

## 维护

文字、链接与元信息位于 `index.html`，布局与动画在 `style.css`，场景切换与交互在 `main.js`。背景图与分享图位于 `assets/`。字体授权见 `assets/NotoSansSC-OFL.txt`。切换场景用的图片路径写在 `main.js` 的 `worlds[].images` 中（与 `index.html` 的 `data-crop` 一一对应），同样写普通文件名，由构建统一改写为哈希路径。

## 背景摄影

首页与 404 的三组风景已换为真实摄影作品，来源均为 Pexels，遵循 [Pexels License](https://www.pexels.com/license/)（可免费商用，无需署名；此处仍保留署名）：

- 星环之夜（扎斯卡，印度）：[Vikash Singh](https://www.pexels.com/photo/lake-with-a-reflection-of-the-mountains-in-the-evening-24702428/)
- 落日归途（湖畔暮色）：[Eray](https://www.pexels.com/photo/silhouette-of-mountain-near-a-lake-during-sunset-7500089/)
- 极光雪境（冰岛）：[Gylfi Gylfason](https://www.pexels.com/photo/photo-of-aurora-borealis-during-night-time-5805395/)

原图为 4500px 左右，按 `wide / ultra / tablet / phone` 四种画幅裁切并转 WebP；画面下方的小字与切换场景时的文字会同步显示摄影信息。更换照片时请同时更新 `index.html` 与 `main.js` 中的作者与来源链接。
