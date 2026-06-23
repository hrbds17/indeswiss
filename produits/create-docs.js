// IndéSwiss — Générateur de documents professionnels
const {
  Document, Packer, Paragraph, TextRun, Header, Footer,
  AlignmentType, BorderStyle, PageNumber, LevelFormat,
  Table, TableRow, TableCell, WidthType, ShadingType,
} = require('docx');
const fs = require('fs');
const path = require('path');

// ── Palette ────────────────────────────────────────────────────────────────
const NAVY  = '1C2B4B';
const RED   = 'D52B1E';
const GRAY  = '6B7280';
const BLACK = '1A1F3A';
const LIGHT = 'F4F6FA';

// ── Mise en page A4, marges 2 cm ──────────────────────────────────────────
// 1 cm = 567 DXA  |  A4 width = 11906 DXA
const MARGIN_L = 1134; // 2 cm
const MARGIN_R = 1134;
const W = 11906 - MARGIN_L - MARGIN_R; // 9638 DXA content width

// ── Helpers de base ───────────────────────────────────────────────────────
const sp = (b = 0, a = 0) => ({ spacing: { before: b, after: a } });

function run(text, opts = {}) {
  return new TextRun({ text, font: 'Arial', size: opts.size || 22, color: opts.color || BLACK,
    bold: opts.bold || false, italics: opts.italics || false, allCaps: opts.caps || false,
    underline: opts.underline ? {} : undefined });
}

function para(children, opts = {}) {
  return new Paragraph({
    children: Array.isArray(children) ? children : [run(children, opts)],
    alignment: opts.align || AlignmentType.JUSTIFIED,
    spacing: { before: opts.before || 60, after: opts.after || 80 },
    indent: opts.indent ? { left: opts.indent } : undefined,
    border: opts.borderBottom ? { bottom: { style: BorderStyle.SINGLE, size: opts.borderBottom, color: opts.borderColor || 'E5E7EB', space: 4 } } : undefined,
    numbering: opts.numbering ? { reference: opts.numbering, level: opts.level || 0 } : undefined,
    pageBreakBefore: opts.newPage || false,
  });
}

const spacer = (n = 1) => para('', { before: 0, after: n * 100 });

function docTitle(text) {
  return para([run(text, { bold: true, color: NAVY, size: 40, caps: true })],
    { align: AlignmentType.CENTER, before: 0, after: 120, borderBottom: 10, borderColor: RED });
}

function docSubtitle(text) {
  return para([run(text, { italics: true, color: GRAY, size: 20 })],
    { align: AlignmentType.CENTER, before: 0, after: 480 });
}

function h1(text) {
  return para([run(text, { bold: true, color: NAVY, size: 28, caps: true })],
    { before: 400, after: 100, borderBottom: 6, borderColor: RED });
}

function h2(text) {
  return para([run(text, { bold: true, color: NAVY, size: 24 })],
    { before: 240, after: 80 });
}

function h3(text) {
  return para([run(text, { bold: true, color: NAVY, size: 22 })],
    { before: 160, after: 60 });
}

function body(text, opts = {}) {
  return para([run(text, { ...opts, size: 22 })], { before: 60, after: 60, align: AlignmentType.JUSTIFIED, ...opts });
}

function boldBody(text) { return body(text, { bold: true }); }

function clause(num, text) {
  return para([run(num + ' ', { bold: true, color: NAVY, size: 22 }), run(text, { size: 22 })],
    { before: 80, after: 60, indent: 360 });
}

function bullet(text, opts = {}) {
  return para([run(text, { size: 22, ...opts })],
    { before: 40, after: 40, indent: 720, numbering: 'bullets', level: 0 });
}

function checkItem(text) {
  return para([run('□  ' + text, { size: 22 })], { before: 40, after: 40, indent: 360 });
}

function signLine(label) {
  return para(
    [run(label + '  ', { bold: true, size: 22, color: NAVY }),
     run('_'.repeat(50), { size: 22, color: '9CA3AF' })],
    { before: 200, after: 60 });
}

function infoBox(text) {
  const border = { style: BorderStyle.SINGLE, size: 4, color: '1C2B4B' };
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: { top: border, bottom: border, left: border, right: border },
        shading: { fill: 'EFF6FF', type: ShadingType.CLEAR },
        margins: { top: 120, bottom: 120, left: 200, right: 200 },
        width: { size: W, type: WidthType.DXA },
        children: [para([run(text, { size: 20, italics: true, color: NAVY })],
          { before: 0, after: 0 })],
      }),
    ]})],
  });
}

// ── Entête & pied de page ────────────────────────────────────────────────
function makeHeader() {
  return new Header({ children: [
    para([run('IndéSwiss', { bold: true, color: NAVY, size: 24 }),
          run('   ·   indeswiss.ch', { color: GRAY, size: 18 })],
      { before: 0, after: 0, align: AlignmentType.LEFT, borderBottom: 6, borderColor: 'E5E7EB' }),
  ]});
}

function makeFooter() {
  return new Footer({ children: [
    para([run('Document informatif — IndéSwiss © 2025   ·   Page ', { size: 16, color: GRAY }),
          new TextRun({ children: [PageNumber.CURRENT], font: 'Arial', size: 16, color: GRAY }),
          run('/', { size: 16, color: GRAY }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: 'Arial', size: 16, color: GRAY })],
      { before: 0, after: 0, align: AlignmentType.CENTER,
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB', space: 4 } } }),
  ]});
}

// ── Numérotation ─────────────────────────────────────────────────────────
const NUMBERING = { config: [
  { reference: 'bullets', levels: [{
    level: 0, format: LevelFormat.BULLET, text: '—',
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720, hanging: 360 } } },
  }]},
  { reference: 'checks', levels: [{
    level: 0, format: LevelFormat.BULLET, text: '□',
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720, hanging: 360 } } },
  }]},
]};

const PAGE_CFG = {
  size: { width: 11906, height: 16838 },
  margin: { top: 1134, right: MARGIN_R, bottom: 1134, left: MARGIN_L },
};

function section(children) {
  return { properties: { page: PAGE_CFG }, headers: { default: makeHeader() },
           footers: { default: makeFooter() }, children };
}

