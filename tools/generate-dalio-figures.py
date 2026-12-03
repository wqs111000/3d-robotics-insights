"""Original DALIO explanatory figures and a complete Table III redraw.

Run from any directory with Python 3, matplotlib, Noto CJK fonts and Node/sharp.
The first three figures are conceptual diagrams, not measured results. The last
figure plots all 15 author-reported E2E rows for DALIO and FAST-LIO2 from
https://arxiv.org/html/2611.40511v2, Table III (checked 2026-12-03).
No robotics algorithms are run by this script.
"""
from pathlib import Path
import html
import os
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "content/reports/assets"
OUT.mkdir(parents=True, exist_ok=True)
C = dict(paper="#f6f5f0", white="#ffffff", ink="#182c29", green="#257f62",
         blue="#316f9b", orange="#b87533", red="#be554a", muted="#64756d",
         line="#dce4da", pale="#eaf2ec", lightblue="#edf3f7", warm="#fbf1e6")


def txt(x, y, value, size=25, color=None, weight=400, anchor="start"):
    return (f'<text x="{x}" y="{y}" font-size="{size}" '
            f'fill="{color or C["ink"]}" font-weight="{weight}" '
            f'text-anchor="{anchor}">{html.escape(str(value))}</text>')


def lines(x, y, values, size=24, color=None, leading=39):
    return "".join(txt(x, y + leading * i, v, size, color) for i, v in enumerate(values))


def rect(x, y, w, h, fill=None, stroke=None, radius=12):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" '
            f'fill="{fill or C["white"]}" stroke="{stroke or C["line"]}" stroke-width="2"/>')


def path(d, color=None, width=3, dash=None, arrow=False, start=False):
    color = color or C["green"]
    attrs = f' stroke-dasharray="{dash}"' if dash else ""
    if arrow:
        attrs += f' marker-end="url(#a{color[1:]})"'
    if start:
        attrs += f' marker-start="url(#a{color[1:]})"'
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{attrs}/>'


def dot(x, y, r=4, color=None, opacity=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color or C["green"]}" opacity="{opacity}"/>'


def figure(name, title, subtitle, height, body):
    defs = '<defs>' + ''.join(
        f'<marker id="a{color[1:]}" markerWidth="8" markerHeight="8" refX="7" refY="4" '
        f'orient="auto-start-reverse"><path d="M0,1 L7,4 L0,7" fill="none" stroke="{color}" stroke-width="1.6"/></marker>'
        for color in [C["green"], C["blue"], C["orange"], C["red"], C["muted"]]) + '</defs>'
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="{height}" viewBox="0 0 900 {height}" '
         f'role="img" aria-labelledby="title desc"><title id="title">{html.escape(title)}</title>'
         f'<desc id="desc">{html.escape(subtitle)}</desc>{defs}<rect width="900" height="{height}" fill="{C["paper"]}"/>'
         '<g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">'
         + txt(40, 45, "10 / DALIO · 退化感知激光惯性里程计", 20, C["green"], 600)
         + txt(40, 96, title, 33, weight=700)
         + txt(40, 138, subtitle, 24, C["muted"])
         + body + path(f'M40 {height-57} H860', C["line"], 2)
         + txt(40, height-25, "原创机制示意 · 非论文原图或实验结果", 20, C["muted"])
         + '</g></svg>')
    target = OUT / (name + ".svg")
    target.write_text(s, encoding="utf-8")
    subprocess.run([os.environ.get("CODEX_PRIMARY_RUNTIME_NODE", "node"), "-e",
                    'const sharp=require("sharp");sharp(process.argv[1]).png().toFile(process.argv[2]);',
                    str(target), str(target.with_suffix(".png"))], check=True)
    print(f"Generated {name}: 900 x {height}")


