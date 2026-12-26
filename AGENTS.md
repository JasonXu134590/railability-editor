# Railability Editor Next 开发准则

本文件是 `Railability-Editor-Next` 的唯一长期开发行为准则，统一记录产品工作流、UI 与 ValanceUI 规范、画布交互、移动端适配、前后端边界、性能与验证要求。开发前请先阅读并遵守本文件；用户当次明确指令优先。如旧文档与本文件冲突，应直接更新旧文档，避免保留两套规则。

---

## 1. 技术栈与架构边界

- **技术栈**：Vue 3（`<script setup lang="ts">`）+ TypeScript + Vite 6 + ValanceUI（`@mizauka/valance-ui-vue`，通过 npm 安装 alpha 版）+ `@railability/editor-sdk`（由 `Railability-Core` 生成，通过 npm 安装）。
- **职责分离**：
  - 文档模型（`railx.project` v4 / `RAILX/4`）、命令事务、撤销/重做、几何计算、命中测试、吸附求解、地图渲染由 `Railability-Core` SDK 负责。
  - 编辑器侧（`src/core/`、`src/canvas/`、`src/components/`）负责状态编排、交互手势、覆盖层反馈、面板工作流、本地恢复与导出任务。
  - **禁止**在前端复制第二套文档/几何/属性系统，也**禁止**为局部编辑触发全量项目序列化或全量重算。
- **关键目录**：
  - `src/core/`：全局状态 `editorStore.ts`、国际化 `i18n.ts`、本地存储/恢复、导出与 Worker 桥接。
  - `src/canvas/`：`CanvasStage.vue`、交互状态机 `interaction.ts`、覆盖层渲染 `overlayRenderer.ts`、媒体变换 `mediaTransform.ts`。
  - `src/components/`：顶栏、工具栏、属性检查器、内容大纲、图层与方案、样式编辑器、工具箱、小地图、内联编辑与对话框。
  - `src/styles/editor.css`：编辑器布局与样式（基于 ValanceUI 设计令牌）。
  - `public/`：默认地图 `default.railx`、多语言包 `locales/`、更新日志 `changelog.json`。
  - `tests/`：Playwright 浏览器端到端回归测试（`tests/editor.spec.ts`）。

---

## 2. UI 设计与 ValanceUI 规范

- **优先使用 ValanceUI 组件**：所有新增或修改的界面控件必须遵循 ValanceUI 规范，优先使用 `@mizauka/valance-ui-vue` 提供的组件，避免手写原生 `<button>`、`<select>`、`<input>`、自定义弹窗、徽标或快捷键标签：
  - 基础与操作：`VlButton`、`VlIconButton`、`VlBadge`、`VlTag`、`VlDivider`、`VlKbd`、`VlIcon`
  - 表单：`VlInput`、`VlTextarea`、`VlSelect`、`VlSwitch`、`VlCheckbox`、`VlRadioGroup`、`VlSlider`、`VlStepper`、`VlSegmentedControl`、`VlPalettePicker`
  - 布局与导航：`VlWorkbenchShell`、`VlTitleBar`、`VlStatusBar`、`VlPanel`、`VlAccordion`、`VlScrollArea`、`VlSplitPane`、`VlPushDrawer`、`VlBottomDock`、`VlPagination`
  - 浮层与反馈：`EditorDialog`（基于 `VlDialog`）、`VlDockSheet`、`VlDropdown`、`VlContextMenu`、`VlCommandPalette`、`VlTooltip`、`VlToast`、`VlAlert`、`VlEmptyState`、`VlProgress`
- **统一使用设计令牌（Design Tokens）**：
  - 界面背景、文字、边框、强调色、警告/危险色、字号与行高统一使用 ValanceUI CSS 变量（如 `--accent-primary`、`--accent-warning`、`--accent-danger`、`--bg-base`、`--bg-surface`、`--bg-elevated`、`--bg-hover`、`--bg-chip`、`--text-primary`、`--text-secondary`、`--text-muted`、`--divider-hairline`、`--divider-strong`、`--ui-font-*`、`--ui-row-height`）。
  - **禁止**在组件样式或画布 HUD 覆盖层中硬编码亮/暗色值；Canvas 覆盖层（如 `overlayRenderer.ts`、`interaction.ts`）应读取 CSS 变量并随 `data-theme` / `data-palette` / `data-accent` 动态同步。
  - 地图对象颜色属于用户数据，**不得**随界面主题切换被改写。
- **一致的浮层与面板结构**：
  - 浮层标题统一使用 `<header>` + `<strong>` + `VlIconButton`（`icon="close" surface="transparent"`）。
  - 图标按钮必须提供明确的 `title` 与 `aria-label`；避免开发者字段名、模糊缩写、装饰性副标题、英文眉题或营销文案。
  - 弹窗与下拉菜单须约束在可视区内且支持滚动，不得被父容器圆角裁切。

---

## 3. 用户工作流与编辑体验

- **工作模式与非破坏性切换**：
  - 编辑和浏览模式及语言、主题保存为本机偏好，不写入项目，不产生撤销记录。
  - 浏览模式收起编辑界面与编辑覆盖层，仅允许查看与导航；切回编辑保留草稿、选区与面板输入。
  - 同一侧栏中，创建设置与已有对象属性一次只显示一个；内容、图层、样式、工具箱作为同级非模态面板。
