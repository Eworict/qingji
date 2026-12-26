# 轻记 · QingJi — 大学生智能记账 & 消费体检站（Web + Android）

一个 100% 离线、零外部依赖的现代大学生智能记账本与消费体检站，一份前端源码（`web/`）同时驱动：
- **网页版 / Cloudflare Pages 个人站**（直接部署 `web` 目录即可上线）
- **安卓原生套壳 App**（适配小米 HyperOS 4 / Android 7~16，GitHub Actions 每次推送自动编译签名 `.apk` 并发布到 **Releases**）

## 手机端专属原生特性
- 极简翡翠绿大叶子自适应启动图标（贴合 HyperOS 圆角图标规范）
- 明暗双主题实时联动手机系统状态栏 & 底部手势栏颜色
- 全面屏挖孔与软键盘自动避让
- 原生 Android 文件导出桥接（CSV / JSON 直接保存到手机「下载/轻记/」目录，无需额外存储权限弹窗）
- 原生文件选择器导入 JSON 备份 + 原生剪贴板复制 + 返回键先关弹窗/回首页再双击退出

## 目录结构
- `web/` — 网页版核心源码（`index.html`、`styles.css`、`nlp.js`、`charts.js`、`app.js`、`favicon.png`）
- `android/` — 纯 Android SDK 轻量原生 WebView 工程（无冗余三方依赖，APK 极轻）
- `.github/workflows/build-apk.yml` — GitHub Actions 自动编译签名 APK 并发布到 Releases

## 部署到 Cloudflare Pages（个人网站）
1. 登录 Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 选择本仓库，Build command 留空，**Build output directory** 填写 `web`
3. 点击 Deploy，约 30 秒即可获得全球加速的个人在线记账网址！
