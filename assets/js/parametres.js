// =========================================================================
// parametres.js - contrôleur de l'onglet Paramètres DMOS.
// Orchestration uniquement : chargement des données, construction des
// listes, calcul live des paramètres électriques. La logique métier vit
// dans assets/js/core/ (spec.md).
// =========================================================================

import { chargerChaines, appliquerChaines, t } from "./ui/i18n.js";
import { rendreCompteur, rendreCompteurAnalyses } from "./ui/compteur.js";
import { envoyerEvenement } from "./ui/analytics.js";
import { creerCombobox } from "./ui/combobox.js";
import {
  intensiteEE,
  intensiteTIG,
  tension,
  energieNominale,
  energieCorrigee,
  kjMmVersKjCm,
  kjCmVersKjMm,
  rendement,
  VITESSE_INDICATIVE,
} from "./core/energie.js?v=20260824-energie-diagramme-2";
import { matiereTIG, estInox } from "./core/aiguillage.js";
import { dilutionValide, dilutionParDefaut } from "./core/dilution.js?v=20260825-plage-dilution-1";
import { crEqSchaeffler, niEqSchaeffler } from "./core/equivalents.js";
import { ceIIW } from "./core/carbone_eq.js";
import { MODE_REGLAGES, propagerReglages, recommanderTungstene, diametreEEConseille } from "./core/reglages.js";
import { initAnalyse, majAnalyse, donneesDmosP } from "./vue_analyse.js?v=20261206-lot1";
import { initModeUI } from "./ui/mode_ui.js?v=20261206-lot1";
import { construireDmosP } from "./ui/dmos_p_rendu.js?v=20261206-lot1";

let BANQUE = { metaux_base: [], metaux_apport: [], electrodes_tungstene: [] };
let ZONES = {};
let comboA = null;
let comboB = null;
let comboTungstene = null;
let modeReglages = MODE_REGLAGES.AUTO;
let reglagesPersonnalises = null;
let tungsteneModifieManuel = false;
let diametreModifieManuel = false;

// Composition manuelle active par rôle. L'apport C est traité dans l'onglet
// Analyse (résultat Schaeffler), pas ici - cf. DECISIONS.md (architecture Lot 4).
const manuel = { a: false, b: false };

// Devient vrai dès que l'utilisateur touche D_A/D_B/D_C à la main : la
// suggestion de dilution par défaut ne les écrase plus tant que le lien
// « Suggestion procédé » n'est pas actionné.
let dilutionModifieeManuel = false;

// Correspondance rôle → source dans la banque + id du <select>.
const ROLES = {
  a: { selectId: "metal-a", source: "metaux_base" },
  b: { selectId: "metal-b", source: "metaux_base" },
};

// --- Utilitaires DOM ----------------------------------------------------
const $ = (sel) => document.querySelector(sel);
const num = (sel) => parseFloat($(sel)?.value);

function remplirSelectNatif(id, items, valeurDefaut) {
  const el = document.getElementById(id);
  if (!el) return;
  el.replaceChildren();
  for (const it of items) {
    const opt = document.createElement("option");
    opt.value = it.value;
    opt.textContent = it.label;
    el.appendChild(opt);
  }
  if (valeurDefaut != null) el.value = String(valeurDefaut);
}

// Composition de la nuance sélectionnée dans la banque (ou null si aucune).
function compositionNuance(role) {
  const cfg = ROLES[role];
  const idx = document.getElementById(cfg.selectId)?.value;
  if (idx === "" || idx == null) return null;
  return BANQUE[cfg.source]?.[Number(idx)]?.composition ?? null;
}

// Valeurs saisies dans le bloc composition manuelle d'un rôle.
function lireCompManuelle(role) {
  const vals = {};
  let aUneValeur = false;
  document.querySelectorAll(`[data-comp-input="${role}"]`).forEach((input) => {
    const x = parseFloat(input.value);
    if (Number.isFinite(x)) {
      vals[input.dataset.elem] = x;
      aUneValeur = true;
    }
  });
  return { vals, aUneValeur };
}

