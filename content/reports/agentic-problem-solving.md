## 01. 核心观点：算法的组织方式正在发生变化 {#scope}

**摘要。** 随着基础模型、工具调用、推理时计算扩展与自主代码生成的发展，复杂任务的求解方式正在出现一种新的组织形式：由大模型智能体理解目标、分析当前状态、动态选择专业算法与工具，通过独立验证、失败诊断、反馈优化和重新规划获得可交付的结果。SWE-agent、AlphaEvolve、SimNet++ 和 Robot-Use Agent 等研究展示了这种架构在软件工程、算法发现、三维重建和机器人操作中的不同实现。[9][15][17][18]

**结论先行。** 对现有单模型效果受限、异常情况众多且求解路径不唯一的任务，Agent 可能成为组织求解过程的核心，而传统数学算法、专业模型、工程软件与数值求解器则成为其能力组件。但 Agent 不是万能算法；真正有价值的是动态决策、可靠外部反馈与成本约束下的任务完成质量。本文用 Agent-Centric Problem Solving（以智能体为中心的问题求解）概括这一架构趋势；它是分析性命名，而非统一学术标准。本文不主张所有算法都应被 Agent 替代。

**关键词：** Agentic AI、Algorithm Orchestration、Verifier、Test-Time Scaling、Harness、Automated Algorithm Design、Real-to-Sim。

```flow
title: 求解范式的四种典型组织方式
step: Algorithm-Centric | 人工设计算法和执行流程
step: Model-Centric | 数据驱动的专用模型
step: Foundation Model-Centric | 跨任务理解与生成
step: Agent-Centric | 动态组织专业能力，反馈修正
note: 概念性演进，各阶段相互补充，不是严格的历史替代关系。
```

| 维度 | 传统算法 | 深度学习 | Agentic AI |
| --- | --- | --- | --- |
| 求解核心 | 数学建模 | 数据学习 | 任务推理和组织 |
| 执行流程 | 人工设计 | 网络及外围程序 | 运行时动态形成 |
| 异常处理 | 规则及分支 | 模型泛化 | 诊断、重试、重新规划 |
| 计算预算 | 通常有固定上限 | 通常固定推理 | 可动态分配 |
| 优化对象 | 算法指标 | 模型指标 | 任务质量、成本、风险 |
| 结果 | 算法输出 | 模型预测 | 经验证成果与剩余不确定性 |

传统算法往往围绕一类问题形成一个固定求解器。Agentic 系统尝试把求解路径本身也变成决策对象。两者不是对立关系：成熟算法可以提供稳定、高效的基础能力，智能体主要处理跨模块协同和长尾问题。

## 02. 技术思想的起源与演进 {#history}

Agentic AI 不是凭空产生的新体系。Rice 在 1976 年已提出 Algorithm Selection：根据问题实例特征、算法空间与性能指标选择算法。[1] AutoML、超启发式搜索、符号规划、进化计算、程序合成和强化学习，则分别处理模型选择、求解规则、搜索及策略优化。

| 阶段 | 代表方向 | 核心贡献 |
| --- | --- | --- |
| 1976 | Algorithm Selection [1] | 按实例选择算法 |
| 1990—2020 年代 | AutoML、进化计算、程序合成 | 自动搜索参数、结构与程序 |
| 2022—2023 | SayCan、ReAct [2][3] | 语言决策与外部技能、环境交互 |
| 2023 | Toolformer、Reflexion、FunSearch [4][5][6] | 工具使用、反馈记忆、可评价程序搜索 |
| 2024 | SWE-agent、AI Scientist [9][10] | 完整软件工程和科研工作流 |
| 2025 | AlphaEvolve [15] | 进化式代码修改与算法发现 |
| 2026 | Fast-RUA、SimNet++ [17][18] | 空间工具、物理验证与场景程序 |

大模型带来的变化是用自然语言理解、跨领域先验和代码生成能力连接这些技术。它可以参与构造问题表示，提出候选方案，并根据执行反馈调整搜索空间。但规划能力、问题可解性判断仍有局限。[7][16]

