import type { LivretAConfig, MortgageLoan, StudentLoan } from '../types/finance';

// ---------------- LIVRET A (Règle française des quinzaines) ----------------

export interface LivretProjectionPoint {
  year: number;
  capitalDeposited: number;
  interestEarned: number;
  totalBalance: number;
}

/**
 * Calcule les intérêts annuels estimés du Livret A selon la règle des 24 quinzaines.
 * - Un dépôt porte intérêt à partir du 1er jour de la quinzaine suivante.
 * - Un retrait cesse de porter intérêt à la fin de la quinzaine précédente.
 */
export function computeLivretAQuinzaineInterest(config: LivretAConfig, year = new Date().getFullYear()): number {
  const rate = config.rate / 100;
  const quinzaineBalances = new Array<number>(24).fill(config.balance);

  // If movements exist for the target year, compute exact quinzaine progression
  const yearMovements = config.movements
    .filter((m) => m.livret === 'livret_a' && m.date.startsWith(String(year)))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (yearMovements.length === 0) {
    // Simple annual estimate on current balance + monthly deposits over remaining quinzaines
    const baseInterest = config.balance * rate;
    // Average effect of monthly deposits across the year (~11/24 of annual contributions)
    const contribInterest = config.monthlyDeposit * 12 * (11 / 24) * rate;
    return Number((baseInterest + contribInterest).toFixed(2));
  }

  // Reconstruct start-of-year balance from current balance minus net year movements
  const netYear = yearMovements.reduce((sum, m) => sum + m.amount, 0);
  const startBalance = Math.max(0, config.balance - netYear);
  quinzaineBalances.fill(startBalance);

  for (const m of yearMovements) {
    const [, monthStr, dayStr] = m.date.split('-');
    const monthIdx = (Number(monthStr) || 1) - 1; // 0..11
    const day = Number(dayStr) || 1;
    const currentQ = monthIdx * 2 + (day <= 15 ? 0 : 1);
    const effectiveQ = m.amount >= 0 ? currentQ + 1 : currentQ;
    for (let q = Math.max(0, effectiveQ); q < 24; q++) {
      quinzaineBalances[q] = Math.max(0, quinzaineBalances[q] + m.amount);
    }
  }

  const totalInterest = quinzaineBalances.reduce((acc, bal) => acc + (bal * rate) / 24, 0);
  return Number(totalInterest.toFixed(2));
}

export function projectLivretA(
  startBalance: number,
  monthlyDeposit: number,
  annualRatePercent: number,
  years: number,
  ceiling = 22950
): LivretProjectionPoint[] {
  const points: LivretProjectionPoint[] = [];
  const rate = annualRatePercent / 100;
  let balance = startBalance;
  let totalCapital = startBalance;
  let totalInterest = 0;

  points.push({
    year: 0,
    capitalDeposited: Math.round(totalCapital),
    interestEarned: 0,
    totalBalance: Math.round(balance),
  });

  for (let y = 1; y <= years; y++) {
    let yearlyInterest = 0;
    for (let m = 0; m < 12; m++) {
      // Legal ceiling applies only to deposits (capital), interests can exceed ceiling
      const allowedDeposit = Math.max(0, Math.min(monthlyDeposit, ceiling - totalCapital));
      // Quinzaine rule: deposit earns interest for remaining half-months in the year
      balance += allowedDeposit;
      totalCapital += allowedDeposit;
      yearlyInterest += (balance * rate) / 12;
    }
    // Interests are capitalized on Dec 31
    balance += yearlyInterest;
    totalInterest += yearlyInterest;

    points.push({
      year: y,
      capitalDeposited: Math.round(totalCapital),
      interestEarned: Math.round(totalInterest),
      totalBalance: Math.round(balance),
    });
  }
  return points;
}

// ---------------- CRÉDIT IMMOBILIER ----------------

export interface AmortizationRow {
  month: number;
  year: number;
  dateLabel: string;
  payment: number;
  principalPart: number;
  interestPart: number;
  insurancePart: number;
  extraRepayment: number;
  remainingPrincipal: number;
  cumulativeInterest: number;
}

export interface MortgageSummary {
  monthlyPaymentExclIns: number;
  monthlyInsurance: number;
  monthlyPaymentTotal: number;
  totalInterest: number;
  totalInsurance: number;
  totalCost: number;
  totalRepaid: number;
  elapsedMonths: number;
  remainingMonths: number;
  remainingPrincipalNow: number;
  paidPrincipalNow: number;
  progressPercent: number;
  schedule: AmortizationRow[];
  monthsSavedByEarly: number;
  interestSavedByEarly: number;
}