// Composition effective d'un rôle. La banque (data.json) est en lecture
// seule : la saisie manuelle ne la modifie jamais. Quand le bloc est ouvert,
// les champs (pré-remplis depuis la nuance) SONT la composition de calcul de
// la session. saisieLibre = composition manuelle sans nuance sélectionnée.
function compositionEffective(role) {
  const base = compositionNuance(role);
  if (!manuel[role]) return { comp: base, saisieLibre: false };
  const { vals, aUneValeur } = lireCompManuelle(role);
  const comp = aUneValeur ? vals : base ? { ...base } : null;
  return { comp, saisieLibre: !base && aUneValeur };
}

// Pré-remplit les champs manuels d'un rôle avec la composition de la nuance
// sélectionnée (copie en mémoire ; data.json n'est jamais modifié).
function prefillComp(role) {
  const base = compositionNuance(role);
  const bloc = document.querySelector(`[data-comp="${role}"]`);
  if (!bloc) return;
  bloc.querySelectorAll("[data-comp-input]").forEach((input) => {
    const v = base ? base[input.dataset.elem] : null;
    input.value = v == null || v === "" ? "" : String(v);
  });
}

// --- Construction des listes -------------------------------------------
// Nuances les plus utilisées en tête de liste : aciers de construction, aciers pour appareils à pression,
// inox 304L et 316L. Ordre d'affichage seulement, la banque est inchangée.
const NUANCES_COURANTES = [
  /^S 235 JR/, /^S275JR/, /^S 355 JO/, /^S 355 K2/,
  /^P235GH/, /^P265GH/, /^P295GH/, /^P355N /,
  /^304 L/, /^316 L/,
];
// Alias de recherche : la saisie « 304L » ou « 1.4307 » retrouve la nuance
// même si la désignation contient des espaces multiples.
const ALIAS_NUANCES = [
  [/^304 L/, "304L 1.4307 X2CrNi18-9 X2CrNi19-11"],
  [/^304 /, "304 1.4301 X5CrNi18-10"],
  [/^316 L/, "316L 1.4404 X2CrNiMo17-12-2"],
  [/^316 Ti/, "316Ti 1.4571"],
  [/^S 235 JR/, "S235JR 1.0038"],
  [/^S 355 K2/, "S355K2 S355J2 1.0577"],
  [/^S 355 JO/, "S355J0 S355JO 1.0553"],
  [/^P265GH/, "1.0425"],
];

function itemsMetauxBase(bases) {
  const items = bases.map((m, i) => {
    const compacte = m.designation.replace(/\s+/g, "");
    const alias = ALIAS_NUANCES.filter(([re]) => re.test(m.designation)).map(([, a]) => a).join(" ");
    const rang = NUANCES_COURANTES.findIndex((re) => re.test(m.designation));
    return {
      value: String(i),
      label: m.designation.replace(/\s{2,}/g, " "),
      recherche: `${compacte} ${alias}`.trim(),
      groupe: rang >= 0 ? "courantes" : "autres",
      rang,
    };
  });
  const courantes = items.filter((it) => it.groupe === "courantes").sort((a, b) => a.rang - b.rang);
  const autres = items.filter((it) => it.groupe === "autres");
  return [
    ...courantes.map((it) => ({ ...it, groupeLabel: t("parametres.groupe_nuances_courantes") })),
    ...autres.map((it) => ({ ...it, groupeLabel: t("parametres.groupe_nuances_autres") })),
  ];
}
function construireListes() {
  // Selects simples pilotés par fr.json.
  remplirSelectNatif("procede", t("parametres.procedes"), "141");
  remplirSelectNatif("position", t("parametres.positions"), "PA");
  remplirSelectNatif("assemblage", t("parametres.assemblages"), "BW");
  remplirSelectNatif("chanfrein", t("parametres.chanfreins"), "droit");
  remplirSelectNatif(
    "diametre",
    (t("parametres.diametres") || []).map((d) => ({
      value: String(d),
      label: `${Number(d).toFixed(1)} mm`,
    })),
    "3.2"
  );
  remplirSelectNatif(
    "diametre-fil",
    (t("parametres.diametres_fil") || []).map((d) => ({
      value: String(d),
      label: `${Number(d).toFixed(1)} mm`,
    })),
    "1.2"
  );
  remplirSelectNatif("enrobage", t("parametres.enrobages"), "R");

  // Comboboxes à recherche (Choices.js).
  const basesItems = itemsMetauxBase(BANQUE.metaux_base);
  comboA = creerCombobox($("#metal-a"), basesItems, { placeholder: t("parametres.ph_metal") });
  comboB = creerCombobox($("#metal-b"), basesItems, { placeholder: t("parametres.ph_metal") });

  // Électrodes tungstène (TIG) - depuis la banque electrodes_tungstene.
  const tungItems = (BANQUE.electrodes_tungstene || []).map((e, i) => ({
    value: String(i),
    label: e.designation,
  }));
  comboTungstene = creerCombobox($("#tungstene"), tungItems, {
    placeholder: t("parametres.ph_tungstene"),
  });

  // Blocs de saisie manuelle de composition (métaux de base A / B).
  ["a", "b"].forEach(construireBlocComposition);
}