固定工作流与 Agent 也应区分：前者在预设代码路径中调用模型，后者允许模型在约束内决定后续工具和执行步骤。[13] 很多可靠产品会混合使用两者。

## 03. 从固定函数映射到动态求解过程 {#formulation}

传统预测可以抽象为 $y=f_\theta(x)$；复杂 Pipeline 则是多个算子的组合：

$$
y=f_n\circ f_{n-1}\circ\cdots\circ f_1(x).
$$

实际传统算法也可包含条件、递归与反馈，区别并不是“有无循环”，而在于跨工具的选择和求解结构是否由运行时策略决定。

令任务目标为 $G$，当前求解状态为 $S_t$，历史为 $H_t$，剩余预算为 $B_t$，工具集合为 $\mathcal{A}$：

$$
\begin{aligned}
u_t&\sim\pi_\theta(u\mid G,S_t,H_t,B_t,\mathcal A),\\
S_{t+1}&=\mathcal T(S_t,u_t),\\
e_{t+1}&=\mathcal V(S_{t+1},G),\\
H_{t+1}&=\operatorname{Update}(H_t,u_t,e_{t+1}).
\end{aligned}
$$

$u_t$ 可以是算法调用、参数调整、并行搜索或生成新程序；$\mathcal T$ 是执行环境，$\mathcal V$ 是验证器。停止条件包括达标、预算耗尽、无可行方案或需要人工决策。

```flow
title: 动态求解闭环
step: 目标与约束 | 定义任务规格及预算
step: Agent 决策 | 选择、组合或生成算法
step: 专业工具执行 | 产生候选解与可观测状态
step: Verifier | 测试、诊断、裁决
step: 结果交付 | 质量、证据和限制
feedback: 验证未通过时，将失败证据返回 Agent，更新状态并重新规划；不可解或超预算时明确停止。
note: 原创概念图；不是某篇论文的完整实现。
```

系统级目标应将质量和资源联合考虑：

$$
\max_\pi\ \mathbb E[Q(y,G)-\lambda C-\mu T-\nu R]
$$

$$
g_i(y)\leq 0,\qquad h_j(y)=0.
$$

$Q$ 表示结果质量，$C$ 为计算及工具成本，$T$ 为时间，$R$ 为风险。硬约束不能只作为可交换的奖励项，例如安全关键动作必须由独立执行机制限制。上述公式是本文的统一抽象，不是原论文逐式复现。

## 04. 核心系统架构：Agent、工具、状态与交付 {#architecture}

```flow
title: 面向专业领域的 Agent Harness
step: Task Specification | 目标、验收、权限、预算
step: Orchestration | Planner、Router、Diagnoser、Optimizer
step: Algorithm & Tools | 数值求解器、模型、软件、代码
step: State & Verifier | 状态、记忆、独立验证与错误反馈
step: Delivery | 成果、日志、风险和证据
feedback: 任务状态贯穿所有层；验证结果驱动下一轮选择。
```

### 任务规格与工具契约

模糊任务应转化为可执行规格。例如“重建房间”应明确精度、输出格式、对象完整性、物理交互能力、资源上限与验收方式。

| 工具契约字段 | 三维算法示例 |
| --- | --- |
| 输入输出 | 点云、标定、位姿；网格或变换 |
| 适用前提 | 重叠率、初始位姿、尺度 |
| 已知失效 | 遮挡、反光、低纹理、动态干扰 |
| 资源开销 | GPU 显存、时间、外部服务 |
| 质量反馈 | Fitness、RMSE、覆盖率 |
| 安全与权限 | 可逆性、硬件动作、文件写权限 |

调度器不应只知道函数签名，还应获得算法能力边界和失败语义。若存在成熟的确定性路由规则，应首先使用它，只有超出规则范围时才调用更昂贵的模型。

### 动态代码生成

当工具库不足时，可以生成新程序并测试。若验证通过，将其登记为新工具：

$$
\mathcal A_{t+1}=\mathcal A_t\cup\{a_{\mathrm{new}}\}.
$$

生成代码必须在沙箱中运行，限制网络、文件、资源与硬件访问，并保存版本。自动扩展工具并不意味着可以随意修改生产环境。

