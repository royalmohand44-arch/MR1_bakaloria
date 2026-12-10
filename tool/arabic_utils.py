"""مساعدات تشكيل النص العربي وترتيبه ثنائي الاتجاه (BIDI) لملفات PDF والرسوم."""
from arabic_reshaper import ArabicReshaper

try:
    from bidi.algorithm import get_display  # python-bidi <= 0.6.x
except Exception:  # pragma: no cover
    import bidi
    get_display = bidi.get_display

_reshaper = ArabicReshaper({
    "support_ligatures": True,
    "delete_harakat": False,
    "delete_tatweel": False,
    "shift_harakat_position": False,
})


def shape(text: str) -> str:
    """تشكيل النص فقط دون عكس الاتجاه."""
    if not text:
        return text
    return _reshaper.reshape(str(text))


def visual(shaped: str) -> str:
    """عكس اتجاه نص مشكَّل مسبقًا (لسطر واحد)."""
    return get_display(shaped)


def ar(text: str) -> str:
    """تشكيل النص وعكس اتجاهه ليُرسم بشكل صحيح في بيئات لا تدعم RTL."""
    if not text:
        return text
    return get_display(_reshaper.reshape(str(text)))


def ar_table(matrix):
    """تشكيل كل خلية في جدول (قوائم أو نصوص)."""
    return [[ar(cell) if not isinstance(cell, (list, tuple)) else
             [ar(x) for x in cell] for cell in row] for row in matrix]
