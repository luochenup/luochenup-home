# 落尘up 主页 · 资源公益入口交接（2026-12-29）

## 1. 当前总目标与验收标准

在首页博客及社交操作行下接入「资源公益」，整行只跳转公开首页，随三组摄影换色。支持窄屏、键盘、触摸、减少动效与无脚本导航，不影响现有功能，不读取成员数据。V1.0 已在本地实现并通过验收，未提交、推送或部署。

## 2. 已完成改动清单

- index.html 的 .intro-links 将原 .actions 与唯一的 .resource-link 一起排版。使用内联叠片、#external 和原生同页链接 https://teleg.new.tg/ ，设置 referrerpolicy=no-referrer，不接入 data-dialog。
- style.css 的 .intro-links、.resource-link、.resource-copy 和相关容器查询，让入口跟随原操作行宽度和 --accent。常规 68 px、手机 64 px、矮横屏至少 44 px，保留键盘轮廓、减少透明度和高对比适配。较短竖屏收紧底部空白。
- tests/release.test.mjs 增加 build exposes a single direct public resource link on the homepage only，复用临时 fixture 检查构建后的唯一公开链接、成员说明、项目页和 404 隔离。
- 设计阶段已生成 docs/teleg-new-tg/README.md、preview.jpg、scenes.png 和 output/pdf/luochenup-teleg-new-tg-design.pdf，作为实施前的设计基线。实际浏览器图和验证脚本保存在被忽略的 .blogops/resource-review.oBEM0F/，其中 implemented.jpg 是桌面和手机实拍对照，另有 orbit、dusk、aurora、phone、focus、landscape 等 PNG。
- 原飘雪工作已完成，未改 assets/snowfall.js、main.js、项目页和资源站。原验证素材仍在 .blogops/snow-preview/。本交接更新覆盖上次已完成的飘雪说明，历史可用 git show HEAD:HANDOFF.md 查看。

## 3. 已运行验证与真实结果

- Node.js 22.21.1 下 npm test 8/8，通过。npm run build 通过，34 个指纹资源。git diff --check 通过。新增测试最初出现正则转义错误，已纠正并全量复跑。初次横屏说明换行导致 59 px 高，现已压至 44 px。
- 本地预览 http://127.0.0.1:4189/ 返回 200。node .blogops/resource-review.oBEM0F/render.cjs 验证 21 组尺寸，入口均与按钮行右边缘对齐，无横向溢出。1440 × 900 为 375 × 68，390 × 844 为约 302 × 64，568 × 320 为 290 × 44。
- node .blogops/resource-review.oBEM0F/check.cjs 通过。实际 Chrome 覆盖三种场景、键盘焦点、沉浸和 Esc、飘雪开关、弹窗、减少动态与透明度、高对比度、触控起滑、旋转、无脚本链接及非首页隔离。点击前无新增站外请求。站外导航用拦截响应核对目的地、同页后退和不发送 Referer，另以普通 GET 核对资源公益公开首页返回 200。没有发起真实登录或访问受限目录。
- zoom.cjs 以 2 倍像素密度和减半布局宽高检查 5 组视口，均无横向溢出。属于等效布局检查，未手动操作浏览器缩放。当前无已知未解决的 V1.0 测试失败。

## 4. 未完成事项与下一步第一条指令

V1.0 本地目标已完成。若需要继续，第一条指令为 git status --short --branch --untracked-files=all && curl -I http://127.0.0.1:4189/ 。
1. 预览若已关闭，可在主页根目录使用 Node.js 22 执行 npm run build，随后 python3 -m http.server 4189 --directory dist --bind 127.0.0.1 。
2. 仅在用户后续要求时再推进发布或项目页扩展。发布前检查工作树与设计文档范围，避免把不拟公开的本地资料一起提交。项目页的 website 字段属于备选后续方案，当前没有实现需求。

## 5. 关键约束与已排雷结论

只维护公开首页地址。不要在个人主页放群邀请、机器人深链、验证码、资源内容或在线探测，也不改同级资源站项目。不要编辑 dist/ 内哈希文件。静态网页没有新增运行依赖。浏览器验证脚本借用了同级 blog 的 playwright-core，使用本机 Chrome，无需向主页安装依赖。现有 deploy.sh --publish 会正式推送，用户当前只授权实施和优化，未授权发布。