// Construit le bloc dépliant de composition manuelle d'un rôle.
function construireBlocComposition(role) {
  const conteneur = document.querySelector(`[data-comp="${role}"]`);
  if (!conteneur) return;
  const elements = t("parametres.elements_comp") || [];

  const titre = document.createElement("p");
  titre.className = "comp-manuelle__titre";
  titre.textContent = t("parametres.comp_manuelle_titre");

  const grille = document.createElement("div");
  grille.className = "comp-grille";
  for (const el of elements) {
    const champ = document.createElement("label");
    champ.className = "comp-champ";
    const span = document.createElement("span");
    span.className = "comp-champ__label";
    span.textContent = `%${el}`;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "0.001";
    input.inputMode = "decimal";
    input.className = "comp-champ__input";
    input.dataset.compInput = role;
    input.dataset.elem = el;
    champ.append(span, input);
    grille.appendChild(champ);
  }

  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "btn-lien btn-lien--reset";
  reset.dataset.resetComp = role;
  reset.textContent = t("parametres.comp_manuelle_reset");

  conteneur.replaceChildren(titre, grille, reset);
}

// --- Réactions à la sélection du procédé --------------------------------
function majVisibiliteProcede(procede) {
  const est = (code) => procede === code;
  const migMag = est("131") || est("135");
  // EE (111) : diamètre électrode enrobée (l'apport EST l'électrode).
  basculeChamp("diametre", est("111"));
  // TIG (141) : électrode tungstène (épaisseur = moyenne e_A/e_B, ou côté
  // inox seul si hétérogène).
  basculeChamp("tungstene", est("141"));
  // MIG/MAG (131/135) : diamètre de fil + intensité saisie (apport = fil).
  basculeChamp("diametre-fil", migMag);
  // Type d'enrobage : électrode enrobée uniquement.
  basculeChamp("enrobage", est("111"));
  centrerVitesseSiSeule();
}

// Centre le champ Vitesse quand il est le seul visible de la carte intensité
// (cas EE : ni épaisseur TIG ni intensité manuelle).
function centrerVitesseSiSeule() {
  const grille = document.querySelector('[data-grid="intensite"]');
  if (!grille) return;
  const visibles = [...grille.querySelectorAll(".champ")].filter((c) => !c.hidden);
  grille.classList.toggle("form-grid--centre", visibles.length === 1);
}

function basculeChamp(nom, visible) {
  const el = document.querySelector(`[data-champ="${nom}"]`);
  if (el) el.hidden = !visible;
}

function onProcedeChange() {
  const procede = $("#procede").value;
  majVisibiliteProcede(procede);
  modeReglages = MODE_REGLAGES.AUTO;
  reglagesPersonnalises = null;
  $("#mode-reglages").value = MODE_REGLAGES.AUTO;
  tungsteneModifieManuel = false;
  if (!dilutionModifieeManuel) appliquerSuggestionDilution();
  recalculer();
}

// --- Calcul live des paramètres électriques -----------------------------
function calculerIntensite(procede) {
  if (procede === "111") {
    // spec.md §3.1 - EE selon diamètre, position, assemblage.
    return intensiteEE(num("#diametre"), {
      position: $("#position").value,
      assemblage: $("#assemblage").value,
    });
  }
  if (procede === "141") {
    // spec.md §3.2 - TIG selon épaisseur et nature (ferritique/inox).
    const matiere = matiereTIG(
      compositionEffective("a").comp,
      compositionEffective("b").comp
    );
    return intensiteTIG(epaisseurTIG(matiere), matiere, $("#assemblage").value);
  }
  // MIG/MAG retirés du site (décision #37) : aucune intensité calculée.
  return NaN;
}