// ══════════════════════════════════════════════════════════════════════════
// DOCUMENT 1 — CONTRAT DE PRESTATION DE SERVICE
// ══════════════════════════════════════════════════════════════════════════
async function createContrat() {
  const doc = new Document({ numbering: NUMBERING, sections: [section([
    docTitle('Contrat de prestation de service'),
    docSubtitle('Conformément aux art. 394–406 du Code des obligations suisse (CO)'),

    h1('Préambule — Parties'),
    body('Entre les soussignés :'),
    spacer(),
    boldBody('Le Mandataire :'),
    clause('', '[Prénom Nom], [adresse], [NPA Ville], indépendant·e, numéro AVS : [XXX.XX.XXX.XXX], ci-après « le Mandataire »'),
    spacer(),
    boldBody('Et'),
    spacer(),
    boldBody('Le Mandant :'),
    clause('', '[Entreprise / Prénom Nom], [adresse], [NPA Ville], ci-après « le Mandant »'),
    spacer(),
    body('Il est convenu ce qui suit :'),

    h1('Art. 1 — Objet de la mission'),
    clause('1.1', 'Le Mandant confie au Mandataire la mission suivante : [description précise de la mission, livrables attendus et périmètre].'),
    clause('1.2', 'Le Mandataire s\'engage à exécuter cette mission avec soin et diligence, conformément à l\'art. 398 CO.'),
    clause('1.3', 'La présente convention est un contrat de mandat au sens des art. 394 ss CO. Le Mandataire promet une activité diligente et non un résultat garanti.'),

    h1('Art. 2 — Durée et jalons'),
    clause('2.1', 'La mission débute le [date de début] et se termine le [date de fin estimée].'),
    clause('2.2', 'Les jalons intermédiaires sont les suivants : [liste ou annexe A].'),
    clause('2.3', 'En cas de retard imputable au Mandant (informations manquantes, délais de validation non respectés), les délais contractuels sont automatiquement reportés de la durée du retard constaté.'),

    h1('Art. 3 — Rémunération'),
    clause('3.1', 'Les honoraires convenus sont de CHF [montant] [au forfait / à CHF [X] l\'heure, estimé à [N] heures].'),
    clause('3.2', 'Modalités de facturation : [acompte de 30 % à la commande / facturation mensuelle / à la livraison].'),
    clause('3.3', 'Les factures sont payables dans les 30 jours. Passé ce délai, un intérêt moratoire de 5 % l\'an est exigible de plein droit, sans mise en demeure (art. 102–104 CO).'),
    clause('3.4', 'Des frais de rappel de CHF 30.– par rappel écrit sont facturés à partir du 2e rappel.'),
    clause('3.5', 'Pour les missions supérieures à CHF 2 000.–, un acompte de 30 % est exigible à la signature des présentes.'),

    h1('Art. 4 — Obligations du Mandataire'),
    clause('4.1', 'Le Mandataire exécute la mission personnellement, sauf accord écrit contraire (art. 398 al. 3 CO).'),
    clause('4.2', 'Le Mandataire informe régulièrement le Mandant de l\'avancement de la mission (art. 400 CO).'),
    clause('4.3', 'Le Mandataire restitue au Mandant tous les documents et biens confiés à la fin de la mission.'),
    clause('4.4', 'Le Mandataire est tenu à la confidentialité concernant toutes les informations non publiques reçues dans le cadre de sa mission.'),

    h1('Art. 5 — Obligations du Mandant'),
    clause('5.1', 'Le Mandant fournit au Mandataire toutes les informations, accès et ressources nécessaires à l\'exécution de la mission dans les délais convenus.'),
    clause('5.2', 'Le Mandant désigne une personne de contact disponible et habilitée à prendre des décisions.'),
    clause('5.3', 'Tout dépassement du délai de validation accordé au Mandant est réputé validation tacite après 5 jours ouvrables.'),

    h1('Art. 6 — Propriété intellectuelle'),
    clause('6.1', 'À complet paiement des honoraires, le Mandant acquiert la totalité des droits patrimoniaux d\'auteur sur les livrables (art. 16 LDA), y compris les droits de reproduction, diffusion, modification et exploitation commerciale, pour toute durée et tous territoires.'),
    clause('6.2', 'Les droits moraux de l\'auteur (art. 9 LDA) demeurent incessibles et ne sont pas affectés par la présente convention.'),
    clause('6.3', 'Avant complet paiement, aucun droit d\'exploitation n\'est transféré au Mandant. Les livrables restent la propriété exclusive du Mandataire.'),
    infoBox('Option licence (alternative) : Le Mandant bénéficie d\'une licence exclusive et irrévocable pour l\'exploitation commerciale des livrables. Le Mandataire conserve la titularité des droits d\'auteur. Supprimer l\'option non retenue avant signature.'),
    spacer(),

    h1('Art. 7 — Confidentialité'),
    clause('7.1', 'Chaque partie s\'engage à garder strictement confidentielles toutes les informations non publiques reçues de l\'autre partie dans le cadre de la présente mission.'),
    clause('7.2', 'Cette obligation s\'étend pendant toute la durée de la mission et pendant 3 (trois) ans après son terme.'),
    clause('7.3', 'Toute violation entraîne le paiement immédiat d\'une peine conventionnelle de CHF 10 000.– (dix mille francs), exigible sans mise en demeure et sans preuve de dommage (art. 160 CO). Le droit de réclamer un dommage supplémentaire est réservé.'),

    h1('Art. 8 — Résiliation (art. 404 CO)'),
    clause('8.1', 'Conformément à l\'art. 404 CO, chaque partie peut mettre fin au mandat en tout temps. Ce droit est d\'ordre public et ne peut être contractuellement écarté.'),
    clause('8.2', 'En cas de résiliation en temps inopportun par le Mandant, une indemnité forfaitaire de 20 % du solde des honoraires non encore facturés est due au Mandataire.'),
    clause('8.3', 'En cas de résiliation en temps inopportun par le Mandataire, celui-ci indemnise le Mandant à hauteur du préjudice effectivement subi.'),
    clause('8.4', 'Les prestations déjà effectuées sont facturées prorata temporis.'),

    h1('Art. 9 — Responsabilité'),
    clause('9.1', 'La responsabilité du Mandataire est limitée au montant des honoraires convenus dans le présent contrat.'),
    clause('9.2', 'Le Mandataire n\'est pas responsable des dommages indirects, pertes de profit ou pertes de données.'),
    clause('9.3', 'Cette limitation ne s\'applique pas en cas de faute grave ou intentionnelle (art. 100 CO).'),

    h1('Art. 10 — Indépendance'),
    clause('10.1', 'Le Mandataire exerce son activité en qualité d\'indépendant·e. Le présent contrat ne crée aucun rapport de travail au sens des art. 319 ss CO.'),
    clause('10.2', 'Le Mandataire est seul·e responsable de ses obligations fiscales et de ses cotisations sociales.'),

    h1('Art. 11 — Droit applicable et for'),
    clause('11.1', 'Le présent contrat est soumis exclusivement au droit suisse.'),
    clause('11.2', 'Tout litige est soumis à la compétence exclusive des tribunaux du canton de Vaud, siège à Lausanne (Tribunal civil de l\'arrondissement de Lausanne), conformément à l\'art. 17 CPC.'),

    h1('Art. 12 — Dispositions générales'),
    clause('12.1', 'Toute modification doit faire l\'objet d\'un avenant écrit signé des deux parties.'),
    clause('12.2', 'Si une clause s\'avère nulle, les autres restent valables (divisibilité).'),
    clause('12.3', 'Le présent contrat constitue l\'intégralité de l\'accord et remplace tout accord antérieur.'),

    spacer(2),
    body('Fait à __________________, le __________________', { align: AlignmentType.CENTER }),
    spacer(2),
    signLine('Le Mandataire :'),
    spacer(),
    signLine('Le Mandant :'),
    spacer(2),
    body('Modèle fourni à titre indicatif. Consultez un juriste pour toute adaptation spécifique.', { italics: true, color: GRAY }),
  ])]});

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(path.join(__dirname, 'contrat-prestation-service.docx'), buf);
  console.log('✓ contrat-prestation-service.docx');
}

