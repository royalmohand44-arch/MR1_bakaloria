"""بناء نسخة PDF من بيانات المشروع باستخدام ReportLab مع دعم العربية (تشكيل + BIDI).

الآلية: يُشكَّل النص أولًا، ثم يُقسَّم إلى أسطر يدويًا بقياس عرض الكلمات،
وبعد ذلك يُعكس كل سطر على حدة (BIDI) — وهو الأسلوب الصحيح لتفادي عكس
ترتيب الأسطر متعددة الأسطر.
"""
import os
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.platypus import (BaseDocTemplate, Frame, Image as RLImage,
                                KeepTogether, PageBreak, PageTemplate,
                                Paragraph, Spacer, Table, TableStyle)

from arabic_utils import ar, shape, visual

ACCENT = colors.HexColor("#1F6F8B")
ACCENT2 = colors.HexColor("#E07A5F")
INK = colors.HexColor("#1d2b33")
LINE = colors.HexColor("#d9e2e7")
BG_SOFT = colors.HexColor("#f2f7f9")
BG_WARN = colors.HexColor("#fdf6e3")
WARN_LINE = colors.HexColor("#ead9a6")

PAGE_W, PAGE_H = A4
MARGIN_X = 2 * cm
MARGIN_TOP = 2.6 * cm
MARGIN_BOT = 2 * cm
CONTENT_W = PAGE_W - 2 * MARGIN_X


