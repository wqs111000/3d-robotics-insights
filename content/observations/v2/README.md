# 技术观察详情页 v2

新增文章使用 `detail_version: 2`；已有文章不迁移，仍由原模板和 reading-notes.json 渲染。

- 每篇 Markdown 放在本目录，文件名为稳定 article ID。
- index.json 保存对应英文论文原题、关联报告、原创技术示意图和作者结果对照图。
- 采用八个 H2 章节，按 overview / background / innovations / mechanism / results / limitations / reproduction / judgment 顺序，标题明确实际内容。
- 数字引用 [1]、[2] 等按 articles.json 当前条目的 sources 顺序；原始资料目录由构建器生成，引用与原始链接对应。公式复用报告的本地 KaTeX；不调用外部渲染服务。
- 数据图须标注指标、单位、对照口径和证据来源。原创流程图不冒充作者原图。
- 首页仍沿用卡片，只改变新增条目的标题和摘要；旧条目及历史快照不修改。
- v2-manifest.json 为构建产物；测试分别检查 v1 与 v2 的章节、引用、公式、图表及 Markdown 下载。