export function computeMonthlyAnnuity(principal: number, annualRatePercent: number, months: number): number {
  if (months <= 0 || principal <= 0) return 0;
  const r = annualRatePercent / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function computeMortgageSummary(loan: MortgageLoan): MortgageSummary {
  const baseMonthly = computeMonthlyAnnuity(loan.principal, loan.annualRate, loan.durationMonths);
  const monthlyInsurance = (loan.principal * (loan.insuranceRate / 100)) / 12;
  const r = loan.annualRate / 100 / 12;

  const earlyMap = new Map<number, number>();
  for (const er of loan.earlyRepayments) {
    earlyMap.set(er.monthIndex, (earlyMap.get(er.monthIndex) || 0) + er.amount);
  }

  const startParts = loan.startDate.split('-').map(Number);
  const startYear = startParts[0] || new Date().getFullYear();
  const startMonth = (startParts[1] || 1) - 1;

  const schedule: AmortizationRow[] = [];
  let remaining = loan.principal;
  let cumulativeInterest = 0;

  for (let m = 1; m <= loan.durationMonths && remaining > 0.01; m++) {
    const interestPart = remaining * r;
    let principalPart = Math.min(remaining, Math.max(0, baseMonthly - interestPart));
    remaining = Math.max(0, remaining - principalPart);

    const extra = Math.min(remaining, earlyMap.get(m) || 0);
    if (extra > 0) {
      remaining = Math.max(0, remaining - extra);
    }

    cumulativeInterest += interestPart;
    const d = new Date(startYear, startMonth + m - 1, 1);
    const dateLabel = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

    schedule.push({
      month: m,
      year: Math.ceil(m / 12),
      dateLabel,
      payment: principalPart + interestPart + monthlyInsurance,
      principalPart,
      interestPart,
      insurancePart: monthlyInsurance,
      extraRepayment: extra,
      remainingPrincipal: remaining,
      cumulativeInterest,
    });
  }

  // Baseline without early repayments for savings calculation
  let baselineInterest = 0;
  let baseRem = loan.principal;
  for (let m = 1; m <= loan.durationMonths && baseRem > 0.01; m++) {
    const intP = baseRem * r;
    const prinP = Math.min(baseRem, Math.max(0, baseMonthly - intP));
    baseRem = Math.max(0, baseRem - prinP);
    baselineInterest += intP;
  }

  const now = new Date();
  const diffMonths =
    (now.getFullYear() - startYear) * 12 + (now.getMonth() - startMonth);
  const elapsedMonths = loan.isSimulation
    ? 0
    : Math.max(0, Math.min(schedule.length, diffMonths));

  const currentRow = elapsedMonths > 0 ? schedule[elapsedMonths - 1] : null;
  const remainingPrincipalNow = currentRow ? currentRow.remainingPrincipal : loan.principal;
  const paidPrincipalNow = Math.max(0, loan.principal - remainingPrincipalNow);
  const progressPercent = loan.principal > 0 ? (paidPrincipalNow / loan.principal) * 100 : 0;

  const totalInsurance = schedule.length * monthlyInsurance;
  const totalInterest = cumulativeInterest;

  return {
    monthlyPaymentExclIns: baseMonthly,
    monthlyInsurance,
    monthlyPaymentTotal: baseMonthly + monthlyInsurance,
    totalInterest,
    totalInsurance,
    totalCost: totalInterest + totalInsurance,
    totalRepaid: loan.principal + totalInterest + totalInsurance,
    elapsedMonths,
    remainingMonths: Math.max(0, schedule.length - elapsedMonths),
    remainingPrincipalNow,
    paidPrincipalNow,
    progressPercent,
    schedule,
    monthsSavedByEarly: Math.max(0, loan.durationMonths - schedule.length),
    interestSavedByEarly: Math.max(0, baselineInterest - totalInterest),
  };
}

/**
 * Calcule la capacité d'emprunt maximale selon la règle HCSF (35% d'endettement assurance comprise).
 */
export function computeBorrowingCapacity(
  monthlyNetIncome: number,
  existingMonthlyDebts: number,
  annualRatePercent: number,
  insuranceRatePercent: number,
  durationYears: number
): { maxMonthlyPayment: number; maxPrincipal: number; currentDebtRatio: number } {
  const maxAllowedTotal = monthlyNetIncome * 0.35;
  const maxMonthlyPayment = Math.max(0, maxAllowedTotal - existingMonthlyDebts);
  const currentDebtRatio = monthlyNetIncome > 0 ? (existingMonthlyDebts / monthlyNetIncome) * 100 : 0;

  const months = durationYears * 12;
  const r = annualRatePercent / 100 / 12;
  const insMonthlyRate = insuranceRatePercent / 100 / 12;

  if (maxMonthlyPayment <= 0 || months <= 0) {
    return { maxMonthlyPayment: 0, maxPrincipal: 0, currentDebtRatio };
  }

  const annuityFactor = r === 0 ? 1 / months : r / (1 - Math.pow(1 + r, -months));
  const maxPrincipal = maxMonthlyPayment / (annuityFactor + insMonthlyRate);

  return {
    maxMonthlyPayment,
    maxPrincipal,
    currentDebtRatio,
  };
}

// ---------------- PRÊT ÉTUDIANT (Différé partiel ou total) ----------------

export interface StudentLoanSummary {
  monthlyDuringDeferral: number;
  monthlyDuringRepayment: number;
  capitalAtRepaymentStart: number;
  totalInterest: number;
  totalInsurance: number;
  totalCost: number;
  totalRepaid: number;
  postGradDebtRatio: number;
  currentPhase: 'differe' | 'remboursement' | 'termine';
  elapsedMonths: number;
  remainingPrincipalNow: number;
  schedule: {
    month: number;
    phase: 'differe' | 'remboursement';
    payment: number;
    interestPart: number;
    principalPart: number;
    insurancePart: number;
    remainingPrincipal: number;
  }[];
}

export function computeStudentLoanSummary(loan: StudentLoan): StudentLoanSummary {
  const r = loan.annualRate / 100 / 12;
  const monthlyInsurance = (loan.principal * (loan.insuranceRate / 100)) / 12;
  const schedule: StudentLoanSummary['schedule'] = [];

  let capital = loan.principal;
  let totalInterest = 0;

  // Phase 1: Différé (Franchise)
  for (let m = 1; m <= loan.deferralMonths; m++) {
    const interest = capital * r;
    totalInterest += interest;
    if (loan.deferralType === 'total') {
      // In total deferral, interest is deferred/capitalized; student only pays insurance
      capital += interest;
      schedule.push({
        month: m,
        phase: 'differe',
        payment: monthlyInsurance,
        interestPart: 0,
        principalPart: 0,
        insurancePart: monthlyInsurance,
        remainingPrincipal: capital,
      });
    } else {
      // Partial deferral: student pays monthly interest + insurance
      schedule.push({
        month: m,
        phase: 'differe',
        payment: interest + monthlyInsurance,
        interestPart: interest,
        principalPart: 0,
        insurancePart: monthlyInsurance,
        remainingPrincipal: capital,
      });
    }
  }

  const capitalAtRepaymentStart = capital;
  const monthlyAnnuity = computeMonthlyAnnuity(capitalAtRepaymentStart, loan.annualRate, loan.repaymentMonths);
  let remaining = capitalAtRepaymentStart;

  // Phase 2: Amortissement
  for (let i = 1; i <= loan.repaymentMonths && remaining > 0.01; i++) {
    const interest = remaining * r;
    const principalPart = Math.min(remaining, Math.max(0, monthlyAnnuity - interest));
    remaining = Math.max(0, remaining - principalPart);
    totalInterest += interest;

    schedule.push({
      month: loan.deferralMonths + i,
      phase: 'remboursement',
      payment: principalPart + interest + monthlyInsurance,
      interestPart: interest,
      principalPart,
      insurancePart: monthlyInsurance,
      remainingPrincipal: remaining,
    });
  }

  const startParts = loan.startDate.split('-').map(Number);
  const startYear = startParts[0] || new Date().getFullYear();
  const startMonth = (startParts[1] || 1) - 1;
  const now = new Date();
  const elapsedMonths = Math.max(
    0,
    Math.min(schedule.length, (now.getFullYear() - startYear) * 12 + (now.getMonth() - startMonth))
  );

  let currentPhase: 'differe' | 'remboursement' | 'termine' = 'differe';
  if (elapsedMonths >= schedule.length) currentPhase = 'termine';
  else if (elapsedMonths >= loan.deferralMonths) currentPhase = 'remboursement';

  const currentRow = elapsedMonths > 0 ? schedule[elapsedMonths - 1] : null;
  const remainingPrincipalNow = currentRow ? currentRow.remainingPrincipal : loan.principal;

  const monthlyDuringDeferral =
    loan.deferralMonths > 0
      ? loan.deferralType === 'total'
        ? monthlyInsurance
        : loan.principal * r + monthlyInsurance
      : 0;
  const monthlyDuringRepayment = monthlyAnnuity + monthlyInsurance;
  const totalInsurance = schedule.length * monthlyInsurance;
  const postGradDebtRatio =
    loan.expectedFirstSalary > 0 ? (monthlyDuringRepayment / loan.expectedFirstSalary) * 100 : 0;

  return {
    monthlyDuringDeferral,
    monthlyDuringRepayment,
    capitalAtRepaymentStart,
    totalInterest,
    totalInsurance,
    totalCost: totalInterest + totalInsurance,
    totalRepaid: loan.principal + totalInterest + totalInsurance,
    postGradDebtRatio,
    currentPhase,
    elapsedMonths,
    remainingPrincipalNow,
    schedule,
  };
}
