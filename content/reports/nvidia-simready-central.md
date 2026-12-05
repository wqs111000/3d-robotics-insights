## 01 · 一个夹爪，到底准备好了什么？ {#overview}

Robotiq 发布过这样一份夹爪模型。它有明确的型号、85 毫米的开口参数、两套物理求解器变体，还有公开的测试记录。对同一项 4.25 千克方块抓取测试，一条记录写着通过，另一条写着失败。两条记录都来自同一版本的资产包。这正好回答了理解 NVIDIA SimReady Central 时最重要的问题：**一个模型对哪种任务、在哪个运行时、经过了什么检查？** [13][14][16][17]

SimReady Central 给仿真开发者提供了查找这些答案的入口。设备厂商和内容制作者在自己的 Hugging Face 数据集维护 OpenUSD 资产，NVIDIA 通过中央索引把已审核的特定版本联系起来。使用者可以搜索模型、查看其适用范围，并沿同一版本找到文件、许可证和验证记录。物理仿真由 Isaac Sim 等应用执行。[2][3][4]

2026 年 10 月 21 日，NVIDIA 在发布公告中给出的规模是 **超过 2,000 项资产**，举例包括机械臂、夹爪、仓储设备、机架和冷却设施。到 12 月 5 日，中央数据集的说明仍将项目标为 Alpha。今天能查到多少条登记、登记的是哪一版、每一版支持哪些任务，分别需要查索引、查包、读测试。下面以固定索引和一个实际登记的夹爪走完这三步。[1][3][13]

## 02 · 搜索结果背后的资产存放在哪里 {#registry}

在网页中点击一个资产时，会遇到三种不同的文件地址。搜索结果可以指向根 USD 的文件预览；中央登记表指向**包定义 JSON**；仿真器最终需要打开**可解析的 USD 文件及其依赖**。如果把 Hugging Face 的 `/blob/` 网页地址或者包定义 JSON 当作 USD 路径传给仿真器，就会卡在加载这一步。[2][3][4]

| 组件 | 它负责什么 | 使用者从这里拿到什么 |
| --- | --- | --- |
| OpenUSD | 表达场景、属性、几何、材质及文件间的组合关系 | 能被支持相应 schema 的应用解释的场景描述 |
| SimReady Foundation | 为特定用途定义带版本的规范、规则和测试 | 可检查的要求、必要与可选能力、测试方法 |
| 发布者的数据集 | 保存和维护实际资产包，选择许可，发布修订 | USD 入口、依赖、许可文件、元数据和证据 |
| SimReady Central | 审阅并登记包的具体版本，提供检索 | 候选资产、发布者、指定提交上的包定义链接 |
| Isaac Sim 等下游应用 | 组合场景、运行所支持的物理与传感器模型 | 此场景、配置与任务条件下的输出和日志 |

**实际清点。** 本文读取官方只读镜像的提交 `7e46ea54`。它同步于北京时间 2026 年 12 月 5 日 05:28。在 `submissions/<namespace>/<dataset>` 下共有 **28 个命名空间、34 个数据集登记文件、5,041 条互不重复的固定版本包链接**。解析每条 URL，去掉提交号，按“数据集＋包目录”去重后得到 **4,949 个不同路径**。同一型号可以有多次修订，不同目录也可能描述相近产品，这组数只能按其统计口径解读。它也没有对资产进行重新认证。[3][13]

读者可在固定版本镜像根目录复核这两个最容易混用的数字。每条登记 URL 的相应路径依次是 `datasets / 命名空间 / 数据集 / resolve / 提交号 / 包目录 / 包定义文件`。[3][13]

```python
from pathlib import Path
from urllib.parse import urlsplit

lists = sorted(Path("submissions").glob("*/*"))
urls = {line.strip() for file in lists if file.is_file()
        for line in file.read_text().splitlines() if line.strip()}
package_paths = set()
for url in urls:
    parts = urlsplit(url).path.strip("/").split("/")
    namespace, dataset = parts[1:3]
    package_paths.add((namespace, dataset, "/".join(parts[5:-1])))
print(len(urls), len(package_paths))  # 5041, 4949 at 7e46ea54
```

## 03 · 如何阅读一份用途规范 {#profiles}

