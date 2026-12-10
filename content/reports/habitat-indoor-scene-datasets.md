## 01. 概念与结论：仿真场景不是一份三维模型 {#scope}

**摘要。** Habitat 的室内三维环境来自多种独立的数据生产路线：Matterport3D、Gibson、ScanNet、Replica 和 HM3D 主要基于真实空间的扫描或重建；ReplicaCAD、HSSD 将建筑与物体作为可独立组织的数字资产；ProcTHOR 则以规则和资产库生成新的房屋。本文沿着采集、位姿优化、稠密重建、纹理制作、语义标注、物理建模、导航网格和任务数据八个环节，解释这些环境如何成为可训练的仿真世界，并讨论质量、规模、交互性与复现成本之间的权衡。资料以原始论文、作者项目和官方文档为主，图示、数学抽象与工程建议为编辑整理，不是独立实测。

**结论先行。** 高质量仿真不等同于高分辨率扫描。导航需要真实尺度、可通行空间和可生成观测的视觉资产；物体目标导航还需要语义实例与类别；移动操作则需要独立刚体、碰撞、关节、接触与任务重置。Replica 等在 3D Gaussian Splatting 出现前就已经通过传统几何与高质量纹理实现了高保真环境。真正有价值的问题是怎样按任务构建正确的资产，而不是选择一个最新的 SLAM 算法。

### Habitat-Sim 与 Habitat-Lab 的职责

Habitat-Sim 是仿真运行时：装载几何、材质、对象、机器人、相机、物理和导航数据。Habitat-Lab（2019 年原论文称 Habitat-API）在运行时之上定义任务、配置 episode、训练策略与统计评测。Habitat 2.0 将物理交互和家庭重排作为重点，Habitat 3.0 进一步引入人与机器人的协作研究。[1][2][13][20][24]

| 层级 | 典型输入 | 输出 |
| --- | --- | --- |
| Scene dataset | 建筑网格、纹理、语义、物体库 | 可装载场景 |
| Simulator | 场景、机器人、传感器与动作 | RGB、Depth、Semantic、状态和物理反馈 |
| Task dataset | 场景 ID、起点、目标、指令、初始物体状态 | 可重复的任务回合 |
| Learning / evaluation | 观测、奖励、停止条件、策略 | 成功率、SPL、操作指标 |

任务 episode 不是三维资产。例如同一套 HM3D 房屋可以支持多套起终点、目标类别与指令；一份静态场景也可以支持许多 PointNav 回合，但不因此具备开门能力。基准的训练、验证与测试场景划分还需要与资产划分一致。

## 02. 数据集全景与年代口径 {#datasets}

| 数据集 | 原始发布时间 | 公开规模口径 | 场景生成方式 | 主要能力 |
| --- | --- | --- | --- | --- |
| Matterport3D | 2017 | 90 个建筑级场景；10,800 个全景站点 | 商业多站点 RGB-D 扫描与全局重建 | 真实室内视觉、语义导航 |
| ScanNet | 2017 | 1,513 次扫描、707 个独立空间、约 250 万帧 | 手持 RGB-D 视频、BundleFusion 与体素融合 | 几何与语义研究、静态导航转换 |
| Gibson | 2018 | 原始库 572 建筑、1,447 楼层 | 真实扫描资产库 | 大规模室内导航 |
| Replica | 2019 | 18 个场景，含同一空间的不同布置 | 定制扫描设备、TSDF、HDR、人工修补 | 高质量几何、视觉与语义 |
| HM3D | 2021 | 1,000 个建筑级场景、112,500 平方米可导航空间 | Matterport 商业扫描资产、筛选与评估 | 大规模视觉导航 |
| ReplicaCAD | 2021 | 111 种布局、92 个艺术家制作物体（官方介绍口径） | 以真实空间为参考的 CAD 重制 | 抓取、开门、重排 |
| ProcTHOR | 2022 | 10,000 个生成房屋（原论文实验集） | 程序化布局与资产放置 | 多样性、可交互场景 |
| HM3DSem v0.2 | 2023 | 216 空间、3,100 房间、142,646 实例 | 在 HM3D 上增加纹理级语义 | ObjectNav、空间语义 |
| HSSD | 2023 预印本 / CVPR 2024 | 211 个场景、18,656 个物体模型 | 人工设计室内场景分解与规范化 | 真实感合成导航、对象级资产 |

