// IndéSwiss — Générateur de PDFs professionnels
// Contrats : AcroForm fillable | Guides : lecture seule
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// ── Constantes visuelles ──────────────────────────────────────────────────
const NAVY   = '#1C2B4B';
const RED    = '#D52B1E';
const GRAY   = '#6B7280';
const LIGHT  = '#F4F6FA';
const FIELD  = '#EFF6FF'; // fond champ à remplir
const FIELDB = '#BFDBFE'; // bordure champ
const BLACK  = '#111827';

// A4 : 595.28 x 841.89 pts | 1 pt = 0.352 mm | marges 45 pt (≈ 1.6 cm)
const W = 595.28;
const ML = 50, MR = 50, MT = 55, MB = 55;
const CW = W - ML - MR; // 495.28 pt — largeur utile

// ── Utilitaires ───────────────────────────────────────────────────────────
function hexToRGB(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0,2),16)/255, parseInt(h.slice(2,4),16)/255, parseInt(h.slice(4,6),16)/255];
}

function hline(doc, y, color = '#E5E7EB', width = 0.5) {
  doc.moveTo(ML, y).lineTo(W - MR, y).lineWidth(width).strokeColor(color).stroke();
}

function header(doc, title, subtitle = '') {
  // fond navy pleine largeur
  doc.rect(0, 0, W, 95).fill(NAVY);
  // logo
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#FFFFFF')
     .text('IndéSwiss', ML, 22, { continued: true })
     .font('Helvetica').fontSize(11).fillColor('#93C5FD').text('  ·  indeswiss.ch');
  // titre
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#FFFFFF')
     .text(title.toUpperCase(), ML, 44, { width: CW });
  if (subtitle) {
    doc.font('Helvetica').fontSize(9).fillColor('#93C5FD')
       .text(subtitle, ML, 72, { width: CW });
  }
  doc.y = 112;
}

function footer(doc, pageNum, totalPages) {
  const fy = 841.89 - 38;
  hline(doc, fy - 6, '#E5E7EB', 0.5);
  doc.font('Helvetica').fontSize(7.5).fillColor(GRAY)
     .text('IndéSwiss © 2025 — indeswiss.ch — Document informatif, non constitutif d\'un conseil juridique ou fiscal.',
       ML, fy, { width: CW - 60, align: 'left' })
     .text(`Page ${pageNum} / ${totalPages}`, W - MR - 50, fy, { width: 50, align: 'right' });
}

function sectionTitle(doc, text, newPage = false) {
  if (newPage || doc.y > 720) { doc.addPage(); doc.y = MT; }
  if (doc.y > MT + 5) doc.y += 10;
  doc.rect(ML, doc.y, CW, 22).fill(NAVY);
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#FFFFFF')
     .text(text.toUpperCase(), ML + 8, doc.y + 6, { width: CW - 16 });
  doc.y += 30;
}

function subTitle(doc, text) {
  if (doc.y > 760) { doc.addPage(); doc.y = MT; }
  doc.font('Helvetica-Bold').fontSize(10).fillColor(NAVY)
     .text(text, ML, doc.y + 6, { width: CW });
  doc.y += 18;
}

function bodyText(doc, text, indent = 0) {
  if (doc.y > 760) { doc.addPage(); doc.y = MT; }
  doc.font('Helvetica').fontSize(9).fillColor(BLACK)
     .text(text, ML + indent, doc.y, { width: CW - indent, align: 'justify', lineGap: 1.5 });
  doc.y += 7;
}

function clauseText(doc, num, text) {
  if (doc.y > 755) { doc.addPage(); doc.y = MT; }
  const numW = 28;
  doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY)
     .text(num, ML, doc.y, { width: numW });
  doc.font('Helvetica').fontSize(9).fillColor(BLACK)
     .text(text, ML + numW, doc.y - doc.currentLineHeight(), { width: CW - numW, align: 'justify', lineGap: 1.5 });
  doc.y += 7;
}

function bulletText(doc, text) {
  if (doc.y > 760) { doc.addPage(); doc.y = MT; }
  doc.font('Helvetica').fontSize(9).fillColor(BLACK)
     .text('—  ' + text, ML + 16, doc.y, { width: CW - 16, lineGap: 1.5 });
  doc.y += 4;
}

function checkBox(doc, text) {
  if (doc.y > 760) { doc.addPage(); doc.y = MT; }
  doc.rect(ML + 16, doc.y + 1, 9, 9).lineWidth(0.8).strokeColor(NAVY).stroke();
  doc.font('Helvetica').fontSize(9).fillColor(BLACK)
     .text(text, ML + 32, doc.y, { width: CW - 32, lineGap: 1.5 });
  doc.y += 5;
}

function infoBox(doc, text) {
  if (doc.y > 730) { doc.addPage(); doc.y = MT; }
  doc.y += 4;
  const h = doc.heightOfString(text, { width: CW - 24, font: 'Helvetica', fontSize: 8.5 }) + 16;
  doc.rect(ML, doc.y, CW, h).fill(FIELD);
  doc.rect(ML, doc.y, 3, h).fill(RED);
  doc.font('Helvetica').fontSize(8.5).fillColor(NAVY)
     .text(text, ML + 12, doc.y + 8, { width: CW - 24, lineGap: 1.5 });
  doc.y += h + 8;
}

function sp(doc, n = 6) { doc.y += n; }

// ── Champ à remplir (AcroForm) ────────────────────────────────────────────
let fieldIndex = 0;
function field(doc, label, name, multiline = false, h = 20) {
  if (doc.y > 760 - h) { doc.addPage(); doc.y = MT; }
  fieldIndex++;
  const uniq = `${name}_${fieldIndex}`;
  // Label au-dessus
  doc.font('Helvetica').fontSize(7.5).fillColor(GRAY).text(label, ML, doc.y);
  doc.y += 11;
  // Fond du champ
  doc.rect(ML, doc.y, CW, h).fillAndStroke(FIELD, FIELDB);
  // AcroForm text field
  doc.formText(uniq, ML + 2, doc.y + 1, CW - 4, h - 2, {
    value: '',
    multiline,
    align: 'left',
    font: 'Helvetica',
    fontSize: 9,
  });
  doc.y += h + 6;
}

function fieldRow(doc, fields) {
  // fields = [{label, name, w?}]  — w en proportion du CW
  if (doc.y > 770) { doc.addPage(); doc.y = MT; }
  const gap = 8;
  const total = fields.reduce((s, f) => s + (f.w || 1), 0);
  let x = ML;
  // labels
  fields.forEach(f => {
    const fw = (f.w || 1) / total * (CW - gap * (fields.length - 1));
    doc.font('Helvetica').fontSize(7.5).fillColor(GRAY).text(f.label, x, doc.y, { width: fw });
    x += fw + gap;
  });
  doc.y += 11;
  x = ML;
  fields.forEach(f => {
    const fw = (f.w || 1) / total * (CW - gap * (fields.length - 1));
    fieldIndex++;
    const uniq = `${f.name}_${fieldIndex}`;
    doc.rect(x, doc.y, fw, 20).fillAndStroke(FIELD, FIELDB);
    doc.formText(uniq, x + 2, doc.y + 1, fw - 4, 18, { value: '', align: 'left', font: 'Helvetica', fontSize: 9 });
    x += fw + gap;
  });
  doc.y += 26;
}

