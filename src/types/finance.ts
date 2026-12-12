export type MenuId =
  | 'synthese'
  | 'import'
  | 'comptes'
  | 'livret-a'
  | 'credit-immo'
  | 'etudiant'
  | 'conseils'
  | 'parametres';

export type ProfileStatus =
  | 'etudiant'
  | 'salarie'
  | 'cadre'
  | 'independant'
  | 'fonctionnaire'
  | 'retraite'
  | 'autre';

export type HouseholdType = 'celibataire' | 'couple' | 'famille';

export type MainGoal =
  | 'epargne_precaution'
  | 'achat_immo'
  | 'rembourser_etudiant'
  | 'reduire_depenses'
  | 'investir';

export type CurrencyCode = 'EUR' | 'CHF' | 'USD' | 'GBP';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentPalette = 'emerald' | 'cobalt' | 'copper' | 'slate' | 'ocean' | 'amber';

export type DensityMode = 'compact' | 'comfortable' | 'spacious';

export type CategoryId =
  | 'alimentation'
  | 'logement'
  | 'transports'
  | 'sante'
  | 'loisirs'
  | 'restaurants'
  | 'abonnements'
  | 'shopping'
  | 'energie_telecom'
  | 'impots'
  | 'revenus'
  | 'epargne'
  | 'credit'
  | 'frais_bancaires'
  | 'education'
  | 'divers';

export interface UserProfile {
  firstName: string;
  status: ProfileStatus;
  ageGroup: '18-25' | '26-35' | '36-50' | '51-65' | '65+';
  household: HouseholdType;
  monthlyIncome: number;
  monthlyHousingCost: number;
  mainGoal: MainGoal;
  currency: CurrencyCode;
  primaryBank: string;
  hasLivretA: boolean;
  hasMortgage: boolean;
  hasStudentLoan: boolean;
  createdAt: string;
}

export interface AppPreferences {
  theme: ThemeMode;
  accent: AccentPalette;
  density: DensityMode;
  privacyMode: boolean;
  showDecimals: boolean;
  visibleMenus: MenuId[];
  menuOrder: MenuId[];
}

export interface BankAccount {
  id: string;
  name: string;
  bankName: string;
  type: 'depot' | 'livret_a' | 'ldds' | 'lep' | 'autre';
  ibanHint: string;
  initialBalance: number;
  color: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  date: string; // YYYY-MM-DD
  label: string;
  rawLabel: string;
  amount: number; // negative = debit, positive = credit
  category: CategoryId;
  note?: string;
  bankName?: string;
  importBatchId?: string;
  fingerprint: string;
}

export interface ImportBatch {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'image' | 'csv';
  bankDetected: string;
  importedAt: string;
  transactionCount: number;
  accountId: string;
  totalCredits: number;
  totalDebits: number;
}

export interface LivretMovement {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // positive = versement, negative = retrait
  label: string;
  livret: 'livret_a' | 'ldds' | 'lep';
}

export interface LivretAConfig {
  balance: number;
  rate: number; // % annual, e.g. 2.4
  ceiling: number; // 22950 €
  monthlyDeposit: number;
  interestYearToDate: number;
  movements: LivretMovement[];
  lddsBalance: number;
  lddsRate: number;
  lepEnabled: boolean;
  lepBalance: number;
  lepRate: number;
}

export interface EarlyRepayment {
  id: string;
  monthIndex: number; // 1-indexed month
  amount: number;
}

export interface MortgageLoan {
  id: string;
  name: string;
  bankName: string;
  principal: number;
  annualRate: number; // %
  insuranceRate: number; // % of initial capital per year
  durationMonths: number;
  startDate: string; // YYYY-MM-DD
  propertyValue: number;
  isSimulation?: boolean;
  earlyRepayments: EarlyRepayment[];
}

export interface StudentLoan {
  id: string;
  name: string;
  bankName: string;
  principal: number;
  annualRate: number; // %
  insuranceRate: number; // %
  deferralMonths: number;
  deferralType: 'partiel' | 'total';
  repaymentMonths: number;
  startDate: string; // YYYY-MM-DD
  expectedFirstSalary: number;
  monthlyScholarship: number; // Bourse CROUS
  monthlyApl: number; // APL / ALS
  monthlyJobIncome: number; // Job étudiant / alternance
  monthlyFamilyHelp: number;
  tuitionYearly: number;
}

export interface BudgetTarget {
  category: CategoryId;
  monthlyLimit: number;
}

export interface CategoryRule {
  id: string;
  keyword: string;
  category: CategoryId;
}

export interface AppConfig {
  schemaVersion: number;
  appName: 'ClairSolde';
  exportedAt: string;
  onboardingCompleted: boolean;
  profile: UserProfile;
  preferences: AppPreferences;
  accounts: BankAccount[];
  transactions: Transaction[];
  importBatches: ImportBatch[];
  livretA: LivretAConfig;
  mortgages: MortgageLoan[];
  studentLoans: StudentLoan[];
  budgets: BudgetTarget[];
  categoryRules: CategoryRule[];
}

export interface ParsedStatementResult {
  fileName: string;
  fileType: 'pdf' | 'image' | 'csv';
  bankDetected: string;
  ibanDetected?: string;
  periodLabel?: string;
  openingBalance?: number;
  closingBalance?: number;
  rawText: string;
  confidence: number; // 0 to 100
  transactions: Omit<Transaction, 'id' | 'accountId' | 'importBatchId'>[];
  warnings: string[];
}