规模数字来自各项目原始统计。[3][4][6][7][9][12][14][15][17] “建筑”“房间”“扫描”“布局”和“物体模型”并不等价；例如 ScanNet 一处空间可被多次扫描，Replica 的部分场景是同一公寓的不同家具布置，HM3DSem 是 HM3D 的语义子集。不能将这些数量直接相加，也不能按场景数简单排列质量。Gibson 原始库规模也不等于 Habitat 特定训练 split 的可用场景数。Habitat 官方另提供部分数据的转换、测试场景及 AI2-THOR 兼容版本。[2][20]

## 03. Matterport3D 与 Gibson：多站点全景扫描 {#matterport}

Matterport3D 的采集方法与连续手持视觉里程计不同。2017 年论文第 3.1 节描述了三脚架上的旋转设备，三个 RGB 相机和三个深度相机分别覆盖不同俯仰方向；一圈经过六个方向的停留，RGB 在停留时采集 HDR 图像，深度则在旋转过程中持续采样并整合至对应彩色视角。一个全景站点形成 18 组对齐 RGB-D 观测，论文给出的图像分辨率为 1280×1024。[3]

站点沿可步行空间分布。正文描述约 2.5 米间隔，图 2 图注的实际平均值为 2.25 米，二者不是设备的固定采样间距。镜面和窗户可在采集界面标记。处理端进行站点全景拼接、全局位姿优化、表面重建；公开资料包含两种重建途径得到的纹理 Mesh，以及按区域生成的语义标注。不要将整个商业管线误称为 BundleFusion 或某个公开 SLAM 项目。

### 为什么定点采集有价值

在稳定的曝光和低运动模糊条件下，站内相机具有较高的重叠，适合全景合成；跨站点则通过平移产生新的基线和遮挡关系。单一站点的纯旋转不能看到被遮挡的表面，即使 RGB-D 提供了绝对深度，也必须通过多个站点覆盖桌下、墙角与狭窄通道。走廊与房间交界应额外布置过渡站点，避免全局配准图断裂。站间距应由深度量程、有效视场和视野重叠决定。

### 几何、纹理与语义

公开论文说明了全局配准和建筑级纹理表面的产出，并使用区域轮廓、三维表面分割及人工标注生成对象标签。其表面配准误差不是外部真值测量：原作者明确说缺乏真实相机位姿，误差只作主观估计，不宜把论文中的厘米量级观察当作保证精度。[3]

Gibson 将真实空间虚拟化以研究主动视觉和跨域策略。原始数据库给出建筑、楼层、RGB、深度和法线等信息，部分空间有语义。原 Gibson 的图像合成与域适应机制属于其自身仿真研究；Habitat 使用 Gibson 兼容资产不等于复用了原 Gibson 的全部渲染算法。其后续 iGibson 等交互式环境也不能与静态 Gibson 扫描库混为一谈。[2][6]

## 04. ScanNet：可扩展手持扫描与 BundleFusion {#scannet}

ScanNet 选择便携 RGB-D 采集装置：iPad Air 2 搭配 Structure Sensor，颜色和深度同步采集，深度为 640×480、RGB 为 1296×968，采集频率 30 Hz；还记录惯性与时间戳。原始系统提供特征丰富程度反馈，帮助非专业采集者判断跟踪条件。数据先记录，再上传处理服务器。通过棋盘格与平面扫描校正深度畸变和 RGB-D 标定。[4]

### 从估计轨迹到最终高分辨率 Mesh

ScanNet 论文第 3.2 节明确使用 BundleFusion 获得每帧位姿；随后再以 VoxelHashing 进行更高分辨率的体素融合，通过 Marching Cubes 提取 TSDF 等值面。最终合并近邻顶点、移除重复和孤立网格并生成多分辨率版本。重建还借助 IMU 重力方向、平面和 PCA 对齐地面。原文描述的 1 cm 与 4 mm 体素分辨率属于其算法设置，不代表表面真实误差等于体素边长。

BundleFusion 的关键在于把局部跟踪和全局一致性连接起来。随着新帧、回访与闭环约束加入，旧位姿可能被更新，已经整合的表面也要同步更新。[5] 如果只把新帧融合到旧地图，墙面可能出现双层和折线。对于离线生成资产，保存每帧原始深度和最终轨迹后从头重建通常更简单；在线系统才需要更复杂的撤销和重新积分机制。

### 位姿误差如何传递

以下统一采用相机光学坐标（右、下、前），$T_{WC}$ 将点从相机转换到世界坐标，$K$ 为内参矩阵，$z$ 为沿光轴的有效深度（米）。

$$
\mathbf{p}_W=T_{WC}
\begin{bmatrix}
z K^{-1}(u,v,1)^{\mathsf T}\\
1
\end{bmatrix}
$$

