// soudabilite.com - Tony SANCHEZ - TS-SDB-2026
// =========================================================================
// combobox.js - liste déroulante à recherche (DECISIONS.md #11).
// Enrobe Choices.js (chargé via CDN). Repli gracieux : si Choices n'est pas
// disponible, le <select> natif reste fonctionnel (sans recherche).
// Aucune logique métier.
// =========================================================================

// Crée une combobox à partir d'un <select> existant.
// items : [{ value, label }]. placeholder : texte de recherche.
// Renvoie l'instance Choices, ou null si repli natif.
import { tr } from "./i18n.js";

export function creerCombobox(selectEl, items, { placeholder = "" } = {}) {
  remplirSelectNatif(selectEl, items, placeholder);

  if (typeof window.Choices !== "function") {
    return null; // repli : select natif déjà rempli
  }

  const instance = new window.Choices(selectEl, {
    searchEnabled: true,
    searchResultLimit: 50,
    shouldSort: false, // on conserve l'ordre de la banque
    itemSelectText: "",
    placeholder: true,
    placeholderValue: placeholder,
    searchPlaceholderValue: placeholder,
    noResultsText: tr("parametres.combo_aucun_resultat", "Aucun résultat"),
    noChoicesText: tr("parametres.combo_aucune_option", "Aucune option"),
    // Recherche aussi dans la désignation compactée et les alias
    // (décision #37) : « 304L » retrouve « 304 L    (X 2 Cr Ni 19-11) ».
    searchFields: ["label", "customProperties.recherche"],
    fuseOptions: { threshold: 0.25, ignoreLocation: true },
  });
  // Les propriétés de recherche (alias) ne passent pas par le <select>
  // natif : on recharge les choix en objets, groupes conservés.
  if (items.some((it) => it.recherche || it.groupeLabel)) chargerChoixRiches(instance, items, placeholder);
  return instance;
}

function chargerChoixRiches(instance, items, placeholder) {
  const versChoix = (it) => ({
    value: it.value, label: it.label,
    customProperties: { recherche: it.recherche || "" },
  });
  const groupes = [];
  for (const it of items) {
    const nom = it.groupeLabel || "";
    let g = groupes.at(-1);
    if (!g || g.label !== nom) { g = { label: nom, id: groupes.length + 1, disabled: false, choices: [] }; groupes.push(g); }
    g.choices.push(versChoix(it));
  }
  instance.clearStore();
  if (placeholder) {
    instance.setChoices([{ value: "", label: placeholder, placeholder: true, disabled: true, selected: true }], "value", "label", false);
  }
  instance.setChoices(groupes, "value", "label", false);
}

// Remplit un <select> natif (utilisé aussi comme repli).
function remplirSelectNatif(selectEl, items, placeholder) {
  selectEl.replaceChildren();
  if (placeholder) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = placeholder;
    opt.disabled = true;
    opt.selected = true;
    selectEl.appendChild(opt);
  }
  // Regroupement optionnel (optgroup) : nuances courantes puis autres.
  let groupe = null;
  let groupeLabel = null;
  for (const it of items) {
    const opt = document.createElement("option");
    opt.value = it.value;
    opt.textContent = it.label;
    if (it.recherche) opt.dataset.customProperties = JSON.stringify({ recherche: it.recherche });
    if (it.groupeLabel) {
      if (it.groupeLabel !== groupeLabel) {
        groupe = document.createElement("optgroup");
        groupe.label = it.groupeLabel;
        groupeLabel = it.groupeLabel;
        selectEl.appendChild(groupe);
      }
      groupe.appendChild(opt);
    } else {
      selectEl.appendChild(opt);
    }
  }
}

// Remplace la liste d'options d'une combobox (ex. apports filtrés par procédé).
// Gère les deux cas : instance Choices ou <select> natif.
export function majOptions(instance, selectEl, items, { placeholder = "" } = {}) {
  if (instance) {
    instance.clearStore();
    const choix = [];
    if (placeholder) {
      choix.push({ value: "", label: placeholder, placeholder: true, disabled: true });
    }
    for (const it of items) choix.push({ value: it.value, label: it.label });
    instance.setChoices(choix, "value", "label", true);
  } else {
    remplirSelectNatif(selectEl, items, placeholder);
  }
}