// Épaisseur retenue en TIG : côté inox en hétérogène, sinon moyenne A / B.
function epaisseurTIG(matiere) {
  let eCalcul;
  if (matiere === "heterogene") {
    // Épaisseur retenue = celle du côté inox uniquement (pas de moyenne).
    const aEstInox = estInox(compositionEffective("a").comp);
    eCalcul = num(aEstInox ? "#ep-a" : "#ep-b");
  } else {
    // Cas homogènes (ferritique/inox) : moyenne des épaisseurs A / B.
    const epaisseurs = [num("#ep-a"), num("#ep-b")].filter(Number.isFinite);
    eCalcul =
      epaisseurs.length > 0
        ? epaisseurs.reduce((s, x) => s + x, 0) / epaisseurs.length
        : NaN;
  }
  return eCalcul;
}

function calculerReglagesAuto(procede) {
  const I = calculerIntensite(procede);
  const Vs = VITESSE_INDICATIVE[procede]?.defaut ?? NaN;
  const U = Number.isFinite(I) && I > 0 ? tension(procede, I) : NaN;
  const En = Number.isFinite(U) && Vs > 0 ? energieNominale(U, I, Vs).kJ_mm : NaN;
  const Q = Number.isFinite(En) ? energieCorrigee(En, procede) : NaN;
  return { intensite: I, tension: U, vitesse: Vs, energieNominale: En, energieCorrigee: Q };
}

function ecrireChampReglage(id, valeur, decimales = null) {
  const champ = $(id);
  if (!champ) return;
  champ.value = Number.isFinite(valeur)
    ? (decimales == null ? String(Math.round(valeur)) : valeur.toFixed(decimales))
    : "";
}

function afficherChampsReglages(valeurs) {
  ecrireChampReglage("#reglage-i", valeurs.intensite);
  ecrireChampReglage("#reglage-u", valeurs.tension, 1);
  ecrireChampReglage("#vitesse", valeurs.vitesse, 2);
  ecrireChampReglage("#reglage-en", kjMmVersKjCm(valeurs.energieNominale), 3);
  ecrireChampReglage("#reglage-q", kjMmVersKjCm(valeurs.energieCorrigee), 3);
  document.querySelectorAll("[data-reglage]").forEach((champ) => {
    champ.readOnly = modeReglages === MODE_REGLAGES.AUTO;
  });
  // Curseurs liés du mode Coordinateur (ui/mode_ui.js) : resynchronisés.
  document.dispatchEvent(new CustomEvent("reglages-maj"));
}

function valeursReglages(procede) {
  if (modeReglages === MODE_REGLAGES.AUTO) return calculerReglagesAuto(procede);
  if (!reglagesPersonnalises) reglagesPersonnalises = calculerReglagesAuto(procede);
  return reglagesPersonnalises;
}

function onModeReglagesChange() {
  const procede = $("#procede").value;
  const prochain = $("#mode-reglages").value;
  if (prochain === MODE_REGLAGES.PERSONNALISE) {
    reglagesPersonnalises = { ...calculerReglagesAuto(procede) };
  } else {
    reglagesPersonnalises = null;
  }
  modeReglages = prochain;
  recalculer();
}

function onReglageInput(champ) {
  if (modeReglages !== MODE_REGLAGES.PERSONNALISE) return;
  const procede = $("#procede").value;
  const valeurAffichee = parseFloat(champ.value);
  const valeur = ["energieNominale", "energieCorrigee"].includes(champ.dataset.reglage)
    ? kjCmVersKjMm(valeurAffichee)
    : valeurAffichee;
  const base = reglagesPersonnalises || calculerReglagesAuto(procede);
  if (champ.dataset.reglage === "intensite" && !Number.isFinite(Number(base.tension))) {
    base.tension = tension(procede, valeur);
  }
  reglagesPersonnalises = propagerReglages(
    base,
    champ.dataset.reglage,
    valeur,
    rendement(procede)
  );
  afficherChampsReglages(reglagesPersonnalises);
  recalculer(false);
}

