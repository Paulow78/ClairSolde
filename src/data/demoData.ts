import { DEFAULT_MENU_ORDER } from '../storage/configStorage';
import type { AppConfig, BankAccount, CategoryId, Transaction } from '../types/finance';
import { computeTxFingerprint, uid } from '../utils/formatters';

function buildMonthlyDemoTransactions(
  accountId: string,
  bankName: string,
  isStudent: boolean
): Transaction[] {
  const now = new Date();
  const txs: Transaction[] = [];

  const addTx = (
    monthsAgo: number,
    day: number,
    label: string,
    amount: number,
    category: CategoryId
  ) => {
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(day, 28));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    txs.push({
      id: uid('tx'),
      accountId,
      date: iso,
      label,
      rawLabel: label,
      amount: Number(amount.toFixed(2)),
      category,
      bankName,
      fingerprint: computeTxFingerprint(iso, amount, label),
    });
  };

  for (let m = 5; m >= 0; m--) {
    const jitter = ((m * 17) % 11) - 5; // deterministic gentle variation
    if (isStudent) {
      addTx(m, 2, 'VIR SEPA RECU CROUS BOURSE', 465, 'revenus');
      addTx(m, 5, 'VIR SEPA RECU CAF APL', 225, 'revenus');
      addTx(m, 27, 'VIR SALAIRE JOB ETUDIANT', 560 + jitter * 8, 'revenus');
      addTx(m, 4, 'PRLV RESIDENCE ETUDIANTE LOYER', -490, 'logement');
      addTx(m, 6, 'PRLV FREE MOBILE FORFAIT 5G', -19.99, 'energie_telecom');
      addTx(m, 8, 'CB CARREFOUR CITY PARIS', -(58.4 + jitter * 2.3), 'alimentation');
      addTx(m, 11, 'CB RATP IMAGINE R NAVIGO', -38.5, 'transports');
      addTx(m, 12, 'CB SPOTIFY PREMIUM DUO', -5.99, 'abonnements');
      addTx(m, 14, 'CB IZLY RESTO U CROUS', -(24.0 + jitter * 1.1), 'education');
      addTx(m, 16, 'CB LIDL SUPERMARCHE', -(46.8 + jitter * 1.9), 'alimentation');
      addTx(m, 18, 'CB UBER EATS PARIS', -(26.5 + Math.abs(jitter) * 1.5), 'restaurants');
      addTx(m, 21, 'CB BASIC-FIT ABONNEMENT', -24.99, 'abonnements');
      addTx(m, 23, 'CB PHARMACIE CENTRALE', -(18.2 + Math.abs(jitter)), 'sante');
      addTx(m, 25, 'VIR INTERNE VERS LIVRET A', -100, 'epargne');
      addTx(m, 26, 'CB UGC CINE CITE', -13.9, 'loisirs');
      if (m % 2 === 0) {
        addTx(m, 19, 'CB FNAC LIBRAIRIE', -(42.9 + jitter), 'shopping');
      }
    } else {
      addTx(m, 28, 'VIR SEPA RECU SALAIRE ENTREPRISE', 2980 + (m === 0 ? 120 : 0), 'revenus');
      addTx(m, 3, 'PRLV FONCIA LOYER MENSUEL', -890, 'logement');
      addTx(m, 5, 'PRLV EDF ELECTRICITE', -(84.5 + jitter * 2.1), 'energie_telecom');
      addTx(m, 6, 'PRLV FREEBOX FIBRE', -39.99, 'energie_telecom');
      addTx(m, 7, 'PRLV ECHEANCE PRET IMMOBILIER', -645.2, 'credit');
      addTx(m, 8, 'CB E.LECLERC DRIVE', -(128.4 + jitter * 4.2), 'alimentation');
      addTx(m, 10, 'CB NETFLIX.COM', -13.49, 'abonnements');
      addTx(m, 11, 'CB SPOTIFY FRANCE', -11.12, 'abonnements');
      addTx(m, 12, 'CB NAVIGO PASS MENSUEL', -86.4, 'transports');
      addTx(m, 14, 'CB TOTALENERGIES ACCESS', -(64.2 + jitter * 1.8), 'transports');
      addTx(m, 15, 'CB MONOPRIX CENTRE', -(89.7 + jitter * 2.5), 'alimentation');
      addTx(m, 17, 'CB BRASSERIE DU MARCHE', -(44.5 + Math.abs(jitter) * 3), 'restaurants');
      addTx(m, 19, 'CB BASIC-FIT FRANCE', -29.99, 'abonnements');
      addTx(m, 20, 'VIR INTERNE VERS LIVRET A', -350, 'epargne');
      addTx(m, 22, 'CB GRAND FRAIS', -(68.3 + jitter * 1.7), 'alimentation');
      addTx(m, 24, 'CB UBER EATS', -(32.9 + Math.abs(jitter) * 2), 'restaurants');
      addTx(m, 25, 'PRLV COTISATION CARTE VISA', -12.5, 'frais_bancaires');
      addTx(m, 26, 'CB PHARMACIE SAINT HONORE', -(27.4 + Math.abs(jitter)), 'sante');
      if (m % 2 === 0) {
        addTx(m, 16, 'CB DECATHLON SPORT', -(76.9 + jitter * 2), 'shopping');
        addTx(m, 21, 'CB SNCF CONNECT TGV', -(89.0 + jitter * 3), 'loisirs');
      } else {
        addTx(m, 18, 'CB AMAZON EU SARL', -(59.9 + Math.abs(jitter) * 2), 'shopping');
      }
    }
  }

  return txs.sort((a, b) => b.date.localeCompare(a.date));
}