function signZone(doc, leftLabel, rightLabel) {
  if (doc.y > 770) { doc.addPage(); doc.y = MT; }
  sp(doc, 12);
  const hw = (CW - 20) / 2;
  // left
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(NAVY).text(leftLabel, ML, doc.y);
  doc.y += 12;
  doc.rect(ML, doc.y, hw, 50).fillAndStroke(FIELD, FIELDB);
  fieldIndex++;
  doc.formText(`sig_left_${fieldIndex}`, ML + 2, doc.y + 1, hw - 4, 48,
    { value: '', multiline: true, font: 'Helvetica', fontSize: 9 });
  // right
  const rx = ML + hw + 20;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(NAVY).text(rightLabel, rx, doc.y - 12);
  doc.rect(rx, doc.y, hw, 50).fillAndStroke(FIELD, FIELDB);
  fieldIndex++;
  doc.formText(`sig_right_${fieldIndex}`, rx + 2, doc.y + 1, hw - 4, 48,
    { value: '', multiline: true, font: 'Helvetica', fontSize: 9 });
  doc.y += 56;
}

// ══════════════════════════════════════════════════════════════════════════
// 1 — CONTRAT DE PRESTATION DE SERVICE
// ══════════════════════════════════════════════════════════════════════════
function createContratPDF() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, autoFirstPage: true });
    doc.initForm();
    const out = fs.createWriteStream(path.join(__dirname, 'contrat-prestation-service.pdf'));
    doc.pipe(out);

    header(doc, 'Contrat de prestation de service', 'Conformément aux art. 394–406 du Code des obligations suisse (CO)');

    // PARTIES
    sectionTitle(doc, 'Préambule — Parties');

    subTitle(doc, 'Le Mandataire (prestataire indépendant·e)');
    fieldRow(doc, [{ label: 'Prénom', name: 'mdt_prenom', w: 1 }, { label: 'Nom', name: 'mdt_nom', w: 1 }]);
    fieldRow(doc, [{ label: 'Adresse', name: 'mdt_adresse', w: 2 }, { label: 'NPA + Ville', name: 'mdt_npa', w: 1 }]);
    fieldRow(doc, [{ label: 'Numéro AVS (13 chiffres)', name: 'mdt_avs', w: 1 }, { label: 'N° de RC professionnel (optionnel)', name: 'mdt_rc', w: 1 }]);

    sp(doc, 6);
    subTitle(doc, 'Le Mandant (client)');
    fieldRow(doc, [{ label: 'Entreprise / Prénom Nom', name: 'mdn_nom', w: 2 }, { label: 'NPA + Ville', name: 'mdn_npa', w: 1 }]);
    field(doc, 'Adresse', 'mdn_adresse');

    // ART 1
    sectionTitle(doc, 'Art. 1 — Objet de la mission');
    field(doc, 'Description précise de la mission et des livrables attendus', 'mission', true, 55);
    clauseText(doc, '1.2', 'Le Mandataire s\'engage à exécuter cette mission avec soin et diligence, conformément à l\'art. 398 CO.');
    clauseText(doc, '1.3', 'La présente convention est un contrat de mandat au sens des art. 394 ss CO. Le Mandataire promet une activité diligente et non un résultat garanti.');

    // ART 2
    sectionTitle(doc, 'Art. 2 — Durée et jalons');
    fieldRow(doc, [{ label: 'Date de début', name: 'date_debut', w: 1 }, { label: 'Date de fin estimée', name: 'date_fin', w: 1 }]);
    field(doc, 'Jalons intermédiaires (ou mentionner « Voir Annexe A »)', 'jalons', true, 40);
    clauseText(doc, '2.3', 'En cas de retard imputable au Mandant (informations manquantes, délais de validation non respectés), les délais sont automatiquement reportés de la durée du retard constaté.');

    // ART 3
    sectionTitle(doc, 'Art. 3 — Rémunération');
    fieldRow(doc, [{ label: 'Montant des honoraires (CHF)', name: 'honoraires', w: 1 }, { label: 'Type : forfait / taux horaire (CHF/h)', name: 'type_remun', w: 2 }]);
    field(doc, 'Modalités de facturation (ex: 30% à la commande, mensuel, à la livraison)', 'facturation');
    clauseText(doc, '3.3', 'Les factures sont payables dans les 30 jours. Passé ce délai, un intérêt moratoire de 5 % l\'an est exigible de plein droit, sans mise en demeure (art. 102–104 CO).');
    clauseText(doc, '3.4', 'Des frais de rappel de CHF 30.– par rappel écrit sont facturés à partir du 2e rappel.');
    clauseText(doc, '3.5', 'Pour les missions supérieures à CHF 2 000.–, un acompte de 30 % est exigible à la signature.');

    // ART 4-5
    sectionTitle(doc, 'Art. 4 — Obligations du Mandataire');
    clauseText(doc, '4.1', 'Le Mandataire exécute la mission personnellement, sauf accord écrit contraire (art. 398 al. 3 CO).');
    clauseText(doc, '4.2', 'Le Mandataire informe régulièrement le Mandant de l\'avancement de la mission (art. 400 CO).');
    clauseText(doc, '4.3', 'Le Mandataire restitue tous documents et biens confiés à la fin de la mission.');
    clauseText(doc, '4.4', 'Le Mandataire est tenu à la confidentialité concernant toutes les informations non publiques reçues dans le cadre de sa mission.');

    sectionTitle(doc, 'Art. 5 — Obligations du Mandant');
    clauseText(doc, '5.1', 'Le Mandant fournit toutes les informations, accès et ressources nécessaires dans les délais convenus.');
    clauseText(doc, '5.2', 'Le Mandant désigne une personne de contact disponible et habilitée à prendre des décisions.');
    clauseText(doc, '5.3', 'Tout dépassement du délai de validation est réputé validation tacite après 5 jours ouvrables.');

    // ART 6
    sectionTitle(doc, 'Art. 6 — Propriété intellectuelle (art. 16 LDA)');
    bodyText(doc, 'Choisissez l\'option applicable et supprimez l\'autre avant signature :');
    sp(doc, 4);
    infoBox(doc, '☐  OPTION A — Cession complète : À complet paiement des honoraires, le Mandant acquiert la totalité des droits patrimoniaux d\'auteur sur les livrables (art. 16 LDA), y compris les droits de reproduction, diffusion, modification et exploitation commerciale, pour toute durée et tous territoires.');
    infoBox(doc, '☐  OPTION B — Licence : Le Mandant bénéficie d\'une licence exclusive et irrévocable pour l\'exploitation commerciale des livrables. Le Mandataire conserve la titularité des droits d\'auteur.');
    clauseText(doc, '6.2', 'Avant complet paiement, aucun droit d\'exploitation n\'est transféré au Mandant.');

    // ART 7
    sectionTitle(doc, 'Art. 7 — Confidentialité');
    clauseText(doc, '7.1', 'Chaque partie garde strictement confidentielles toutes les informations non publiques reçues de l\'autre partie.');
    clauseText(doc, '7.2', 'Cette obligation s\'étend pendant 3 ans après le terme de la mission.');
    clauseText(doc, '7.3', 'Toute violation entraîne le paiement d\'une peine conventionnelle de CHF 10 000.– (art. 160 CO), sans mise en demeure et sans preuve de dommage.');

    // ART 8
    sectionTitle(doc, 'Art. 8 — Résiliation (art. 404 CO)');
    clauseText(doc, '8.1', 'Conformément à l\'art. 404 CO (ordre public), chaque partie peut mettre fin au mandat en tout temps.');
    clauseText(doc, '8.2', 'En cas de résiliation en temps inopportun par le Mandant : indemnité forfaitaire de 20 % du solde non facturé.');
    clauseText(doc, '8.3', 'En cas de résiliation en temps inopportun par le Mandataire : indemnisation du préjudice subi par le Mandant.');
    clauseText(doc, '8.4', 'Les prestations réalisées sont facturées prorata temporis.');

    // ART 9-12
    sectionTitle(doc, 'Art. 9–12 — Responsabilité, Indépendance, Droit applicable, Dispositions générales');
    clauseText(doc, '9.1', 'La responsabilité du Mandataire est limitée au montant des honoraires convenus dans le présent contrat.');
    clauseText(doc, '9.2', 'Le Mandataire n\'est pas responsable des dommages indirects, pertes de profit ou pertes de données.');
    clauseText(doc, '10.1', 'Le Mandataire est indépendant·e — le présent contrat ne crée aucun rapport de travail (art. 319 ss CO).');
    clauseText(doc, '11.1', 'Le présent contrat est soumis au droit suisse. For exclusif : Tribunal civil de l\'arrondissement de Lausanne (VD).');
    clauseText(doc, '12.1', 'Toute modification fait l\'objet d\'un avenant écrit signé. La nullité d\'une clause n\'affecte pas les autres.');

    // SIGNATURES
    sectionTitle(doc, 'Signatures');
    fieldRow(doc, [{ label: 'Fait à (lieu)', name: 'lieu_signature', w: 2 }, { label: 'Le (date)', name: 'date_signature', w: 1 }]);
    signZone(doc, 'Le Mandataire — Signature + date', 'Le Mandant — Signature + cachet');

    sp(doc, 8);
    doc.font('Helvetica').fontSize(7.5).fillColor(GRAY)
       .text('Modèle fourni à titre indicatif par IndéSwiss. Consultez un juriste pour toute adaptation spécifique.', ML, doc.y, { width: CW, align: 'center' });

    // Numérotation des pages
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      footer(doc, i + 1, pages.count);
    }

    doc.end();
    out.on('finish', () => { console.log('✓ contrat-prestation-service.pdf'); resolve(); });
  });
}

