import { Calculator, Home, Percent, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DualLineAreaChart } from '../components/Charts';
import { BANK_CATALOG } from '../data/categories';
import type { AppConfig, MortgageLoan } from '../types/finance';
import { computeBorrowingCapacity, computeMortgageSummary } from '../utils/financeMath';
import { formatMoney, formatPercent, uid } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
}

export function CreditImmoView({ config, onUpdateConfig }: Props) {
  const { mortgages, profile, preferences } = config;
  const currency = profile.currency;
  const privacy = preferences.privacyMode;
  const decimals = preferences.showDecimals;

  const [tab, setTab] = useState<'suivi' | 'capacite'>(mortgages.length > 0 ? 'suivi' : 'capacite');
  const [selectedId, setSelectedId] = useState<string>(mortgages[0]?.id || '');

  // Capacity simulator state
  const [capIncome, setCapIncome] = useState(profile.monthlyIncome || 2800);
  const [capOtherDebts, setCapOtherDebts] = useState(0);
  const [capRate, setCapRate] = useState(3.45);
  const [capIns, setCapIns] = useState(0.32);
  const [capYears, setCapYears] = useState(25);
  const [capDownPayment, setCapDownPayment] = useState(25000);

  // Early repayment tester
  const [earlyMonth, setEarlyMonth] = useState(36);
  const [earlyAmount, setEarlyAmount] = useState(10000);

  const activeLoan =
    mortgages.find((m) => m.id === selectedId) || mortgages[0] || null;

  const summary = useMemo(
    () => (activeLoan ? computeMortgageSummary(activeLoan) : null),
    [activeLoan]
  );

  const capacity = useMemo(
    () => computeBorrowingCapacity(capIncome, capOtherDebts, capRate, capIns, capYears),
    [capIncome, capOtherDebts, capRate, capIns, capYears]
  );

  const addMortgage = (fromCapacity = false) => {
    const loan: MortgageLoan = {
      id: uid('mort'),
      name: fromCapacity ? 'Simulation Projet Immobilier' : 'Nouveau Crédit Immobilier',
      bankName: profile.primaryBank || 'Crédit Agricole',
      principal: fromCapacity ? Math.round(capacity.maxPrincipal / 1000) * 1000 : 200000,
      annualRate: fromCapacity ? capRate : 3.4,
      insuranceRate: fromCapacity ? capIns : 0.3,
      durationMonths: (fromCapacity ? capYears : 20) * 12,
      startDate: new Date().toISOString().slice(0, 10),
      propertyValue: fromCapacity
        ? Math.round((capacity.maxPrincipal + capDownPayment) * 0.92)
        : 240000,
      isSimulation: fromCapacity,
      earlyRepayments: [],
    };
    onUpdateConfig((prev) => ({ ...prev, mortgages: [...prev.mortgages, loan] }));
    setSelectedId(loan.id);
    setTab('suivi');
  };

  const updateLoan = (id: string, patch: Partial<MortgageLoan>) => {
    onUpdateConfig((prev) => ({
      ...prev,
      mortgages: prev.mortgages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const deleteLoan = (id: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      mortgages: prev.mortgages.filter((m) => m.id !== id),
    }));
  };

  // Annual summary table rows from monthly schedule
  const annualRows = useMemo(() => {
    if (!summary) return [];
    const byYear = new Map<
      number,
      { year: number; principal: number; interest: number; insurance: number; remaining: number }
    >();
    for (const r of summary.schedule) {
      const cur = byYear.get(r.year) || {
        year: r.year,
        principal: 0,
        interest: 0,
        insurance: 0,
        remaining: r.remainingPrincipal,
      };
      cur.principal += r.principalPart + r.extraRepayment;
      cur.interest += r.interestPart;
      cur.insurance += r.insurancePart;
      cur.remaining = r.remainingPrincipal;
      byYear.set(r.year, cur);
    }
    return [...byYear.values()];
  }, [summary]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* Header Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'suivi' ? 'active' : ''}`}
            onClick={() => setTab('suivi')}
          >
            Mes crédits & amortissement ({mortgages.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'capacite' ? 'active' : ''}`}
            onClick={() => setTab('capacite')}
          >
            Simulateur capacité HCSF 35 %
          </button>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={() => addMortgage(false)}>
          <Plus size={15} /> Ajouter un crédit immo
        </button>
      </div>

      {/* TAB 1: Active Mortgage Tracking & Amortization */}
      {tab === 'suivi' && (
        <>
          {!activeLoan || !summary ? (
            <div className="card" style={{ textAlign: 'center', padding: '44px 20px' }}>
              <Home size={32} style={{ color: 'var(--accent)', marginBottom: 10 }} />
              <h3 style={{ fontSize: 17 }}>Aucun crédit immobilier enregistré</h3>
              <p className="text-muted" style={{ fontSize: 13.5, marginTop: 6, marginBottom: 18 }}>
                Ajoutez votre crédit actuel pour suivre l’amortissement, ou calculez votre capacité d’emprunt maximale.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={() => addMortgage(false)}>
                  <Plus size={15} /> Ajouter mon crédit
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setTab('capacite')}>
                  <Calculator size={15} /> Calculer ma capacité d’emprunt
                </button>
              </div>
            </div>
          ) : (
            <>
              {mortgages.length > 1 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {mortgages.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`btn btn-sm ${activeLoan.id === m.id ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setSelectedId(m.id)}
                    >
                      {m.name} {m.isSimulation ? '(Simu)' : ''}
                    </button>
                  ))}
                </div>
              )}

              {/* KPIs */}
              <div className="grid-kpi" style={{ marginBottom: 0 }}>
                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Mensualité totale</span>
                    <span className="kpi-icon"><Home size={17} /></span>
                  </div>
                  <div className="kpi-value">
                    {formatMoney(summary.monthlyPaymentTotal, currency, { privacy, decimals })}
                  </div>
                  <div className="kpi-meta">
                    <span>dont {formatMoney(summary.monthlyInsurance, currency, { privacy, decimals })} d’assurance</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Capital restant dû</span>
                    <span className="kpi-icon"><Calculator size={17} /></span>
                  </div>
                  <div className="kpi-value">
                    {formatMoney(summary.remainingPrincipalNow, currency, { privacy, decimals: false })}
                  </div>
                  <div className="kpi-meta">
                    <span>{formatPercent(summary.progressPercent, 1)} amorti · {summary.remainingMonths} mois restants</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Coût total du crédit</span>
                    <span className="kpi-icon"><Percent size={17} /></span>
                  </div>
                  <div className="kpi-value text-negative">
                    {formatMoney(summary.totalCost, currency, { privacy, decimals: false })}
                  </div>
                  <div className="kpi-meta">
                    <span>Intérêts : {formatMoney(summary.totalInterest, currency, { privacy, decimals: false })}</span>
                  </div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Gain remboursement anticipé</span>
                    <span className="kpi-icon"><Sparkles size={17} /></span>
                  </div>
                  <div className="kpi-value text-positive">
                    {formatMoney(summary.interestSavedByEarly, currency, { privacy, decimals: false })}
                  </div>
                  <div className="kpi-meta">
                    <span>{summary.monthsSavedByEarly} mois gagnés sur la durée</span>
                  </div>
                </div>
              </div>

              <div className="grid-main-side" style={{ marginBottom: 0 }}>
                {/* Amortization Chart */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">Courbe d’amortissement ({activeLoan.name})</h3>
                      <p className="card-subtitle">Évolution du capital restant dû et des intérêts cumulés année par année</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => deleteLoan(activeLoan.id)}
                    >
                      <Trash2 size={14} /> Supprimer
                    </button>
                  </div>

                  <DualLineAreaChart
                    data={annualRows.map((r) => ({
                      label: `An ${r.year}`,
                      primary: Math.round(r.remaining),
                      secondary: Math.round(r.interest * r.year),
                    }))}
                    primaryLabel="Capital restant dû"
                    secondaryLabel="Intérêts de l’année (échelle)"
                    primaryColor="var(--accent)"
                    secondaryColor="var(--negative)"
                    currency={currency}
                    privacy={privacy}
                  />

                  <div style={{ marginTop: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
                      <span>Avancement du remboursement</span>
                      <strong className="mono">{formatPercent(summary.progressPercent, 1)}</strong>
                    </div>
                    <div className="progress-track" style={{ height: 10 }}>
                      <div className="progress-fill" style={{ width: `${summary.progressPercent}%` }} />
                    </div>
                  </div>
                </div>

                {/* Loan Parameters Editor */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h3 className="card-title">Caractéristiques du prêt</h3>
                  <div className="grid-2" style={{ marginBottom: 0 }}>
                    <div className="field">
                      <label>Nom du bien / prêt</label>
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

                  <div className="grid-2" style={{ marginBottom: 0 }}>
                    <div className="field">
                      <label>Capital emprunté ({currency})</label>
                      <input
                        type="number"
                        step={5000}
                        className="input mono"
                        value={activeLoan.principal}
                        onChange={(e) => updateLoan(activeLoan.id, { principal: Number(e.target.value) })}
                      />
                    </div>
                    <div className="field">
                      <label>Valeur estimée du bien ({currency})</label>
                      <input
                        type="number"
                        step={5000}
                        className="input mono"
                        value={activeLoan.propertyValue}
                        onChange={(e) => updateLoan(activeLoan.id, { propertyValue: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="grid-3" style={{ marginBottom: 0 }}>
                    <div className="field">
                      <label>Taux nominal (%)</label>
                      <input
                        type="number"
                        step="0.05"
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
                    <div className="field">
                      <label>Durée (années)</label>
                      <input
                        type="number"
                        min={5}
                        max={30}
                        className="input mono"
                        value={Math.round(activeLoan.durationMonths / 12)}
                        onChange={(e) =>
                          updateLoan(activeLoan.id, { durationMonths: Math.max(12, Number(e.target.value) * 12) })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid-2" style={{ marginBottom: 0 }}>
                    <div className="field">
                      <label>Date de début</label>
                      <input
                        type="date"
                        className="input mono"
                        value={activeLoan.startDate}
                        onChange={(e) => updateLoan(activeLoan.id, { startDate: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ justifyContent: 'flex-end' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', paddingBottom: 8 }}>
                        <input
                          type="checkbox"
                          checked={!!activeLoan.isSimulation}
                          onChange={(e) => updateLoan(activeLoan.id, { isSimulation: e.target.checked })}
                        />
                        Mode simulation (hors patrimoine)
                      </label>
                    </div>
                  </div>

                  {/* Early Repayment Simulator */}
                  <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '4px 0' }} />
                  <h4 style={{ fontSize: 13.5 }}>Simuler un remboursement anticipé</h4>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <div className="field" style={{ width: 95 }}>
                      <label>Mois n°</label>
                      <input
                        type="number"
                        min={1}
                        max={activeLoan.durationMonths}
                        className="input mono"
                        value={earlyMonth}
                        onChange={(e) => setEarlyMonth(Number(e.target.value))}
                      />
                    </div>
                    <div className="field" style={{ flex: 1 }}>
                      <label>Montant injecté ({currency})</label>
                      <input
                        type="number"
                        step={1000}
                        className="input mono"
                        value={earlyAmount}
                        onChange={(e) => setEarlyAmount(Number(e.target.value))}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        updateLoan(activeLoan.id, {
                          earlyRepayments: [
                            ...activeLoan.earlyRepayments,
                            { id: uid('er'), monthIndex: earlyMonth, amount: earlyAmount },
                          ],
                        })
                      }
                    >
                      Ajouter
                    </button>
                  </div>
                  {activeLoan.earlyRepayments.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {activeLoan.earlyRepayments.map((er) => (
                        <span key={er.id} className="badge badge-positive">
                          Mois {er.monthIndex} : {formatMoney(er.amount, currency, { decimals: false })}
                          <button
                            type="button"
                            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                            onClick={() =>
                              updateLoan(activeLoan.id, {
                                earlyRepayments: activeLoan.earlyRepayments.filter((x) => x.id !== er.id),
                              })
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Annual Amortization Table */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Tableau d’amortissement annuel</h3>
                    <p className="card-subtitle">Synthèse du capital amorti, des intérêts et de l’assurance par année</p>
                  </div>
                </div>
                <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Année</th>
                        <th className="text-right">Capital amorti</th>
                        <th className="text-right">Intérêts</th>
                        <th className="text-right">Assurance</th>
                        <th className="text-right">Capital restant dû</th>
                      </tr>
                    </thead>
                    <tbody>
                      {annualRows.map((r) => (
                        <tr key={r.year}>
                          <td style={{ fontWeight: 600 }}>Année {r.year}</td>
                          <td className="text-right mono text-positive">
                            {formatMoney(r.principal, currency, { privacy, decimals: false })}
                          </td>
                          <td className="text-right mono text-negative">
                            {formatMoney(r.interest, currency, { privacy, decimals: false })}
                          </td>
                          <td className="text-right mono text-muted">
                            {formatMoney(r.insurance, currency, { privacy, decimals: false })}
                          </td>
                          <td className="text-right mono" style={{ fontWeight: 700 }}>
                            {formatMoney(r.remaining, currency, { privacy, decimals: false })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* TAB 2: HCSF 35% Borrowing Capacity Calculator */}
      {tab === 'capacite' && (
        <div className="grid-main-side" style={{ marginBottom: 0 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h3 className="card-title">Calculateur de capacité d’emprunt (Règle HCSF 35 %)</h3>
              <p className="card-subtitle">Pré-rempli à partir de votre profil · Ajustez les curseurs en temps réel</p>
            </div>

            <div className="grid-2" style={{ marginBottom: 0 }}>
              <div className="field">
                <label>Revenus mensuels nets du foyer ({currency})</label>
                <input
                  type="number"
                  step={100}
                  className="input mono"
                  value={capIncome}
                  onChange={(e) => setCapIncome(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>Crédits déjà en cours / mois ({currency})</label>
                <input
                  type="number"
                  step={50}
                  className="input mono"
                  value={capOtherDebts}
                  onChange={(e) => setCapOtherDebts(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid-3" style={{ marginBottom: 0 }}>
              <div className="field">
                <label>Taux d’intérêt (%)</label>
                <input
                  type="number"
                  step="0.05"
                  className="input mono"
                  value={capRate}
                  onChange={(e) => setCapRate(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>Assurance (%)</label>
                <input
                  type="number"
                  step="0.02"
                  className="input mono"
                  value={capIns}
                  onChange={(e) => setCapIns(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>Apport personnel ({currency})</label>
                <input
                  type="number"
                  step={2000}
                  className="input mono"
                  value={capDownPayment}
                  onChange={(e) => setCapDownPayment(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="field">
              <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Durée souhaitée</span>
                <strong className="mono">{capYears} ans ({capYears * 12} mois)</strong>
              </label>
              <input
                type="range"
                min={10}
                max={25}
                className="range-slider"
                value={capYears}
                onChange={(e) => setCapYears(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 className="card-title">Votre enveloppe immobilière</h3>

            <div style={{ padding: 16, borderRadius: 12, background: 'var(--accent-soft)' }}>
              <div style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 700 }}>
                CAPACITÉ D’EMPRUNT MAXIMALE
              </div>
              <div className="mono" style={{ fontSize: 30, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
                {formatMoney(capacity.maxPrincipal, currency, { privacy, decimals: false })}
              </div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                Mensualité max (35 % assurance incl.) :{' '}
                <strong className="mono">{formatMoney(capacity.maxMonthlyPayment, currency, { privacy, decimals: false })}/mois</strong>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Budget total avec apport</span>
                <strong className="mono">
                  {formatMoney(capacity.maxPrincipal + capDownPayment, currency, { privacy, decimals: false })}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Frais de notaire estimés (~8 % ancien)</span>
                <strong className="mono">
                  {formatMoney((capacity.maxPrincipal + capDownPayment) * 0.075, currency, { privacy, decimals: false })}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 700 }}>Prix net vendeur maximal estimé</span>
                <strong className="mono text-positive">
                  {formatMoney((capacity.maxPrincipal + capDownPayment) / 1.08, currency, { privacy, decimals: false })}
                </strong>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 'auto' }}
              onClick={() => addMortgage(true)}
            >
              <Plus size={15} /> Transformer en simulation d’amortissement
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
