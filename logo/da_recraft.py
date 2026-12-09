# Dall'SVG di Recraft (i due loghi affiancati) tiene il marchio di sinistra, quello con le sfumature,
# e ne fa logo\icona.svg con il riquadro stretto attorno.
# Uso: python -I da_recraft.py <svg di recraft> <svg di uscita>
import re, sys

src, out = sys.argv[1], sys.argv[2]
t = open(src, encoding="utf-8").read()
if re.search(r"[a-ln-z]", "".join(re.findall(r'\sd="([^"]*)"', t)).replace("e-", "")):
    sys.exit("ci sono comandi relativi nei percorsi: il calcolo dei riquadri non vale")

def riquadro(d):
    n = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?(?:e-?\d+)?", d)]
    xs, ys = n[0::2], n[1::2]
    return min(xs), min(ys), max(xs), max(ys)

elementi = re.findall(r"<path\b[^>]*/>", t)
info = [(e, riquadro(re.search(r'\sd="([^"]*)"', e).group(1))) for e in elementi]
# il vuoto tra i due marchi: la x più piccola da cui nessun percorso attraversa
fini = sorted(b[2] for _, b in info)
inizi = sorted(b[0] for _, b in info)
taglio = None
for x in range(300, 1200):
    if not any(b[0] < x < b[2] for _, b in info) and any(b[2] <= x for _, b in info):
        taglio = x; break
sinistra = [(e, b) for e, b in info if b[2] <= taglio]
x0 = min(b[0] for _, b in sinistra); y0 = min(b[1] for _, b in sinistra)
x1 = max(b[2] for _, b in sinistra); y1 = max(b[3] for _, b in sinistra)
lato = max(x1 - x0, y1 - y0) * 1.02            # quadrato, per l'icona
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
defs = re.search(r"<defs>.*?</defs>", t, re.S)
grad = "".join(re.findall(r"<(?:linear|radial)Gradient\b.*?</(?:linear|radial)Gradient>", t, re.S))
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx - lato / 2:.1f} {cy - lato / 2:.1f} {lato:.1f} {lato:.1f}">'
       f"<defs>{grad}</defs>" + "".join(e for e, _ in sinistra) + "</svg>")
open(out, "w", encoding="utf-8").write(svg)
print(f"taglio a x={taglio}, tenuti {len(sinistra)} percorsi su {len(info)}, riquadro {x0:.0f},{y0:.0f}-{x1:.0f},{y1:.0f}")
