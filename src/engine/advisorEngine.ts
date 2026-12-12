import { CATEGORIES } from '../data/categories';
import type { AppConfig, CategoryId } from '../types/finance';
import { computeMortgageSummary, computeStudentLoanSummary } from '../utils/financeMath';
import { detectRecurringExpenses } from './categorizer';

export interface HealthPillar {
  id: string;
  label: string;
  score: number; // 0..20
  maxScore: 20;
  status: 'excellent' | 'bon' | 'attention' | 'critique';
  detail: string;
}

export interface AdviceCard {
  id: string;
  priority: 'haute' | 'moyenne' | 'opportunite';
  category: string;
  title: string;
  description: string;
  actionLabel: string;
  targetMenu?: 'livret-a' | 'credit-immo' | 'etudiant' | 'comptes' | 'import' | 'parametres';
  estimatedImpactMonthly?: number;
}

export interface FinancialHealthReport {
  totalScore: number; // 0..100
  grade: 'A' | 'B' | 'C' | 'D';
  summaryLabel: string;
  pillars: HealthPillar[];
  advices: AdviceCard[];
  monthlyAvgIncome: number;
  monthlyAvgExpense: number;
  savingsRate: number;
  emergencyMonths: number;
  debtRatio: number;
  topExpenseCategories: { category: CategoryId; monthlyAvg: number; share: number }[];
  bankFeesYearly: number;
  subscriptionsMonthly: number;
}

function pillarStatus(score: number): HealthPillar['status'] {
  if (score >= 16) return 'excellent';
  if (score >= 12) return 'bon';
  if (score >= 8) return 'attention';
  return 'critique';
}

