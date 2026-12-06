# Liens de pied de page communs à toutes les pages : chaque page renvoie aux
# outils, guides et fiches. Idempotent (le bloc est remplacé s'il existe).
# Usage : python3 outils/seo/maillage.py
import glob, re

FR = [("/analyse-thermique-metallurgique.html", "Calculateur de soudabilité"),
      ("/diagramme-schaeffler-en-ligne.html", "Diagramme de Schaeffler"),
      ("/calcul-energie-soudage.html", "Énergie de soudage"),
      ("/calcul-prechauffage-soudage.html", "Préchauffage"),
      ("/guide-metallurgique.html", "Guide métallurgique"),
      ("/nuances/", "Fiches nuances"),
      ("/bibliotheque-materiaux.html", "Bibliothèque des matériaux"),
      ("/reglementation-dmos.html", "DMOS et QMOS"),
      ("/en/", "English")]
EN = [("/en/weldability-calculator.html", "Weldability calculator"),
      ("/en/schaeffler-diagram-calculator.html", "Schaeffler diagram"),
      ("/en/welding-heat-input-calculation.html", "Welding heat input"),
      ("/welding-preheat-calculation.html", "Welding preheat"),
      ("/en/materials-library.html", "Materials library"),
      ("/", "Français")]

def bloc(liens, label, lang):
    items = "".join(f'<li><a href="{u}"{" hreflang=" + chr(34) + ("en" if lang == "fr" else "fr") + chr(34) if u in ("/en/", "/") else ""}>{t}</a></li>' for u, t in liens)
    return f'        <nav class="pied__liens" aria-label="{label}" data-pied-liens><ul>{items}</ul></nav>\n'

for p in sorted(glob.glob("*.html") + glob.glob("en/*.html") + glob.glob("nuances/*.html")):
    s = open(p, encoding="utf-8").read()
    if 'http-equiv="refresh"' in s or '<footer class="pied">' not in s:
        continue
    anglais = p.startswith("en/") or p == "welding-preheat-calculation.html"
    b = bloc(EN, "Site map", "en") if anglais else bloc(FR, "Plan du site", "fr")
    s = re.sub(r'        <nav class="pied__liens"[^\n]*\n', "", s)
    s = s.replace('      <div class="conteneur pied__inner">\n', '      <div class="conteneur pied__inner">\n' + b, 1)
    open(p, "w", encoding="utf-8").write(s)
    print("ok", p)