### 状态与记忆

| 类型 | 内容 |
| --- | --- |
| Working Memory | 当前目标、预算、中间结果 |
| Semantic Memory | 算法知识、工具文档、领域规则 |
| Episodic Memory | 历史任务、错误、成功案例 |
| Procedural Memory | 经验证的技能与处理流程 |

Reflexion 通过语言反馈与情景记忆改善后续尝试，展示了不修改模型权重也能复用经验的可能性。[5] 记忆增加并不等于能力提高：错误经验会传播，必须验证、标注适用条件并进行淘汰。

## 05. Verifier：决定系统上限的核心组件 {#verifier}

大模型可以产生很多候选方案，但候选数量不等于正确性。无可靠外部反馈时，模型的自我修正可能重复或放大错误；ICLR 2024 的相关研究在特定推理设置下观察到了这一问题。[8]

| 验证器 | 典型实现 |
| --- | --- |
| 规则与类型 | Schema、参数范围、权限 |
| 数学 | 符号计算、形式化证明、数值残差 |
| 几何 | 点云距离、重投影、深度一致性 |
| 物理 | 碰撞、能量、动力学、FEM |
| 功能 | 编译、单元测试、集成测试 |
| 统计 | 留出集、重复实验、置信区间 |
| 感知 | VLM、感知相似度、人工评审 |
| 真实任务 | 实机、用户验收、独立复现 |

```flow
title: 由低成本到高真实性的验证体系
step: 合法性 | 格式、参数和权限
step: 局部有效性 | 输入质量、局部约束
step: 专业指标 | 几何误差、功能、统计
step: 系统验证 | 集成测试、物理仿真
step: 真实验收 | 实机、用户或独立实验
note: 分层验证是工程建议；并非越高层就一定覆盖所有错误。
```

需要特别防止评价投机。Agent 可能通过修改测试、针对验证集优化或利用仿真漏洞提高分数，却降低真实质量。应将可修改的候选解与不可随意修改的验收规则隔离，使用留出测试、盲测、跨环境验证和人工抽查。验证器应返回失败证据，而不仅仅是布尔值。没有客观真值的任务，则应交付不确定性与人工复核条件。

## 06. 跨领域代表性研究 {#cases}

### SWE-agent：从生成代码到自主软件工程

SWE-agent 通过专门的 Agent-Computer Interface（ACI）让模型搜索仓库、编辑文件、运行程序和测试。原始论文报告 SWE-bench pass@1 为 12.5%，HumanEvalFix 为 87.7%；这是 2024 年论文实验条件下的历史结果，不是当前 Coding Agent 上限。[9] 软件工程有编译、测试与版本控制这些成熟外部反馈机制，其经验可以迁移到其他专业任务的接口设计。

### FunSearch 与 AlphaEvolve：从调用算法到发现算法

FunSearch 结合语言模型、程序库与自动评价器搜索新的程序。[6] AlphaEvolve 扩展到进化式代码修改：候选算法接受执行评价，优胜版本进入后续搜索。[15]

```flow
title: 进化式算法发现的简化流程
step: 初始程序库 | 已有算法与约束
step: LLM | 生成候选代码变体
step: 执行评价 | 正确性、性能、成本
step: 候选选择 | 保留有效方案
feedback: 将评价与优秀候选返回生成器，继续迭代。
```

AlphaEvolve 报告发现使用 48 次标量乘法的两个 $4\times4$ 复数矩阵乘法构造，改进此前 49 次的组合方案。这一数学结果不能直接等同于实际硬件上的加速比，也不能证明对所有算法都能自动发现改进。[15] 核心价值是把程序本身纳入可验证的搜索空间。

### SimNet++：从视觉重建到物理场景程序

SimNet++（TUM，2026 年 12 月 8 日预印本）从多视角图像构造可编辑、部件级场景程序，覆盖 ScanNet++ 全部 1,006 个场景。多模态 Agent 组织物体发现、视角选择、可复用物体程序生成；部件级几何优化恢复刚体位姿、关节状态与局部形状；视觉、几何和物理检查用于处理对齐、穿插与稳定性问题。[18]

