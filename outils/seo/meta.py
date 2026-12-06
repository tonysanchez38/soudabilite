# Titres et descriptions des pages principales, réglés sur les requêtes
# réelles de la Search Console (90 jours au 06/12/2026). Idempotent.
# Usage : python3 outils/seo/meta.py
import re, html, json

META = {
  "index.html": ("Soudabilité : calculateur gratuit, Schaeffler et préchauffage",
    "Calculateur de soudabilité gratuit : diagramme de Schaeffler, préchauffage, énergie de soudage, choix du métal d'apport et DMOS préliminaire imprimable."),
  "analyse-thermique-metallurgique.html": ("Calculateur de soudabilité : métal d'apport, dilution, DMOS-P",
    "Choisissez vos métaux, le procédé TIG ou électrode : le calculateur place le joint sur le diagramme de Schaeffler, classe 5 apports et prépare un DMOS-P. Gratuit."),
  "calcul-energie-soudage.html": ("Calcul de l'énergie de soudage et de l'apport de chaleur",
    "Formule E = 60 × U × I / V, rendement k par procédé (TIG 0,6, électrode 0,8), apport de chaleur Q en kJ/cm et kJ/mm, exemple chiffré et calculateur gratuit."),
  "calcul-prechauffage-soudage.html": ("Calcul du préchauffage en soudage : température, CE, Séférian",
    "Quelle température de préchauffage avant soudage ? Carbone équivalent, méthodes Séférian et BWRA, exemple sur une bride P355NL1 de 20 mm. Calcul gratuit."),
  "diagramme-schaeffler-en-ligne.html": ("Diagramme de Schaeffler en ligne : calcul de la ferrite",
    "Placez votre joint sur le diagramme de Schaeffler : Cr éq, Ni éq, dilution, % de ferrite et choix du métal d'apport (308L, 309L, 316L). Outil gratuit."),
  "guide-metallurgique.html": ("Guide métallurgique du soudage : inox, acier et ferrite",
    "Zones métallurgiques, dilution, choix du métal d'apport, fissuration à chaud et à froid, préchauffage : le guide du soudage pour BTS, IWS et coordinateurs."),
  "bibliotheque-materiaux.html": ("Bibliothèque des aciers et métaux d'apport pour le soudage",
    "46 métaux de base et 303 métaux d'apport TIG et électrode enrobée : composition chimique, groupe ISO/TR 15608, équivalents Cr et Ni de Schaeffler."),
  "reglementation-dmos.html": ("DMOS, QMOS et qualification du soudeur : la réglementation",
    "Du DMOS-P au DMOS de production : PV QMOS, les cinq voies de qualification (ISO 15607), contenu d'un DMOS (ISO 15609-1), soudeur ISO 9606-1."),
  "en/index.html": ("Free weldability calculator: Schaeffler, preheat, heat input",
    "Free online weldability calculator: Schaeffler diagram with dilution, filler metal ranking, carbon equivalent, heat input and preheat. Based on EN standards."),
  "en/weldability-calculator.html": ("Weldability calculator: Schaeffler, dilution, preheat",
    "Free weldability calculator: Schaeffler diagram with dilution, filler metal ranking, carbon equivalent, heat input and preheat. Based on EN standards."),
  "en/welding-heat-input-calculation.html": ("Welding heat input calculator and formula (kJ/mm, kJ/in)",
    "Heat input formula Q = k × 60 × U × I / v with arc efficiency (GTAW 0.6, SMAW 0.8), worked example, kJ/mm and kJ/in conversion, free calculator."),
  "welding-preheat-calculation.html": ("Welding preheat calculator: temperature for carbon steel",
    "How to calculate the minimum preheat temperature for welding carbon steel: carbon equivalent, Seferian and BWRA methods, worked example, free calculator."),
  "en/schaeffler-diagram-calculator.html": ("Schaeffler diagram calculator online: ferrite and filler metal",
    "Free Schaeffler diagram calculator: chromium and nickel equivalents, dilution, ferrite content and filler metal choice (308L, 309L, 316L), worked example."),
}
MARQUE = " | Soudabilite.com"

for page, (titre, desc) in META.items():
    s = open(page, encoding="utf-8").read()
    complet = titre if len(titre) + len(MARQUE) > 70 else titre + MARQUE
    s = re.sub(r"<title>.*?</title>", f"<title>{html.escape(complet, quote=False)}</title>", s, count=1, flags=re.S)
    s = re.sub(r'(<meta\s+name="description"\s+content=")[^"]*(")', lambda m: m.group(1) + html.escape(desc) + m.group(2), s, count=1)
    s = re.sub(r'(<meta\s+property="og:title"\s+content=")[^"]*(")', lambda m: m.group(1) + html.escape(titre) + m.group(2), s, count=1)
    s = re.sub(r'(<meta\s+property="og:description"\s+content=")[^"]*(")', lambda m: m.group(1) + html.escape(desc) + m.group(2), s, count=1)
    s = re.sub(r'(<meta\s+name="twitter:title"\s+content=")[^"]*(")', lambda m: m.group(1) + html.escape(titre) + m.group(2), s, count=1)
    s = re.sub(r'(<meta\s+name="twitter:description"\s+content=")[^"]*(")', lambda m: m.group(1) + html.escape(desc) + m.group(2), s, count=1)
    open(page, "w", encoding="utf-8").write(s)
    assert "—" not in titre + desc
    print(f"{len(complet):3} {len(desc):3} {page}")
