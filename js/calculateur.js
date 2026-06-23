/**
 * IndéSwiss — Calculateur de charges sociales
 * Taux 2025 — Source: AHV-IV.ch, BSV.admin.ch
 * IMPORTANT: cet outil est indicatif. Pour un calcul officiel, consultez votre caisse AVS.
 */

const CFG = {
  annee: 2025,

  /* AVS + AI + APG combinés (indépendants, taux 2025)
     ⚠ VÉRIFIER AVEC LA CAISSE AVS : suite à l'AVS21, les taux ont évolué.
     Taux estimé 2025 : AVS 8.7% + AI 1.4% + APG 0.5% = 10.6 % (à confirmer)
     Source officielle : https://www.ahv-iv.ch/p/2.02.f */
  avsAiApg: {
    tauxPlein:    0.106,   // 10.6 % estimé 2025 — VÉRIFIER avec caisse AVS (revenu ≥ seuilMax)
    tauxMin:      0.05371, // 5.371 % barème dégressif minimum — VÉRIFIER 2025
    seuilMin:     9800,    // CHF — en dessous: cotisation min fixe
    seuilMax:     58800,   // CHF — au-dessus: taux plein
    cotisMin:     530,     // CHF/an cotisation minimale
  },

  /* Allocations familiales (indépendants cotisent à la CAF cantonale)
     Taux approximatifs 2025 — vérifiez avec votre CAF cantonale */
  af: {
    VD: 0.0100, GE: 0.0075, VS: 0.0120, FR: 0.0135, NE: 0.0095,
    JU: 0.0120, BE: 0.0090, SO: 0.0100, AG: 0.0095, ZH: 0.0095,
    BS: 0.0115, BL: 0.0105, SG: 0.0130, GR: 0.0150, TI: 0.0175,
    LU: 0.0095, ZG: 0.0100, SZ: 0.0140, OW: 0.0140, NW: 0.0130,
    UR: 0.0135, GL: 0.0135, SH: 0.0125, AR: 0.0130, AI: 0.0140, TG: 0.0115,
  },

  /* LAA — Assurance-accidents (SUVA ou assureur privé, facultatif pour indépendants)
     Estimation pour profil administratif/bureau; varie selon risque professionnel */
  laa: 0.013, // ~1.3 %

  /* IJM — Indemnités journalières maladie (facultatif)
     Estimation contrat standard ~720 jours de couverture */
  ijm: 0.014, // ~1.4 %

  /* LPP — 2e pilier (facultatif pour indépendants)
     Taux minimaux légaux selon âge; le salaire coordonné est déduit du revenu */
  lpp: {
    salaireCoord: 25725, // CHF 2025
    bonif: {
      moins25: 0.0, // pas de bonification de vieillesse < 25 ans
      '25_34':  0.07,
      '35_44':  0.10,
      '45_54':  0.15,
      '55_65':  0.18,
    },
  },
};

function tauxLPP(age) {
  if (age < 25) return CFG.lpp.bonif.moins25;
  if (age < 35) return CFG.lpp.bonif['25_34'];
  if (age < 45) return CFG.lpp.bonif['35_44'];
  if (age < 55) return CFG.lpp.bonif['45_54'];
  return CFG.lpp.bonif['55_65'];
}

function calcAvsAiApg(revenu) {
  if (revenu <= 0) return { montant: 0, taux: 0 };
  const { tauxPlein, tauxMin, seuilMin, seuilMax, cotisMin } = CFG.avsAiApg;
  if (revenu < seuilMin) {
    return { montant: cotisMin, taux: cotisMin / revenu };
  }
  if (revenu >= seuilMax) {
    return { montant: revenu * tauxPlein, taux: tauxPlein };
  }
  // Interpolation linéaire du barème dégressif (approximation officielle)
  const ratio = (revenu - seuilMin) / (seuilMax - seuilMin);
  const taux  = tauxMin + (tauxPlein - tauxMin) * ratio;
  return { montant: revenu * taux, taux };
}

function calcAF(revenu, canton, actif) {
  if (!actif) return { montant: 0, taux: 0 };
  const taux = CFG.af[canton] ?? 0.010;
  return { montant: revenu * taux, taux };
}

function calcLAA(revenu, actif) {
  if (!actif) return { montant: 0, taux: 0 };
  return { montant: revenu * CFG.laa, taux: CFG.laa };
}

function calcIJM(revenu, actif) {
  if (!actif) return { montant: 0, taux: 0 };
  return { montant: revenu * CFG.ijm, taux: CFG.ijm };
}

function calcLPP(revenu, actif, age) {
  if (!actif || age < 18) return { montant: 0, taux: 0 };
  const coord = revenu - CFG.lpp.salaireCoord;
  if (coord <= 0) return { montant: 0, taux: 0 };
  const taux = tauxLPP(age);
  return { montant: coord * taux, taux };
}

/**
 * Calcul principal — retourne toutes les lignes de charges
 */