# A state update can use a selected prefix; map updates receive whole-scan points.
b = rect(40, 180, 795, 92, C["lightblue"])
b += txt(65, 219, "IMU 预测、点云去畸变与降采样", 29, C["blue"], 650)
b += txt(65, 254, "得到同一参考时刻的扫描点集 P", 23, C["muted"])
b += path("M405 273 V317", arrow=True)
b += path("M835 227 H869 V989 H739", C["blue"], 3, "7 7", arrow=True)
b += txt(568, 302, "保留整帧观测", 22, C["blue"])
b += rect(40, 327, 795, 151)
b += txt(65, 370, "逐批累积几何约束", 29, weight=650)
b += txt(65, 410, "最近邻平面 → 雅可比 → 累积信息矩阵", 25)
b += txt(65, 449, "未满足判据且还有批次：继续追加", 24, C["muted"])
b += path("M405 479 V507 H235 V535", arrow=True)
b += path("M405 507 H665 V535", C["orange"], arrow=True)
b += rect(40, 548, 390, 157, C["pale"], C["green"])
b += txt(65, 591, "已满足约束判据", 28, C["green"], 650)
b += lines(65, 634, ["停止追加批次", "使用选中的配准点"], 25)
b += rect(470, 548, 365, 157, C["warm"], C["orange"])
b += txt(493, 591, "全帧仍存在退化", 28, C["orange"], 650)
b += lines(493, 634, ["处理弱方向的雅可比", "重新建模观测噪声"], 25)
b += path("M235 706 V741 H435 V768", arrow=True)
b += path("M655 706 V741 H435", C["orange"])
b += rect(140, 781, 595, 105, C["pale"])
b += txt(166, 823, "ESKF 状态与协方差更新", 28, C["green"], 650)
b += txt(166, 862, "输出当前位姿；供地图插入时变换点云", 24)
b += path("M435 887 V929", arrow=True)
b += rect(140, 942, 595, 96, C["lightblue"], C["blue"])
b += txt(166, 982, "MultiMap：来自整帧的地图观测", 27, C["blue"], 650)
b += txt(166, 1018, "按体素状态筛选保留，非逐点全部存储", 23)
figure("dalio-computation-flow", "配准按需停止，地图仍接收整帧观测", "退化抑制只在遍历所有批次后仍缺少约束时触发。", 1120, b)


# Geometric illustration: ideal surfaces, not a claim about every real scene.
b = rect(40, 182, 820, 300)
b += txt(65, 224, "长直走廊", 29, C["blue"], 650)
b += path("M80 278 H408 M80 414 H408", C["muted"], 8)
b += rect(222, 326, 43, 38, C["blue"], C["blue"], 6)
for px in [100, 135, 170, 205, 275, 310, 345, 380]:
    b += path(f"M244 345 L{px} 280", C["green"], 1.3)
    b += path(f"M244 345 L{px} 412", C["green"], 1.3)
b += path("M116 309 H369", C["red"], 3, "7 6", arrow=True, start=True)
b += txt(244, 454, "沿走廊轴向位移", 23, C["red"], anchor="middle")
b += lines(465, 277, ["两侧墙提供横向约束。", "沿轴向移动时，", "点到墙面的距离", "可能几乎不变。"], 26, leading=43)
b += rect(40, 512, 820, 309)
b += txt(65, 554, "单一平面", 29, C["blue"], 650)
b += '<path d="M80 706 L249 598 L413 677 L249 781 Z" fill="#e6ece6" stroke="#a0afa3" stroke-width="2"/>'
b += path("M246 693 L361 748", C["red"], 3, "6 5", arrow=True)
b += path("M246 693 L353 622", C["red"], 3, "6 5", arrow=True)
b += path("M246 693 V594", C["green"], 3, arrow=True)
b += path("M191 693 C166 661 212 644 262 655 C306 664 317 689 298 704", C["red"], 3, arrow=True)
b += dot(246, 693, 8, C["blue"])
b += txt(261, 603, "法线", 23, C["green"])
b += lines(465, 604, ["理想无限平面模型：", "面内两个平移方向", "及绕法线的旋转", "缺少几何约束。"], 26, leading=43)
b += rect(40, 851, 820, 130, C["warm"])
b += txt(65, 895, "弱约束取决于局部观测几何", 28, C["orange"], 650)
b += lines(65, 936, ["端墙、拐角和额外物体可能补足约束。", "重复结构引起的错配，也不等同于局部秩亏。"], 23, leading=33)
figure("dalio-geometric-degeneracy", "点的数量，不等于六个方向的信息量", "红色表示理想化弱约束方向；实际结果取决于可见表面。", 1060, b)


