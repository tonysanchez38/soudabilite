// soudabilite.com - Tony SANCHEZ - TS-SDB-2026
// =========================================================================
// dmos_p_rendu.js - rendu du DMOS-P imprimable (décision #36).
// Recto : DMOS-P au gabarit A4 publié (onglet Réglementation DMOS).
// Verso : annexe diagramme de Schaeffler, vectoriel, palette impression.
// Le calcul vit dans core/dmos_p.js ; ce module ne fait que du rendu.
// Le document est toujours rédigé en français (gabarit NF EN ISO 15609-1) :
// ses libellés viennent du bloc « dmosp » de fr.json, quelle que soit la
// langue de la page.
// =========================================================================

import { t } from "./i18n.js";
import { creerDiagramme } from "./schaeffler_svg.js?v=20260825-lecture-apport-3";
import { melangeBases } from "../core/dilution.js?v=20260825-plage-dilution-1";
import { crEqSchaeffler, niEqSchaeffler } from "../core/equivalents.js";
import { ceIIW } from "../core/carbone_eq.js";
import {
  PASSES_MAX, numeroDmosP, dilutionsParPasse, analysePasses, seuilBascule,
  energiesJcm, champsProcede, regleControles,
} from "../core/dmos_p.js?v=20261126-dmos-p";

let L = null; // libellés du bloc dmosp (fr.json)

async function libelles() {
  if (L) return L;
  const local = t("dmosp");
  if (local && local.lignes) {
    L = local;
  } else {
    const fr = await fetch("/assets/i18n/fr.json", { cache: "no-cache" }).then((r) => r.json());
    L = fr.dmosp;
  }
  return L;
}

