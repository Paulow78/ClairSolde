import { Calendar, PiggyBank, Plus, ShieldCheck, Trash2, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DualLineAreaChart } from '../components/Charts';
import type { AppConfig, LivretMovement } from '../types/finance';
import { computeLivretAQuinzaineInterest, projectLivretA } from '../utils/financeMath';
import { formatDateFr, formatMoney, formatPercent, uid } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
}

export function LivretAView({ config, onUpdateConfig }: Props) {
  const { livretA, profile, preferences } = config;
  const currency = profile.currency;
  const privacy = preferences.privacyMode;
  const decimals = preferences.showDecimals;

  const [projectionYears, setProjectionYears] = useState(10);
  const [movDate, setMovDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [movAmount, setMovAmount] = useState(200);
  const [movLabel, setMovLabel] = useState('Versement mensuel');

  const estimatedAnnualInterest = useMemo(
    () => computeLivretAQuinzaineInterest(livretA),
    [livretA]
  );

  const projection = useMemo(
    () =>
      projectLivretA(
        livretA.balance,
        livretA.monthlyDeposit,
        livretA.rate,
        projectionYears,
        livretA.ceiling
      ),
    [livretA.balance, livretA.monthlyDeposit, livretA.rate, projectionYears, livretA.ceiling]
  );

  const fillPercent = Math.min(100, (livretA.balance / livretA.ceiling) * 100);
  const remainingRoom = Math.max(0, livretA.ceiling - livretA.balance);
  const finalPoint = projection[projection.length - 1];

  const updateLivret = (patch: Partial<typeof livretA>) => {
    onUpdateConfig((prev) => ({ ...prev, livretA: { ...prev.livretA, ...patch } }));
  };

  const handleAddMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!movAmount) return;
    const mov: LivretMovement = {
      id: uid('lm'),
      date: movDate,
      amount: Number(movAmount),
      label: movLabel.trim() || (movAmount > 0 ? 'Versement' : 'Retrait'),
      livret: 'livret_a',
    };
    onUpdateConfig((prev) => ({
      ...prev,
      livretA: {
        ...prev.livretA,
        balance: Math.max(0, prev.livretA.balance + mov.amount),
        movements: [mov, ...prev.livretA.movements].sort((a, b) => b.date.localeCompare(a.date)),
      },
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* Top KPIs */}
      <div className="grid-kpi" style={{ marginBottom: 0 }}>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Solde Livret A</span>
            <span className="kpi-icon"><PiggyBank size={17} /></span>
          </div>
          <div className="kpi-value">{formatMoney(livretA.balance, currency, { privacy, decimals })}</div>
          <div className="kpi-meta">
            <span>Plafond légal : {formatMoney(livretA.ceiling, currency, { decimals: false })}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Intérêts estimés (année)</span>
            <span className="kpi-icon"><TrendingUp size={17} /></span>
          </div>
          <div className="kpi-value text-positive">
            +{formatMoney(estimatedAnnualInterest, currency, { privacy, decimals })}
          </div>
          <div className="kpi-meta">
            <span>Taux net d’impôts : <strong>{formatPercent(livretA.rate)}</strong></span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Marge avant plafond</span>
            <span className="kpi-icon"><ShieldCheck size={17} /></span>
          </div>
          <div className="kpi-value">{formatMoney(remainingRoom, currency, { privacy, decimals: false })}</div>
          <div className="kpi-meta">
            <span>{formatPercent(fillPercent, 1)} rempli</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Projection à {projectionYears} ans</span>
            <span className="kpi-icon"><Calendar size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatMoney(finalPoint?.totalBalance || livretA.balance, currency, { privacy, decimals: false })}
          </div>
          <div className="kpi-meta">
            <span className="text-positive">
              dont +{formatMoney(finalPoint?.interestEarned || 0, currency, { privacy, decimals: false })} d’intérêts
            </span>
          </div>
        </div>
      </div>

      {/* Plafond progress + Parameters */}
      <div className="grid-main-side" style={{ marginBottom: 0 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Projection d’épargne & intérêts composés</h3>
              <p className="card-subtitle">Capitalisation annuelle au 31 décembre · Exonéré d’impôt et prélèvements sociaux</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <span className="text-muted" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>Horizon :</span>
              <select
                className="select"
                style={{ width: 95, padding: '5px 8px' }}
                value={projectionYears}
                onChange={(e) => setProjectionYears(Number(e.target.value))}
              >
                {[3, 5, 10, 15, 20].map((y) => (
                  <option key={y} value={y}>{y} ans</option>
                ))}
              </select>
            </div>
          </div>

          <DualLineAreaChart
            data={projection.map((p) => ({
              label: p.year === 0 ? 'Auj.' : `+${p.year}a`,
              primary: p.totalBalance,
              secondary: p.capitalDeposited,
            }))}
            primaryLabel="Total avec intérêts"
            secondaryLabel="Capital versé"
            currency={currency}
            privacy={privacy}
          />

          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span>Remplissage du plafond légal ({formatMoney(livretA.ceiling, currency, { decimals: false })})</span>
              <strong className="mono">{formatPercent(fillPercent, 1)}</strong>
            </div>
            <div className="progress-track" style={{ height: 10 }}>
              <div className="progress-fill" style={{ width: `${fillPercent}%` }} />
            </div>
            <p className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
              Astuce quinzaines : effectuez vos versements avant le 15 ou le 30/31 du mois, et vos retraits après le 1er ou le 16 pour ne jamais perdre une quinzaine d’intérêts.
            </p>
          </div>
        </div>

        {/* Settings Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 className="card-title">Paramètres du Livret A</h3>

          <div className="field">
            <label>Solde actuel ({currency})</label>
            <input
              type="number"
              min={0}
              step={50}
              className="input mono"
              value={livretA.balance}
              onChange={(e) => updateLivret({ balance: Math.max(0, Number(e.target.value)) })}
            />
          </div>

          <div className="grid-2" style={{ marginBottom: 0 }}>
            <div className="field">
              <label>Taux annuel (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                className="input mono"
                value={livretA.rate}
                onChange={(e) => updateLivret({ rate: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Versement / mois ({currency})</label>
              <input
                type="number"
                step={25}
                min={0}
                className="input mono"
                value={livretA.monthlyDeposit}
                onChange={(e) => updateLivret({ monthlyDeposit: Math.max(0, Number(e.target.value)) })}
              />
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '4px 0' }} />

          <h4 style={{ fontSize: 14 }}>Livrets complémentaires (LDDS & LEP)</h4>
          <div className="grid-2" style={{ marginBottom: 0 }}>
            <div className="field">
              <label>LDDS (plafond 12 000 €)</label>
              <input
                type="number"
                min={0}
                step={50}
                className="input mono"
                value={livretA.lddsBalance}
                onChange={(e) => updateLivret({ lddsBalance: Math.max(0, Number(e.target.value)) })}
              />
            </div>
            <div className="field">
              <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>LEP (plafond 10 000 €)</span>
                <input
                  type="checkbox"
                  checked={livretA.lepEnabled}
                  onChange={(e) => updateLivret({ lepEnabled: e.target.checked })}
                />
              </label>
              <input
                type="number"
                min={0}
                step={50}
                disabled={!livretA.lepEnabled}
                className="input mono"
                value={livretA.lepBalance}
                onChange={(e) => updateLivret({ lepBalance: Math.max(0, Number(e.target.value)) })}
              />
            </div>
          </div>
          {livretA.lepEnabled && (
            <div className="field">
              <label>Taux LEP (%)</label>
              <input
                type="number"
                step="0.1"
                className="input mono"
                value={livretA.lepRate}
                onChange={(e) => updateLivret({ lepRate: Number(e.target.value) })}
              />
            </div>
          )}
        </div>
      </div>

      {/* Movements Log (Quinzaine tracker) */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Journal des versements & retraits (Calcul par quinzaines)</h3>
            <p className="card-subtitle">Enregistrez vos mouvements pour affiner automatiquement vos intérêts de l’année</p>
          </div>
        </div>

        <form
          onSubmit={handleAddMovement}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, alignItems: 'flex-end' }}
        >
          <div className="field" style={{ width: 150 }}>
            <label>Date</label>
            <input type="date" className="input mono" value={movDate} onChange={(e) => setMovDate(e.target.value)} required />
          </div>
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label>Libellé</label>
            <input className="input" value={movLabel} onChange={(e) => setMovLabel(e.target.value)} placeholder="Versement ou retrait..." />
          </div>
          <div className="field" style={{ width: 150 }}>
            <label>Montant (+ / −)</label>
            <input type="number" step={10} className="input mono" value={movAmount} onChange={(e) => setMovAmount(Number(e.target.value))} required />
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Ajouter
          </button>
        </form>

        {livretA.movements.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Quinzaine d’effet</th>
                  <th>Libellé</th>
                  <th className="text-right">Montant</th>
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {livretA.movements.map((m) => {
                  const day = Number(m.date.slice(8, 10)) || 1;
                  const effect =
                    m.amount >= 0
                      ? day <= 15
                        ? '16 du mois'
                        : '1er du mois suivant'
                      : day <= 15
                      ? 'Fin mois précédent'
                      : '15 du mois';
                  return (
                    <tr key={m.id}>
                      <td className="mono text-muted">{formatDateFr(m.date)}</td>
                      <td><span className="badge">{effect}</span></td>
                      <td style={{ fontWeight: 500 }}>{m.label}</td>
                      <td className={`text-right mono ${m.amount >= 0 ? 'text-positive' : 'text-negative'}`} style={{ fontWeight: 600 }}>
                        {formatMoney(m.amount, currency, { privacy, showSign: true, decimals })}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          onClick={() =>
                            updateLivret({
                              movements: livretA.movements.filter((x) => x.id !== m.id),
                            })
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
