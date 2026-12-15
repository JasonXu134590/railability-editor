<p align="center">
  <img src="public/logo.svg" alt="Railability Logo" width="64" height="64" />
</p>

<h1 align="center">Railability Editor Next</h1>

<p align="center">
  面向浏览器的轨道交通线路图编辑器。 <a href="https://railab.cc">打开官网</a>
</p>

基于 Vue 3、Valance UI 与 Railability Core（WebAssembly SDK），以 RAILX/4 格式保存，支持 2D / 2.5D 编辑、样式库、工具箱及 PNG / SVG / PDF 导出。

## 快速开始

安装 Node.js 22.12+ 和 Python 3（处理 PDF 字体），在本仓库执行：

```sh
npm ci
npm run dev
```

`npm ci` 会安装 `package-lock.json` 锁定的依赖，其中 `@railability/editor-sdk` 和 `@railability/sdk` 均从 npm 获取。

`vendor/valance-ui-vue` 随仓库分发，含 Next 的轨道蓝配色和分段控件无障碍标签调整。Valance UI 采用 MIT 许可。[上游仓库](https://github.com/Mizauka/ValanceUI) · [许可原文](vendor/valance-ui-vue/LICENSE)

## 常用命令

```sh
npm run typecheck    # TypeScript 类型检查
npm run build        # 生产构建（输出到 dist/）
npm run preview      # 预览生产构建
npm run test:e2e     # Playwright 浏览器端到端测试（首次需 npx playwright install chromium）
```

## 内核联调

首次在 Core 安装依赖时运行 `npm ci`。改动 Core 后，在 WSL 的 Core 仓库运行 `npm run build:editor-sdk`，再用 `npm pack ./dist/editor-sdk --pack-destination ./target` 生成本地 `.tgz`。只改 SDK 的 TypeScript 或 CSS 时，可用 `npm run build:editor-sdk -- --skip-wasm` 复用已有 WASM。

在 Next 仓库运行 `npm install --no-save <tarball 路径>`，然后用 `npm run dev -- --force` 重启开发服务器。执行 `npm ci` 可恢复锁文件指定的 SDK。

## 许可

© Railability Contributors。Railability Editor Next 的原创部分采用 CC BY-NC-SA 4.0。[许可原文](LICENSE)

Valance UI、编辑器 SDK 和字体等第三方内容按各自的许可分发。GitHub 标志依其品牌规范使用。[GitHub 品牌规范](https://brand.github.com/foundations/logo)

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `src/` | 编辑界面、画布交互、状态编排与后台 Worker |
| `public/` | 默认地图、多语言包、图标与更新日志 |
| `scripts/` | 字体与许可证构建脚本 |
| `tests/` | Playwright 回归测试与基准脚本 |
| `vendor/` | Valance UI 包和 PDF 字体资源 |