// --- Utilitaires -----------------------------------------------------------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));
const modele = (txt, valeurs) => Object.entries(valeurs).reduce(
  (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)), String(txt ?? "")
);
const dec = (x, n) => Number(x).toFixed(n).replace(".", ",");
const pct = (f) => {
  const v = Math.round(f * 1000) / 10;
  return Number.isInteger(v) ? String(v) : dec(v, 1);
};
const milliers = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const nomZone = (id) => (id ? id.split("").join("+") : "-");
const court = (designation) => String(designation || "").replace(/\s+/g, " ").trim();
// Désignation commerciale de l'apport : la mention entre parenthèses
// (équivalence, recommandation) est retirée si elle ferait déborder la
// cellule (deux lignes au plus).
const nomCommercial = (designation) => {
  const c = court(designation);
  return c.length > 40 ? c.replace(/\s*\(.*$/, "").trim() || c : c;
};
// Nom court de nuance pour les schémas : partie avant la parenthèse.
const nomSchema = (designation) => court(designation).split("(")[0].trim().slice(0, 22);
// Taille de police réduite pour les valeurs longues (grille fixe : aucune
// cellule ne peut agrandir la page, le recto tient toujours sur une page).
const classeTaille = (texte, limite) => {
  const n = String(texte ?? "").length;
  if (n > limite * 1.35) return " dmosp-xs";
  if (n > limite) return " dmosp-s";
  return "";
};

function cellule(val, { limite = 26, gras = false, accent = false, colspan = 1 } = {}) {
  const span = colspan > 1 ? ` colspan="${colspan}"` : "";
  if (val == null || val === "") {
    return `<td class="dmosp-v dmosp-uz"${span}>${esc(L.a_completer)}</td>`;
  }
  const cl = `dmosp-v${gras ? " dmosp-b" : ""}${accent ? " dmosp-accent" : ""}${classeTaille(val, limite)}`;
  return `<td class="${cl}"${span}>${esc(val)}</td>`;
}

// --- Schémas SVG -------------------------------------------------------------
// Géométrie indicative (aucune cote calculée) : plaques MB1 / MB2 et vide
// du joint selon le chanfrein saisi. Repère : viewBox 400 x 130.
const Y0 = 46;
const Y1 = 78;

function plaques(chanfrein, assemblage) {
  if (assemblage === "FW") {
    return {
      mb1: "22,78 352,78 352,104 22,104",
      mb2: "170,20 198,20 198,78 170,78",
      vide: null,
    };
  }
  switch (chanfrein) {
    case "V":
      return { mb1: `22,${Y0} 174,${Y0} 190,${Y1} 22,${Y1}`, mb2: `216,${Y0} 352,${Y0} 352,${Y1} 200,${Y1}`, vide: [174, 216, 190, 200] };
    case "Y":
      return { mb1: `22,${Y0} 176,${Y0} 190,${Y1 - 10} 190,${Y1} 22,${Y1}`, mb2: `214,${Y0} 352,${Y0} 352,${Y1} 200,${Y1} 200,${Y1 - 10}`, vide: [176, 214, 190, 200] };
    case "X":
      return { mb1: `22,${Y0} 178,${Y0} 190,${(Y0 + Y1) / 2} 178,${Y1} 22,${Y1}`, mb2: `212,${Y0} 352,${Y0} 352,${Y1} 212,${Y1} 200,${(Y0 + Y1) / 2}`, vide: [178, 212, 190, 200] };
    case "demi-V":
      return { mb1: `22,${Y0} 190,${Y0} 190,${Y1} 22,${Y1}`, mb2: `220,${Y0} 352,${Y0} 352,${Y1} 200,${Y1}`, vide: [190, 220, 190, 200] };
    default:
      return { mb1: `22,${Y0} 188,${Y0} 188,${Y1} 22,${Y1}`, mb2: `202,${Y0} 352,${Y0} 352,${Y1} 202,${Y1}`, vide: [188, 202, 188, 202] };
  }
}

function svgPreparation(d) {
  const p = plaques(d.chanfrein, d.assemblage);
  const fw = d.assemblage === "FW";
  const tA = Number.isFinite(d.epA) ? dec(d.epA, d.epA % 1 ? 1 : 0) : "?";
  const cotes = fw
    ? `<line x1="360" y1="78" x2="372" y2="78" class="c"/><line x1="360" y1="104" x2="372" y2="104" class="c"/><line x1="366" y1="78" x2="366" y2="104" class="c"/>
       <text x="366" y="74" class="tc" text-anchor="middle">${esc(modele(L.schema_t, { t: tA }))}</text>`
    : `<line x1="360" y1="${Y0}" x2="372" y2="${Y0}" class="c"/><line x1="360" y1="${Y1}" x2="372" y2="${Y1}" class="c"/><line x1="366" y1="${Y0}" x2="366" y2="${Y1}" class="c"/>
       <text x="366" y="${Y0 - 5}" class="tc" text-anchor="middle">${esc(modele(L.schema_t, { t: tA }))}</text>
       <line x1="${p.vide[2]}" y1="${Y1 + 6}" x2="${p.vide[2]}" y2="${Y1 + 16}" class="c"/><line x1="${p.vide[3]}" y1="${Y1 + 6}" x2="${p.vide[3]}" y2="${Y1 + 16}" class="c"/>
       <line x1="${p.vide[2]}" y1="${Y1 + 11}" x2="${p.vide[3]}" y2="${Y1 + 11}" class="c"/>
       <text x="${(p.vide[2] + p.vide[3]) / 2}" y="${Y1 + 27}" class="tc" text-anchor="middle">${esc(L.schema_b)}</text>
       ${d.chanfrein !== "droit" ? `<text x="${(p.vide[0] + p.vide[1]) / 2}" y="${Y0 - 4}" class="tc" text-anchor="middle">${esc(L.schema_alpha)}</text>` : ""}`;
  return `<svg viewBox="0 0 400 130" xmlns="http://www.w3.org/2000/svg" class="dmosp-schema">
    <text x="22" y="${fw ? 14 : 30}" class="tl">${esc(`MB1 : ${nomSchema(d.A.designation)}`)}</text>
    <text x="${fw ? 206 : 216}" y="${fw ? 30 : 30}" class="tl">${esc(`MB2 : ${nomSchema(d.B.designation)}`)}</text>
    <polygon points="${p.mb1}" class="mb1"/><polygon points="${p.mb2}" class="mb2"/>
    ${cotes}
    <text x="22" y="124" class="tn">${esc(modele(L.schema_prep_legende, { chanfrein: d.chanfreinLabel, assemblage: d.assemblageLabel }))}</text>
  </svg>`;
}

// Tranches horizontales du vide du joint, de la racine (bas) au dessus.
function tranchesPasses(d, n) {
  const p = plaques(d.chanfrein, d.assemblage);
  const tranches = [];
  if (d.assemblage === "FW") {
    // Cordon d'angle : triangle (198,78)-(238,78)-(198,38), tranches horizontales.
    const yBas = 78, yHaut = 38, x0 = 198, larg = 40;
    for (let i = 0; i < n; i++) {
      const ya = yBas - ((yBas - yHaut) * i) / n;
      const yb = yBas - ((yBas - yHaut) * (i + 1)) / n;
      const xa = x0 + larg * ((ya - yHaut) / (yBas - yHaut));
      const xb = x0 + larg * ((yb - yHaut) / (yBas - yHaut));
      tranches.push({ pts: `${x0},${ya} ${xa},${ya} ${xb},${yb} ${x0},${yb}`, cx: x0 + Math.max(6, ((xa + xb) / 2 - x0) / 2), cy: (ya + yb) / 2 + 2.5 });
    }
    return { tranches, plaques: p };
  }
  const [hg, hd, bg, bd] = p.vide; // x haut gauche/droite, x bas gauche/droite
  const xAt = (y, haut, bas) => bas + ((haut - bas) * (Y1 - y)) / (Y1 - Y0);
  for (let i = 0; i < n; i++) {
    const ya = Y1 - ((Y1 - Y0) * i) / n;
    const yb = Y1 - ((Y1 - Y0) * (i + 1)) / n;
    const pts = [
      [xAt(ya, hg, bg), ya], [xAt(ya, hd, bd), ya], [xAt(yb, hd, bd), yb], [xAt(yb, hg, bg), yb],
    ];
    tranches.push({
      pts: pts.map(([x, y]) => `${x},${y}`).join(" "),
      cx: (xAt((ya + yb) / 2, hg, bg) + xAt((ya + yb) / 2, hd, bd)) / 2,
      cy: (ya + yb) / 2 + 2.5,
    });
  }
  return { tranches, plaques: p };
}

function svgPasses(d, passes) {
  const n = passes.length;
  const { tranches, plaques: p } = tranchesPasses(d, n);
  const couleurs = ["#a8d4f2", "#a6e0c8"];
  const corps = tranches.map((tr, i) => `
    <polygon points="${tr.pts}" fill="${couleurs[i % 2]}" stroke="${i % 2 ? "#0d8c6e" : "#1a75bb"}" stroke-width="0.8"/>
    <text x="${tr.cx}" y="${tr.cy}" class="tp" text-anchor="middle">${i + 1}</text>`).join("");
  const role = (r) => L[`role_${r}`];
  const fw = d.assemblage === "FW";
  const xLeg = fw ? 250 : 236;
  const premier = `1 : ${role(passes[0].role)}`;
  const dernier = n > 1 ? `${n} : ${role(passes[n - 1].role)}` : "";
  const dilution = passes.map((x, i) => `${i + 1} : ${pct(x.dA)} / ${pct(x.dB)} / ${pct(x.dC)}`)
    .filter((txt, i, arr) => i < 2 || txt.split(" : ")[1] !== arr[i - 1].split(" : ")[1]);
  return `<svg viewBox="0 0 400 130" xmlns="http://www.w3.org/2000/svg" class="dmosp-schema">
    <polygon points="${p.mb1}" class="mb1"/><polygon points="${p.mb2}" class="mb2"/>
    ${corps}
    <text x="${xLeg}" y="${fw ? 96 : Y1 + 18}" class="tb">${esc(premier)}</text>
    ${dernier ? `<text x="${xLeg}" y="${fw ? 30 : Y0 - 10}" class="tg">${esc(dernier)}</text>` : ""}
    <text x="14" y="113" class="tn">${esc(L.schema_passes_legende)}</text>
    <text x="14" y="124" class="tn">${esc(modele(L.schema_passes_dilution, { liste: dilution.join(" · ") }))}</text>
  </svg>`;
}

// --- Recto -------------------------------------------------------------------
function ligne(libelle, valeurs, n, options = {}) {
  const { classe = "", sous = false, limite = 22 } = options;
  const cells = [];
  for (let i = 0; i < PASSES_MAX; i++) {
    if (i >= n) { cells.push('<td class="dmosp-v"></td>'); continue; }
    const v = typeof valeurs === "function" ? valeurs(i) : valeurs;
    cells.push(cellule(v, { limite, gras: options.gras, accent: options.accent }));
  }
  return `<tr class="dmosp-r ${classe}"><td class="${sous ? "dmosp-sous" : ""}">${esc(libelle)}</td>${cells.join("")}</tr>`;
}

function texteTungstene(label) {
  if (!label) return null;
  return court(label).replace(/\s*\([^)]*\)\s*$/, "").replace(/Ø\s*(\d+)\.(\d+)/, "Ø $1,$2");
}

