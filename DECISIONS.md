# Calculateur de Soudabilité - Aide au DMOS

**Auteur** : Tony SANCHEZ - alternant Préparateur Technique / Chiffreur Projets,
EQUANS Process Solutions, Crolles (38). BTS CRCI 2025-2027.

**URL cible** : https://soudabilite.com (OVH → GitHub Pages).

**Statut** : mission de construction. Ce fichier est la mémoire permanente du
projet, à relire au début de chaque séance de travail.

---

## Mission

Application web 100 % client-side (aucun backend, aucun serveur applicatif) d'aide
à la préparation du DMOS (Descriptif de Mode Opératoire de Soudage). Publiée
gratuitement à destination des coordinateurs en soudage IWE/IWT et des étudiants
en soudage/métallurgie (BTS CRCI, licence pro, école d'ingénieur).

L'outil calcule, positionne et propose. Il ne qualifie pas. La QMOS
(EN ISO 15614-1) et l'essai réel tranchent toujours.

## Positionnement métier

Là où Rocd@cier fragmente les outils, où SSAB WeldCalc reste enfermé dans son
catalogue, cet outil intègre en une interface unique :

- Aiguillage automatique acier carbone / inox / hétérogène
- Diagramme de Schaeffler interactif (placement A / B / C / D_mélange / JOINT
  par dilution + sélection des 7 meilleurs apports vers la zone idéale)
- Analyse thermique complète (préchauffe IRSID + CET + méthodes secondaires,
  t8/5 EN 1011-2 avec transition 2D/3D, dureté Yurioka/Düren vs limites
  HV10 par groupe ISO 15608)
- Ferrite Number rigoureux (WRC-1992) affiché à côté du placement Schaeffler
- Export PDF traçable
- Contenu bilingue prévu (structure i18n prête, FR uniquement au Lot 1)

## Décisions actées (16, verrouillées par Tony)

### Fond

1. **Public cible** : étudiants/enseignants + IWE/IWT. Deux modes UI
   (Pédagogique par défaut / Expert). Bascule persistée en localStorage.
2. **Périmètre matériaux** : inox + acier carbone + hétérogène. Aiguillage
   automatique selon les seuils indicatifs :
   - Si A ou B contient Cr ≥ 10.5 % OU Ni ≥ 8 % → branche Schaeffler active
   - Si A ET B sont carbone/faiblement alliés (Cr < 5 %, Ni < 3 %) → branche
     thermique active
   - Si un des deux est inox et l'autre carbone → les deux branches actives
     en parallèle avec verdict croisé
3. **Disclaimer** : encart pied de page permanent + rappel dans la synthèse
   Analyse.
   Formulation figée : *"Aide à la préparation du DMOS. Ne se substitue ni
   à un DMOS qualifié ni à la QMOS (EN ISO 15614-1)."*
4. **Export** : PDF unique dès le MVP (jsPDF côté navigateur, aucun backend).
   *Amendé par la décision #25 : window.print() + @media print, pas de
   dépendance jsPDF.*
5. **Signature PDF** : *"Généré par Tony SANCHEZ"* en pied de page, discret.
   Nom en capitales (convention formelle française).
6. **Persistance** : aucune. Chaque ouverture de page repart de zéro.
   L'utilisateur doit générer le PDF s'il veut archiver. Bandeau visible dans
   l'onglet Analyse : *"Ce calcul n'est pas sauvegardé. Générer le PDF pour
   archiver."*
7. **Banque matériaux** : figée + saisie libre pour nuance hors-liste (session
   uniquement, perdue à la fermeture). Une nuance saisie libre est balisée
   *"[saisie libre]"* dans les listes et dans le PDF.
8. **Direction esthétique** : ingénierie moderne épurée. Blanc dominant, accent
   bleu profond (couleur exacte à trancher au Lot 2 parmi : navy Excel #0D1B5E,
   bleu doux #0D3B66, bleu Tailwind #1E3A8A). Typographie Inter ou IBM Plex
   Sans. Espacement généreux.
9. **Densité Analyse** : scroll long structuré par cartes. Une carte = une
   section du PDF (Schaeffler / Thermique / TRCS / Synthèse globale).
   Zéro divergence entre écran et rapport.
10. **Interactivité diagrammes** : hover partout (infobulles coordonnées).
    Mini-diagramme zoomé sur voisinage du JOINT à côté du grand Schaeffler
    (Cr_eq 18-26, Ni_eq 8-16). Pas de drag ni de zoom molette au Lot 1.
11. **Listes matériaux** : combobox à recherche libre (l'utilisateur ouvre,
    tape "309", les 309 s'affichent). Sans tags de famille. Lib légère type
    Choices.js.
12. **Verdicts normatifs** : icône (✓ ⚠ ✗) + texte + justification courte.
    Lisible en noir et blanc.
13. **Onglet Présentation** : court et institutionnel. Une vue, pas de scroll.
    Titre / description 3-4 lignes / tableau des normes / sommaire onglets /
    lien LinkedIn discret / disclaimer.
14. **Responsive** : de base au Lot 1 (cartes qui s'empilent, saisie
    tactile OK). Polissage mobile en Lot 2 avant diffusion publique.
15. **Nom + URL** : *Calculateur de Soudabilité* - `soudabilite.com` acheté
    chez OVH pour 3 ans. Hébergement GitHub Pages gratuit.
16. **Titre app** : *Calculateur de Soudabilité* (sobre, nom seul).

### Techniques

17. **% ferrite** : convention WRC-1992 rigoureuse pour la valeur chiffrée du
    Ferrite Number. Placement visuel sur axes Schaeffler/DeLong (image de
    fond de Tony). Diagramme WRC en visuel plein → Lot 4 (duplex).
18. **TRCS** : axes linéaires. X = t8/5 en secondes (0-60 s). Y gauche =
    température °C (800 en haut → 500 en bas). Y droit = dureté HV5. Cinq
    TRCS prioritaires à digitaliser : S235JR, S355/E36, P265GH, 15CD4, 25CD4.
19. **Onglets** : 4 (Présentation / Paramètres DMOS / Analyse / Banque).
    L'Analyse regroupe Schaeffler + thermique + TRCS + synthèse en cartes.
20. **Ordre méthodes préchauffe** : IRSID en principal (le plus précis d'après
    la doc de Tony), CET en principal secondaire (référence industrielle EN
    1011-2 actuelle). Séférian, BWRA, Baus-Chapeau en méthodes comparatives
    dépliables. Verdict Tp final = max des méthodes principales (conservative).
21. **Formules d'intensité par procédé** : les 5 cas conservés (EE plat 111
    à plat, EE angle, EE corniche/montante, TIG acier, TIG inox). Voir spec.md.
22. **Analytics** : GoatCounter (RGPD sans bandeau cookies, compteur public
    affichable). Compteur discret en pied de page Présentation.
23. **Architecture** : modulaire dès le Lot 1. Moteur isolé dans modules JS
    séparés. Banque JSON externe. Chaînes i18n extraites dans `i18n/fr.json`
    (le fichier `en.json` sera créé au Lot 3).
24. **Fusion Paramètres + Analyse** : les onglets Paramètres DMOS et Analyse
    sont fusionnés en une seule page continue (`parametres.html`, section
    `#analyse` ajoutée après la carte Dilution). Cause : bug persistant
    « Aucun paramètre en session » - synchronisation sessionStorage peu
    fiable entre deux pages distinctes du même navigateur. L'état est
    désormais transmis en mémoire (`vue_analyse.js` importé par
    `parametres.js`, appelé à la fin de `recalculer()`) ; `etat_dmos.js`
    (sauverEtat/chargerEtat) reste dans le dépôt mais n'est plus utilisé
    dans ce flux. `analyse.html` est conservé comme redirection
    (`<meta http-equiv="refresh">` vers `parametres.html#analyse`) pour ne
    pas casser les liens existants. La navigation ne présente plus qu'un
    onglet « Paramètres DMOS » (décision #13, onglet Présentation, reste
    inchangée).
25. **Export fiche : window.print() + @media print (remplace jsPDF)** :
    la décision #4 initiale (export PDF via jsPDF) est amendée. La fiche
    imprimable est produite par impression navigateur : bouton « Générer
    la fiche PDF » en bas de `parametres.html`, qui peuple une section
    dédiée `#fiche-impression` (masquée à l'écran) à partir de l'état
    courant du formulaire et de l'apport retenu, clone le SVG `#schaeffler`
    en direct, puis appelle `window.print()`. Mise en page dans
    `assets/css/print.css` (chargé en `media="print"` sur `parametres.html`
    uniquement), format A4 portrait, fond blanc/texte noir, diagramme non
    coupé entre deux pages (`page-break-inside: avoid`). Aucune dépendance
    externe ajoutée - cohérent avec l'architecture 100 % statique. La
    fiche n'est pas un DMOS normatif : c'est une synthèse imprimable des
    choix faits sur le site.
29. **Apports duplex/superduplex masqués (feature flag DUPLEX_VISIBLE)** :
    `assets/js/core/config.js` exporte `DUPLEX_VISIBLE = false`. Tant que
    ce flag est à `false`, `vue_analyse.js` retire les apports détectés
    `estDuplex()` de la liste passée à `meilleursApports()` - aucun apport
    duplex/superduplex n'apparaît dans la sélection des 7 meilleurs.
    Cause : le tri/verdict duplex (`ferriteApproxWRC`, dans
    `core/famille_alliage.js`) réutilise la table d'interpolation
    Schaeffler (FERRITE_G) appliquée à des coordonnées WRC-1992 - une
    approximation reconnue non rigoureuse (les deux diagrammes ont des
    échelles distinctes), en attendant la digitalisation des iso-FN
    WRC-1992 réelles (Fig. 6-7, Kotecki & Siewert 1992). Aucun code duplex
    n'est supprimé : le classement/verdict duplex reste actif si le métal
    de base A ou B est lui-même duplex (`duplexBase`,
    `core/selection_apport.js`) - seule la liste de *candidats* apport est
    filtrée. À réactiver en repassant le flag à `true` une fois les iso-FN
    digitalisées.
    *Mise à jour du 06/12/2026 : `DUPLEX_VISIBLE` et `core/famille_alliage.js`
    n'existent plus dans le code. La détection duplex passe par `estDuplex()`
    (`core/perimetre.js`) et bloque le classement (décisions #31 et #34).*
30. **Risque fissuration à chaud sous 5 % de ferrite, même hors zone A** :
    `verdictSchaeffler()` (`core/schaeffler.js`) ajoute le risque
    `austenite_pure` dès que le % ferrite estimé passe sous 5 % (borne
    basse de la bande idéale, déjà sourcée - cf. `niveauIdeal`), même si
    le point n'est pas classé dans la zone pure « A » mais dans une zone
    de transition comme A+F. Un joint à 0,5 % de ferrite reste exposé au
    risque de fissuration à chaud austénitique quel que soit le polygone
    de zone - l'ancienne condition (`zone === "A"` uniquement) laissait
    passer ces cas en n'affichant que le verdict « Acceptable » sans
    alerte. Vérifié : un point classé AF à 4,17 % ferrite déclenche
    désormais `austenite_pure` ; un point AF à 7 % ferrite n'en déclenche
    toujours aucun (pas de régression sur le cas normal).
31. **Branche duplex en base désactivée tant que DUPLEX_VISIBLE=false** :
    quand le métal de base A ou B est lui-même détecté `estDuplex()`,
    `vue_analyse.js` (`majMeilleursApports()`) n'appelle plus du tout
    `meilleursApports()` sur cette branche : le tableau des 7 apports est
    masqué et remplacé par le message i18n `analyse.duplex_indisponible`.
    Cause : le tri/verdict duplex classe des apports comme idéal au seul
    critère ferrite 30-70 % (`verdictDuplex`), sans vérifier la famille
    chimique de l'apport - il pouvait classer en tête des apports
    non-duplex (312, 430 ferritique), un verdict métallurgiquement faux.
    Pas de verdict plutôt qu'un verdict faux. Le diagramme et la synthèse
    Schaeffler restent affichés (non concernés par ce filtre). À réactiver
    en même temps que la décision #29 une fois le tri duplex corrigé
    (vérification de famille chimique en plus du critère ferrite).
    Remarque annexe : l'élément V n'est pas suivi dans `ELEMENTS`
    (`core/dilution.js`, liste des éléments de composition), donc le terme
    `%V` de `CE_IIW` (`core/carbone_eq.js`) vaut systématiquement 0 - sans
    effet sur la banque actuelle (aucune nuance alliée V).
32. **Aiguillage carbone/carbone masque Schaeffler, renvoie vers le futur
    module thermique** : `vue_analyse.js` appelle désormais
    `aiguille(A.comp, B.comp)` (`core/aiguillage.js`, seuils de la décision
    #2) pour décider de l'affichage de la section Analyse.
    - `type === "carbone"` (A et B non/faiblement alliés) : le diagramme de
      Schaeffler, le tableau des 7 apports et la synthèse Schaeffler
      (Cr_eq/Ni_eq/DeLong/WRC) sont masqués (cartes `data-carte=diagramme`,
      `data-carte=apports`, `data-carte=synthese`) - Schaeffler ne
      s'applique pas à ces aciers. Un encart (`data-carte=carbone`,
      i18n `analyse.carbone_message`) prend leur place, avec le CE_IIW
      (`carbone_eq.js`, déjà calculé) de chaque métal de base et le seuil
      indicatif 0,42 % rappelé - seule donnée thermique disponible tant que
      le module préchauffe/t8-5 n'est pas branché sur cette section.
    - `type === "heterogene"` (un inox + un carbone) : comportement
      inchangé (diagramme + apports actifs, pertinents côté inox) + note
      `analyse.heterogene_note` rappelant que le côté acier n'est pas
      encore couvert.
    - `type === "inox"` : comportement inchangé.
    Cascade dans `majMeilleursApports()` : le check duplex-en-base
    (décision #31) est évalué avant le check `type === "carbone"` - sans
    conflit réel en pratique, un métal duplex/superduplex étant toujours
    classé "inox" par `aiguille()` (Cr ≥ 22 %), jamais "carbone".
    Vérifié en Node : S235+S355 → carbone ; S235+316L → hétérogène ;
    316L+304L → inox ; 2205+2205 → duplex-en-base (type inox sous-jacent).

33. **BWRA activé (n'est plus systématiquement remplacé par Séférian)** :
    `choisirMethodePreachauffe()` (`core/prechauffe.js`) se pilotait par
    `classeHydrogene`, une donnée jamais collectée dans l'app - le
    résultat retombait donc toujours sur Séférian, y compris en procédé
    111 avec enrobage renseigné. Le gate est repiloté par `typeElectrode`
    (rutile/basique), dérivé de `ETAT.enrobage` (`#enrobage`,
    `parametres.js`, déjà saisi côté formulaire) via la nouvelle fonction
    `traduireEnrobage()` (`core/prechauffe.js`) : seul "B" bascule en
    basique, les cinq autres lettres (R, C, A, RB, RC) sont classées
    rutile - `core/bwra.js` `CEQ_INDICE_TABLE` n'a que ces deux familles
    sourcées, pas de bucket "cellulosique" séparé. `traduireEnrobage()`
    est la seule traduction lettre → typeElectrode du code : l'ancienne
    fonction locale `electrodeBWRA()` de `vue_analyse.js` (même logique,
    dupliquée) a été supprimée au profit de cet appel partagé, utilisé à
    la fois par le gate (`majCarbone()`) et par le calcul BWRA
    (`majBWRA()`). `classeHydrogene` reste une donnée séparée et non
    collectée (n'alimente que la correction CEQ, jamais le choix de
    méthode) - `ajusterParHydrogene()` (qui levait une exception sur
    toute classe non nulle) a été remplacée par `ajusterParHydrogeneSecurise()`,
    qui renvoie le CEQ inchangé avec un indicateur `approxime` plutôt que
    de planter, en attendant que la formule de correction hydrogène soit
    sourcée avec Tony. `calculerCeqCompense()` conserve son contrat de
    retour (nombre brut) pour ne pas casser les appelants existants - TODO
    Lot 6/7 pour le faire renvoyer `{ valeur, approxime, note }`.
    Nouveau module parqué (inerte, comme le drapeau `DUPLEX_VISIBLE`) :
    `core/selection_apport_carbone.js`, sélection de métal d'apport par
    isorésistance (NF EN ISO 2560-A) pour la branche carbone/thermique -
    sans effet tant que `data.json` ne porte aucune entrée `metaux_apport`
    de type carbone (`type`/`re`/`typeElectrode`/`classeHydrogene`/
    `diametre`, noms de champs à confirmer avec Tony).

34. **Classement robuste sur la plage de dilution du procédé** : la valeur
    ponctuelle D_A/D_B/D_C reste l'hypothèse affichée dans la synthèse et la
    fiche imprimable, mais elle ne pilote plus le rang des apports. Pour chaque
    candidat, `selection_apport.js` conserve le partage A/B saisi et parcourt
    toute la plage de `PLAGES_DILUTION` par pas maximal de 0,5 point. Le tri
    retient le pire verdict, puis les couvertures sécurisée et idéale, puis la
    distance au centre pour le dernier départage. Le tableau simple affiche
    rang, désignation, plage testée, part en zone idéale et verdict global.
    Les alertes de fissuration sont supprimées en zone idéale, acceptable et
    corridor de sécurité. Hors de ces zones, A signale le risque chaud et les
    zones AM/M/MF/AMF signalent le risque froid. La ferrite chiffrée n'est pas
    affichée hors de la zone AF. Pour le périmètre actuel, un assemblage
    hétérogène reste sur Schaeffler uniquement ; un assemblage carbone/carbone
    reste sur le module de préchauffage, avant le futur calcul t8/5. Cette
    décision remplace les parties contraires des décisions #2, #30 et #32.

35. **Champ « usage » des apports et nettoyage de la banque (validé par Tony
    le 04/11/2026)** : chaque entrée `metaux_apport` porte `usage` parmi
    `assemblage`, `refractaire`, `rechargement`, `fonte`. `usageAdmis()`
    (`core/perimetre.js`) filtre les candidats avant `meilleursApports()`
    dans `vue_analyse.js` et dans `outils/fiches_nuances/calculer.mjs` :
    `assemblage` toujours proposé ; `refractaire` (familles 310, 253MA,
    25/35, 21/33, N155) proposé seulement si un métal de base porte
    `"refractaire": true` (302 B, 310, 310S, X 12 Cr Ni 25-21, Nicrofer
    3220) ; `rechargement` et `fonte` jamais proposés, mais visibles dans la
    bibliothèque. Cause : un fil réfractaire 253MA (SELECTARC 21/10MA)
    sortait 1er en TIG sur 304L + 304L au seul critère Schaeffler. Nettoyage
    associé (plafond fixé par Tony : 15 % de chaque liste) : 6 métaux de base
    retirés (composition incomplète ou contraire à la désignation, acier de
    décolletage non soudable) et 13 apports (placeholders, alliages non
    ferreux sans sens sur Schaeffler, compositions hors classe AWS). Liste
    exacte dans `data.json` `_meta.nettoyage_2026_11_04`. Test :
    `tests/usage_apports.test.mjs`.

37. **Lot 0 de l'audit du 05/12/2026 et arbitrages de Tony du 06/12/2026** :
    - **Table BWRA à bornes jointives** (`core/bwra.js`, `indiceSoudabilite`) :
      une valeur entre deux paliers prend le palier supérieur. Avant, elle
      recevait l'indice A (S355 K2 en rutile, 20 mm : 25 °C au lieu de 138 °C).
      Interpolation entre deux TSN : moyenne conservée (choix de Tony).
    - **Préchauffage** : méthodes BWRA / Séférian conservées, sans méthode B
      EN 1011-2 pour l'instant (« au plus simple et cohérent »). Mention
      `analyse.prechauffe_indicatif` sous la carte. Message BWRA corrigé :
      la méthode se choisit selon l'enrobage, pas selon une classe d'hydrogène.
    - **Seuil CE_IIW 0,42 remplacé** par une échelle indicative non normative
      en 5 classes (`ECHELLE_CE_IIW`, `carbone_eq.js`, source Calcformula via
      le rapport Métallurgie). CE affiché à 2 décimales, une ligne si A = B.
    - **Vigilance fissuration à chaud** sous 5 % de ferrite en zone acceptable
      (`vigilance_chaud`, `verdictSchaeffler`). Niveau et classement des
      apports inchangés : ligne de vigilance seulement. Amende #34 sur ce point.
    - **Procédés** : MIG/MAG (131/135) retirés temporairement de la liste ;
      TIG en premier et par défaut. Tungstène WL20 (bleu) prioritaire,
      Ø1,6 jusqu'à 3 mm, Ø2,0 au-delà (`recommanderTungstene`). Électrode
      enrobée : rutile par défaut, diamètre selon l'épaisseur la plus mince
      (`diametreEEConseille`, règle de pratique : ≤ 2 mm 2,0 ; ≤ 3 : 2,5 ;
      ≤ 6 : 3,2 ; ≤ 12 : 4,0 ; au-delà 5,0). Le tableau BWRA garde son propre
      diamètre (3,2 mm par défaut, passe de racine, cas le plus exigeant).
    - **Nuances** : groupe « Les plus utilisées » en tête (S235, S275, S355,
      P235GH, P265GH, P295GH, P355N, 304L, 316L) ; recherche insensible aux
      espaces avec alias (304L, 1.4307, S355K2...).
    - **Diagramme** : seuls changent les libellés des points et de la
      légende (nom court de la nuance au lieu de « Métal A / B »). Tracé,
      zones, bandes et classement inchangés.
    - **DMOS-P** : 1 à 3 passes.
    - Dilution MIG/MAG : le rapport Métallurgie (15 à 30 %) fera foi quand le
      procédé reviendra. Mentions légales : plus tard. Niveau Expertise et
      périmètre CODAP / DESP / aluminium : reportés (mise en ligne 2027).
    Tests : `tests/thermique.test.mjs`.

38. **Lot 1 du 06/12/2026 : frontière A / A+F, DMOS-P, ergonomie (accord de
    Tony du 06/12/2026, « tant que les normes et le rapport métallurgique
    sont respectés »)** :
    - **Frontière A / A+F recalée sur l'iso-ferrite 0 %** (`zones_schaeffler.json`,
      `_meta.frontiere_A_AF_2026_12_06`) : points inchangés jusqu'à (18 ; 12),
      puis (22 ; 16,19), (26 ; 20,35), (29 ; 23,47), (32 ; 26,59),
      (33,35 ; 28). Corrige l'anomalie relevée le 2026-11-02 : un 309L
      standard repasse en zone idéale. Bandes idéale (5-15 %) et acceptable
      (0-20 %) toujours découpées par la zone AF et Cr_eq ≤ 25. Fiches
      nuances régénérées. Écart restant connu, non traité : l'iso 80 %
      passe dans la zone F au-delà de Cr_eq 31 environ.
    - **Correctif du 06/12/2026 (Tony : « zones idéale et acceptable bien trop
      augmentées »)** : les bandes restent découpées par l'ancien contour A+F
      (`AF.domaine_bandes`), utilisé par `niveauIdeal` et par le rendu SVG.
      Elles retrouvent leur taille d'origine ; seule la frontière tracée suit
      l'iso 0 %. 309L sur S235 + 304L : toujours idéal sur 15 à 30 %.
      Ajout du même jour : la pointe haute du corridor de sécurité, qui dépasse
      l'ancien contour, fait partie du domaine des bandes et prend la couleur
      de sa ferrite (idéale vers 7 %). Le bord haut du domaine est arrondi
      (spline échantillonnée dans `domaine_bandes`, de Cr_eq 18 à 26), sans
      angle vif ; verdict et dessin lisent le même polygone.
    - **DMOS-P, contrôles** : plus aucune case « OUI » automatique. Les huit
      contrôles sortent vides (`oui: null`, `regleControles`), le coordinateur
      décide sur papier. Les observations ne gardent que la référence de
      méthode ; la mention « Non applicable : matériau amagnétique » reste
      pour la magnétoscopie dès qu'un métal de base est austénitique.
    - **DMOS-P, groupes ISO/TR 15608** lus dans `data.json`
      (`groupe_iso_15608`, 40 nuances renseignées, null quand le groupe
      n'est pas certain). T° maxi entre passes 150 °C pour un métal de base
      austénitique (valeur de pratique du rapport Métallurgie, non
      normative). `PASSES_MAX` = 3.
    - **Modes Atelier / Coordinateur** (`ui/mode_ui.js`, `?mode=` puis
      localStorage, Coordinateur par défaut). Atelier : réglages AUTO en
      lecture seule, cartes dilution / énergie détaillée / synthèse / DMOS-P
      masquées, au plus 3 apports hors verdict « hors zone ». Coordinateur :
      tous les champs, curseurs I / U / Vs liés (passage automatique en
      PERSONNALISÉ, propagation `propagerReglages`), bouton de retour aux
      valeurs proposées, 5 apports (au lieu de 7). Diagramme inchangé.
    - **Puces** à la place des listes courtes (procédé, enrobage, diamètre,
      position, assemblage, chanfrein). La liste native reste la source de
      vérité. Carte « En une phrase » en tête d'analyse (premier apport du
      tableau, aucun calcul nouveau). Alerte sur électrode thoriée (WT).
    - **Pages** : accueil réduit à deux entrées (Atelier / Coordinateur) et
      trois étapes, le reste replié ; guide métallurgique sans MIG/MAG ni
      seuil 0,42 ; bibliothèque avec colonne groupe ISO, recherche, sans
      MIG/MAG ; Réglementation DMOS en ligne (cycle DMOS-P / PV-QMOS / DMOS,
      cinq voies ISO 15607, contenu ISO 15609-1, soudeur ISO 9606-1).

39. **Lot 2 du 06/12/2026 : fiabilité, propreté du code, ergonomie, SEO** :
    - **BWRA en soudure d'angle** : trois chemins de chaleur, la pièce la plus
      épaisse compte deux fois dans le TSN (`epaisseursTSN`, `vue_analyse.js`).
      S355K2 20 mm rutile : 138 °C en bout à bout, 175 °C en angle. Notes BWRA
      rendues par i18n (`cas` neutre renvoyé par `tpBWRA`), dégourdissement
      repéré par `data-degourdissement` pour le DMOS-P.
    - **DMOS-P, magnétoscopie** : « non applicable » seulement si les deux bases
      sont austénitiques ; en hétérogène, `obs_magneto_het` (ressuage conseillé,
      magnétoscopie possible côté ferritique).
    - **0,42 retiré** des guides de préchauffage FR / EN et des fiches nuances
      (`generer.py`) au profit de l'échelle en cinq classes.
    - **DeLong** : « N inconnu » quand la banque ne donne pas l'azote, au lieu
      de recopier Schaeffler. Synthèse avec le nom des nuances.
    - **Publication** : `.github/workflows/publication.yml` lance les tests puis
      `outils/publication/construire.mjs` (esbuild) : JS et CSS minifiés sans
      commentaires, HTML sans commentaires, JSON compacté, empreinte de contenu
      `?v=` sur chaque appel local (fin des modules chargés deux fois). GitHub
      Pages publie `_site`. Les `?v=` écrits à la main dans les sources restent
      pour le travail en local, la construction les remplace.
    - **Nettoyage** : `etat_dmos.js` et `selection_apport_carbone.js` supprimés ;
      styles en ligne déplacés dans `guide.css`, `reglementation.css`,
      `erreur.css` et `main.css` ; commentaires sans mention à la troisième
      personne.
    - **Ergonomie** : boutons sur `--bleu-action` #0369A1 (5,9:1), notes en
      #8494AB (4,7:1) ; positions en codes ISO 6947 avec libellé sous les puces.
    - **Bibliothèque** : détail de composition créé au clic, contenu pré-rendu
      régénéré par `outils/prerendu_bibliotheque.mjs` (738 Ko → 104 Ko,
      2 500 éléments au lieu de 15 000), procédés 111 et 141 seulement.
    - **SEO** : descriptions à jour (5 apports, 303 apports affichés), aperçu
      social des pages bibliothèque complété, Open Graph et JSON-LD Article
      sur Réglementation DMOS.

40. **Lot SEO du 06/12/2026 (données Search Console, 90 jours)** : 4 681
    impressions, 81 clics, CTR 1,7 %. Pages à fort volume et CTR faible :
    préchauffage EN (1 090 impressions, position 13), énergie FR (785, position
    5,4), heat input EN (612, position 19), guide (451).
    - **Titres et descriptions** réécrits sur les requêtes réelles
      (`outils/seo/meta.py`, idempotent) : « soudabilité », « diagramme de
      Schaeffler », « calcul énergie de soudage », « apport de chaleur »,
      « préchauffage soudage », « heat input formula / kJ/mm / kJ/in »,
      « preheat temperature carbon steel ».
    - **Fiches nuances** : 15 → 21 (P265GH, P275NL1, P355N, P460NL1,
      10CrMo9-10, 301 ; 310S écarté, classement d'apports incohérent). Titre
      avec le numéro EN (requêtes « 1.4571 », « 316ti »), bloc « Nuances
      proches et guides », dateModified à jour.
    - **Maillage** : liens de pied de page communs FR / EN
      (`outils/seo/maillage.py`), listes de fiches dans les guides préchauffage
      et Schaeffler, renvois énergie → DMOS / QMOS, guide → fiches et
      réglementation.
    - **Données structurées** : BreadcrumbList sur calculateur, bibliothèque,
      guide, réglementation et pages EN équivalentes ; WebSite sur /en/.
    - **Sitemap** régénéré (`outils/seo/sitemap.py`, 36 URL, paires hreflang),
      llms.txt à jour. Heat input EN : conversion kJ/in (codes AWS).

## Séquence de construction - 11 étapes

1. Fond et architecture (DECISIONS.md, arborescence, spec.md, data.json)
2. Achat `soudabilite.com` sur OVH ✅ FAIT
3. Design system + onglet Présentation
4. Banque de données matière + moteur de calcul + formules + méthodes + normes
   + onglet Paramètres DMOS (alimentation du moteur)
5. Schaeffler (placement + sélection des 7 apports + verdict)
   → **La sélection du métal d'apport C se fait dans l'onglet Analyse, après
   le calcul Schaeffler, pas dans Paramètres DMOS.** L'apport n'est pas une
   donnée d'entrée mais un résultat de l'analyse (proposition des 7 meilleurs
   apports, puis choix de l'utilisateur). Paramètres DMOS ne saisit que les
   métaux de base A/B, le procédé/électrode, la géométrie et la dilution.
   Le module `core/selection_apport.js` porte le filtrage apport ↔ procédé.
6. Préchauffe (IRSID, CET principaux ; Séférian, BWRA, Baus-Chapeau secondaires)
7. Temps de refroidissement t8/5 + point de dureté (EN 1011-2, transition
   2D/3D, Yurioka, Düren, vs limites HV10 par groupe ISO 15608)
8. Analyse et confirmation de soudabilité (synthèse croisée, verdicts, alertes)
9. Export PDF (jsPDF, mise en page, cartouche, sections)
10. Polissage responsive mobile
11. Série de tests avant première diffusion (5-8 cas de validation)

Estimation honnête : 5 à 6 séances de travail sérieuses. Diffusion beta d'ici
2 à 3 semaines à raison d'une séance tous les 2-3 jours.

**Règle de conduite** : rien ne passe à l'étape suivante tant que l'étape
courante n'est pas testable seule.

## Stack technique imposée

- HTML5 + CSS3 + JavaScript vanilla (ES2020+). Pas de framework lourd
  (pas de React, Vue, Angular). Le poids compte pour une appli statique.
- Bibliothèques externes autorisées, chargées depuis CDN :
  - **jsPDF** (export PDF)
  - **Choices.js** (combobox à recherche)
  - **GoatCounter** (script d'analytics, 1 ligne)
- SVG natif pour tous les diagrammes (Schaeffler, TRCS, Fer-Carbone).
  JAMAIS de calage sur image de fond en pixels - projection en coordonnées
  réelles (Cr_eq / Ni_eq pour Schaeffler ; t8/5 / T ou HV pour TRCS).
- Aucun backend, aucune base de données. Tout tient dans un dépôt Git
  déployé statiquement sur GitHub Pages.

## Arborescence du dépôt (à créer)

```
soudabilite/
├── index.html                    # onglet Présentation (point d'entrée)
├── parametres.html               # onglet Paramètres DMOS
├── analyse.html                  # onglet Analyse
├── banque.html                   # onglet Banque
├── assets/
│   ├── css/
│   │   ├── main.css              # design system global
│   │   └── print.css             # styles PDF
│   ├── js/
│   │   ├── core/
│   │   │   ├── equivalents.js    # Cr_eq / Ni_eq (Schaeffler, DeLong, WRC-1992)
│   │   │   ├── dilution.js       # calcul JOINT et D_mélange par dilution
│   │   │   ├── carbone_eq.js     # CE_IIW, CET
│   │   │   ├── energie.js        # I, U, Vs, En, Q corrigée (5 procédés)
│   │   │   ├── thermique.js      # t8/5, transition dt 2D/3D
│   │   │   ├── prechauffe.js     # IRSID, CET, Séférian, BWRA, Baus-Chapeau
│   │   │   ├── durete.js         # Yurioka, Düren, HV_FP, HV_B
│   │   │   ├── normes.js         # ISO 15608 groupes, limites HV10
│   │   │   ├── aiguillage.js     # règle inox / carbone / hétérogène
│   │   │   └── selection_apport.js  # sélection des 7 meilleurs C
│   │   ├── ui/
│   │   │   ├── schaeffler_svg.js # rendu SVG Schaeffler
│   │   │   ├── trcs_svg.js       # rendu SVG TRCS
│   │   │   ├── combobox.js       # binding Choices.js
│   │   │   ├── verdicts.js       # affichage icônes ✓ ⚠ ✗
│   │   │   └── pdf_export.js     # jsPDF, mise en page
│   │   └── app.js                # orchestrateur, aucune logique métier
│   ├── data/
│   │   ├── data.json             # nuances aciers + apports (fournie)
│   │   ├── zones_schaeffler.json # polygones des zones (à digitaliser)
│   │   ├── trcs/                 # une courbe par acier (à digitaliser)
│   │   │   ├── s235jr.json
│   │   │   ├── s355.json
│   │   │   ├── p265gh.json
│   │   │   ├── 15cd4.json
│   │   │   └── 25cd4.json
│   │   └── normes/
│   │       ├── iso_15608_groupes.json
│   │       └── hv10_limites.json
│   ├── i18n/
│   │   └── fr.json               # toutes les chaînes visibles
│   └── img/
│       └── schaeffler_bg.svg     # fond Schaeffler vectorisé (à faire)
├── DECISIONS.md                     # ce fichier
├── spec.md                       # formules et sources normatives
├── README.md                     # présentation projet publique
├── LICENSE                       # à trancher (MIT probable pour diffusion libre)
└── CNAME                         # contient "soudabilite.com" pour GitHub Pages
```

## Règles métallurgiques verrouillées

- **Cr_eq / Ni_eq Schaeffler (1949)** :
  Cr_eq = Cr + Mo + 1.5·Si + 0.5·Nb
  Ni_eq = Ni + 30·C + 0.5·Mn
- **Cr_eq / Ni_eq DeLong (1974)** : identique Schaeffler pour Cr_eq ;
  Ni_eq = Ni + 30·C + 30·N + 0.5·Mn (ajout de l'azote)
- **Cr_eq / Ni_eq WRC-1992** :
  Cr_eq = Cr + Mo + 0.7·Nb
  Ni_eq = Ni + 35·C + 20·N + 0.25·Cu
- **JOINT** = barycentre pondéré : D_A·A + D_B·B + D_C·C, avec D_A+D_B+D_C=1.
- **D_mélange** = (D_A·A + D_B·B) / (D_A + D_B). À tracer aussi (lecture
  pédagogique : métal de base mixte → tir vers l'apport).
- **Vocabulaire figé** : D_A, D_B = contributions des métaux de base fondus
  au bain ; D_C = fraction d'apport dans le bain (= 1 − dilution au sens
  usuel). Définir explicitement en tête d'onglet.
- **Zone idéale** = corridor Schaeffler central (bande bleue de Tony),
  ferrite 5-10 % (variante 5-15 % acceptée), Cr_eq < 25 % (anti-sigma).
- **Zone acceptable** = reste du volume en S (bande verte de Tony).
- **Frontières de zones** = polygones (droites entre sommets mesurés).
  JAMAIS de contour bitmap.

## Conventions de développement

- Français partout (interface, commentaires code, messages Git).
- Commentaires code sourcent la formule ou la norme utilisée.
- Un module = une responsabilité. Fonctions pures autant que possible.
- Aucun style inline ni JS dans le HTML - tout externalisé.
- Toute chaîne visible passe par `i18n/fr.json`. Zéro texte en dur.
- Après chaque étape achevée : commit Git avec message explicite.

## Points soumis à la décision de Tony

- Choix final de la couleur bleu principale (parmi 3 options au Lot 2).
- Coordonnées digitalisées des 5 TRCS (Tony fournit).
- Formules d'intensité manquantes pour MIG/MAG (V_fil = f(I), abaque).
- Ajout d'un cas hors des 5 TRCS de référence.
- Passage à la version anglaise (Lot 3).
- Ajout des modules Lot 4 (WRC-1992 visuel, UCS, Bruscato, PWHT, PED/CND).

## Points de vigilance à afficher dans l'app

- Erreur des pinces ampèremétriques TRMS en TIG AC (surestimation 17-70 %).
  Recommander wattmètre pour calcul énergie réelle.
- Effet de régénération thermique en soudage multipasse (affinement grain,
  revenu ZAT).
- QMOS ±25 % : alerter si l'énergie sort de la fenêtre qualifiée.

## Ce que le fichier Excel actuel a de bon et de mauvais

**Bon** : les équivalents Cr_eq/Ni_eq sont corrects, le JOINT par dilution
est un vrai barycentre, les 7 meilleurs apports sont classés proprement.
On transporte cette logique telle quelle.

**Mauvais** : le placement visuel décale (axes chart 0-36 / 0-28 vs axes du
fond 0-32 / 0-24), la branche thermique est débranchée (cellules d'entrée
non reliées à la saisie DMOS). On reconstruit en SVG à axes uniques, on
recâble la thermique en repartant des formules dans spec.md.

## Références externes

- SSAB WeldCalc - benchmark leader du marché (approche WPS)
- Migal.co - Schaeffler online, benchmark technique simple
- WeldStack.io - préchauffage EN 1011-2, benchmark UX moderne
- JWES - méthode Yurioka de référence
- Institut de Soudure, IIW/EWF - corpus normatif

## Corrections de données validées

**2026-11-01** (validées par Tony, sources dans le champ `source` de chaque fiche) :
- INERTROD 308H : Ni 10 saisi dans la colonne Mo de l'Excel v1. Analyse type
  Lincoln (ER308H / W 19 9 H). Schaeffler 29,60 / 2,55 devient 20,75 / 12,75.
- ALTIG 309L (W 23 12 L) : composition d'un 308L dans l'Excel v1. Analyse type
  Lincoln. Schaeffler 20,60 / 11,40 devient 24,68 / 14,50.
- 36NiCrMo16 : Cr, Mo, Mn, Si absents. Milieu de fourchette 1.6773.
  Schaeffler 0,00 / 14,80 devient 2,45 / 14,73 ; CE IIW 0,63 devient 1,12 ;
  CET 0,46 devient 0,62 ; Séférian à 20 mm 219 °C devient 289 °C.
- Bibliothèques FR et EN mises à jour sur les mêmes valeurs.

## Robots IA

**2026-11-01** : ligne retenue, être cité, pas entraîné. Bloc Cloudflare
maintenu (robots d'entraînement refusés, ai-train=no), robots de recherche
autorisés, llms.txt conservé.

## Revue externe du 2026-11-02

Points vérifiés sur le dépôt avant toute modification :

- Axes Schaeffler : déjà justes (Cr_eq en abscisse, éléments alphagènes ;
  Ni_eq en ordonnée, éléments gammagènes). Aucun changement.
- Énergie : le rendement k (NF EN 1011-1) est déjà appliqué (Q = k x En)
  dans le calculateur, le guide et les pages énergie. Aucun changement.
- Normes abrogées (EN 287-1, EN 288, EN 1418) : aucune occurrence. Aucun
  changement.
- Terme « + 2 Ti » : absent des formules. Plages de dilution et bandes de
  ferrite du guide identiques au moteur (PLAGES_DILUTION, 5-15 %, 0-20 %).
- Fissuration à froid : condition de basse température rendue explicite
  dans le guide et les pages préchauffage (FR/EN).
- Fiche réflexe électrodes basiques ajoutée au guide (#electrodes-basiques),
  valeurs sourcées Lincoln Electric « Storing and Redrying Electrodes » :
  maintien 120-150 °C, re-séchage E7018 1 h à 340-400 °C. Les valeurs du
  fabricant priment.
- Fiche d'aide au DMOS : ajout de la fenêtre Q ±25 % (repère EN ISO 15614-1),
  du préchauffage relu dans la carte Analyse thermique (zéro écart écran /
  fiche), et d'un bloc de rubriques à compléter (groupes ISO/TR 15608,
  classe hydrogène, entre-passes, QMOS, EN ISO 9606-1). Diagramme masqué
  sur la fiche en carbone/carbone, comme à l'écran.
- En attente de Tony : remplir `groupe_iso_15608` et les équivalences
  ASME/ASTM dans data.json (données à sourcer, moteur et banque gelés).

## Liens revendeurs, test TIG du 2026-11-02

- Table séparée `assets/data/revendeurs.json` (data.json reste gelé),
  module `assets/js/ui/revendeurs.js`. Liens affichés sous la désignation
  dans le tableau des 7 apports, en TIG uniquement, quand la désignation
  correspond au motif d'une famille ayant au moins un revendeur vérifié.
  Liens `nofollow`, nouvel onglet, clic compté dans GoatCounter
  (`revendeur-<famille>-<nom>`), masqués à l'impression.
- ER309LSi : Setin (Lincoln LNT 309LSi), Trenois Decamps (Weld X ESA117),
  Schweiss-Shop (MTC 1.4332). Vérifiés le 2026-11-02.
- ER309LMo : aucune baguette TIG en vente en ligne trouvée en France
  (AFSR, Trenois, Setin, Schweiss-Shop, Weld'X, HD Soudage en 404). Famille
  vide, aucun lien affiché. À compléter par Tony (fournisseur habituel).

- Extension électrode enrobée (111), même jour : familles E309L
  (Soudage Equipement, Boutique AFSR, Schweiss-Shop) et E309LMo
  (Schweiss-Shop seul livrant en France). Correspondance par liste exacte
  `designations` avant le motif : « OK 67.70 (E309L-17) » est une
  E309LMo-17 (ESAB) étiquetée E309L dans data.json, rattachée à E309LMo
  sans modifier la banque. Correction de l'étiquette à valider par Tony.
  Note revendeur : norme du certificat propre à la famille (EN ISO 14343
  pour le fil, EN ISO 3581 pour l'électrode).

## Liens revendeurs limités au verdict vert (2026-11-02, décision de Tony)

- Les liens n'apparaissent que sur les lignes « Idéal sur toute la plage »,
  en TIG et en électrode enrobée, jamais sur un apport saisi à la main.
- Rattachement par désignation exacte de la banque (`designations`), plus
  aucun motif : une désignation non listée n'affiche rien.
- Familles couvertes (revendeurs vérifiés le 2026-11-02) :
  TIG ER308L (3), ER308H (1), ER309L (2), ER309LSi (3), ER309LMo (1),
  ER316L (3), ER318 (2), ER347 (2) ; électrode E308L (2), E309L (3),
  E309LMo (1), E316L (3), E318 (1), E347 (1).
- Revendeurs : Soudage Equipement (FR), Boutique AFSR (FR), Setin (FR),
  Schweiss-Shop (DE, livre en France).
- Sans revendeur : E308H, E 20 10 3 (MOLINOX B 20 10 S), E309-26. Points
  à valider listés dans `revendeurs.json` (`_meta.a_valider_par_tony`).

## Anomalie moteur relevée le 2026-11-02 (corrigée le 2026-12-06, décision #38)

Le polygone A / A+F de `zones_schaeffler.json` ne coïncide pas avec
l'iso-ferrite 0 % de la table FERRITE_G : à Cr_eq 24, le polygone classe
« A » dès Ni_eq 14 alors que l'iso 0 % est à Ni_eq 18,25 (écart croissant
avec Cr_eq ; coïncidence seulement vers Cr_eq 18). Conséquence : un 309L
standard (W 23 12 L, ALTIG 309L, Cr_eq 24,7 / Ni_eq 14,5) est classé hors
zone avec 8 % de ferrite calculée au point de dilution 15 %, alors qu'il
est la référence du soudage hétérogène. La domination des 309LSi et
309LMo dans la sélection vient en partie de cet écart. À trancher avec
Tony : recaler la frontière A / A+F sur l'iso 0 % (ou l'inverse) à partir
du fond Schaeffler de référence.

## Fin

Rappel : les 16 décisions actées sont fermes. Tout écart doit remonter à
Tony avant intégration.
