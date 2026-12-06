// Tests des moteurs carbone et des règles de présélection (décision #37,
// audit du 05/12/2026). Cas de référence tirés de data.json.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { indiceSoudabilite, ceqBWRA, tpBWRA, CEQ_INDICE_TABLE } from "../assets/js/core/bwra.js";
import {
  ceIIW, ceqSeferian, ceqSeferianCompense, tpSeferian, classeSoudabiliteCE,
} from "../assets/js/core/carbone_eq.js";
import { energieNominale, energieCorrigee } from "../assets/js/core/energie.js";
import { recommanderTungstene, diametreEEConseille } from "../assets/js/core/reglages.js";
import { verdictSchaeffler, ferriteSchaeffler } from "../assets/js/core/schaeffler.js";

const banque = JSON.parse(await readFile(new URL("../assets/data/data.json", import.meta.url)));
const zones = JSON.parse(await readFile(new URL("../assets/data/zones_schaeffler.json", import.meta.url)));
const base = (prefixe) => banque.metaux_base.find((m) => m.designation.startsWith(prefixe));

// 1. Table BWRA : plus aucun trou entre deux paliers. Toute valeur au-dessus
// du premier palier reçoit un indice au moins égal à celui du palier inférieur.
for (const type of ["rutile", "basique"]) {
  const lettres = CEQ_INDICE_TABLE[type].map(([, , l]) => l);
  let precedent = 0;
  for (let c = 0; c <= 0.6; c += 0.001) {
    const rang = lettres.indexOf(indiceSoudabilite(Number(c.toFixed(3)), type));
    assert.ok(rang >= precedent, `${type} : indice en recul à Ceq ${c.toFixed(3)}`);
    precedent = rang;
  }
}
// Cas de l'audit : S355 K2 en rutile ne retombe plus sur l'indice A.
const s355k2 = base("S 355 K2");
assert.equal(Number(ceqBWRA(s355k2.composition).toFixed(3)), 0.28);
assert.notEqual(indiceSoudabilite(ceqBWRA(s355k2.composition), "rutile"), "A");
assert.equal(indiceSoudabilite(0.235, "rutile"), indiceSoudabilite(0.24, "rutile"));
// Une rutile (plus d'hydrogène) ne demande jamais moins qu'une basique.
for (const m of banque.metaux_base) {
  const q = ceqBWRA(m.composition);
  const r = tpBWRA(q, "rutile", [20, 20], 3.2).valeur ?? 0;
  const b = tpBWRA(q, "basique", [20, 20], 3.2).valeur ?? 0;
  assert.ok(r >= b, `${m.designation} : rutile ${r} °C < basique ${b} °C`);
}

// 2. Carbone équivalent et Séférian : valeurs de référence (DMOS-P du 26/11).
const p265 = base("P265GH");
assert.equal(ceIIW(p265.composition).toFixed(3), "0.279");
assert.equal(ceqSeferian(p265.composition).toFixed(3), "0.227");
assert.equal(ceqSeferianCompense(p265.composition, 3).toFixed(3), "0.230");
assert.equal(tpSeferian(ceqSeferianCompense(p265.composition, 3)), null);
assert.equal(ceIIW(s355k2.composition).toFixed(3), "0.467");

// 3. Échelle indicative CE_IIW (5 classes, bornes jointives).
assert.equal(classeSoudabiliteCE(0.30), "excellente");
assert.equal(classeSoudabiliteCE(0.35), "excellente");
assert.equal(classeSoudabiliteCE(0.38), "tres_bonne");
assert.equal(classeSoudabiliteCE(0.45), "bonne");
assert.equal(classeSoudabiliteCE(0.467), "moyenne");
assert.equal(classeSoudabiliteCE(0.52), "mediocre");
assert.equal(classeSoudabiliteCE(NaN), null);

// 4. Énergie : E = 60·U·I/V, Q = k·E (cas TIG du DMOS-P de référence).
const en = energieNominale(13, 75, 12);
assert.equal(Math.round(en.kJ_mm * 1e4), 4875); // 4 875 J/cm = 0,4875 kJ/mm
assert.equal(Math.round(energieCorrigee(en.kJ_mm, "141") * 1e4), 2925);

// 5. Présélections atelier (décision #37).
const tung = banque.electrodes_tungstene;
assert.equal(recommanderTungstene(tung, { intensite: 75, epaisseur: 3 }).designation, "WL20 Ø1.6 (bleu)");
assert.equal(recommanderTungstene(tung, { intensite: 120, epaisseur: 5 }).designation, "WL20 Ø2.0 (bleu)");
assert.equal(recommanderTungstene(tung, { intensite: 50, epaisseur: 2 }).designation, "WL20 Ø1.6 (bleu)");
assert.equal(diametreEEConseille(2), 2.0);
assert.equal(diametreEEConseille(3), 2.5);
assert.equal(diametreEEConseille(5), 3.2);
assert.equal(diametreEEConseille(10), 4.0);
assert.equal(diametreEEConseille(20), 5.0);
assert.equal(diametreEEConseille(0), null);

// 6. Vigilance sous 5 % de ferrite en zone acceptable : niveau inchangé.
let trouve = false;
for (let cr = 18; cr <= 25 && !trouve; cr += 0.1) {
  for (let ni = 8; ni <= 16 && !trouve; ni += 0.05) {
    const v = verdictSchaeffler(cr, ni, {}, zones.zones, zones.zone_s);
    const fer = ferriteSchaeffler(cr, ni);
    if (v.niveau === "acceptable" && fer < 5) {
      assert.deepEqual(v.risques, ["vigilance_chaud"]);
      trouve = true;
    }
  }
}
assert.ok(trouve, "aucun point acceptable sous 5 % de ferrite trouvé");
assert.deepEqual(verdictSchaeffler(22.5, 13, {}, zones.zones, zones.zone_s).risques, []);

console.log("thermique.test.mjs : OK");

// Soudure d'angle : la pièce traversante compte deux fois dans le TSN
// (trois chemins de chaleur). 20 + 20 + 20 = 60 mm → TSN 10 au lieu de 6,7.
{
  const { tsn } = await import("../assets/js/core/bwra.js");
  assert.equal(tsn([20, 20, 20]), 10);
  const bout = tpBWRA(0.38, "rutile", [20, 20], 3.2);
  const angle = tpBWRA(0.38, "rutile", [20, 20, 20], 3.2);
  assert.ok(angle.valeur >= bout.valeur, "l'angle ne doit jamais demander moins de préchauffage");
  assert.equal(tpBWRA(0.10, "rutile", [3, 3], 3.2).cas, "degourdissement");
  console.log("thermique.test.mjs (angle) : OK");
}