// ══════════════════════════════════════════════════════════════════════════
// 2 — ACCORD DE CONFIDENTIALITÉ (NDA)
// ══════════════════════════════════════════════════════════════════════════
function createNDAPDF() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, autoFirstPage: true });
    doc.initForm();
    const out = fs.createWriteStream(path.join(__dirname, 'accord-confidentialite.pdf'));
    doc.pipe(out);

    header(doc, 'Accord de confidentialité (NDA)', 'Non-Disclosure Agreement — Droit suisse, CO art. 19, 160–163');

    sectionTitle(doc, 'Parties');
    subTitle(doc, 'Partie Divulgatrice');
    fieldRow(doc, [{ label: 'Prénom / Raison sociale', name: 'div_nom', w: 2 }, { label: 'NPA + Ville', name: 'div_npa', w: 1 }]);
    field(doc, 'Adresse complète', 'div_adresse');

    sp(doc, 6);
    subTitle(doc, 'Partie Réceptrice');
    fieldRow(doc, [{ label: 'Prénom / Raison sociale', name: 'rec_nom', w: 2 }, { label: 'NPA + Ville', name: 'rec_npa', w: 1 }]);
    field(doc, 'Adresse complète', 'rec_adresse');

    sectionTitle(doc, 'Art. 1 — Objet et contexte');
    field(doc, 'Description du projet / de la relation d\'affaires dans le cadre de laquelle les informations sont échangées', 'contexte', true, 45);
    clauseText(doc, '1.2', 'Le présent accord définit les obligations de confidentialité de la Partie Réceptrice à l\'égard des informations communiquées par la Partie Divulgatrice.');

    sectionTitle(doc, 'Art. 2 — Définition des informations confidentielles');
    clauseText(doc, '2.1', 'Sont réputées confidentielles toutes les informations, données, documents, savoir-faire, stratégies commerciales, listes de clients, codes source, plans financiers, et toute autre information non publique communiquée par la Partie Divulgatrice, sous quelque forme que ce soit (orale, écrite, électronique, visuelle).');
    clauseText(doc, '2.2', 'Le caractère confidentiel n\'est pas subordonné à un marquage explicite « CONFIDENTIEL ».');

    sectionTitle(doc, 'Art. 3 — Exclusions');
    bodyText(doc, 'Les obligations ne s\'appliquent pas aux informations qui :');
    bulletText(doc, 'Sont ou deviennent publiques sans faute de la Partie Réceptrice ;');
    bulletText(doc, 'Étaient connues de la Partie Réceptrice avant leur communication (sur présentation de preuves) ;');
    bulletText(doc, 'Ont été reçues légalement d\'un tiers non tenu à la confidentialité ;');
    bulletText(doc, 'Ont été développées indépendamment sans utilisation des informations confidentielles ;');
    bulletText(doc, 'Doivent être divulguées sur ordre d\'une autorité judiciaire — la Partie Réceptrice en informe sans délai la Partie Divulgatrice.');

    sectionTitle(doc, 'Art. 4 — Obligations de la Partie Réceptrice');
    clauseText(doc, '4.1', 'La Partie Réceptrice s\'engage à garder strictement confidentielles toutes les informations reçues, à ne les utiliser qu\'aux fins définies à l\'art. 1, à ne pas les divulguer à des tiers sans accord écrit préalable, et à les protéger avec le même soin qu\'elle accorde à ses propres informations confidentielles.');
    clauseText(doc, '4.2', 'Les informations confidentielles restent la propriété exclusive de la Partie Divulgatrice.');

    sectionTitle(doc, 'Art. 5 — Durée');
    clauseText(doc, '5.1', 'Le présent accord prend effet à la date de signature.');
    clauseText(doc, '5.2', 'Les obligations de confidentialité perdurent pendant 3 (trois) ans après la fin de la relation.');
    clauseText(doc, '5.3', 'Pour les secrets de fabrication, algorithmes ou formules identifiés comme tels, les obligations sont perpétuelles.');

    sectionTitle(doc, 'Art. 6 — Peine conventionnelle (art. 160–163 CO)');
    clauseText(doc, '6.1', 'Toute violation entraîne le paiement immédiat d\'une peine conventionnelle de CHF 15 000.– (quinze mille francs), exigible sans mise en demeure et sans que la Partie Divulgatrice ne doive prouver un dommage (art. 160 CO).');
    clauseText(doc, '6.2', 'Le droit de réclamer un dommage supplémentaire est expressément réservé.');
    clauseText(doc, '6.3', 'Le juge peut réduire la peine conventionnelle si elle est manifestement excessive (art. 163 al. 3 CO).');

    sectionTitle(doc, 'Art. 7 — Restitution des informations');
    bodyText(doc, 'À la fin de la relation ou sur demande de la Partie Divulgatrice, la Partie Réceptrice restituera ou détruira toutes les informations confidentielles reçues (y compris copies et fichiers électroniques) et en attestera par écrit dans les 10 jours.');

    sectionTitle(doc, 'Art. 8 — Droit applicable et for');
    bodyText(doc, 'Le présent accord est soumis au droit suisse. Tout litige est soumis à la compétence exclusive des tribunaux du canton de Vaud, siège à Lausanne.');

    sectionTitle(doc, 'Signatures');
    fieldRow(doc, [{ label: 'Fait à (lieu)', name: 'nda_lieu', w: 2 }, { label: 'Le (date)', name: 'nda_date', w: 1 }]);
    signZone(doc, 'Partie Divulgatrice — Signature + date', 'Partie Réceptrice — Signature + date');

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      footer(doc, i + 1, pages.count);
    }

    doc.end();
    out.on('finish', () => { console.log('✓ accord-confidentialite.pdf'); resolve(); });
  });
}