// Décision #38 : électrode thoriée (WT) choisie à la main, alerte affichée.
// Le thorium est radioactif ; les électrodes WL / WC le remplacent.
function majAlerteThorie() {
  const alerte = document.querySelector("[data-tungstene-thorie]");
  if (!alerte) return;
  const index = Number($("#tungstene")?.value);
  const choix = BANQUE?.electrodes_tungstene?.[index]?.designation || "";
  alerte.hidden = !(/^WT\d/i.test(choix) && $("#procede").value === "141");
}

function majTungstene(procede, I) {
  const note = document.querySelector("[data-tungstene-conseil]");
  if (!note || procede !== "141") return;
  const matiere = matiereTIG(compositionEffective("a").comp, compositionEffective("b").comp);
  const recommande = recommanderTungstene(BANQUE.electrodes_tungstene, {
    intensite: I, matiere, polarite: "DCEN", epaisseur: epaisseurTIG(matiere),
  });
  if (!recommande) {
    note.textContent = t("parametres.tungstene_indisponible");
    return;
  }
  note.textContent = t("parametres.tungstene_conseil")
    .replace("{designation}", recommande.designation)
    .replace("{intensite}", Number(I).toFixed(0));
  if (!tungsteneModifieManuel) {
    const index = BANQUE.electrodes_tungstene.indexOf(recommande);
    if (comboTungstene) comboTungstene.setChoiceByValue(String(index));
    else $("#tungstene").value = String(index);
    majAlerteThorie();
  }
}

function majAvertissementEnrobage(procede) {
  const alerte = document.querySelector("[data-enrobage-avertissement]");
  if (!alerte) return;
  alerte.hidden = procede !== "111" || ["R", "B"].includes($("#enrobage").value);
}

// Électrode enrobée : diamètre proposé selon l'épaisseur la plus mince,
// tant que l'utilisateur ne l'a pas choisi lui-même (décision #37).
function majDiametreEE(procede) {
  if (procede !== "111" || diametreModifieManuel) return;
  const epaisseurs = [num("#ep-a"), num("#ep-b")].filter((e) => Number.isFinite(e) && e > 0);
  if (!epaisseurs.length) return;
  const d = diametreEEConseille(Math.min(...epaisseurs));
  const option = [...$("#diametre").options].find((o) => Number(o.value) === d);
  if (option) $("#diametre").value = option.value;
}


function recalculer(rafraichirChamps = true) {
  const procede = $("#procede").value;
  majDiametreEE(procede);
  const vide = t("parametres.res_vide");
  const reglages = valeursReglages(procede);
  if (rafraichirChamps) afficherChampsReglages(reglages);
  const nombreOuNaN = (valeur) => valeur == null ? NaN : Number(valeur);
  const I = nombreOuNaN(reglages.intensite);
  const U = nombreOuNaN(reglages.tension);
  const Vs = nombreOuNaN(reglages.vitesse);
  const En = nombreOuNaN(reglages.energieNominale);
  const Q = nombreOuNaN(reglages.energieCorrigee);
  const k = rendement(procede);
  const iValide = Number.isFinite(I) && I > 0;
  const uValide = Number.isFinite(U) && U > 0;
  const vsValide = Number.isFinite(Vs) && Vs > 0;

  poser("I", iValide ? Math.round(I) : vide);
  poser("U", uValide ? U.toFixed(1) : vide);
  poser("Vs", vsValide ? Vs.toFixed(2) : vide);
  poser("En", Number.isFinite(En) ? kjMmVersKjCm(En).toFixed(3) : vide);
  poser("Q", Number.isFinite(Q) ? kjMmVersKjCm(Q).toFixed(3) : vide);
  poser("k", k.toFixed(2));

  ["a", "b"].forEach(majEquivalents);
  majNoteTigHetero(procede);
  majTungstene(procede, I);
  majAvertissementEnrobage(procede);
  validerDilution();
  majAnalyse(collecterEtat(reglages));
}

