# IndéSwiss — Calculateur de charges sociales pour indépendants suisses

> Hub administratif pour indépendants romands : calculateur gratuit + produits numériques + consultations.

---

## Structure du projet

```
indeswiss/
├── index.html          # Page d'accueil (SEO, landing, produits)
├── calculateur.html    # Calculateur interactif (lead magnet principal)
├── css/
│   └── style.css       # Design system complet (pas de framework externe)
├── js/
│   ├── calculateur.js  # Logique de calcul AVS/AI/APG/AF/LAA/IJM/LPP
│   └── main.js         # FAQ accordion + helpers
└── .claude/
    └── launch.json     # Config serveur local de preview
```

---

## Déploiement (gratuit, en 30 minutes)

### Option A — GitHub Pages (recommandé)

```bash
# 1. Créer un dépôt GitHub (github.com → New repository → "indeswiss")
git init
git add .
git commit -m "Initial commit — IndéSwiss v1.0"
git remote add origin https://github.com/TON_USERNAME/indeswiss.git
git push -u origin main

# 2. Sur GitHub : Settings → Pages → Source : main branch / root → Save
# URL publique : https://TON_USERNAME.github.io/indeswiss/
```

### Option B — Cloudflare Pages (domaine personnalisé gratuit)

1. Aller sur [pages.cloudflare.com](https://pages.cloudflare.com) → Create a project
2. Connecter votre dépôt GitHub → sélectionner `indeswiss`
3. Build settings : laisser vide (site statique pur)
4. Deploy → URL: `indeswiss.pages.dev`

### Domaine personnalisé indeswiss.ch

- Infomaniak : env. **CHF 15/an** pour un `.ch` (le moins cher du marché CH)
- URL : [infomaniak.com/fr/domaines](https://www.infomaniak.com/fr/domaines)
- Après achat : dans Cloudflare Pages → Custom domains → Ajouter `indeswiss.ch`
- Dans Infomaniak DNS : ajouter les CNAME fournis par Cloudflare (copier-coller, ~5 min)

---

## Monétisation — Comptes à créer

### 1. Gumroad (produits numériques)

- Créer un compte sur [gumroad.com](https://gumroad.com) → gratuit
- Commission : 10 % (0 % avec abonnement Gumroad à $10/mois — à activer quand vous dépassez CHF 200/mois)
- Créer 2 produits :
  - **Pack Administratif Freelance** → prix CHF 39
  - **Guide Complet Indépendant·e en Suisse** → prix CHF 25
- Remplacer les liens `href="https://gumroad.com"` dans `index.html` et `calculateur.html` par vos vrais liens Gumroad

### 2. Calendly (consultations)

- Créer un compte sur [calendly.com](https://calendly.com) → gratuit tier suffit
- Créer un événement "Consultation 1h — Setup Administratif" → CHF 90
- Intégrer Stripe pour paiement (Calendly → Payments → Stripe Connect)
- Remplacer le lien `href="https://calendly.com"` par votre lien de réservation

### 3. Stripe (paiements)

- Compte Stripe : [dashboard.stripe.com](https://dashboard.stripe.com) → pays : Suisse
- Délai de versement : J+7 (CHF directement sur votre compte bancaire)
- Aucune charge mensuelle fixe — 1.5 % + CHF 0.25 par transaction CH

---

## Produits numériques à créer (contenu)

### Pack Administratif Freelance (CHF 39)

Créer dans Word / Google Docs, exporter en PDF :

1. **Contrat de prestation de service** (3-4 pages)
   - Parties, objet, prix, délais, IP, responsabilité, droit applicable : droit suisse (CO)
   - Tribunal compétent : canton de votre domicile
   
2. **Accord de confidentialité / NDA** (1-2 pages)
   - Durée de confidentialité : 3 ans après fin de mission
   
3. **Conditions générales de vente** (2-3 pages)
   - Paiement : 30 jours, intérêts moratoires 5 % selon CO art. 104
   
4. **Modèle de facture QR-code** (fichier Excel)
   - Référence : [qr-facture.ch](https://www.qr-rechnung.ch/fr/) pour les spécifications
   - Inclure : IBAN, adresse, référence QR (générable sur Postfinance ou via libs)

5. **Guide "10 premières démarches"** (1 page PDF)
   - Affiliation caisse AVS, inscription RC si CA > 100k, assurances, TVA

### Guide Complet Indépendant·e en Suisse (CHF 25)

PDF de 30-40 pages couvrant :
- Démarches d'affiliation (caisse AVS, CAF, SUVA optionnel)
- Comprendre le barème AVS dégressif
- Choisir ses assurances selon profil
- Raison individuelle : quand, comment, coût
- TVA : seuil CHF 100'000, calcul, déclaration (formulaire 303)
- Impôts sur revenu d'activité lucrative indépendante
- Déductions fiscales possibles (LPP, frais professionnels, véhicule)

---

## Mise à jour des taux

Les taux officiels changent en janvier de chaque année. Mettre à jour dans `js/calculateur.js` :

```javascript
// Ligne ~1 : mettre à jour l'année
annee: 2026,  // changer chaque janvier

// Taux AVS+AI+APG — source : ahv-iv.ch → Publications → "2.02.f"
avsAiApg: {
  tauxPlein: 0.100,   // vérifier chaque année
  tauxMin:   0.05371, // vérifier chaque année
  seuilMin:  9800,    // vérifier chaque année
  seuilMax:  58800,   // vérifier chaque année
  cotisMin:  530,     // vérifier chaque année
},

// Taux AF cantonaux — source : bsv.admin.ch → AF → Taux
af: { VD: 0.0100, ... } // vérifier chaque canton
```

Sources officielles à bookmarker :
- AVS/AI/APG : https://www.ahv-iv.ch/fr/Assurances-sociales/Assurance-vieillesse-et-survivants-AVS/Taux-de-cotisation
- AF : https://www.bsv.admin.ch/bsv/fr/home/assurances-sociales/famz/grundlagen-und-gesetze/beitraege.html
- LPP : https://www.bsv.admin.ch/bsv/fr/home/assurances-sociales/bv/grundlagen-und-gesetze/grundlagen/grenzbetraege.html

---

## SEO — Actions à faire J+1

1. **Google Search Console** : ajouter `indeswiss.ch`, soumettre le sitemap
2. **Créer sitemap.xml** (voir ci-dessous)
3. **Meta descriptions** : déjà intégrées dans les `<head>` des deux pages
4. **Mots-clés cibles principaux** :
   - "calculateur AVS indépendant suisse" (faible concurrence)
   - "charges sociales freelance suisse"
   - "simulation cotisations indépendant suisse romande"
   - "devenir indépendant suisse romande démarches"

```xml
<!-- sitemap.xml à créer à la racine -->
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://indeswiss.ch/</loc><priority>1.0</priority></url>
  <url><loc>https://indeswiss.ch/calculateur.html</loc><priority>0.9</priority></url>
</urlset>
```

---

## Statut légal Suisse

- **En dessous de CHF 100'000 de CA** : aucune inscription obligatoire (ni RC, ni TVA)
- **Affiliation AVS** : obligatoire dès le premier franc — contacter la caisse AVS de votre canton (Vaud : [caisseavsvaud.ch](https://www.caisseavsvaud.ch))
- **Impôts** : déclarer revenus d'activité indépendante dans votre déclaration fiscale ordinaire
- **Au-delà de CHF 100'000 CA** : inscription RC (Registre du commerce) + inscription TVA obligatoires. L'inscription RC est **gratuite** pour raison individuelle en Suisse.

---

## Blocages et contournements

| Blocage | Contournement |
|---------|---------------|
| Python non trouvé pour le serveur local | Ouvrir `index.html` directement dans le navigateur (double-clic) ou installer Node.js pour `npx serve .` |
| Taux AF introuvables pour un canton | Utiliser le taux moyen 1.0 % — note ajoutée dans le disclaimer |
| Gumroad non disponible en Suisse | Alternative : Lemon Squeezy (0 % tx. fixes, disponible CH) ou Ko-fi |
| Stripe délai d'activation compte CH | Utiliser Twint (via SumUp) pour les premières ventes consultation |

## ⚠ TVA France — point critique à traiter avant la mise en ligne

Si tu vends des **produits numériques à des particuliers en France**, la TVA française est due dès la première vente (régime OSS / Union européenne). Pas de seuil.

**Options :**

1. **Court terme** : limiter le marché à la Suisse uniquement (pas de problème, aucune TVA suisse en dessous de CHF 100'000 CA)
2. **Moyen terme** : s'enregistrer au régime OSS via le guichet electronique de l'AFC (impôts fédéraux) une fois que les ventes France deviennent régulières
3. **Pratique** : utiliser Lemon Squeezy ou Paddle comme revendeur (ils gèrent la TVA UE à ta place, moyennant ~5 % de commission)

**Taux TVA France produits numériques** : 20 %

Exemple : 10 ventes à CHF 25 en France = CHF 250 → TVA due = CHF 50. Pas catastrophique en début, mais à prévoir dans les prix.

## ⚠ Taux AVS 2025 — à vérifier avant publication

Le taux AVS pour les indépendants a évolué avec l'AVS21. **Tu as la certification FER Genève 2024 — vérifie les taux exacts sur [ahv-iv.ch → Feuille d'information 2.02](https://www.ahv-iv.ch/p/2.02.f) avant de mettre le calculateur en ligne.**

Pour mettre à jour, modifier ces 3 valeurs dans `js/calculateur.js` :
```javascript
tauxPlein: 0.106,   // taux plein (revenu > seuilMax)
tauxMin:   0.05371, // taux minimum barème dégressif
seuilMax:  58800,   // seuil au-dessus duquel le taux plein s'applique
```

---

## Plan de suivi des revenus (tableur simple)

Créer un Google Sheet avec 3 onglets :

**Onglet "Revenus"** : Date | Type (Pack/Guide/Consult) | Montant CHF | Plateforme | Notes

**Onglet "Charges"** : Mois | Domaine | Outils | Total charges

**Onglet "Dashboard"** : Formules SUM par mois, graphique MRR

Objectif : 5 minutes par semaine de mise à jour, revue mensuelle.