// ══════════════════════════════════════════════════════════════════════════
// 3 — CONDITIONS GÉNÉRALES DE VENTE
// ══════════════════════════════════════════════════════════════════════════
function createCGVPDF() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, autoFirstPage: true });
    doc.initForm();
    const out = fs.createWriteStream(path.join(__dirname, 'conditions-generales-vente.pdf'));
    doc.pipe(out);

    header(doc, 'Conditions générales de vente', 'À personnaliser avec vos coordonnées — Version janvier 2025');

    sectionTitle(doc, 'Vos coordonnées (à compléter)');
    fieldRow(doc, [{ label: 'Prénom Nom / Nom commercial', name: 'cgv_nom', w: 2 }, { label: 'Canton de domicile', name: 'cgv_canton', w: 1 }]);
    fieldRow(doc, [{ label: 'Adresse', name: 'cgv_adresse', w: 2 }, { label: 'NPA + Ville', name: 'cgv_npa', w: 1 }]);
    fieldRow(doc, [{ label: 'E-mail professionnel', name: 'cgv_email', w: 1 }, { label: 'Site web (optionnel)', name: 'cgv_site', w: 1 }]);
    field(doc, 'Numéro TVA (laisser vide si CA < CHF 100 000 / non assujetti)', 'cgv_tva');

    bodyText(doc, 'Ces CGV s\'appliquent à toutes les prestations fournies par [votre nom], ci-après « le Prestataire », sauf dérogation écrite.', 0);
    sp(doc);

    sectionTitle(doc, 'Art. 1 — Champ d\'application');
    clauseText(doc, '1.1', 'Les présentes CGV s\'appliquent à toute commande de prestation de service passée auprès du Prestataire.');
    clauseText(doc, '1.2', 'En passant une commande, le Client accepte sans réserve les présentes CGV.');
    clauseText(doc, '1.3', 'Toute dérogation doit faire l\'objet d\'un accord écrit spécifique prévalant sur les présentes CGV.');

    sectionTitle(doc, 'Art. 2 — Commandes et devis');
    clauseText(doc, '2.1', 'Toute commande est formalisée par un devis signé ou un bon de commande écrit (y compris par e-mail).');
    clauseText(doc, '2.2', 'Le devis est valable 30 jours à compter de son émission.');
    clauseText(doc, '2.3', 'Toute modification après démarrage peut entraîner une révision du prix et des délais, formalisée par un avenant.');

    sectionTitle(doc, 'Art. 3 — Prix et facturation');
    clauseText(doc, '3.1', 'Les prix sont indiqués en francs suisses (CHF), hors TVA sauf mention contraire.');
    clauseText(doc, '3.2', 'Note TVA : le Prestataire n\'est pas assujetti à la TVA (CA annuel inférieur à CHF 100 000). [Supprimer si assujetti et indiquer le numéro TVA en haut.]');
    clauseText(doc, '3.3', 'Les factures sont émises à la livraison ou selon les jalons convenus.');
    clauseText(doc, '3.4', 'Pour les missions supérieures à CHF 2 000.–, un acompte de 30 % est exigible à la commande.');

    sectionTitle(doc, 'Art. 4 — Conditions de paiement');
    clauseText(doc, '4.1', 'Les factures sont payables dans les 30 jours calendaires dès la date d\'émission.');
    clauseText(doc, '4.2', 'Passé ce délai, sans mise en demeure (art. 102 al. 2 CO), un intérêt moratoire de 5 % l\'an est automatiquement exigible (art. 104 CO).');
    clauseText(doc, '4.3', 'Des frais de rappel de CHF 30.– par rappel écrit sont facturés à partir du 2e rappel.');
    clauseText(doc, '4.4', 'En cas de non-paiement persistant, le Prestataire peut suspendre toute prestation en cours et recourir à la procédure de poursuite (LP).');

    sectionTitle(doc, 'Art. 5 — Délais de livraison');
    clauseText(doc, '5.1', 'Les délais de livraison sont indicatifs, sauf accord écrit contraire.');
    clauseText(doc, '5.2', 'Le Prestataire n\'est pas responsable des retards causés par le Client (informations tardives, validations en retard, accès non fournis).');
    clauseText(doc, '5.3', 'En cas de force majeure, les délais sont suspendus de plein droit pour la durée de l\'empêchement.');

    sectionTitle(doc, 'Art. 6 — Propriété intellectuelle');
    clauseText(doc, '6.1', 'Tous les livrables restent la propriété intellectuelle du Prestataire jusqu\'à complet paiement des honoraires.');
    clauseText(doc, '6.2', 'À complet paiement, les droits d\'exploitation convenus sont transférés au Client selon les modalités du contrat de mission.');
    clauseText(doc, '6.3', 'Le Prestataire peut mentionner le Client comme référence commerciale, sauf accord contraire exprès.');

    sectionTitle(doc, 'Art. 7 — Responsabilité et garanties');
    clauseText(doc, '7.1', 'Le Prestataire s\'engage à exécuter ses missions avec soin et diligence (art. 398 CO).');
    clauseText(doc, '7.2', 'Sa responsabilité est limitée au montant HT de la mission concernée.');
    clauseText(doc, '7.3', 'Le Prestataire n\'est pas responsable des dommages indirects, pertes d\'exploitation ou manques à gagner.');
    clauseText(doc, '7.4', 'Le Client valide les livrables dans les 5 jours ouvrables suivant la livraison. Passé ce délai, la livraison est réputée acceptée.');

    sectionTitle(doc, 'Art. 8 — Résiliation');
    clauseText(doc, '8.1', 'En cas d\'annulation par le Client après démarrage des travaux : prestations facturées prorata temporis + indemnité forfaitaire de 20 % du solde.');
    clauseText(doc, '8.2', 'En cas de manquement grave du Prestataire : résiliation possible après mise en demeure restée sans effet pendant 10 jours ouvrables.');

    sectionTitle(doc, 'Art. 9 — Protection des données (nLPD)');
    clauseText(doc, '9.1', 'Le Prestataire traite les données personnelles du Client conformément à la Loi fédérale sur la protection des données (nLPD, en vigueur depuis le 1er septembre 2023).');
    clauseText(doc, '9.2', 'Les données sont utilisées exclusivement pour l\'exécution des prestations et la relation commerciale.');
    clauseText(doc, '9.3', 'Le Client dispose d\'un droit d\'accès, de rectification et de suppression de ses données sur demande écrite.');

    sectionTitle(doc, 'Art. 10 — Droit applicable et for');
    clauseText(doc, '10.1', 'Les présentes CGV sont régies par le droit suisse.');
    clauseText(doc, '10.2', 'En cas de litige, les parties s\'efforceront de trouver une solution amiable. À défaut, le litige est soumis aux tribunaux du canton indiqué en haut des présentes CGV.');

    sp(doc, 12);
    doc.font('Helvetica').fontSize(7.5).fillColor(GRAY)
       .text('Modèle fourni à titre indicatif par IndéSwiss. Consultez un juriste pour toute adaptation spécifique.', ML, doc.y, { width: CW, align: 'center' });

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      footer(doc, i + 1, pages.count);
    }

    doc.end();
    out.on('finish', () => { console.log('✓ conditions-generales-vente.pdf'); resolve(); });
  });
}