function calculeCharges({ revenu, canton, age, avecAF, avecLAA, avecIJM, avecLPP }) {
  const avsAiApg = calcAvsAiApg(revenu);
  const af       = calcAF(revenu, canton, avecAF);
  const laa      = calcLAA(revenu, avecLAA);
  const ijm      = calcIJM(revenu, avecIJM);
  const lpp      = calcLPP(revenu, avecLPP, age);

  const total = avsAiApg.montant + af.montant + laa.montant + ijm.montant + lpp.montant;
  const taux  = revenu > 0 ? total / revenu : 0;

  return {
    avsAiApg: Math.round(avsAiApg.montant),
    tauxAvs:  avsAiApg.taux,
    af:       Math.round(af.montant),
    tauxAf:   af.taux,
    laa:      Math.round(laa.montant),
    tauxLaa:  laa.taux,
    ijm:      Math.round(ijm.montant),
    tauxIjm:  ijm.taux,
    lpp:      Math.round(lpp.montant),
    tauxLpp:  lpp.taux,
    total:    Math.round(total),
    tauxGlobal: taux,
    mensuel:  Math.round(total / 12),
    trimestriel: Math.round(total / 4),
    net:      Math.round(revenu - total),
    netMensuel: Math.round((revenu - total) / 12),
  };
}

/* ================================================================
   UI — lecture des inputs et mise à jour de l'affichage
   ================================================================ */

function chf(n) {
  return 'CHF ' + n.toLocaleString('fr-CH', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}
function pct(n) {
  return (n * 100).toFixed(1) + ' %';
}

function getInputs() {
  return {
    revenu: parseInt(document.getElementById('revenu').value, 10) || 0,
    canton: document.getElementById('canton').value,
    age:    parseInt(document.getElementById('age').value, 10) || 35,
    avecAF:  document.getElementById('toggle-af').checked,
    avecLAA: document.getElementById('toggle-laa').checked,
    avecIJM: document.getElementById('toggle-ijm').checked,
    avecLPP: document.getElementById('toggle-lpp').checked,
  };
}

function updateResults() {
  const inputs  = getInputs();
  const r       = calculeCharges(inputs);

  // Net
  document.getElementById('res-net').textContent    = chf(r.net);
  document.getElementById('res-net-mo').textContent = `≈ ${chf(r.netMensuel)} / mois`;

  // Taux global
  document.getElementById('res-taux').textContent = pct(r.tauxGlobal);
  const tauxBar = document.getElementById('res-taux-bar');
  if (tauxBar) tauxBar.textContent = pct(r.tauxGlobal);

  // Détail lignes
  updateRow('row-avs', 'AVS / AI / APG', r.avsAiApg, r.tauxAvs);
  updateRow('row-af',  'Allocations familiales', r.af, r.tauxAf);
  updateRow('row-laa', 'Accidents (LAA)', r.laa, r.tauxLaa);
  updateRow('row-ijm', 'Ind. journalières maladie', r.ijm, r.tauxIjm);
  updateRow('row-lpp', '2e pilier LPP', r.lpp, r.tauxLpp);

  // Total
  document.getElementById('row-total-amount').textContent = chf(r.total);

  // Périodes
  document.getElementById('res-mensuel').textContent     = chf(r.mensuel);
  document.getElementById('res-trimestriel').textContent = chf(r.trimestriel);

  // Barre visuelle
  const pctCharges = Math.min(r.tauxGlobal * 100, 100);
  const barFill = document.getElementById('bar-charges');
  if (barFill) barFill.style.width = pctCharges.toFixed(1) + '%';

  // Range slider couleur
  updateSliderTrack();
}

function updateRow(id, label, montant, taux) {
  const el = document.getElementById(id);
  if (!el) return;
  const amountEl = el.querySelector('.breakdown-row__amount');
  const pctEl    = el.querySelector('.breakdown-row__pct');
  if (amountEl) amountEl.textContent = montant > 0 ? chf(montant) : '—';
  if (pctEl)    pctEl.textContent    = montant > 0 ? pct(taux)     : '';
}

function updateSliderTrack() {
  const slider = document.getElementById('revenu-slider');
  if (!slider) return;
  const min = parseFloat(slider.min);
  const max = parseFloat(slider.max);
  const val = parseFloat(slider.value);
  const pct = ((val - min) / (max - min)) * 100;
  slider.style.setProperty('--pct', pct.toFixed(1) + '%');
}

function syncRevenuInputs() {
  const slider = document.getElementById('revenu-slider');
  const input  = document.getElementById('revenu');
  if (!slider || !input) return;

  slider.addEventListener('input', () => {
    input.value = slider.value;
    document.getElementById('revenu-display').textContent = chf(parseInt(slider.value, 10));
    updateSliderTrack();
    updateResults();
  });

  input.addEventListener('input', () => {
    const v = Math.min(Math.max(parseInt(input.value, 10) || 0, 0), 300000);
    slider.value = v;
    document.getElementById('revenu-display').textContent = chf(v);
    updateSliderTrack();
    updateResults();
  });
}

function syncCheckboxes() {
  ['toggle-af', 'toggle-laa', 'toggle-ijm', 'toggle-lpp'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      el.closest('.toggle-item').classList.toggle('checked', el.checked);
      updateResults();
    });
    // État initial
    el.closest('.toggle-item').classList.toggle('checked', el.checked);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const els = ['canton', 'age'];
  els.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', updateResults);
  });

  syncRevenuInputs();
  syncCheckboxes();
  updateSliderTrack();
  updateResults();
});
