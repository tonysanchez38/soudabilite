// Tests du moteur DMOS-P (core/dmos_p.js) - décision #36.
// Cas de référence : P265GH + 304 L + INERTROD 309L Si, TIG 141, 3 mm,
// bords droits, dilution suggérée 15/15/70 (DMOS-P-141-HET-01 publié).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  numeroDmosP, rolesPasses, dilutionsParPasse, analysePasses, seuilBascule,
  energiesJcm, champsProcede, regleControles, estAustenitique, PASSES_MAX, couchesAngle,
} from "../assets/js/core/dmos_p.js";
import { dilutionParDefaut } from "../assets/js/core/dilution.js";
import { intensiteTIG, tension, energieNominale, energieCorrigee } from "../assets/js/core/energie.js";

const zones = JSON.parse(await readFile(new URL("../assets/data/zones_schaeffler.json", import.meta.url), "utf8"));
const banque = JSON.parse(await readFile(new URL("../assets/data/data.json", import.meta.url), "utf8"));
const base = (s) => banque.metaux_base.find((m) => m.designation.includes(s)).composition;
const apport = (s) => banque.metaux_apport.find((m) => m.designation.includes(s)).composition;
const proche = (a, b, tol = 0.006) => assert.ok(Math.abs(a - b) <= tol, `${a} attendu ${b}`);

const P265 = base("P265GH");
const L304 = base("304 L");
const C309 = apport("INERTROD 309L Si");

// Numérotation et rôles des passes.
assert.equal(numeroDmosP("141", "heterogene"), "DMOS-P-141-HET-01");
assert.equal(numeroDmosP("111", "inox"), "DMOS-P-111-HOM-01");
assert.deepEqual(rolesPasses(1), ["unique"]);
assert.deepEqual(rolesPasses(2), ["racine", "finition"]);
assert.deepEqual(rolesPasses(5), ["racine", "remplissage", "remplissage", "remplissage", "finition"]);
assert.equal(rolesPasses(9).length, PASSES_MAX);
// Angle : rôle par couche de cordons juxtaposés (1 ; 2-3 ; ...).
assert.deepEqual(rolesPasses(3, "FW"), ["racine", "finition", "finition"]);
assert.deepEqual(rolesPasses(5, "FW"), ["racine", "remplissage", "remplissage", "finition", "finition"]);
assert.deepEqual(couchesAngle(4), [1, 3]);
assert.equal(dilutionsParPasse("141", 0.2, 0.1, 3, "FW")[2].role, "finition");

// Dilution : passe 1 = saisie (suggestion bords droits TIG = 15/15/70),
// passes suivantes = borne basse 141 (15 % total), partage A/B conservé.
const sug = dilutionParDefaut("141", "BW", "droit");
assert.deepEqual([sug.dA, sug.dB, sug.dC].map((x) => Math.round(x)), [15, 15, 70]);
const dil = dilutionsParPasse("141", 0.15, 0.15, 2);
proche(dil[0].dC, 0.70); proche(dil[1].dA, 0.075); proche(dil[1].dC, 0.85);
const dil5 = dilutionsParPasse("141", 0.15, 0.15, 5);
assert.equal(dil5.length, 5);
proche(dil5[4].dC, 0.85);
// Saisie déjà sous la borne basse : reprise telle quelle.
proche(dilutionsParPasse("141", 0.05, 0.05, 2)[1].dC, 0.90);

// Analyse par passe : valeurs du DMOS-P publié.
const [racine, finition] = analysePasses(P265, L304, C309, dil, zones);
proche(racine.cr, 20.59, 0.01); proche(racine.ni, 11.93, 0.01);
assert.equal(racine.zone, "AF"); proche(racine.ferrite, 8.0, 0.05); assert.equal(racine.niveau, "ideal");
proche(finition.cr, 22.93, 0.01); proche(finition.ni, 12.79, 0.01); proche(finition.ferrite, 12.0, 0.05);

// Seuil de bascule : sort des zones admises entre 30 et 40 % (A+M+F).
const seuil = seuilBascule(P265, L304, C309, 0.15, 0.15, zones);
assert.ok(seuil && seuil.total > 0.30 && seuil.total <= 0.40, JSON.stringify(seuil));
assert.equal(seuil.zone, "AMF");

// Énergies : 75 A, U du moteur, 12 cm/min => E 4 875 J/cm, Q 2 925 J/cm.
const I = intensiteTIG(3, "heterogene", "BW");
const U = tension("141", I);
const En = energieNominale(U, I, 12).kJ_mm;
const e = energiesJcm({ energieNominale: En, energieCorrigee: energieCorrigee(En, "141") }, "141");
assert.equal(I, 75); assert.equal(e.E, 4875); assert.equal(e.Q, 2925); assert.equal(e.k, 0.6);
assert.deepEqual(energiesJcm({}, "141"), { E: null, Q: null, k: 0.6 });

// Champs procédé : rien d'inventé hors des cas sans ambiguïté.
const tig = champsProcede("141", { type: "heterogene", assemblage: "BW" });
assert.equal(tig.polarite, "polarite_negative");
assert.equal(tig.gazEnvers, "gaz_i1");
const ee = champsProcede("111", { type: "carbone", assemblage: "BW" });
assert.equal(ee.polarite, null); assert.equal(ee.etuvage, null); assert.equal(ee.gazEndroit, "sans_objet");
assert.equal(champsProcede("135", { type: "carbone" }).methode, "methode_sa");

// Contrôles : 304 L austénitique => ressuage OUI, magnétoscopie NON.
assert.ok(estAustenitique(L304)); assert.ok(!estAustenitique(P265));
const cnd = Object.fromEntries(regleControles({ compA: P265, compB: L304, epaisseur: 3, type: "heterogene" }).map((c) => [c.id, c]));
assert.equal(cnd.ressuage.oui, true); assert.equal(cnd.magneto.oui, false); assert.equal(cnd.magneto.obs, "obs_magneto_na");
assert.equal(cnd.radio.obs, "obs_radio_mince"); assert.equal(cnd.pliage.obs, "obs_pliage_het");
const cndC = Object.fromEntries(regleControles({ compA: P265, compB: P265, epaisseur: 12, type: "carbone" }).map((c) => [c.id, c]));
assert.equal(cndC.magneto.oui, true); assert.equal(cndC.ressuage.oui, false); assert.equal(cndC.radio.obs, "obs_radio");

console.log("dmos_p.test.mjs : OK");