// ══════════════════════════════════════════════════════════════════════════
// 4 — GUIDE 10 DÉMARCHES (lecture seule)
// ══════════════════════════════════════════════════════════════════════════
function createGuidePDF() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, autoFirstPage: true });
    const out = fs.createWriteStream(path.join(__dirname, 'guide-demarches-independant.pdf'));
    doc.pipe(out);

    header(doc, 'Les 10 premières démarches de l\'indépendant·e en Suisse', 'Guide pratique · Suisse romande · 2025');

    bodyText(doc, 'Devenir indépendant·e en Suisse est administrativement plus simple que dans beaucoup d\'autres pays. Voici les 10 étapes essentielles, dans l\'ordre chronologique, avec les délais et contacts utiles.');
    sp(doc, 8);

    sectionTitle(doc, '01 — Affiliation à la caisse de compensation AVS');
    subTitle(doc, 'Obligatoire dès le premier revenu (si > CHF 2 300/an) — délai de traitement : 2 à 6 semaines');
    bodyText(doc, 'Auprès de qui :');
    bulletText(doc, 'Vaud : Caisse AVS Vaud — caisseavsvaud.ch');
    bulletText(doc, 'Genève : OCAS — ocas.ch');
    bulletText(doc, 'Fribourg : Caisse de compensation FR — ccfr.ch');
    bulletText(doc, 'Neuchâtel, Jura, Valais : caisse cantonale respective');
    sp(doc);
    bodyText(doc, 'Pièces à fournir :');
    bulletText(doc, 'Copie pièce d\'identité (carte d\'identité ou passeport)');
    bulletText(doc, 'Preuve d\'activité (contrat signé, devis accepté, extrait de compte)');
    bulletText(doc, 'Formulaire de demande d\'affiliation (disponible sur le site de votre caisse)');
    sp(doc);
    infoBox(doc, 'Vous recevrez votre numéro d\'affilié et un premier calcul de cotisations basé sur un revenu estimé. Corrigez-le chaque année avec votre bénéfice réel pour éviter un rappel ou un remboursement.');

    sectionTitle(doc, '02 — Calculer vos charges sociales');
    subTitle(doc, 'Avant de fixer vos tarifs — outil gratuit : indeswiss.ch/calculateur.html');
    bodyText(doc, 'Les cotisations AVS/AI/APG représentent environ 10 à 11 % de votre revenu net selon le barème en vigueur. La caisse facture généralement de manière trimestrielle.');
    sp(doc);
    infoBox(doc, 'Règle d\'or : provisionnez 15 % de chaque facture encaissée sur un compte dédié. Cela couvre les cotisations AVS + une marge de sécurité pour les impôts.');

    sectionTitle(doc, '03 — Ouvrir un compte bancaire professionnel');
    subTitle(doc, 'Recommandé dès le premier jour');
    bodyText(doc, 'Options économiques en Suisse :');
    bulletText(doc, 'Neon Business — CHF 0/mois (0 frais de tenue de compte)');
    bulletText(doc, 'Revolut Business — plan gratuit disponible');
    bulletText(doc, 'PostFinance Business — CHF 5/mois, QR-facture native intégrée');
    bulletText(doc, 'Raiffeisen — tarifs variables selon région');
    sp(doc);
    bodyText(doc, 'Séparer finances professionnelles et personnelles simplifie la comptabilité et la déclaration fiscale, et est exigé par certains clients B2B.');

    sectionTitle(doc, '04 — Souscrire vos assurances');
    subTitle(doc, 'Dans les 30 jours suivant la fin de votre emploi — délai critique');
    bodyText(doc, 'Assurance-accidents (LAA) : facultative pour les indépendants, fortement recommandée. La couverture de votre employeur expire 31 jours après votre dernier jour de salaire. Contactez la SUVA (suva.ch) ou un assureur privé.');
    sp(doc);
    bodyText(doc, 'Indemnités journalières maladie (IJM) : demandez le passage en assurance individuelle à l\'assureur collectif de votre ancien employeur dans les 30–90 jours.');
    sp(doc);
    bodyText(doc, 'RC professionnelle : recommandée pour tout freelance (CHF 200–400/an). Couvre les dommages causés à des tiers dans l\'exercice de votre activité.');
    sp(doc);
    bodyText(doc, 'LAMal : aucune action requise. Continuez à payer vos primes habituelles.');

    sectionTitle(doc, '05 — Mettre en place votre facturation');
    subTitle(doc, 'Éléments obligatoires sur toute facture suisse');
    bodyText(doc, 'Mentions obligatoires :');
    bulletText(doc, 'Vos nom et adresse complets');
    bulletText(doc, 'Nom et adresse du client');
    bulletText(doc, 'Date d\'émission et numéro de facture unique (séquentiel)');
    bulletText(doc, 'Description précise de la prestation effectuée');
    bulletText(doc, 'Montant en CHF (+ mention TVA si assujetti)');
    bulletText(doc, 'IBAN ou QR-code de paiement (QR-facture suisse)');
    bulletText(doc, 'Délai de paiement explicite (ex. « Payable dans les 30 jours »)');
    sp(doc);
    bodyText(doc, 'Générer votre QR-code gratuitement : factura.ch, qrmodul.ch ou via votre e-banking.');
    sp(doc);
    infoBox(doc, 'Depuis 2025, les adresses structurées (Type S) sont requises dans le QR-code. Vérifiez que votre outil de génération est à jour. Le vieux BVR est définitivement abandonné.');

    sectionTitle(doc, '06 — Tenir une comptabilité simple');
    subTitle(doc, 'Obligation légale — conservation 10 ans');
    bodyText(doc, 'Méthode minimale pour débuter : un fichier Excel avec colonnes Date | Description | Montant | Catégorie, onglet Revenus + onglet Dépenses, tous les justificatifs conservés (papier ou scan PDF).');
    sp(doc);
    bodyText(doc, 'Logiciels adaptés aux petits indépendants :');
    bulletText(doc, 'CashCtrl — gratuit jusqu\'à 100 transactions/mois');
    bulletText(doc, 'Banana Accounting — CHF 49/an, idéal TPE');
    bulletText(doc, 'Magic Heidi — facturation + QR-facture + scan reçus, freemium');
    bulletText(doc, 'Bexio — solution complète, CHF 35/mois');

    sectionTitle(doc, '07 — Déclarer vos revenus aux impôts');
    bodyText(doc, 'Vos revenus d\'activité indépendante sont déclarés dans votre déclaration fiscale annuelle ordinaire, dans le formulaire spécifique « Activité lucrative indépendante » (varie selon canton).');
    sp(doc);
    bodyText(doc, 'Principales déductions autorisées :');
    bulletText(doc, 'Cotisations AVS/AI/APG/AF payées (100 % déductibles)');
    bulletText(doc, 'Cotisations LPP (2e pilier) et pilier 3a (jusqu\'à CHF 35 280/an sans LPP)');
    bulletText(doc, 'Frais professionnels : matériel, logiciels, téléphone, déplacements');
    bulletText(doc, 'Bureau à domicile (si pièce exclusivement professionnelle)');
    bulletText(doc, 'Formation continue liée à votre activité');
    sp(doc);
    infoBox(doc, 'Demandez des acomptes d\'impôts dès la première année auprès de votre administration fiscale cantonale. Évite une facture d\'impôts surprise en fin d\'année.');

    sectionTitle(doc, '08 — Vérifier le seuil TVA');
    bodyText(doc, 'L\'inscription à la TVA est obligatoire uniquement si votre chiffre d\'affaires annuel dépasse CHF 100 000.');
    sp(doc);
    bodyText(doc, 'Comment s\'inscrire : sur mwst.admin.ch (Administration fédérale des contributions, AFC).');
    sp(doc);
    bodyText(doc, 'Taux TVA suisses 2025 :');
    bulletText(doc, 'Taux normal : 8,1 %');
    bulletText(doc, 'Taux réduit (alimentation, livres, médicaments) : 2,6 %');
    bulletText(doc, 'Hébergement : 3,8 %');
    sp(doc);
    infoBox(doc, 'Astuce : si vous approchez du seuil de CHF 100 000, une inscription volontaire peut être avantageuse — vous récupérez la TVA sur vos achats professionnels (matériel, logiciels, etc.).');

    sectionTitle(doc, '09 — Formaliser vos relations clients');
    bodyText(doc, 'Utilisez systématiquement des documents contractuels dès la première mission (inclus dans ce pack) :');
    bulletText(doc, 'Contrat de prestation de service — pour chaque mission');
    bulletText(doc, 'Accord de confidentialité / NDA — si des informations sensibles sont échangées');
    bulletText(doc, 'Conditions générales de vente — à mentionner sur chaque devis et facture');
    sp(doc);
    bodyText(doc, 'Un e-mail d\'acceptation d\'un devis vaut contrat en droit suisse — mais un document signé vous protège mieux en cas de litige.');

    sectionTitle(doc, '10 — Inscrire une raison individuelle (si pertinent)');
    bodyText(doc, 'L\'inscription au Registre du commerce est obligatoire uniquement si votre CA dépasse CHF 100 000/an.');
    sp(doc);
    bodyText(doc, 'Inscription volontaire : possible à tout moment pour une raison individuelle (gratuite).');
    bulletText(doc, 'Site : registreducommerce.ch (REFiDA) → inscription en ligne');
    bulletText(doc, 'Délai : 2–4 semaines');
    bulletText(doc, 'Avantage : crédibilité accrue, accès à certains marchés publics');

    sectionTitle(doc, 'Points clés à retenir');
    bulletText(doc, 'Cotisations AVS intégralement déductibles du revenu imposable');
    bulletText(doc, 'Pilier 3a : jusqu\'à CHF 35 280/an si pas de LPP, entièrement déductible');
    bulletText(doc, 'Conservez tous vos justificatifs de frais pendant 10 ans');
    bulletText(doc, 'Un fiduciaire coûte CHF 150–300/h — réservez-le aux déclarations complexes');
    bulletText(doc, 'L\'avis de taxation (impôts) peut arriver 1 à 2 ans après l\'exercice — provisionnez');
    sp(doc, 12);
    doc.font('Helvetica').fontSize(7.5).fillColor(GRAY)
       .text('IndéSwiss · indeswiss.ch — Document informatif, non constitutif d\'un conseil juridique ou fiscal.', ML, doc.y, { width: CW, align: 'center' });

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      footer(doc, i + 1, pages.count);
    }

    doc.end();
    out.on('finish', () => { console.log('✓ guide-demarches-independant.pdf'); resolve(); });
  });
}

