# AI 绘图任务评测

在 Editor Next 目录运行以下命令。默认使用脚本化的工具调用，浏览器加载测试地图，执行真实 SDK 编辑，保存 RAILX，再由独立的地图实例读取结果。

```sh
npm run build
npm run test:ai-benchmark
```

需要比较模型时，在运行环境中提供 `RAIL_AI_URL`（完整的 OpenAI 兼容聊天补全接口地址）、`RAIL_AI_MODEL` 和可选的 `RAIL_AI_KEY`。密钥仅在 Node 请求中使用。实时评测会发送合成地图的上下文和提示词，可能产生模型费用。下例只运行换乘任务，每项重复三次。

```sh
RAIL_AI_BENCH=live npm run test:ai-benchmark -- --grep transfer --repeat-each=3 --workers=1
```

`AI_METRIC` 记录单项结果。末尾的 `AI_SUMMARY` 汇总保存结果通过率、未取得结果的次数、误报完成比例、重复执行成功率、平均调用次数和耗时。模型未提供 Token 用量时，均值可为空。误报完成比例使用末条回复中的完成用语做近似判断。可结合误报验证次数和独立验收结果查看。

50 项任务来自 9 类参数化场景，涵盖属性、对象引用、单线、换乘、闭环、局部布局、大图、连续修改和撤销。检查内容包括目标值、站序、闭环、共用节点和原有线路及车站的关键字段。坐标任务按指定值验收，若坐标使线路折返或压住站名，助手仍应提示风险。脚本评测只验证工作流和数据结果，模型理解能力需要另行运行实时评测。

## 线网制图质量

运行 `npx playwright test tests/ai-schematic.spec.ts tests/ai-cartography.spec.ts tests/ai-agent.spec.ts -g cartography`。棋盘样例检查站序、转弯、重叠、无关穿站和标签。浏览器样例覆盖同步求解、Worker 求解、SDK 字框检查和整轮撤销。

城市样例需要 Python 3 和工作区的 `../Examples/rmp_projects`。按线路颜色提取连续路段，选站数最多的六段，分别保留和移除参考锚点。输出 `CARTOGRAPHY` 指标和 Playwright SVG 附件。SVG 只用于检查几何与站名位置，不能替代编辑器渲染。RMP 图中独立的文字、虚拟节点、分支或站外换乘可能无法还原。评测不代表完整城市的运营服务。

### 准备真实线路输入

`python3 scripts/network-input.py 数据文件 --line 线路名` 输出可用于 `preview_network` 和 `solve_network_layout` 的 lines。预览需另加 title。可重复指定 --line。创建工具一次支持 16 条线，每条最多 128 个站点输入。运行前核对同名站和换乘，工具按站名合并。

- CSV 使用 UTF-8，列为 `line,sequence,station,longitude,latitude`，可附加 secondaryName。
- GTFS ZIP 从 stops、routes、trips、stop_times 提取每条线路站数最多的代表行程，站数相同时优先出现次数多的行程。支线和反向行程需另行核对。
- RMP JSON 使用图上的坐标作为世界坐标锚点，单位放大十倍。适合在空白项目中使用。

横纵线按从西到东、从北到南的顺序输入，并指定 E-W、N-S。可用 southOf、eastOf 补充平行线路的先后关系。geo 为经度、纬度，anchor 为锁定的画布坐标。hints.strategy 支持 auto、grid、ring-radial、corridor、geographic、central 和 compact。使用 optimize_network 时传入目标 pathIds。straighten 调整折点，align 对齐线路，expand 围绕 focusNodeId 扩大间距，labels 仅修复标注。修改能否保留由 SDK 复查结果决定。
