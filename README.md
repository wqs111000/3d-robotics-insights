# 3D & Robotics Insights · 三维与机器人技术观察

一个关于 3D 和机器人的个人技术笔记站，记录值得读的论文、开源项目与工程案例。 目前涵盖三维重建、空间感知、机器人仿真、导航与操作，也会继续纳入其他 3D 和机器人方向。重点看方案解决了什么、有哪些限制、怎样验证。

**[打开网站](https://wqs111000.github.io/3d-robotics-insights/) · [往期归档](https://wqs111000.github.io/3d-robotics-insights/#archive) · [深度报告](https://wqs111000.github.io/3d-robotics-insights/reports/)**

- **技术观察**：按期更新，可按专题筛选和搜索。每篇有独立地址，保留论文、代码或官方文档链接。
- **深度报告**：围绕一个具体工程问题对照不同路线，标明证据与验证边界。报告提供 PDF 和 Markdown 下载；页面可直接分享或复制链接。
- **具身机器人商业周报（分支试验）**：关注真实客户需求、交付、持续运营与复购，独立期号和归档。当前在 `feat/embodied-business-weekly` 分支测试，以第 9 期为样稿，尚未上线正式网站。见[栏目维护说明](docs/business-weekly.md)。

## 从哪篇读起？

- [RUA 机器人使用智能体的控制接口与真机表现](https://wqs111000.github.io/3d-robotics-insights/reports/robot-use-agent/)
- [交互式导航中的绕行、移障与开门](https://wqs111000.github.io/3d-robotics-insights/reports/interactive-navigation/)
- [NVIDIA SimReady Central 与仿真资产验证](https://wqs111000.github.io/3d-robotics-insights/reports/nvidia-simready-central/)
- [DALIO：退化感知激光惯性里程计深度解析](https://wqs111000.github.io/3d-robotics-insights/reports/dalio-degeneracy-aware-lio/)
- [移动操作：从导航到抓放](https://wqs111000.github.io/3d-robotics-insights/reports/mobile-manipulation/)
- [视觉语言导航（VLN）](https://wqs111000.github.io/3d-robotics-insights/reports/vision-language-navigation/)
- [动态环境下的机器人空间记忆与自主导航](https://wqs111000.github.io/3d-robotics-insights/reports/dynamic-spatial-memory/)
- [动态环境检测与地图增量更新](https://wqs111000.github.io/3d-robotics-insights/reports/dynamic-map-updates/)
- [三维场景表达与语义空间记忆](https://wqs111000.github.io/3d-robotics-insights/reports/scene-representation-semantic-memory/)
- [主动感知、Frontier 与自主探索](https://wqs111000.github.io/3d-robotics-insights/reports/active-perception-exploration/)
- [记忆驱动的 ObjectNav 与 VLN](https://wqs111000.github.io/3d-robotics-insights/reports/memory-driven-objectnav-vln/)
- [三维重建基础模型与在线 SLAM](https://wqs111000.github.io/3d-robotics-insights/reports/geometry-foundation-models-slam/)
- [Real-to-Sim 场景构建](https://wqs111000.github.io/3d-robotics-insights/reports/real-to-sim-scene-construction/)

## 小站怎么搭的？

文章索引和元数据用 JSON，扩展阅读笔记和深度报告用 Markdown。Node.js 脚本将内容、HTML/CSS/JavaScript 模板和素材生成到 `dist/`。GitHub Actions 构建并发布到 GitHub Pages。页面不需要后端、数据库或付费 API。

本站另用 AI 定期从 arXiv、GitHub 等公开来源搜集新进展，供选题和撰写参考。这个步骤与静态部署分开；复用仓库搭站不需要运行 AI 任务。

### 本地预览

以下命令适用于 macOS、Linux 和 Windows 的 WSL。准备 Git、Node.js 22 和 Python 3，确保 PATH 上有 `python3`；构建时需要联网获取部分原始配图：

```sh
git clone https://github.com/wqs111000/3d-robotics-insights.git
cd 3d-robotics-insights
node tools/test-reports.mjs
node tools/build.mjs
python3 -m http.server 8000 --directory dist
```

打开 [http://localhost:8000](http://localhost:8000/)。普通预览不要求生成 PDF；若要一并预览下载文件，需要 Chrome、可用的中文字体，以及用于验证的 Poppler（`pdftotext`）：

```sh
node tools/export-report-pdfs.mjs
python3 tools/verify-report-pdfs.py
```

Chrome 不在 PATH 时，先将 `REPORT_CHROME` 设为可执行文件路径。公开版本由 CI 安装 Noto CJK 字体并生成、校验 PDF。

### 商业周报分支预览

在 `feat/embodied-business-weekly` 分支下运行：

```sh
node tools/test-business.mjs
INSIGHTS_PREVIEW=1 node tools/build.mjs
python3 -m http.server 8000 --directory dist
```

打开 [http://localhost:8000/business/](http://localhost:8000/business/)。预览构建包含获准预览的样稿；普通构建只收录 `publish_approved: true` 的周报。当前第 9 期保留 `publish_approved: false`，前八期尚未迁入。分支 CI 生成可下载的预览构建产物，不部署 GitHub Pages；现有定时任务也尚未改变。

### 报告中的数学公式

公式在 Node.js 构建时由固定版本 KaTeX 0.19.1 排为 HTML 与 MathML。库、样式和字体保存在 `vendor/katex-0.19.1/`；构建不需要 `npm install`，读者浏览网页和导出 PDF 时也不需要请求外部公式服务。第三方库的来源、校验和与 MIT 许可见该目录。

行内公式使用 `$r_i^2$` 或 `\(r_i^2\)`；独立公式用单独成行的 `$$` 包围：

```tex
$$
\mathbf{H}=\sum_{i=1}^{N}\mathbf{J}_i^{\mathsf T}\mathbf{J}_i
$$
```

较长推导用 `aligned` 拆成有意义的多行，并在正文说明变量和适用条件。手机上的独立公式可在自身区域横向滚动；打印会取消滚动裁切。公式错误会使构建失败，避免静默发布未经排版的 LaTeX。代码块、行内代码、链接地址和普通美元价格不参与公式解析；需要字面美元符号时写 `\$`。流程、配置和伪代码仍放在代码块中。提交前运行 `node tools/test-reports.mjs`，并检查手机预览及 PDF 的长公式和矩阵。

### 内容与发布

| 路径 | 用途 |
| --- | --- |
| `content/articles.json` | 技术观察、期号与专题索引 |
| `content/observations/` | 技术观察的扩展阅读笔记 |
| `content/reports/` | 报告 Markdown、目录、引文和图示元数据 |
| `content/business/index.json`、`content/business/issues/` | 商业周报独立索引、每期 Markdown 与来源记录 |
| `template.html`、`styles.css`、`app.js` | 技术观察首页模板与交互 |
| `tools/`、`.github/workflows/deploy.yml` | 构建、测试、PDF 导出与 Pages 发布 |
| `.github/workflows/preview.yml` | 测试分支和 PR 的构建验证、预览产物 |

新增内容时保持文章 ID 和报告地址稳定，核对原始出处，并在审阅后设置 `publish_approved: true`。在仓库的 **Settings → Pages → Source** 选择 **GitHub Actions**；推送 `main` 即触发发布，也可在 `main` 上手动运行 **Build and deploy GitHub Pages**。部署任务仅允许 `main` 执行，其他分支的手动构建不会更新正式站点。用自己的仓库或域名部署时，还需检查 `content/articles.json` 中的 `site.public_url`，以及 `tools/share.mjs`、`tools/reports.mjs` 中的默认公开地址；部署后确认分享卡片和文章链接指向新站。

## 源码与引用

站点源码公开可查阅，仓库目前未附单独的开源许可证。引用论文、代码或第三方配图时，请核对原始出处和各自许可。