export function generateFinancialHealthReport(config: AppConfig): FinancialHealthReport {
  const { profile, transactions, livretA, mortgages, studentLoans } = config;

  // Group transactions by YYYY-MM (exclude pure internal savings transfers from expense averages)
  const months = new Set(transactions.map((t) => t.date.slice(0, 7)));
  const monthCount = Math.max(1, months.size);

  let totalIncome = 0;
  let totalExpense = 0;
  let totalBankFees = 0;
  const expenseByCat = new Map<CategoryId, number>();

  for (const tx of transactions) {
    if (tx.category === 'epargne') continue;
    if (tx.amount > 0) {
      totalIncome += tx.amount;
    } else {
      const abs = Math.abs(tx.amount);
      totalExpense += abs;
      expenseByCat.set(tx.category, (expenseByCat.get(tx.category) || 0) + abs);
      if (tx.category === 'frais_bancaires') {
        totalBankFees += abs;
      }
    }
  }

  const monthlyAvgIncome =
    transactions.length > 0 ? totalIncome / monthCount : profile.monthlyIncome;
  const monthlyAvgExpense =
    transactions.length > 0 ? totalExpense / monthCount : profile.monthlyHousingCost + 700;

  const effectiveIncome = Math.max(monthlyAvgIncome, profile.monthlyIncome || 1);
  const monthlyNetSavings = monthlyAvgIncome - monthlyAvgExpense;
  const savingsRate = effectiveIncome > 0 ? (monthlyNetSavings / effectiveIncome) * 100 : 0;

  // Liquidities & emergency fund
  const totalSavings =
    livretA.balance + livretA.lddsBalance + (livretA.lepEnabled ? livretA.lepBalance : 0);
  const monthlyEssential = Math.max(400, monthlyAvgExpense * 0.75);
  const emergencyMonths = totalSavings / monthlyEssential;

  // Active loan obligations
  const activeMortgages = mortgages.filter((m) => !m.isSimulation);
  const monthlyMortgageDebt = activeMortgages.reduce(
    (sum, m) => sum + computeMortgageSummary(m).monthlyPaymentTotal,
    0
  );
  const monthlyStudentDebt = studentLoans.reduce((sum, s) => {
    const sm = computeStudentLoanSummary(s);
    return sum + (sm.currentPhase === 'differe' ? sm.monthlyDuringDeferral : sm.currentPhase === 'remboursement' ? sm.monthlyDuringRepayment : 0);
  }, 0);
  const totalMonthlyDebt = monthlyMortgageDebt + monthlyStudentDebt;
  const debtRatio = effectiveIncome > 0 ? (totalMonthlyDebt / effectiveIncome) * 100 : 0;

  // Subscriptions
  const recurring = detectRecurringExpenses(transactions);
  const subscriptionsMonthly = recurring
    .filter((r) => r.category === 'abonnements' || r.category === 'energie_telecom')
    .reduce((sum, r) => sum + r.averageAmount, 0);

  // Pillar 1: Épargne de précaution (objectif: 3 mois étudiant, 4-6 mois actif)
  const targetMonths = profile.status === 'etudiant' ? 3 : 5;
  const p1Score = Math.min(20, Math.round((emergencyMonths / targetMonths) * 20));

  // Pillar 2: Taux d'épargne mensuel (objectif: 10% étudiant, 20% actif)
  const targetRate = profile.status === 'etudiant' ? 10 : 20;
  const p2Score = Math.max(0, Math.min(20, Math.round((savingsRate / targetRate) * 20)));

  // Pillar 3: Taux d'endettement (HCSF <= 35%)
  let p3Score = 20;
  if (debtRatio > 38) p3Score = 4;
  else if (debtRatio > 33) p3Score = 10;
  else if (debtRatio > 25) p3Score = 15;
  else if (debtRatio > 15) p3Score = 18;

  // Pillar 4: Maîtrise des dépenses & frais
  const bankFeesYearly = (totalBankFees / monthCount) * 12;
  const housingRatio = effectiveIncome > 0 ? (profile.monthlyHousingCost / effectiveIncome) * 100 : 0;
  let p4Score = 18;
  if (housingRatio > 40) p4Score -= 6;
  else if (housingRatio > 33) p4Score -= 3;
  if (bankFeesYearly > 120) p4Score -= 4;
  else if (bankFeesYearly > 60) p4Score -= 2;
  if (subscriptionsMonthly > effectiveIncome * 0.08) p4Score -= 3;
  p4Score = Math.max(4, Math.min(20, p4Score));

  // Pillar 5: Optimisation des livrets & suivi
  let p5Score = 10;
  if (livretA.balance > 0) p5Score += 4;
  if (transactions.length >= 10) p5Score += 4;
  if (livretA.monthlyDeposit > 0) p5Score += 2;
  p5Score = Math.min(20, p5Score);

  const pillars: HealthPillar[] = [
    {
      id: 'precaution',
      label: 'Épargne de précaution',
      score: p1Score,
      maxScore: 20,
      status: pillarStatus(p1Score),
      detail: `${emergencyMonths.toFixed(1).replace('.', ',')} mois couverts (cible ${targetMonths} mois)`,
    },
    {
      id: 'epargne_rate',
      label: 'Capacité d’épargne',
      score: p2Score,
      maxScore: 20,
      status: pillarStatus(p2Score),
      detail: `${savingsRate.toFixed(1).replace('.', ',')} % des revenus (cible ${targetRate} %)`,
    },
    {
      id: 'endettement',
      label: 'Taux d’endettement',
      score: p3Score,
      maxScore: 20,
      status: pillarStatus(p3Score),
      detail: `${debtRatio.toFixed(1).replace('.', ',')} % (plafond HCSF 35 %)`,
    },
    {
      id: 'maitrise',
      label: 'Maîtrise charges & frais',
      score: p4Score,
      maxScore: 20,
      status: pillarStatus(p4Score),
      detail: `Frais bancaires ~${Math.round(bankFeesYearly)} €/an`,
    },
    {
      id: 'pilotage',
      label: 'Pilotage & Livrets',
      score: p5Score,
      maxScore: 20,
      status: pillarStatus(p5Score),
      detail: transactions.length > 0 ? `${transactions.length} opérations suivies` : 'Importez un relevé pour affiner',
    },
  ];

  const totalScore = pillars.reduce((sum, p) => sum + p.score, 0);
  const grade: FinancialHealthReport['grade'] =
    totalScore >= 82 ? 'A' : totalScore >= 66 ? 'B' : totalScore >= 48 ? 'C' : 'D';
  const summaryLabel =
    grade === 'A'
      ? 'Situation financière très saine'
      : grade === 'B'
      ? 'Équilibre solide, pistes d’optimisation'
      : grade === 'C'
      ? 'Quelques points de vigilance à ajuster'
      : 'Priorité au rééquilibrage du budget';

  // Build tailored advice cards
  const advices: AdviceCard[] = [];

  if (transactions.length === 0) {
    advices.push({
      id: 'adv_import_first',
      priority: 'haute',
      category: 'Démarrage',
      title: 'Importez votre premier relevé bancaire PDF ou image',
      description:
        'Glissez un relevé mensuel (toutes banques supportées) pour débloquer la détection automatique de vos abonnements, de vos frais cachés et de votre vrai taux d’épargne.',
      actionLabel: 'Importer un relevé',
      targetMenu: 'import',
    });
  }

  if (emergencyMonths < targetMonths) {
    const missing = Math.max(0, Math.round(targetMonths * monthlyEssential - totalSavings));
    advices.push({
      id: 'adv_precaution',
      priority: 'haute',
      category: 'Sécurité',
      title: `Renforcez votre matelas de sécurité (+${missing.toLocaleString('fr-FR')} €)`,
      description: `Votre épargne disponible couvre ${emergencyMonths.toFixed(1).replace('.', ',')} mois de dépenses essentielles. Pour votre profil (${profile.status}), un coussin de ${targetMonths} mois sur Livret A sécurise les imprévus sans immobiliser votre argent.`,
      actionLabel: 'Planifier sur le Livret A',
      targetMenu: 'livret-a',
      estimatedImpactMonthly: Math.round(missing / 12),
    });
  }

  if (profile.status === 'etudiant' || profile.monthlyIncome <= 1850) {
    if (!livretA.lepEnabled) {
      advices.push({
        id: 'adv_lep',
        priority: 'opportunite',
        category: 'Épargne réglementée',
        title: 'Vérifiez votre éligibilité au LEP (taux supérieur au Livret A)',
        description:
          'Avec votre profil et niveau de revenus, le Livret d’Épargne Populaire (LEP) offre un rendement net d’impôts supérieur au Livret A jusqu’à 10 000 € de plafond.',
        actionLabel: 'Activer le suivi LEP',
        targetMenu: 'livret-a',
      });
    }
  }

  if (livretA.balance >= livretA.ceiling * 0.92) {
    advices.push({
      id: 'adv_livret_plafond',
      priority: 'opportunite',
      category: 'Livret A',
      title: 'Votre Livret A approche du plafond légal de 22 950 €',
      description:
        'Une fois le plafond atteint, orientez vos nouveaux versements vers le LDDS (plafond 12 000 €, même taux exonéré) ou une enveloppe long terme selon votre horizon.',
      actionLabel: 'Voir mon Livret A & LDDS',
      targetMenu: 'livret-a',
    });
  }

  if (bankFeesYearly > 75) {
    advices.push({
      id: 'adv_bank_fees',
      priority: 'haute',
      category: 'Frais bancaires',
      title: `Réduisez vos frais bancaires (~${Math.round(bankFeesYearly)} €/an détectés)`,
      description:
        'Vos relevés montrent des cotisations de carte ou frais de tenue de compte significatifs. Une renégociation ou une banque en ligne sans frais permet souvent d’économiser 100 à 200 €/an.',
      actionLabel: 'Examiner les frais',
      targetMenu: 'comptes',
      estimatedImpactMonthly: Math.round(bankFeesYearly / 12),
    });
  }

  if (profile.mainGoal === 'achat_immo' || profile.hasMortgage) {
    advices.push({
      id: 'adv_immo',
      priority: debtRatio > 32 ? 'haute' : 'opportunite',
      category: 'Crédit Immobilier',
      title:
        activeMortgages.length > 0
          ? 'Comparez l’assurance emprunteur (Loi Lemoine) et l’impact d’un remboursement anticipé'
          : 'Calibrez votre apport (10% frais de notaire) et votre capacité HCSF 35%',
      description:
        activeMortgages.length > 0
          ? 'La loi Lemoine permet de changer d’assurance de prêt à tout moment. Une baisse de 0,15 % sur le taux d’assurance économise plusieurs milliers d’euros.'
          : 'Utilisez le simulateur Crédit Immobilier pour tester l’impact de la durée (20 vs 25 ans) et connaître le montant maximal empruntable avec vos revenus actuels.',
      actionLabel: 'Ouvrir Crédit Immobilier',
      targetMenu: 'credit-immo',
    });
  }

  if (profile.status === 'etudiant' || studentLoans.length > 0) {
    const loan = studentLoans[0];
    const detail = loan
      ? (() => {
          const sum = computeStudentLoanSummary(loan);
          return `Votre mensualité estimée à la sortie d’études sera de ${Math.round(sum.monthlyDuringRepayment)} €/mois (${sum.postGradDebtRatio.toFixed(1).replace('.', ',')} % de votre premier salaire estimé).`;
        })()
      : 'Anticipez la fin de la période de différé en mettant de côté 50 à 100 €/mois dès votre dernière année ou votre stage de fin d’études.';
    advices.push({
      id: 'adv_student',
      priority: 'moyenne',
      category: 'Parcours Étudiant',
      title: 'Anticipez la transition différé → remboursement',
      description: detail,
      actionLabel: 'Piloter mon prêt étudiant',
      targetMenu: 'etudiant',
    });
  }

  if (subscriptionsMonthly > 65) {
    advices.push({
      id: 'adv_subs',
      priority: 'moyenne',
      category: 'Abonnements',
      title: `Audit de vos prélèvements récurrents (${Math.round(subscriptionsMonthly)} €/mois)`,
      description:
        'Un tri trimestriel des abonnements streaming, télécom et services peu utilisés libère en moyenne 20 à 40 €/mois sans perte de confort.',
      actionLabel: 'Voir mes abonnements',
      targetMenu: 'comptes',
      estimatedImpactMonthly: Math.round(subscriptionsMonthly * 0.25),
    });
  }

  // Top spending categories
  const topExpenseCategories = [...expenseByCat.entries()]
    .map(([category, total]) => ({
      category,
      monthlyAvg: total / monthCount,
      share: totalExpense > 0 ? (total / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.monthlyAvg - a.monthlyAvg);

  if (topExpenseCategories[0] && topExpenseCategories[0].category === 'restaurants' && topExpenseCategories[0].share > 14) {
    advices.push({
      id: 'adv_resto',
      priority: 'moyenne',
      category: 'Habitudes',
      title: `${CATEGORIES.restaurants.label} représente ${Math.round(topExpenseCategories[0].share)} % de vos dépenses`,
      description: `Vous dépensez en moyenne ${Math.round(topExpenseCategories[0].monthlyAvg)} €/mois en sorties et livraisons. Fixer une enveloppe mensuelle dédiée peut dégager une épargne immédiate.`,
      actionLabel: 'Ajuster mon budget',
      targetMenu: 'comptes',
      estimatedImpactMonthly: Math.round(topExpenseCategories[0].monthlyAvg * 0.25),
    });
  }

  return {
    totalScore,
    grade,
    summaryLabel,
    pillars,
    advices,
    monthlyAvgIncome,
    monthlyAvgExpense,
    savingsRate,
    emergencyMonths,
    debtRatio,
    topExpenseCategories,
    bankFeesYearly,
    subscriptionsMonthly,
  };
}
