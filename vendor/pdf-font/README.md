# PDF 字形资源

字形来自 Noto Sans CJK SC Regular，来源为 [Noto CJK](https://github.com/notofonts/noto-cjk/blob/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf)，使用 OFL 1.1 许可，见 [LICENSE.txt](LICENSE.txt)。这里只保存 PDF 使用的字形轮廓，不是浏览器显示字体。

- `outlines.zip`：392 个 gzip 字形分块的单一资源包。ZIP 不重复压缩 gzip 内容，不改变分块字节。
- `manifest.json`：分块清单和整个资源包的 SHA-256，可核对字体更新。
- `LICENSE.txt`：随发布资源一起复制的字体许可。

正常构建通过 `python3 scripts/pdf-font.py extract <新目录>` 校验资源包和 `src/core/pdf/pdf-font-index.js`，再展开到 `dist/pdf-font/<资源指纹>/`。只依赖 Python 标准库，不下载字体、不安装字体转换依赖。输出目录必须不存在，校验失败不会留下半套字体或覆盖旧目录。

浏览器继续按本次 PDF 所需字符请求相应分块，不会下载整个 ZIP。每块覆盖 256 个 Unicode 码点，保留 1000 单位的字宽与曲线轮廓；PDF 只嵌入实际用到的字形。整理前后的分块已经逐字节核对。此方案减少仓库中的文件数量，资源总字节数基本不变。

## 更新字形

仅维护者重新生成字形时需要 `fontTools`：

```sh
# 从仓库根目录运行；source.otf 为维护者自行准备并核对许可的字体。
python3 -m pip install fonttools
python3 scripts/pdf-font.py generate /path/to/source.otf
npm run test:e2e -- --grep PDF
```

生成器同时更新资源包、清单与 JS 索引。更新字体时同步记录来源与许可；不要提交下载的源字体、展开的分块或 Python 缓存。已有兼容分块可用 `python3 scripts/pdf-font.py pack /path/to/blocks` 重新打包；ZIP 使用固定时间戳、排序和权限，相同输入得到相同资源包。重新从 OTF 生成时的轮廓/压缩结果可能随 Python、fontTools 版本变化，不要求不同工具版本之间的二进制一致性。
