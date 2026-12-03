## 01 · 研究结论与资料范围 {#overview}

DALIO 把激光惯性里程计中的三个问题放到同一个系统中处理：一帧点云需要计算多少才足够，几何约束不足时如何更新状态，以及地图应在什么地方保留更细的结构。它的技术价值在于把几何条件与计算资源分配联系起来，并通过公开数据和实体平台展示这一组合的效果。[1]

现有证据支持一个有条件的判断：**在论文给定的测试配置下，DALIO 显著减少帧处理耗时，常规场景精度具有竞争力，若干退化序列的返回误差明显改善。** 这些结果尚不能推出它在所有传感器、运动状态和长期动态环境中都优于其他 LIO，也不能把返回起点的误差当作整条轨迹的定位精度。

本文以 **2026 年 12 月 2 日修订的 arXiv v2** 为方法与实验基线，资料核查截止 2026 年 12 月 3 日。IEEE Xplore 将论文列为 IEEE/ASME Transactions on Mechatronics Early Access，发表日期为 2026 年 11 月 2 日，DOI 为 `10.1109/TMECH.2026.3743676`。论文作者为 Haoda Zhu、Fangcheng Zhu、Yuhao Fang、Jiale Han、Yunfan Ren、Siqi Liang、Longji Yin、Jie Mei 和 Fu Zhang，来自香港大学与哈尔滨工业大学（深圳）。[1][2]

| 判断对象 | 已有证据 | 结论边界 |
| --- | --- | --- |
| 方法完整性 | 论文给出状态、选点、投影更新和地图设计 | 理论描述可分析，完整实现尚不能公开审计 |
| 计算效率 | 23 条序列的帧耗时、ARM 手持与飞行演示 | 平均耗时改善不等于实时截止时间或功耗保证 |
| 定位精度 | 8 条 RMSE、15 条 E2E 及消融 | 不能混用两种指标，不能只选优势序列 |
| 开源状态 | MultiMap 有公开实现；DALIO 主仓库提供论文和演示 | 完整 DALIO 源码需申请，不能称为可直接完整复现的开源系统 |
| 本文验证 | 原始论文、固定代码快照与表格交叉核查 | 未运行 DALIO、数据集回放或机器人实验 |

后文使用“作者报告”指论文实验；使用“代码显示”指固定版本的静态检查；数学推论和进一步实验建议均单独说明。

## 02 · 系统结构：估计子集与地图输入分开 {#system-overview}

DALIO 属于 LiDAR 与 IMU 紧耦合的误差状态滤波系统。IMU 提供预测状态与协方差，并用于补偿一帧扫描内部的运动畸变；点云通过局部地图形成点到平面的几何残差，再更新状态。（论文 §III–IV）[1]

它保留了常见 LIO 的预测—匹配—更新结构，主要改变发生在观测处理与地图管理：

1. 对去畸变并降采样后的点云分批处理，逐批搜索邻点、拟合平面、累积几何约束。
2. 当最弱位姿方向的约束达到阈值时，停止加入新的配准批次。
3. 若所有批次均已使用，约束仍不足，则进入退化抑制更新。
4. 使用更新后的状态维护 MultiMap；地图接收来自整帧扫描的观测，而非仅接收用于位姿估计的批次。[1][3]

因此，“少点配准”与“整帧地图更新”可以同时成立。后者也不意味着永久保存所有原始点：MultiMap 会选择代表点、细分局部体素，并淘汰部分根体素。将这两条数据流混为一谈，会错误理解地图细节从何而来以及计算量节省在哪一步。

“批次”在这里是**同一帧扫描内选择观测的单位**。它不等同于 Point-LIO 按点采样时刻进行状态估计，也不表示每个批次都成为一张独立地图。DALIO 仍输出里程计与局部配准地图；论文将语义和全局优化列为后续方向。[1][11]

## 03 · 退化的数学含义：局部几何约束不足 {#degeneracy}

### 从点到平面残差理解

为避免坐标记号干扰，先将雷达外参吸收到惯性坐标系中的点 $\mathbf p_j^I$。点到平面残差可写为：

$$
z_j=\mathbf n_j^\top\left(\mathbf R\mathbf p_j^I+\mathbf t-\mathbf q_j\right).
$$

其中，$\mathbf n_j$ 是地图局部平面的单位法向量，$\mathbf q_j$ 是平面上的一点，$\mathbf R,\mathbf t$ 是待估计姿态。这个式子衡量变换后的扫描点偏离对应平面的距离。实际论文还显式包含雷达到 IMU 的刚体外参及测量噪声。（论文 式(7)–(9)）[1]

采用论文的误差排列，六维位姿雅可比是：

$$
\mathbf H_j^{\mathrm{pose}}=
\begin{bmatrix}
-\mathbf n_j^\top\widehat{\mathbf R}[\mathbf p_j^I]_\times
&\mathbf n_j^\top
\end{bmatrix}.
$$