function construireRecto(d, a) {
  const V = L.val;
  const LG = L.lignes;
  const n = a.dilutions.length;
  const ch = a.champs;
  const val = (cle) => (cle ? V[cle] ?? null : null);
  const roleLabel = (r) => L[`role_${r}`];
  const ee = d.procede === "111";
  const migMag = d.procede === "131" || d.procede === "135";

  const diametreApport = ee ? d.diametreEE : migMag ? d.diametreFil : null;
  const lignesPasses = [
    `<tr class="dmosp-r"><td class="dmosp-b">${esc(LG.passes)}</td>${Array.from({ length: PASSES_MAX }, (_, i) =>
      `<td class="dmosp-hd">${i < n ? esc(`${i + 1} (${roleLabel(a.dilutions[i].role)})`) : ""}</td>`).join("")}</tr>`,
    ligne(LG.procede, d.procede, n),
    ligne(LG.position, d.position, n),
    ligne(LG.methode, val(ch.methode), n),
    ligne(LG.technique, null, n),
    ligne(LG.dilution, (i) => `${pct(a.dilutions[i].dA)} / ${pct(a.dilutions[i].dB)} / ${pct(a.dilutions[i].dC)}`, n, { gras: true }),
    ligne(LG.produit, val(ch.produit), n),
    ligne(LG.enrobage, ee ? d.enrobage : V.sans_objet, n, { sous: true }),
    ligne(LG.designation, d.C ? nomCommercial(d.C.designation) : null, n, { sous: true, classe: "dmosp-r2", limite: 34 }),
    ligne(LG.normalisee, null, n, { sous: true }),
    ligne(LG.marque, null, n, { sous: true }),
    ligne(LG.diametre, Number.isFinite(diametreApport) ? dec(diametreApport, 1) : null, n, { sous: true }),
    ligne(LG.etuvage, val(ch.etuvage), n, { sous: true }),
    ligne(LG.gaz, ee ? V.sans_objet : d.procede === "141" ? V.gaz_argon : null, n),
    ligne(LG.gaz_commercial, ee ? V.sans_objet : null, n, { sous: true }),
    ligne(LG.gaz_endroit, val(ch.gazEndroit), n, { sous: true }),
    ligne(LG.gaz_envers, val(ch.gazEnvers), n, { sous: true }),
    ligne(LG.electrode, ch.electrodeInfusible === "depuis_formulaire" ? texteTungstene(d.tungstene) : V.sans_objet, n),
    ligne(LG.courant_nature, val(ch.courantNature), n),
    ligne(LG.courant_forme, val(ch.courantForme), n),
    ligne(LG.polarite, val(ch.polarite), n),
    ligne(LG.intensite, Number.isFinite(d.I) && d.I > 0 ? String(Math.round(d.I)) : null, n),
    ligne(LG.tension, Number.isFinite(d.U) && d.U > 0 ? dec(d.U, 1) : null, n),
    ligne(LG.vitesse, Number.isFinite(d.Vs) && d.Vs > 0 ? dec(d.Vs, 2) : null, n),
    ligne(LG.vitesse_fil, val(ch.vitesseFil), n),
    ligne(LG.energie, a.energies.E ? milliers(a.energies.E) : null, n, { classe: "dmosp-calc" }),
    ligne(modele(LG.apport_chaleur, { k: dec(a.energies.k, 1) }), a.energies.Q ? milliers(a.energies.Q) : null, n, { classe: "dmosp-calc2" }),
    ligne(LG.support, val(ch.supportEnvers), n),
    ligne(LG.nettoyage, (i) => (i === 0 ? V.sans_objet : val(ch.nettoyage)), n),
    ligne(LG.materiel, null, n),
  ];

  // Préparation : chanfrein + nettoyage selon la nature de chaque métal.
  const prep = [
    `${d.chanfreinLabel}.`,
    modele(estInoxLike(d.A.comp) ? L.prep_inox : L.prep_carbone, { mb: "MB1" }),
    modele(estInoxLike(d.B.comp) ? L.prep_inox : L.prep_carbone, { mb: "MB2" }),
    L.prep_degraissage,
  ].join(" ");

  const TH = L.thermique;
  const pre = a.prechauffe;
  const controles = a.controles.map((c) => `
    <tr class="dmosp-r"><td>${esc(L.controles[c.id])}</td><td class="dmosp-on">${esc(L.oui_non)}</td>
      ${c.oui == null ? `<td class="dmosp-v dmosp-uz">${esc(V.a_definir)}</td>` : `<td class="dmosp-v dmosp-b">${esc(c.oui ? V.oui : V.non)}</td>`}
      <td class="dmosp-obs${c.oui == null ? " dmosp-uzt" : ""}">${esc(c.obs ? L.obs[c.obs] : "")}</td></tr>`).join("");

  return `
  <div class="dmosp-filigrane">${esc(L.filigrane)}</div>
  <table class="dmosp-t dmosp-entete">
    <colgroup><col class="w60"><col class="w80"><col class="w24"><col></colgroup>
    <tr>
      <td rowspan="3" class="dmosp-logo">
        <div class="dmosp-logo-in"><div class="dmosp-logo-s">S</div>
        <div><div class="dmosp-logo-1">www.</div><div class="dmosp-logo-2">soudabilite.com</div><div class="dmosp-logo-3">${esc(L.logo_sous)}</div></div></div>
      </td>
      <td rowspan="2" class="dmosp-titre">${esc(L.titre_l1)}<br>${esc(L.titre_l2)}</td>
      <td class="dmosp-b dmosp-h74">${esc(L.date)}</td><td class="dmosp-v">${esc(d.date)}</td>
    </tr>
    <tr><td class="dmosp-b dmosp-h74">${esc(L.page)}</td><td class="dmosp-v">${esc(`1 / ${a.pages}`)}</td></tr>
    <tr><td class="dmosp-sigle">${esc(L.sigle)}</td><td class="dmosp-b">${esc(L.normes)}</td><td class="dmosp-v dmosp-normes">${L.normes_val.map(esc).join("<br>")}</td></tr>
  </table>

  <table class="dmosp-t">
    <colgroup><col class="w31"><col class="w40"><col class="w63"><col class="w33"><col></colgroup>
    <tr class="dmosp-r4"><td class="dmosp-b">${esc(L.numero)}</td><td class="dmosp-v dmosp-b">${esc(a.numero)}</td><td></td><td class="dmosp-hd">${esc(L.mb1)}</td><td class="dmosp-hd">${esc(L.mb2)}</td></tr>
    <tr class="dmosp-r4"><td>${esc(L.fabricant)}</td>${cellule(null)}<td>${esc(L.spec)}</td>${cellule(null)}${cellule(null)}</tr>
    <tr class="dmosp-r4"><td>${esc(L.qmos)}</td>${cellule(L.qmos_val)}<td>${esc(L.nuance)}</td>${cellule(court(d.A.designation), { limite: 24 })}${cellule(court(d.B.designation), { limite: 24 })}</tr>
    <tr class="dmosp-r4"><td>${esc(L.qualif)}</td>${cellule(L.qualif_val)}<td>${esc(L.coulee)}</td>${cellule(L.coulee_val)}${cellule(L.coulee_val)}</tr>
    <tr class="dmosp-r4"><td>${esc(L.type_joint)}</td>${cellule(`${d.assemblage}, ${L.pt_a_preciser}`)}<td>${esc(L.groupe)}</td>${cellule(null)}${cellule(null)}</tr>
    <tr class="dmosp-r4"><td colspan="2" rowspan="2" class="dmosp-prep"><b>${esc(L.preparation)}</b><br>${esc(prep)}</td><td>${esc(L.epaisseur)}</td>${cellule(Number.isFinite(d.epA) ? dec(d.epA, d.epA % 1 ? 1 : 0) : null)}${cellule(Number.isFinite(d.epB) ? dec(d.epB, d.epB % 1 ? 1 : 0) : null)}</tr>
    <tr class="dmosp-r4"><td>${esc(L.diametre)}</td>${cellule(null)}${cellule(null)}</tr>
  </table>

  <table class="dmosp-t">
    <colgroup><col class="w50p"><col></colgroup>
    <tr><td class="dmosp-hd dmosp-h44">${esc(L.schema_prep)}</td><td class="dmosp-hd">${esc(L.schema_passes)}</td></tr>
    <tr><td class="dmosp-schema-td">${svgPreparation(d)}</td><td class="dmosp-schema-td">${svgPasses(d, a.dilutions)}</td></tr>
  </table>

  <table class="dmosp-t">
    <colgroup><col class="w63"><col><col><col><col><col></colgroup>
    ${lignesPasses.join("")}
  </table>

  <table class="dmosp-t">
    <colgroup><col class="w48"><col class="w15"><col class="w274"><col class="w274"><col class="w274"><col></colgroup>
    <tr class="dmosp-r"><td>${esc(TH.prechauffage)}</td>${cellule(pre.oui, { gras: true })}<td>${esc(TH.t_mini)}</td>${cellule(pre.tmini)}<td>${esc(TH.duree)}</td>${cellule(pre.duree)}</tr>
    <tr class="dmosp-r"><td>${esc(TH.post)}</td>${cellule(null)}<td>${esc(TH.t)}</td>${cellule(null)}<td>${esc(TH.duree)}</td>${cellule(null)}</tr>
    <tr class="dmosp-r"><td>${esc(TH.pwht)}</td>${cellule(null)}<td>${esc(TH.t)}</td>${cellule(null)}<td>${esc(TH.duree)}</td>${cellule(null)}</tr>
    <tr><td class="dmosp-h92">${esc(TH.entre_passes)}</td>${cellule(null)}<td colspan="4" class="dmosp-alerte">${a.alerte}</td></tr>
  </table>

  <table class="dmosp-t">
    <colgroup><col class="w48"><col class="w15"><col class="w274"><col></colgroup>
    <tr><td colspan="3" class="dmosp-hd dmosp-h44 dmosp-s">${esc(L.controles_titre)}</td><td class="dmosp-hd dmosp-s">${esc(L.controles_obs_titre)}</td></tr>
    ${controles}
  </table>

  <table class="dmosp-t dmosp-sign">
    <colgroup><col class="w24"><col class="w76"><col class="w24"><col></colgroup>
    <tr><td colspan="2" class="dmosp-hd dmosp-h44">${esc(L.redacteur)}</td><td colspan="2" class="dmosp-hd">${esc(L.coordinateur)}</td></tr>
    <tr><td>${esc(L.nom)}</td><td class="dmosp-v"></td><td>${esc(L.nom)}</td><td class="dmosp-v"></td></tr>
    <tr><td>${esc(L.date_sig)}</td><td class="dmosp-v"></td><td>${esc(L.date_sig)}</td><td class="dmosp-v"></td></tr>
    <tr class="dmosp-sg"><td>${esc(L.signature)}</td><td class="dmosp-v"></td><td>${esc(L.signature)}</td><td class="dmosp-v"></td></tr>
  </table>

  <table class="dmosp-t">
    <tr><td class="dmosp-bande">${esc(a.bandeau)}</td></tr>
    <tr><td class="dmosp-avert">${esc(L.avertissement)}<br>${esc(L.avertissement_2)} · ${esc(L.pied_signature)}</td></tr>
  </table>`;
}

