#!/usr/bin/env python3
"""أداة توليد المشروع البحثي لطلاب البكالوريا المصرية 2026/2027.

تقرأ بيانات المشروع من ملف JSON وتُنتج:
  - نسخة HTML مستقلة (بصور مضمّنة)
  - نسخة PDF بتنسيق عربي كامل (RTL + تشكيل)
  - الرسوم البيانية كصور PNG

الاستخدام:
  python3 tool/generate.py --data data/project.sample.json --out output
"""
import argparse
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tool"))

import build_html
import build_pdf
import charts
import json


def main():
    parser = argparse.ArgumentParser(description="توليد المشروع البحثي (HTML + PDF)")
    parser.add_argument("--data", default=os.path.join(ROOT, "data", "project.sample.json"),
                        help="ملف بيانات المشروع (JSON)")
    parser.add_argument("--out", default=os.path.join(ROOT, "output"),
                        help="مجلد الإخراج")
    parser.add_argument("--formats", default="html,pdf", help="الصيغ المطلوبة: html,pdf")
    args = parser.parse_args()

    with open(args.data, encoding="utf-8") as f:
        data = json.load(f)

    fonts_dir = os.path.join(ROOT, "tool", "fonts")
    os.makedirs(args.out, exist_ok=True)
    chart_dir = os.path.join(args.out, "images")

    print("• توليد الرسوم البيانية ...")
    chart_files = charts.build_all(data.get("charts", []), chart_dir, fonts_dir)
    for cid, path in chart_files.items():
        print(f"  - {cid}: {os.path.relpath(path, ROOT)}")

    formats = {x.strip() for x in args.formats.split(",")}
    if "html" in formats:
        out_html = os.path.join(args.out, "project_report.html")
        build_html.build(data, chart_files, out_html, assets_root=ROOT)
        print(f"• نسخة HTML: {os.path.relpath(out_html, ROOT)}")

    if "pdf" in formats:
        out_pdf = os.path.join(args.out, "project_report.pdf")
        build_pdf.build(data, chart_files, out_pdf, fonts_dir, assets_root=ROOT)
        print(f"• نسخة PDF : {os.path.relpath(out_pdf, ROOT)}")

    print("✔ اكتمل التوليد.")


if __name__ == "__main__":
    main()