export function createDemoConfig(variant: 'salarie' | 'etudiant' = 'salarie'): AppConfig {
  const now = new Date();
  const isStudent = variant === 'etudiant';
  const mainAccId = uid('acc');
  const secondAccId = uid('acc');

  const accounts: BankAccount[] = isStudent
    ? [
        {
          id: mainAccId,
          name: 'Compte Courant Principal',
          bankName: 'BoursoBank',
          type: 'depot',
          ibanHint: 'FR76 4061 8802 •••• 4821',
          initialBalance: 620,
          color: '#0D7C66',
          createdAt: now.toISOString(),
        },
        {
          id: secondAccId,
          name: 'Compte Voyages & Cartes',
          bankName: 'Revolut',
          type: 'depot',
          ibanHint: 'FR76 2823 3000 •••• 9104',
          initialBalance: 245,
          color: '#1D5FD6',
          createdAt: now.toISOString(),
        },
      ]
    : [
        {
          id: mainAccId,
          name: 'Compte Courant Principal',
          bankName: 'Crédit Agricole',
          type: 'depot',
          ibanHint: 'FR76 1820 6002 •••• 3912',
          initialBalance: 2150,
          color: '#007D8F',
          createdAt: now.toISOString(),
        },
        {
          id: secondAccId,
          name: 'Compte Secondaire Sans Frais',
          bankName: 'BoursoBank',
          type: 'depot',
          ibanHint: 'FR76 4061 8802 •••• 7740',
          initialBalance: 890,
          color: '#0D7C66',
          createdAt: now.toISOString(),
        },
      ];

  const transactions = buildMonthlyDemoTransactions(
    mainAccId,
    accounts[0].bankName,
    isStudent
  );

  // Add a couple of transactions on secondary account
  const isoRecent = new Date(now.getFullYear(), now.getMonth(), 10).toISOString().slice(0, 10);
  transactions.unshift({
    id: uid('tx'),
    accountId: secondAccId,
    date: isoRecent,
    label: 'CB AIRBNB RESERVATION WEEKEND',
    rawLabel: 'CB AIRBNB RESERVATION WEEKEND',
    amount: -145,
    category: 'loisirs',
    bankName: accounts[1].bankName,
    fingerprint: computeTxFingerprint(isoRecent, -145, 'CB AIRBNB RESERVATION WEEKEND'),
  });

  const threeYearsAgo = new Date(now.getFullYear() - 3, 2, 1).toISOString().slice(0, 10);
  const oneYearAgo = new Date(now.getFullYear() - 1, 8, 1).toISOString().slice(0, 10);

  return {
    schemaVersion: 1,
    appName: 'ClairSolde',
    exportedAt: now.toISOString(),
    onboardingCompleted: true,
    profile: {
      firstName: isStudent ? 'Camille' : 'Thomas',
      status: isStudent ? 'etudiant' : 'salarie',
      ageGroup: isStudent ? '18-25' : '26-35',
      household: 'celibataire',
      monthlyIncome: isStudent ? 1250 : 2980,
      monthlyHousingCost: isStudent ? 490 : 890,
      mainGoal: isStudent ? 'rembourser_etudiant' : 'achat_immo',
      currency: 'EUR',
      primaryBank: accounts[0].bankName,
      hasLivretA: true,
      hasMortgage: !isStudent,
      hasStudentLoan: isStudent,
      createdAt: now.toISOString(),
    },
    preferences: {
      theme: 'light',
      accent: 'emerald',
      density: 'comfortable',
      privacyMode: false,
      showDecimals: true,
      visibleMenus: [...DEFAULT_MENU_ORDER],
      menuOrder: [...DEFAULT_MENU_ORDER],
    },
    accounts,
    transactions,
    importBatches: [
      {
        id: uid('batch'),
        fileName: isStudent
          ? 'Releve_BoursoBank_Demo_6mois.pdf'
          : 'Releve_CreditAgricole_Demo_6mois.pdf',
        fileType: 'pdf',
        bankDetected: accounts[0].bankName,
        importedAt: now.toISOString(),
        transactionCount: transactions.length,
        accountId: mainAccId,
        totalCredits: transactions.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
        totalDebits: transactions.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0),
      },
    ],
    livretA: {
      balance: isStudent ? 3850 : 14200,
      rate: 2.4,
      ceiling: 22950,
      monthlyDeposit: isStudent ? 100 : 350,
      interestYearToDate: isStudent ? 84.2 : 318.5,
      movements: [
        {
          id: uid('lm'),
          date: `${now.getFullYear()}-01-10`,
          amount: isStudent ? 200 : 500,
          label: 'Versement début d’année',
          livret: 'livret_a',
        },
        {
          id: uid('lm'),
          date: `${now.getFullYear()}-04-05`,
          amount: isStudent ? 100 : 350,
          label: 'Épargne mensuelle programmée',
          livret: 'livret_a',
        },
        {
          id: uid('lm'),
          date: `${now.getFullYear()}-07-18`,
          amount: isStudent ? -150 : 400,
          label: isStudent ? 'Retrait frais rentrée' : 'Prime placée',
          livret: 'livret_a',
        },
      ],
      lddsBalance: isStudent ? 0 : 4500,
      lddsRate: 2.4,
      lepEnabled: isStudent,
      lepBalance: isStudent ? 1800 : 0,
      lepRate: 3.5,
    },
    mortgages: isStudent
      ? []
      : [
          {
            id: uid('mort'),
            name: 'Résidence Principale T3',
            bankName: 'Crédit Agricole',
            principal: 185000,
            annualRate: 3.25,
            insuranceRate: 0.28,
            durationMonths: 240,
            startDate: threeYearsAgo,
            propertyValue: 225000,
            isSimulation: false,
            earlyRepayments: [],
          },
        ],
    studentLoans: [
      {
        id: uid('stud'),
        name: 'Prêt Étudiant Master',
        bankName: isStudent ? 'BNP Paribas' : 'Société Générale',
        principal: 15000,
        annualRate: 1.2,
        insuranceRate: 0.18,
        deferralMonths: 24,
        deferralType: 'partiel',
        repaymentMonths: 60,
        startDate: oneYearAgo,
        expectedFirstSalary: 2350,
        monthlyScholarship: isStudent ? 465 : 0,
        monthlyApl: isStudent ? 225 : 0,
        monthlyJobIncome: isStudent ? 560 : 0,
        monthlyFamilyHelp: isStudent ? 150 : 0,
        tuitionYearly: isStudent ? 650 : 0,
      },
    ],
    budgets: isStudent
      ? [
          { category: 'alimentation', monthlyLimit: 220 },
          { category: 'restaurants', monthlyLimit: 90 },
          { category: 'transports', monthlyLimit: 60 },
          { category: 'abonnements', monthlyLimit: 55 },
          { category: 'loisirs', monthlyLimit: 70 },
          { category: 'shopping', monthlyLimit: 80 },
        ]
      : [
          { category: 'alimentation', monthlyLimit: 420 },
          { category: 'restaurants', monthlyLimit: 180 },
          { category: 'transports', monthlyLimit: 180 },
          { category: 'abonnements', monthlyLimit: 75 },
          { category: 'loisirs', monthlyLimit: 150 },
          { category: 'shopping', monthlyLimit: 160 },
        ],
    categoryRules: [
      { id: uid('rule'), keyword: 'boulangerie', category: 'alimentation' },
      { id: uid('rule'), keyword: 'izly', category: 'education' },
    ],
  };
}