用稀疏匹配、相对位姿与稠密几何共同约束全局轨迹，可以抽象为（并非 BundleFusion 源码逐项复述）：

$$
\begin{aligned}
E(T,P)={}&\sum_{i,j}\rho(\|u_{ij}-\pi(T_{CW,i}P_j)\|^2)\\
&+\lambda\sum_{i,k}\rho(r_{ik}^{2}).
\end{aligned}
$$

$r_{ik}$ 可为点到平面或其他跨帧几何残差。鲁棒核用于降低错误匹配的影响；权重需考虑观测尺度。旋转误差的传播可粗略写为 $\Delta p\approx Z\Delta\theta$，角度以弧度计。3 m 处 0.5 度的误差约产生 2.6 cm 横向偏移。提高体素分辨率无法消除这类轨迹误差。

### TSDF 融合与再融合

将世界体素中心变换到第 $i$ 帧相机坐标，得到其预测深度 $z_i(v)$ 和投影像素。以观测深度 $D_i$ 与预测深度之差构建截断距离：

$$
\begin{aligned}
f_i(v)&=\operatorname{clip}
\left(\frac{D_i(\pi_i(v))-z_i(v)}{\mu},-1,1\right),\\
F(v)&=\frac{\sum_i w_i(v)f_i(v)}{\sum_i w_i(v)}.
\end{aligned}
$$

$\mu$ 是截断带宽，$w_i$ 是有效观测权重；遮挡表面之后的未知区域、无效深度、边缘飞点必须有明确处理规则。零等值面经 Marching Cubes 可转为三角 Mesh。未观测体素不是已知自由空间。

保存加权和 $S=\sum_i w_i f_i$ 与总权重 $W=\sum_i w_i$，在理想无权重饱和的加法模型下，撤销旧观测再整合新观测：

$$
\begin{aligned}
S'&=S-w_o f_o+w_n f_n,\\
W'&=W-w_o+w_n.
\end{aligned}
$$

当 $W'$ 为正时重新计算 $F'=S'/W'$；否则该体素恢复未知。实际实现需保留观测贡献、可见性与截断信息，并处理权重裁剪、体素分配和并发。

### 数据工程与语义

ScanNet 不只是一个重建算法。采集记录、服务器自动处理、失败扫描筛除、低分辨率网格分割与众包语义构成了生产系统。其公开语义和 CAD 对齐研究为场景理解提供监督，但 CAD 对齐并不自动提供经过验证的质量、惯性或关节物理参数。[4]

## 05. Replica：为什么传统 Mesh 可以如此真实 {#replica}

Replica 2019 年技术报告第 III 节给出了可核验的生产过程。[7][8] 定制采集装置包含同步 RGB、IR、广角灰度摄像头、结构光投射与 IMU；广角灰度和惯性流由内部 SLAM 估计六自由度位姿，IR 结构光产生深度。并不是直接使用某个公开 ORB-SLAM、RTAB-Map 或神经重建模型。得到深度及位姿后，使用类似 KinectFusion 的 TSDF 融合、Marching Cubes、Instant Meshes 简化，再采用类似 PTex 的纹理系统。

### HDR 与纹理制作

颜色来源于不同曝光的图像，经位姿投影到表面。Replica 的报告给出约 85,000:1 的动态范围、16 位浮点 RGB 纹理表示。普通 RGB-D TSDF 常产生顶点颜色；颜色采样数量受网格密度限制，且不同曝光与投影误差容易造成模糊。

纹理资产则将颜色分辨率与三角网格数量解耦。多视角颜色融合可概括为：

$$
L(q)=\frac{\sum_i a_i(q)L_i(q)}{\sum_i a_i(q)}.
$$

$q$ 是表面纹理采样点，$L_i$ 是经曝光校正的可见光辐亮度估计，$a_i$ 可考虑投影面积、视角、遮挡和图像清晰度。真实流程还需对选图、颜色接缝、UV/逐面纹理参数化和色彩空间作处理。HDR 纹理不等于已完整测出 BRDF，也不保证可以任意重光照。烘焙光照、玻璃、镜面反射与传感器深度缺失需分开处理。

### 网格修复与语义生产

Replica 使用人工工具标记镜面等平面反射面，检测并补全少量边界孔洞，CGAL 用于三角化、细化和平滑补洞。语义生产先渲染覆盖 Mesh 的视角、人工进行二维实例掩码，再投票融合到三维表面并由人工在三维工具内修正。论文还说明了匿名化敏感区域的步骤。用一个自动分割模型替代整条人工审核链，不能默认得到同样的边界质量。[7]

