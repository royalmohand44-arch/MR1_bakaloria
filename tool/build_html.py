"""بناء نسخة HTML مستقلة (بصور مضمّنة Base64) من بيانات المشروع."""
import base64
import html
import mimetypes
import os


def _esc(text: str) -> str:
    return html.escape(str(text), quote=False)


def _data_uri(path: str) -> str:
    mime = mimetypes.guess_type(path)[0] or "image/jpeg"
    with open(path, "rb") as f:
        return f"data:{mime};base64," + base64.b64encode(f.read()).decode()


def _table(head, rows, caption=None, total_row=False):
    out = []
    if caption:
        out.append(f'<div class="caption">{_esc(caption)}</div>')
    out.append('<table>')
    out.append('<thead><tr>' + ''.join(f'<th>{_esc(h)}</th>' for h in head) + '</tr></thead><tbody>')
    for i, row in enumerate(rows):
        cls = ' class="total"' if total_row and i == len(rows) - 1 else ''
        out.append(f'<tr{cls}>' + ''.join(f'<td>{_esc(c)}</td>' for c in row) + '</tr>')
    out.append('</tbody></table>')
    return '\n'.join(out)


def _list_block(items, ordered=False):
    tag = 'ol' if ordered else 'ul'
    return f'<{tag}>' + ''.join(f'<li>{_esc(i)}</li>' for i in items) + f'</{tag}>'


def _render_block(block, charts, chart_files):
    t = block.get("type")
    if t == "p":
        return f'<p>{_esc(block["text"])}</p>'
    if t == "sub":
        return f'<h3>{_esc(block["title"])}</h3>'
    if t == "quote":
        return f'<blockquote>{_esc(block["text"])}</blockquote>'
    if t == "bullets":
        return _list_block(block["items"])
    if t == "numbered":
        cls = ' class="compact"' if block.get("compact") else ''
        return f'<div{cls}>' + _list_block(block["items"], ordered=True) + '</div>'
    if t == "table":
        return _table(block["head"], block["rows"], block.get("caption"),
                      total_row=block.get("caption", "").find("توزيع") >= 0)
    if t == "image":
        src = _data_uri(block["src"])
        return (f'<figure><img src="{src}" alt="{_esc(block.get("caption", ""))}">'
                f'<figcaption>{_esc(block.get("caption", ""))}</figcaption></figure>')
    if t == "chart":
        spec = charts[block["ref"]]
        src = _data_uri(chart_files[block["ref"]])
        return (f'<figure class="chart"><img src="{src}" alt="{_esc(spec["title"])}">'
                f'<figcaption>{_esc(spec["title"])}</figcaption></figure>')
    if t == "box":
        return f'<div class="box"><strong>{_esc(block["title"])}:</strong> {_esc(block["text"])}</div>'
    if t == "checklist":
        items = ''.join(f'<li>☐ {_esc(i)}</li>' for i in block["items"])
        return f'<ul class="checklist">{items}</ul>'
    if t == "refs":
        return '<ol class="refs">' + ''.join(f'<li>{_esc(i)}</li>' for i in block["items"]) + '</ol>'
    return ''


