import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  FileUp,
  Lightbulb,
  PiggyBank,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo } from 'react';
import { CategoryDonutChart, MonthlyCashflowChart } from '../components/Charts';
import { CATEGORIES } from '../data/categories';
import { generateFinancialHealthReport } from '../engine/advisorEngine';
import type { AppConfig, CategoryId, MenuId } from '../types/finance';
import { computeMortgageSummary, computeStudentLoanSummary } from '../utils/financeMath';
import { formatDateFr, formatMoney, formatPercent, monthKey, monthLabelFr } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onNavigate: (menu: MenuId) => void;
}

export function SyntheseView({ config, onNavigate }: Props) {
  const { profile, preferences, accounts, transactions, livretA, mortgages, studentLoans } = config;
  const currency = profile.currency;
  const privacy = preferences.privacyMode;
  const decimals = preferences.showDecimals;

  const health = useMemo(() => generateFinancialHealthReport(config), [config]);

  const metrics = useMemo(() => {
    // Checking accounts total = initialBalance + sum(transactions for each account)
    const txByAcc = new Map<string, number>();
    for (const tx of transactions) {
      txByAcc.set(tx.accountId, (txByAcc.get(tx.accountId) || 0) + tx.amount);
    }
    const totalChecking = accounts.reduce(
      (sum, acc) => sum + acc.initialBalance + (txByAcc.get(acc.id) || 0),
      0
    );

    const totalSavings =
      livretA.balance + livretA.lddsBalance + (livretA.lepEnabled ? livretA.lepBalance : 0);

    const activeMortgages = mortgages.filter((m) => !m.isSimulation);
    const totalPropertyAssets = activeMortgages.reduce((sum, m) => sum + (m.propertyValue || m.principal), 0);
    const totalMortgageDebt = activeMortgages.reduce(
      (sum, m) => sum + computeMortgageSummary(m).remainingPrincipalNow,
      0
    );
    const totalStudentDebt = studentLoans.reduce(
      (sum, s) => sum + computeStudentLoanSummary(s).remainingPrincipalNow,
      0
    );
    const totalDebt = totalMortgageDebt + totalStudentDebt;
    const netWorth = totalChecking + totalSavings + totalPropertyAssets - totalDebt;

    // Monthly cashflow series (last 6 months)
    const monthMap = new Map<string, { income: number; expense: number }>();
    for (const tx of transactions) {
      if (tx.category === 'epargne') continue;
      const mk = monthKey(tx.date);
      const entry = monthMap.get(mk) || { income: 0, expense: 0 };
      if (tx.amount >= 0) entry.income += tx.amount;
      else entry.expense += Math.abs(tx.amount);
      monthMap.set(mk, entry);
    }
    const sortedMonths = [...monthMap.keys()].sort().slice(-6);
    const monthlySeries = sortedMonths.map((mk) => ({
      label: monthLabelFr(mk),
      income: Math.round(monthMap.get(mk)!.income),
      expense: Math.round(monthMap.get(mk)!.expense),
    }));

    // Category spending breakdown (last 90 days or all if fewer)
    const catTotals = new Map<CategoryId, number>();
    for (const tx of transactions) {
      if (tx.amount >= 0 || tx.category === 'epargne') continue;
      catTotals.set(tx.category, (catTotals.get(tx.category) || 0) + Math.abs(tx.amount));
    }
    const donutSlices = [...catTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([catId, value]) => ({
        id: catId,
        label: CATEGORIES[catId]?.label || catId,
        value,
        color: CATEGORIES[catId]?.color || '#64748B',
      }));

    return {
      totalChecking,
      totalSavings,
      totalLiquid: totalChecking + totalSavings,
      totalPropertyAssets,
      totalDebt,
      netWorth,
      monthlySeries,
      donutSlices,
    };
  }, [accounts, transactions, livretA, mortgages, studentLoans]);

  const greetingGoal: Record<AppConfig['profile']['mainGoal'], string> = {
    epargne_precaution: 'Objectif : consolider votre épargne de précaution',
    achat_immo: 'Objectif : préparer votre projet immobilier',
    rembourser_etudiant: 'Objectif : maîtriser votre prêt étudiant',
    reduire_depenses: 'Objectif : optimiser vos dépenses mensuelles',
    investir: 'Objectif : faire croître votre patrimoine net',
  };

  return (
    <div>
      {/* Personalized Greeting Banner */}
      <div
        className="card"
        style={{
          marginBottom: 'var(--gap-grid)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <h2 style={{ fontSize: 20 }}>
            Bonjour {profile.firstName || 'Utilisateur'}
          </h2>
          <p className="text-muted" style={{ fontSize: 13.5, marginTop: 4 }}>
            {greetingGoal[profile.mainGoal]} · Score de santé financière :{' '}
            <strong style={{ color: 'var(--accent)' }}>{health.totalScore}/100 ({health.grade})</strong>
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('import')}>
            <FileUp size={16} /> Importer un relevé PDF / Image
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('conseils')}>
            <Lightbulb size={16} /> Voir mes {health.advices.length} conseils
          </button>
        </div>
      </div>

      {/* 4 Key Metrics */}
      <div className="grid-kpi">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Patrimoine net estimé</span>
            <span className="kpi-icon"><Wallet size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatMoney(metrics.netWorth, currency, { privacy, decimals })}
          </div>
          <div className="kpi-meta">
            <span>Actifs hors dettes : {formatMoney(metrics.totalLiquid, currency, { privacy, decimals: false })} liquides</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Comptes de dépôts</span>
            <span className="kpi-icon"><Building2 size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatMoney(metrics.totalChecking, currency, { privacy, decimals })}
          </div>
          <div className="kpi-meta">
            <span>{accounts.length} compte{accounts.length > 1 ? 's' : ''} actif{accounts.length > 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Livret A & Épargne</span>
            <span className="kpi-icon"><PiggyBank size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatMoney(metrics.totalSavings, currency, { privacy, decimals })}
          </div>
          <div className="kpi-meta">
            <span>{formatPercent(Math.min(100, (livretA.balance / livretA.ceiling) * 100), 0)} du plafond Livret A</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Flux mensuel moyen</span>
            <span className="kpi-icon"><TrendingUp size={17} /></span>
          </div>
          <div
            className="kpi-value"
            style={{
              color:
                health.monthlyAvgIncome - health.monthlyAvgExpense >= 0
                  ? 'var(--positive)'
                  : 'var(--negative)',
            }}
          >
            {formatMoney(health.monthlyAvgIncome - health.monthlyAvgExpense, currency, {
              privacy,
              showSign: true,
              decimals: false,
            })}
          </div>
          <div className="kpi-meta">
            <span>Taux d’épargne : <strong>{formatPercent(health.savingsRate)}</strong></span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid-main-side">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Flux mensuels (Entrées vs Sorties)</h3>
              <p className="card-subtitle">Hors virements internes d’épargne · Survolez un mois pour le détail</p>
            </div>
            <span className="badge">6 derniers mois</span>
          </div>
          <MonthlyCashflowChart data={metrics.monthlySeries} currency={currency} privacy={privacy} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Répartition des dépenses</h3>
              <p className="card-subtitle">Cliquez sur une catégorie pour inspecter les opérations</p>
            </div>
          </div>
          <CategoryDonutChart
            slices={metrics.donutSlices}
            currency={currency}
            privacy={privacy}
            onSelect={() => onNavigate('comptes')}
          />
        </div>
      </div>

      {/* Patrimoine breakdown + Recent transactions */}
      <div className="grid-main-side">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Dernières opérations bancaires</h3>
              <p className="card-subtitle">Issues de vos relevés importés et saisies locales</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('comptes')}>
              Tout voir →
            </button>
          </div>

          {transactions.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center' }}>
              <p className="text-muted" style={{ marginBottom: 14 }}>
                Aucune opération enregistrée pour le moment.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('import')}>
                <FileUp size={15} /> Importer un relevé PDF ou image
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Libellé</th>
                    <th>Catégorie</th>
                    <th className="text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 8).map((tx) => {
                    const cat = CATEGORIES[tx.category] || CATEGORIES.divers;
                    return (
                      <tr key={tx.id}>
                        <td className="mono text-muted" style={{ fontSize: 12.5 }}>
                          {formatDateFr(tx.date)}
                        </td>
                        <td style={{ fontWeight: 500, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tx.label}
                        </td>
                        <td>
                          <span className="badge">
                            <span className="cat-dot" style={{ background: cat.color }} />
                            {cat.label}
                          </span>
                        </td>
                        <td className={`text-right mono ${tx.amount >= 0 ? 'text-positive' : ''}`} style={{ fontWeight: 600 }}>
                          {formatMoney(tx.amount, currency, { privacy, showSign: true, decimals })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h3 className="card-title">Bilan Actifs / Passifs</h3>
              <p className="card-subtitle">Synthèse instantanée de votre structure patrimoniale</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              {
                label: 'Comptes de dépôts',
                value: metrics.totalChecking,
                positive: true,
                target: 'comptes' as MenuId,
              },
              {
                label: 'Livret A, LDDS & LEP',
                value: metrics.totalSavings,
                positive: true,
                target: 'livret-a' as MenuId,
              },
              {
                label: 'Actifs immobiliers estimés',
                value: metrics.totalPropertyAssets,
                positive: true,
                target: 'credit-immo' as MenuId,
              },
              {
                label: 'Capital restant dû (Immo + Étudiant)',
                value: -metrics.totalDebt,
                positive: false,
                target: (mortgages.length > 0 ? 'credit-immo' : 'etudiant') as MenuId,
              },
            ].map((row) => (
              <div
                key={row.label}
                onClick={() => onNavigate(row.target)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-subtle)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 500 }}>
                  {row.positive ? (
                    <ArrowUpRight size={15} className="text-positive" />
                  ) : (
                    <ArrowDownRight size={15} className="text-negative" />
                  )}
                  {row.label}
                </span>
                <strong className={`mono ${row.positive ? '' : 'text-negative'}`}>
                  {formatMoney(row.value, currency, { privacy, decimals: false })}
                </strong>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span className="text-muted">Taux d’endettement HCSF</span>
              <strong className="mono">{formatPercent(health.debtRatio)} / 35 %</strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, (health.debtRatio / 35) * 100)}%`,
                  background:
                    health.debtRatio > 33
                      ? 'var(--negative)'
                      : health.debtRatio > 25
                      ? 'var(--warning)'
                      : 'var(--positive)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
