// Ergonomie de la page d'analyse (décision #38).
//
// 1. Bascule Atelier / Coordinateur. Atelier : réglages AUTO en lecture seule,
//    cartes avancées masquées (dilution, énergie détaillée, synthèse, DMOS-P),
//    au plus 3 apports. Coordinateur : tous les champs, curseurs liés, 5 apports.
//    Choix lu dans l'URL (?mode=atelier) puis dans localStorage, Coordinateur
//    par défaut. Le diagramme de Schaeffler n'est pas modifié.
// 2. Puces (boutons) à la place des listes déroulantes courtes, pour le
//    smartphone. La liste native reste la source de vérité : un clic écrit sa
//    valeur et déclenche « change », donc parametres.js n'est pas modifié.
// 3. Curseurs I / U / Vs liés entre eux (mode Coordinateur) : bouger un
//    curseur passe en réglage PERSONNALISÉ et la propagation existante
//    (core/reglages.js, propagerReglages) recalcule l'énergie.
//
// Aucune chaîne en dur : libellés lus dans i18n (fonction t passée à init).

const CLE = "soudabilite.modeUI";
const MODES = ["atelier", "coordinateur"];
const LISTES_PUCES = ["procede", "enrobage", "diametre", "position", "assemblage", "chanfrein"];
const CURSEURS = [
  { id: "reglage-i", min: 10, max: 300, pas: 1 },
  { id: "reglage-u", min: 8, max: 32, pas: 0.1 },
  { id: "vitesse", min: 2, max: 40, pas: 0.5 },
];

let t = (cle) => cle;

function lireMode() {
  const url = new URLSearchParams(location.search).get("mode");
  if (MODES.includes(url)) return url;
  try {
    const memo = localStorage.getItem(CLE);
    if (MODES.includes(memo)) return memo;
  } catch { /* stockage indisponible : valeur par défaut */ }
  return "coordinateur";
}

function appliquerMode(mode, annoncer = true) {
  document.body.dataset.modeUi = mode;
  try { localStorage.setItem(CLE, mode); } catch { /* sans effet */ }
  document.querySelectorAll("[data-mode-choix]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.modeChoix === mode));
  });
  const aide = document.querySelector("[data-mode-aide]");
  if (aide) aide.textContent = t(`mode.aide_${mode}`);
  const titre = document.querySelector('[data-carte="apports"] .bloc__titre');
  if (titre) titre.textContent = t(mode === "atelier" ? "analyse.carte_apports_atelier" : "analyse.carte_apports");
  if (annoncer) document.dispatchEvent(new CustomEvent("mode-ui", { detail: mode }));
}

function creerBascule() {
  const intro = document.querySelector(".param-intro");
  if (!intro || document.querySelector("[data-mode-bascule]")) return;
  const bloc = document.createElement("div");
  bloc.className = "mode-bascule";
  bloc.dataset.modeBascule = "";
  const groupe = document.createElement("div");
  groupe.className = "puces puces--mode";
  groupe.setAttribute("role", "group");
  groupe.setAttribute("aria-label", t("mode.label"));
  MODES.forEach((m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "puce";
    b.dataset.modeChoix = m;
    b.textContent = t(`mode.${m}`);
    b.addEventListener("click", () => appliquerMode(m));
    groupe.appendChild(b);
  });
  const aide = document.createElement("p");
  aide.className = "note";
  aide.dataset.modeAide = "";
  bloc.append(groupe, aide);
  intro.appendChild(bloc);
}

// --- Puces -----------------------------------------------------------------
function dessinerPuces(select, conteneur) {
  const options = [...select.options].filter((o) => !o.disabled && o.value !== "");
  conteneur.replaceChildren(...options.map((o) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "puce";
    // Positions : le code ISO 6947 suffit à l'atelier (PA, PF...), le libellé
    // complet reste en infobulle et pour les lecteurs d'écran.
    const court = select.id === "position" && o.value;
    b.textContent = court ? o.value : o.textContent;
    if (court) { b.title = o.textContent; b.setAttribute("aria-label", o.textContent); }
    b.dataset.valeur = o.value;
    b.setAttribute("aria-pressed", String(o.value === select.value));
    b.addEventListener("click", () => {
      if (select.value === o.value) return;
      select.value = o.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      majPressees(select, conteneur);
    });
    return b;
  }));
}