前半部分描述旋转误差怎样改变残差，后半部分描述平移误差的影响。若沿某个方向移动，所有残差几乎不变，那么这批几何观测就难以确定那个方向的运动量。

### 从单个点累积到六个主方向

将有效匹配的位姿雅可比逐行堆叠，再构造对称矩阵：

$$
\begin{aligned}
\mathbf H_{\mathrm{obs}}&=\begin{bmatrix}
\mathbf H_1^{\mathrm{pose}}\\
\vdots\\
\mathbf H_m^{\mathrm{pose}}
\end{bmatrix},\\
\mathbf A&=\mathbf H_{\mathrm{obs}}^\top\mathbf H_{\mathrm{obs}}
=\mathbf V\,\operatorname{diag}(\lambda_1,\ldots,\lambda_6)\mathbf V^\top.
\end{aligned}
$$

论文将特征值按升序排列，以 $\lambda_{\min}=\lambda_1$ 与阈值 $\epsilon_d$ 比较。最小特征值小，意味着至少存在一个位姿组合方向对当前残差的影响弱。（论文 式(3)–(5)）[1]

| 理想化几何 | 可能缺少的点到平面约束 | 理解时的前提 |
| --- | --- | --- |
| 足够长、沿轴线均匀的走廊 | 沿走廊方向的平移 | 端墙、门框或物体可能恢复约束 |
| 单个无限平面 | 平面内两维平移、绕法向旋转 | 这里只讨论该平面的几何观测 |
| 轴向均匀的理想圆柱面 | 沿轴平移、绕轴旋转 | 非对称结构会改变结论 |
| 大量重复或错误对应 | 可能出现错误但很强的局部约束 | 高特征值不能证明对应关系正确 |

上述几何例子是原理解释，不是 DALIO 的额外测试结果。真实雷达视场、遮挡、噪声和扫描轨迹会改变退化程度。

**这里的矩阵是当前对应关系和线性化点下的局部几何量。** 它不是整个 LiDAR–IMU 动态系统在一个时间区间内的完整可观测性矩阵，也不是经过校准的“定位成功概率”。速度、IMU 零偏、重力和跨时刻信息不能仅由这六个特征值概括。

还需注意量纲与样本数量。旋转列包含点的力臂，平移列主要由法向量组成；改变空间单位、测量距离或重复相似点，会改变矩阵的数值尺度。因此，同一个阈值跨论文、跨坐标规范直接使用，并没有天然合理性。论文在其主实验统一使用 $\epsilon_d=20$，这支持所测配置中的固定参数表现，不能证明阈值普遍无须校准。[1]

## 04 · 按需计算：最早达标的批次前缀 {#batch-selection}

设扫描被分为 $N$ 个批次 $B_1,\ldots,B_N$，第 $i$ 批完成近邻搜索和平面拟合后，将其位姿约束累加到 $\mathbf A_i$。选择规则可概括为：

$$
\begin{aligned}
\mathbf A_i&=\sum_{k=1}^{i}\sum_{j\in B_k}
(\mathbf H_j^{\mathrm{pose}})^\top\mathbf H_j^{\mathrm{pose}},\\
i^\star&=\min\{i:\lambda_{\min}(\mathbf A_i)\geq\epsilon_d\}.
\end{aligned}
$$

若不存在这样的 $i^\star$，则使用全部批次，并判断是否需要抑制弱约束方向。上式是对 Algorithm 1 的紧凑重写；实际累积只包含有效几何观测，不能把无对应或不满足平面条件的点当作有效约束。[1]

这一机制的效率来源相当具体：**未追加的批次不再承担本次配准的近邻搜索、平面拟合与残差处理成本。** 已经为选点算出的对应关系会被滤波更新复用，避免重复搜索。代价是多了六维矩阵累积、特征分析，以及批次管理开销。[1]

不能将它称为“找到全局最小点集”。算法找的是给定顺序下**最早满足条件的批次前缀**；若改变点的排列、批次数量或每批覆盖的空间区域，得到的集合可以不同。一个包含较少点但分布更好的非前缀子集，理论上可能提供相同甚至更强的约束。

从计算预算看，可以使用以下分析式，而不预设每项都有相同加速：

$$
T_{\mathrm{frame}}=
T_{\mathrm{pre}}+T_{\mathrm{select}}+
T_{\mathrm{update}}+T_{\mathrm{map}}.
$$

$T_{\mathrm{pre}}$ 包括传播、去畸变和降采样；$T_{\mathrm{select}}$ 包括已访问批次的搜索、拟合与约束分析。整帧地图输入仍然存在，所以选点比例减少一半，不会自动令总耗时也减少一半。结构丰富且冗余点多时可能受益更多；全部批次都必须访问的帧，节省空间会缩小。这与作者在大空间和小房间观察到的效率差异相吻合。（论文 §V-B1）[1]

