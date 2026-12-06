// soudabilite.com - Tony SANCHEZ - TS-SDB-2026
// =========================================================================
// dmos_p.js - moteur du DMOS-P imprimable (descriptif de mode opératoire
// de soudage préliminaire, NF EN ISO 15607 / NF EN ISO 15609-1).
// Fonctions pures, sans DOM. Le document est une aide à la préparation :
// il ne vaut ni DMOS qualifié ni PV-QMOS (décision #36).
// Règle : aucune donnée inventée. Ce que le moteur ne sait pas calculer
// est renvoyé à null et affiché « À compléter » par le rendu.
// =========================================================================

import { joint, plageDilution } from "./dilution.js?v=20260825-plage-dilution-1";
import { crEqSchaeffler, niEqSchaeffler } from "./equivalents.js";
import { classifieZone, ferriteSchaeffler, niveauIdeal } from "./schaeffler.js?v=20261206-lot0";
import { estInox } from "./aiguillage.js?v=20260825-plage-dilution-1";
import { rendement } from "./energie.js?v=20260824-energie-diagramme-2";

export const PASSES_MAX = 3; // Décision #37 : 1 à 3 passes.

function v(comp, element) {
  const x = comp ? comp[element] : 0;
  return Number.isFinite(Number(x)) ? Number(x) : 0;
}

// Numérotation : DMOS-P-{procédé ISO 4063}-{HOM|HET}-{nn}.
export function numeroDmosP(procede, type, rang = 1) {
  const famille = type === "heterogene" ? "HET" : "HOM";
  return `DMOS-P-${procede}-${famille}-${String(rang).padStart(2, "0")}`;
}

// Austénitique (donc amagnétique) : inox au sens de la décision #2 ET
// Ni ≥ 8 %. Un inox ferritique (430) ou un duplex reste magnétique.
export function estAustenitique(comp) {
  return estInox(comp) && v(comp, "Ni") >= 8;
}

// Cordon d'angle multipasse : cordons juxtaposés par couche, du fond de
// l'angle vers l'extérieur ; dans chaque couche, d'abord sur la semelle
// (MB1, à plat) puis contre l'âme (MB2). Nombre de cordons par couche selon
// le nombre de passes (séquence indicative, à adapter par le rédacteur).
const COUCHES_ANGLE = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [1, 3], 5: [1, 2, 2] };

export function couchesAngle(n) {
  const nb = Math.min(Math.max(Math.round(Number(n) || 1), 1), PASSES_MAX);
  return COUCHES_ANGLE[nb];
}

// Rôle de chaque passe : 1 passe = unique ; sinon racine, remplissage(s),
// finition. En angle (FW), le rôle suit la couche : tous les cordons de la
// dernière couche sont des passes de finition.
export function rolesPasses(n, assemblage = "BW") {
  const nb = Math.min(Math.max(Math.round(Number(n) || 1), 1), PASSES_MAX);
  if (nb === 1) return ["unique"];
  if (assemblage === "FW") {
    const couches = couchesAngle(nb);
    return couches.flatMap((taille, j) =>
      Array(taille).fill(j === 0 ? "racine" : j === couches.length - 1 ? "finition" : "remplissage")
    );
  }
  return Array.from({ length: nb }, (_, i) =>
    i === 0 ? "racine" : i === nb - 1 ? "finition" : "remplissage"
  );
}

// Dilution par passe (fractions). Passe 1 = hypothèse saisie à l'écran
// (dA, dB, dC), sans modification : zéro écart avec l'analyse affichée
// (décision #9). Passes suivantes : borne basse de la plage du procédé
// (PLAGES_DILUTION, dilution.js), partage A/B conservé (décision #34). Si
// la saisie est déjà sous cette borne, elle est reprise telle quelle.
export function dilutionsParPasse(procede, dA, dB, nbPasses, assemblage = "BW") {
  const roles = rolesPasses(nbPasses, assemblage);
  const total = Math.max(0, (Number(dA) || 0) + (Number(dB) || 0));
  const partA = total > 0 ? (Number(dA) || 0) / total : 0.5;
  const { min } = plageDilution(procede);
  const totalSuivantes = Math.min(total, min);
  return roles.map((role, i) => {
    const t = i === 0 ? total : totalSuivantes;
    return { role, dA: t * partA, dB: t * (1 - partA), dC: 1 - t };
  });
}

// Analyse Schaeffler d'une composition de joint (mêmes fonctions que
// l'écran : equivalents.js, schaeffler.js).
export function analyseJoint(comp, zones) {
  const cr = crEqSchaeffler(comp);
  const ni = niEqSchaeffler(comp);
  return {
    cr,
    ni,
    zone: classifieZone(cr, ni, zones.zones),
    ferrite: ferriteSchaeffler(cr, ni, zones.zones),
    niveau: niveauIdeal(cr, ni, zones.zones, zones.zone_s),
  };
}