复现方面，Replica 的公开 SDK 可读其数据、渲染与查看模态；内部采集 SLAM、完整制作工具并未随论文全部公开。Replica 原始 HDR、反射与语义属性也不是每个仿真导入格式都会完整保留，应检查具体 Habitat 导出及渲染器支持。

## 06. HM3D 与 HM3DSem：从扫描规模走向语义质量 {#hm3d}

HM3D 不是把 Matterport3D 的 90 个场景简单扩增或把 ScanNet 重新打包。它是来自 Matterport 的建筑级扫描库与具身 AI 数据合作项目。2021 年论文提供 1,000 个场景与 112,500 平方米可导航面积，并按视觉保真度、表面完整性及导航可用性进行对照分析。[9][10] 可导航面积是基于导航几何和代理设置的统计量，不是建筑产权面积。商业扫描的完整内部算法未公开，研究复现代码主要服务于论文分析，而不是完整重建服务。

### 语义为何不应只是网格着色

当一个大三角形同时覆盖椅背和后面的墙，按三角面分配单一语义会破坏物体轮廓。HM3DSem 的创新是将语义实例编码在与表面 RGB 纹理对应的纹理层，而不是强制语义边界跟随已有网格三角形。这样在同一几何表面上可保留更精细的语义轮廓。语义实例 ID、原始名称、类别映射和房间关联形成可查询数据。[11][12]

官方 v0.2 给出 216 个空间、3,100 个房间和 142,646 个实例，累计人工标注与验证超过 14,200 小时。由总工时除以实例数可得到约 6 分钟/实例的聚合量级，但工时包含质检等活动，不能解释为单个物体的实际标注耗时，也不能用来预测其他项目的标注成本。40 个 Matterport 类别映射也不等同于每个场景中的原始名称数量。

### 语义不等于可交互物体

一个标注为 chair 的表面区域只是语义实例。它可能缺失椅座背面，甚至与地板属于同一静态 Mesh。要将椅子变成可推、可抓、可重置的物体，需要分离几何、补齐遮挡面、确定局部坐标、建立碰撞与刚体参数，并修复原先被遮住的背景。语义纹理不是碰撞体，也不是物理质量测量。

## 07. ReplicaCAD、HSSD 与 ProcTHOR：从静态表面到可操作世界 {#interactive}

### ReplicaCAD：重制而非自动切割

Habitat 2.0 为家庭助手任务引入 ReplicaCAD。制作人员以真实 Replica 空间为参考重建建筑、家具和物体，并加入合理的材料、大小、摩擦与活动机制。Meta 的介绍列出 111 个不同布局及 92 个艺术家制作物体。[13][14] 这是一组可重新配置的室内环境，而非 111 次不同建筑的真实扫描。

在场景重排中，冰箱门、抽屉需要不同的关节类型；书、杯子、食品需要独立刚体；台面需要稳定支撑。独立实例可按不同布局摆放、生成任务初态和目标，并在回合结束后重置。仅仅把一个场景文件的静态 Mesh 设为 dynamic 不会获得这些能力。

### HSSD：从人工设计到对象资产库

HSSD 以人工设计的 211 个室内场景为基础，整理为建筑几何与 18,656 个真实世界物体的模型。其来源是合成设计资产，不是实测深度；研究对比规模与视觉真实性对 ObjectNav 泛化的贡献。Habitat-ready 发行版包含对象 GLB、碰撞 GLB、支撑面、对象配置、stage 与 scene instance。某些发行子集还提供 articulated 场景，不应将此推断为所有物体都具有真实关节、质量或接触材料。[15][16]

### ProcTHOR：以规则规模化生成

ProcTHOR 在 AI2-THOR 生态中通过房屋生成、房间与门布局、家具/小物件放置以及语义约束产生大量可交互环境。原论文用 10,000 个生成房屋研究具身智能训练规模。Habitat 官方提供 AI2-THOR 兼容数据的入口；这是资产转换与运行时适配，不代表原生成器属于 Habitat-Sim。[2][17]

HSSD 论文报告在其 ObjectNav 实验设定下，122 个 HSSD 场景训练的智能体在真实扫描环境零样本泛化上可优于 ProcTHOR-10K 训练策略。[15] 这项结果不等于所有任务上 122 个高保真场景必然胜过 10,000 个程序化场景，也不是实机部署结果。训练步数、网络、传感器、测试分布和目标采样必须一同阅读。

