"""Logo et icônes du site « Auto Moto Tunisie » (voiture.clicvia.com) — logo « K » choisi par Ahmed le 03/12/2026 :
la roue (icône Tabler outline « wheel ») + une pastille dorée avec le moteur (icône Tabler outline « engine » = les pièces).
Icônes Tabler : https://tabler.io/icons, licence MIT (crédit dans a-propos/ et assets/marques/LICENCES.md).
Chemins Tabler mis à plat dans un SVG autonome (viewBox 0 0 64 64, transformations, aucun <svg> imbriqué).
  python tools/icone.py   → assets/logo.svg (tuile bleu nuit), assets/logo-sombre.svg (tuile blanche, mode sombre),
                            assets/icons/*.png, assets/apple-touch-icon.png, favicon.ico
Rendu avec Chrome sans écran."""
import os, subprocess
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI)
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
ROUE = ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", "M3 12h6", "M15 12h6",
        "M13.6 9.4l3.4 -4.8", "M10.4 14.6l-3.4 4.8", "M7 4.6l3.4 4.8", "M13.6 14.6l3.4 4.8"]
MOTEUR = ["M3 10v6", "M12 5v3", "M10 5h4", "M5 13h-2",
          "M6 10h2l2 -2h3.382a1 1 0 0 1 .894 .553l1.448 2.894a1 1 0 0 0 .894 .553h1.382v-2h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2v-2h-3v2"
          "a1 1 0 0 1 -1 1h-3.465a1 1 0 0 1 -.832 -.445l-1.703 -2.555h-2v-6"]
# (fond, trait, or) : K = tuile bleu nuit (fonds clairs), Kd = tuile blanche (mode sombre)
K, KD = ("#121A33", "#fff", "#F2B33D"), ("#fff", "#121A33", "#E0A02A")


def symbole(c):
    fond, trait, ore = c
    roue = "".join(f'<path d="{d}"/>' for d in ROUE)
    mot = "".join(f'<path d="{d}"/>' for d in MOTEUR)
    return (f'<g fill="none" stroke="{trait}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" '
            f'transform="translate(4 4) scale(1.833333)">{roue}</g>'
            f'<circle cx="45" cy="45" r="15.5" fill="{ore}" stroke="{fond}" stroke-width="3"/>'
            f'<g fill="none" stroke="{fond}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" '
            f'transform="translate(34.5 34.5) scale(.875)">{mot}</g>')


def svg(c=K, mode="arrondi"):
    if mode == "arrondi":
        corps = f'<rect width="64" height="64" rx="14" fill="{c[0]}"/>{symbole(c)}'
    elif mode == "carre":  # apple-touch-icon : carré plein (iPhone arrondit lui-même les coins), symbole un peu réduit
        corps = f'<rect width="64" height="64" fill="{c[0]}"/><g transform="translate(32 32) scale(.9) translate(-32 -32)">{symbole(c)}</g>'
    else:  # carré plein, symbole réduit dans la zone sûre (~80 %) des icônes adaptatives Android
        corps = f'<rect width="64" height="64" fill="{c[0]}"/><g transform="translate(32 32) scale(.76) translate(-35.5 -35.5)">{symbole(c)}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{corps}</svg>\n'


def rendre(texte, png, taille=1024):
    html = os.path.splitext(png)[0] + "_r.html"
    open(html, "w", encoding="utf-8", newline="\n").write('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}svg{width:%dpx;height:%dpx;display:block}</style></head><body>%s</body></html>' % (taille, taille, texte))
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000",
                    f"--window-size={taille},{taille}", f"--screenshot={png}", "file:///" + html.replace("\\", "/")],
                   check=True, capture_output=True, timeout=90)
    os.remove(html)
    Image.open(png).convert("RGBA").crop((0, 0, taille, taille)).save(png)


if __name__ == "__main__":
    a = os.path.join(RACINE, "assets"); ic = os.path.join(a, "icons"); os.makedirs(ic, exist_ok=True)
    open(os.path.join(a, "logo.svg"), "w", encoding="utf-8", newline="\n").write(svg(K))
    open(os.path.join(a, "logo-sombre.svg"), "w", encoding="utf-8", newline="\n").write(svg(KD))
    tmp = os.path.join(ICI, "_icone"); os.makedirs(tmp, exist_ok=True)
    open(os.path.join(tmp, "logo.svg"), "w", encoding="utf-8", newline="\n").write(svg(K))
    r, p = os.path.join(tmp, "r.png"), os.path.join(tmp, "p.png")
    q = os.path.join(tmp, "q.png")
    rendre(svg(K), r); rendre(svg(K, "plein"), p); rendre(svg(K, "carre"), q)
    R, P, Q = Image.open(r), Image.open(p), Image.open(q)
    R.resize((192, 192), Image.LANCZOS).save(os.path.join(ic, "icon-192.png"), optimize=True)
    R.resize((512, 512), Image.LANCZOS).save(os.path.join(ic, "icon-512.png"), optimize=True)
    P.resize((512, 512), Image.LANCZOS).save(os.path.join(ic, "icon-maskable-512.png"), optimize=True)
    Q.convert("RGB").resize((180, 180), Image.LANCZOS).save(os.path.join(a, "apple-touch-icon.png"), optimize=True)
    R.resize((64, 64), Image.LANCZOS).save(os.path.join(RACINE, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    R.resize((240, 240), Image.LANCZOS).save(os.path.join(tmp, "apercu.png"))
    print("ok", tmp)
