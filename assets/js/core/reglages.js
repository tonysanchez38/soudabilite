// Contrats préparatoires des réglages AUTO / PERSONNALISÉ.
// Ce module ne contient aucun coefficient de soudage : il transporte des
// valeurs calculées par les modules métier et mémorise les surcharges.

export const MODE_REGLAGES = Object.freeze({ AUTO: "auto", PERSONNALISE: "personnalise" });

export function creerReglagesAuto(valeurs) {
  return { mode: MODE_REGLAGES.AUTO, auto: { ...valeurs }, surcharges: {} };
}

export function personnaliserReglage(etat, cle, valeur) {
  return {
    ...etat,
    mode: MODE_REGLAGES.PERSONNALISE,
    surcharges: { ...etat.surcharges, [cle]: valeur },
  };
}

export function valeursEffectives(etat) {
  return { ...etat.auto, ...etat.surcharges };
}

// Conserve l'identité Q = k·U·I·60/(Vs·10000), avec Q en kJ/mm et Vs
// en cm/min. Une énergie saisie résout Vs ; aucun coefficient nouveau.
export function propagerReglages(valeurs, cleModifiee, valeur, k) {
  const next = { ...valeurs, [cleModifiee]: Number(valeur) };
  const eta = Number(k);
  const I = Number(next.intensite);
  const U = Number(next.tension);

  if (cleModifiee === "energieNominale") {
    const En = Number(next.energieNominale);
    next.vitesse = I > 0 && U > 0 && En > 0 ? (U * I * 60) / (En * 10000) : null;
    next.energieCorrigee = Number.isFinite(eta) && En > 0 ? eta * En : null;
    return next;
  }
  if (cleModifiee === "energieCorrigee") {
    const Q = Number(next.energieCorrigee);
    const En = eta > 0 && Q > 0 ? Q / eta : null;
    next.energieNominale = En;
    next.vitesse = I > 0 && U > 0 && En > 0 ? (U * I * 60) / (En * 10000) : null;
    return next;
  }

  const Vs = Number(next.vitesse);
  const En = I > 0 && U > 0 && Vs > 0 ? (U * I * 60) / (Vs * 10000) : null;
  next.energieNominale = En;
  next.energieCorrigee = En != null && Number.isFinite(eta) ? eta * En : null;
  return next;
}

// Présélection TIG prudente : plage d'intensité obligatoire ; matière et
// polarité ne filtrent que si la banque porte explicitement ces métadonnées.
// En leur absence, aucun type de tungstène n'est préféré artificiellement.
export function candidatsTungstene(electrodes, { intensite, matiere, polarite } = {}) {
  const i = Number(intensite);
  if (!Number.isFinite(i)) return [];
  return (electrodes || [])
    .filter((e) => {
      const plage = String(e.plage_courant_A || "").match(/([0-9.]+)\s*-\s*([0-9.]+)/);
      if (!plage || i < Number(plage[1]) || i > Number(plage[2])) return false;
      if (e.matieres?.length && matiere && !e.matieres.includes(matiere)) return false;
      if (e.polarites?.length && polarite && !e.polarites.includes(polarite)) return false;
      return true;
    })
    .sort((a, b) => a.diametre_mm - b.diametre_mm);
}

// Acier/inox/hétérogène : DCEN. Cérié aux faibles/moyens courants,
// lanthané aux moyens/forts ; diamètre contraint par la plage de la banque.
export function recommanderTungstene(electrodes, contexte = {}) {
  const candidats = candidatsTungstene(electrodes, contexte);
  // Décision #37 (Tony, 06/12/2026) : priorité au tungstène lanthané WL20
  // (bleu), Ø1,6 jusqu'à 3 mm d'épaisseur, Ø2,0 au-delà. Retenu tant que
  // l'intensité ne dépasse pas le haut de sa plage (banque) ; en dessous du
  // bas de plage, l'arc reste exploitable en pratique d'atelier.
  const e = Number(contexte.epaisseur);
  const i = Number(contexte.intensite);
  if (Number.isFinite(e) && e > 0 && Number.isFinite(i)) {
    const cible = e <= 3 ? 1.6 : 2.0;
    const wl20 = (electrodes || []).find((el) =>
      String(el.designation || "").toUpperCase().startsWith("WL20") && Number(el.diametre_mm) === cible);
    const plage = String(wl20?.plage_courant_A || "").match(/([0-9.]+)\s*-\s*([0-9.]+)/);
    if (wl20 && plage && i <= Number(plage[2])) return wl20;
  }
  if (candidats.length === 0) return null;
  const preferences = Number(contexte.intensite) <= 150
    ? ["WL20", "WC20", "WL15", "WR"]
    : ["WL20", "WL15", "WR", "WC20"];
  const rangType = (el) => {
    const designation = String(el.designation || "").toUpperCase();
    const rang = preferences.findIndex((type) => designation.startsWith(type));
    return rang < 0 ? preferences.length : rang;
  };
  return [...candidats].sort((a, b) => rangType(a) - rangType(b) || a.diametre_mm - b.diametre_mm)[0];
}

// Diamètre d'électrode enrobée conseillé selon l'épaisseur la plus mince
// de l'assemblage. Règle de pratique d'atelier (décision #37, Tony,
// 06/12/2026), non normative et modifiable par l'utilisateur :
// e ≤ 2 mm : 2,0 ; e ≤ 3 : 2,5 ; e ≤ 6 : 3,2 ; e ≤ 12 : 4,0 ; au-delà : 5,0.
export function diametreEEConseille(epaisseur) {
  const e = Number(epaisseur);
  if (!Number.isFinite(e) || e <= 0) return null;
  if (e <= 2) return 2.0;
  if (e <= 3) return 2.5;
  if (e <= 6) return 3.2;
  if (e <= 12) return 4.0;
  return 5.0;
}