// ══════════════════════════════════════════════════════════════════════════
// DOCUMENT 2 — NDA
// ══════════════════════════════════════════════════════════════════════════
async function createNDA() {
  const doc = new Document({ numbering: NUMBERING, sections: [section([
    docTitle('Accord de confidentialité (NDA)'),
    docSubtitle('Non-Disclosure Agreement — Droit suisse, CO art. 19, 160–163'),

    h1('Parties'),
    boldBody('Partie divulgatrice :'),
    clause('', '[Prénom Nom / Entreprise], [adresse], ci-après « la Partie Divulgatrice »'),
    spacer(),
    boldBody('Partie réceptrice :'),
    clause('', '[Prénom Nom / Entreprise], [adresse], ci-après « la Partie Réceptrice »'),
    spacer(),
    body('Ensemble dénommées « les Parties »'),
    spacer(),
    infoBox('Cet accord peut être conclu entre deux entreprises (B2B), entre un freelance et un client, ou entre deux personnes physiques.'),
    spacer(),

    h1('Art. 1 — Objet et contexte'),
    clause('1.1', 'Dans le cadre de [description du projet ou de la relation d\'affaires], les Parties sont amenées à s\'échanger des informations confidentielles.'),
    clause('1.2', 'Le présent accord définit les obligations de confidentialité de la Partie Réceptrice à l\'égard des informations communiquées par la Partie Divulgatrice.'),

    h1('Art. 2 — Définition des informations confidentielles'),
    clause('2.1', 'Sont réputées confidentielles toutes les informations, données, documents, savoir-faire, stratégies commerciales, listes de clients, codes source, plans financiers, et toute autre information non publique communiquée par la Partie Divulgatrice à la Partie Réceptrice, sous quelque forme que ce soit (orale, écrite, électronique, visuelle).'),
    clause('2.2', 'Le caractère confidentiel d\'une information n\'est pas subordonné à son marquage explicite « CONFIDENTIEL ».'),

    h1('Art. 3 — Exclusions'),
    body('Les obligations du présent accord ne s\'appliquent pas aux informations qui :'),
    bullet('Sont ou deviennent publiques sans faute de la Partie Réceptrice ;'),
    bullet('Étaient connues de la Partie Réceptrice avant leur communication, sur présentation de preuves ;'),
    bullet('Ont été reçues légalement d\'un tiers non tenu à la confidentialité ;'),
    bullet('Ont été développées indépendamment par la Partie Réceptrice sans utilisation des informations confidentielles ;'),
    bullet('Doivent être divulguées sur ordre d\'une autorité judiciaire ou administrative — dans ce cas, la Partie Réceptrice en informe sans délai la Partie Divulgatrice.'),

    h1('Art. 4 — Obligations de la Partie Réceptrice'),
    clause('4.1', 'La Partie Réceptrice s\'engage à :'),
    bullet('Garder strictement confidentielles toutes les informations reçues ;'),
    bullet('N\'utiliser les informations confidentielles qu\'aux fins définies à l\'art. 1 ;'),
    bullet('Ne pas divulguer les informations à des tiers sans accord écrit préalable ;'),
    bullet('Limiter l\'accès aux informations aux seules personnes qui en ont besoin, et s\'assurer qu\'elles sont elles-mêmes liées par une obligation de confidentialité équivalente ;'),
    bullet('Protéger les informations avec le même soin qu\'elle accorde à ses propres informations confidentielles.'),
    clause('4.2', 'Les informations confidentielles restent la propriété exclusive de la Partie Divulgatrice.'),

    h1('Art. 5 — Durée'),
    clause('5.1', 'Le présent accord prend effet à la date de signature.'),
    clause('5.2', 'Les obligations de confidentialité perdurent pendant 3 (trois) ans après la fin de la relation, quelle qu\'en soit la cause.'),
    clause('5.3', 'Pour les secrets de fabrication, algorithmes ou formules identifiés comme tels, les obligations sont perpétuelles.'),

    h1('Art. 6 — Peine conventionnelle (art. 160–163 CO)'),
    clause('6.1', 'Toute violation du présent accord entraîne le paiement immédiat d\'une peine conventionnelle de CHF 15 000.– (quinze mille francs), exigible sans mise en demeure préalable et sans que la Partie Divulgatrice ne doive prouver un dommage (art. 160 CO).'),
    clause('6.2', 'Le droit de réclamer un dommage supplémentaire, notamment un manque à gagner, est expressément réservé.'),
    clause('6.3', 'Le juge peut réduire la peine conventionnelle s\'il l\'estime manifestement excessive (art. 163 al. 3 CO).'),

    h1('Art. 7 — Restitution des informations'),
    body('À la fin de la relation ou sur demande de la Partie Divulgatrice, la Partie Réceptrice restituera ou détruira toutes les informations confidentielles reçues, y compris les copies et fichiers électroniques, et en attestera par écrit dans les 10 jours.'),

    h1('Art. 8 — Droit applicable et for'),
    body('Le présent accord est soumis au droit suisse. Tout litige est soumis à la compétence exclusive des tribunaux du canton de Vaud, siège à Lausanne.'),

    spacer(2),
    body('Fait à __________________, le __________________', { align: AlignmentType.CENTER }),
    spacer(2),
    signLine('Partie Divulgatrice :'),
    spacer(),
    signLine('Partie Réceptrice :'),
  ])]});

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(path.join(__dirname, 'accord-confidentialite.docx'), buf);
  console.log('✓ accord-confidentialite.docx');
}

