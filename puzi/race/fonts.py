"""Subset the Driftway GP display faces to the glyphs in use. Both are SIL OFL 1.1.

python puzi/race/fonts.py BarlowCondensed_800ExtraBold_Italic.ttf NotoSansCJK-Black.ttc
"""
import base64
import io
import json
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont

here = Path('puzi/race')
text = ''.join(p.read_text() for p in [*here.glob('*.js'), here / 'ui.html'])
text += ''.join(s[0] for s in json.load(open('docs/puzi/streets.json'))['shops'] if s[0])
han = sorted({c for c in text if ord(c) > 0x2000} | set(map(chr, range(32, 127))))


def cut(font, chars):
    o = subset.Options(flavor='woff2', layout_features=['kern', 'tnum'], hinting=False, desubroutinize=True)
    s = subset.Subsetter(o)
    s.populate(text=''.join(chars))
    s.subset(font)
    b = io.BytesIO()
    font.flavor = 'woff2'
    font.save(b)
    return base64.b64encode(b.getvalue()).decode()


latin = cut(TTFont(sys.argv[1]), [*map(chr, range(32, 127)), '·', '–', '−', '×'])
cjk = next(f for f in TTCollection(sys.argv[2]).fonts if f['name'].getDebugName(1).startswith('Noto Sans CJK TC'))
css = ''
for name, style, weight, data in (('GP Display', 'italic', '700 900', latin), ('GP Han', 'normal', '700 900', cut(cjk, han))):
    css += f'@font-face{{font-family:"{name}";font-style:{style};font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{data}) format("woff2")}}\n'
(here / 'fonts.css').write_text(css)
print(len(css), len(han))
