import type { CategoryId, MenuId } from '../types/finance';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  color: string;
  isIncome?: boolean;
  keywords: string[];
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  alimentation: {
    id: 'alimentation',
    label: 'Alimentation',
    color: '#0D9488',
    keywords: [
      'carrefour', 'leclerc', 'e.leclerc', 'auchan', 'lidl', 'aldi', 'intermarche',
      'monoprix', 'franprix', 'super u', 'hyper u', 'systeme u', 'casino', 'picard',
      'biocoop', 'grand frais', 'naturalia', 'boulangerie', 'patisserie', 'boucherie',
      'primeur', 'marche', 'spar', 'vival', 'netto', 'match', 'cora', 'colruyt', 'chrono',
    ],
  },
  logement: {
    id: 'logement',
    label: 'Logement',
    color: '#2563EB',
    keywords: [
      'loyer', 'foncia', 'nexity', 'orpi', 'century 21', 'citya', 'syndic', 'copropriete',
      'assurance habitation', 'maif', 'macif', 'matmut', 'axa', 'allianz', 'luko',
      'alan', 'crous', 'residence', 'bailleur', 'hlm', 'ikea', 'leroy merlin', 'castorama',
      'bricorama', 'bricodepot', 'conforama', 'but', 'maisons du monde',
    ],
  },
  transports: {
    id: 'transports',
    label: 'Transports',
    color: '#0284C7',
    keywords: [
      'sncf', 'ratp', 'navigo', 'transilien', 'ter ', 'tgv', 'ouigo', 'blablacar',
      'uber', 'bolt', 'freenow', 'taxi', 'velib', 'lime', 'tier', 'dott',
      'totalenergies', 'total access', 'bp ', 'shell', 'esso', 'avia', 'station service',
      'autoroute', 'vinci autoroutes', 'aprr', 'sanef', 'ulys', 'peage', 'parking',
      'indigo', 'effia', 'air france', 'easyjet', 'ryanair', 'transavia', 'norauto', 'feu vert',
    ],
  },
  restaurants: {
    id: 'restaurants',
    label: 'Restaurants & Sorties',
    color: '#D97706',
    keywords: [
      'uber eats', 'deliveroo', 'just eat', 'mcdonald', 'burger king', 'kfc', 'quick',
      'starbucks', 'paul ', 'brioche doree', 'pret a manger', 'subway', 'domino',
      'pizza', 'sushi', 'brasserie', 'bistrot', 'restaurant', 'cafe ', 'bar ', 'pub ',
      'kebab', 'tacos', 'pokawa', 'big mamma', 'hippopotamus', 'buffalo grill', 'flunch',
    ],
  },
  energie_telecom: {
    id: 'energie_telecom',
    label: 'Énergie & Télécom',
    color: '#EA580C',
    keywords: [
      'edf', 'engie', 'totalenergies elec', 'ekwateur', 'mint energie', 'eni ', 'veolia',
      'suez', 'eau de paris', 'saur', 'orange', 'sosh', 'sfr', 'red by sfr', 'bouygues',
      'b&you', 'free mobile', 'free telecom', 'freebox', 'prixtel', 'la poste mobile',
    ],
  },
  abonnements: {
    id: 'abonnements',
    label: 'Abonnements',
    color: '#0891B2',
    keywords: [
      'netflix', 'spotify', 'deezer', 'apple.com/bill', 'icloud', 'disney+', 'disney plus',
      'canal+', 'canal plus', 'amazon prime', 'prime video', 'youtube', 'google one',
      'chatgpt', 'openai', 'claude', 'notion', 'adobe', 'microsoft 365', 'playstation',
      'xbox', 'nintendo', 'basic-fit', 'fitness park', 'neoness', 'keep cool', 'salle de sport',
      'le monde', 'mediapart', 'le figaro', 'molotov', 'crunchyroll',
    ],
  },
  sante: {
    id: 'sante',
    label: 'Santé',
    color: '#059669',
    keywords: [
      'pharmacie', 'doctolib', 'medecin', 'hopital', 'clinique', 'dentiste', 'ophtalmo',
      'laboratoire', 'biologie', 'mutuelle', 'harmonie', 'mgen', 'malakoff', 'alan sante',
      'cpam', 'ameli', 'opticien', 'krys', 'afflelou', 'general d optique', 'kine', 'osteo',
    ],
  },
  shopping: {
    id: 'shopping',
    label: 'Shopping & Équipement',
    color: '#C2410C',
    keywords: [
      'amazon', 'amzn', 'fnac', 'darty', 'boulanger', 'cdiscount', 'ldlc', 'apple store',
      'decathlon', 'intersport', 'zara', 'h&m', 'uniqlo', 'kiabi', 'celio', 'jules',
      'galeries lafayette', 'printemps', 'sephora', 'yves rocher', 'nocibe', 'action ',
      'gifi', 'hema', 'vinted', 'leboncoin', 'zalando', 'asos', 'nike', 'adidas', 'shein',
    ],
  },
  loisirs: {
    id: 'loisirs',
    label: 'Loisirs & Voyages',
    color: '#4F46E5',
    keywords: [
      'ugc', 'pathe', 'gaumont', 'mk2', 'cinema', 'ticketmaster', 'fnac spectacles',
      'booking.com', 'airbnb', 'hotel', 'ibis', 'accor', 'novotel', 'club med',
      'steam', 'epic games', 'micromania', 'cultura', 'gibert', 'librairie', 'musee',
      'disneyland', 'parc asterix', 'bowling', 'escape game', 'concert', 'festival',
    ],
  },
  impots: {
    id: 'impots',
    label: 'Impôts & Administration',
    color: '#475569',
    keywords: [
      'dgfip', 'impots', 'tresor public', 'urssaf', 'taxe fonciere', 'taxe habitation',
      'amende', 'antai', 'prefecture', 'timbre fiscal', 'mairie', 'cotisation sociale',
    ],
  },
  revenus: {
    id: 'revenus',
    label: 'Revenus & Salaires',
    color: '#16A34A',
    isIncome: true,
    keywords: [
      'salaire', 'paie', 'virement salaire', 'remuneration', 'virement recu', 'vir recu',
      'vir sepa recu', 'caf ', 'apl ', 'bourse', 'crous', 'pole emploi', 'france travail',
      'remboursement', 'cpam remb', 'mutuelle remb', 'dividendes', 'indemnite', 'prime',
      'pension', 'retraite', 'facture client', 'honoraires',
    ],
  },
  epargne: {
    id: 'epargne',
    label: 'Épargne & Placements',
    color: '#0D7C66',
    keywords: [
      'livret a', 'ldds', 'lep ', 'pel ', 'cel ', 'assurance vie', 'pea ', 'cto ',
      'trade republic', 'bourse direct', 'linxea', 'yomoni', 'nalo', 'virement interne',
      'vir interne', 'epargne', 'placement', 'interets',
    ],
  },
  credit: {
    id: 'credit',
    label: 'Crédits & Emprunts',
    color: '#B91C1C',
    keywords: [
      'echeance pret', 'pret immobilier', 'credit immo', 'pret etudiant', 'remboursement pret',
      'mensualite', 'cetelem', 'cofidis', 'sofinco', 'floa', 'oney', 'alma', 'klarna',
      'emprunt', 'credit conso', 'assurance emprunteur', 'cardif', 'cnp assurances',
    ],
  },
  frais_bancaires: {
    id: 'frais_bancaires',
    label: 'Frais bancaires',
    color: '#991B1B',
    keywords: [
      'cotisation carte', 'frais tenue de compte', 'agios', 'commission intervention',
      'frais bancaires', 'frais virement', 'frais paiement hors zone', 'cotisation offre',
      'pack bancaire', 'int debiteurs', 'retrait dab',
    ],
  },
  education: {
    id: 'education',
    label: 'Éducation & Formation',
    color: '#0369A1',
    keywords: [
      'universite', 'ecole', 'inscription', 'cvec', 'scolarite', 'crous resto', 'resto u',
      'izly', 'udemy', 'coursera', 'openclassrooms', 'permis', 'auto-ecole', 'formation',
      'papeterie', 'bureau vallee',
    ],
  },
  divers: {
    id: 'divers',
    label: 'Divers',
    color: '#64748B',
    keywords: [],
  },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export interface BankCatalogEntry {
  name: string;
  shortName: string;
  color: string;
  patterns: RegExp[];
}

