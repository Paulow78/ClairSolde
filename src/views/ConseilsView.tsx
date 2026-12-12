import { ArrowRight, CheckCircle2, Lightbulb, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { generateFinancialHealthReport } from '../engine/advisorEngine';
import type { AppConfig, MenuId } from '../types/finance';
import { formatMoney, formatPercent } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onNavigate: (menu: MenuId) => void;
}

export function ConseilsView({ config, onNavigate }: Props) {
  const report = useMemo(() => generateFinancialHealthReport(config), [config]);
  const [extraMonthlySave, setExtraMonthlySave] = useState(120);
  const [simRate, setSimRate] = useState(config.livretA.rate || 2.4);

  const currency = config.profile.currency;
  const privacy = config.preferences.privacyMode;

  const tenYearImpact = useMemo(() => {
    const r = simRate / 100 / 12;
    const n = 120;
    const total = r > 0 ? extraMonthlySave * ((Math.pow(1 + r, n) - 1) / r) : extraMonthlySave * n;
    const principal = extraMonthlySave * n;
    return { total, principal, interest: total - principal };
  }, [extraMonthlySave, simRate]);

  const priorityLabel = {
    haute: { text: 'Priorité haute', cls: 'badge-negative' },
    moyenne: { text: 'À optimiser', cls: 'badge-warning' },
    opportunite: { text: 'Opportunité', cls: 'badge-positive' },
  };

  const statusLabels: Record<AppConfig['profile']['status'], string> = {
    etudiant: 'Étudiant',
    salarie: 'Salarié',
    cadre: 'Cadre',
    independant: 'Indépendant',
    fonctionnaire: 'Fonctionnaire',
    retraite: 'Retraité',
    autre: 'Personnel',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* Score + 5 Pillars */}
      <div className="grid-main-side" style={{ marginBottom: 0 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Diagnostic de santé financière (100 % local)</h2>
              <p className="card-subtitle">
                Adapté à votre profil <strong>{statusLabels[config.profile.status]}</strong> · Calculé localement sans IA externe
              </p>
            </div>
            <span className="badge badge-accent">Note {report.grade}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            {/* Score Gauge SVG */}
            <div style={{ position: 'relative', width: 132, height: 132, flexShrink: 0 }}>
              <svg viewBox="0 0 120 120" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                <circle cx="60" cy="60" r="50" fill="none" stroke="var(--bg-subtle)" strokeWidth="11" />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke={
                    report.totalScore >= 75
                      ? 'var(--positive)'
                      : report.totalScore >= 50
                      ? 'var(--warning)'
                      : 'var(--negative)'
                  }
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${(report.totalScore / 100) * 314.16} 314.16`}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <strong className="mono" style={{ fontSize: 28, lineHeight: 1 }}>
                  {report.totalScore}
                </strong>
                <span className="text-muted" style={{ fontSize: 11.5 }}>/ 100</span>
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ fontSize: 17 }}>{report.summaryLabel}</h3>
              {report.pillars.map((p) => (
                <div key={p.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{p.label}</span>
                    <span className="text-muted">
                      {p.detail} · <strong className="mono">{p.score}/{p.maxScore}</strong>
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: 6 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(p.score / p.maxScore) * 100}%`,
                        background:
                          p.status === 'excellent' || p.status === 'bon'
                            ? 'var(--positive)'
                            : p.status === 'attention'
                            ? 'var(--warning)'
                            : 'var(--negative)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive What-If Savings Simulator */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} style={{ color: 'var(--accent)' }} />
            <h3 className="card-title">Et si j’économisais un peu plus ?</h3>
          </div>
          <p className="text-muted" style={{ fontSize: 13 }}>
            Mesurez l’effet cumulé d’une optimisation d’abonnements ou de sorties sur 10 ans.
          </p>

          <div className="field">
            <label style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Économie mensuelle dégagée</span>
              <strong className="mono">{formatMoney(extraMonthlySave, currency, { decimals: false })}/mois</strong>
            </label>
            <input
              type="range"
              min={20}
              max={600}
              step={10}
              className="range-slider"
              value={extraMonthlySave}
              onChange={(e) => setExtraMonthlySave(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Rendement annuel estimé</span>
              <strong className="mono">{formatPercent(simRate)}</strong>
            </label>
            <input
              type="range"
              min={1}
              max={7}
              step={0.2}
              className="range-slider"
              value={simRate}
              onChange={(e) => setSimRate(Number(e.target.value))}
            />
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'var(--accent-soft)', marginTop: 'auto' }}>
            <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>CAPITAL ACCUMULÉ EN 10 ANS</div>
            <div className="mono" style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
              {formatMoney(tenYearImpact.total, currency, { privacy, decimals: false })}
            </div>
            <div style={{ fontSize: 12, marginTop: 4 }}>
              Effort : {formatMoney(tenYearImpact.principal, currency, { privacy, decimals: false })} · Intérêts :{' '}
              <strong className="text-positive">+{formatMoney(tenYearImpact.interest, currency, { privacy, decimals: false })}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Personalized Actionable Advice Cards */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recommandations personnalisées ({report.advices.length})</h3>
            <p className="card-subtitle">
              Générées directement à partir de vos relevés, livrets, crédits et objectifs
            </p>
          </div>
          <span className="badge badge-positive">
            <ShieldCheck size={13} /> Moteur déterministe local
          </span>
        </div>

        {report.advices.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--positive)', padding: 12 }}>
            <CheckCircle2 size={20} />
            <strong>Félicitations ! Tous vos indicateurs principaux sont au vert.</strong>
          </div>
        ) : (
          <div className="grid-2" style={{ marginBottom: 0 }}>
            {report.advices.map((adv) => {
              const pInfo = priorityLabel[adv.priority];
              return (
                <div
                  key={adv.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className={`badge ${pInfo.cls}`}>{pInfo.text}</span>
                    <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>{adv.category}</span>
                  </div>

                  <h4 style={{ fontSize: 15, display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                    <Lightbulb size={16} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                    {adv.title}
                  </h4>

                  <p className="text-muted" style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                    {adv.description}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 8 }}>
                    {adv.estimatedImpactMonthly ? (
                      <span className="badge badge-positive">
                        <TrendingUp size={12} /> +{formatMoney(adv.estimatedImpactMonthly, currency, { decimals: false })}/mois potentiel
                      </span>
                    ) : (
                      <span />
                    )}
                    {adv.targetMenu && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onNavigate(adv.targetMenu!)}
                      >
                        {adv.actionLabel} <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