// ══════════════════════════════════════════════════════════════════════════
// DOCUMENT 3 — CGV
// ══════════════════════════════════════════════════════════════════════════
async function createCGV() {
  const doc = new Document({ numbering: NUMBERING, sections: [section([
    docTitle('Conditions générales de vente'),
    docSubtitle('[Prénom Nom / Nom commercial] — Freelance · Suisse — Version janvier 2025'),

    body('Ces CGV s\'appliquent à toutes les prestations de services fournies par [Prénom Nom], ci-après « le Prestataire », à ses clients professionnels et particuliers, sauf dérogation écrite.'),

    h1('Art. 1 — Champ d\'application'),
    clause('1.1', 'Les présentes CGV s\'appliquent à toute commande de prestation de service passée auprès du Prestataire.'),
    clause('1.2', 'En passant une commande, le Client accepte sans réserve les présentes CGV.'),
    clause('1.3', 'Toute dérogation doit faire l\'objet d\'un accord écrit spécifique prévalant sur les présentes CGV.'),

    h1('Art. 2 — Commandes et devis'),
    clause('2.1', 'Toute commande est formalisée par un devis signé ou un bon de commande écrit (y compris par e-mail).'),
    clause('2.2', 'Le devis est valable 30 jours à compter de son émission.'),
    clause('2.3', 'Toute modification de la commande après démarrage des travaux peut entraîner une révision du prix et des délais, formalisée par un avenant.'),

    h1('Art. 3 — Prix et facturation'),
    clause('3.1', 'Les prix sont indiqués en francs suisses (CHF), hors TVA sauf mention contraire.'),
    clause('3.2', 'Note TVA : le Prestataire n\'est pas assujetti à la TVA (CA annuel inférieur à CHF 100 000). [Supprimer si assujetti — indiquer alors le numéro TVA.]'),
    clause('3.3', 'Les factures sont émises à la livraison ou selon les jalons convenus.'),
    clause('3.4', 'Pour les missions supérieures à CHF 2 000.–, un acompte de 30 % est exigible à la commande.'),

    h1('Art. 4 — Conditions de paiement'),
    clause('4.1', 'Les factures sont payables dans les 30 (trente) jours calendaires dès la date d\'émission.'),
    clause('4.2', 'Passé ce délai, sans mise en demeure (art. 102 al. 2 CO), un intérêt moratoire de 5 % l\'an est automatiquement exigible (art. 104 CO).'),
    clause('4.3', 'Des frais de rappel de CHF 30.– par rappel écrit sont facturés à partir du 2e rappel.'),
    clause('4.4', 'En cas de non-paiement persistant, le Prestataire se réserve le droit de suspendre toute prestation en cours et de recourir à la procédure de poursuite (LP).'),

    h1('Art. 5 — Délais de livraison'),
    clause('5.1', 'Les délais de livraison sont indicatifs, sauf accord écrit contraire.'),
    clause('5.2', 'Le Prestataire n\'est pas responsable des retards causés par le Client (informations tardives, validations en retard, accès non fournis).'),
    clause('5.3', 'En cas de force majeure (maladie, catastrophe, interruption de services tiers essentiels), les délais sont suspendus de plein droit pour la durée de l\'empêchement.'),

    h1('Art. 6 — Propriété intellectuelle'),
    clause('6.1', 'Tous les livrables restent la propriété intellectuelle du Prestataire jusqu\'à complet paiement des honoraires.'),
    clause('6.2', 'À complet paiement, les droits d\'exploitation convenus sont transférés au Client selon les modalités du contrat de mission.'),
    clause('6.3', 'Le Prestataire se réserve le droit de mentionner le Client comme référence commerciale, sauf accord contraire exprès.'),

    h1('Art. 7 — Responsabilité et garanties'),
    clause('7.1', 'Le Prestataire s\'engage à exécuter ses missions avec soin et diligence (art. 398 CO).'),
    clause('7.2', 'La responsabilité du Prestataire est limitée au montant HT de la mission concernée.'),
    clause('7.3', 'Le Prestataire n\'est pas responsable des dommages indirects, pertes d\'exploitation ou manques à gagner.'),
    clause('7.4', 'Le Client est responsable de valider les livrables dans les 5 jours ouvrables suivant la livraison. Passé ce délai, la livraison est réputée acceptée.'),

    h1('Art. 8 — Résiliation'),
    clause('8.1', 'En cas d\'annulation par le Client après démarrage des travaux, les prestations réalisées sont facturées prorata temporis, augmentées d\'une indemnité forfaitaire de 20 % du solde.'),
    clause('8.2', 'En cas de manquement grave du Prestataire, le Client peut résilier le contrat après mise en demeure restée sans effet pendant 10 jours ouvrables.'),

    h1('Art. 9 — Protection des données (nLPD)'),
    clause('9.1', 'Le Prestataire traite les données personnelles du Client conformément à la Loi fédérale sur la protection des données (nLPD, en vigueur depuis le 1er septembre 2023).'),
    clause('9.2', 'Les données sont utilisées exclusivement pour l\'exécution des prestations et la relation commerciale.'),
    clause('9.3', 'Le Client dispose d\'un droit d\'accès, de rectification et de suppression de ses données sur demande écrite.'),

    h1('Art. 10 — Droit applicable et for'),
    clause('10.1', 'Les présentes CGV sont régies par le droit suisse.'),
    clause('10.2', 'En cas de litige, les parties s\'efforceront de trouver une solution amiable. À défaut, le litige sera soumis aux tribunaux compétents du canton de Vaud.'),

    spacer(2),
    body('[Prénom Nom] — [adresse] — [e-mail] — indeswiss.ch', { align: AlignmentType.CENTER, italics: true, color: GRAY }),
  ])]});

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(path.join(__dirname, 'conditions-generales-vente.docx'), buf);
  console.log('✓ conditions-generales-vente.docx');
}