| 构建路线 | 主要收益 | 关键瓶颈 |
| --- | --- | --- |
| 真实扫描 | 真实分布、尺寸与杂乱物体 | 遮挡、光照烘焙、难以编辑 |
| 人工 CAD | 独立物体、可重置、可交互 | 制作成本、物理参数仍需校验 |
| 程序生成 | 大规模多样性、可控随机化 | 布局与物体关系可能偏离真实分布 |
| 混合 | 真实结构与可交互资产互补 | 坐标、背景修复与一致性管理 |

## 08. Habitat 实际装载的资产：视觉、碰撞、语义、导航与任务 {#assets}

Habitat-Sim 的 SceneDatasetAttributes 组织注册的场景资产；StageAttributes 描述静态环境的渲染和碰撞几何；对象模板携带资产及物理属性；SceneInstanceAttributes 组合 stage、刚体实例、关节对象、光照等。不同数据集发行格式有所不同，并非每个场景均有五套独立文件。[18][20]

| 资产层 | 作用 | 典型错误 |
| --- | --- | --- |
| Visual / Render | RGB、材质与光照；通常也服务视觉深度 | 墙面重影、贴图漂移、镜面假深度 |
| Collision | 物理接触、占据与碰撞 | 桌腿漏检、薄墙可穿越、凸包封堵桌下 |
| Semantics | 类别、实例、区域 | 类别错映、实例混淆、边缘漏标 |
| Navigation | 代理可行走区域、最短路与采样 | 窄门误封、楼层串通、参数错配 |
| Interactive | 独立刚体、关节、支撑与可重置状态 | 物体移动后背景残影、惯性异常 |
| Episodes | 起点、目标、指令、初态、裁决 | 目标不可达、数据泄漏、成功条件模糊 |

静态 stage 可用三角网格碰撞，但几何可视化与物理碰撞可以使用不同资产。动态物体的碰撞一般更适合简单几何或凸分解，具体依赖运行时支持。应验证桌腿、门框和台面这些对可达性敏感的结构，避免仅追求三角面简化率。模拟深度一般来自渲染或射线几何；它并不天然具有真实 RGB-D 相机的量化误差、反光无效值、飞点和曝光特性。

### 导航网格的构建

Habitat PathFinder 通过 Recast/Detour 支持路径、随机位置和连通岛查询。NavMesh 是一组连通多边形，表示特定代理在静态环境中可通行的表面。构建过程包括静态几何体素化、斜率/台阶过滤、净空与半径约束、轮廓及多边形生成。代理近似为沿重力方向的圆柱。[19]

若水平通道宽度为 $w$，代理半径为 $r$，每侧额外裕量为 $m$，理想平面情况下的必要条件近似为：

$$
w\geq 2r+2m.
$$

实际可通过性还取决于代理高度、离散体素、最大台阶/斜率、非圆形机体的姿态、动态障碍物和运动学。NavMesh 上的最短路并不保证真实差速底盘能跟踪，也不替代机械臂三维碰撞检测；动态物体移走后原导航网格也可能需要更新或采用独立规划。

### 任务评测如何反映资产质量

PointNav 和 ObjectNav 常用成功率与 SPL（Success weighted by Path Length）。一个常见形式为：

$$
\operatorname{SPL}=\frac{1}{N}
\sum_{i=1}^{N}s_i\frac{\ell_i}{\max(p_i,\ell_i)}.
$$

$s_i$ 是成功标志，$\ell_i$ 是协议定义的参考最短路径长度，$p_i$ 为实际路径长度。成功距离、目标可见性、STOP、允许动作及 NavMesh 参数应遵循具体任务版本。错误碰撞层或错误最短路径会改变评价本身。因此，比较不同资产路线时不能只统计策略成功率而不审核 episode 的可达性和定义。

## 09. 独立物体与物理资产生成：Real-to-Sim 的关键增量 {#physics}

一个扫描场景的完整度受观察约束。椅子移走后可能露出从未观测的地板，镜面在深度传感器中可能出现错误几何。针对交互仿真，应将扫描作为测量基准，将 CAD 或几何补全作为可标记的推断，并保留真实测量与人工编辑的边界。

| 步骤 | 输出 | 验证要点 |
| --- | --- | --- |
| 多视图实例分割与融合 | 三维物体实例 | 跨视角 ID 一致性，遮挡边界 |
| 背景/物体分离 | 静态 stage 与独立物体 | 移走物体后无残影、无重复碰撞 |
| 几何补全与局部坐标 | 完整或代理几何 | 可见表面与实测尺寸对齐 |
| 碰撞体设计 | 凸包、凸分解或几何体 | 接触稳定、可抓空间、间隙 |
| 物理参数与关节 | 质量、惯性、摩擦、限位 | 静置、跌落、推拉与开合 |
| 场景实例和重置 | 可复现布局与初态 | 状态清理、物体稳定、随机化 |

