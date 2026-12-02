# 產生 PWA 圖示：牛皮紙底＋粉黃複寫估價單（藍色橫線）＋紅色圓形核章「頂」
import os
from PIL import Image, ImageDraw, ImageFont

KRAFT, PAPER, BLUE, RED = '#C7A374', '#FFF6CF', '#24306F', '#C2342B'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(out, exist_ok=True)
FONT = None
for f in (r'C:\Windows\Fonts\msjhbd.ttc', r'C:\Windows\Fonts\msjh.ttc'):
    if os.path.exists(f): FONT = f; break


def draw(size, pad):
    s = 4 * size
    im = Image.new('RGB', (s, s), KRAFT)
    d = ImageDraw.Draw(im)
    x0, x1 = pad * s, (1 - pad) * s
    w = x1 - x0
    # 估價單紙
    d.rounded_rectangle([x0, x0 + w * .02, x1, x1], radius=w * .06, fill=PAPER)
    # 表頭粗線與橫線
    d.rectangle([x0 + w * .1, x0 + w * .16, x1 - w * .1, x0 + w * .2], fill=BLUE)
    for i in range(5):
        y = x0 + w * (.34 + i * .13)
        d.line([x0 + w * .1, y, x1 - w * .1, y], fill=BLUE, width=max(2, int(w * .012)))
    # 打孔
    for i in range(3):
        cy = x0 + w * (.3 + i * .25)
        r = w * .03
        d.ellipse([x0 + w * .035 - r, cy - r, x0 + w * .035 + r, cy + r], fill=KRAFT)
    # 紅色核章（旋轉）
    st = Image.new('RGBA', (int(w * .62), int(w * .62)), (0, 0, 0, 0))
    sd = ImageDraw.Draw(st)
    sw = st.size[0]
    sd.ellipse([sw * .04, sw * .04, sw * .96, sw * .96], outline=RED, width=int(sw * .07))
    sd.ellipse([sw * .15, sw * .15, sw * .85, sw * .85], outline=RED, width=int(sw * .025))
    font = ImageFont.truetype(FONT, int(sw * .46)) if FONT else ImageFont.load_default()
    sd.text((sw / 2, sw / 2), '頂', fill=RED, font=font, anchor='mm')
    st = st.rotate(14, resample=Image.BICUBIC)
    im.paste(st, (int(x1 - sw * 1.02), int(x1 - sw * 1.02)), st)
    return im.resize((size, size), Image.LANCZOS)


draw(192, .1).save(os.path.join(out, 'icon-192.png'))
draw(512, .1).save(os.path.join(out, 'icon-512.png'))
draw(512, .2).save(os.path.join(out, 'icon-maskable-512.png'))
print('ok')
