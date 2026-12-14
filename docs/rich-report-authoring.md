# 富文本技术报告编写规范（v1）

3D & Robotics Insights 使用 Markdown 作为长期保存的正文格式，使用声明式组件表达图表、架构和交互实验。ChatGPT 或其他写作助手只需生成结构化数据，网站构建时负责排版。不要把聊天界面的 HTML、截图或任意脚本复制进文章。

## 发布与证据约定

- 正文放在 `content/reports/<slug>.md`，来源放在 `<slug>.sources.json`，报告索引在 `content/reports/index.json`。编号和 slug 保持稳定。
- 标题用 `## 章节 {#stable-id}`，参考文献用 `## 参考文献 {#references}` 与编号列表；正文用 `[1]` 引用。作者报告的数据、数学计算、概念示意和独立实测必须区分。
- 数学公式使用 `$...$` 和单独成行的 `$$`，表格采用 Markdown。既有 `flow` 围栏仍支持。
- 富文本组件使用 `insight-*` 围栏，内部必须是合法 JSON、`version: 1`。未知组件、版本、字段、无效数值或缺失说明均拒绝构建。图表说明应明确数据来源、条件和单位；数字出处在相邻正文中引用。
- 所有组件由网站本地模块统一渲染，原始 HTML 被转义，不允许任意 JavaScript、表达式执行、远程资源或跟踪代码。关闭 JavaScript 时仍应看见图表与实验默认结果。

## 分层架构图 `insight-architecture`

2–8 层，每层 1–4 个能力卡片；可用 `connector` 描述层间接口，最后一层不要设置它。箭头表示交互关系而非硬编码时间顺序。

```insight-architecture
{
  "version": 1,
  "title": "机器人求解架构",
  "layers": [
    {
      "label": "任务 Agent",
      "items": [
        "规划",
        "异常恢复"
      ],
      "connector": "目标 / 状态反馈"
    },
    {
      "label": "专业算法",
      "items": [
        "SLAM",
        "MoveIt 2",
        "Nav2"
      ],
      "connector": "动作目标 / 执行状态"
    },
    {
      "label": "执行和安全",
      "items": [
        "实时控制",
        "独立安全检查"
      ]
    }
  ],
  "note": "原创概念示意；不代表实机控制时间尺度。"
}
```

## 数据图表 `insight-chart`

支持 `line` 与 `bar`。2–12 个唯一标签，1–4 个系列；各系列长度与标签一致，数值必须为有限数。折线的横轴为等间距类别，如需表达时间间隔需先选用等间隔数据；条形图必须以零为基线且值非负。`min`、`max` 可选，默认包含零和全部数据；轴范围不可截断数据。图表附可访问的数据表，默认展开。图表不能用来暗示未提供的实验结果。

```insight-chart
{
  "version": 1,
  "title": "独立步骤可靠性",
  "kind": "line",
  "unit": "%",
  "labels": [
    "10 步",
    "20 步",
    "30 步"
  ],
  "series": [
    {
      "label": "单步 95%",
      "values": [
        59.87,
        35.85,
        21.46
      ]
    }
  ],
  "min": 0,
  "max": 100,
  "note": "依据 P=p^N 计算，独立、无重试假设；非实测数据。"
}
```

## 参数实验 `insight-demo`

仅允许网站实现并测试过的具名 preset。当前 `reliability` 为独立步骤概率实验，默认参数 `probability`（整数 70–100）与 `steps`（整数 1–100）。交互运行在浏览器中，不请求外部服务。PDF 使用预渲染的默认参数、概率、曲线和说明；Markdown 保留完整配置。

```insight-demo
{
  "version": 1,
  "title": "长程任务可靠性实验",
  "kind": "reliability",
  "defaults": {
    "probability": 95,
    "steps": 20
  },
  "note": "数学示意：步骤独立，固定单步成功率，无重试。"
}
```

## 配图及后续扩展

真实研究图片仍使用 `content/reports/figures.json` 和受许可约束的本地/白名单资源，保留来源、替代文本与版权说明。不要从搜索结果直接复制图片。下一阶段再增加多图布局与三维模型预览；在明确本地 GLB 资产许可、尺寸上限、性能和无脚本后备图之前不允许任意外部三维资源。

## 校验

1. `node tools/test-reports.mjs`：组件约束、静态构建、数学公式、交互逻辑及旧文章回归。
2. `node tools/build.mjs`：完整站点及原有图片、导航、墨水屏版构建。
3. `node tools/export-report-pdfs.mjs` 和 `python3 tools/verify-report-pdfs.py`：PDF 生成与校验。
4. 审阅桌面、移动端和 PDF；检查图表单位、证据口径、对比基线、默认实验值和来源链接，再批准发布。

真实示例：[第 015 篇深度报告](https://wqs111000.github.io/3d-robotics-insights/reports/agentic-problem-solving/)。