// ══════════════════════════════════════════════════════════════════════════
// 5 — KIT TRANSITION (lecture seule)
// ══════════════════════════════════════════════════════════════════════════
function createKitPDF() {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, autoFirstPage: true });
    const out = fs.createWriteStream(path.join(__dirname, 'kit-transition-employe-independant.pdf'));
    doc.pipe(out);

    header(doc, 'Kit Transition Employé·e → Indépendant·e', 'Tout ce que vous perdez · Ce qu\'il faut prévoir · Suisse 2025');

    bodyText(doc, 'Devenir indépendant·e change radicalement votre rapport aux assurances sociales. En tant qu\'employé·e, votre employeur prenait en charge la moitié de vos cotisations et vous couvrait automatiquement. Tout cela disparaît du jour au lendemain. Ce kit vous guide à travers chaque couverture perdue, les actions concrètes à entreprendre, et combien mettre de côté pour traverser la transition sans stress financier.');
    sp(doc, 8);

    // ── AC
    sectionTitle(doc, 'Partie 1 — L\'assurance chômage (AC / LACI)');
    subTitle(doc, 'Pouvez-vous toucher le chômage en quittant votre emploi ?');
    bodyText(doc, 'Pour avoir droit aux indemnités chômage (art. 13 LACI), vous devez : avoir cotisé au moins 12 mois dans les 2 ans précédant la fin de votre emploi, être sans emploi sans faute personnelle, et être disponible pour un emploi avec des recherches actives (ORP).');
    sp(doc);
    subTitle(doc, 'Si vous quittez volontairement');
    infoBox(doc, 'L\'ORP applique une suspension des indemnités de 31 à 60 jours (art. 30 LACI) — 44 jours en règle générale. Ce n\'est pas un refus définitif : après la suspension, vos droits reprennent normalement.');
    subTitle(doc, 'Durée des indemnités');
    bulletText(doc, '12 à 24 mois cotisés → 260 jours d\'indemnités (≈ 52 semaines)');
    bulletText(doc, '24 mois et plus → 400 jours (≈ 80 semaines)');
    bulletText(doc, 'Moins de 12 mois → droits réduits ou inexistants');
    bodyText(doc, 'L\'indemnité journalière représente 70 % de votre dernier salaire assuré (80 % si enfants à charge ou taux d\'invalidité reconnu).');
    sp(doc);
    subTitle(doc, 'Indemnités + lancement d\'activité indépendante : possible ?');
    bodyText(doc, 'OUI — et c\'est très méconnu. Les art. 71a à 71d LACI prévoient des allocations d\'initiation au travail indépendant. Vous pouvez percevoir des indemnités tout en développant votre activité si : vous avez plus de 20 ans, vous présentez un plan d\'affaires viable à l\'ORP, et vous êtes sans emploi sans faute personnelle.');
    sp(doc);
    infoBox(doc, 'Action requise : AVANT de quitter votre emploi, renseignez-vous auprès de votre ORP cantonal sur vos droits exacts et sur la procédure art. 71a–71d LACI.');

    // ── LPP
    sectionTitle(doc, 'Partie 2 — Le 2e pilier (LPP)');
    subTitle(doc, 'Que devient votre capital de prévoyance ?');
    bodyText(doc, 'À la fin de votre contrat de travail, votre caisse de pension transfère votre avoir LPP vers l\'institution de prévoyance de votre nouvel employeur (si emploi) ou une fondation de libre passage de votre choix (si indépendant).');
    sp(doc);
    infoBox(doc, 'Délai légal : si vous ne donnez aucune instruction dans les 6 mois, les fonds vont automatiquement à la Fondation institution supplétive LPP (art. 4 LFLP). Ne laissez pas votre capital là — les taux d\'intérêt sont minimes.');
    subTitle(doc, 'Fondations de libre passage recommandées');
    bulletText(doc, 'BCV Fondation de libre passage (Vaud)');
    bulletText(doc, 'PostFinance Fondation de libre passage');
    bulletText(doc, 'Viac ou Frankly — placement en ETF, rendement potentiel plus élevé');
    bulletText(doc, 'UBS, Raiffeisen — comptes ou polices classiques');
    sp(doc);
    subTitle(doc, 'Retrait anticipé pour activité indépendante (art. 5 LFLP)');
    bodyText(doc, 'Si vous devenez indépendant·e reconnu·e par votre caisse AVS, vous pouvez retirer votre capital LPP en espèces. Avant 50 ans : retrait intégral possible. Après 50 ans : seule la moitié de l\'avoir ou l\'avoir à 50 ans (si supérieur) peut être retiré.');
    sp(doc);
    infoBox(doc, 'Imposition du retrait LPP : imposé séparément du revenu ordinaire, à taux réduit (env. 1/5 du taux marginal selon canton). Exemple : retrait CHF 80 000 → impôt estimé CHF 5 000 à 12 000. Consultez votre conseiller fiscal avant de décider.');

    // ── LAA
    sectionTitle(doc, 'Partie 3 — L\'assurance-accidents (LAA)');
    subTitle(doc, 'Règle des 31 jours — agissez rapidement');
    bodyText(doc, 'La couverture LAA (accidents professionnels ET non professionnels) de votre employeur cesse exactement 31 jours après le dernier jour où vous avez droit à au moins un demi-salaire (art. 3 al. 2 LAA).');
    sp(doc);
    infoBox(doc, 'Exemple : dernier jour de travail le 31 janvier → couverture LAA expirée le 2 mars. Sans assurance, un accident de ski le 5 mars n\'est couvert que par la LAMal (avec franchise + 10 % de quote-part à votre charge).');
    sp(doc);
    subTitle(doc, 'Option 1 : couverture provisoire SUVA (art. 8 LAA)');
    bulletText(doc, 'Durée maximum : 6 mois');
    bulletText(doc, 'Délai d\'inscription : dans le mois suivant la fin de l\'emploi — ne ratez pas ce délai');
    bulletText(doc, 'Coût estimé : CHF 60–80/mois');
    bulletText(doc, 'Contact : suva.ch → « Assurance chefs d\'entreprise et indépendants »');
    sp(doc);
    subTitle(doc, 'Option 2 : assurance volontaire comme indépendant');
    bulletText(doc, 'Assureurs privés (profils bureau/conseil) : Zurich, AXA, Helvetia, Allianz, Swica');
    bulletText(doc, 'Coût estimé profil administratif : CHF 500–1 500/an selon couverture');

    // ── IJM
    sectionTitle(doc, 'Partie 4 — L\'assurance IJM (indemnités journalières maladie)');
    bodyText(doc, 'La couverture collective IJM de votre employeur (généralement 80 % du salaire pendant 720 jours en cas de maladie) s\'arrête au dernier jour de votre contrat de travail.');
    sp(doc);
    infoBox(doc, 'Délai critique : 30 à 90 jours après la fin de l\'emploi selon l\'assureur de votre employeur (art. 72 LAMal). Passé ce délai, l\'assureur peut exiger un questionnaire de santé et refuser votre couverture. Agissez dans les premières semaines.');
    bodyText(doc, 'Comment faire : demandez à votre employeur le nom de l\'assureur IJM collectif, puis contactez directement cet assureur pour le passage individuel.');
    sp(doc);
    bodyText(doc, 'En tant qu\'indépendant : IJM individuelle couvrant 80 % du revenu assuré, délai de carence 30–60 jours. Coût : CHF 800–2 500/an. Assureurs : Swica, CSS, Helsana, Visana, KPT.');

    // ── CE QUI NE CHANGE PAS
    sectionTitle(doc, 'Partie 5 — Ce qui ne change pas');
    subTitle(doc, 'LAMal (assurance maladie de base)');
    bodyText(doc, 'Aucun changement. Continuez à payer vos primes habituelles. La LAMal n\'est pas liée à l\'emploi.');
    sp(doc);
    subTitle(doc, 'Pilier 3a');
    bodyText(doc, 'Vous pouvez continuer à cotiser. Sans LPP professionnelle, le plafond monte à CHF 35 280/an (2025) — entièrement déductible fiscalement. Opportunité à saisir.');

    // ── COUSSIN
    sectionTitle(doc, 'Partie 6 — Le coussin de sécurité financière');
    subTitle(doc, 'Combien mettre de côté avant de se lancer ?');
    bodyText(doc, 'Formule : 6 mois de charges fixes personnelles + 1 trimestre de cotisations AVS estimées + franchise et quote-part LAMal annuelle.');
    sp(doc);
    subTitle(doc, 'Exemple concret (revenu cible CHF 60 000/an, charges CHF 3 500/mois)');
    bulletText(doc, '6 mois charges fixes (CHF 3 500 × 6) .............. CHF 21 000');
    bulletText(doc, '1 trimestre AVS (≈10 % × 60 000 / 4) ................. CHF  1 500');
    bulletText(doc, 'Franchise + quote-part LAMal .......................... CHF  1 000');
    sp(doc, 4);
    infoBox(doc, 'TOTAL COUSSIN RECOMMANDÉ : CHF 23 500 — Stratégie : visez CHF 1 500–2 000/mois d\'épargne supplémentaire durant les 12 mois précédant votre départ.');

    // ── CALENDRIER
    sectionTitle(doc, 'Partie 7 — Calendrier de transition');
    subTitle(doc, 'MOIS -6 (6 mois avant votre départ)');
    checkBox(doc, 'Calculer votre coussin de sécurité cible');
    checkBox(doc, 'Ouvrir un compte d\'épargne dédié « Transition »');
    checkBox(doc, 'Commencer à prospecter vos futurs clients');
    checkBox(doc, 'Vérifier votre solde LPP auprès de votre caisse de pension');
    checkBox(doc, 'Se renseigner auprès de l\'ORP cantonal sur vos droits AC (art. 71a–71d)');

    sp(doc, 6);
    subTitle(doc, 'MOIS -3');
    checkBox(doc, 'Identifier votre assureur IJM collectif (via votre employeur) et noter le délai de passage');
    checkBox(doc, 'Choisir votre fondation de libre passage LPP');
    checkBox(doc, 'Consulter un conseiller fiscal sur l\'imposition de votre futur revenu d\'indépendant');
    checkBox(doc, 'Mettre en place les premières relations clients (devis, contrats)');

    sp(doc, 6);
    subTitle(doc, 'MOIS -1');
    checkBox(doc, 'Préparer le dossier d\'affiliation AVS');
    checkBox(doc, 'Préparer le dossier de retrait LPP si souhaité');
    checkBox(doc, 'Préparer vos modèles de contrats et CGV');

    sp(doc, 6);
    subTitle(doc, 'MOIS 0 — Dernier jour d\'emploi');
    checkBox(doc, 'Notez la date exacte : J+31 = fin de couverture LAA !');
    checkBox(doc, 'Obtenir l\'attestation de salaire finale (nécessaire pour l\'ORP)');
    checkBox(doc, 'Obtenir la confirmation de l\'avoir LPP de votre caisse de pension');

    sp(doc, 6);
    subTitle(doc, 'DANS LES 30 JOURS — Délais critiques');
    checkBox(doc, 'Contacter la SUVA pour couverture provisoire LAA (délai : 30 jours !)');
    checkBox(doc, 'Demander le passage individuel IJM à l\'assureur collectif');
    checkBox(doc, 'S\'affilier à la caisse AVS cantonale');
    checkBox(doc, 'S\'inscrire à l\'ORP si indemnités AC souhaitées');
    checkBox(doc, 'Ouvrir votre compte bancaire professionnel');

    sp(doc, 6);
    subTitle(doc, 'MOIS +3 À +6');
    checkBox(doc, 'Premier bilan : revenus réels vs prévisions');
    checkBox(doc, 'Ajuster les provisions AVS si le revenu est différent de l\'estimation');
    checkBox(doc, 'Vérifier l\'adéquation de vos couvertures d\'assurances');
    checkBox(doc, 'Mettre en place le système de justificatifs pour la déclaration fiscale');

    // ── CHECKLIST FINALE
    sectionTitle(doc, 'Checklist récapitulative — À imprimer');
    subTitle(doc, 'Assurances (dans les 30 jours)');
    checkBox(doc, 'LAA : SUVA ou assureur privé — délai 30 jours');
    checkBox(doc, 'IJM : passage individuel à l\'assureur collectif — délai 30–90 jours');
    checkBox(doc, 'RC professionnelle : souscrire une assurance RC pro (CHF 200–400/an)');
    sp(doc, 6);
    subTitle(doc, 'Cotisations sociales');
    checkBox(doc, 'Affiliation caisse AVS cantonale');
    checkBox(doc, 'Virement automatique mensuel → compte provisions (15 % des revenus)');
    sp(doc, 6);
    subTitle(doc, 'Prévoyance');
    checkBox(doc, 'Capital LPP → fondation de libre passage choisie');
    checkBox(doc, 'Pilier 3a : augmenter les cotisations (jusqu\'à CHF 35 280/an sans LPP pro)');
    sp(doc, 6);
    subTitle(doc, 'Administratif & fiscal');
    checkBox(doc, 'Compte bancaire professionnel ouvert');
    checkBox(doc, 'Facturation en place (modèles, QR-code)');
    checkBox(doc, 'Contrats types prêts (contrat de service, NDA, CGV)');
    checkBox(doc, 'Acomptes d\'impôts mis en place avec l\'administration fiscale cantonale');
    checkBox(doc, 'Comptabilité initialisée (minimum : Excel revenus/dépenses)');

    // ── RESSOURCES
    sectionTitle(doc, 'Ressources officielles');
    bulletText(doc, 'Calculateur de charges IndéSwiss : indeswiss.ch/calculateur.html');
    bulletText(doc, 'Informations officielles : ch.ch/fr/travail/independance-professionnelle');
    bulletText(doc, 'SUVA — assurance accidents : suva.ch');
    bulletText(doc, 'AHV-IV — cotisations AVS : ahv-iv.ch');
    bulletText(doc, 'BSV — prévoyance LPP : bsv.admin.ch');
    bulletText(doc, 'AFC — TVA : mwst.admin.ch');
    sp(doc, 12);
    infoBox(doc, 'Avertissement légal : ce document est fourni à titre informatif uniquement. Il ne constitue pas un conseil juridique, fiscal ou d\'assurance. Consultez un professionnel agréé pour toute décision importante. Informations basées sur le droit fédéral suisse en vigueur à la date de publication (2025).');

    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(pages.start + i);
      footer(doc, i + 1, pages.count);
    }

    doc.end();
    out.on('finish', () => { console.log('✓ kit-transition-employe-independant.pdf'); resolve(); });
  });
}

// ── Main ──────────────────────────────────────────────────────────────────
(async () => {
  try {
    await Promise.all([
      createContratPDF(),
      createNDAPDF(),
      createCGVPDF(),
      createGuidePDF(),
      createKitPDF(),
    ]);
    console.log('\nTous les PDFs créés dans : ' + __dirname);
  } catch (e) {
    console.error('Erreur :', e.message, e.stack);
    process.exit(1);
  }
})();