// Note « intensité réduite » : TIG avec au moins une base inox (hétérogène).
function majNoteTigHetero(procede) {
  const note = document.querySelector('[data-note="tig-hetero"]');
  if (!note) return;
  const hetero =
    procede === "141" &&
    matiereTIG(compositionEffective("a").comp, compositionEffective("b").comp) === "heterogene";
  note.hidden = !hetero;
}

// Snapshot des paramètres transmis à l'onglet Analyse (via sessionStorage).
function collecterEtat(reglages = valeursReglages($("#procede").value)) {
  const donneesRole = (role) => {
    const cfg = ROLES[role];
    const idx = document.getElementById(cfg.selectId)?.value;
    const designation =
      idx !== "" && idx != null ? BANQUE.metaux_base[Number(idx)]?.designation ?? null : null;
    const { comp, saisieLibre } = compositionEffective(role);
    return { designation, composition: comp, saisieLibre };
  };
  return {
    procede: $("#procede").value,
    enrobage: document.getElementById("enrobage")?.value ?? null,
    A: donneesRole("a"),
    B: donneesRole("b"),
    dA: num("#da"),
    dB: num("#db"),
    dC: num("#dc"),
    epA: num("#ep-a"),
    epB: num("#ep-b"),
    position: $("#position").value,
    assemblage: $("#assemblage").value,
    chanfrein: $("#chanfrein").value,
    reglages: { mode: modeReglages, ...reglages },
  };
}

function poser(cle, valeur) {
  const el = document.querySelector(`[data-res="${cle}"]`);
  if (el) el.textContent = valeur;
}

// Affiche Cr_eq / Ni_eq (Schaeffler) et CE_IIW d'un rôle, avec balise
// [saisie libre] le cas échéant. Réf. spec.md §1.1 et §5.1.
function majEquivalents(role) {
  const cible = document.querySelector(`[data-eq="${role}"]`);
  if (!cible) return;
  const { comp, saisieLibre } = compositionEffective(role);
  if (!comp) {
    cible.textContent = "";
    return;
  }
  const parts = [
    `${t("parametres.eq_creq")} ${crEqSchaeffler(comp).toFixed(2)}`,
    `${t("parametres.eq_nieq")} ${niEqSchaeffler(comp).toFixed(2)}`,
  ];
  // CE_IIW = indice de soudabilité des aciers au carbone : non pertinent
  // pour un inox → masqué (spec.md §5.1).
  if (!estInox(comp)) {
    parts.push(`${t("parametres.eq_ce")} ${ceIIW(comp).toFixed(3)}`);
  }
  let texte = parts.join(" · ");
  if (saisieLibre) texte += `  ${t("parametres.saisie_libre")}`;
  cible.textContent = texte;
}

// --- Bloc composition manuelle : ouverture / réinitialisation -----------
function ouvrirComp(role) {
  manuel[role] = true;
  prefillComp(role); // pré-remplissage depuis la nuance sélectionnée
  const bloc = document.querySelector(`[data-comp="${role}"]`);
  const bouton = document.querySelector(`[data-toggle-comp="${role}"]`);
  if (bloc) bloc.hidden = false;
  if (bouton) bouton.hidden = true;
  recalculer();
}

// Réinitialisation : remet les valeurs de la base et referme le bloc.
function reinitComp(role) {
  manuel[role] = false;
  prefillComp(role); // restaure les valeurs de la nuance de base
  const bloc = document.querySelector(`[data-comp="${role}"]`);
  const bouton = document.querySelector(`[data-toggle-comp="${role}"]`);
  if (bloc) bloc.hidden = true;
  if (bouton) bouton.hidden = false;
  recalculer();
}

// Contrôle D_A + D_B + D_C = 100 % (spec.md §2.1) - alerte visuelle, non
// bloquante. Saisie en pourcentage entier ; conversion en fractions pour
// la vérification (le moteur travaille en fractions sommant à 1).
function validerDilution() {
  const dA = num("#da");
  const dB = num("#db");
  const dC = num("#dc");
  const alerte = document.querySelector("[data-erreur-dilution]");
  if (!alerte) return;
  const tousRenseignes = [dA, dB, dC].every(Number.isFinite);
  const ok = tousRenseignes && dilutionValide(dA / 100, dB / 100, dC / 100, 1e-3);
  alerte.hidden = !tousRenseignes || ok;
}