const estInoxLike = (comp) => {
  const v = (e) => Number(comp?.[e]) || 0;
  return v("Cr") >= 10.5 || v("Ni") >= 8;
};

// --- Synthèses (alerte thermique, bandeau) --------------------------------------
function synthesePrechauffe(d) {
  const V = L.val;
  if (d.type === "inox") return { oui: V.non, tmini: V.sans_objet, duree: V.sans_objet };
  if (d.type === "heterogene") return { oui: null, tmini: null, duree: null };
  const lignes = d.prechauffe?.lignes || [];
  const tps = lignes.map((l) => l.tp).filter(Number.isFinite);
  if (!lignes.length) return { oui: null, tmini: null, duree: null };
  const max = tps.length ? Math.max(...tps) : null;
  return max != null && max > 0
    ? { oui: V.oui, tmini: String(Math.round(max)), duree: null }
    : { oui: V.non, tmini: V.sans_objet, duree: V.sans_objet };
}

function texteAlerte(d, a) {
  const N = L.note;
  const morceaux = [];
  if (d.type === "heterogene") morceaux.push(`<b>${esc(N.heterogene)}</b>`);
  else if (d.type === "inox") morceaux.push(esc(N.inox));
  else {
    const lignes = d.prechauffe?.lignes || [];
    morceaux.push(esc(lignes.length
      ? modele(N.carbone, {
        methode: L[`methode_${d.prechauffe.methode}`] || d.prechauffe.methode || "",
        liste: lignes.map((l) => `${nomSchema(l.designation)} ${l.tpTexte}`).join(" ; "),
      })
      : N.carbone_vide));
  }
  if (d.type !== "carbone") {
    if (!d.C) morceaux.push(esc(N.sans_apport));
    else if (a.passes[0]?.niveau === "hors") morceaux.push(`<b>${esc(N.hors)}</b>`);
    else if (a.seuil) {
      morceaux.push(`<b>${esc(modele(N.seuil, { seuil: pct(a.seuil.total), zone: nomZone(a.seuil.zone) }))}</b>`);
    }
  }
  return morceaux.join(" ");
}