## 05 · 退化抑制：修改观测敏感度及噪声 {#suppression}

DALIO 的状态在论文中写为 $\mathcal M=SO(3)\times\mathbb R^{15}$，包含姿态、位置、速度、陀螺零偏、加速度计零偏和重力，对应 18 维局部误差。退化分析只作用在观测雅可比的前六个位姿列。（论文 §IV-A–C）[1]

将特征向量分为强约束子空间 $\mathbf V_f$ 与弱约束子空间 $\mathbf V_u$，前者对应特征值不小于 $\epsilon_d$ 的方向。构造投影：

$$
\begin{aligned}
\mathbf\Pi_f&=\mathbf V_f\mathbf V_f^\top,\\
\overline{\mathbf H}_j^{\mathrm{pose}}
&=\mathbf H_j^{\mathrm{pose}}\mathbf\Pi_f,\\
\widetilde{\mathbf H}_j&=\mathbf H_j-\overline{\mathbf H}_j.
\end{aligned}
$$

完整 $\overline{\mathbf H}_j$ 的非位姿列保持原样。原始线性残差中被移除的敏感度，不是直接消失，而被作者并入重新定义的噪声：

$$
\begin{aligned}
0&=z_j+\overline{\mathbf H}_j\delta\mathbf x+\widetilde r_j,\\
\widetilde r_j&=\widetilde{\mathbf H}_j\delta\mathbf x+r_j,\\
\widetilde R_j&=\widetilde{\mathbf H}_j\widehat{\mathbf P}
\widetilde{\mathbf H}_j^\top+R_j.
\end{aligned}
$$

这里 $\widehat{\mathbf P}$ 是预测误差协方差，$R_j$ 为原测量噪声方差。最后使用投影后的雅可比与新的噪声权重构造 MAP 问题，并通过反复线性化求解。（论文 式(11)–(21)）[1]

$$
\min_{\delta\mathbf x}\left[
\lVert\mathbf x\boxminus\widehat{\mathbf x}\rVert^2_{\widehat{\mathbf P}^{-1}}
+\sum_j\lVert z_j+\overline{\mathbf H}_j\delta\mathbf x\rVert^2_{\widetilde R_j^{-1}}
\right].
$$

这与“先求一个六维位姿修正量，再把其中几项置零”并不等价。它在观测进入估计器之前改变敏感度和权重，影响增益与后验估计。与此同时，投影只能减弱不可靠几何观测的影响，不能补出缺失的信息；长期缺少约束时，IMU 预测误差仍可能累积。

## 06 · 一致性审视：投影正确，不等于所有概率结论自动成立 {#consistency}

以下是基于论文方程的数学分析，不是运行系统后发现的故障，也不否定论文报告的误差改善。它指出从“经验更稳”进一步走向“概率一致”还需要哪些说明与证据。

### 弱方向没有直接观测信息，不代表后验方差必定不变

由于 $\overline{\mathbf H}_{\mathrm{pose}}\mathbf V_u=0$，投影后的测量信息项在弱方向没有直接增量。但在一般滤波器中，先验不同方向可能相关。在将重估噪声视为独立有效噪声的滤波模型中，记其协方差为 $\mathbf R_{\mathrm{eff}}$，标准更新包含：

$$
\mathbf P^+=\mathbf P-
\mathbf P\overline{\mathbf H}^{\top}
\left(\overline{\mathbf H}\mathbf P\overline{\mathbf H}^{\top}+\mathbf R_{\mathrm{eff}}\right)^{-1}
\overline{\mathbf H}\mathbf P.
$$

即使观测不直接依赖弱方向，交叉协方差仍可能使它的方差发生变化。一个二维代数例子足以说明区别。令噪声方差为 $\sigma^2>0$，取 $0<|\rho|<1$ 使先验正定，并设置：

$$
\mathbf P=\begin{bmatrix}1&\rho\\\rho&1\end{bmatrix},\qquad
\overline{\mathbf H}=\begin{bmatrix}1&0\end{bmatrix}.
$$

则第二维后验方差为：

$$
P^+_{22}=1-\frac{\rho^2}{1+\sigma^2}.
$$

只要 $\rho\neq0$，未被直接观测的第二维方差也会变化。因此，论文中“退化子空间协方差保持不变”的描述需要结合先验相关结构理解；更稳妥的表述是**投影限制了 LiDAR 对弱方向的直接信息注入**。（论文 §IV-C）[1]

### 新定义的噪声与状态通常相关

由 $\widetilde r_j=\widetilde{\mathbf H}_j\delta\mathbf x+r_j$，在原状态误差与原噪声不相关的假设下，有：