其重要性在于把语义和结构生成与精确数值约束连接。传统 Mesh、点云和 Gaussian 可服务观测，但独立对象、关节、碰撞和物理属性才使场景可用于交互仿真。场景数不是每个物体几何和物理属性准确性的保证；从视觉推断的质量、摩擦等参数不能当作真实测量，也尚不能证明该数据训练出的策略在真实环境中得到普遍提升。

### SayCan 与 Fast-RUA：机器人技能调度与模型后训练

SayCan 将语言模型对技能语义适切性的估计与技能价值函数结合。[2] 简化为：

$$
a^\star=\arg\max_{a\in\mathcal A}
P_{\mathrm{LM}}(a\mid G,H)V(a,S).
$$

Fast-RUA 将相机投影与三维空间计算交给专门工具，并利用简洁专家轨迹的 SFT 及仿真强化学习提高速度与成功率。2026 年 12 月原始资料报告 LIBERO 在约 10 小时、30 次 RL 更新后达到 88.76%；在留出的 RoboLab 任务上，SFT 后到 RL 后的配对零样本成功率由 42.1% 提升至 50.8%。[17] 小于一秒的工具调用决策不等同于底层毫秒级控制，也不等同于整个操作耗时。模型、工具和后训练贡献需要通过消融实验区分。

### The AI Scientist：自动化科研

The AI Scientist 尝试组织假设生成、实验代码、执行、分析、论文撰写和模拟评审。[10] 与编译测试不同，科学创新性、因果推断、实验设计和外部有效性更难验证。生成完整论文不是新知识成立的证据。

| 研究 | 调度对象 | 关键反馈 | 证据边界 |
| --- | --- | --- | --- |
| SWE-agent | 软件工具 | 编译和测试 | 基准任务，不等于生产交付 |
| FunSearch、AlphaEvolve | 候选程序 | 自动评价 | 特定可评价问题 |
| SimNet++ | 对象程序及优化器 | 视觉、几何、物理 | 真实扫描不等于物理真值 |
| SayCan、Fast-RUA | 感知及技能 | 可执行性、终态 | 特定机器人和任务 |
| AI Scientist | 科研工具 | 实验与模拟评审 | 需独立学术验证 |

## 07. Test-Time Scaling：把计算投入到求解阶段 {#test-time}

固定模型可以在一次推理后直接输出。智能体则可生成候选、调用互补工具、执行仿真、比较结果并局部修正。

Snell 等在数学推理研究中分析基于评价器的搜索与适应式推理，在其特定条件下，计算最优策略相对 best-of-N 的效率提升超过四倍。[14] 这不意味着额外预算必然有效。收益依赖任务难度、基础模型能力、工具质量及反馈可信度。

$$
Q=F(B,\mathcal A,\mathcal V,\pi)
$$

当追加一次调用带来的预期质量收益小于计算、时间及风险成本时，应停止。工程上应保存最优已验证解，设置最大重试次数、停滞检测、分层模型和预算分配。多次生成并由同一模型评价，可能出现相关错误，不能把计算次数直接当作独立证据。

## 08. 智能体自主程度的六级分析框架 {#levels}

| 层级 | 能力 | 典型边界 |
| --- | --- | --- |
| L0 | 固定算法 | 预设执行过程 |
| L1 | AI 辅助 | 人类选择并执行 |
| L2 | 固定智能工作流 | 模型嵌入预设流程 |
| L3 | 自适应求解 | 动态调度、反馈修正 |
| L4 | 算法生成与优化 | 生成新工具或程序 |
| L5 | 跨任务持续演进 | 经验证经验复用、策略改进 |

这是本文分析性分级，不是行业标准。L5 需要长期的回归测试、经验治理与安全机制。自主程度不代表性能等级：成熟的固定算法可能比 L4 系统更快、更准确、更稳定。

## 09. 适用条件与不适用边界 {#applicability}

