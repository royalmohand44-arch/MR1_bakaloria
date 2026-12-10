"""توليد الرسوم البيانية (صور PNG) من بيانات المشروع."""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

PALETTE = ["#1F6F8B", "#E07A5F", "#81B29A", "#F2CC8F", "#3D405B", "#9BC4BC"]


def register_fonts(fonts_dir: str):
    for name in ("Tajawal-Regular.ttf", "Tajawal-Bold.ttf", "Amiri-Regular.ttf", "Amiri-Bold.ttf"):
        path = os.path.join(fonts_dir, name)
        if os.path.exists(path):
            font_manager.fontManager.addfont(path)
    plt.rcParams["font.family"] = "Amiri"
    plt.rcParams["axes.unicode_minus"] = False


def _styled_axes(ax):
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="y", linestyle=":", alpha=0.4)
    ax.set_axisbelow(True)


def make_chart(spec: dict, out_dir: str, fonts_dir: str) -> str:
    """يُنشئ رسمًا بيانيًا من مواصفة واحدة ويعيد مسار ملف PNG.

    ملاحظة: ماتلوتليب الحديث يدعم تشكيل العربية واتجاهها ذاتيًا،
    لذلك تُمرَّر النصوص كما هي دون عكس أو إعادة تشكيل.
    """
    register_fonts(fonts_dir)
    labels = list(spec["labels"])
    values = spec["values"]
    ctype = spec.get("type", "bar")
    out_path = os.path.join(out_dir, f"{spec['id']}.png")

    if ctype == "pie":
        fig, ax = plt.subplots(figsize=(7.2, 4.4), dpi=150)
        wedges, _texts, autotexts = ax.pie(
            values, colors=PALETTE[:len(values)], startangle=90,
            autopct=lambda p: f"{p:.0f}%", pctdistance=0.72,
            wedgeprops={"linewidth": 1.2, "edgecolor": "white"},
        )
        for t in autotexts:
            t.set_color("white")
            t.set_fontsize(10)
            t.set_fontweight("bold")
        ax.legend(wedges, labels, loc="center left", bbox_to_anchor=(-0.28, -0.16),
                  ncol=2, frameon=False, fontsize=9.5)
        ax.set_aspect("equal")
    else:
        fig, ax = plt.subplots(figsize=(7.2, 4.2), dpi=150)
        colors = PALETTE[:len(values)]
        bars = ax.bar(range(len(values)), values, color=colors, width=0.62)
        ax.set_xticks(range(len(values)))
        ax.set_xticklabels(labels, fontsize=9.5)
        ax.bar_label(bars, fmt="%.1f" if any(isinstance(v, float) for v in values) else "%.0f",
                     padding=3, fontsize=9.5, fontweight="bold")
        ax.set_ylim(0, max(values) * 1.18)
        if spec.get("ylabel"):
            ax.text(0, 1.04, spec["ylabel"], transform=ax.transAxes,
                    ha="right", va="bottom", fontsize=10)
        ax.margins(x=0.04)
        _styled_axes(ax)

    fig.tight_layout()
    fig.savefig(out_path, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    return out_path


def build_all(charts: list, out_dir: str, fonts_dir: str) -> dict:
    os.makedirs(out_dir, exist_ok=True)
    return {spec["id"]: make_chart(spec, out_dir, fonts_dir) for spec in charts}