$$
\operatorname{Cov}(\delta\mathbf x,\widetilde r_j)
=\widehat{\mathbf P}\widetilde{\mathbf H}_j^\top.
$$

不同点的新噪声之间，也可能出现由同一个状态误差引入的相关项 $\widetilde{\mathbf H}_i\widehat{\mathbf P}\widetilde{\mathbf H}_j^\top$。因此，将单点方差增大后直接作为独立测量项，不能仅凭代数重写就视为原问题的严格独立噪声模型。所读 v2 展示了单点噪声重估与 MAP 目标，没有进一步给出这些相关项的一般处理或完整一致性证明。[1]

这不意味着工程近似没有价值，而是说明还应通过 NEES、NIS、误差—协方差覆盖率，以及不同先验相关程度下的对照，检查其是否过度自信。轨迹误差减小与不确定度校准正确，是两个不同的检验目标。

## 07 · MultiMap：代表点、局部细分与版本差异 {#multimap}

MultiMap 使用哈希表组织粗分辨率根体素，在根体素内部维护八叉树。几何足够简单时保留粗层级，局部不能用平面近似时继续细分。用于匹配的 anchor 是最接近体素中心的真实观测点，不是所有点的均值，也不是把整帧原始点全部保存下来。[1][5][6]

论文实验使用 0.5 m、0.25 m、0.125 m 三层分辨率。根节点辅助保存子树 anchor 的引用，查询时可直接收集邻近根体素中的代表点，减少逐层遍历。公开实现还包含 LRU 淘汰，该版本将根体素缓存容量设为 300,000；这个数字不是点数上限，更不是恒定的字节内存预算。[1][6]

### 应怎样理解查询复杂度

论文将查询成本描述为近似 $O(1)$。这个说法依赖局部邻域、最大细分深度及候选数受限。代码实际会遍历指定邻域内的 anchor，并在候选过多时选择距离较近的部分。若局部候选数记为 $M$，距离计算和候选筛选仍随 $M$ 增长。它没有对全历史原始点进行全局精确 kNN 的含义。[1][6]

### 论文与公开代码存在需要对齐的细节

本文固定 MultiMap 快照为 `159c96962328aeedd32a69ed28690802a7763402`。逐项对照后，有两处直接影响复现的差别：

| 项目 | 论文 v2 描述 | 公开模块实现 |
| --- | --- | --- |
| 平面判据 | 最小协方差特征值占总和的比例低于阈值 | 最小值分别除以另外两个特征值，两个比例均低于阈值 |
| PCA 触发 | 至少四个子体素累积到点后进行检验 | 累积点数大于逐层阈值；未显式要求四个子体素都有点 |

若用统一的升序特征值 $\mu_0\leq\mu_1\leq\mu_2$ 表示，两种判据分别是：

$$
\text{论文：}\quad
\frac{\mu_0}{\mu_0+\mu_1+\mu_2}<\tau_{\mathrm{pln}}.
$$

$$
\text{公开代码：}\quad
\frac{\mu_0}{\mu_1}<\tau_{\mathrm{pln}}
\quad\land\quad
\frac{\mu_0}{\mu_2}<\tau_{\mathrm{pln}}.
$$

二者并不等价，不能把论文的 0.1 参数不加区分地解释为同一个几何条件。公开模块也不一定就是论文评测时使用的完整版本；这些差异应在获取实验代码后核对，不能据此直接宣布论文结果无效。[1][6]

### 动态场景与地图用途的边界

固定代码中，节点成为平面叶子或达到最大层级后，后续点不会继续更新该叶子。论文认为短时动态物体产生的稀疏候选点通常难形成稳定平面、部分节点最终会被 LRU 淘汰；但该机制没有等价实现显式的动态目标识别、自由空间清空或持久地图修订。[1][6]

MultiMap 公开接口主要面向点到平面配准，没有占据概率、free/unknown 分类、射线清空或 ESDF 查询。由它得到一张视觉上清楚的点地图，与得到可供导航验证的占据地图是不同的问题。论文飞行系统使用的避障地图与规划模块也不能全部算作 MultiMap 的功能。（论文 Fig.8）[1][6]

## 08 · 精度证据：完整序列比精选案例更重要 {#accuracy}