**Profile 是一组有版本号、针对特定用途的要求。** Foundation 把可复用要求组合成 Feature（例如刚体或驱动关节）和 Capability（例如可独立分发的包结构），再由 Profile 选择。一个夹爪和一个装有冷却接口的机柜关心不同的字段。同一个资产也可以针对多份 Profile 验证。读规范时先查资产声明的版本，再区分必要项、可选项和选定的运行时。[5][10]

| 要解决的问题 | 可查的 Profile 示例 | 对实际使用的含义 |
| --- | --- | --- |
| 物体能摆进场景并参与刚体接触吗？ | `Robotics-Prop@4.0.0` | 查舞台单位、渲染网格、刚体、碰撞几何、质量、预览材质。多体关节和具体抓取能力另查 |
| 能驱动机械臂或夹爪吗？ | `Robot-Body`、`Robot-Gripper` | 查关节连接、轴与限位、驱动、运行时变体。版本会影响必要的求解器支持 |
| 重建的高斯场景能交付给渲染器吗？ | `NuRec@1.0.0` | 可以用纯 3D Gaussian Splat 表示外观。需要交互时还要找到对应的碰撞与刚体证据 |
| 传感器、训练标签能接进现有管线吗？ | `Sensor-Camera`、`Sensor-LiDAR`、`Open-Taxonomy-COCO` | 分别核对传感器输出、运行时和标注词表。资产可显示与传感器输出正确需要各自的检查 |
| 机房设备能参与专业分析吗？ | `AIF-Entity@0.2.0` | 由设备类别选择所需的连接点、散热或电气属性。配电、冷却和机架有不同的数据需求 |

版本差异能落到很具体的字段。以道具为例，`Robotics-Prop@4.0.0` 要求预览材质采用 `UsdPreviewSurface`，`5.0.0` 又增加了物体正向与材质覆盖方面的要求。跨引擎要求也有版本差异，例如 `Robot-Gripper@4.0.0` 明确要求 Newton 的若干能力。后文夹爪的历史报告声明的是 `Robot-Gripper@3.0.0`，应按当时的要求阅读。[5][6][16]

## 04 · 外观、接触与质量为什么要分别建模 {#collision}

想象一辆叉车接近一个木托盘。相机已经看见两个叉孔，货叉尺寸也合适，可一向前运动就发生碰撞。一个常见解释是，渲染网格保留了横梁与木板之间的空隙，而碰撞代理用了包住整个托盘的盒子。只用于远距离避障时，这种简化可能足够。用于插叉时，两个叉孔就是必须保留的几何特征。

| 需要回答的问题 | 可以检查的表示 | 哪种错误会传到任务里 |
| --- | --- | --- |
| 相机看见怎样的边缘、纹理和材质？ | 可渲染网格、预览材质、纹理及其绑定 | 分割样本的外观失真，或者贴图从另一台机器加载失败 |
| 哪两个表面最先接触？ | 供求解器使用的碰撞代理及其局部变换 | 叉孔被封、薄壁偏移，出现提前接触或穿透 |
| 同样的推力会造成什么运动？ | 质量、质心、惯量以及关节或固定约束 | 受力后的角响应、倾覆或滑移与预期不符 |
| 表面能承受多大切向力？ | 两侧的物理材质、法向载荷、运行时接触配置 | 换指尖、物体或求解器后抓持结果变化 |

OpenUSD Physics 允许视觉与碰撞几何分别描述。`Robotics-Prop` 的规则提供了可定位的检查点，例如 `UN.006`、`UN.007` 检查 Z 向上与每单位一米，`RB.COL.001` 约束碰撞 API 所施加的几何类型，`RB.007` 检查刚体或其子碰撞体上写入的质量。前两项能发现坐标约定问题，后两项能发现属性挂错位置。托盘的叉孔是否对目标货叉足够宽，仍要在场景中量尺寸或执行插入测试。[6][7]

**一个可计算的误差。** 在通过密度与碰撞体积推算均匀物体质量的条件下，可写作

$$
m_{\mathrm{est}}=\rho V_{\mathrm{collider}}.
$$

