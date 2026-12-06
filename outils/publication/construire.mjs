// Construit la version publiée du site dans _site/.
//
// Le dépôt garde un code commenté et lisible. Le site ne sert que la
// version réduite : JavaScript et CSS minifiés sans commentaires, HTML sans
// commentaires, JSON compacté. Chaque fichier local est appelé avec une
// empreinte de son contenu (?v=xxxxxxxx) : une modification se propage
// toute seule au navigateur et au service worker, et un même module n'est
// plus chargé deux fois sous deux numéros de version différents.
//
// Usage : node outils/publication/construire.mjs   (esbuild requis)

import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, posix } from "node:path";
import { transform } from "esbuild";

const RACINE = resolve(dirname(new URL(import.meta.url).pathname), "../..");
const SORTIE = join(RACINE, "_site");

// Fichiers et dossiers de travail, jamais publiés.
const EXCLUS = new Set([
  ".git", ".github", ".gitignore", "node_modules", "_site", "tests", "outils",
  "cloudflare", "fiches_trcs", "_config.yml", "package.json", "package-lock.json",
  "LICENSE",
]);
const exclu = (nom) => EXCLUS.has(nom) || nom.endsWith(".md");

async function lister(dossier) {
  const fichiers = [];
  for (const entree of await readdir(dossier, { withFileTypes: true })) {
    if (exclu(entree.name)) continue;
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) fichiers.push(...(await lister(chemin)));
    else fichiers.push(chemin);
  }
  return fichiers;
}

const empreinte = (contenu) => createHash("sha256").update(contenu).digest("hex").slice(0, 10);
const web = (chemin) => "/" + relative(SORTIE, chemin).split("\\").join("/");

// Imports statiques et dynamiques d'un module : from "...", import "...", import("...").
const MOTIF_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"'?]+\.js)(\?v=[^"']*)?\2/g;

async function main() {
  await rm(SORTIE, { recursive: true, force: true });
  const fichiers = await lister(RACINE);
  for (const f of fichiers) {
    const cible = join(SORTIE, relative(RACINE, f));
    await mkdir(dirname(cible), { recursive: true });
    await cp(f, cible);
  }
  const publies = fichiers.map((f) => join(SORTIE, relative(RACINE, f)));
  const empreintes = new Map(); // chemin web -> empreinte du contenu final

  // 1. CSS et JSON.
  for (const f of publies) {
    const ext = extname(f);
    if (ext === ".css") {
      const { code } = await transform(await readFile(f, "utf8"), { loader: "css", minify: true, legalComments: "none" });
      await writeFile(f, code);
      empreintes.set(web(f), empreinte(code));
    } else if (ext === ".json" || ext === ".webmanifest") {
      const brut = await readFile(f, "utf8");
      try { await writeFile(f, JSON.stringify(JSON.parse(brut))); } catch { /* fichier non JSON : copié tel quel */ }
    }
  }

  // 2. Modules JS, dépendances d'abord : l'empreinte d'un module inclut
  //    celles de ses imports, une correction remonte toute la chaîne.
  const sources = new Map();
  for (const f of publies.filter((x) => extname(x) === ".js")) sources.set(f, await readFile(f, "utf8"));
  const enCours = new Set();
  async function traiter(f) {
    if (empreintes.has(web(f))) return;
    if (enCours.has(f)) throw new Error(`Import circulaire : ${web(f)}`);
    enCours.add(f);
    let code = sources.get(f);
    const deps = [...code.matchAll(MOTIF_IMPORT)].map((m) => resolve(dirname(f), m[3]));
    for (const d of deps) if (sources.has(d)) await traiter(d);
    code = code.replace(MOTIF_IMPORT, (tout, avant, q, chemin) => {
      const h = empreintes.get(web(resolve(dirname(f), chemin)));
      return h ? `${avant}${q}${chemin}?v=${h}${q}` : `${avant}${q}${chemin}${q}`;
    });
    const sortie = await transform(code, { loader: "js", minify: true, legalComments: "none", target: "es2020" });
    await writeFile(f, sortie.code);
    empreintes.set(web(f), empreinte(sortie.code));
    enCours.delete(f);
  }
  for (const f of sources.keys()) await traiter(f);

  // 3. HTML : commentaires retirés hors scripts, appels locaux versionnés.
  for (const f of publies.filter((x) => extname(x) === ".html")) {
    let html = await readFile(f, "utf8");
    const morceaux = html.split(/(<script\b[\s\S]*?<\/script>)/i);
    html = morceaux.map((m, i) => (i % 2 ? m : m.replace(/<!--(?!\[if)[\s\S]*?-->/g, ""))).join("");
    html = html.replace(/((?:src|href)=")([^"#?]+\.(?:js|css))(\?v=[^"]*)?"/g, (tout, attr, chemin) => {
      if (/^(https?:)?\/\//.test(chemin)) return tout;
      const absolu = chemin.startsWith("/") ? chemin : posix.join(posix.dirname(web(f)), chemin);
      const h = empreintes.get(absolu);
      return h ? `${attr}${chemin}?v=${h}"` : tout;
    });
    html = html.replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n").replace(/^\s+/, "");
    await writeFile(f, html);
  }

  console.log(`Site construit : ${publies.length} fichiers, ${empreintes.size} versionnés.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