function texteBandeau(d, a) {
  if (d.type === "carbone") {
    return modele(L.bandeau_carbone, {
      liste: [d.A, d.B].map((m) => `${nomSchema(m.designation)} ${dec(ceIIW(m.comp), 3)}`).join(" · "),
    });
  }
  if (!d.C) return `${modele(L.bandeau, { passes: "" })}${L.note.sans_apport}`;
  const groupes = [];
  a.passes.forEach((p, i) => {
    const cle = `${pct(p.dA)}/${pct(p.dB)}/${pct(p.dC)}`;
    const prec = groupes.at(-1);
    if (prec && prec.cle === cle) { prec.fin = i; return; }
    groupes.push({ cle, debut: i, fin: i, p });
  });
  const textes = groupes.map((g) => {
    const role = g.debut === g.fin
      ? L[`role_${g.p.role}`]
      : modele(L.passes_groupe, { a: g.debut + 1, b: g.fin + 1 });
    return modele(L.bandeau_passe, {
      role: role.charAt(0).toUpperCase() + role.slice(1),
      dil: `${pct(g.p.dA)} / ${pct(g.p.dB)} / ${pct(g.p.dC)}`,
      cr: dec(g.p.cr, 2), ni: dec(g.p.ni, 2), zone: nomZone(g.p.zone),
      ferrite: g.p.ferrite != null && g.p.zone === "AF" ? modele(L.bandeau_ferrite, { f: dec(g.p.ferrite, 1) }) : "",
      niveau: L.niveau[g.p.niveau] || g.p.niveau,
    });
  });
  if (a.seuil) textes.push(modele(L.bandeau_seuil, { seuil: pct(a.seuil.total) }));
  return modele(L.bandeau, { passes: textes.join(" · ") });
}