// ══════════════════════════════════════════════════════════════════════════
// DOCUMENT 4 — GUIDE 10 DÉMARCHES
// ══════════════════════════════════════════════════════════════════════════
async function createGuide() {
  const doc = new Document({ numbering: NUMBERING, sections: [section([
    docTitle('Les 10 premières démarches de l\'indépendant·e en Suisse'),
    docSubtitle('Guide pratique · Suisse romande · 2025'),

    body('Devenir indépendant·e en Suisse est administrativement plus simple que dans beaucoup d\'autres pays. Voici les 10 étapes essentielles, dans l\'ordre chronologique, avec les délais et contacts utiles.'),
    spacer(),

    h1('01 — Affiliation à la caisse de compensation AVS'),
    h3('Obligatoire dès le premier revenu (si > CHF 2 300/an)'),
    body('Délai de traitement : 2 à 6 semaines'),
    spacer(),
    body('Auprès de qui :'),
    bullet('Vaud : Caisse AVS Vaud — caisseavsvaud.ch'),
    bullet('Genève : OCAS — ocas.ch'),
    bullet('Fribourg : Caisse de compensation FR — ccfr.ch'),
    bullet('Neuchâtel, Jura, Valais : caisse cantonale respective'),
    spacer(),
    body('Pièces à fournir :'),
    bullet('Copie pièce d\'identité (carte d\'identité ou passeport)'),
    bullet('Preuve d\'activité (contrat signé, devis accepté, extrait de compte)'),
    bullet('Formulaire de demande d\'affiliation (disponible sur le site de votre caisse)'),
    spacer(),
    infoBox('Vous recevrez votre numéro d\'affilié et un premier calcul de cotisations basé sur un revenu estimé. Corrigez-le chaque année avec votre bénéfice réel pour éviter un rappel ou un remboursement.'),
    spacer(),

    h1('02 — Calculer vos charges sociales'),
    h3('Avant de fixer vos tarifs — outil gratuit : indeswiss.ch/calculateur.html'),
    body('Les cotisations AVS/AI/APG représentent environ 10 à 11 % de votre revenu net selon le barème en vigueur. La caisse facture généralement de manière trimestrielle.'),
    spacer(),
    infoBox('Règle d\'or : provisionnez 15 % de chaque facture encaissée sur un compte dédié. Cela couvre les cotisations AVS + une marge de sécurité pour les impôts.'),
    spacer(),

    h1('03 — Ouvrir un compte bancaire professionnel'),
    h3('Recommandé dès le premier jour'),
    body('Options économiques en Suisse :'),
    bullet('Neon Business — CHF 0/mois (0 frais de tenue de compte)'),
    bullet('Revolut Business — plan gratuit disponible'),
    bullet('PostFinance Business — CHF 5/mois, QR-facture native intégrée'),
    bullet('Raiffeisen — tarifs variables selon région'),
    spacer(),
    body('Séparer finances professionnelles et personnelles simplifie la comptabilité et la déclaration fiscale, et est exigé par certains clients B2B.'),

    h1('04 — Souscrire vos assurances'),
    h3('Dans les 30 jours suivant la fin de votre emploi précédent — délai critique'),
    body('Assurance-accidents (LAA) : facultative pour les indépendants, fortement recommandée. La couverture de votre ancien employeur expire 31 jours après votre dernier jour de salaire. Contactez la SUVA (suva.ch) ou un assureur privé.'),
    spacer(),
    body('Indemnités journalières maladie (IJM) : demandez le passage en assurance individuelle à l\'assureur collectif de votre ancien employeur dans les 30–90 jours (délai variable selon assureur).'),
    spacer(),
    body('RC professionnelle : recommandée pour tout freelance (CHF 200–400/an). Couvre les dommages causés à des tiers dans l\'exercice de votre activité.'),
    spacer(),
    body('LAMal : aucune action requise. Continuez à payer vos primes habituelles.'),

    h1('05 — Mettre en place votre facturation'),
    h3('Éléments obligatoires sur toute facture suisse'),
    body('Mentions obligatoires sur chaque facture :'),
    bullet('Vos nom et adresse complets'),
    bullet('Nom et adresse du client'),
    bullet('Date d\'émission et numéro de facture unique (séquentiel)'),
    bullet('Description précise de la prestation effectuée'),
    bullet('Montant en CHF (+ mention TVA si assujetti)'),
    bullet('IBAN ou QR-code de paiement (QR-facture suisse)'),
    bullet('Délai de paiement explicite (ex. « Payable dans les 30 jours »)'),
    spacer(),
    body('Générer votre QR-code gratuitement : factura.ch, qrmodul.ch ou via votre e-banking.'),
    spacer(),
    infoBox('Depuis 2025, les adresses structurées (Type S) sont requises dans le QR-code. Vérifiez que votre outil de génération est à jour. Le vieux BVR est définitivement abandonné.'),
    spacer(),

    h1('06 — Tenir une comptabilité simple'),
    h3('Obligation légale — conservation 10 ans'),
    body('Méthode minimale pour débuter :'),
    bullet('Un fichier Excel avec colonnes : Date | Description | Montant | Catégorie'),
    bullet('Onglet Revenus + Onglet Dépenses'),
    bullet('Conserver tous les justificatifs (papier ou scan PDF)'),
    spacer(),
    body('Logiciels adaptés aux petits indépendants :'),
    bullet('CashCtrl — gratuit jusqu\'à 100 transactions/mois'),
    bullet('Banana Accounting — CHF 49/an, idéal TPE'),
    bullet('Magic Heidi — facturation + QR-facture + scan reçus, freemium'),
    bullet('Bexio — solution complète, CHF 35/mois'),

    h1('07 — Déclarer vos revenus aux impôts'),
    body('Vos revenus d\'activité indépendante sont déclarés dans votre déclaration fiscale annuelle ordinaire, dans le formulaire spécifique « Activité lucrative indépendante » (varie selon canton).'),
    spacer(),
    body('Principales déductions autorisées :'),
    bullet('Cotisations AVS/AI/APG/AF payées (100 % déductibles)'),
    bullet('Cotisations LPP (2e pilier) et pilier 3a (jusqu\'à CHF 35 280/an sans LPP)'),
    bullet('Frais professionnels : matériel, logiciels, téléphone, déplacements'),
    bullet('Bureau à domicile (si pièce exclusivement professionnelle)'),
    bullet('Formation continue liée à votre activité'),
    spacer(),
    infoBox('Demandez des acomptes d\'impôts dès la première année auprès de votre administration fiscale cantonale. Évite une facture d\'impôts surprise en fin d\'année.'),
    spacer(),

    h1('08 — Vérifier le seuil TVA'),
    body('L\'inscription à la TVA est obligatoire uniquement si votre chiffre d\'affaires annuel dépasse CHF 100 000.'),
    spacer(),
    body('Comment s\'inscrire : sur mwst.admin.ch (Administration fédérale des contributions).'),
    spacer(),
    body('Taux TVA suisses 2025 :'),
    bullet('Taux normal : 8,1 %'),
    bullet('Taux réduit (alimentation, livres, médicaments) : 2,6 %'),
    bullet('Hébergement : 3,8 %'),
    spacer(),
    infoBox('Astuce : si vous approchez du seuil de CHF 100 000, une inscription volontaire peut être avantageuse — vous récupérez la TVA sur vos achats professionnels.'),
    spacer(),

    h1('09 — Formaliser vos relations clients'),
    body('Utilisez systématiquement des documents contractuels dès la première mission :'),
    bullet('Contrat de prestation de service (inclus dans ce pack) — pour chaque mission'),
    bullet('Accord de confidentialité / NDA (inclus) — si des informations sensibles sont échangées'),
    bullet('Conditions générales de vente (incluses) — à mentionner sur chaque devis et facture'),
    spacer(),
    body('Un e-mail d\'acceptation d\'un devis vaut contrat en droit suisse — mais un document signé vous protège mieux en cas de litige.'),

    h1('10 — Inscrire une raison individuelle (si pertinent)'),
    body('L\'inscription au Registre du commerce est obligatoire uniquement si votre CA dépasse CHF 100 000/an.'),
    spacer(),
    body('Inscription volontaire : possible à tout moment, gratuite pour une raison individuelle.'),
    bullet('Site : registreducommerce.ch (REFiDA) → inscription en ligne'),
    bullet('Délai : 2–4 semaines'),
    bullet('Avantage : crédibilité accrue, accès à certains marchés publics'),
    spacer(),

    h1('Bon à savoir — Points clés'),
    bullet('Cotisations AVS intégralement déductibles du revenu imposable'),
    bullet('Pilier 3a : jusqu\'à CHF 35 280/an si pas de LPP, entièrement déductible'),
    bullet('Conservez tous vos justificatifs de frais pendant 10 ans'),
    bullet('Un fiduciaire coûte CHF 150–300/h — réservez-le aux déclarations complexes'),
    bullet('L\'avis de taxation (impôts) peut arriver 1 à 2 ans après l\'exercice — provisionnez'),
    spacer(2),
    body('IndéSwiss · indeswiss.ch — Document informatif, non constitutif d\'un conseil juridique ou fiscal.', { italics: true, color: GRAY }),
  ])]});

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(path.join(__dirname, 'guide-demarches-independant.docx'), buf);
  console.log('✓ guide-demarches-independant.docx');
}

