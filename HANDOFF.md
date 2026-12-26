# 个人主页与博客飘雪交接

## 1. 当前总目标与验收标准

在 `/Users/wz/Documents/ChatGPT/luochenup-home` 实现与博客同款细雪，三组风景和“只看风景”都可见，手机与桌面可开关且不影响导航，交付实时预览及实录。当前已完成，本地未发布。

## 2. 已完成改动清单

当前项目根目录为 `/Users/wz/Documents/ChatGPT/luochenup-home`。
- `assets/snowfall.js` 新增独立脚本。resize() 处理视口与像素上限，draw() 绘制不同远近的雪粒及轻微风摆，update() 处理开关、页面可见性和系统减少动态效果。偏好键为 luochen:snow。
- `index.html`、`projects/index.html`、`404.html` 引入同一脚本并加右上角雪花按钮。后两个页面将按钮与 GitHub 链接装入 utilities。
- `style.css` 将 .snowfall 放到风景与正文之间，禁止拦截交互，给 .snow-toggle 增加状态样式。沉浸模式只保留原返回按钮，窄屏空间不足时品牌仅显示头像。
- `.blogops/snow-preview/` 是被忽略的本地验证目录。保留 home-snow.mp4、home-snow.gif、mobile.png、各场景截图及测试脚本和日志，录制中间帧已清理。dist/ 为 npm run build 生成的忽略目录。
- 同会话上一项已在 `/Users/wz/Documents/ChatGPT/blog` 完成。该项目的 `app/components/Snowfall.vue`、`app/app.vue`、`app/stores/layout.ts`、`app/components/ZSidebar.vue` 分别负责动画、挂载、开关存储、侧栏按钮。预览位于该项目的 tmp/snow-preview/。

## 3. 已运行验证与真实结果

- 使用 Node 22.21.1，node --check assets/snowfall.js、npm run build、git diff --check 均通过。构建包含 34 个带指纹静态资源，此次雪花脚本为 assets/snowfall.59d1883edd.js。
- npm test 两次均 7/7 通过。node .blogops/snow-preview/check.cjs 对构建产物验证通过，无页面错误。三组背景像素差分可见飘雪，首页、项目页、404、开关记忆、方向键、沉浸与退出、手机触控、旋转、缩放、减少动态效果及 320 至 1440 宽度均已验证。
- node .blogops/snow-preview/verify.cjs 已解码检查实录，视频 1440×900、约 13.34 秒，动图 790×350、43 帧。http://127.0.0.1:4186/ 终检 HTTP 200。个人主页无已知未解决失败。
- 博客 Node 测试 233/233，生产构建预渲染 48 条路由通过，ESLint、Stylelint 和浏览器交互通过。曾因复用 node_modules 造成 “Package import specifier "#internal/nuxt/paths" is not defined”，已换独立副本完整构建解决。博客原有链接及 Sharp 警告未阻止构建。

## 4. 未完成事项与下一步第一条指令

当前两项实现均已验收，不需要重复修改。用户没有要求部署。若用户希望继续查看或调整，第一条指令为进入个人主页根目录后执行 `git status --short && curl -I http://127.0.0.1:4186/`。
1. 若预览已停止，执行 `npm run build && python3 -m http.server 4186 --directory dist --bind 127.0.0.1`。在首页按左右键换风景，用右上角雪花开关对比。
2. 若另有参数偏好，改 assets/snowfall.js，再跑 npm test、npm run build 和 node .blogops/snow-preview/check.cjs。验证脚本依赖相邻博客目录已有的 playwright-core 和 sharp，公开页面无该依赖。

## 5. 关键约束与已排雷结论

- 当前项目与 blog 是独立仓库，均未提交、推送或部署。不要擅自运行 deploy.sh --publish，也不要将 HANDOFF.md 当作网站内容发布。
- 不要改 dist/ 内的哈希文件，源码放在 assets 顶层会由 scripts/build.mjs 自动改写引用。原有背景音乐与切景逻辑没有变更，预览视频无声。
- 4186 仅绑定本机，4173 已被其他项目占用。博客已有服务在 localhost:3000。两个站点的本地存储按来源隔离，开关各自记忆。系统减少动态效果打开时按钮和飘雪会隐藏。