// Applique la suggestion de dilution (procédé/assemblage/chanfrein) aux
// champs D_A/D_B/D_C. Arrondi indépendant par champ : D_C recalculé par
// complément pour garantir une somme exacte de 100 %.
function appliquerSuggestionDilution() {
  const suggestion = dilutionParDefaut(
    $("#procede").value,
    $("#assemblage").value,
    $("#chanfrein").value
  );
  const dA = Math.round(suggestion.dA);
  const dB = Math.round(suggestion.dB);
  $("#da").value = String(dA);
  $("#db").value = String(dB);
  $("#dc").value = String(100 - dA - dB);
}

// --- Valeurs par défaut -------------------------------------------------
function valeursParDefaut() {
  $("#mode-reglages").value = MODE_REGLAGES.AUTO;
  appliquerSuggestionDilution();
}

// --- DMOS-P imprimable (window.print + @media print - décisions #25, #36) --
// Recto : DMOS-P au gabarit publié. Verso : annexe diagramme de Schaeffler.
// Données relues dans le formulaire et l'analyse tels qu'affichés (zéro
// écart écran / fiche, décision #9) ; rendu dans ui/dmos_p_rendu.js.
function libelleSelect(id) {
  const opt = document.getElementById(id)?.selectedOptions?.[0];
  // Option placeholder (valeur vide, ex. "Rechercher une électrode…") : pas
  // une vraie sélection - cf. combobox.js.
  return opt && opt.value !== "" ? opt.textContent : "";
}

// Préchauffage relu dans la carte « Analyse thermique » (vue_analyse.js,
// majCarbone) : méthode affichée et Tp par métal de base. Aucun calcul refait.
function lirePrechauffeEcran() {
  const carte = document.querySelector('[data-carte="carbone"]');
  if (!carte || carte.hidden) return null;
  const bloc = carte.querySelector("[data-methode-bloc]:not([hidden])");
  if (!bloc) return null;
  const lignes = [...bloc.querySelectorAll("tbody tr")].map((ligne) => {
    const cellules = ligne.querySelectorAll("td");
    if (cellules.length < 4) return null;
    const tpTexte = cellules[3].textContent.trim();
    const tp = Number.parseFloat(tpTexte);
    // 5e colonne (BWRA) : note de méthode. Le dégourdissement est repéré par
    // un attribut posé à l'affichage, valable quelle que soit la langue.
    const note = cellules[4]?.textContent.trim() || "";
    const degourdissement = ligne.dataset.degourdissement === "1";
    return { designation: cellules[0].textContent.trim(), tpTexte, tp: Number.isFinite(tp) ? tp : null, note, degourdissement };
  }).filter(Boolean);
  return { methode: bloc.dataset.methodeBloc, lignes };
}

async function genererDmosP() {
  const fiche = document.getElementById("fiche-impression");
  const analyse = donneesDmosP();
  if (!fiche || !analyse) return false;
  const etat = collecterEtat();
  const r = etat.reglages || {};
  const nombre = (x) => (x == null || x === "" ? NaN : Number(x));
  await construireDmosP(fiche, {
    date: new Date().toLocaleDateString("fr-FR"),
    procede: etat.procede,
    position: etat.position,
    assemblage: etat.assemblage,
    assemblageLabel: libelleSelect("assemblage"),
    chanfrein: etat.chanfrein,
    chanfreinLabel: libelleSelect("chanfrein"),
    epA: etat.epA,
    epB: etat.epB,
    enrobage: etat.procede === "111" ? etat.enrobage : null,
    diametreEE: num("#diametre"),
    diametreFil: num("#diametre-fil"),
    tungstene: etat.procede === "141" ? libelleSelect("tungstene") : "",
    nbPasses: Number($("#dmosp-passes")?.value) || 2,
    I: nombre(r.intensite),
    U: nombre(r.tension),
    Vs: nombre(r.vitesse),
    reglages: r,
    prechauffe: lirePrechauffeEcran(),
    ...analyse,
  }, analyse.zones);
  return true;
}