export function analysePasses(A, B, C, dilutions, zones) {
  return dilutions.map((d) => ({
    ...d,
    ...analyseJoint(joint(A, B, C, d.dA, d.dB, d.dC), zones),
  }));
}

// Dilution totale à partir de laquelle le joint sort des zones admises
// (niveau « hors »), en montant depuis la dilution saisie par pas de
// 0,5 point, partage A/B conservé. Répond à la question « jusqu'où la
// racine peut-elle diluer ». null si la saisie est déjà hors zone ou si le
// joint reste admis jusqu'à 100 %.
export function seuilBascule(A, B, C, dA, dB, zones, pas = 0.005) {
  const total = (Number(dA) || 0) + (Number(dB) || 0);
  const partA = total > 0 ? (Number(dA) || 0) / total : 0.5;
  const depart = analyseJoint(joint(A, B, C, total * partA, total * (1 - partA), 1 - total), zones);
  if (depart.niveau === "hors") return null;
  for (let t = total + pas; t <= 1 + 1e-9; t += pas) {
    const r = analyseJoint(joint(A, B, C, t * partA, t * (1 - partA), 1 - t), zones);
    if (r.niveau === "hors") return { total: Math.round(t * 1000) / 1000, zone: r.zone };
  }
  return null;
}

// Énergies en J/cm à partir des réglages de l'écran (kJ/mm, energie.js).
// E = 60·U·I/V (NF EN 1011-1) ; Q = k·E.
export function energiesJcm(reglages, procede) {
  const E = Number(reglages?.energieNominale) * 10000;
  const Q = Number(reglages?.energieCorrigee) * 10000;
  return {
    E: Number.isFinite(E) && E > 0 ? Math.round(E) : null,
    Q: Number.isFinite(Q) && Q > 0 ? Math.round(Q) : null,
    k: rendement(procede),
  };
}

// Champs dépendant du procédé. Renvoie des CLÉS fr.json (dmosp.val.*) ou
// null (= « À compléter »). Seules les règles sans ambiguïté sont posées.
export function champsProcede(procede, { type, assemblage } = {}) {
  const tig = procede === "141";
  const ee = procede === "111";
  const migMag = procede === "131" || procede === "135";
  const avecInox = type === "inox" || type === "heterogene";
  return {
    methode: migMag ? "methode_sa" : "methode_m",
    produit: ee ? "produit_electrode" : migMag ? "produit_fil" : "produit_baguette",
    gazEndroit: ee ? "sans_objet" : tig ? "gaz_i1" : null,
    gazEnvers: ee ? "sans_objet" : tig && avecInox && assemblage === "BW" ? "gaz_i1" : tig ? "sans_objet" : null,
    supportEnvers: tig && avecInox && assemblage === "BW" ? "support_gaz" : null,
    courantNature: tig || migMag ? "courant_continu" : null,
    courantForme: tig ? "courant_lisse" : null,
    polarite: tig ? "polarite_negative" : migMag ? "polarite_positive" : null,
    vitesseFil: migMag ? null : "sans_objet",
    etuvage: ee ? null : "sans_objet",
    electrodeInfusible: tig ? "depuis_formulaire" : "sans_objet",
    nettoyage: avecInox ? "brosse_inox" : null,
  };
}

// Contrôles prévus sur l'assemblage de qualification (NF EN ISO 15614-1).
// Aucune case OUI / NON n'est remplie : le coordinateur choisit selon le type
// d'assemblage et le code d'application. On ne donne que les normes de méthode.
// Magnétoscopie : inapplicable si les deux bases sont austénitiques. En
// hétérogène, le métal fondu reste austénitique (amagnétique) mais la base
// ferritique se contrôle : on le dit plutôt que de cocher « non applicable ».
export function regleControles({ compA, compB } = {}) {
  const austA = estAustenitique(compA);
  const austB = estAustenitique(compB);
  const magneto = austA && austB ? "obs_magneto_na" : austA || austB ? "obs_magneto_het" : "obs_magneto";
  return [
    { id: "visuel", oui: null, obs: "obs_visuel" },
    { id: "radio", oui: null, obs: "obs_radio" },
    { id: "ressuage", oui: null, obs: "obs_ressuage" },
    { id: "magneto", oui: null, obs: magneto },
    { id: "macro", oui: null, obs: "obs_macro" },
    { id: "traction", oui: null, obs: "obs_traction" },
    { id: "pliage", oui: null, obs: "obs_pliage" },
    { id: "autre", oui: null, obs: "obs_autre" },
  ];
}