// ══════════════════════════════════════════════════════════════════════════
// DOCUMENT 5 — KIT TRANSITION
// ══════════════════════════════════════════════════════════════════════════
async function createKitTransition() {
  const doc = new Document({ numbering: NUMBERING, sections: [section([
    docTitle('Kit Transition Employé·e → Indépendant·e en Suisse'),
    docSubtitle('Tout ce que vous allez perdre · Ce qu\'il faut prévoir · 2025'),

    body('Devenir indépendant·e change radicalement votre rapport aux assurances sociales. En tant qu\'employé·e, votre employeur prenait en charge la moitié de vos cotisations et vous couvrait automatiquement. Tout cela disparaît du jour au lendemain.'),
    spacer(),
    body('Ce kit vous guide à travers chaque couverture perdue, les actions concrètes à entreprendre, et combien mettre de côté pour traverser la période de transition sans stress financier.'),
    spacer(),

    // PARTIE 1 — AC
    h1('Partie 1 — L\'assurance chômage (AC / LACI)'),
    h2('Pouvez-vous toucher le chômage en quittant votre emploi ?'),

    h3('1.1 La règle de base'),
    body('Pour avoir droit aux indemnités chômage (art. 13 LACI), vous devez :'),
    bullet('Avoir cotisé au moins 12 mois dans les 2 ans précédant la fin de votre emploi'),
    bullet('Être sans emploi « sans faute » ou avec une faute limitée'),
    bullet('Être disponible pour un emploi et effectuer des recherches actives (ORP)'),
    spacer(),

    h3('1.2 Si vous quittez volontairement'),
    infoBox('Si c\'est vous qui donnez votre congé sans motif grave reconnu, l\'ORP applique une suspension des indemnités de 31 à 60 jours (art. 30 LACI) — 44 jours en règle générale. Ce n\'est pas un refus définitif : après la suspension, vos droits reprennent normalement.'),
    spacer(),

    h3('1.3 Durée des indemnités'),
    new Table({
      width: { size: W, type: WidthType.DXA },
      columnWidths: [Math.round(W*0.55), Math.round(W*0.45)],
      rows: [
        new TableRow({ children: [
          new TableCell({ shading: { fill: NAVY, type: ShadingType.CLEAR },
            width: { size: Math.round(W*0.55), type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [para([run('Mois cotisés', { bold: true, color: 'FFFFFF', size: 22 })], { before: 0, after: 0 })],
            borders: { top: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, bottom: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, left: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, right: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'} },
          }),
          new TableCell({ shading: { fill: NAVY, type: ShadingType.CLEAR },
            width: { size: Math.round(W*0.45), type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [para([run('Indemnités max', { bold: true, color: 'FFFFFF', size: 22 })], { before: 0, after: 0 })],
            borders: { top: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, bottom: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, left: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, right: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'} },
          }),
        ]}),
        ...[
          ['12 à 24 mois', '260 jours (≈ 52 semaines)'],
          ['24 mois et plus', '400 jours (≈ 80 semaines)'],
          ['Moins de 12 mois', 'Droits réduits ou inexistants'],
        ].map((row, i) => new TableRow({ children: row.map((cell, j) => {
          const fill = i % 2 === 0 ? 'FFFFFF' : LIGHT;
          const w = j === 0 ? Math.round(W*0.55) : Math.round(W*0.45);
          const b = { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' };
          return new TableCell({
            shading: { fill, type: ShadingType.CLEAR }, width: { size: w, type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            borders: { top: b, bottom: b, left: b, right: b },
            children: [para([run(cell, { size: 22 })], { before: 0, after: 0 })],
          });
        })})),
      ],
    }),
    spacer(),
    body('L\'indemnité journalière représente 70 % de votre dernier salaire assuré (80 % si enfants à charge ou taux d\'invalidité reconnu).'),
    spacer(),

    h3('1.4 Indemnités + lancement d\'activité indépendante : possible ?'),
    body('OUI — et c\'est très méconnu. Les art. 71a à 71d LACI prévoient des « allocations d\'initiation au travail indépendant ». Vous pouvez percevoir des indemnités tout en développant votre activité sous conditions :'),
    bullet('Avoir plus de 20 ans'),
    bullet('Présenter un plan d\'affaires économiquement viable à l\'ORP'),
    bullet('Être sans emploi sans faute personnelle'),
    spacer(),
    infoBox('Action requise : AVANT de quitter votre emploi, renseignez-vous auprès de votre ORP cantonal sur vos droits exacts et sur la procédure art. 71a–71d LACI. Une fois indépendant avec un revenu suffisant, vous sortez définitivement du système AC.'),
    spacer(),

    // PARTIE 2 — LPP
    h1('Partie 2 — Le 2e pilier (LPP)'),
    h2('Que devient votre capital de prévoyance ?'),

    h3('2.1 Ce qui se passe automatiquement'),
    body('À la fin de votre contrat de travail, votre caisse de pension transfère votre avoir LPP vers :'),
    bullet('L\'institution de prévoyance de votre nouvel employeur (si vous retrouvez un emploi), ou'),
    bullet('Une fondation de libre passage de votre choix (si vous devenez indépendant)'),
    spacer(),
    infoBox('Délai légal : si vous ne donnez aucune instruction dans les 6 mois, les fonds vont automatiquement à la Fondation institution supplétive LPP (art. 4 LFLP). Ne laissez pas votre capital « abandonné » là — les taux d\'intérêt sont minimes.'),
    spacer(),

    h3('2.2 Choisir une fondation de libre passage'),
    body('Principales options (comparer les taux d\'intérêt annuels) :'),
    bullet('BCV Fondation de libre passage (Vaud)'),
    bullet('PostFinance Fondation de libre passage'),
    bullet('Viac ou Frankly — placement en ETF, rendement potentiel plus élevé, risque plus élevé'),
    bullet('UBS, Raiffeisen — comptes ou polices classiques'),
    spacer(),

    h3('2.3 Retrait anticipé pour activité indépendante (art. 5 LFLP)'),
    body('Si vous devenez indépendant·e reconnu·e par votre caisse AVS, vous pouvez retirer votre capital LPP en espèces.'),
    spacer(),
    body('Conditions :'),
    bullet('Statut d\'indépendant reconnu (décision de votre caisse AVS cantonale — délai 2–6 semaines)'),
    bullet('Avant 50 ans : retrait intégral possible'),
    bullet('Après 50 ans : seule la moitié de l\'avoir ou l\'avoir à 50 ans (si supérieur) peut être retiré'),
    spacer(),
    body('Imposition du retrait LPP : imposé séparément du revenu ordinaire, à un taux réduit (environ 1/5 du taux marginal, selon canton). Exemple : retrait CHF 80 000 → impôt estimé CHF 5 000 à 12 000.'),
    spacer(),
    infoBox('Recommandation : ne retirez votre LPP que si vous avez un plan d\'affaires solide. Ce capital est votre retraite. Consultez votre conseiller fiscal avant de décider.'),
    spacer(),

    // PARTIE 3 — LAA
    h1('Partie 3 — L\'assurance-accidents (LAA)'),
    h2('Règle des 31 jours — agissez rapidement'),

    h3('3.1 Quand la couverture de votre employeur expire-t-elle ?'),
    body('La couverture LAA (accidents professionnels ET non professionnels) cesse exactement 31 jours après le dernier jour où vous avez droit à au moins un demi-salaire (art. 3 al. 2 LAA).'),
    spacer(),
    infoBox('Exemple : votre dernier jour de travail est le 31 janvier → couverture LAA expirée le 2 mars. Sans assurance, un accident de ski le 5 mars n\'est couvert que par la LAMal (avec franchise + 10 % de quote-part à votre charge).'),
    spacer(),

    h3('3.2 Option 1 : couverture provisoire SUVA'),
    body('La SUVA propose une assurance par convention pour les personnes sans emploi (art. 8 LAA) :'),
    bullet('Durée maximum : 6 mois'),
    bullet('Délai d\'inscription : dans le mois suivant la fin de l\'emploi — ne ratez pas ce délai'),
    bullet('Coût estimé : CHF 60–80/mois'),
    bullet('Contact : suva.ch → « Assurance chefs d\'entreprise et indépendants »'),
    spacer(),

    h3('3.3 Option 2 : assurance volontaire comme indépendant'),
    body('Assureurs privés (profils bureau/conseil) :'),
    bullet('Zurich, AXA, Helvetia, Allianz, Swica'),
    bullet('Coût estimé profil administratif : CHF 500–1 500/an selon couverture'),
    spacer(),

    // PARTIE 4 — IJM
    h1('Partie 4 — L\'assurance IJM (indemnités journalières maladie)'),

    h3('4.1 Ce que vous perdez'),
    body('La couverture collective IJM de votre employeur (généralement 80 % du salaire pendant 720 ou 730 jours en cas de maladie) s\'arrête au dernier jour de votre contrat de travail.'),
    spacer(),

    h3('4.2 Le droit au passage individuel (art. 72 LAMal)'),
    body('Tout résident suisse entre 15 et 65 ans a le droit légal de conclure une assurance IJM individuelle sans sélection médicale — mais dans un délai précis.'),
    spacer(),
    infoBox('Délai critique : 30 à 90 jours après la fin de l\'emploi selon l\'assureur de votre employeur. Passé ce délai, l\'assureur peut exiger un questionnaire de santé et refuser ou limiter votre couverture. Agissez dans les premières semaines.'),
    spacer(),
    body('Comment faire : demandez à votre employeur le nom de l\'assureur IJM collectif, puis contactez directement cet assureur pour le passage individuel.'),
    spacer(),

    h3('4.3 En tant qu\'indépendant : couverture recommandée'),
    body('IJM individuelle couvrant 80 % du revenu assuré, avec délai de carence 30–60 jours. Coût : CHF 800–2 500/an selon âge et revenu assuré.'),
    body('Assureurs : Swica, CSS, Helsana, Visana, KPT.'),
    spacer(),

    // PARTIE 5 — CE QUI NE CHANGE PAS
    h1('Partie 5 — Ce qui ne change pas'),

    h3('5.1 LAMal (assurance maladie de base)'),
    body('Aucun changement. Continuez à payer vos primes habituelles. La LAMal n\'est pas liée à l\'emploi.'),
    spacer(),

    h3('5.2 Pilier 3a'),
    body('Vous pouvez continuer à cotiser. Sans LPP professionnelle (2e pilier), le plafond monte à CHF 35 280/an (2025) — entièrement déductible fiscalement. Opportunité à saisir.'),
    spacer(),

    // PARTIE 6 — COUSSIN DE SÉCURITÉ
    h1('Partie 6 — Le coussin de sécurité'),
    h2('Combien mettre de côté avant de se lancer ?'),

    h3('Formule de base'),
    body('Coussin recommandé = 6 mois de charges fixes personnelles + 1 trimestre de cotisations AVS estimées + franchise et quote-part LAMal annuelle'),
    spacer(),

    h3('Exemple concret'),
    new Table({
      width: { size: W, type: WidthType.DXA },
      columnWidths: [Math.round(W*0.65), Math.round(W*0.35)],
      rows: [
        new TableRow({ children: [
          new TableCell({ shading: { fill: NAVY, type: ShadingType.CLEAR },
            width: { size: Math.round(W*0.65), type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [para([run('Poste (revenu cible CHF 60 000/an, charges CHF 3 500/mois)', { bold: true, color: 'FFFFFF', size: 22 })], { before: 0, after: 0 })],
            borders: { top: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, bottom: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, left: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, right: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'} },
          }),
          new TableCell({ shading: { fill: NAVY, type: ShadingType.CLEAR },
            width: { size: Math.round(W*0.35), type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [para([run('Montant CHF', { bold: true, color: 'FFFFFF', size: 22 })], { before: 0, after: 0, align: AlignmentType.RIGHT })],
            borders: { top: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, bottom: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, left: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'}, right: {style:BorderStyle.SINGLE,size:1,color:'FFFFFF'} },
          }),
        ]}),
        ...[
          ['6 mois charges fixes (CHF 3 500 × 6)', '21 000'],
          ['1 trimestre AVS (≈10 % × 60 000 / 4)', '1 500'],
          ['Franchise + quote-part LAMal', '1 000'],
          ['TOTAL COUSSIN RECOMMANDÉ', '23 500'],
        ].map((row, i) => new TableRow({ children: row.map((cell, j) => {
          const isTotal = i === 3;
          const fill = isTotal ? 'EFF6FF' : (i % 2 === 0 ? 'FFFFFF' : LIGHT);
          const w = j === 0 ? Math.round(W*0.65) : Math.round(W*0.35);
          const b = { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' };
          return new TableCell({
            shading: { fill, type: ShadingType.CLEAR }, width: { size: w, type: WidthType.DXA },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            borders: { top: b, bottom: b, left: b, right: b },
            children: [para([run(cell, { size: 22, bold: isTotal, color: isTotal ? NAVY : BLACK })],
              { before: 0, after: 0, align: j === 1 ? AlignmentType.RIGHT : AlignmentType.LEFT })],
          });
        })})),
      ],
    }),
    spacer(),
    body('Stratégie d\'épargne pré-transition : visez CHF 1 500–2 000/mois d\'épargne supplémentaire durant les 12 mois précédant votre départ.'),
    spacer(),

    // PARTIE 7 — CALENDRIER
    h1('Partie 7 — Calendrier de transition (mois -6 à +6)'),

    h3('MOIS -6 (6 mois avant votre départ)'),
    checkItem('Calculer votre coussin de sécurité cible'),
    checkItem('Ouvrir un compte d\'épargne dédié « Transition »'),
    checkItem('Commencer à prospecter vos futurs clients'),
    checkItem('Vérifier votre solde LPP auprès de votre caisse de pension'),
    checkItem('Se renseigner auprès de l\'ORP sur vos droits AC (art. 71a–71d)'),
    spacer(),

    h3('MOIS -3'),
    checkItem('Identifier votre assureur IJM collectif (via votre employeur) et noter le délai de passage'),
    checkItem('Choisir votre fondation de libre passage LPP'),
    checkItem('Consulter un conseiller fiscal sur l\'imposition de votre futur revenu d\'indépendant'),
    checkItem('Mettre en place les premières relations clients (devis, contrats)'),
    spacer(),

    h3('MOIS -1'),
    checkItem('Préparer le dossier d\'affiliation AVS (pièces d\'identité, preuves d\'activité)'),
    checkItem('Préparer le dossier de retrait LPP si souhaité'),
    checkItem('Informer votre employeur si ce n\'est pas déjà fait'),
    checkItem('Préparer vos modèles de contrats et CGV'),
    spacer(),

    h3('MOIS 0 — Dernier jour d\'emploi'),
    checkItem('Notez la date exacte : J+31 = fin de couverture LAA !'),
    checkItem('Obtenir l\'attestation de salaire finale (nécessaire pour l\'ORP)'),
    checkItem('Obtenir la confirmation de l\'avoir LPP de votre caisse de pension'),
    spacer(),

    h3('DANS LES 30 JOURS SUIVANTS — Délais critiques'),
    checkItem('Contacter la SUVA pour couverture provisoire LAA (délai : 30 jours !)'),
    checkItem('Demander le passage individuel IJM à l\'assureur collectif'),
    checkItem('S\'affilier à la caisse AVS cantonale'),
    checkItem('S\'inscrire à l\'ORP si vous souhaitez bénéficier des indemnités AC'),
    checkItem('Ouvrir votre compte bancaire professionnel'),
    spacer(),

    h3('MOIS +3 À +6'),
    checkItem('Premier bilan : revenus réels vs prévisions'),
    checkItem('Ajuster les provisions AVS si le revenu est différent de l\'estimation'),
    checkItem('Vérifier l\'adéquation de vos couvertures d\'assurances'),
    checkItem('Déclaration fiscale : mettre en place le système de justificatifs'),
    checkItem('Réviser le coussin de sécurité selon la réalité de votre activité'),
    spacer(),

    // CHECKLIST FINALE
    h1('Checklist récapitulative complète'),

    h2('Assurances (dans les 30 jours après la fin de l\'emploi)'),
    checkItem('LAA : contacter SUVA ou assureur privé — délai 30 jours'),
    checkItem('IJM : demander passage individuel à l\'assureur collectif — délai 30–90 jours'),
    checkItem('RC professionnelle : souscrire une assurance RC pro'),
    checkItem('LAMal : aucune action (continuité automatique)'),
    spacer(),

    h2('Cotisations sociales'),
    checkItem('Affiliation caisse AVS cantonale'),
    checkItem('Estimer le revenu annuel pour calcul des acomptes'),
    checkItem('Mettre en place un virement automatique mensuel → compte provisions (15 % des revenus)'),
    spacer(),

    h2('Prévoyance'),
    checkItem('Décider du sort du capital LPP (libre passage ou retrait pour activité indépendante)'),
    checkItem('Contacter la fondation de libre passage choisie'),
    checkItem('Pilier 3a : augmenter les cotisations (jusqu\'à CHF 35 280/an sans LPP pro)'),
    spacer(),

    h2('Administratif'),
    checkItem('Ouvrir compte bancaire professionnel'),
    checkItem('Mettre en place la facturation (modèles, générateur QR-code)'),
    checkItem('Préparer les contrats types (contrat de service, NDA, CGV)'),
    checkItem('Calculer et noter son seuil TVA (CHF 100 000)'),
    spacer(),

    h2('Fiscal'),
    checkItem('Contacter l\'administration fiscale cantonale pour les acomptes d\'impôts'),
    checkItem('Mettre en place la comptabilité (minimum : Excel revenus/dépenses)'),
    checkItem('Conserver tous les justificatifs de frais professionnels (10 ans)'),
    spacer(),

    h1('Ressources officielles'),
    bullet('Calculateur de charges IndéSwiss : indeswiss.ch/calculateur.html'),
    bullet('Informations officielles : ch.ch/fr/travail/independance-professionnelle'),
    bullet('ORP de votre canton : seco.admin.ch → Placement'),
    bullet('SUVA — assurance accidents : suva.ch'),
    bullet('AHV-IV — cotisations AVS : ahv-iv.ch'),
    bullet('BSV — prévoyance LPP : bsv.admin.ch'),
    bullet('AFC — TVA : mwst.admin.ch'),
    spacer(2),

    infoBox('Avertissement légal : ce document est fourni à titre informatif uniquement. Il ne constitue pas un conseil juridique, fiscal ou d\'assurance. Consultez un professionnel agréé pour toute décision importante. Informations basées sur le droit fédéral suisse en vigueur à la date de publication (2025).'),
    spacer(),
    body('IndéSwiss © 2025 — indeswiss.ch', { align: AlignmentType.CENTER, italics: true, color: GRAY }),
  ])]});

  const buf = await Packer.toBuffer(doc);
  fs.writeFileSync(path.join(__dirname, 'kit-transition-employe-independant.docx'), buf);
  console.log('✓ kit-transition-employe-independant.docx');
}

// ── Main ──────────────────────────────────────────────────────────────────
(async () => {
  try {
    await Promise.all([
      createContrat(),
      createNDA(),
      createCGV(),
      createGuide(),
      createKitTransition(),
    ]);
    console.log('\nTous les documents créés dans : ' + __dirname);
  } catch (e) {
    console.error('Erreur :', e.message);
    process.exit(1);
  }
})();
