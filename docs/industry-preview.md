# 产业洞察预览

本分支只增加预览工具。正式构建仍写入 dist，不含产业样稿。样稿来自草稿 #1 的指定版本，保持原预览授权、发布日期和第 9 期期号。预览版把一个入口放到深度研究之后，另提供栏目页、五个案例的正文锚点和独立搜索类型。文章与栏目复制链接指向当前预览地址。

在干净工作目录中按 README 完成普通构建与报告 PDF 导出，然后运行以下命令。已有 dist-industry-preview 时先将旧产物移至另一个目录。

```sh
git fetch origin feat/embodied-business-weekly
node tools/preview-industry.mjs
python3 -m http.server 4690 --bind 127.0.0.1 --directory dist-industry-preview
```

安装 Python Playwright 和 Chromium 后，在另一终端运行以下检查。

```sh
PORTAL_CHROME=/usr/bin/chromium python3 tools/test-industry-preview.py http://127.0.0.1:4690 ../screens
```

预览副本限私下审阅，不能用作 Pages 上传目录。正式接入前须单独核准稿件、重新核对来源，并按正式发布状态生成导航、索引和规范链接。
