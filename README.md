# luochenup.cn

[访问主页](https://luochenup.cn/) · [进入博客](https://blog.luochenup.cn/)

落尘up 的个人主页，使用原创星空、暮色与极光场景。站点是无依赖静态页面，由 EdgeOne Makers 从 `main` 分支构建发布。

## 本地构建

```sh
npm run build
python3 -m http.server 4173 --directory dist
```

构建输出位于 `dist/`。正式站点由 EdgeOne 绑定 `luochenup.cn`，博客仍在 `blog.luochenup.cn`。

## EdgeOne Makers

- Git 仓库 `luochenup/luochenup-home`，生产分支 `main`
- 框架 `Other`，根目录 `/`
- Node.js `22.x`
- 安装命令 `npm ci --ignore-scripts`
- 构建命令 `npm run build`，输出目录 `dist`
- 加速区域为全球可用区（不含中国大陆）

推送到 `main` 后，EdgeOne 自动拉取、构建并发布。无需配置环境变量。静态图片和字体均由站点本地提供。

环境音乐为 Shirfine 的《幻昼》（Illusionary Daytime），使用网易云音乐的公开播放入口，需联网播放。页面不自动播放，首次点击右上角音乐按钮后才加载，循环播放；切换到后台时暂停，返回后继续。音源配置在 `index.html` 的 `#ambient-music` 元素。

## 维护

文字、链接与元信息位于 `index.html`，布局与动画在 `style.css`，场景切换与交互在 `main.js`。背景图与分享图位于 `assets/`。字体授权见 `assets/NotoSansSC-OFL.txt`。