def register_fonts(fonts_dir: str):
    pdfmetrics.registerFont(TTFont("Amiri", os.path.join(fonts_dir, "Amiri-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Amiri-Bold", os.path.join(fonts_dir, "Amiri-Bold.ttf")))
    import matplotlib
    sym = os.path.join(os.path.dirname(matplotlib.__file__), "fonts", "ttf", "DejaVuSans.ttf")
    if os.path.exists(sym):
        pdfmetrics.registerFont(TTFont("Sym", sym))
    else:  # pragma: no cover
        pdfmetrics.registerFont(TTFont("Sym", os.path.join(fonts_dir, "Amiri-Regular.ttf")))


# ---------------------------------------------------------------- أنماط
def _styles():
    return {
        "body": ParagraphStyle("body", fontName="Amiri", fontSize=11.3, leading=19,
                               alignment=TA_JUSTIFY, textColor=INK, spaceAfter=7),
        "h1": ParagraphStyle("h1", fontName="Amiri-Bold", fontSize=17, leading=26,
                             textColor=ACCENT, alignment=TA_RIGHT, spaceBefore=16, spaceAfter=8,
                             keepWithNext=1),
        "h2": ParagraphStyle("h2", fontName="Amiri-Bold", fontSize=13, leading=21,
                             textColor=colors.HexColor("#2c4a57"), alignment=TA_RIGHT,
                             spaceBefore=12, spaceAfter=4, keepWithNext=1),
        "caption": ParagraphStyle("caption", fontName="Amiri", fontSize=9.3, leading=15,
                                  textColor=colors.HexColor("#55676f"), alignment=TA_CENTER),
        "table_cap": ParagraphStyle("table_cap", fontName="Amiri-Bold", fontSize=9.8, leading=16,
                                    textColor=colors.HexColor("#2c4a57"), alignment=TA_RIGHT,
                                    spaceBefore=8, spaceAfter=2),
        "cell": ParagraphStyle("cell", fontName="Amiri", fontSize=9.6, leading=15,
                               alignment=TA_CENTER, textColor=INK),
        "cell_r": ParagraphStyle("cell_r", fontName="Amiri", fontSize=9.6, leading=15,
                                 alignment=TA_RIGHT, textColor=INK),
        "cell_h": ParagraphStyle("cell_h", fontName="Amiri-Bold", fontSize=9.6, leading=15,
                                 alignment=TA_CENTER, textColor=colors.white),
        "bullet": ParagraphStyle("bullet", fontName="Amiri", fontSize=11.3, leading=18.5,
                                 alignment=TA_RIGHT, textColor=INK),
        "marker": ParagraphStyle("marker", fontName="Sym", fontSize=11, leading=18.5,
                                 alignment=TA_CENTER, textColor=ACCENT2),
        "num": ParagraphStyle("num", fontName="Amiri-Bold", fontSize=11, leading=18.5,
                              alignment=TA_CENTER, textColor=ACCENT),
        "quote": ParagraphStyle("quote", fontName="Amiri-Bold", fontSize=11.5, leading=19,
                                alignment=TA_RIGHT, textColor=colors.HexColor("#2c4a57")),
        "box_title": ParagraphStyle("bt", fontName="Amiri-Bold", fontSize=11, leading=18,
                                    alignment=TA_RIGHT, textColor=colors.HexColor("#8a6d3b")),
        "cover_kicker": ParagraphStyle("ck", fontName="Amiri-Bold", fontSize=13, leading=20,
                                       alignment=TA_CENTER, textColor=ACCENT, spaceAfter=8),
        "cover_title": ParagraphStyle("ct", fontName="Amiri-Bold", fontSize=20, leading=33,
                                      alignment=TA_CENTER, textColor=INK, spaceAfter=8),
        "cover_tag": ParagraphStyle("cT", fontName="Amiri", fontSize=12.5, leading=20,
                                    alignment=TA_CENTER, textColor=colors.HexColor("#55676f"),
                                    spaceAfter=12),
        "meta_l": ParagraphStyle("ml", fontName="Amiri-Bold", fontSize=10, leading=16,
                                 alignment=TA_RIGHT, textColor=ACCENT),
        "meta_v": ParagraphStyle("mv", fontName="Amiri", fontSize=10.5, leading=16,
                                 alignment=TA_RIGHT, textColor=INK),
        "note": ParagraphStyle("note", fontName="Amiri", fontSize=8.6, leading=14,
                               alignment=TA_RIGHT, textColor=colors.HexColor("#8a6d3b")),
        "toc_e": ParagraphStyle("toc_e", fontName="Amiri", fontSize=11.5, leading=22,
                                alignment=TA_RIGHT, textColor=INK),
        "toc_p": ParagraphStyle("toc_p", fontName="Amiri-Bold", fontSize=11.5, leading=22,
                                alignment=TA_CENTER, textColor=ACCENT),
        "footer": ParagraphStyle("ft", fontName="Amiri", fontSize=8, leading=11,
                                 alignment=TA_CENTER, textColor=colors.HexColor("#7a8b93")),
    }


# ------------------------------------------------- الالتفاف اليدوي للنص العربي
def _wrap_words(text, font, size, max_w):
    """تقسيم النص المشكَّل إلى أسطر بقياس عرض الكلمات (المنطق: منطق القراءة)."""
    words = [w for w in shape(str(text)).split(" ") if w]
    if not words:
        return [""]
    space_w = stringWidth(" ", font, size)
    lines, cur, cur_w = [], [], 0.0
    for w in words:
        w_w = stringWidth(w, font, size)
        add = w_w + (space_w if cur else 0.0)
        if cur and cur_w + add > max_w:
            lines.append(" ".join(cur))
            cur, cur_w = [w], w_w
        else:
            cur.append(w)
            cur_w += add
    if cur:
        lines.append(" ".join(cur))
    return lines


def flow_rtl(text, style, width):
    """فقرة عربية ملتفّة يدويًا: كل سطر يُعكس على حدة (BIDI)."""
    if isinstance(text, Paragraph):
        return text
    lines = [visual(line) for line in _wrap_words(text, style.fontName, style.fontSize, width)]
    return Paragraph("<br/>".join(escape(line) for line in lines), style)


class HeadingPara(Paragraph):
    """فقرة عنوان تسجّل رقم الصفحة الذي رُسمت فيه (للفهرس)."""

    def __init__(self, key, text, style, page_map, width):
        super().__init__("<br/>".join(
            escape(visual(line)) for line in _wrap_words(text, style.fontName, style.fontSize, width)), style)
        self._key = key
        self._page_map = page_map

    def drawOn(self, canvas, x, y, _sW=0):
        self._page_map[self._key] = canvas.getPageNumber()
        return super().drawOn(canvas, x, y, _sW)


# ------------------------------------------------------- تدفقات مساعدة
def _img_flowable(path, max_w=None):
    max_w = max_w or CONTENT_W * 0.86
    with PILImage.open(path) as im:
        w, h = im.size
    width = min(max_w, CONTENT_W)
    return RLImage(path, width=width, height=width * h / w)


def _mark_list(items, styles, marker, ordered=False):
    """قائمة يظهر مرسماها (bullet/number) على يمين السطر كما يقتضي الاتجاه العربي."""
    text_w = CONTENT_W - 26
    rows = []
    for i, item in enumerate(items, 1):
        mark = f"{i}." if ordered else marker
        style_m = styles["num"] if ordered else styles["marker"]
        rows.append([flow_rtl(item, styles["bullet"], text_w),
                     Paragraph(ar(mark) if not ordered else mark, style_m)])
    t = Table(rows, colWidths=[CONTENT_W - 20, 20])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return t


def _data_table(head, rows, styles, widths=None):
    n = len(head)
    if widths:
        col_w = [CONTENT_W * w for w in widths]
    else:
        first = 0.38 if n >= 3 else 0.5
        rest = (1 - first) / (n - 1)
        col_w = [CONTENT_W * first] + [CONTENT_W * rest] * (n - 1)
    data = [[flow_rtl(h, styles["cell_h"], col_w[j] - 10) for j, h in enumerate(head)]]
    for row in rows:
        data.append([flow_rtl(c, styles["cell"], col_w[j] - 10) for j, c in enumerate(row)])
    t = Table(data, colWidths=col_w, repeatRows=1)
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), ACCENT),
        ("GRID", (0, 0), (-1, -1), 0.5, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(rows) + 1):
        if i % 2 == 0:
            style.append(("BACKGROUND", (0, i), (-1, i), BG_SOFT))
    style.append(("BACKGROUND", (0, len(rows)), (-1, len(rows)), colors.HexColor("#e8f0f3")))
    t.setStyle(TableStyle(style))
    return t