| 任务特征 | Agent 化判断 |
| --- | --- |
| 求解路径不唯一、异常类型多 | 较高价值 |
| 存在多种互补工具 | 较高价值 |
| 单模型难以覆盖长尾情况 | 值得对照评估 |
| 有明确的结果验证机制 | 有利于闭环迭代 |
| 已有成熟、高效算法 | 优先保持传统算法 |
| 低延迟、安全关键控制 | 独立确定性执行 |
| 缺乏评价标准的开放创作 | 人工判断不可替代 |

“现有模型效果不理想”不一定足以证明 Agent 有效。如果失败源于信息缺失、不可观测状态、所有工具共享相同偏差或目标本身不可验证，智能体无法凭空创造真实信息。解决这些问题可能首先需要更好的传感器、数据、算法或任务定义。

## 10. 三维重建与具身智能的应用架构 {#robotics}

### Agentic 3D Reconstruction

复杂场景包括刚体、关节物体、柔性物体、反光透明物体和遮挡区域。固定重建流程很难同时满足所有对象的重建要求。

| 场景特征 | 候选方法 | 验证 |
| --- | --- | --- |
| 多视角纹理丰富 | SfM、MVS | 重投影、表面距离 |
| RGB-D 有效深度 | TSDF、点云融合 | 深度一致性 |
| 关节对象 | 部件分割、关节拟合 | 可动范围、碰撞 |
| 柔性对象 | 非刚性重建、物理解算 | 应变、接触、能量 |
| 遮挡 | 主动感知、形状先验 | 新视角、置信度 |
| 透明反光 | 多传感器或轮廓先验 | 独立观测、尺度 |

一个可交付的场景还应标注直接观测、融合恢复、先验推断及未知区域。高视觉完整性并不等于物理真实性。SimNet++ 展示了这一方向的部分实现。[18]

### Agentic Robotics

```flow
title: 机器人多时间尺度的职责分层
step: 任务 Agent | 目标理解、长程规划、异常恢复
step: 技能与运动规划 | TAMP、路径、操作与主动感知
step: 专业算法与策略 | SLAM、Nav2、MoveIt、VLA、RL、MPC
step: 实时控制与安全 | 伺服、轨迹跟踪、碰撞保护和急停
feedback: 传感器状态、技能执行结果和安全信号返回上层；独立安全层可拒绝不合法指令。
note: 时间尺度因平台而异；高层决策不取代实时控制。
```

假设机器人要将 A 桌水瓶放到 B 桌：先导航至可操作位姿，若目标遮挡则调用主动换视角；若抓取候选不可达则检查 IK、碰撞与底盘姿态；抓持后使用实际观测验证物体是否离开桌面；放置后确认物体在目标区域且稳定。关键不是仅执行一次成功轨迹，而是能够对失败原因作出有依据的恢复决策。VLA、强化学习策略和传统规划均可以是技能层的组成部分。

## 11. 技术瓶颈：可靠性、诊断、成本与安全 {#limitations}

长程任务中的错误累积可以用简化模型理解。假定 $N$ 个必要步骤独立且每步成功概率为 $p$，不存在重试：

$$
P_{\mathrm{success}}=p^N.
$$

| 单步成功率 | 10 步 | 20 步 | 50 步 |
| --- | --- | --- | --- |
| 90% | 34.87% | 12.16% | 0.52% |
| 95% | 59.87% | 35.85% | 7.69% |
| 99% | 90.44% | 81.79% | 60.50% |

该表为公式计算的示意，不是 Agent 实测数据。实际错误常相关，重试也可能引入新的失败，因此不能简单套用独立假设。系统需要检查点、状态恢复、回滚、超时与不可解任务识别。

APB 对长程规划、工具扰动和不可解任务进行了诊断评测，说明仅看端到端成功率难以定位规划和执行瓶颈。[16] 三维配准失败可能来自初值、重叠率、传感器标定或动态物体，检测失败不等于诊断原因。

AI Agents That Matter 强调成本与性能共同评价。[11] 实际部署还涉及隐私、工具权限、提示注入、生成代码风险、不可逆操作和安全关键设备。最小权限、隔离验证、可回滚提交及独立物理安全机制是必要工程设计，而不是提示词可以完全解决的问题。

## 12. 如何科学评估 Agentic 求解系统 {#evaluation}

