# Ritaglia il logo: a sinistra l'icona dell'app, a destra il logo esteso. Toglie lo sfondo bianco
# partendo dai bordi (il bianco dentro il ritratto resta).
import sys, os
from PIL import Image, ImageDraw, ImageChops, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
W, H = im.size

def senza_sfondo(img, soglia=40):
    img = img.convert("RGBA")
    rgb = img.convert("RGB")
    # maschera: 255 dove il colore è vicino al bianco
    bianco = Image.new("RGB", rgb.size, (255, 255, 255))
    diff = ImageChops.difference(rgb, bianco).convert("L").point(lambda v: 255 if v < soglia else 0)
    # riempie da ogni bordo il bianco collegato con il valore 128 = sfondo
    w, h = diff.size
    for x in range(w):
        for y in (0, h - 1):
            if diff.getpixel((x, y)) == 255: ImageDraw.floodfill(diff, (x, y), 128)
    for y in range(h):
        for x in (0, w - 1):
            if diff.getpixel((x, y)) == 255: ImageDraw.floodfill(diff, (x, y), 128)
    alfa = diff.point(lambda v: 0 if v == 128 else 255)
    img.putalpha(ImageChops.multiply(img.getchannel("A"), alfa))
    # i puntini isolati (rumore della compressione) non contano per il ritaglio
    pulita = img.getchannel("A").filter(ImageFilter.MinFilter(7))
    return img.crop(pulita.getbbox())

def quadrato(img, lato, margine=0.04):
    m = int(lato * margine); dentro = lato - 2 * m
    k = dentro / max(img.size)   # ingrandisce o rimpicciolisce fino a riempire il quadrato
    r = img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS)
    tela = Image.new("RGBA", (lato, lato), (0, 0, 0, 0))
    tela.paste(r, ((lato - r.width) // 2, (lato - r.height) // 2), r)
    return tela

icona = senza_sfondo(im.crop((0, 150, 600, 720)))
esteso = senza_sfondo(im.crop((600, 230, W, 620)))
os.makedirs(out, exist_ok=True)
grande = quadrato(icona, 1024)
grande.save(os.path.join(out, "icona-1024.png"))
grande.save(os.path.join(out, "icona.ico"), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
esteso.save(os.path.join(out, "logo-esteso.png"))
print("icona", icona.size, "esteso", esteso.size)