论文主比较使用 Intel i7-10875H x86 工作站。Table II 包含 8 条有参考轨迹的 RMSE 序列；Table III 包含 15 条返回起点的 E2E 序列。两表还包含 FASTER-LIO、VoxelMap、DLIO、DALI-SLAM 前端和两种 DALIO 消融。下面保留 DALIO 与 FAST-LIO2 的全部 23 条序列，避免只展示差异大的案例；全部方法原数值可查看[完整实验表 JSON](https://github.com/wqs111000/3d-robotics-insights/blob/main/content/reports/dalio-degeneracy-aware-lio.benchmarks.json)。[1]

### 8 条 RMSE 序列

| 序列 | DALIO RMSE（m） | FAST-LIO2 RMSE（m） | 两者中较低者 |
| --- | ---: | ---: | --- |
| nclt1 | 1.34 | 1.21 | FAST-LIO2 |
| nclt2 | 1.56 | 2.03 | DALIO |
| nclt3 | 0.98 | 0.88 | FAST-LIO2 |
| ncd1 | 0.33 | 0.35 | DALIO |
| ncd2 | 0.32 | 0.35 | DALIO |
| ncd3 | 0.12 | 0.11 | FAST-LIO2 |
| m3o1 | 0.20 | 0.23 | DALIO |
| m3o2 | 0.19 | 0.30 | DALIO |

按作者公布的舍入数值比较，DALIO 为 5 条较低、3 条较高。这只是与 FAST-LIO2 的逐行比较，**不等于 5 条都是全部方法中最优**。例如 nclt2 中 VoxelMap 为 1.44 m，低于 DALIO 的 1.56 m；ncd2 中 DLIO 为 0.30 m，也低于 DALIO 的 0.32 m。（论文 Table II）[1]

### 15 条 E2E 序列

| 序列 | DALIO E2E（m） | FAST-LIO2 E2E（m） | 两者中较低者 |
| --- | ---: | ---: | --- |
| hku1 | 0.04 | 0.03 | FAST-LIO2 |
| hku2 | 0.04 | 0.04 | 相同 |
| hku3 | 0.03 | 1.96 | DALIO |
| ust1 | 0.65 | 3.38 | DALIO |
| ust2 | 1.32 | 2.93 | DALIO |
| ust3 | 0.04 | 0.03 | FAST-LIO2 |
| m3i1 | 0.04 | 1.03 | DALIO |
| m3i2 | 0.45 | 3.43 | DALIO |
| m3i3 | 0.05 | 0.03 | FAST-LIO2 |
| dege1 | 1.01 | 3.13 | DALIO |
| dege2 | 1.32 | 6.45 | DALIO |
| self1 | 0.06 | 0.11 | DALIO |
| self2 | 0.04 | 9.51 | DALIO |
| self3 | 0.02 | 1.09 | DALIO |
| self4 | 0.03 | 0.27 | DALIO |

DALIO 为 11 条较低、1 条相同、3 条较高。结果支持若干退化与混合场景中的明显改善，但 dege1、dege2 的 E2E 仍约为 1 m，不能概括为“退化环境均达到厘米级”。（论文 Table III）[1]

E2E 只约束轨迹首尾的相对一致性。中段可能出现较大误差，之后又部分抵消；两个端点接近也不能证明地图各处没有重影。还应区分原始里程计返回误差、加入回环优化后的返回误差、经过全轨迹对齐的 RMSE。论文对 DALI-SLAM 只使用前端，不能把这个结果写成 DALIO 击败了包含回环与位姿图优化的完整 DALI-SLAM。[1]

表格中的横线表示该项未提供数值。只有结合正文对特定序列的说明，才能进一步解释为失败；不能把所有横线统一换成零，也不能悄悄从成功率分母中删除。原表没有在每行附重复次数、方差或置信区间，小幅差异不宜直接称为统计显著。

## 09 · 效率与消融：分别看选点、地图和抑制 {#efficiency}

### “最多减少约 68%”如何对应表格

论文摘要报告相对 FAST-LIO2 运行时间最多降低 68%。按 Table II 中 nclt2 的已公布数值计算：

$$
1-\frac{9.93}{31.80}\approx68.8\%.
$$

这里是**帧耗时下降**；对应的耗时比约为 3.20，而不是“速度只增加 68%”。从全部 23 行 DALIO 与 FAST-LIO2 的数值计算，降幅约为 27.5%–68.8%。这是本文基于作者表格的算术整理，不是新实验，也没有按序列时长或帧数加权。[1]

| 序列 / 平台 | DALIO | 对照方法 | 对照耗时 | 说明 |
| --- | ---: | --- | ---: | --- |
| nclt2 / x86 | 9.93 ms | FAST-LIO2 | 31.80 ms | 表内降幅最大的序列 |
| hku2 / x86 | 8.58 ms | FAST-LIO2 | 11.83 ms | 表内降幅最小的序列 |
| m3i2 / x86 | 5.49 ms | FAST-LIO2 | 10.84 ms | 困难序列也需单独看误差 |
| self2 / x86 | 11.76 ms | FAST-LIO2 | 25.14 ms | 同时报告明显 E2E 差别 |
| 手持实验 / RK3588 | 14.26 ms | FASTER-LIO | 27.34 ms | 正文独立 ARM 实测，不能与 x86 行混合 |

平均耗时不足以表征尾部延迟。本文未从曲线中估造 P95/P99、最大时延、丢帧率或功耗数值。尤其应注意 Fig.5 图注明确说明：x86 堆叠条按 Tables II/III 的总耗时比例缩放并保留组件比例。该图适合解释开销构成，不应当作每个模块独立计时的额外原始数据。（论文 Fig.5）[1]

### 两个消融不是可互换的同一版本

$\mathrm{DALIO}^{*}$ 关闭批次选择，使用全部点进行配准；$\mathrm{DALIO}^{\dagger}$ 仅关闭退化抑制，仍保留批次选择和 MultiMap。[1]

| 序列 | 完整 DALIO E2E | 关闭抑制 E2E | 使用全部点 E2E |
| --- | ---: | ---: | ---: |
| m3i1 | 0.04 m | 0.56 m | 0.54 m |
| ust2 | 1.32 m | 1.17 m | 0.97 m |
| dege1 | 1.01 m | 1.58 m | 7.35 m |
| dege2 | 1.32 m | 8.12 m | 5.86 m |
| self2 | 0.04 m | 2.62 m | 0.16 m |

它们支持退化处理与观测选择有实际影响，也表明不能把模块收益理解为各自独立且每次都为正。例如 ust2 的完整方法误差高于两个变体；dege1 的全点版本明显更差，说明“更多点必定更准”并不成立，但现有表格本身不能唯一归因于哪一种噪声或匹配机制。

### 地图消融要关闭选点后再比较

Table IV 将批次选择关闭，仅替换地图结构；MultiMap 行是对应 $\mathrm{DALIO}^{*}$ 序列的算术平均。单位为平均 E2E（m）/ 平均耗时（ms）。（论文 Table IV）[1]

| 地图 | HKU | UST | Self |
| --- | --- | --- | --- |
| MultiMap | 0.04 / 12.50 | 0.64 / 14.63 | 0.08 / 18.10 |
| ikd-Tree High，0.125 m | 0.44 / 16.22 | 2.21 / 19.17 | 0.64 / 22.17 |
| ikd-Tree Low，0.5 m | 0.70 / 12.56 | 2.12 / 16.46 | 2.75 / 20.56 |

该消融支持自适应地图在所测场景中的精度—耗时折中。不能拿完整 DALIO 的耗时与这里的地图替换结果混算，也不能把 map-size 曲线直接解释成进程峰值内存：节点开销、缓存、点云缓冲及其他模块还会占用资源。本文不凭图形补写未公布的统一内存节省百分比。

## 10 · 与相关方法的关系：按问题比较 {#related-work}

| 方法 | 主要机制或研究问题 | 与 DALIO 的关系 |
| --- | --- | --- |
| FAST-LIO2 | 直接点云配准、迭代滤波、ikd-Tree 增量地图 | DALIO 的核心效率对照；比较应固定实现与参数 [7] |
| FASTER-LIO | 稀疏增量体素与并行近邻处理 | 地图查询效率路线；与按需减少参与配准的观测可区分 [8] |
| VoxelMap | 自适应平面表达及平面不确定度 | 同样使用局部细分，但表示单位与更新模型不同 [9] |
| DLIO | 连续时间运动补偿与轻量 LIO | 更多关注扫描内运动建模，不能仅用地图名称归类 [10] |
| X-ICP | 局部可定位性分析与受约束 ICP | 说明退化感知并非 DALIO 首创；DALIO 的特点是与批次预算和滤波更新联动 [13] |
| Point-LIO | 按点采样时刻处理与高频状态估计 | 更新时序目标不同，DALIO 论文没有提供直接对照 [11] |
| FAST-LIVO2 | 图像、LiDAR、IMU 的直接融合 | 增加异构观测，与 LIO 内部计算分配是不同维度 [12] |

本文不把 DALIO 称为 FAST-LIVO2 的后继升级，也不根据它与若干 LIO 的表格推定其胜过所有多模态方法。视觉可提供不同几何方向的信息，但还引入纹理、曝光、同步和标定等条件；这属于系统权衡，不是单一速度排名。[12]

地图结构也需要注明版本。Point-LIO 当前默认分支为 `point-lio-with-grid-map`，包含 iVox 实现，因此不宜无版本限定地将其地图写成 ikd-Tree。VoxelMap 官方公开示例则说明需要输入已去畸变点云、当前示例不直接支持 IMU；若要严格复现 DALIO 论文的 VoxelMap 基线，还需核对作者评测所采用的集成版本。[9][11]

较合理的创新定位是：**以局部约束强弱决定处理多少观测，再让弱方向更新与自适应地图服务同一条估计链。** 单独的特征值分析、八叉树或投影都已有相关研究背景，评价应落在组合设计的必要性与实验收益上。[1][13]

## 11 · 实机结果的含义与剩余局限 {#limitations}

论文提供了超出离线回放的实体平台证据：Mid-360 与 RK3588 的手持实验；Mid-360、Intel N305 与 1 Hz 自转装置的 1021 m 轨迹；集成 SUPER 规划器的室内外飞行；以及最高 8 m/s 的森林飞行。相机在所述手持实验中仅作记录，并未因此变成视觉融合里程计。（论文 §V-B–C）[1]

这些实验分别验证了不同条件下的系统工作能力，但没有一个数值能代表全部部署边界。181 m、最高 5 m/s 的室内外飞行，与最高 8 m/s 的森林试验是两组实验；森林试验的规划、地图与控制也不应全部归功于 DALIO 里程计。

仍需关注以下限制：

- **持续退化。** 投影避免错误修正，不能观测本来不存在的约束。长时间缺少某方向信息时，先验漂移仍然存在。
- **错误对应和动态结构。** 强约束但错误的匹配可产生很大的特征值；PCA 平面性也不能证明物体静止。公开地图叶子冻结会进一步引出变化检测和重访维护问题。
- **输入与线性化。** 时间同步、外参、扫描内运动补偿和初始姿态不准确，可能先破坏对应关系；退化检测不能自动解决所有这些误差。
- **阈值及批次顺序。** 固定阈值在所测数据上有效，还需检验点密度、视场、距离尺度、批次顺序和噪声分布变化时的稳定性。
- **置信度与长期一致性。** 低 E2E 不等于协方差校准正确，也不代表具有回环、重定位、跨会话地图维护或长期全局一致性。
- **版本可追溯性。** 公共 MultiMap 与论文描述尚有细节差异，完整系统代码和评测配置未公开取得，限制独立复现的强度。

以上限制主要来自方法结构、指标定义与公开接口，不能转述成“已经在这些条件下测试失败”。论文也将显式动态物体处理、语义和全局优化列为未来工作。[1]

## 12 · 可复现性：目前能核验什么 {#reproducibility}

| 材料 | 截止核查日的状态 | 可完成的核验 |
| --- | --- | --- |
| arXiv v2 与期刊记录 | 公开可读 | 方法、方程、实验表、发表状态 |
| DALIO 展示仓库 | 固定快照 `7956787`；论文、素材、README | 功能声明、演示及代码访问方式 |
| DALIO 完整系统 | 表单申请，逐项审核 | 未取得，不能核对完整驱动、构建配置与评测脚本 |
| MultiMap | 固定快照 `159c969`，公开 C++ 模块 | 数据结构、PCA 判据、近邻范围、LRU 和更新策略 |
| 独立构建入口 | MultiMap 当前快照无独立 CMake、ROS package、launch 或基准脚本 | 可自行集成，但不能声称直接运行完整 DALIO |
| 许可 | MultiMap README 标注 GPL-3.0-only；所带 robin_hood 保留 MIT | 完整 DALIO 的授权不能从子模块推定 |

代码获取入口与许可证信息只记录作者当前提供的事实，不把“公开仓库”“可获得源码”与“完整系统按同一许可证发布”混为一谈。[3][5][6]

对于后续独立研究，最小有意义的复现应分成三层，以下均为**尚未执行的建议实验**：

1. **表格复现。** 固定完整系统提交、编译器、线程、数据文件、标定和评测命令；复现 Table II/III，保存全部成功与失败运行。报告时间关联、对齐方式、平均及尾部时延、内存峰值，而不只输出单个平均误差。
2. **机制验证。** 对同一数据分别关闭批次选择、关闭抑制、替换地图；再单独改变阈值、批次顺序和点密度，记录选点比例、六维特征值、失败持续时间及运行开销。避免同时改多个模块而无法归因。
3. **一致性与边界。** 有独立参考真值时检验 NEES 和误差覆盖率；利用创新序列及其预测协方差检查 NIS，并注明时间相关性、有效自由度与门限。构造持续退化、动静切换、长时间重访及同步偏差实验，分开评价轨迹误差、置信度、地图更新和恢复能力。无参考真值时，明确降低结论强度。

评价工具可以统一使用 evo 等可审计工具，但必须固定 APE/RPE 的定义、时间匹配容差和是否做 SE(3)/Sim(3) 对齐。对于本来具有米制尺度的 LIO，额外进行尺度校正会改变评价问题，应明确报告而非隐藏。[14]

## 13 · 综合评价：贡献成立的范围 {#assessment}

DALIO 最有说服力的部分，是把观测冗余、弱方向更新和地图分辨率放进同一条有实机验证的 LIO 流程。23 条公开表格行中的运行耗时改善较一致，消融也表明批次选择、退化抑制和地图结构各自影响结果。它值得作为研究资源受限定位与退化场景估计的参考系统。[1]

评价强度应与证据匹配：**可以肯定其所报告的效率与若干困难序列收益；不能宣称普遍精度领先、长期退化已解决、概率一致性已充分证明，或完整系统已经无门槛开源。** 公开模块与论文判据的差异、缺少完整实验配置、缺少不确定度一致性评测，是后续核验优先级较高的问题。

在研究层面，进一步值得检验的是：按几何条件分配计算，能否在不同传感器和数据分布下保持可预测的精度—延迟折中；同时，弱方向处理能否给出经过检验的协方差与失效行为。回答这些问题，比把单条最佳加速数字扩大为总体能力更有价值。

## 14 · 参考资料与固定版本 {#references}

以下均为论文、作者仓库或官方文档。研究基线为 2026-12-03；数值为作者报告，本文未独立复现。公式使用本文统一记号重写，涉及额外数学分析的部分已在第 06 节说明。

1. **DALIO: Degeneracy-Aware, Efficient LiDAR-Inertial Odometry with Adaptive Multi-Resolution Mapping** — [arXiv 2611.40511v2](https://arxiv.org/abs/2611.40511v2)；[v2 全文](https://arxiv.org/html/2611.40511v2)；[PDF](https://arxiv.org/pdf/2611.40511v2)。首发 2026-11-30，修订 2026-12-02；重点核对 §III–VI、式(1)–(21)、Tables II–IV、Figs.5–10。
2. **IEEE/ASME Transactions on Mechatronics Early Access 记录** — [IEEE Xplore](https://ieeexplore.ieee.org/abstract/document/11770126)；[DOI](https://doi.org/10.1109/TMECH.2026.3743676)。发表日期 2026-11-02，页码 1–12；期刊记录用于核对书目信息。
3. **DALIO 官方展示仓库** — [固定 README](https://github.com/hku-mars/DALIO/blob/7956787c48513d1057b6321b6cc343e6283427b3/README.md)。核对完整代码需申请、12 月 1 日素材更新与两个飞行演示的区别。
4. **DALIO 作者项目页** — [项目主页](https://haodazhu.com/projects/dalio/)。用于交叉核对方法说明、Table II/III 展示与地图消融，不视为独立第三方复现。
5. **MultiMap 官方说明与许可证** — [固定 README](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/README.md)；[LICENSE](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/LICENSE)。核对模块范围、GPL-3.0-only 与第三方声明。
6. **MultiMap 固定源码** — [octree.cpp](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/src/octree.cpp)；[octree.hpp](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/include/octree.hpp)；[multi_map.cpp](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/src/multi_map.cpp)；[multi_map.hpp](https://github.com/hku-mars/MultiMap/blob/159c96962328aeedd32a69ed28690802a7763402/include/multi_map.hpp)。核对叶子冻结、PCA 判据、查询范围和容量。
7. **FAST-LIO2 / FAST_LIO 官方仓库** — [README 与源码](https://github.com/hku-mars/FAST_LIO)。用于直接配准、ikd-Tree 与公开构建条件；不是本次运行的基线。
8. **Faster-LIO: Lightweight Tightly Coupled Lidar-inertial Odometry using Parallel Sparse Incremental Voxels** — [作者仓库](https://github.com/gaoxiang12/faster-lio)。用于稀疏体素、并行路线与参数敏感性背景。
9. **Efficient and Probabilistic Adaptive Voxel Mapping for Accurate Online LiDAR Odometry** — [VoxelMap 作者仓库](https://github.com/hku-mars/VoxelMap)。核对平面参数与不确定度、公开示例的去畸变输入要求。
10. **Direct LiDAR-Inertial Odometry: Lightweight LIO with Continuous-Time Motion Correction** — [DLIO 作者仓库](https://github.com/vectr-ucla/direct_lidar_inertial_odometry)。用于连续时间运动补偿的比较。
11. **Point-LIO: Robust High-Bandwidth Lidar-Inertial Odometry** — [官方仓库](https://github.com/hku-mars/Point-LIO)；[当前默认分支实现](https://github.com/hku-mars/Point-LIO/blob/point-lio-with-grid-map/src/laserMapping.cpp)。用于逐点时序与 iVox 分支事实；未跨论文比较性能。
12. **FAST-LIVO2: Fast, Direct LiDAR-Inertial-Visual Odometry** — [作者仓库](https://github.com/hku-mars/FAST-LIVO2)；[论文 2408.14035](https://arxiv.org/abs/2408.14035)。用于三模态融合与研究目标区别。
13. **X-ICP: Localizability-Aware LiDAR Registration for Robust Localization in Extreme Environments** — [论文 2211.16335v4](https://arxiv.org/abs/2211.16335v4)。用于退化检测、受约束配准的研究背景，不转移其结果到 DALIO。
14. **evo 官方评价文档** — [Metrics](https://github.com/MichaelGrupp/evo/wiki/Metrics)；[evo_traj](https://github.com/MichaelGrupp/evo/wiki/evo_traj)。用于 APE/RPE、时间关联及对齐口径；本文未使用它重算论文结果。