def _boxed(paragraphs, bg, border):
    t = Table([[paragraphs]], colWidths=[CONTENT_W])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.8, border),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    return t


def _render_block(block, charts, chart_files, styles, page_map):
    t = block.get("type")
    S = styles
    if t == "p":
        return [flow_rtl(block["text"], S["body"], CONTENT_W)]
    if t == "sub":
        return [flow_rtl(block["title"], S["h2"], CONTENT_W)]
    if t == "quote":
        return [_boxed([flow_rtl(block["text"], S["quote"], CONTENT_W - 24)], BG_SOFT, ACCENT)]
    if t == "bullets":
        return [_mark_list(block["items"], S, "•")]
    if t == "numbered":
        return [_mark_list(block["items"], S, None, ordered=True)]
    if t == "table":
        flow = []
        if block.get("caption"):
            flow.append(flow_rtl(block["caption"], S["table_cap"], CONTENT_W))
        tbl = _data_table(block["head"], block["rows"], S, block.get("widths"))
        return [KeepTogether(flow + [tbl])]
    if t == "image":
        cap = flow_rtl(block.get("caption", ""), S["caption"], CONTENT_W)
        return [KeepTogether([_img_flowable(block["src"]), Spacer(1, 5), cap])]
    if t == "chart":
        spec = charts[block["ref"]]
        cap = flow_rtl(spec["title"], S["caption"], CONTENT_W)
        return [KeepTogether([_img_flowable(chart_files[block["ref"]], CONTENT_W * 0.78),
                              Spacer(1, 5), cap])]
    if t == "box":
        inner = [flow_rtl(block["title"], S["box_title"], CONTENT_W - 24),
                 flow_rtl(block["text"], S["body"], CONTENT_W - 24)]
        return [_boxed(inner, BG_WARN, WARN_LINE)]
    if t == "checklist":
        return [_mark_list(block["items"], S, "☐")]
    if t == "refs":
        return [_mark_list(block["items"], S, None, ordered=True)]
    return []


# ---------------------------------------------------------------- بناء
def _header_footer(canvas, doc, header_text):
    canvas.saveState()
    if doc.page > 1:
        canvas.setFont("Amiri", 8)
        canvas.setFillColor(colors.HexColor("#7a8b93"))
        canvas.drawRightString(PAGE_W - MARGIN_X, PAGE_H - 1.45 * cm, ar(header_text))
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.6)
        canvas.line(MARGIN_X, PAGE_H - 1.7 * cm, PAGE_W - MARGIN_X, PAGE_H - 1.7 * cm)
        canvas.setFont("Amiri", 8.5)
        canvas.setFillColor(colors.HexColor("#7a8b93"))
        canvas.drawCentredString(PAGE_W / 2, 1.15 * cm, f"{doc.page}")
    canvas.restoreState()


