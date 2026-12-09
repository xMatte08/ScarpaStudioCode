# Mette il logo esteso vettoriale come "letterpress" (il logo grande a editor vuoto):
# temi chiari logo-esteso.svg, temi scuri logo-esteso-scuro.svg (scritte chiare, niente cartoncino).
import sys, os, shutil

logo, media = sys.argv[1], sys.argv[2]
scuro = logo.replace(".svg", "-scuro.svg")
if not os.path.exists(scuro): scuro = logo
for nome, src in (("light", logo), ("hcLight", logo), ("dark", scuro), ("hcDark", scuro)):
    shutil.copyfile(src, os.path.join(media, f"letterpress-{nome}.svg"))
print("letterpress scritti (chiaro e scuro)")