若把同种材料的空心结构近似成实心体，且把填满的体积用于这项推算，质量估计会随体积增加。直接填写实测质量能修正这一数值，但不会自动恢复叉孔，也不会自动给出正确的质心和惯量。OpenUSD 支持显式给定质量等属性，具体取值还取决于组合后的资产。评估资产时，应把几何误差和参数误差分别排查。[7][8]

## 05 · 用一个固定版本拆开 Robotiq 2F-85 {#robotiq}

从登记表中选取 Robotiq 的提交 `3c296ea93075d743e8ef9a0324d374b639d28123`。同一登记表还保留了该型号的其他修订。本文沿固定链接读了供应商的包定义、物料清单（BOM）、根 USD、基础层、静态报告与运行时报告，并重新统计结果。下列数值都对应这一份包。[13][14][15][16][17]

| 打开哪个文件 | 在所选修订中读到什么 |
| --- | --- |
| `com.nvidia.simready.packaging.json` | 包 ID 的版本后缀为 `2026.10.30_00`，许可为 `cc-by-4.0`。其中存有元数据文件的 SHA-256 |
| `.metadata/com.nvidia.simready.packaging.bom.json` | 清单列出 35 条。本文核对了 BOM 文件本身与包定义所记哈希，两者一致 |
| `simready_usd/Robotiq_2F_85.usda` | 根层 `defaultPrim` 是 `Robotiq_2F_85`，单位为米，Z 向上，引用 `./payloads/base.usda`；元数据注明源文件为 STEP |
| `simready_usd/payloads/base.usda` 及根层选择 | 物理配置提供 `Physx_compliant`、`Physx_parallel_grip`、`Newton_compliant`、`Newton_parallel_grip` 和 `None`。默认选择 `Physx_parallel_grip` |
| `.metadata/Robotiq_2F_85_validation.json` | 声明 `Robot-Gripper@3.0.0`。`features_summary` 中 36 项有 27 项 `passed: true`，还有 9 项是 `passed: false` 且 `blocking_failure: false` |
| `.metadata/Robotiq_2F_85_benchmark.json` | 记录测试名、引擎及版本、状态、观测量与总结果，可逐项追踪抓取测试 |

