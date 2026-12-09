# Scritte del logo esteso rifatte in vettoriale pulito: Montserrat (font libero, licenza OFL in font\),
# lettere convertite in percorsi, stessi colori e stesse posizioni del logo di Recraft.
# Restituisce un pezzo di SVG nelle coordinate di recraft-originale.svg.
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "font", "Montserrat-VF.ttf")
_cache = {}

def _font(peso):
    if peso not in _cache:
        _cache[peso] = instancer.instantiateVariableFont(TTFont(FONT), {"wght": peso})
    return _cache[peso]

def _misura(testo, peso):
    f = _font(peso); gs = f.getGlyphSet(); cmap = f.getBestCmap()
    nomi = [cmap[ord(c)] for c in testo]
    return f, gs, nomi

def scritta(testo, peso, colore, x0, x1, alto, base, adatta="spazio"):
    """Scrive `testo` con le maiuscole alte `alto`, linea di base `base`, da x0 a x1 esatti
    adatta="spazio": si allarga la spaziatura fino a riempire la larghezza (sottotitolo spaziato);
    adatta="misura": spaziatura normale, si sceglie la grandezza che riempie la larghezza (titoli)."""
    f, gs, nomi = _misura(testo, peso)
    upm = f["head"].unitsPerEm
    cap = f["OS/2"].sCapHeight
    s = alto / cap
    # larghezza "naturale" e margini dell'inchiostro della prima e dell'ultima lettera
    avanzi = [f["hmtx"][n][0] for n in nomi]
    def inchiostro(n):
        bp = BoundsPen(gs); gs[n].draw(bp); return bp.bounds
    primo, ultimo = inchiostro(nomi[0]), inchiostro(nomi[-1])
    unita = sum(avanzi[:-1]) - (primo[0] if primo else 0) + (ultimo[2] if ultimo else avanzi[-1])
    if adatta == "misura":
        s = (x1 - x0) / unita
        spazio = 0.0
    else:
        spazio = (x1 - x0 - unita * s) / (len(nomi) - 1)
    x = x0 - (primo[0] if primo else 0) * s
    pen = SVGPathPen(gs)
    for n, av in zip(nomi, avanzi):
        gs[n].draw(TransformPen(pen, (s, 0, 0, -s, x, base)))
        x += av * s + spazio
    return f'<path fill="{colore}" d="{pen.getCommands()}"/>'

def quadratino(x0, y0, x1, y1, colore, r=6):
    return f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="{r}" fill="{colore}"/>'

def tutto(NAVY="#012047"):
    """NAVY: colore delle scritte scure e della barretta (per i temi scuri si passa un colore chiaro)."""
    BLU, BIANCO = "#048AF2", "#F9F9F9"
    p = []
    p.append(quadratino(1153, 197, 1167, 520, NAVY, r=3))                      # barretta verticale
    p.append(scritta("Scarpa Studio", 700, NAVY, 1210, 2129, 125, 314, adatta="misura"))
    p.append(scritta("Code", 700, BLU, 1203, 1606, 127, 464, adatta="misura"))
    # i tre quadratini con le figure bianche
    p.append(quadratino(1642, 350, 1745, 462, "#104CAB"))
    p.append(f'<circle cx="{(1642 + 1745) / 2}" cy="{(350 + 462) / 2}" r="35" fill="{BIANCO}"/>')
    p.append(quadratino(1756, 351, 1856, 464, "#C90D13"))
    cx, cy, m = (1756 + 1856) / 2, (351 + 464) / 2, 40
    p.append(f'<path fill="{BIANCO}" d="M{cx},{cy - m} L{cx + m},{cy} L{cx},{cy + m} L{cx - m},{cy} Z"/>')
    p.append(quadratino(1867, 352, 1965, 462, "#179517"))
    cx, cy = (1867 + 1965) / 2, (352 + 462) / 2
    p.append(f'<path fill="{BIANCO}" d="M{cx},{cy - 35} L{cx + 39},{cy + 32} L{cx - 39},{cy + 32} Z"/>')
    p.append(scritta("ISTITUTO SUPERIORE “ANTONIO SCARPA”", 600, NAVY, 1220, 2105, 26, 523))
    return "".join(p)

if __name__ == "__main__":
    print(len(tutto()), "caratteri di SVG")