| 指标 | 评价含义 |
| --- | --- |
| Task Success Rate | 是否达到终态验收 |
| Task-specific Quality | 几何、精度或功能指标 |
| Cost / Wall-clock Time | 计算与时间 |
| Failure Recovery Rate | 可恢复失败的恢复比例 |
| pass^k | 多次运行保持成功的可靠性 |
| Robustness | 未见场景、工具异常 |
| Constraint Violation | 约束违规及危险动作 |
| Human Intervention | 人工干预比例 |
| Reproducibility | 模型、参数、工具与日志 |
| Verifier Reliability | 错误通过及正确拒绝率 |

τ-bench 通过比较最终数据库状态与目标状态评价任务，并提出 pass^k 描述重复试验的一致性。[12] 专业系统也应区分一次偶然成功与稳定完成任务。

### 对照组及消融

| 组别 | 方案 |
| --- | --- |
| Baseline A | 成熟单算法或模型 |
| Baseline B | 人工设计固定多算法 Pipeline |
| Baseline C | 规则或学习型算法选择器 |
| Agent A | 动态调度、无独立反馈 |
| Agent B | Agent + 独立 Verifier + 闭环 |
| Agent C | 增加代码生成或经过验证的记忆 |

统一输入、任务划分、验收标准与计算预算；分别报告均值、方差、失败类型和最坏情形。防止测试泄漏和反复针对同一验证集调参。应同时报告质量—成本 Pareto 前沿，而不是只挑选质量最高但不计代价的方案。

## 13. 未来演进：从算法库走向智能求解基础设施 {#outlook}

### Agent-native Algorithm 与 Harness

算法接口可能不仅输出结果，还输出置信度、适用条件、错误分类、可观测中间状态和回滚信息。Agent Harness 将任务状态、工具协议、权限、反馈和日志组织为专业运行环境。同一基础模型在不同 Harness 中可能表现不同，这已在 SWE-agent 等工作中体现。[9]

### 从动态求解到成熟经验固化

```flow
title: 长尾探索与成熟流程的双向演进
step: 复杂任务 | 新场景与异常
step: Agent 探索 | 多轮调用与方案搜索
step: 经验验证 | 测试、归纳、版本化
step: 固化为算法 | 低成本、稳定执行
feedback: 低成本流程遇到新异常时，再进入 Agent 探索；成功经验不应未经验证自动部署。
```

可以先让 Agent 探索长尾问题，再将重复出现且通过验证的成功路径固化为规则、程序、可复用技能或蒸馏策略。高成本智能体与低成本确定性算法互补，而非每次都从头推理。

### 从执行算法到研发算法

AlphaEvolve 展示了具有可执行评价器的问题中自动算法发现的可能性。[15] 更进一步的系统可以从长期失败记录中提炼瓶颈、提出新算法组合、自动设计对照实验并形成版本化工具。但开放科学问题缺少简单真值，仍需专家审查和独立验证。

这些是趋势推演，不是已经得到全面验证的产业结论。

## 14. 对算法工程师与专业技术积累的影响 {#engineering}

| 传统能力 | Agentic 工程新增能力 |
| --- | --- |
| 数学建模 | 任务形式化与验证约束 |
| 算法设计 | 求解架构与算法调度 |
| 模型训练 | 策略后训练与反馈数据 |
| Pipeline | 工具契约和技能库 |
| Debug | 自动诊断、恢复与可回滚执行 |
| 实验 | 自动评价、消融和成本管理 |
| 工程部署 | Harness、安全权限及观测性 |

未来专业系统的竞争力可能由基础模型、领域知识、工具、验证体系和真实任务经验共同决定。通用模型可被多个团队共享，但高质量专业能力、可靠评价以及经过验证的真实数据往往需要长期积累。所谓 Agentic Algorithm Engineer 是本文的角色概括，不是已形成统一定义的职业名称。

## 15. 总结 {#conclusion}

从固定算法到智能体求解系统，最深层的变化不是用大模型替代传统算法，而是让求解过程本身具备一定的动态组织能力。