CSS = """
:root { --ink:#1d2b33; --accent:#1F6F8B; --accent2:#E07A5F; --paper:#fdfdfb; --line:#d9e2e7; }
* { box-sizing:border-box; }
html { scroll-behavior:smooth; }
body { margin:0; background:#eef2f4; color:var(--ink); font-family:'Tajawal','Segoe UI',Tahoma,Arial,sans-serif;
  font-size:16.5px; line-height:1.9; }
.page { max-width:860px; margin:28px auto; background:var(--paper); padding:56px 64px 48px;
  box-shadow:0 6px 28px rgba(29,43,51,.13); border-radius:6px; }
.cover { text-align:center; border-bottom:3px double var(--accent); padding-bottom:30px; margin-bottom:28px; }
.cover .kicker { color:var(--accent); letter-spacing:.5px; font-weight:700; margin:0 0 8px; }
.cover h1 { font-size:29px; line-height:1.55; margin:6px 0 10px; }
.cover .tagline { color:#55676f; margin:0 0 18px; }
.cover img { width:100%; border-radius:8px; margin:10px 0 18px; }
.meta-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px 26px; text-align:right; margin:18px 0 6px; }
.meta-grid div { padding:8px 12px; background:#f2f7f9; border-radius:6px; border:1px solid var(--line); }
.meta-grid b { color:var(--accent); }
.notice { font-size:13.5px; color:#8a6d3b; background:#fdf6e3; border:1px solid #ead9a6; padding:10px 14px;
  border-radius:6px; margin-top:16px; line-height:1.8; }
h2 { color:var(--accent); font-size:22.5px; border-right:5px solid var(--accent2); padding-right:14px;
  margin:38px 0 12px; page-break-after:avoid; }
h3 { color:#2c4a57; font-size:18px; margin:24px 0 8px; page-break-after:avoid; }
p { margin:10px 0; text-align:justify; }
blockquote { margin:16px 22px; padding:12px 18px; background:#f2f7f9; border-right:4px solid var(--accent);
  font-weight:700; border-radius:4px; }
ul,ol { margin:10px 26px 14px 0; padding:0; }
li { margin:7px 0; }
ol.compact li { margin:3px 0; }
table { width:100%; border-collapse:collapse; margin:14px 0 8px; font-size:15px; page-break-inside:avoid; }
.caption { font-weight:700; color:#2c4a57; margin:18px 0 2px; font-size:15px; }
th { background:var(--accent); color:#fff; padding:9px 12px; font-weight:700; }
td { border:1px solid var(--line); padding:8px 12px; text-align:center; }
tbody tr:nth-child(even) { background:#f4f8fa; }
tr.total td { font-weight:700; background:#e8f0f3; }
figure { margin:20px 0; text-align:center; page-break-inside:avoid; }
figure img { max-width:92%; border-radius:8px; border:1px solid var(--line); }
figure.chart img { max-width:84%; }
figcaption { font-size:13.5px; color:#55676f; margin-top:8px; }
.box { background:#fdf6e3; border:1px solid #ead9a6; border-right:5px solid var(--accent2); padding:14px 18px;
  border-radius:6px; margin:20px 0; }
ul.checklist { list-style:none; margin-right:6px; }
ul.checklist li { margin:9px 0; padding:7px 12px; background:#f2f7f9; border-radius:5px; border:1px solid var(--line); }
ol.refs li { margin:9px 0; font-size:15px; }
.toc { background:#f2f7f9; border:1px solid var(--line); border-radius:8px; padding:18px 26px; margin:24px 0; }
.toc h2 { border:none; padding:0; margin:0 0 8px; font-size:20px; }
.toc ol { margin:0; }
.toc a { color:var(--ink); text-decoration:none; }
.toc a:hover { color:var(--accent); text-decoration:underline; }
.footer-note { margin-top:42px; padding-top:14px; border-top:1px solid var(--line); font-size:13px; color:#7a8b93;
  text-align:center; }
@media print {
  body { background:#fff; font-size:12.5pt; }
  .page { max-width:none; margin:0; box-shadow:none; padding:0; }
  h2 { page-break-before:always; }
  .cover h2, .toc h2 { page-break-before:avoid; }
  .toc, .box, table, figure, blockquote { page-break-inside:avoid; }
}
"""


def build(data: dict, chart_files: dict, out_html: str, assets_root: str = "."):
    meta = data["meta"]
    charts = {c["id"]: c for c in data["charts"]}
    parts = ['<!DOCTYPE html>', '<html dir="rtl" lang="ar"><head><meta charset="utf-8">',
             '<meta name="viewport" content="width=device-width, initial-scale=1">',
             f'<title>{_esc(meta["title"])}</title>',
             '<link rel="preconnect" href="https://fonts.googleapis.com">',
             '<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&family=Cairo:wght@600;700&display=swap" rel="stylesheet">',
             f'<style>{CSS}</style></head><body><div class="page">']

    # الغلاف
    parts.append('<section class="cover">')
    parts.append(f'<p class="kicker">{_esc(meta["system"])} — {_esc(meta["year"])}</p>')
    parts.append(f'<h1>{_esc(meta["title"])}</h1>')
    parts.append(f'<p class="tagline">{_esc(meta["tagline"])}</p>')
    cover_img = os.path.join(assets_root, "assets/images/cover.jpg")
    if os.path.exists(cover_img):
        parts.append(f'<img src="{_data_uri(cover_img)}" alt="غلاف">')
    parts.append('<div class="meta-grid">')
    students = "، ".join(meta["students"])
    for label, value in [
        ("المادة", meta["subject"]), ("الصف", meta["grade"]),
        ("المدرسة", meta["school"]), ("المعلم المشرف", meta["supervisor"]),
        ("فريق البحث", students), ("الفترة", meta["date"]),
    ]:
        parts.append(f'<div><b>{_esc(label)}:</b> {_esc(value)}</div>')
    parts.append('</div>')
    parts.append(f'<div class="notice">📌 {_esc(meta["note"])}</div>')
    parts.append('</section>')

    # المحتويات
    parts.append('<nav class="toc"><h2>المحتويات</h2><ol>')
    for i, sec in enumerate(data["sections"], 1):
        parts.append(f'<li><a href="#{sec["id"]}">{_esc(sec["title"])}</a></li>')
    parts.append('</ol></nav>')

    # الأقسام
    for sec in data["sections"]:
        parts.append(f'<h2 id="{sec["id"]}">{_esc(sec["title"])}</h2>')
        for block in sec["blocks"]:
            parts.append(_render_block(block, charts, chart_files))

    parts.append('<div class="footer-note">المشروع البحثي – نظام البكالوريا المصرية '
                 f'{_esc(meta["year"])} — {_esc(meta["school"])}</div>')
    parts.append('</div></body></html>')

    os.makedirs(os.path.dirname(out_html) or ".", exist_ok=True)
    with open(out_html, "w", encoding="utf-8") as f:
        f.write("\n".join(parts))
    return out_html