若用均匀密度作为初始模型，质量可以由 $m=\rho V$ 得到，惯性张量可表达为

$$
I=\int_V \rho(x)
\left(\|x-c\|^2\mathbf{I}_3-(x-c)(x-c)^{\mathsf T}\right)dV.
$$

$c$ 是质心。真实家具通常非均匀或中空，扫描 Mesh 未闭合时直接计算体积可能失真；此时应使用部件模型、已知质量或合理范围，并通过物理试验校验，而不是把重建几何自动当成真实物理测量。门、抽屉还需父子 link、轴向、锚点、限位和摩擦，交互前后都应检查几何。

## 10. 如何复现一条开放的室内资产生产管线 {#pipeline}

这是一套基于公开方法的参考工程架构，不宣称复刻 Matterport 或 Replica 的商业/内部实现，也不依赖特定采集设备。

### 采集与数据契约

同时支持连续 RGB-D 视频和多站点静态扫描。保留原始 RGB、Depth、时间戳、内外参、深度单位和有效性掩码；有 IMU 时保留原始惯性与同步信息。通过闭环、相邻站点重叠、不同高度补扫提高覆盖率。不要只保存最终 PLY：其无法重新做位姿优化或纹理融合。

### 算法模块的可替换性

| 模块 | 可复现路线 | 输出契约 |
| --- | --- | --- |
| 轨迹估计 | RGB-D 里程计、RTAB-Map、ORB-SLAM、学习型匹配等 | 带时间戳的世界位姿、跟踪状态、最终优化轨迹 |
| 全局优化 | 分片、闭环、位姿图、BA 与 ICP | 公共米制坐标、约束与残差 |
| 稠密融合 | Open3D TSDF、体素哈希 | 带可见性信息的表面网格 |
| 纹理化 | 多视角可见性、选图、UV/纹理融合 | 纹理 Mesh、色彩空间与材质 |
| 修补与语义 | 平面提取、人工修补、多视图分割融合 | 已知/推断区域、类与实例 ID |
| 资产化 | 碰撞代理、独立物体、关节、支撑面 | 场景实例与物理元数据 |
| 仿真导出 | Habitat GLB/JSON、OpenUSD | 坐标尺度一致的运行时资产 |

Open3D 的公开重建系统包含分片、全局配准、细化和最终积分，可作为无需专有 SLAM 的离线基线。[21] MVS-Texturing 可用于已重建 Mesh 与多视角相机的纹理生成，其输入需遵守相机标定、可见性和坐标格式约束。[22] 学习型位姿与 Gaussian 场景表达可作为可替换模块，但应以统一采集数据进行公平对照。

### Mesh 与 Gaussian 的互补关系

Mesh 明确描述表面，便于碰撞、语义、可编辑性与高吞吐导航。3DGS 能改善某些复杂材质和新视角视觉效果，但高 PSNR 或 SSIM 不保证物理表面位置准确。可选的混合路线是保持经过验证的碰撞 Mesh 与语义/独立物体层，同时增加神经渲染视觉层；移动物体必须从静态外观表示中剔除，防止残影。对于纯几何避障、低成本大规模训练，保留轻量 Mesh 版本通常更直接。

### 资产目录建议

以下仅为组织约定，不是某个数据集的原生目录，也不是开箱即用的配置：

```text
scene_001/
  capture/        # RGB, depth, IMU, timestamps, calibration
  poses/          # initial + optimized trajectory
  geometry/       # raw mesh, cleaned mesh, collision
  appearance/     # textures and materials
  semantics/      # categories, instances, room IDs
  objects/        # object models, collision, joints
  habitat/        # glb, dataset config, scene instance, navmesh
  usd/            # scene + object layers + physics
  episodes/       # versioned task descriptions
  validation/     # metrics, provenance, license, checks
```

Habitat 的 ScanNet 导入文档给出 PLY 转 GLB 的方式，但文件格式转换只是第一步；原始顶点语义、材质、导航和物理配置需另外处理。[2] GLB 本身是 glTF 的二进制封装。glTF 规定右手系、Y-up、米制单位。[23] 导出到采用其他 up axis 的 OpenUSD 场景时，应显式设置并验证 metersPerUnit、upAxis、变换、法线、惯性和关节轴。不能分别给视觉与碰撞做不一致的轴变换。格式转换后需要重新构建各自运行时的碰撞和导航，而不是直接复制 NavMesh。

## 11. 如何判断重建能否用于训练：质量与实验协议 {#validation}