- **绘制、放置与选择**：
  - 放置单点对象（车站、节点、文字、换乘、图标、线路标识）后自动返回选择模式，保留新对象选中及内联命名；绘制线路期间保持在绘线工具，完成整线后回到选择模式；不得因刷新或选中新对象自动切换到拖移模式。
  - 客运线路顶点创建车站，道路、普通线段与地形顶点创建普通节点；延长手柄仅显示于选中的非地形线路或端点，延长完成后选中新建端点便于直接按 `Enter` 命名。
  - 概览缩放（低于 `precisionZoom`）下禁止绘制与放置类工具误触，并给出明确提示；选择模式下允许点击选中与拖动平移。
  - `Esc` 分层取消：有进行中的拖拽/手势时先取消当前拖拽，不误清绘线草稿或直接退出工具。
  - 格式刷在点击不同类型对象时保留当前源对象并提示，视觉上区分源对象与目标选区。
- **画布反馈与快捷键**：
  - 指针悬停与拖拽过程须提供准确的动态光标（拖移 `grab`/`grabbing`、移动 `move`、角点缩放 `nwse-resize`/`nesw-resize`、延长手柄 `crosshair` 等）与状态栏实时读数（坐标保留 1 位小数，含吸附类型/缩放比例/旋转角度）。
  - 吸附目标环、线路插入预览（`+` 与目标线路名）、绘线中点长度胶囊、浮动快捷栏须保持高对比度与避让定位，不遮挡主要编辑目标和顶/底栏。
  - 点击画布空白处或拖移工具时回收焦点，确保 `Delete`、`Ctrl/⌘+Z`、方向键、空格拖移等快捷键立即可用。
- **对象保护与结构操作**：
  - 锁定对象（含继承自线路/分组/图层的锁定）仍可选中查看，解锁前禁止修改、移动、删除与结构编辑；底图默认锁定且不遮挡前景对象选择，也不显示悬停编辑框。
  - 非填充路径须开启“调整”后才允许整体拖动与缩放；填充地形可直接整体拖动和调整边框。
  - 线路拆分通过站名/节点选择器指定位置并保留共用车站、区间样式与里程；合并须明确提示采用的线路规则；删除线路清理其独占节点与换乘成员，整次操作可一次撤销。
  - 注释仅通过画布右键/长按菜单添加，仅编辑模式可见，浏览与图片导出时隐藏。
- **样式编辑器与草稿保护**：
  - 样式编辑器仅编辑线路样式，提供新建、编辑已有与从模板创建；车站通过属性面板选用已有样式、调整实例参数与变体，通过样式包管理资源；从对象属性进入时保留对象上下文，不得悄悄扩大保存范围。
  - 放弃未保存的线路样式修改前必须确认，取消确认保留全部输入（含未通过校验的输入）。

---

## 4. 移动端、触控与国际化

- **触控优先与桌面无损**：
  - 所有编辑功能须支持真实触摸操作（避免仅绑定鼠标事件或被透明遮罩拦截）；手机端主要触控目标不小于 `44px`，兼顾 `320px` 窄屏、横屏、软键盘与安全区。
  - 平板尽可能复用桌面布局与面板结构，仅针对触摸、软键盘和安全区适配；触屏适配不得因桌面设备具备触摸屏而覆盖桌面布局。
- **多语言**：
  - 界面支持简体中文、繁体中文、英文、日文（经由 `t()` 与 `public/locales/`）；新增界面文案须保持简洁并同步维护翻译键，不翻译用户地图内容。

---

## 5. 性能、存储与验收

- **性能底线**：
  - 优先消除全量序列化、深复制、无效重绘、重复查询与主线程阻塞；高频指针移动与连续参数拖动应按帧合并并通过覆盖层预览，释放后再提交一次撤销记录。
  - 后台任务（导出、路线、工具箱计算等）按任务代次和文档修订号丢弃过期结果，过期加载不得覆盖新编辑。
- **构建与验证命令**：
  - 修改内核后：按 [README 的内核联调说明](README.md#内核联调) 安装新的编辑器 SDK 包。
  - 类型检查：`npm run typecheck`（`vue-tsc --noEmit`）
  - 生产构建：`npm run build`
  - 端到端测试：`npm run test:e2e`（或针对改动模块运行 `npx playwright test -g "<关键字>"`）
- **版本、日志与文档卫生**：
  - 功能更新同步维护 `public/changelog.json`（按日期倒序、同日合并，提供简体中文、繁体中文、英文和日文条目）与 `BUILD_INFO.json`。
  - 禁止重复发布同一版本号。`public/changelog.json` 中每个版本只保留一条记录，跨日补充同一版本时合并到原发布日期。发布前检查版本号唯一，并确保最新版本与 `package.json`、`package-lock.json` 根包及 `BUILD_INFO.json` 一致。
  - 禁止向 `README.md` 堆砌单项功能教程、实现细节、大段配置示例、性能测试过程或更新日志。仅保留项目简介、快速开始、常用命令、内核联调、目录结构与许可。仅在这些内容发生变化时更新对应段落。
  - 文档只保留当前有效的架构、使用与验证说明，不提交临时日志、截图、逐轮审计流水账或过期报告；临时验证产物放入 `.gitignore` 排除的目录。
  - 每次交付须给出实际改动位置、用户可见变化、已执行的检查/测试命令与真实结果，发现回归须修复后再收尾。