// --- Verso : diagramme de Schaeffler, palette impression -----------------------
function hsl(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let s = 0, hue = 0;
  if (max !== min) {
    const dd = max - min;
    s = l > 0.5 ? dd / (2 - max - min) : dd / (max + min);
    hue = max === r ? (g - b) / dd + (g < b ? 6 : 0) : max === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    hue *= 60;
  }
  return { h: hue, s, l };
}
const assombrir = (hex) => {
  const c = hsl(hex);
  return c ? `hsl(${Math.round(c.h)}, ${Math.round(c.s * 100)}%, 24%)` : hex;
};
const clair = (hex) => (hsl(hex)?.l ?? 0) > 0.6;
const sombre = (hex) => (hsl(hex)?.l ?? 1) < 0.2;

// Le diagramme écran est dessiné pour le fond sombre du site. Sur papier
// blanc : textes clairs assombris, halos et fonds d'étiquette en blanc,
// traits clairs assombris. Les couleurs de zones et de bandes sont gardées.
function paletteImpression(svg) {
  for (const el of svg.querySelectorAll("*")) {
    const tag = el.tagName.toLowerCase();
    const fill = el.getAttribute("fill");
    const stroke = el.getAttribute("stroke");
    if (tag === "text" || tag === "tspan") {
      if (fill && clair(fill)) el.setAttribute("fill", assombrir(fill));
      if (stroke) el.setAttribute("stroke", "#ffffff");
      continue;
    }
    if (tag === "rect" && fill && sombre(fill)) el.setAttribute("fill", "#ffffff");
    if (stroke && ["line", "polyline", "path"].includes(tag) && clair(stroke)) {
      el.setAttribute("stroke", assombrir(stroke));
    }
  }
}