b = rect(40, 182, 390, 456, C["pale"])
b += rect(470, 182, 390, 456, C["lightblue"])
b += txt(65, 225, "局部可用单个平面描述", 27, C["green"], 650)
b += txt(495, 225, "局部结构不满足平面判据", 26, C["blue"], 650)
b += rect(85, 264, 300, 270, C["white"], C["green"], 0)
b += path("M99 478 L365 304", C["line"], 3)
for i in range(24):
    x = 102 + i * 11
    y = 477 - i * 7.2 + [0, 3, -3, 2][i % 4]
    b += dot(x, round(y, 2), 4.4, C["green"], .75)
b += path("M228 392 H242 M235 385 V399", C["muted"], 2)
b += dot(234, 390.6, 9, C["orange"])
b += txt(65, 574, "保留代表性原始点 anchor", 25, C["green"], 650)
b += txt(65, 614, "不必对整块平面继续细分", 23, C["muted"])
b += rect(515, 264, 300, 270, C["white"], C["blue"], 0)
b += path("M665 264 V534 M515 399 H815", C["blue"], 2)
b += path("M590 399 V534 M515 466.5 H665 M740 264 V399 M665 331.5 H815", C["blue"], 1.6)
for i in range(19):
    b += dot(539 + i * 13, 332 + [1, -2, 2][i % 3], 4, C["blue"], .72)
for i in range(13):
    b += dot(653 + [1, -2, 2][i % 3], 335 + i * 14, 4, C["blue"], .72)
for x, y in [(565, 333), (695, 333), (760, 330), (651, 419), (654, 489)]:
    b += dot(x, y, 8, C["orange"])
b += txt(495, 574, "递归细分，并保留局部 anchor", 24, C["blue"], 650)
b += txt(495, 614, "资源分配集中在复杂结构", 23, C["muted"])
b += txt(40, 682, "二维剖面示意；实际结构为哈希表 + 八叉树。", 24, C["muted"])
b += dot(57, 725, 7, C["orange"]) + txt(76, 734, "被保留的原始观测点", 23)
b += dot(395, 725, 4, C["green"]) + txt(413, 734, "候选观测点", 23)
b += rect(40, 777, 820, 157, C["warm"], C["orange"])
b += txt(65, 819, "公开模块：停止插点，不等于持续刷新", 28, C["orange"], 650)
b += lines(65, 861, ["平面节点 / 最大深度节点停止后续点插入。", "因此，动态物体移除和旧表面刷新仍需额外机制。"], 25, leading=40)
b += txt(40, 980, "配准用局部几何 ≠ 占据 / 自由空间 / ESDF 地图", 27, C["ink"], 650)
figure("dalio-multimap", "MultiMap：让复杂结构决定存储粒度", "机制示意；论文与公开代码的平面判据差异见正文。", 1070, b)


# Scientific plot: all rows, a declared logarithmic axis, and exact values.
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.ticker import FixedLocator, FixedFormatter, NullLocator
import numpy as np

font = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
boldfont = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
font_manager.fontManager.addfont(font)
font_manager.fontManager.addfont(boldfont)
plt.rcParams.update({"font.family": font_manager.FontProperties(fname=font).get_name(),
                     "svg.fonttype": "path", "axes.unicode_minus": False})