对于复杂、开放、长尾且可以验证的任务，Agent 可以承担任务理解、算法调度、结果诊断、迭代优化与交付；专业算法和模型负责精确求解；独立 Verifier 约束正确性和安全；记忆及学习机制积累经验；成熟的成功流程则可以重新固化为确定性算法。

**核心竞争可能从单个算法或模型的最高精度，扩展为系统以可接受成本、可验证质量和足够可靠性持续解决复杂问题的能力。** 该判断有来自软件、算法搜索、三维重建和机器人研究的初步支持，但它不是所有任务必然 Agent 化的证明。

本文的统一公式、能力分级、流程图和工程建议为编辑综合；定量研究结果来自原作者，未进行独立复现；2026 年部分研究仍为预印本。

## 参考文献 {#references}

1. [Rice｜The Algorithm Selection Problem（1976）](https://www.sciencedirect.com/science/article/pii/S0065245808605203)。算法选择的经典问题形式化。
2. [Ahn 等｜Do As I Can, Not As I Say: Grounding Language in Robotic Affordances（SayCan，2022）](https://say-can.github.io/)。语言模型与技能可执行性结合。
3. [Yao 等｜ReAct: Synergizing Reasoning and Acting in Language Models（ICLR 2023）](https://arxiv.org/abs/2210.03629)。推理、动作与环境观察闭环。
4. [Schick 等｜Toolformer: Language Models Can Teach Themselves to Use Tools（2023）](https://arxiv.org/abs/2302.04761)。语言模型学习调用工具。
5. [Shinn 等｜Reflexion: Language Agents with Verbal Reinforcement Learning（2023）](https://arxiv.org/abs/2303.11366)。语言反馈、情景记忆与重试。
6. [Romera-Paredes 等｜Mathematical Discoveries from Program Search with Large Language Models（FunSearch，2023 在线发表）](https://www.nature.com/articles/s41586-023-06924-6)。程序生成、自动评价与搜索。
7. [Valmeekam 等｜On the Planning Abilities of Large Language Models: A Critical Investigation（2023）](https://arxiv.org/abs/2305.15771)。规划能力与外部验证的研究。
8. [Huang 等｜Large Language Models Cannot Self-Correct Reasoning Yet（ICLR 2024）](https://arxiv.org/abs/2310.01798)。无外部反馈的自我修正局限。
9. [Yang 等｜SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering（NeurIPS 2024）](https://arxiv.org/abs/2405.15793)。ACI 与软件工程评测，SWE-bench pass@1 12.5%。
10. [Lu 等｜The AI Scientist: Towards Fully Automated Open-Ended Scientific Discovery（2024）](https://arxiv.org/abs/2408.06292)。自动科研工作流与评审边界。
11. [Kapoor 等｜AI Agents That Matter（2024）](https://arxiv.org/abs/2407.01502)。联合评价成本、任务性能与评测设计。
12. [Yao 等｜τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains（2024）](https://arxiv.org/abs/2406.12045)。终态裁决及 pass^k 可靠性指标。
13. [Anthropic｜Building Effective Agents（2024）](https://www.anthropic.com/research/building-effective-agents)。固定工作流与动态 Agent 的工程区别。
14. [Snell 等｜Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters（2024 预印本 / ICLR 2025）](https://arxiv.org/abs/2408.03314)。按任务难度分配推理计算的实验。
15. [Novikov 等｜AlphaEvolve: A coding agent for scientific and algorithmic discovery（2025）](https://arxiv.org/abs/2506.13131)。进化代码搜索、自动评价及复数矩阵乘法。
16. [Sun 等｜Agent Planning Benchmark: A Diagnostic Framework for Planning Capabilities in LLM Agents（2026）](https://arxiv.org/abs/2606.04874)。长程规划、工具扰动、不可解任务识别。
17. [Guo 等｜Fast-RUA: Post-Training a Real-Time Robot-Use Agent（2026）](https://arxiv.org/abs/2612.06021)。三维工具、SFT、仿真 RL、LIBERO 与 RoboLab。
18. [Meng 等｜SimNet++: From Real Captures to Physically Interactive Worlds（2026）](https://arxiv.org/abs/2612.13621)。真实场景程序、部件几何对齐及物理验证。
