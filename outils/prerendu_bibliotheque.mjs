// Écrit dans les deux pages bibliothèque (FR et EN) le contenu lu par les
// moteurs de recherche avant l'exécution du JavaScript : une ligne par
// nuance, sans le détail de composition (ouvert au clic par banque.js).
// Mêmes colonnes et même tri que banque.js, procédés 111 et 141 seulement.
//
// Usage : node outils/prerendu_bibliotheque.mjs

import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { crEqSchaeffler, niEqSchaeffler } from "../assets/js/core/equivalents.js";
import { bucketsDetectes } from "../assets/js/core/selection_apport.js";

const RACINE = resolve(dirname(new URL(import.meta.url).pathname), "..");
const lire = async (p) => JSON.parse(await readFile(resolve(RACINE, p), "utf8"));
const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (x) => (Number.isFinite(x) ? x.toFixed(2) : "-");

const banque = await lire("assets/data/data.json");

function table(id, metaux, L) {
  const entetes = [L.col_designation, L.col_groupe_iso, L.col_creq, L.col_nieq, ""].map((h) => `<th>${echapper(h)}</th>`).join("");
  const lignes = metaux.map((m) => {
    const cellules = [
      [L.col_designation, m.designation],
      [L.col_groupe_iso, m.groupe_iso_15608 ?? L.non_applicable],
      [L.col_creq, fmt(crEqSchaeffler(m.composition))],
      [L.col_nieq, fmt(niEqSchaeffler(m.composition))],
    ].map(([l, v]) => `<td data-label="${echapper(l)}">${echapper(v)}</td>`).join("");
    return `                  <tr>${cellules}<td><button type="button" class="btn-lien">${echapper(L.detail_ajouter)}</button></td></tr>`;
  }).join("\n");
  return `            <div class="tableau-defilant" id="${id}">
              <table class="tableau tableau--banque">
                <thead><tr>${entetes}</tr></thead>
                <tbody>
${lignes}
                </tbody>
              </table>
            </div>`;
}

function remplacer(html, cle, contenu) {
  const debut = html.indexOf(`<div data-banque="${cle}">`);
  const fin = html.indexOf("\n          </div>\n        </section>", debut);
  if (debut < 0 || fin < 0) throw new Error(`Bloc ${cle} introuvable`);
  return `${html.slice(0, debut)}<div data-banque="${cle}">\n${contenu}${html.slice(fin)}`;
}

for (const [page, langue] of [["bibliotheque-materiaux.html", "fr"], ["en/materials-library.html", "en"]]) {
  const L = (await lire(`assets/i18n/${langue}.json`)).banque;
  let html = await readFile(resolve(RACINE, page), "utf8");
  html = remplacer(html, "base", table("table-base", banque.metaux_base, L));
  const apports = [["111", L.groupe_111], ["141", L.groupe_141]].map(([bucket, titre]) => {
    const liste = banque.metaux_apport.filter((a) => bucketsDetectes(a).includes(bucket));
    return `            <h3 class="tableau-groupe__titre">${echapper(titre)}</h3>\n${table(`table-apport-${bucket}`, liste, L)}`;
  }).join("\n");
  html = remplacer(html, "apport", apports);
  await writeFile(resolve(RACINE, page), html);
  console.log(`${page} : ${banque.metaux_base.length} bases, contenu pré-rendu à jour`);
}