建议先对一个房间完成从采集到导航的最小闭环，再增加高保真视觉与可交互物体。以下指标是工程建议，不是上述数据集共用的标准阈值。验收容差由机器人尺寸、任务难度、传感器误差和安全余量确定。

| 维度 | 建议度量 | 需要注意 |
| --- | --- | --- |
| 轨迹 | ATE、RPE、闭环残差、跟踪中断率 | ATE/RPE 需独立参考轨迹，不能把同一估计当真值 |
| 几何 | 点到参考表面距离、完整率、尺寸误差 | 使用独立参考，分开报告遮挡与已观测区域 |
| 视觉 | 留出视角 PSNR、SSIM、LPIPS、深度误差 | 固定曝光/色彩空间，报告缺失像素与区域 |
| 语义 | 2D/3D mIoU、实例 AP、边界质量 | 对齐类别体系与未知标签 |
| 导航 | 连通岛、通道净宽、路线可达性 | 固定代理半径、高度、体素与动作约束 |
| 物理 | 静置稳定性、接触、开合、抓取、推力 | 区分测得参数、估计参数与不可验证参数 |
| 性能 | 渲染 FPS、环境步速、内存、资产大小 | 固定 GPU、分辨率、传感器数量与物理步长 |
| 泛化 | 跨场景成功率、SPL、真实环境评价 | 留出独立建筑、布局、实例与任务 |

以同一份 RGB-D 序列对比 A（传统位姿图 + TSDF）、B（全局 BA/学习型轨迹 + TSDF）、C（B + 多视角纹理）、D（C + 对象分离/物理资产）可以分别分离轨迹、外观和交互资产的收益。几何比较时锁定原始帧、深度过滤、体素尺寸与融合权重；视觉比较时使用留出视角；训练比较时锁定策略结构、总训练步数、随机种子和任务分布。相机与模型必须来自一致坐标系。

HM3D 论文的跨数据集 PointNav 结果、HSSD 的真实扫描测试结果属于仿真研究证据。[9][15] 它们不能直接证明真实机器人在未知家庭中安全运行。物理接触、透明/反光材料、动态环境、传感器噪声、轮滑、控制时延等仿真差距仍需实机试验。训练的成功率需要同时报告样本数、失败类型和不确定性。

## 12. 数据授权、适用边界与技术判断 {#conclusion}

代码许可证与数据许可证必须分开审查。HM3D 和 HM3DSem 官方数据页明确将访问用途限定为学术非商业研究；ReplicaCAD 官方介绍使用署名非商业授权。其他数据集、特定资产、纹理、衍生物以及下载服务应分别查阅其当前条款。开放论文和公开代码不意味着可以自由再发布住宅扫描、原始纹理或衍生商业资产。个人住宅还可能包含面孔、地址、照片和私人物品，应在采集授权、匿名化与分发前完成检查。[2][8][10][12][14][16]

原始论文的高保真图例有很高的参考价值，建议通过其项目页查看采集装置与实验图；本文图示独立绘制，不嵌入受限原始扫描素材。本文不提供商业重建系统复刻承诺，也未自行采集、重建或运行各场景训练。兼容性需以具体数据版本、仿真版本和许可为准。

**最终判断。** Matterport3D 提供多站点全景采集范式，ScanNet 说明可扩展的手持 RGB-D 与全局融合体系，Replica 说明高质量几何、HDR、纹理、语义与修复可以共同产生令人信服的数字空间；HM3D/HM3DSem 说明规模化、质量筛选和细粒度语义的价值；ReplicaCAD/HSSD/ProcTHOR 则补足可编辑性、物体多样性与交互能力。它们不是单一路线的迭代替换。用于具身 AI 的场景库，应以任务驱动的视觉、几何、语义、物理与导航契约为核心，保留数据来源、测量与推断边界，并以可重复测试验证资产质量。

## 13. 参考资料 {#references}

