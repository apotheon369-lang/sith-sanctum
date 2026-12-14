import json, os, re, sys, urllib.request, urllib.parse
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
CATS = {
 "thick": ["Anton","Bebas Neue","Oswald","Archivo Black","Black Ops One","Bungee","Russo One","Alfa Slab One","Teko","Passion One","Titan One","Rubik Mono One"],
 "fancy": ["Great Vibes","Pacifico","Dancing Script","Lobster","Cinzel","Cinzel Decorative","Playfair Display","Abril Fatface","Monoton","Orbitron","Audiowide","Righteous","Satisfy","Sacramento","Parisienne","Allura","Tangerine","UnifrakturMaguntia","Pirata One","Creepster","Nosifer","Metal Mania","Bangers","Press Start 2P","Tilt Neon","Neonderthaw","Megrim","Syncopate","Michroma","Caveat"],
 "mono": ["JetBrains Mono","Fira Code","Source Code Pro","IBM Plex Mono","Roboto Mono","Space Mono","Ubuntu Mono","Inconsolata","Courier Prime","Anonymous Pro","Cousine","Overpass Mono","Red Hat Mono","Martian Mono","Victor Mono","DM Mono","Share Tech Mono","VT323"],
 "sans_serif": ["Inter","Roboto","Open Sans","Lato","Montserrat","Poppins","Raleway","Nunito","Merriweather","Lora","Quicksand","Rubik","Work Sans","Karla","Manrope","DM Sans","Space Grotesk","Outfit","Sora","Exo 2","Rajdhani","Josefin Sans","Comfortaa","Kanit","Barlow","Mulish","PT Serif","Crimson Text","EB Garamond","Libre Baskerville","Bitter","Cormorant Garamond","Spectral","Titillium Web","Saira","Chakra Petch","Electrolize","Quantico","Jura","Zilla Slab"],
}
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60).read()
manifest = []; css = []
for cat, fams in CATS.items():
    for fam in fams:
        txt = None
        for q in (fam + ":wght@400;700", fam):
            try:
                txt = get("https://fonts.googleapis.com/css2?family=" + urllib.parse.quote(q) + "&display=swap").decode(); break
            except Exception as e: pass
        if not txt: print("FAIL", fam); continue
        blocks = re.findall(r"/\* (\S+) \*/\s*@font-face \{(.*?)\}", txt, re.S)
        n = 0
        for sub, body in blocks:
            if sub != "latin": continue
            w = re.search(r"font-weight: (\d+)", body).group(1)
            url = re.search(r"url\((.*?)\)", body).group(1)
            fn = re.sub(r"[^a-z0-9]", "", fam.lower()) + "-" + w + ".woff2"
            path = os.path.join(OUT, fn)
            if not os.path.exists(path):
                open(path, "wb").write(get(url))
            css.append("@font-face{font-family:'%s';font-weight:%s;font-display:swap;src:url(fonts/%s) format('woff2')}" % (fam, w, fn))
            n += 1
        if n: manifest.append({"name": fam, "cat": cat})
        else: print("NOLATIN", fam)
open(os.path.join(OUT, "..", "fonts.css"), "w").write("\n".join(css) + "\n")
open(os.path.join(OUT, "..", "fonts.json"), "w").write(json.dumps(manifest))
print(len(manifest), "families", {c: sum(1 for m in manifest if m["cat"]==c) for c in CATS})