这里的 36 项是静态报告里 **Feature 汇总的条目数**。简单算一个“27/36 通过率”会抹掉可选能力与是否阻断的区别。除清单本身外，本文也逐项核对了 BOM 中 35 个文件的大小和 SHA-256，全部匹配，合计 4,996,958 字节。使用 OpenUSD 26.11 在本地打开根 USD，默认组合可遍历 122 个场景节点（prim），依赖分析识别出 29 个 USD 图层，未报告无法解析的路径。122 是当前选择下遍历到的节点数，29 是依赖分析的图层数，两者统计对象不同。需要直观对照外形时，可查看发布者随这一版本提供的原图。[Robotiq 2F-85 资产预览，CC BY 4.0](https://huggingface.co/datasets/Robotiq-Official/simready-assets/resolve/3c296ea93075d743e8ef9a0324d374b639d28123/Robotiq_2F_85/simready_usd/.thumbs/256x256/Robotiq_2F_85.usda_light.png)

### 为什么特意保留失败记录

供应商在 2026 年 10 月 30 日的报告包含 33 条运行记录。下表按每行的 `engine` 和 `status` 重新计数；两个引擎标识的 `engine_version` 都是 `6.1.0.0`。由于各自执行与跳过的测试集合不同，两个运行时的通过数不能直接用来给引擎排名。[17]

| 供应商记录 | 通过 | 失败 | 跳过 | 4.25 kg 方块 | 2.50 kg 球体 |
| --- | --- | --- | --- | --- | --- |
| `isaac_sim` | 16 | 0 | 5 | 通过 | 通过 |
| `isaac_sim_newton` | 8 | 2 | 2 | 失败 | 失败 |
| 合计 | 24 | 2 | 7 | 同一测试两条结果 | 同一测试两条结果 |

方块用例名为 `gripper_close_lift_cube`。两条记录给出的夹爪最大开口均约为 0.085 米，资产声明的最大负载为 5.0 千克，测试质量为其 85%，即 4.25 千克。球体测试使用其 50%，即 2.50 千克。两次方块测试都记录了夹持接触；`horizontal_drift_m_cube` 换算后分别约为 0.019 毫米和 20.0 毫米。这说明“已接触”与“运动中能维持抓持”需要分别观察。整个 benchmark 的 `passed` 为 `false`。这些数字说明该包在这两组测试条件下表现不同。要进一步解释差异，需要检查驱动、接触和各阶段的观测量，再做受控复测；报告中的排障提示本身不足以确定根因。[17]

如果目标只是在产线规划画面中摆放这一型号，抓举方块失败与外观展示的关系很小。如果要在 Newton 中评估类似负载的搬运，这两条失败应直接进入选型判断。现实产品的额定负载、指尖配置和实际抓持方式，应查对应的厂商规格与物理测量。这里的 5.0 千克是**资产写入的参数**。[15][17]

## 06 · 从静态合规、运行表现到现实误差 {#validation}

对一项“已验证”的声明，可以反过来问它观测了什么。至少有三层证据，各自排除的错误不同。[10][11][12][23]

1. **静态规则检查。** 验证器能检查属性是否存在、类型和范围是否合理、引用能否解析，以及多个字段能否同时成立。阅读结果时要找出 Profile 版本、未支持或跳过的必要项。一个填写合理的摩擦值，依然可能是制作者的估计。
2. **指定运行时的行为测试。** Foundation 的 FET003 把平面掉落、落地稳定、斜面运动列为不同检查。物体被地面挡住，只回答了该测试的接触问题。FET005 使用标准平行夹爪，在资产声明的抓取位置闭合、抬升、保持、水平扰动并释放。其通过条件允许至少一个标注点满足要求。FET005 检查物体被标准夹具抓取，上一节的 FET028 系列则以被测夹爪去抓测试物，二者的被测对象相反。[11][12][17]
3. **任务与现实对照。** 如果研究的是滑移、倾覆或断电后余热，应选对应可观测量，以独立测量给出误差范围。例如对不同载荷重复抓持，记录试件质量、指尖材料、闭合命令、滑移距离与失败类型。传感器任务则可对照同位姿的实测深度或回波。指标和阈值来自使用场景，不能从索引是否收录推导出来。

### 一个正面案例也需要交代参数来源

NVIDIA 的 ABB YuMi 制作案例给出了难得的对照。作者从 STEP 几何出发，用公开 URDF 确认关节轴和零位。各连杆质量按体积分配，再归一到厂商整机 38 千克、每个夹爪 0.28 千克的约束；惯量按实心、均匀密度近似，静摩擦 0.8、动摩擦 0.6 是假设值。作者报告 21 个刚体质量为正，惯量可行。[19]

在 122.2 秒的物理仿真中，双臂合计完成四次对边长 45 毫米、质量 40 克方块的抓放。搬运依靠指尖接触和摩擦，颜色目标由场景元数据提供。这个实验能说明该配置下从闭合到释放的动作链跑通。有关相机识色、真实指尖摩擦或整机动力学误差的问题，仍需要各自的实验。本文将 YuMi 作为有公开方法的制作示范，中央登记状态仅对上一节的 Robotiq 修订做了核对。[19]

## 07 · 从搜索到载入场景的最短路径 {#use}

**第一步，写出需要证明的能力。** “机器人夹爪”适合搜候选；“在指定仿真版本中、以指定指尖抓取某尺寸和质量的刚体”才足以筛选。搜索页面和公开 API 共用这条思路，也可以通过 `simready-search` 接入应用。在 Isaac Sim 中可从 Content Browser 的 Asset Search 搜索官方分发范围内的资产。[2][4] [打开 SimReady Central 搜索页面](https://huggingface.co/spaces/nvidia/simready-central)

```bash
curl -fsSG 'https://nvidia-simready-central.hf.space/search' \
  --data-urlencode 'description=robot gripper' --data 'limit=3'
```

本文实际请求该公开接口，得到三条含 `url` 和 `score` 的结果，依次指向 Robotiq Hand-E C10、Hand-E 和 2F-140。它们是查询当时的相关性排序；后续索引更新可能改变顺序。本文的 2F-85 来自固定登记表，可以不依赖搜索排序定位。[4][13]

**第二步，锁定版本并保留整包目录。** 网页的 **Download with hf** 提供固定修订的命令。以本文夹爪为例，安装 Hugging Face CLI 后可以按下列方式下载。相对依赖来自同一包，取一个孤立的根 USD 往往只能得到部分内容。[2][4][14][15]

```bash
hf download Robotiq-Official/simready-assets \
  --repo-type dataset \
  --revision 3c296ea93075d743e8ef9a0324d374b639d28123 \
  --include 'Robotiq_2F_85/*' --local-dir ./simready-demo
```

**第三步，先打开根层，再组合到实验场景。** 在 Isaac Sim 或其他兼容应用中，打开 `simready-demo/Robotiq_2F_85/simready_usd/Robotiq_2F_85.usda`，检查尺寸、材质、默认变体和解析日志。随后在实验场景中通过 USD reference 引用资产，用实验层覆盖放置姿态、变体选择等。大型内容也可经 payload 延迟加载。在线引用时使用应用支持的 CDN 文件解析地址，并保留提交号。姿态覆盖、物理材质覆盖、求解器和步长也会影响最终行为，应与修订号一起记录。[2][4][9]

装有 OpenUSD Python 绑定时，可以在下载目录的上一级复核本文的依赖检查。

```python
from pxr import Usd, UsdUtils

root = "simready-demo/Robotiq_2F_85/simready_usd/Robotiq_2F_85.usda"
stage = Usd.Stage.Open(root, load=Usd.Stage.LoadAll)
layers, other_files, unresolved = UsdUtils.ComputeAllDependencies(root)
print(stage.GetDefaultPrim().GetPath(), sum(1 for _ in stage.Traverse()))
print(len(layers), len(other_files), unresolved)
```

**第四步，按需重验。** 安装与目标 Profile 兼容的 `simready-validate` 和 Foundation 规则包后，可执行下列静态检查。若要对照历史报告，还需保存验证器与规则包版本。运行时抓取试验是单独的执行环节，下列命令只演示静态验证入口。[10][16][22]

```bash
simready-validate --profile Robot-Gripper --version 3.0.0 \
  ./simready-demo/Robotiq_2F_85/simready_usd/Robotiq_2F_85.usda
```

## 08 · 从 CAD 到可登记资产，哪些工作仍需制作者完成 {#authoring}

**先确定资产要支持的动作，再决定保留什么。** STEP、原生 CAD、URDF、MJCF 和已制作的 USD 都可以是起点。CAD 通常有详细形状与装配结构，某些工程文件也带有质量或材料数据。制作者仍需确认坐标约定、零件层级、关节、碰撞表示，以及转换器是否保留了可靠数据。将原始资料、计算估计、手工假设和测量值区分开，后续用户才能判断不同参数的可信程度。[18][19]

| 交付环节 | 具体产物 | 可以提前发现的问题 |
| --- | --- | --- |
| 确定用途与资料 | 命名并锁定 Profile 和版本，列出必要能力与运行时 | 用作背景的模型缺乏操作所需关节或接触结构 |
| 转换与制作 | 根 USD、依赖层、碰撞代理、材质、单位、可动部件、领域元数据 | 链节被错误合并、局部坐标错位、毫米被当成米 |
| 验证与纠错 | 静态结果、目标运行时测试及其上下文 | 路径失效、选择了错误变体，或对象在特定夹持条件下滑脱 |
| 版本化与审核 | 许可一致的公开数据集、完整包、绑定提交的登记链接 | 使用者取到不同修订，或误把搜索可见当成可再分发 |

截至资料核查日，贡献者通过其 Hugging Face 组织申请协作资格，在中央数据集登记。获准后，先把包发布到自己的公开数据集，再到 `nvidia/simready-central-library` 提交 PR，更新 `submissions/<namespace>/<dataset>` 中该数据集要保留的完整包链接列表。NVIDIA 审查包、规范版本、验证证据与授权声明。获得贡献资格和具体包获准收录是两个步骤。GitHub 提供给读者的仓库是只读镜像。[2][3]

## 09 · 机器人、合成数据与机房为什么需要不同资产 {#applications}

**机器人与 Real-to-Sim。** 从图像重建出的货架可以提供丰富的外观、遮挡和背景。操作任务还要求货架层板的碰撞面、可动物品的独立刚体、适当的质量与支承关系。可以让背景保留重建外观，将关键接触区域替换成经核验的碰撞模型，再用独立的标准资产补充可操作物品。这样便可以分别定位三种误差：渲染不符、几何干涉、动力学不符。相关的场景重建方法见本站[《Real-to-Sim 场景构建》](https://wqs111000.github.io/3d-robotics-insights/reports/real-to-sim-scene-construction/)。[5][6][7]

**合成视觉数据。** 例如要为仓储场景输出实例分割，先检查每件资产是否有合适的语义标签、同类物体是否按实例区分、是否和训练数据的词表一致，然后才是相机、照明和遮挡的随机化。需要模拟 LiDAR 时，还应检查传感器资产、所用渲染后端和目标物体的传感器相关材质。对 RGB 有说服力的外观，本身不能给出另一波段的回波性质。[1][5]

**AI 工厂的数字孪生。** 数据中心机柜和冷却单元的难点在于能否回答工程问题。例如在固定供电预算下改变机柜布局，先要知道设备类别、连接位置、电气与热参数，再结合管路拓扑、边界条件和适用的专业求解器估算影响。`AIF-Entity` 区分计算机柜、冷却液分配单元（CDU）、机房空气处理机（CRAH）、不间断电源（UPS）等类别。设备的 OpenUSD 模型可以承载分析输入，专业工具和现场工况决定分析能否回答特定设计问题。[5][18][21]

## 10 · 授权与复现实验应记录到哪一层 {#licensing}

资产所有权和发布节奏由发布者保留，许可应在数据集卡和具体包元数据中一致声明。中央登记数据集本身标有 Apache-2.0，本文夹爪包则声明 CC BY 4.0。官方允许符合审核要求的其他许可，包括非商业许可，出现在 Hugging Face 搜索和 Central 浏览器中。官方关于中国地区分发与 Isaac Sim 资产搜索的说明把这两个渠道限定在其指定的宽松许可范围，列出 CC BY 4.0。这是平台渠道规则，具体使用权仍查每个包。[2][3][15]

CC BY 4.0 允许在其条件下复制、改编和用于商业目的，条件包括适当署名、附许可证链接、标明修改。用于再发布的场景或数据集还应逐一检查新增的贴图、设备和其他贡献者内容。固定版本链接标识实际使用的文件集合及随包发布的许可与来源。长期复现还需保存本地副本与哈希，以便在源数据集变化或下线后核对。[2][20]

一个可复查的实验记录可以很短：**供应商与数据集 → 提交号和包 ID → 根 USD 与活动变体 → Profile 和验证工具版本 → 仿真器、求解器与测试设置 → 测量结果及跳过项。** 若实验还要支持实物结论，再附测量来源、真实负载与误差标准。缺少其中哪一项，影响的是哪类判断，可以像 2F-85 案例那样逐项说明。[4][10][17][23]

SimReady Central 带来的实际变化，是接手一个外部模型时，开发者有机会从“看一张图、猜可用性”走到“查明哪一版、读出已测条件、只补做与应用有关的实验”。在本文的核查范围内，公开检索、登记关系、包内文件完整性、USD 场景组合和供应商测试计数都能追溯。物理运行结果引用发布者记录，本次没有在 Isaac Sim、Newton 或实体设备上重跑。


## 11 · 参考资料与固定版本 {#references}

1. [NVIDIA 发布公告（2026-10-21）](https://huggingface.co/blog/nvidia/simready-central-assets-robotics-ai-factories)。发布时的规模和设备类型。
2. [NVIDIA｜SimReady Central Library](https://docs.omniverse.nvidia.com/simready/latest/simready-central.html)。平台职责、发布流程、分发渠道与许可。
3. [NVIDIA｜中央数据集说明](https://huggingface.co/datasets/nvidia/simready-central-library/blob/main/README.md)。Alpha 状态、贡献资格与固定提交的登记格式。
4. [NVIDIA｜资产搜索、下载及 API](https://huggingface.co/spaces/nvidia/simready-central/blob/main/README.md)。公开端点、查询参数、相关性分数和文件路径。
5. [SimReady Foundation｜Asset Profiles](https://nvidia.github.io/simready-foundation/latest/profiles/profiles.html)。按版本区分用途、必需和可选能力。
6. [SimReady Foundation｜Robotics-Prop 制作指南](https://nvidia.github.io/simready-foundation/latest/profiles/robotics-prop.html)。道具规范、坐标单位、刚体规则与材质变化。
7. [OpenUSD 25.11｜USD Physics Schema](https://openusd.org/25.11/api/usd_physics_page_front.html)。刚体、碰撞代理、关节及物理材质。
8. [OpenUSD｜UsdPhysicsMassAPI](https://openusd.org/release/api/class_usd_physics_mass_a_p_i.html)。质量、密度、惯量和显式属性优先级。
9. [NVIDIA｜Instance a SimReady Asset](https://docs.omniverse.nvidia.com/simready/latest/instance-a-simready-asset.html)。引用、实例覆盖和 payload。
10. [NVIDIA｜Validate SimReady Assets with Schemas](https://docs.omniverse.nvidia.com/simready/latest/simready-schema-validation.html)。静态检查与行为测试的证据范围。
11. [SimReady Foundation｜FET003 Physics](https://nvidia.github.io/simready-foundation/latest/guides/evaluate/tests/fet003-physics.html)。掉落、地面稳定和斜面测试。
12. [SimReady Foundation｜FET005 Grasp](https://nvidia.github.io/simready-foundation/latest/guides/evaluate/tests/fet005-grasp.html)。标准夹具、抓取点及通过条件。
13. [NVIDIA-Omniverse｜固定版本的中央登记目录](https://github.com/NVIDIA-Omniverse/simready-central/tree/7e46ea54eda4a8b5153f2dc9d46574722aa24d41/submissions)。7e46ea54 下的命名空间、数据集与包链接；含 Robotiq-Official 登记。
14. [Robotiq｜2F-85 完整发布修订](https://huggingface.co/datasets/Robotiq-Official/simready-assets/commit/3c296ea93075d743e8ef9a0324d374b639d28123)。供应商版本、改动清单及对应 USD 文件。
15. [Robotiq｜2F-85 的包定义](https://huggingface.co/datasets/Robotiq-Official/simready-assets/blob/3c296ea93075d743e8ef9a0324d374b639d28123/Robotiq_2F_85/com.nvidia.simready.packaging.json)。包 ID、许可、元数据清单与哈希。
16. [Robotiq｜2F-85 的静态验证结果](https://huggingface.co/datasets/Robotiq-Official/simready-assets/blob/3c296ea93075d743e8ef9a0324d374b639d28123/Robotiq_2F_85/.metadata/Robotiq_2F_85_validation.json)。Robot-Gripper 版本和 Feature 汇总状态。
17. [Robotiq｜2F-85 的运行时测试结果](https://huggingface.co/datasets/Robotiq-Official/simready-assets/blob/3c296ea93075d743e8ef9a0324d374b639d28123/Robotiq_2F_85/.metadata/Robotiq_2F_85_benchmark.json)。逐项引擎、版本、载荷、观测量、跳过与失败记录。
18. [NVIDIA｜Make a SimReady Asset](https://docs.omniverse.nvidia.com/simready/latest/make-a-simready-asset.html)。机器人与设施设备的制作、验证和适配流程。
19. [NVIDIA｜5 Steps to Create SimReady Assets for Robotics with Frontier AI Models](https://developer.nvidia.com/blog/5-steps-to-create-simready-assets-for-robotics-with-frontier-ai-models/)。ABB YuMi 制作示范、输入假设、四次仿真抓放。
20. [Creative Commons｜Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)。署名、修改说明及许可链接要求。
21. [NVIDIA｜Developing an AI Factory Digital Twin with an Agent-Assisted Workflow](https://developer.nvidia.com/blog/developing-an-ai-factory-digital-twin-with-an-agent-assisted-workflow/)。固定供电预算下的设计问题、数据与求解器分工。
22. [SimReady Foundation｜PyPI Packages](https://nvidia.github.io/simready-foundation/latest/guides/foundation_pypi.html)。规则包与 Profile 静态验证命令。
23. [SimReady Foundation｜Reading Evaluate Reports](https://nvidia.github.io/simready-foundation/latest/guides/evaluate/reading-reports.html)。按测试与运行时解释状态和观测量。