1. [Savva 等｜Habitat: A Platform for Embodied AI Research（ICCV 2019）](https://arxiv.org/abs/1904.01201)。平台架构、视觉导航与跨数据集实验。
2. [Habitat-Sim｜官方支持的数据集与导入说明](https://github.com/facebookresearch/habitat-sim/blob/main/DATASETS.md)。数据集访问、场景配置、ScanNet PLY 转 GLB 与 NavMesh 注意事项。
3. [Chang 等｜Matterport3D: Learning from RGB-D Data in Indoor Environments（3DV 2017）](https://arxiv.org/abs/1709.06158)。第 3 节、图 2–4：采集、全局配准、重建及语义；正文与图注的站点间距口径。
4. [Dai 等｜ScanNet: Richly-annotated 3D Reconstructions of Indoor Scenes（CVPR 2017）](https://arxiv.org/abs/1702.04405)。第 3 节及图 2–3：手持采集、BundleFusion、体素融合和众包标注。
5. [Dai 等｜BundleFusion: Real-time Globally Consistent 3D Reconstruction using Online Surface Re-integration（TOG 2017）](https://graphics.stanford.edu/projects/bundlefusion/)。多层全局优化、在线表面再融合及原始实现。
6. [Xia 等｜Gibson Env: Real-World Perception for Embodied Agents（CVPR 2018）](https://gibsonenv.github.io/database/)。真实扫描空间库及公开场景规模。
7. [Straub 等｜The Replica Dataset: A Digital Replica of Indoor Spaces（2019）](https://arxiv.org/abs/1906.05797)。第 III 节、图 4–6：定制设备、TSDF、HDR、PTex 式纹理、修补与标注。
8. [Replica Dataset｜官方 SDK 与数据说明](https://github.com/facebookresearch/Replica-Dataset)。模态、场景资产、SDK、Habitat 导出和使用条款入口。
9. [Ramakrishnan 等｜Habitat-Matterport 3D Dataset (HM3D): 1000 Large-scale 3D Environments for Embodied AI（NeurIPS 2021）](https://arxiv.org/abs/2109.08238)。场景规模、质量评估及 PointNav 跨数据集实验。
10. [Matterport｜Habitat-Matterport 3D Research Dataset 数据获取](https://matterport.com/partners/meta)。OBJ、GLB、纹理文件及学术非商业使用条款。
11. [Yadav 等｜Habitat-Matterport 3D Semantics Dataset（CVPR 2023）](https://openaccess.thecvf.com/content/CVPR2023/html/Yadav_Habitat-Matterport_3D_Semantics_Dataset_CVPR_2023_paper.html)。纹理层语义与 ObjectNav。
12. [HM3DSem｜v0.2 官方数据页](https://aihabitat.org/datasets/hm3d-semantics/)。216 空间、3,100 房间、142,646 实例及人工成本。
13. [Szot 等｜Habitat 2.0: Training Home Assistants to Rearrange their Habitat（NeurIPS 2021）](https://arxiv.org/abs/2106.14405)。ReplicaCAD、动力学与 Home Assistant Benchmark。
14. [Meta｜Habitat 2.0 官方技术介绍](https://ai.meta.com/blog/habitat-20-training-home-assistant-robots-with-faster-simulation-and-new-benchmarks/)。艺术家制作、111 布局、92 物体与授权说明。
15. [Khanna 等｜Habitat Synthetic Scene Dataset (HSSD)（CVPR 2024）](https://3dlg-hcvc.github.io/hssd/)。人类设计场景、18,656 物体模型、规模与真实性对照。
16. [HSSD-Habitat｜Habitat-ready 资产组织](https://huggingface.co/datasets/hssd/hssd-hab)。stage、对象、碰撞体、支撑面和 scene instance 文件。
17. [Deitke 等｜ProcTHOR: Large-Scale Embodied AI Using Procedural Generation（NeurIPS 2022）](https://arxiv.org/abs/2206.06994)。程序化房屋生成及 10K 房屋实验。
18. [Habitat-Sim｜Using JSON Files to configure Attributes](https://aihabitat.org/docs/habitat-sim/attributesJSON)。Stage、Object、SceneInstance 与物理属性配置。
19. [Habitat-Sim｜PathFinder 官方文档](https://aihabitat.org/docs/habitat-sim/classesp_1_1nav_1_1PathFinder.html)。Recast/Detour、圆柱代理与可通行空间计算。
20. [Habitat-Lab｜数据集与任务组织](https://github.com/facebookresearch/habitat-lab/blob/main/DATASETS.md)。场景资产与独立任务 episode 的目录和配置。
21. [Open3D｜Reconstruction system](https://www.open3d.org/docs/latest/tutorial/reconstruction_system/)。RGB-D 分片、全局配准、细化与融合的可复现实现。
22. [Waechter 等｜Let There Be Color! Large-Scale Texturing of 3D Reconstructions（ECCV 2014）](https://github.com/nmoehrle/mvs-texturing)。多视图 Mesh 纹理化开源实现。
23. [Khronos｜glTF 2.0 Specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)。坐标轴、米制单位、节点与材质规范。
24. [Puig 等｜Habitat 3.0: A Co-Habitat for Humans, Avatars and Robots（2023）](https://arxiv.org/abs/2310.13724)。人机共居与交互评测扩展。
