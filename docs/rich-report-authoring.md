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

## 轻量三维科研组件 `insight-spatial`

所有示例使用右手坐标系、Z 向上。只允许经过验证的结构化数据，构建时生成可访问的静态 SVG，用户点击启动按钮后才动态导入共享的本地渲染模块。无需 WebGL、GPU 服务器、第三方 CDN 或模型 API；浏览器只在交互或播放时重绘。PDF 保留固定投影和状态说明，Markdown 保留原始 JSON。关闭组件、离开可见区域或隐藏标签页时停止播放。

| kind | data | 约束与含义 |
| --- | --- | --- |
| frames | translation, rotation, point | 3 元向量；rotation=[roll,pitch,yaw]（度），变换采用 Rz Ry Rx，位置单位 m |
| trajectory | poses, reference（可选） | 每条 2–256 个三维位置样本（m）；按索引回放，非时间同步、非姿态估计 |
| pathfinding | grid, start, goal | 2–24 行/列，等宽 0/1 字符串；起终点为零基 [x,y]，A* 四邻域，单位边代价 |
| arm | lengths, baseHeight, poses | 两根连杆（m），底座高（m）；2–120 组 [yaw,shoulder,elbow] 角度（度） |
| pointcloud | points | 2–512 个三维点（m），按相对高度着色；可旋转观察，无网格、纹理或真实 RGB |

坐标绝对值不超过 1000 m；旋转角范围 -180° 至 180°。机械臂是简化三自由度模型；离散工作空间采样不等于安全可达域，角度序列不等于通过碰撞检测的规划。所有合成演示均需在 note 中注明，不得冒充实测数据。三维渲染采用正交投影；改变视角不修改数据。真实轨迹和点云发布前必须脱敏、降采样并确认数据权利。

```insight-spatial
{
  "version": 1,
  "title": "坐标变换",
  "kind": "frames",
  "note": "原创数学示意，单位 m 与度。",
  "data": {
    "translation": [
      1,
      0,
      0.5
    ],
    "rotation": [
      0,
      0,
      30
    ],
    "point": [
      0.5,
      0,
      0
    ]
  }
}
```

### 资源预算

采用二进制容量单位（KiB/MiB），统计实际未压缩的部署文件。原生三维组件包含内联配置与静态 SVG；当前禁止外置空间资产、GLB、3DGS 和远程模型 URL。

| 项目 | 上限 |
| --- | ---: |
| 共享按需渲染模块 | 100 KiB |
| 每篇报告初始三维新增标记（含激活脚本） | 500 KiB |
| 单个空间组件 | 2 MiB |
| 每篇报告全部空间组件及共享模块 | 5 MiB |
| 全站空间组件与共享模块 | 100 MiB |
| 全站未压缩部署目录预警 | 300 MiB |
| 全站未压缩部署目录阻断 | 500 MiB |

构建后及 PDF 生成完成后运行 `node tools/check-resource-budget.mjs dist`。统计结果写入公开的 `resource-budget.json`，记录每篇报告的空间标记字节数、按需模块大小和部署目录容量。预算不包含浏览器缓存策略或每月实际访问流量；不能将容量检查当成流量监控。对大场景应另行设计共享资产、许可、降采样、加载和卸载策略，并单独审批。

示例：[坐标与轨迹](https://wqs111000.github.io/3d-robotics-insights/reports/geometry-foundation-models-slam/) · [A*](https://wqs111000.github.io/3d-robotics-insights/reports/interactive-navigation/) · [机械臂](https://wqs111000.github.io/3d-robotics-insights/reports/mobile-manipulation/) · [点云](https://wqs111000.github.io/3d-robotics-insights/reports/real-to-sim-scene-construction/)。

## 配图及后续扩展

真实研究图片仍使用 `content/reports/figures.json` 和受许可约束的本地/白名单资源，保留来源、替代文本与版权说明。不要从搜索结果直接复制图片。多图布局和 GLB 场景预览仍待独立设计；当前仅允许轻量内联空间数据。

## 校验

1. `node tools/test-reports.mjs`：组件约束、静态构建、数学公式、几何计算、资源预算与旧文章回归。
2. `node tools/test-rich-browser.mjs` 与 `node tools/test-spatial-browser.mjs`：Chromium 桌面和移动尺寸测试，验证按需加载、交互和释放。
3. `node tools/build.mjs`：完整站点及原有图片、导航、墨水屏版构建。
4. `node tools/export-report-pdfs.mjs` 和 `python3 tools/verify-report-pdfs.py`：PDF 生成与校验。
5. 审阅桌面、移动端和 PDF；检查图表单位、证据口径、对比基线、默认实验值和来源链接，再批准发布。

真实示例：[第 015 篇深度报告](https://wqs111000.github.io/3d-robotics-insights/reports/agentic-problem-solving/)。
