# ClairSolde

**Pilotage bancaire et analyse de relevés PDF / Images — 100 % local, sans connexion Internet.**

ClairSolde est une application financière moderne, intuitive et respectueuse de votre vie privée qui vous permet d’analyser vos relevés bancaires (PDF natifs, PDF scannés, captures/photos via OCR local et CSV), suivre vos comptes multi-banques, piloter votre Livret A, vos crédits immobiliers et prêts étudiants, recevoir des conseils personnalisés et transférer l’ensemble de vos données d’un appareil à l’autre via un fichier de configuration portable.

---

## Confidentialité & Mode 100 % Hors-ligne

- **Zéro communication Internet** : une politique `Content-Security-Policy` stricte bloque tout appel réseau externe. Les polices (`Plus Jakarta Sans` & `JetBrains Mono`), le moteur PDF (`pdfjs-dist`) et le moteur OCR français (`tesseract.js` + `fra.traineddata.gz`) sont tous embarqués en local.
- **Stockage local** : persistance automatique dans votre navigateur (`IndexedDB` + `localStorage`).
- **Fichier de configuration portable** : exportez tout votre profil, vos comptes, transactions, crédits, règles et préférences en un seul fichier `.clairsolde.json`, ou en **version chiffrée AES-256-GCM** (`.clairsolde.enc.json`, dérivation PBKDF2-SHA256) pour le transférer librement sur un autre ordinateur ou smartphone.
- **Mode discret** : masquez instantanément tous les montants à l’écran en un clic.

---

## Fonctionnalités principales

### 1. Assistant de profil au démarrage
Au premier lancement, ClairSolde vous demande votre statut (Étudiant, Salarié, Cadre, Indépendant, Fonctionnaire, Retraité), vos revenus, vos charges de logement, votre objectif prioritaire et vos produits détenus pour calibrer automatiquement vos budgets, plafonds et recommandations.

### 2. Import universel de relevés (Toutes banques)
- **PDF natifs & scannés** : extraction par coordonnées X/Y des colonnes *Débit / Crédit* (avec bascule OCR automatique pour les PDF scannés).
- **Images (PNG, JPG, WEBP)** : prétraitement d’image (contraste/niveaux de gris) et reconnaissance optique locale en français (`Tesseract` hors-ligne).
- **CSV bancaires** : détection automatique du séparateur et des colonnes.
- **Compatible toutes banques** : Crédit Agricole, BNP Paribas, Société Générale, BoursoBank, Caisse d’Épargne, Banque Populaire, LCL, Crédit Mutuel, CIC, La Banque Postale, Fortuneo, Hello bank!, Revolut, N26, Trade Republic, Nickel, Qonto, ou toute autre banque grâce à l’écran de vérification et d’édition avant import.
- **Dédoublonnage automatique** et annulation d’un lot d’import en un clic.
- **Générateur intégré de relevés test (PDF & Image)** pour tester immédiatement l’analyse locale.

### 3. Modules complets
- **Synthèse** : patrimoine net estimé, comptes liquides, Livret A, flux mensuels (graphique entrées/sorties), répartition des dépenses par catégorie, bilan Actifs/Passifs et taux d’endettement HCSF.
- **Compte de dépôts** : gestion multi-comptes / multi-banques, grand livre filtrable avec catégorisation modifiable, enveloppes budgétaires mensuelles, **détecteur automatique d’abonnements récurrents** et export CSV.
- **Livret A & Épargne** : suivi du plafond légal (22 950 €), **calcul exact par quinzaines**, projection d’intérêts composés sur 3 à 20 ans, et suivi optionnel du LDDS (12 000 €) et du LEP (10 000 €).
- **Crédit Immobilier** : tableau et courbe d’amortissement complets, suivi du capital restant dû, **simulateur de capacité d’emprunt HCSF 35 %**, et **simulateur de remboursement anticipé** (mois et intérêts économisés).
- **Prêt Étudiant** : gestion du **différé partiel ou total**, frise chronologique (études → amortissement), taux d’effort sur le premier salaire estimé, et budget étudiant (Bourse CROUS, APL, job étudiant, reste à vivre).
- **Conseils & Santé Financière** : score sur 100 décomposé en 5 piliers, recommandations actionnables générées localement selon votre profil, et simulateur d’épargne cumulée sur 10 ans.
- **Personnalisation** : mode Clair / Sombre / Système, 6 palettes d’accentuation, 3 densités d’affichage, affichage/ordre personnalisé des menus latéraux, règles personnalisées de catégorisation et sauvegarde portable JSON / AES-256.

---

## Installation & Lancement en local

### Prérequis
- [Node.js](https://nodejs.org/) v18 ou supérieur (requis uniquement une fois pour installer les dépendances locales).

### Démarrage rapide

```bash
git clone https://github.com/Paulow78/ClairSolde.git
cd ClairSolde
npm install
npm run dev
```

Ou utilisez directement le lanceur fourni :
- **Windows** : double-cliquez sur `start.bat`
- **Linux / macOS** : `./start.sh`

L’application démarre sur `http://localhost:5173`. Une fois `npm install` effectué, vous pouvez couper Internet : tout fonctionne intégralement hors-ligne (PDF, OCR français, polices, graphiques et chiffrement).

### Build de production statique

```bash
npm run build
npm run preview
```

---

## Stack technique

- **Frontend** : React 19, TypeScript, Vite 8, CSS natif (design system multi-thèmes)
- **PDF & OCR hors-ligne** : `pdfjs-dist`, `tesseract.js`, `tesseract.js-core`, `@tesseract.js-data/fra`
- **Polices embarquées** : `@fontsource/plus-jakarta-sans`, `@fontsource/jetbrains-mono`
- **Icônes & Génération PDF test** : `lucide-react`, `jspdf`
- **Stockage & Chiffrement** : `IndexedDB`, `localStorage`, Web Crypto API (`AES-GCM-256` + `PBKDF2-SHA256`)

---

## Licence

MIT
