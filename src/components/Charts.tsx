import { useState } from 'react';
import type { CurrencyCode } from '../types/finance';
import { formatMoney } from '../utils/formatters';

// ---------------- Grouped Bar Chart (Revenus vs Dépenses mensuels) ----------------

export interface MonthlyBarDatum {
  label: string;
  income: number;
  expense: number;
}

export function MonthlyCashflowChart({
  data,
  currency,
  privacy,
}: {
  data: MonthlyBarDatum[];
  currency: CurrencyCode;
  privacy: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Importez un relevé pour visualiser l’évolution de vos flux mensuels.
      </div>
    );
  }

  const maxVal = Math.max(
    100,
    ...data.flatMap((d) => [d.income, d.expense])
  );
  const viewW = 640;
  const viewH = 240;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;
  const groupW = plotW / data.length;
  const barW = Math.min(22, Math.max(8, groupW * 0.28));

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="Graphique des revenus et dépenses mensuels"
      >
        {ticks.map((t) => {
          const y = padT + plotH * (1 - t);
          const val = maxVal * t;
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={viewW - padR}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--text-muted)"
                fontFamily="var(--font-mono)"
              >
                {privacy ? '•••' : val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + i * groupW + groupW / 2;
          const incH = (d.income / maxVal) * plotH;
          const expH = (d.expense / maxVal) * plotH;
          const isHover = hovered === i;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              {isHover && (
                <rect
                  x={padL + i * groupW + 4}
                  y={padT}
                  width={groupW - 8}
                  height={plotH}
                  rx="8"
                  fill="var(--bg-subtle)"
                  opacity="0.7"
                />
              )}
              <rect
                x={cx - barW - 2}
                y={padT + plotH - incH}
                width={barW}
                height={Math.max(2, incH)}
                rx="4"
                fill="var(--positive)"
                opacity={isHover ? 1 : 0.88}
              />
              <rect
                x={cx + 2}
                y={padT + plotH - expH}
                width={barW}
                height={Math.max(2, expH)}
                rx="4"
                fill="var(--negative)"
                opacity={isHover ? 1 : 0.84}
              />
              <text
                x={cx}
                y={viewH - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isHover ? '700' : '500'}
                fill={isHover ? 'var(--text-primary)' : 'var(--text-muted)'}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend + Hover summary */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 10,
          fontSize: 12.5,
        }}
      >
        <div style={{ display: 'flex', gap: 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
            <span className="cat-dot" style={{ background: 'var(--positive)' }} /> Entrées
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
            <span className="cat-dot" style={{ background: 'var(--negative)' }} /> Sorties
          </span>
        </div>
        {hovered !== null && data[hovered] && (
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-primary)', display: 'flex', gap: 12 }}>
            <strong>{data[hovered].label}</strong>
            <span className="text-positive">
              +{formatMoney(data[hovered].income, currency, { privacy, decimals: false })}
            </span>
            <span className="text-negative">
              −{formatMoney(data[hovered].expense, currency, { privacy, decimals: false })}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              Solde : {formatMoney(data[hovered].income - data[hovered].expense, currency, { privacy, showSign: true, decimals: false })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Interactive Donut Chart (Dépenses par catégorie) ----------------

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function CategoryDonutChart({
  slices,
  currency,
  privacy,
  onSelect,
}: {
  slices: DonutSlice[];
  currency: CurrencyCode;
  privacy: boolean;
  onSelect?: (id: string) => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = slices.reduce((s, d) => s + d.value, 0);

  if (total <= 0) {
    return (
      <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Aucune dépense enregistrée sur la période.
      </div>
    );
  }

  const radius = 72;
  const strokeW = 24;
  const circumference = 2 * Math.PI * radius;

  const segments = slices.reduce<
    (DonutSlice & { ratio: number; length: number; offset: number; endRatio: number })[]
  >((acc, s) => {
    const startRatio = acc.length > 0 ? acc[acc.length - 1].endRatio : 0;
    const ratio = s.value / total;
    acc.push({
      ...s,
      ratio,
      length: ratio * circumference,
      offset: -startRatio * circumference,
      endRatio: startRatio + ratio,
    });
    return acc;
  }, []);

  const active = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 186, height: 186, flexShrink: 0, margin: '0 auto' }}>
        <svg viewBox="0 0 190 190" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
          <circle
            cx="95"
            cy="95"
            r={radius}
            fill="none"
            stroke="var(--bg-subtle)"
            strokeWidth={strokeW}
          />
          {segments.map((seg, idx) => (
            <circle
              key={seg.id}
              cx="95"
              cy="95"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hoveredIdx === idx ? strokeW + 4 : strokeW}
              strokeDasharray={`${Math.max(1, seg.length - 1.5)} ${circumference}`}
              strokeDashoffset={seg.offset}
              style={{ cursor: 'pointer', transition: 'stroke-width 0.16s ease' }}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelect?.(seg.id)}
            />
          ))}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 28,
            pointerEvents: 'none',
          }}
        >
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
            {active ? active.label : 'Total sorties'}
          </span>
          <strong className="mono" style={{ fontSize: 16, marginTop: 2 }}>
            {formatMoney(active ? active.value : total, currency, { privacy, decimals: false })}
          </strong>
          {active && (
            <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>
              {(active.ratio * 100).toFixed(1).replace('.', ',')} %
            </span>
          )}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 7 }}>
        {segments.slice(0, 7).map((seg, idx) => (
          <button
            key={seg.id}
            type="button"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => onSelect?.(seg.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              border: 'none',
              background: hoveredIdx === idx ? 'var(--bg-subtle)' : 'transparent',
              padding: '5px 8px',
              borderRadius: 8,
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, minWidth: 0 }}>
              <span className="cat-dot" style={{ background: seg.color }} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {seg.label}
              </span>
            </span>
            <span className="mono" style={{ fontSize: 12.5, fontWeight: 600, flexShrink: 0 }}>
              {formatMoney(seg.value, currency, { privacy, decimals: false })}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- Smooth Area Line Chart (Livret A Projection / Mortgage Curve) ----------------

export interface AreaSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function DualLineAreaChart({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = 'var(--accent)',
  secondaryColor = 'var(--info)',
  currency,
  privacy,
}: {
  data: AreaSeriesPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  currency: CurrencyCode;
  privacy: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  if (data.length < 2) return null;

  const maxVal = Math.max(
    100,
    ...data.flatMap((d) => [d.primary, d.secondary ?? 0])
  );
  const viewW = 640;
  const viewH = 220;
  const padL = 56;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;

  const xOf = (i: number) => padL + (i / (data.length - 1)) * plotW;
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const primaryPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(d.primary)}`).join(' ');
  const primaryArea = `${primaryPath} L ${xOf(data.length - 1)} ${padT + plotH} L ${padL} ${padT + plotH} Z`;
  const secondaryPath = secondaryLabel
    ? data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(d.secondary ?? 0)}`).join(' ')
    : '';

  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div>
      <svg viewBox={`0 0 ${viewW} ${viewH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0, 0.33, 0.66, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          const v = maxVal * t;
          return (
            <g key={t}>
              <line x1={padL} x2={viewW - padR} y1={y} y2={y} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : '3 3'} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--text-muted)" fontFamily="var(--font-mono)">
                {privacy ? '•••' : v >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v)}
              </text>
            </g>
          );
        })}

        <path d={primaryArea} fill={primaryColor} opacity="0.12" />
        <path d={primaryPath} fill="none" stroke={primaryColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {secondaryPath && (
          <path
            d={secondaryPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
        )}

        {data.map((d, i) => (
          <g key={d.label}>
            {i % labelStep === 0 || i === data.length - 1 ? (
              <text x={xOf(i)} y={viewH - 8} textAnchor="middle" fontSize="10.5" fill="var(--text-muted)">
                {d.label}
              </text>
            ) : null}
            <circle
              cx={xOf(i)}
              cy={yOf(d.primary)}
              r={hovered === i ? 5.5 : 3}
              fill={primaryColor}
              stroke="var(--bg-surface)"
              strokeWidth="2"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
      </svg>

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 8, fontSize: 12.5 }}>
        <div style={{ display: 'flex', gap: 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
            <span className="cat-dot" style={{ background: primaryColor }} /> {primaryLabel}
          </span>
          {secondaryLabel && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-secondary)' }}>
              <span className="cat-dot" style={{ background: secondaryColor }} /> {secondaryLabel}
            </span>
          )}
        </div>
        {hovered !== null && data[hovered] && (
          <div className="mono" style={{ fontSize: 12, display: 'flex', gap: 12 }}>
            <strong>{data[hovered].label}</strong>
            <span>{primaryLabel} : {formatMoney(data[hovered].primary, currency, { privacy, decimals: false })}</span>
            {secondaryLabel && data[hovered].secondary !== undefined && (
              <span className="text-muted">
                {secondaryLabel} : {formatMoney(data[hovered].secondary, currency, { privacy, decimals: false })}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
