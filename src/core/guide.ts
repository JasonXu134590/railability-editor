const mobileProperties = ".is-mobile .editor-mobile-dock .vl-dock-tab:nth-of-type(2)"

export const guideChapters = [
  { title: "新建一张图", anchors: [".top-bar [data-guide=\"files\"]"], steps: [
      "打开“文件 → 新建地图”，从一张空白图开始。",
      "点击顶部的图名，改成你想要的名字，比如“我的地铁图”。",
      "想从已有的图接着编辑？使用“打开”选择 RAILX 文件。",
    ] },
  { title: "画出第一条线路", anchors: [".rail-bar [data-editor-tool=\"line\"]", ".editor-mobile-dock"], steps: [
      "点击“绘线”，先在地图上点一下放起点，再点一下放第二站。",
      "电脑上继续点击放站；手机上从线路末端拖出下一站。",
      "先画三站试试，画好后点击“完成绘线”。",
    ] },
  { title: "给车站起名字", anchors: [mobileProperties, ".inspector-panel .panel-heading"], steps: [
      "切到“选择”，点击一个车站，再点击“编辑站名”。",
      "主站名填“中央站”；副站名可以填英文或日文，不需要就留空。填好后点“完成”。",
      "以后选中车站，也能在属性里改名。手机上点底部的“属性”。",
    ] },
  { title: "移动、补站和撤销", anchors: [".mode-controls"], steps: [
      "在“选择”模式中，拖动车站可移动车站，从空白处拖动可平移地图。",
      "少了一站？点击“车站”，再点击线路上的位置。转弯不设站时，用“控制点”。",
      "操作错了就点左上角“撤销”；想恢复刚撤销的内容，点旁边的“重做”。",
    ] },
  { title: "修改线路颜色", anchors: [mobileProperties, ".inspector-panel .panel-heading"], steps: [
      "用“选择”点击线路，在属性里查看名称、颜色和外观。",
      "在这里换颜色、调线宽，也可以选现成的线路样式。地图会跟着更新。",
    ] },
  { title: "换一种车站样式", anchors: [mobileProperties, ".inspector-panel .panel-heading"], steps: [
      "选中车站，在属性里找到“车站样式”。",
      "先试一个内置样式，看看地图上的车站是否变成了你想要的样子。",
      "想一次改多个车站？先用“框选”选中它们，再修改共同属性。",
    ] },
  { title: "自己编辑样式", anchors: [".rail-bar [data-guide=\"styles\"]", ".editor-mobile-dock"], steps: [
      "点击“样式”，先选“线路样式”或“车站样式”，再选“从模板创建”。",
      "选一个模板，再选择图层并调整大小、颜色和位置。",
      "取个名字并保存，再回到对象的“外观”里选用它。修改已有的共享样式，会一起改变使用它的其他对象。",
    ] },
  { title: "添加换乘、文字和图片", anchors: [".rail-bar [data-editor-tool=\"connect\"]", ".editor-mobile-dock"], steps: [
      "要连接两个车站？点击“换乘”，再依次点击这两个车站。",
      "点击“文字”后，在地图上点位置并输入内容。“图标图片”可以放图标、导入图片。",
      "只想给自己留个说明？右键地图或在选择模式下长按，添加便签。便签不会出现在导出的图片里。",
    ] },
  { title: "整理地图与查找路线", anchors: [".rail-bar [data-guide=\"toolbox\"]", ".editor-mobile-dock"], steps: [
      "地图大了找不到车站？在“内容”里搜索名称，再点定位按钮。常看的位置可以存到“书签”。",
      "在“内容”里用分组整理线路，用图层安排谁画在上面；锁定后就不容易误改。",
      "打开“工具箱 → 路线查询”，填起点和终点后查询。需要绕路时，再展开“途经与避开”。",
    ] },
  { title: "给车站加编号", anchors: [mobileProperties, ".inspector-panel .panel-heading"], steps: [
      "先选中线路，在属性里启用“车站编号”，填写线路简称，比如 JY。",
      "再选车站，填本站编号，比如 01。使用带编号的车站样式，就能显示 JY01。",
      "整条线一起编号时，用“编辑整线编号”；不需要编号的线路可以不启用。",
    ] },
  { title: "保存，下次接着画", anchors: [".top-bar [data-guide=\"save\"]"], steps: [
      "点击顶部“保存”，把图保存为 RAILX 项目。这个文件以后还能继续编辑。",
      "下次用“打开”载入文件即可继续编辑。",
      "浏览器备份可在“文件 → 本地恢复副本”管理。",
    ] },
  { title: "导出图片或 PDF", anchors: [".top-bar [data-guide=\"export\"]", ".top-bar [data-guide=\"files\"]"], steps: [
      "需要分享图片时，打开“导出”并选择“导出 PNG”。",
      "需要放大仍清晰的图时选“导出 SVG”。打印用“印刷排版 / PDF”。",
      "只导出一部分时，先框选，再选择导出所选对象或框选区域。以后想再看教程，从“帮助”打开。",
    ] },
]
