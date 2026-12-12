import type { CurrencyCode } from '../types/finance';

const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  EUR: 'fr-FR',
  CHF: 'fr-CH',
  USD: 'en-US',
  GBP: 'en-GB',
};

export function formatMoney(
  value: number,
  currency: CurrencyCode = 'EUR',
  options?: { privacy?: boolean; showSign?: boolean; decimals?: boolean }
): string {
  if (options?.privacy) {
    return '•••• €'.replace('€', currency === 'EUR' ? '€' : currency);
  }
  const decimals = options?.decimals ?? true;
  const formatted = new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? 'fr-FR', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(Math.abs(value));

  if (value < 0) return `−${formatted}`;
  if (options?.showSign && value > 0) return `+${formatted}`;
  return formatted;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals).replace('.', ',')} %`;
}

export function formatDateFr(isoDate: string, style: 'short' | 'medium' | 'month' = 'short'): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length < 2 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  if (style === 'month') {
    return new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' }).format(d);
  }
  if (style === 'medium') {
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
  }
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}

export function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function monthLabelFr(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const label = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' }).format(new Date(y, m - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function computeTxFingerprint(date: string, amount: number, label: string): string {
  const normLabel = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 32);
  return `${date}|${amount.toFixed(2)}|${normLabel}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