def build(data, chart_files, out_pdf, fonts_dir, assets_root="."):
    register_fonts(fonts_dir)
    charts = {c["id"]: c for c in data["charts"]}
    meta = data["meta"]
    S = _styles()
    header_text = f"{meta['title']} – {meta['grade']} – {meta['year']}"

    keys = [(sec["id"], sec["title"]) for sec in data["sections"]]

    def make_story(toc_map, rec_map):
        story = []
        # ------- الغلاف -------
        story.append(Spacer(1, 6))
        story.append(flow_rtl(f"{meta['system']} — {meta['year']}", S["cover_kicker"], CONTENT_W))
        story.append(flow_rtl(meta["title"], S["cover_title"], CONTENT_W))
        story.append(flow_rtl(meta["tagline"], S["cover_tag"], CONTENT_W))
        cover_img = os.path.join(assets_root, "assets/images/cover.jpg")
        if os.path.exists(cover_img):
            story.append(_img_flowable(cover_img, CONTENT_W * 0.92))
            story.append(Spacer(1, 10))
        meta_rows = [
            (meta["subject"], "المادة"), (meta["grade"], "الصف"),
            (meta["school"], "المدرسة"), (meta["supervisor"], "المعلم المشرف"),
            ("، ".join(meta["students"]), "فريق البحث"), (meta["date"], "الفترة"),
        ]
        mrows = [[flow_rtl(v, S["meta_v"], CONTENT_W * 0.62 - 16),
                  flow_rtl(l, S["meta_l"], CONTENT_W * 0.38 - 16)] for v, l in meta_rows]
        mt = Table(mrows, colWidths=[CONTENT_W * 0.62, CONTENT_W * 0.38])
        mt.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), BG_SOFT),
            ("GRID", (0, 0), (-1, -1), 0.5, LINE),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ]))
        story.append(mt)
        story.append(Spacer(1, 12))
        story.append(_boxed([flow_rtl("ملاحظة: " + meta["note"], S["note"], CONTENT_W - 24)],
                            BG_WARN, WARN_LINE))
        story.append(PageBreak())

        # ------- المحتويات -------
        story.append(flow_rtl("المحتويات", S["h1"], CONTENT_W))
        toc_rows = []
        for key, title in keys:
            num = toc_map.get(key, "—")
            toc_rows.append([Paragraph(str(num), S["toc_p"]),
                             flow_rtl(title, S["toc_e"], CONTENT_W - 58)])
        tt = Table(toc_rows, colWidths=[50, CONTENT_W - 50])
        tt.setStyle(TableStyle([
            ("LINEBELOW", (0, 0), (-1, -2), 0.4, LINE),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(tt)
        story.append(PageBreak())

        # ------- الأقسام -------
        for sec in data["sections"]:
            story.append(HeadingPara(sec["id"], sec["title"], S["h1"], rec_map, CONTENT_W))
            story.append(Spacer(1, 2))
            for block in sec["blocks"]:
                story.extend(_render_block(block, charts, chart_files, S, rec_map))
        story.append(Spacer(1, 16))
        story.append(_boxed([flow_rtl(f"{meta['system']} – {meta['year']} — {meta['school']}",
                                      S["footer"], CONTENT_W - 24)], BG_SOFT, LINE))
        return story

    os.makedirs(os.path.dirname(out_pdf) or ".", exist_ok=True)
    page_map = {}
    for _pass in range(3):
        recorded = {}
        doc = BaseDocTemplate(out_pdf, pagesize=A4, leftMargin=MARGIN_X, rightMargin=MARGIN_X,
                              topMargin=MARGIN_TOP, bottomMargin=MARGIN_BOT,
                              title=meta["title"], author="، ".join(meta["students"]),
                              subject=meta["system"])
        frame = Frame(MARGIN_X, MARGIN_BOT, CONTENT_W, PAGE_H - MARGIN_TOP - MARGIN_BOT, id="body")
        doc.addPageTemplates([PageTemplate(
            id="main", frames=[frame],
            onPage=lambda c, d: _header_footer(c, d, header_text))])
        doc.build(make_story(page_map, recorded))
        if recorded == page_map:
            break
        page_map = recorded
    return out_pdf
