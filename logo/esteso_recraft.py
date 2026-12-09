# Logo esteso: quello di Recraft, ma con il marchio di destra (senza sfumature) sostituito dal marchio
# di sinistra (con le sfumature), alla stessa altezza e posizione.
# Le scritte di Recraft non si usano più: le rifà scritte.py (Montserrat). Uso: python esteso_recraft.py <svg di recraft> <svg di uscita>
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scritte   # scritte, barretta e quadratini rifatti in vettoriale pulito

src, out = sys.argv[1], sys.argv[2]
t = open(src, encoding="utf-8").read()

def riquadro(e):
    d = re.search(r'\sd="([^"]*)"', e).group(1)
    n = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?(?:e-?\d+)?", d)]
    return min(n[0::2]), min(n[1::2]), max(n[0::2]), max(n[1::2])

info = [(e, riquadro(e)) for e in re.findall(r"<path\b[^>]*/>", t)]
TAGLIO = 605                                     # fine del marchio di sinistra (da da_recraft.py)
# la barretta verticale tra marchio e scritte: alta e stretta
barra = max((b for _, b in info if b[0] > TAGLIO and b[2] - b[0] < 20), key=lambda b: b[3] - b[1])
sx = [(e, b) for e, b in info if b[2] <= TAGLIO]
dx = [(e, b) for e, b in info if b[0] > TAGLIO and b[2] < barra[0]]
resto = [(e, b) for e, b in info if b[0] >= barra[0]]
# Recraft ha perso le virgolette del sottotitolo lasciandone una sola (‘ANTONIO): via il segnetto spaiato
riga = min(b[1] for _, b in resto if b[3] - b[1] < 40 and b[1] > 400)
resto = [(e, b) for e, b in resto if not (b[1] >= riga - 3 and b[2] - b[0] < 8 and b[3] - b[1] < 14)]

def box(g): return (min(b[0] for _, b in g), min(b[1] for _, b in g), max(b[2] for _, b in g), max(b[3] for _, b in g))
a, d = box(sx), box(dx)
k = (d[3] - d[1]) / (a[3] - a[1])
tx, ty = d[0] - a[0] * k, d[1] - a[1] * k
grad = "".join(re.findall(r"<linearGradient\b.*?</linearGradient>", t, re.S))
w, h = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', t).groups()
x0 = d[0] - 10; x1 = max(b[2] for _, b in resto) + 10
y0 = min(d[1], min(b[1] for _, b in resto)) - 10; y1 = max(d[3], max(b[3] for _, b in resto)) + 10
def logo(navy):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}">'
            f"<defs>{grad}</defs>"
            f'<g transform="translate({tx:.2f},{ty:.2f}) scale({k:.5f})">' + "".join(e for e, _ in sx) + "</g>"
            + scritte.tutto(navy) + "</svg>")
open(out, "w", encoding="utf-8").write(logo("#012047"))
open(out.replace(".svg", "-scuro.svg"), "w", encoding="utf-8").write(logo("#E9EEF6"))   # per i temi scuri
print(f"marchio sinistro {len(sx)} percorsi, destro tolto {len(dx)}, scritte {len(resto)}, scala {k:.3f}")