export const BANK_CATALOG: BankCatalogEntry[] = [
  { name: 'Crédit Agricole', shortName: 'CA', color: '#007D8F', patterns: [/cr[eé]dit\s*agricole/i, /ca\s*bri/i, /caisse\s*r[eé]gionale/i] },
  { name: 'BNP Paribas', shortName: 'BNP', color: '#00915A', patterns: [/bnp\s*paribas/i, /bnpparibas/i] },
  { name: 'Société Générale', shortName: 'SG', color: '#E60028', patterns: [/soci[eé]t[eé]\s*g[eé]n[eé]rale/i, /\bsg\s*banque\b/i] },
  { name: 'BoursoBank', shortName: 'Bourso', color: '#E20074', patterns: [/boursobank/i, /boursorama/i] },
  { name: "Caisse d'Épargne", shortName: 'CE', color: '#CE0F2C', patterns: [/caisse\s*d['’]?[eé]pargne/i, /ecureuil/i] },
  { name: 'Banque Populaire', shortName: 'BP', color: '#004A99', patterns: [/banque\s*populaire/i, /bred\s*banque/i] },
  { name: 'LCL', shortName: 'LCL', color: '#1E3A8A', patterns: [/\blcl\b/i, /cr[eé]dit\s*lyonnais/i] },
  { name: 'Crédit Mutuel', shortName: 'CM', color: '#0055A4', patterns: [/cr[eé]dit\s*mutuel/i, /cmcic/i] },
  { name: 'CIC', shortName: 'CIC', color: '#005A8C', patterns: [/\bcic\b/i, /cr[eé]dit\s*industriel/i] },
  { name: 'La Banque Postale', shortName: 'LBP', color: '#1D4ED8', patterns: [/banque\s*postale/i, /\blbp\b/i, /centre\s*financier/i] },
  { name: 'Fortuneo', shortName: 'Fortu', color: '#15803D', patterns: [/fortuneo/i] },
  { name: 'Hello bank!', shortName: 'Hello', color: '#00A9CE', patterns: [/hello\s*bank/i] },
  { name: 'Revolut', shortName: 'Rev', color: '#111827', patterns: [/revolut/i] },
  { name: 'N26', shortName: 'N26', color: '#36A18B', patterns: [/\bn26\b/i] },
  { name: 'Trade Republic', shortName: 'TR', color: '#18181B', patterns: [/trade\s*republic/i] },
  { name: 'Nickel', shortName: 'Nickel', color: '#EA580C', patterns: [/compte\s*nickel/i, /\bnickel\b/i] },
  { name: 'Monabanq', shortName: 'Mona', color: '#0F766E', patterns: [/monabanq/i] },
  { name: 'BforBank', shortName: 'BforB', color: '#475569', patterns: [/bforbank/i] },
  { name: 'Qonto', shortName: 'Qonto', color: '#1E293B', patterns: [/qonto/i] },
  { name: 'Crédit Coopératif', shortName: 'CCoop', color: '#0E7490', patterns: [/cr[eé]dit\s*coop[eé]ratif/i] },
  { name: 'Autre banque', shortName: 'Banque', color: '#334155', patterns: [] },
];

export const ALL_MENUS: { id: MenuId; label: string; shortLabel: string; description: string }[] = [
  { id: 'synthese', label: 'Synthèse', shortLabel: 'Synthèse', description: 'Vue globale du patrimoine, flux mensuels et tendances' },
  { id: 'import', label: 'Import Relevés', shortLabel: 'Importer', description: 'Analyse locale de relevés PDF, images (OCR) et CSV' },
  { id: 'comptes', label: 'Compte de dépôts', shortLabel: 'Comptes', description: 'Comptes courants, opérations, budgets et abonnements' },
  { id: 'livret-a', label: 'Livret A & Épargne', shortLabel: 'Livret A', description: 'Suivi du plafond, quinzaines et projection d’intérêts' },
  { id: 'credit-immo', label: 'Crédit Immobilier', shortLabel: 'Crédit Immo', description: 'Amortissement, capacité HCSF 35% et remboursement anticipé' },
  { id: 'etudiant', label: 'Prêt Étudiant', shortLabel: 'Étudiant', description: 'Gestion du différé, budget étudiant et projection sortie d’études' },
  { id: 'conseils', label: 'Conseils', shortLabel: 'Conseils', description: 'Score de santé financière et recommandations adaptées au profil' },
  { id: 'parametres', label: 'Personnalisation', shortLabel: 'Réglages', description: 'Apparence, profil, règles et fichier de configuration portable' },
];