rows = [
    ("hku1", .04, .03), ("hku2", .04, .04), ("hku3", .03, 1.96),
    ("ust1", .65, 3.38), ("ust2", 1.32, 2.93), ("ust3", .04, .03),
    ("m3i1", .04, 1.03), ("m3i2", .45, 3.43), ("m3i3", .05, .03),
    ("dege1", 1.01, 3.13), ("dege2", 1.32, 6.45), ("self1", .06, .11),
    ("self2", .04, 9.51), ("self3", .02, 1.09), ("self4", .03, .27),
]
fig = plt.figure(figsize=(9, 11.5), dpi=100, facecolor=C["paper"])
fig.text(.045, .963, "10 / DALIO · 论文结果重绘", fontsize=14, color=C["green"], weight="bold")
fig.text(.045, .917, "返回起点误差：全部 15 个序列", fontsize=24, color=C["ink"], weight="bold")
fig.text(.045, .883, "Table III · E2E（米）· 越低越好", fontsize=18, color=C["muted"])
ax = fig.add_axes([.155, .19, .505, .605], facecolor=C["paper"])
ax.set_xscale("log")
ax.set_xlim(.015, 11)
ax.set_ylim(14.65, -.65)
ax.set_axisbelow(True)
ax.xaxis.set_major_locator(FixedLocator([.02, .1, 1, 10]))
ax.xaxis.set_major_formatter(FixedFormatter(["0.02", "0.1", "1", "10"]))
ax.xaxis.set_minor_locator(NullLocator())
ax.grid(axis="x", color=C["line"], linewidth=1)
ax.set_yticks(np.arange(len(rows)))
ax.set_yticklabels([x[0] for x in rows], fontsize=18, color=C["ink"])
ax.tick_params(axis="both", which="both", length=0, pad=8)
ax.tick_params(axis="x", labelsize=16)
ax.set_xlabel("对数坐标 · 单位：m", fontsize=17, labelpad=13, color=C["muted"])
for name, spine in ax.spines.items():
    spine.set_visible(False)
for i, (_, d, f) in enumerate(rows):
    if i % 2 == 0:
        ax.axhspan(i-.47, i+.47, color="#eaf0e8", alpha=.60, zorder=0)
    ax.plot([d, f], [i-.105, i+.105], color="#b4bdb7", linewidth=1.8, zorder=2)
    ax.scatter(d, i-.105, s=51, color=C["green"], marker="o", zorder=4)
    ax.scatter(f, i+.105, s=50, facecolor=C["paper"], edgecolor=C["blue"], marker="s", linewidth=1.8, zorder=3)
    y = .19 + .605 * (1 - (i+.65)/15.3)
    fig.text(.765, y, f"{d:.2f}", fontsize=18, color=C["green"], va="center", ha="center")
    fig.text(.91, y, f"{f:.2f}", fontsize=18, color=C["blue"], va="center", ha="center")
ax.scatter([], [], s=51, color=C["green"], label="DALIO")
ax.scatter([], [], s=50, facecolor=C["paper"], edgecolor=C["blue"], marker="s", linewidth=1.8, label="FAST-LIO2")
ax.legend(loc="lower left", bbox_to_anchor=(-.015, 1.025), ncol=2, frameon=False,
          fontsize=17, columnspacing=1.4, handletextpad=.5)
fig.text(.765, .823, "DALIO", fontsize=17, color=C["green"], weight="bold", ha="center")
fig.text(.91, .823, "FAST-LIO2", fontsize=15, color=C["blue"], weight="bold", ha="center")
fig.text(.045, .102, "E2E 只测首尾位置差，不能替代全轨迹 RMSE。", fontsize=16, color=C["ink"])
fig.text(.045, .067, "作者报告数据 · 本站按原表重绘 · 未独立复现", fontsize=14, color=C["muted"])
fig.text(.045, .035, "来源：Zhu et al., DALIO, arXiv:2611.40511v2, Table III", fontsize=12, color=C["muted"])
for ext in ["svg", "png"]:
    fig.savefig(OUT / ("dalio-e2e-comparison." + ext), dpi=100, facecolor=C["paper"])
svg_path = OUT / "dalio-e2e-comparison.svg"
svg_path.write_text("\n".join(line.rstrip() for line in svg_path.read_text().splitlines()) + "\n")
plt.close(fig)
print("Generated dalio-e2e-comparison: 900 x 1150; 15 sequence pairs")