// --- Initialisation -----------------------------------------------------
async function init() {
  try {
    await chargerChaines();
    appliquerChaines();

    const [banque, zones] = await Promise.all([
      fetch("/assets/data/data.json", { cache: "no-cache" }).then((r) => r.json()),
      fetch("/assets/data/zones_schaeffler.json", { cache: "no-cache" }).then((r) => r.json()),
    ]);
    BANQUE = banque;
    ZONES = zones;

    construireListes();
    initAnalyse(BANQUE, ZONES);
    valeursParDefaut();
    majVisibiliteProcede($("#procede").value);
    initModeUI(t);

    // Recalcul à chaque modification. Les cinq réglages personnalisables
    // passent par leur propagation algébrique avant le rendu.
    $("#form-dmos").addEventListener("input", (e) => {
      if (e.target.matches("[data-reglage]")) onReglageInput(e.target);
      else recalculer();
    });
    // Les champs texte et numériques sont déjà recalculés à chaque frappe
    // (événement input). Les recalculer encore à la sortie du champ
    // (événement change) redessinait le tableau des apports sous le
    // pointeur : le premier clic sur un apport après une saisie était perdu.
    $("#form-dmos").addEventListener("change", (e) => {
      if (e.target.matches("input[type=number], input[type=text]")) return;
      if (!e.target.matches("[data-reglage], #mode-reglages, #procede")) recalculer();
    });
    $("#procede").addEventListener("change", onProcedeChange);
    $("#mode-reglages").addEventListener("change", onModeReglagesChange);
    $("#tungstene").addEventListener("change", () => { tungsteneModifieManuel = true; majAlerteThorie(); });
    // Décision #38 : bascule Atelier / Coordinateur (ui/mode_ui.js).
    document.addEventListener("mode-ui", (e) => {
      if (e.detail === "atelier" && modeReglages !== MODE_REGLAGES.AUTO) {
        $("#mode-reglages").value = MODE_REGLAGES.AUTO;
        onModeReglagesChange();
      } else {
        recalculer();
      }
    });
    $("#diametre").addEventListener("change", () => { diametreModifieManuel = true; });

    // Ouverture / réinitialisation des blocs de composition manuelle.
    $("#form-dmos").addEventListener("click", (e) => {
      const ouvrir = e.target.closest("[data-toggle-comp]");
      if (ouvrir) return ouvrirComp(ouvrir.dataset.toggleComp);
      const reset = e.target.closest("[data-reset-comp]");
      if (reset) return reinitComp(reset.dataset.resetComp);
      const suggestion = e.target.closest("[data-suggestion-dilution]");
      if (suggestion) {
        dilutionModifieeManuel = false;
        appliquerSuggestionDilution();
        return recalculer();
      }
    });

    // Saisie manuelle directe sur D_A/D_B/D_C : la suggestion ne les
    // écrase plus tant qu'on ne redemande pas explicitement.
    ["#da", "#db", "#dc"].forEach((sel) => {
      $(sel).addEventListener("input", () => {
        dilutionModifieeManuel = true;
      });
    });

    // Assemblage / chanfrein : recalcule la suggestion de dilution tant
    // qu'elle n'a pas été modifiée à la main.
    ["#assemblage", "#chanfrein"].forEach((sel) => {
      $(sel).addEventListener("change", () => {
        if (!dilutionModifieeManuel) appliquerSuggestionDilution();
      });
    });

    // Changer de nuance re-pré-remplit le bloc manuel s'il est ouvert.
    [["a", "#metal-a"], ["b", "#metal-b"]].forEach(([role, sel]) => {
      $(sel).addEventListener("change", () => {
        if (manuel[role]) prefillComp(role);
      });
    });

    // Génération de la fiche imprimable (window.print + @media print).
    $("#btn-pdf")?.addEventListener("click", () => {
      // L'impression navigateur peut être annulée : on mesure donc la demande,
      // pas un téléchargement dont l'achèvement serait impossible à confirmer.
      envoyerEvenement("pdf-demande", "Demande de fiche PDF");
      // Impression seulement si le DMOS-P est construit : pas de page vide
      // ni de document à moitié rempli.
      genererDmosP()
        .then((pret) => { if (pret) window.print(); })
        .catch((err) => console.error(err));
    });

    recalculer();
    await Promise.all([rendreCompteur(), rendreCompteurAnalyses()]);
  } catch (err) {
    console.error(err);
  }
}

document.addEventListener("DOMContentLoaded", init);
