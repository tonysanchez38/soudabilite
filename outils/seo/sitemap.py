# Régénère sitemap.xml : pages principales avec leurs équivalents FR / EN,
# puis une entrée par fiche nuance (outils/fiches_nuances/nuances.json).
# Usage : python3 outils/seo/sitemap.py AAAA-MM-JJ
import json, sys
B = "https://soudabilite.com"
DATE = sys.argv[1]
PAIRES = [("/", "/en/", 1.0), ("/analyse-thermique-metallurgique.html", "/en/weldability-calculator.html", 0.9),
          ("/diagramme-schaeffler-en-ligne.html", "/en/schaeffler-diagram-calculator.html", 0.8),
          ("/calcul-energie-soudage.html", "/en/welding-heat-input-calculation.html", 0.8),
          ("/calcul-prechauffage-soudage.html", "/welding-preheat-calculation.html", 0.8),
          ("/bibliotheque-materiaux.html", "/en/materials-library.html", 0.7)]
SEULES = [("/guide-metallurgique.html", 0.8), ("/reglementation-dmos.html", 0.7), ("/nuances/", 0.7)]

def url(loc, prio, alt=None):
    x = f"  <url>\n    <loc>{B}{loc}</loc>\n"
    if alt:
        fr, en = alt
        x += (f'    <xhtml:link rel="alternate" hreflang="fr" href="{B}{fr}" />\n'
              f'    <xhtml:link rel="alternate" hreflang="en" href="{B}{en}" />\n'
              f'    <xhtml:link rel="alternate" hreflang="x-default" href="{B}{fr}" />\n')
    return x + f"    <lastmod>{DATE}</lastmod>\n    <priority>{prio:.1f}</priority>\n  </url>\n"

out = ['<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n']
for fr, en, p in PAIRES:
    out += [url(fr, p, (fr, en)), url(en, round(p - 0.1, 1), (fr, en))]
out += [url(l, p) for l, p in SEULES]
out += [url(f"/nuances/{n['slug']}.html", 0.6) for n in json.load(open("outils/fiches_nuances/nuances.json"))]
out.append("</urlset>\n")
open("sitemap.xml", "w").write("".join(out))
print(sum(x.count("<loc>") for x in out), "URL")
