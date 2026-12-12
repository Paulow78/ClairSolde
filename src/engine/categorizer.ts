import { CATEGORIES } from '../data/categories';
import type { CategoryId, CategoryRule, Transaction } from '../types/finance';

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function categorizeLabel(
  label: string,
  amount: number,
  customRules: CategoryRule[] = []
): CategoryId {
  const norm = normalize(label);

  // 1. User custom rules have top priority
  for (const rule of customRules) {
    const kw = normalize(rule.keyword);
    if (kw && norm.includes(kw)) {
      return rule.category;
    }
  }

  // 2. Savings / internal transfer keywords regardless of sign
  for (const kw of CATEGORIES.epargne.keywords) {
    if (norm.includes(kw)) return 'epargne';
  }

  // 3. Income heuristics for positive amounts
  if (amount > 0) {
    for (const kw of CATEGORIES.revenus.keywords) {
      if (norm.includes(kw)) return 'revenus';
    }
    if (norm.includes('cpam') || norm.includes('mutuelle') || norm.includes('ameli')) {
      return 'sante';
    }
    if (amount >= 400) {
      return 'revenus';
    }
  }

  // 4. Match expense categories
  const expenseOrder: CategoryId[] = [
    'frais_bancaires',
    'credit',
    'impots',
    'abonnements',
    'energie_telecom',
    'logement',
    'education',
    'sante',
    'transports',
    'restaurants',
    'alimentation',
    'shopping',
    'loisirs',
  ];

  for (const catId of expenseOrder) {
    const meta = CATEGORIES[catId];
    for (const kw of meta.keywords) {
      if (norm.includes(kw)) {
        return catId;
      }
    }
  }

  return amount > 0 ? 'revenus' : 'divers';
}

export interface DetectedSubscription {
  merchantKey: string;
  displayName: string;
  category: CategoryId;
  averageAmount: number;
  occurrences: number;
  lastDate: string;
  annualCost: number;
}

/**
 * Détecte automatiquement les dépenses mensuelles récurrentes (abonnements, loyers, forfaits)
 * à partir de l'historique des transactions locales.
 */
export function detectRecurringExpenses(transactions: Transaction[]): DetectedSubscription[] {
  const expenses = transactions.filter((t) => t.amount < 0);
  const groups = new Map<string, Transaction[]>();

  for (const tx of expenses) {
    // Strip dates, card numbers, trailing digits to cluster identical merchants
    const key = normalize(tx.label)
      .replace(/\b(cb|carte|prlv|prelevement|sepa|paiement|achat|x\d{3,4})\b/g, '')
      .replace(/\d{2}\/\d{2}(\/\d{2,4})?/g, '')
      .replace(/\d+/g, '')
      .replace(/[^a-z\s]/g, '')
      .trim()
      .split(' ')
      .slice(0, 3)
      .join(' ');

    if (key.length < 3) continue;
    const list = groups.get(key) ?? [];
    list.push(tx);
    groups.set(key, list);
  }

  const results: DetectedSubscription[] = [];
  for (const [merchantKey, txs] of groups.entries()) {
    const distinctMonths = new Set(txs.map((t) => t.date.slice(0, 7)));
    if (distinctMonths.size < 2) continue;

    const amounts = txs.map((t) => Math.abs(t.amount));
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    // Check that amounts are relatively consistent (within 25% of mean)
    const consistent = amounts.every((a) => Math.abs(a - avg) <= Math.max(3, avg * 0.25));
    if (!consistent) continue;

    const sorted = [...txs].sort((a, b) => b.date.localeCompare(a.date));
    results.push({
      merchantKey,
      displayName: sorted[0].label,
      category: sorted[0].category,
      averageAmount: Number(avg.toFixed(2)),
      occurrences: distinctMonths.size,
      lastDate: sorted[0].date,
      annualCost: Number((avg * 12).toFixed(2)),
    });
  }

  return results.sort((a, b) => b.averageAmount - a.averageAmount);
}
