# Logo PNG (senza sfondo) -> SVG vettoriale che tiene le sfumature.
#  1. base: tracciato a colori di vtracer (ritratto, scritte, quadratini);
#  2. sopra: ogni pezzo blu del nastro (e il blu di "Code") diventa UNA forma con una sfumatura SVG
#     vera, i cui colori sono letti dall'originale lungo la direzione in cui cambia il colore.
# Uso: py -3.13 vettoriale.py <cartella>   (vtracer va in crash con Python 3.14)
import sys, os, re, vtracer
import numpy as np
from scipy import ndimage
from PIL import Image, ImageFilter

cartella = sys.argv[1]
LATO = 2400       # si traccia a questa misura: curve più morbide
TAPPE = 9         # quante tappe di colore per ogni sfumatura
SOGLIA_PIEGA = 90 # percentile dei salti di luminosità che conta come piega

def traccia(png, **opz):
    out = png[:-4] + ".svg"
    vtracer.convert_image_to_svg_py(png, out, **opz)
    t = open(out, encoding="utf-8").read(); os.remove(out)
    return t

def corpo(svg):
    return re.sub(r"^.*?<svg[^>]*>|</svg>\s*$", "", svg, flags=re.S).strip()

def base(im, tmp, colori=64):
    alfa = im.getchannel("A").point(lambda v: 255 if v > 127 else 0)
    rgb = im.convert("RGB").filter(ImageFilter.MedianFilter(5))
    q = rgb.quantize(colors=colori, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB")
    q = q.filter(ImageFilter.ModeFilter(5)).convert("RGBA"); q.putalpha(alfa)
    q.save(tmp)
    return corpo(traccia(tmp, colormode="color", hierarchical="stacked", mode="spline",
                         filter_speckle=12, color_precision=8, layer_difference=6, corner_threshold=70,
                         length_threshold=6.0, max_iterations=10, splice_threshold=45, path_precision=1))

def esadecimale(c):
    return "#%02x%02x%02x" % tuple(int(round(min(255, max(0, v)))) for v in c)

def sfumature(im, tmp):
    a = np.asarray(im).astype(np.float32)
    rgb, alfa = a[..., :3] / 255, a[..., 3] > 127
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    blu = alfa & (sat > 0.55) & (mx > 0.33) & (b >= g) & (b > r + 0.15)    # i blu vivi del nastro e di "Code"
    blu = ndimage.binary_opening(blu, iterations=2)
    # il nastro si divide nelle sue pieghe: dove la luminosità cambia di colpo c'è una piega.
    # Ogni pezzo tra due pieghe avrà UNA sfumatura morbida, come nell'originale.
    lum_img = ndimage.gaussian_filter(rgb @ np.array([0.3, 0.59, 0.11], dtype=np.float32), 3)
    salto = np.hypot(ndimage.sobel(lum_img, 0), ndimage.sobel(lum_img, 1))
    pieghe = blu & (salto > np.percentile(salto[blu], SOGLIA_PIEGA))
    pieghe = ndimage.binary_dilation(ndimage.binary_opening(pieghe), iterations=2)
    sub, ns = ndimage.label(ndimage.binary_opening(blu & ~pieghe, iterations=2))
    pezzi = [sub == j for j in range(1, ns + 1) if (sub == j).sum() >= 2500]
    contorno = ndimage.binary_dilation(blu, iterations=2)
    defs, forme = [], []
    ys, xs = np.mgrid[0:blu.shape[0], 0:blu.shape[1]]
    for i, m in enumerate(pezzi, 1):
        px, py, col = xs[m].astype(np.float64), ys[m].astype(np.float64), a[..., :3][m].astype(np.float64)
        # direzione in cui il colore cambia di più: regressione lineare della luminosità su x,y
        lum = col @ [0.3, 0.59, 0.11]
        A = np.c_[px - px.mean(), py - py.mean()]
        d = np.linalg.lstsq(A, lum - lum.mean(), rcond=None)[0]
        if np.hypot(*d) < 1e-3: d = np.array([1.0, 0.0])
        d /= np.hypot(*d)
        t = A @ d
        t0, t1 = np.percentile(t, 1), np.percentile(t, 99)
        tappe = []
        for k in range(TAPPE):
            c = t0 + (t1 - t0) * k / (TAPPE - 1)
            vicino = np.abs(t - c) < (t1 - t0) / (TAPPE - 1) * 0.6
            if vicino.sum() > 20:
                tappe.append((k / (TAPPE - 1), esadecimale(np.median(col[vicino], axis=0))))
        cx, cy = px.mean(), py.mean()
        x1, y1, x2, y2 = cx + d[0] * t0, cy + d[1] * t0, cx + d[0] * t1, cy + d[1] * t1
        defs.append(f'<linearGradient id="s{i}" gradientUnits="userSpaceOnUse" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}">'
                    + "".join(f'<stop offset="{o:.3f}" stop-color="{c}"/>' for o, c in tappe) + "</linearGradient>")
        # forma: il pezzo allargato di 2 px (copre le giunture con la base), dentro la sagoma del logo
        f = ndimage.binary_dilation(m, iterations=7) & contorno & alfa   # copre la riga della piega
        Image.fromarray(np.where(f, 0, 255).astype(np.uint8)).save(tmp)
        svg = traccia(tmp, colormode="binary", mode="spline", filter_speckle=8, corner_threshold=70,
                      length_threshold=6.0, splice_threshold=45, path_precision=1)
        percorsi = re.findall(r"<path[^>]*/>", svg)
        percorsi = [re.sub(r'fill="[^"]*"', f'fill="url(#s{i})"', p) for p in percorsi]
        forme.append("".join(percorsi))
    return "<defs>" + "".join(defs) + "</defs>" + "".join(forme), len(forme)

for nome in ("icona-1024", "logo-esteso"):
    im = Image.open(os.path.join(cartella, nome + ".png")).convert("RGBA")
    k = LATO / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    tmp = os.path.join(cartella, "_tmp.png")
    sotto = base(im, tmp)
    sopra, quante = sfumature(im, tmp)
    os.remove(tmp)
    w, h = im.size
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
           f"{sotto}{sopra}</svg>")
    out = os.path.join(cartella, nome + ".svg")
    open(out, "w", encoding="utf-8").write(svg)
    print(nome, os.path.getsize(out) // 1024, "KB,", quante, "sfumature")
