import { CalendarClock, GraduationCap, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DualLineAreaChart } from '../components/Charts';
import { BANK_CATALOG } from '../data/categories';
import type { AppConfig, StudentLoan } from '../types/finance';
import { computeStudentLoanSummary } from '../utils/financeMath';
import { formatMoney, formatPercent, uid } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
}

export function EtudiantView({ config, onUpdateConfig }: Props) {
  const { studentLoans, profile, preferences } = config;
  const currency = profile.currency;
  const privacy = preferences.privacyMode;
  const decimals = preferences.showDecimals;

  const [selectedId, setSelectedId] = useState(studentLoans[0]?.id || '');
  const activeLoan = studentLoans.find((s) => s.id === selectedId) || studentLoans[0] || null;

  const summary = useMemo(
    () => (activeLoan ? computeStudentLoanSummary(activeLoan) : null),
    [activeLoan]
  );

  const addStudentLoan = () => {
    const loan: StudentLoan = {
      id: uid('stud'),
      name: 'Prêt Étudiant Études Supérieures',
      bankName: profile.primaryBank || 'BNP Paribas',
      principal: 15000,
      annualRate: 1.2,
      insuranceRate: 0.18,
      deferralMonths: 24,
      deferralType: 'partiel',
      repaymentMonths: 60,
      startDate: new Date().toISOString().slice(0, 10),
      expectedFirstSalary: 2300,
      monthlyScholarship: 400,
      monthlyApl: 200,
      monthlyJobIncome: 450,
      monthlyFamilyHelp: 150,
      tuitionYearly: 500,
    };
    onUpdateConfig((prev) => ({ ...prev, studentLoans: [...prev.studentLoans, loan] }));
    setSelectedId(loan.id);
  };

  const updateLoan = (id: string, patch: Partial<StudentLoan>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      studentLoans: prev.studentLoans.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const deleteLoan = (id: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      studentLoans: prev.studentLoans.filter((s) => s.id !== id),
    }));
  };

  const studentMonthlyResources = activeLoan
    ? activeLoan.monthlyScholarship +
      activeLoan.monthlyApl +
      activeLoan.monthlyJobIncome +
      activeLoan.monthlyFamilyHelp
    : 0;

  const studentFixedOut =
    (profile.monthlyHousingCost || 0) +
    (summary ? summary.monthlyDuringDeferral : 0) +
    (activeLoan ? activeLoan.tuitionYearly / 12 : 0);

  const studentResteAVivre = studentMonthlyResources - studentFixedOut;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 16.5 }}>Pilotage Prêt Étudiant & Budget Études</h2>
          <p className="text-muted" style={{ fontSize: 13 }}>
            Gérez votre période de différé (partiel ou total), vos aides étudiantes et votre futur taux d’effort.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={addStudentLoan}>
          <Plus size={15} /> Nouveau prêt étudiant
        </button>
      </div>

      {!activeLoan || !summary ? (
        <div className="card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <GraduationCap size={34} style={{ color: 'var(--accent)', marginBottom: 10 }} />
          <h3 style={{ fontSize: 17 }}>Aucun prêt étudiant configuré</h3>
          <p className="text-muted" style={{ fontSize: 13.5, marginTop: 6, marginBottom: 18 }}>
            Simulez ou suivez un prêt étudiant avec franchise partielle ou totale et anticipez vos mensualités à l’entrée dans la vie active.
          </p>
          <button type="button" className="btn btn-primary" onClick={addStudentLoan}>
            <Plus size={15} /> Créer un suivi prêt étudiant
          </button>
        </div>
      ) : (
        <>
          {studentLoans.length > 1 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {studentLoans.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`btn btn-sm ${activeLoan.id === s.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSelectedId(s.id)}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {/* KPIs */}
          <div className="grid-kpi" style={{ marginBottom: 0 }}>
            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Pendant le différé ({activeLoan.deferralMonths} mois)</span>
                <span className="kpi-icon"><CalendarClock size={17} /></span>
              </div>
              <div className="kpi-value">
                {formatMoney(summary.monthlyDuringDeferral, currency, { privacy, decimals })}
              </div>
              <div className="kpi-meta">
                <span>
                  Mode : <strong>{activeLoan.deferralType === 'partiel' ? 'Différé partiel' : 'Différé total'}</strong>
                </span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Mensualité remboursement</span>
                <span className="kpi-icon"><GraduationCap size={17} /></span>
              </div>
              <div className="kpi-value">
                {formatMoney(summary.monthlyDuringRepayment, currency, { privacy, decimals })}
              </div>
              <div className="kpi-meta">
                <span>Sur {activeLoan.repaymentMonths} mois ({(activeLoan.repaymentMonths / 12).toFixed(1).replace('.', ',')} ans)</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Taux d’effort 1er salaire</span>
                <span className="kpi-icon"><TrendingUp size={17} /></span>
              </div>
              <div
                className="kpi-value"
                style={{
                  color:
                    summary.postGradDebtRatio > 25
                      ? 'var(--negative)'
                      : summary.postGradDebtRatio > 15
                      ? 'var(--warning)'
                      : 'var(--positive)',
                }}
              >
                {formatPercent(summary.postGradDebtRatio, 1)}
              </div>
              <div className="kpi-meta">
                <span>Pour {formatMoney(activeLoan.expectedFirstSalary, currency, { privacy, decimals: false })} net/mois</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Coût total (Intérêts + Ass.)</span>
                <span className="kpi-icon"><Wallet size={17} /></span>
              </div>
              <div className="kpi-value text-negative">
                {formatMoney(summary.totalCost, currency, { privacy, decimals: false })}
              </div>
              <div className="kpi-meta">
                <span>Capital au démarrage : {formatMoney(summary.capitalAtRepaymentStart, currency, { privacy, decimals: false })}</span>
              </div>
            </div>
          </div>

          {/* Visual Timeline + Chart */}
          <div className="grid-main-side" style={{ marginBottom: 0 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Calendrier du prêt — Phase Études → Remboursement</h3>
                  <p className="card-subtitle">
                    Phase actuelle :{' '}
                    <strong>
                      {summary.currentPhase === 'differe'
                        ? 'Période de différé (études)'
                        : summary.currentPhase === 'remboursement'
                        ? 'Remboursement actif'
                        : 'Prêt soldé'}
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => deleteLoan(activeLoan.id)}
                >
                  <Trash2 size={14} /> Supprimer
                </button>
              </div>

              {/* Phase timeline bar */}
              <div style={{ display: 'flex', gap: 4, marginBottom: 18 }}>
                <div
                  style={{
                    flex: Math.max(1, activeLoan.deferralMonths),
                    background: 'var(--info-soft)',
                    color: 'var(--info)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Différé · {activeLoan.deferralMonths} mois
                </div>
                <div
                  style={{
                    flex: Math.max(1, activeLoan.repaymentMonths),
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    padding: '8px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Amortissement · {activeLoan.repaymentMonths} mois
                </div>
              </div>

              <DualLineAreaChart
                data={summary.schedule
                  .filter((_, idx) => idx % 3 === 0 || idx === summary.schedule.length - 1)
                  .map((r) => ({
                    label: `M${r.month}`,
                    primary: Math.round(r.remainingPrincipal),
                  }))}
                primaryLabel="Capital restant dû"
                currency={currency}
                privacy={privacy}
              />
            </div>

            {/* Parameters */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 className="card-title">Paramètres du prêt étudiant</h3>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Libellé</label>
                  <input
                    className="input"
                    value={activeLoan.name}
                    onChange={(e) => updateLoan(activeLoan.id, { name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Banque</label>
                  <select
                    className="select"
                    value={activeLoan.bankName}
                    onChange={(e) => updateLoan(activeLoan.id, { bankName: e.target.value })}
                  >
                    {BANK_CATALOG.map((b) => (
                      <option key={b.name} value={b.name}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-3" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Montant ({currency})</label>
                  <input
                    type="number"
                    step={1000}
                    className="input mono"
                    value={activeLoan.principal}
                    onChange={(e) => updateLoan(activeLoan.id, { principal: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label>Taux (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="input mono"
                    value={activeLoan.annualRate}
                    onChange={(e) => updateLoan(activeLoan.id, { annualRate: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label>Assurance (%)</label>
                  <input
                    type="number"
                    step="0.02"
                    className="input mono"
                    value={activeLoan.insuranceRate}
                    onChange={(e) => updateLoan(activeLoan.id, { insuranceRate: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid-3" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Type de différé</label>
                  <select
                    className="select"
                    value={activeLoan.deferralType}
                    onChange={(e) =>
                      updateLoan(activeLoan.id, { deferralType: e.target.value as 'partiel' | 'total' })
                    }
                  >
                    <option value="partiel">Partiel (intérêts payés)</option>
                    <option value="total">Total (capitalisé)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Durée différé (mois)</label>
                  <input
                    type="number"
                    min={0}
                    max={72}
                    className="input mono"
                    value={activeLoan.deferralMonths}
                    onChange={(e) => updateLoan(activeLoan.id, { deferralMonths: Number(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <label>Remboursement (mois)</label>
                  <input
                    type="number"
                    min={12}
                    max={120}
                    className="input mono"
                    value={activeLoan.repaymentMonths}
                    onChange={(e) => updateLoan(activeLoan.id, { repaymentMonths: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Date de déblocage</label>
                  <input
                    type="date"
                    className="input mono"
                    value={activeLoan.startDate}
                    onChange={(e) => updateLoan(activeLoan.id, { startDate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>1er salaire net estimé ({currency})</label>
                  <input
                    type="number"
                    step={100}
                    className="input mono"
                    value={activeLoan.expectedFirstSalary}
                    onChange={(e) => updateLoan(activeLoan.id, { expectedFirstSalary: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Student Monthly Budget & Reste à Vivre */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Budget Étudiant & Reste à vivre mensuel</h3>
                <p className="card-subtitle">Centralisez vos bourses, APL, alternance ou job étudiant face à vos charges</p>
              </div>
              <span className={`badge ${studentResteAVivre >= 250 ? 'badge-positive' : 'badge-warning'}`}>
                Reste à vivre : {formatMoney(studentResteAVivre, currency, { privacy, decimals: false })}/mois
              </span>
            </div>

            <div className="grid-kpi" style={{ marginBottom: 0 }}>
              <div className="field">
                <label>Bourse CROUS / mois ({currency})</label>
                <input
                  type="number"
                  step={25}
                  className="input mono"
                  value={activeLoan.monthlyScholarship}
                  onChange={(e) => updateLoan(activeLoan.id, { monthlyScholarship: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>APL / ALS CAF / mois ({currency})</label>
                <input
                  type="number"
                  step={25}
                  className="input mono"
                  value={activeLoan.monthlyApl}
                  onChange={(e) => updateLoan(activeLoan.id, { monthlyApl: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Job étudiant / Alternance ({currency})</label>
                <input
                  type="number"
                  step={50}
                  className="input mono"
                  value={activeLoan.monthlyJobIncome}
                  onChange={(e) => updateLoan(activeLoan.id, { monthlyJobIncome: Number(e.target.value) })}
                />
              </div>
              <div className="field">
                <label>Aide familiale ({currency})</label>
                <input
                  type="number"
                  step={25}
                  className="input mono"
                  value={activeLoan.monthlyFamilyHelp}
                  onChange={(e) => updateLoan(activeLoan.id, { monthlyFamilyHelp: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