function majPressees(select, conteneur) {
  conteneur.querySelectorAll(".puce").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.valeur === select.value));
  });
  // Libellé complet de la position retenue, lisible aussi sur mobile.
  const libelle = conteneur.nextElementSibling;
  if (libelle?.dataset.pucesLibelle != null) libelle.textContent = select.selectedOptions[0]?.textContent || "";
}

function creerPuces() {
  LISTES_PUCES.forEach((id) => {
    const select = document.getElementById(id);
    if (!select || select.dataset.puces) return;
    select.dataset.puces = "1";
    select.classList.add("select-masque");
    const conteneur = document.createElement("div");
    conteneur.className = "puces";
    conteneur.setAttribute("role", "group");
    const label = document.querySelector(`label[for="${id}"]`);
    if (label) conteneur.setAttribute("aria-label", label.textContent.trim());
    select.after(conteneur);
    if (id === "position") {
      const libelle = document.createElement("p");
      libelle.className = "champ__aide";
      libelle.dataset.pucesLibelle = "";
      conteneur.after(libelle);
    }
    dessinerPuces(select, conteneur);
    majPressees(select, conteneur);
    // Options remplacées par parametres.js (changement de procédé, i18n).
    new MutationObserver(() => dessinerPuces(select, conteneur))
      .observe(select, { childList: true, subtree: true, characterData: true });
    select.addEventListener("change", () => majPressees(select, conteneur));
    // Valeur écrite par programme sans événement : resynchronisée au recalcul.
    document.addEventListener("reglages-maj", () => majPressees(select, conteneur));
  });
}

// --- Curseurs liés ---------------------------------------------------------
function creerCurseurs() {
  const modeSelect = document.getElementById("mode-reglages");
  CURSEURS.forEach(({ id, min, max, pas }) => {
    const champ = document.getElementById(id);
    if (!champ || champ.dataset.curseur) return;
    champ.dataset.curseur = "1";
    const curseur = document.createElement("input");
    curseur.type = "range";
    curseur.className = "curseur";
    curseur.min = String(min);
    curseur.max = String(max);
    curseur.step = String(pas);
    curseur.setAttribute("aria-label", document.querySelector(`label[for="${id}"]`)?.textContent.trim() || id);
    champ.after(curseur);
    curseur.addEventListener("input", () => {
      if (modeSelect && modeSelect.value !== "personnalise") {
        modeSelect.value = "personnalise";
        modeSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      champ.value = curseur.value;
      champ.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
  const sync = () => CURSEURS.forEach(({ id }) => {
    const champ = document.getElementById(id);
    const curseur = champ?.nextElementSibling;
    if (curseur?.classList.contains("curseur") && document.activeElement !== curseur) {
      const v = parseFloat(champ.value);
      if (Number.isFinite(v)) curseur.value = String(v);
    }
  });
  document.addEventListener("reglages-maj", sync);

  // Retour aux valeurs calculées par l'outil.
  const carte = document.getElementById("reglage-i")?.closest(".carte");
  if (carte && !carte.querySelector("[data-retour-auto]") && modeSelect) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-lien";
    b.dataset.retourAuto = "";
    b.textContent = t("mode.retour_auto");
    b.addEventListener("click", () => {
      modeSelect.value = "auto";
      modeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    carte.appendChild(b);
  }
}

export function initModeUI(traduire) {
  if (typeof traduire === "function") t = traduire;
  creerBascule();
  creerPuces();
  creerCurseurs();
  appliquerMode(lireMode(), false);
}