function construireDiagrammeVerso(d, a, zones) {
  // getBBox() (étiquettes du diagramme) exige un SVG rendu : construction
  // dans un hôte hors écran, puis déplacement dans la fiche.
  const hote = document.createElement("div");
  hote.className = "dmosp-hote-mesure";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "schaeffler-verso";
  svg.setAttribute("class", "dmosp-diagramme");
  hote.appendChild(svg);
  document.body.appendChild(hote);

  const diag = creerDiagramme(svg, zones, { cr: zones._meta.axes.cr_eq, ni: zones._meta.axes.ni_eq }, { isoLabels: true });
  const pos = (comp) => [crEqSchaeffler(comp), niEqSchaeffler(comp)];
  const pA = pos(d.A.comp);
  const pB = pos(d.B.comp);
  const pD = pos(melangeBases(d.A.comp, d.B.comp, d.dA, d.dB));
  const points = [
    { cr: pA[0], ni: pA[1], forme: "cercle", couleur: "#4ade80", etiquette: "MB1", etiquetteTaille: 9 },
    { cr: pB[0], ni: pB[1], forme: "cercle", couleur: "#fb923c", etiquette: "MB2", etiquetteTaille: 9, etiquetteDx: -9, etiquetteAncre: "end" },
    { cr: pD[0], ni: pD[1], forme: "carre", couleur: "#cbd5e1", etiquette: "MB1+MB2", etiquetteTaille: 8.5 },
  ];
  const lignes = [{ de: pA, a: pB, pointille: true, couleur: "#ffffff", opacite: 0.7, epaisseur: 1.2 }];
  if (d.C) {
    const pC = pos(d.C.comp);
    points.push({ cr: pC[0], ni: pC[1], forme: "cercle", couleur: "#c084fc", etiquette: "Apport", etiquetteTaille: 9 });
    lignes.push({ de: pD, a: pC, couleur: "#e9d5ff", epaisseur: 1.6, opacite: 0.9, arrondi: true });
    const vus = new Map();
    a.passes.forEach((p, i) => {
      const cle = `${p.cr.toFixed(3)}|${p.ni.toFixed(3)}`;
      if (vus.has(cle)) { vus.get(cle).fin = i + 1; return; }
      vus.set(cle, { p, debut: i + 1, fin: i + 1 });
    });
    for (const { p, debut, fin } of vus.values()) {
      points.push({
        cr: p.cr, ni: p.ni, forme: "triangle", couleur: "#f87171",
        etiquette: debut === fin ? `P${debut}` : `P${debut}-P${fin}`,
        etiquetteTaille: 9, etiquetteDy: 16,
      });
    }
  }
  diag.majDynamique(points, lignes);
  paletteImpression(svg);
  hote.remove();
  return svg;
}

function construireVerso(conteneur, d, a, zones) {
  const passesTexte = a.passes.length && d.C
    ? texteBandeau(d, a).replace(/^[^:]+:\s*/, "")
    : L.verso_sans_apport;
  conteneur.innerHTML = `<div class="dmosp-cadre">
    <table class="dmosp-t dmosp-verso-entete">
      <colgroup><col class="w60"><col><col class="w56"></colgroup>
      <tr>
        <td class="dmosp-logo dmosp-logo--petit"><div class="dmosp-logo-in"><div class="dmosp-logo-s">S</div>
          <div><div class="dmosp-logo-1">www.</div><div class="dmosp-logo-2">soudabilite.com</div></div></div></td>
        <td class="dmosp-titre">${esc(L.verso_titre)}<div class="dmosp-verso-rappel">${esc(modele(L.verso_rappel, { numero: a.numero, date: d.date }))}</div></td>
        <td class="dmosp-v dmosp-b">${esc(`${L.page} 2 / 2`)}</td>
      </tr>
    </table>
    <div class="dmosp-verso-diag"></div>
    <div class="dmosp-verso-lecture">
      <p><b>${esc(L.verso_lecture)} :</b> ${esc(passesTexte)}</p>
      ${a.alerteTexte ? `<p>${a.alerte}</p>` : ""}
      <p>${esc(L.verso_points)}</p>
      <p>${esc(L.verso_zones)}</p>
    </div>
    <div class="dmosp-verso-pied">${esc(L.avertissement)}<br>${esc(L.pied_signature)}</div></div>`;
  conteneur.querySelector(".dmosp-verso-diag").appendChild(construireDiagrammeVerso(d, a, zones));
}

// --- API -----------------------------------------------------------------------
// d : données de l'écran (parametres.js + vue_analyse.js). Construit le recto
// et, hors assemblage carbone/carbone (Schaeffler masqué, décision #32), le
// verso. Renvoie le nombre de pages.
export async function construireDmosP(fiche, d, zones) {
  await libelles();
  const recto = fiche.querySelector('[data-dmosp="recto"]');
  const verso = fiche.querySelector('[data-dmosp="verso"]');
  const avecVerso = d.type !== "carbone";
  const dilutions = dilutionsParPasse(d.procede, d.dA, d.dB, d.nbPasses);
  const passes = d.C ? analysePasses(d.A.comp, d.B.comp, d.C.comp, dilutions, zones) : [];
  const a = {
    pages: avecVerso ? 2 : 1,
    numero: numeroDmosP(d.procede, d.type),
    dilutions,
    passes,
    seuil: d.C ? seuilBascule(d.A.comp, d.B.comp, d.C.comp, d.dA, d.dB, zones) : null,
    energies: energiesJcm(d.reglages, d.procede),
    champs: champsProcede(d.procede, { type: d.type, assemblage: d.assemblage }),
    controles: regleControles({
      compA: d.A.comp, compB: d.B.comp, type: d.type,
      epaisseur: Math.max(...[d.epA, d.epB].filter(Number.isFinite)),
    }),
  };
  a.prechauffe = synthesePrechauffe(d);
  a.alerte = texteAlerte(d, a);
  a.alerteTexte = a.alerte;
  a.bandeau = texteBandeau(d, a);

  recto.innerHTML = `<div class="dmosp-cadre">${construireRecto(d, a)}</div>`;
  recto.classList.toggle("dmosp-page--suite", avecVerso);
  verso.hidden = !avecVerso;
  if (avecVerso) construireVerso(verso, d, a, zones);
  else verso.replaceChildren();
  return a.pages;
}

