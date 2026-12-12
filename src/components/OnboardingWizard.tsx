import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  GraduationCap,
  Home,
  Lock,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { BANK_CATALOG } from '../data/categories';
import { createDemoConfig } from '../data/demoData';
import {
  DEFAULT_MENU_ORDER,
  isEncryptedConfigText,
  parseConfigFile,
} from '../storage/configStorage';
import type {
  AccentPalette,
  AppConfig,
  CurrencyCode,
  HouseholdType,
  MainGoal,
  ProfileStatus,
  ThemeMode,
} from '../types/finance';
import { uid } from '../utils/formatters';

interface Props {
  initialConfig: AppConfig;
  onComplete: (config: AppConfig) => void;
}

const ACCENT_OPTIONS: { id: AccentPalette; label: string; color: string }[] = [
  { id: 'emerald', label: 'Émeraude', color: '#0D7C66' },
  { id: 'cobalt', label: 'Cobalt', color: '#1D5FD6' },
  { id: 'ocean', label: 'Océan', color: '#0E7490' },
  { id: 'copper', label: 'Cuivre', color: '#B8522A' },
  { id: 'amber', label: 'Ambre', color: '#B45309' },
  { id: 'slate', label: 'Ardoise', color: '#334155' },
];

export function OnboardingWizard({ initialConfig, onComplete }: Props) {
  const [step, setStep] = useState(1);
  const [firstName, setFirstName] = useState(initialConfig.profile.firstName || '');
  const [status, setStatus] = useState<ProfileStatus>(initialConfig.profile.status);
  const [ageGroup, setAgeGroup] = useState(initialConfig.profile.ageGroup);
  const [household, setHousehold] = useState<HouseholdType>(initialConfig.profile.household);
  const [currency, setCurrency] = useState<CurrencyCode>(initialConfig.profile.currency);

  const [monthlyIncome, setMonthlyIncome] = useState(initialConfig.profile.monthlyIncome);
  const [monthlyHousingCost, setMonthlyHousingCost] = useState(initialConfig.profile.monthlyHousingCost);
  const [mainGoal, setMainGoal] = useState<MainGoal>(initialConfig.profile.mainGoal);

  const [primaryBank, setPrimaryBank] = useState(initialConfig.profile.primaryBank || 'BoursoBank');
  const [initialCheckingBalance, setInitialCheckingBalance] = useState(1250);
  const [hasLivretA, setHasLivretA] = useState(true);
  const [livretABalance, setLivretABalance] = useState(3500);
  const [hasMortgage, setHasMortgage] = useState(false);
  const [mortgagePrincipal, setMortgagePrincipal] = useState(180000);
  const [hasStudentLoan, setHasStudentLoan] = useState(false);
  const [studentLoanPrincipal, setStudentLoanPrincipal] = useState(15000);

  const [theme, setTheme] = useState<ThemeMode>(initialConfig.preferences.theme);
  const [accent, setAccent] = useState<AccentPalette>(initialConfig.preferences.accent);

  const [importError, setImportError] = useState('');
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [decryptPassword, setDecryptPassword] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyPreviewTheme = (nextTheme: ThemeMode, nextAccent: AccentPalette) => {
    const resolved =
      nextTheme === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : nextTheme;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-accent', nextAccent);
  };

  const handleImportConfig = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    if (isEncryptedConfigText(raw)) {
      setPendingEncryptedRaw(raw);
      return;
    }
    try {
      const cfg = await parseConfigFile(raw);
      onComplete({ ...cfg, onboardingCompleted: true });
    } catch {
      setImportError('Fichier de configuration ClairSolde invalide.');
    }
  };

  const handleDecryptImport = async () => {
    if (!pendingEncryptedRaw) return;
    setImportError('');
    try {
      const cfg = await parseConfigFile(pendingEncryptedRaw, decryptPassword);
      onComplete({ ...cfg, onboardingCompleted: true });
    } catch {
      setImportError('Mot de passe incorrect pour ce fichier chiffré.');
    }
  };

  const handleFinish = () => {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const bankMeta = BANK_CATALOG.find((b) => b.name === primaryBank);
    const mainAccountId = uid('acc');

    // Adapt visible menus gently while keeping all requested menus accessible
    const visibleMenus = [...DEFAULT_MENU_ORDER];

    const finalConfig: AppConfig = {
      ...initialConfig,
      onboardingCompleted: true,
      exportedAt: now,
      profile: {
        firstName: firstName.trim() || 'Utilisateur',
        status,
        ageGroup,
        household,
        monthlyIncome: Number(monthlyIncome) || 0,
        monthlyHousingCost: Number(monthlyHousingCost) || 0,
        mainGoal,
        currency,
        primaryBank,
        hasLivretA,
        hasMortgage,
        hasStudentLoan,
        createdAt: now,
      },
      preferences: {
        ...initialConfig.preferences,
        theme,
        accent,
        visibleMenus,
        menuOrder: [...DEFAULT_MENU_ORDER],
      },
      accounts: [
        {
          id: mainAccountId,
          name: 'Compte Courant Principal',
          bankName: primaryBank,
          type: 'depot',
          ibanHint: 'FR76 •••• •••• ••••',
          initialBalance: Number(initialCheckingBalance) || 0,
          color: bankMeta?.color || '#0D7C66',
          createdAt: now,
        },
      ],
      livretA: {
        ...initialConfig.livretA,
        balance: hasLivretA ? Number(livretABalance) || 0 : 0,
        monthlyDeposit: status === 'etudiant' ? 80 : 250,
        lepEnabled: status === 'etudiant' || monthlyIncome <= 1850,
      },
      mortgages: hasMortgage
        ? [
            {
              id: uid('mort'),
              name: 'Crédit Immobilier Principal',
              bankName: primaryBank,
              principal: Number(mortgagePrincipal) || 180000,
              annualRate: 3.4,
              insuranceRate: 0.3,
              durationMonths: 240,
              startDate: today,
              propertyValue: Math.round((Number(mortgagePrincipal) || 180000) * 1.15),
              isSimulation: false,
              earlyRepayments: [],
            },
          ]
        : [],
      studentLoans: hasStudentLoan
        ? [
            {
              id: uid('stud'),
              name: 'Prêt Étudiant',
              bankName: primaryBank,
              principal: Number(studentLoanPrincipal) || 15000,
              annualRate: 1.5,
              insuranceRate: 0.18,
              deferralMonths: 24,
              deferralType: 'partiel',
              repaymentMonths: 60,
              startDate: today,
              expectedFirstSalary: 2300,
              monthlyScholarship: status === 'etudiant' ? 350 : 0,
              monthlyApl: status === 'etudiant' ? 200 : 0,
              monthlyJobIncome: status === 'etudiant' ? 450 : 0,
              monthlyFamilyHelp: 0,
              tuitionYearly: 500,
            },
          ]
        : [],
      budgets:
        status === 'etudiant'
          ? [
              { category: 'alimentation', monthlyLimit: 220 },
              { category: 'restaurants', monthlyLimit: 90 },
              { category: 'transports', monthlyLimit: 60 },
              { category: 'abonnements', monthlyLimit: 50 },
              { category: 'loisirs', monthlyLimit: 70 },
              { category: 'shopping', monthlyLimit: 80 },
            ]
          : [
              { category: 'alimentation', monthlyLimit: Math.round(monthlyIncome * 0.14) || 380 },
              { category: 'restaurants', monthlyLimit: Math.round(monthlyIncome * 0.06) || 160 },
              { category: 'transports', monthlyLimit: Math.round(monthlyIncome * 0.06) || 150 },
              { category: 'abonnements', monthlyLimit: 75 },
              { category: 'loisirs', monthlyLimit: Math.round(monthlyIncome * 0.06) || 150 },
              { category: 'shopping', monthlyLimit: Math.round(monthlyIncome * 0.06) || 150 },
            ],
    };

    onComplete(finalConfig);
  };

  return (
    <div className="onboarding-shell">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="brand-mark">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: 19 }}>Bienvenue sur ClairSolde</h1>
              <p className="text-muted" style={{ fontSize: 13 }}>
                Analyse bancaire 100 % locale · Aucune donnée transmise sur Internet
              </p>
            </div>
          </div>
          <span className="badge badge-accent">Étape {step} / 4</span>
        </div>

        <div className="onboarding-body">
          {/* Quick Transfer or Demo Bar on Step 1 */}
          {step === 1 && (
            <div
              style={{
                background: 'var(--bg-subtle)',
                borderRadius: 12,
                padding: '14px 16px',
                marginBottom: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13 }}>
                <strong>Déjà un fichier ClairSolde ou envie de tester ?</strong>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  Importez votre sauvegarde portable ou chargez un profil démo réaliste.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={handleImportConfig}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} /> Importer sauvegarde
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onComplete(createDemoConfig('salarie'))}
                >
                  <Sparkles size={14} /> Démo Salarié
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onComplete(createDemoConfig('etudiant'))}
                >
                  <GraduationCap size={14} /> Démo Étudiant
                </button>
              </div>
            </div>
          )}

          {pendingEncryptedRaw && (
            <div
              style={{
                background: 'var(--warning-soft)',
                borderRadius: 12,
                padding: 14,
                marginBottom: 18,
                display: 'flex',
                gap: 10,
                alignItems: 'center',
                flexWrap: 'wrap',
              }}
            >
              <Lock size={16} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>Sauvegarde chiffrée AES-256 :</span>
              <input
                type="password"
                className="input"
                style={{ maxWidth: 220 }}
                placeholder="Mot de passe de déchiffrement"
                value={decryptPassword}
                onChange={(e) => setDecryptPassword(e.target.value)}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleDecryptImport}>
                Déverrouiller
              </button>
            </div>
          )}

          {importError && (
            <div style={{ color: 'var(--negative)', fontSize: 13, marginBottom: 14, fontWeight: 600 }}>
              {importError}
            </div>
          )}

          {/* STEP 1: Profil */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <h2 style={{ fontSize: 17 }}>Faisons connaissance</h2>
                <p className="text-muted" style={{ fontSize: 13.5, marginTop: 3 }}>
                  ClairSolde adapte ses indicateurs, plafonds et conseils à votre situation personnelle.
                </p>
              </div>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label htmlFor="onb-name">Votre prénom ou pseudo</label>
                  <input
                    id="onb-name"
                    className="input"
                    placeholder="Ex. Paul, Camille..."
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="onb-currency">Devise principale</label>
                  <select
                    id="onb-currency"
                    className="select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  >
                    <option value="EUR">Euro (€)</option>
                    <option value="CHF">Franc suisse (CHF)</option>
                    <option value="USD">Dollar ($)</option>
                    <option value="GBP">Livre sterling (£)</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Votre statut actuel</label>
                <div className="choice-grid">
                  {(
                    [
                      ['etudiant', 'Étudiant(e)', 'Bourses, APL, prêt étudiant'],
                      ['salarie', 'Salarié(e)', 'Budget & épargne mensuelle'],
                      ['cadre', 'Cadre', 'Patrimoine & immobilier'],
                      ['independant', 'Indépendant', 'Revenus variables & trésorerie'],
                      ['fonctionnaire', 'Fonctionnaire', 'Stabilité & épargne'],
                      ['retraite', 'Retraité(e)', 'Pensions & rendement sécurisé'],
                    ] as const
                  ).map(([val, title, desc]) => (
                    <button
                      key={val}
                      type="button"
                      className={`choice-card ${status === val ? 'selected' : ''}`}
                      onClick={() => {
                        setStatus(val);
                        if (val === 'etudiant') {
                          setAgeGroup('18-25');
                          setMonthlyIncome(1100);
                          setMonthlyHousingCost(450);
                          setHasStudentLoan(true);
                          setMainGoal('rembourser_etudiant');
                        }
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{title}</strong>
                      <span className="text-muted" style={{ fontSize: 11.5 }}>{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label htmlFor="onb-age">Tranche d’âge</label>
                  <select
                    id="onb-age"
                    className="select"
                    value={ageGroup}
                    onChange={(e) => setAgeGroup(e.target.value as AppConfig['profile']['ageGroup'])}
                  >
                    <option value="18-25">18 – 25 ans</option>
                    <option value="26-35">26 – 35 ans</option>
                    <option value="36-50">36 – 50 ans</option>
                    <option value="51-65">51 – 65 ans</option>
                    <option value="65+">65 ans et plus</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="onb-house">Situation du foyer</label>
                  <select
                    id="onb-house"
                    className="select"
                    value={household}
                    onChange={(e) => setHousehold(e.target.value as HouseholdType)}
                  >
                    <option value="celibataire">Personne seule</option>
                    <option value="couple">En couple</option>
                    <option value="famille">Famille avec enfant(s)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Revenus & Objectif */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <h2 style={{ fontSize: 17 }}>Votre équilibre financier</h2>
                <p className="text-muted" style={{ fontSize: 13.5, marginTop: 3 }}>
                  Ces repères servent à calibrer votre capacité d’emprunt (35 % HCSF) et vos budgets cibles.
                </p>
              </div>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label htmlFor="onb-income">Revenus mensuels nets estimés ({currency})</label>
                  <input
                    id="onb-income"
                    type="number"
                    min={0}
                    step={50}
                    className="input mono"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="onb-housing">Loyer ou charge logement / mois ({currency})</label>
                  <input
                    id="onb-housing"
                    type="number"
                    min={0}
                    step={25}
                    className="input mono"
                    value={monthlyHousingCost}
                    onChange={(e) => setMonthlyHousingCost(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="field">
                <label>Votre objectif financier prioritaire</label>
                <div className="choice-grid">
                  {(
                    [
                      ['epargne_precaution', 'Épargne de précaution', 'Remplir son Livret A en sécurité'],
                      ['achat_immo', 'Achat immobilier', 'Préparer apport & capacité'],
                      ['rembourser_etudiant', 'Maîtriser un prêt étudiant', 'Anticiper la fin du différé'],
                      ['reduire_depenses', 'Réduire les dépenses', 'Chasser abonnements & frais'],
                      ['investir', 'Développer mon patrimoine', 'Optimiser taux d’épargne'],
                    ] as const
                  ).map(([val, title, desc]) => (
                    <button
                      key={val}
                      type="button"
                      className={`choice-card ${mainGoal === val ? 'selected' : ''}`}
                      onClick={() => setMainGoal(val)}
                    >
                      <strong style={{ fontSize: 13.5 }}>{title}</strong>
                      <span className="text-muted" style={{ fontSize: 11.5 }}>{desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Produits bancaires */}
          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <h2 style={{ fontSize: 17 }}>Vos comptes & produits bancaires</h2>
                <p className="text-muted" style={{ fontSize: 13.5, marginTop: 3 }}>
                  Compatible avec toutes les banques. Vous pourrez ajouter d’autres comptes à tout moment.
                </p>
              </div>

              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label htmlFor="onb-bank">Banque principale</label>
                  <select
                    id="onb-bank"
                    className="select"
                    value={primaryBank}
                    onChange={(e) => setPrimaryBank(e.target.value)}
                  >
                    {BANK_CATALOG.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="onb-balance">Solde actuel du compte de dépôts ({currency})</label>
                  <input
                    id="onb-balance"
                    type="number"
                    className="input mono"
                    value={initialCheckingBalance}
                    onChange={(e) => setInitialCheckingBalance(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className={`choice-card ${hasLivretA ? 'selected' : ''}`} onClick={() => setHasLivretA(!hasLivretA)}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                      <PiggyBank size={16} /> Je détiens un Livret A
                    </span>
                    <input type="checkbox" checked={hasLivretA} readOnly />
                  </div>
                  {hasLivretA && (
                    <div style={{ marginTop: 10, maxWidth: 260 }} onClick={(e) => e.stopPropagation()}>
                      <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Solde actuel du Livret A ({currency})</label>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        className="input mono"
                        value={livretABalance}
                        onChange={(e) => setLivretABalance(Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>

                <div className={`choice-card ${hasMortgage ? 'selected' : ''}`} onClick={() => setHasMortgage(!hasMortgage)}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                      <Home size={16} /> J’ai un Crédit Immobilier en cours
                    </span>
                    <input type="checkbox" checked={hasMortgage} readOnly />
                  </div>
                  {hasMortgage && (
                    <div style={{ marginTop: 10, maxWidth: 260 }} onClick={(e) => e.stopPropagation()}>
                      <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Montant emprunté ({currency})</label>
                      <input
                        type="number"
                        min={10000}
                        step={5000}
                        className="input mono"
                        value={mortgagePrincipal}
                        onChange={(e) => setMortgagePrincipal(Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>

                <div className={`choice-card ${hasStudentLoan ? 'selected' : ''}`} onClick={() => setHasStudentLoan(!hasStudentLoan)}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                      <Briefcase size={16} /> J’ai un Prêt Étudiant
                    </span>
                    <input type="checkbox" checked={hasStudentLoan} readOnly />
                  </div>
                  {hasStudentLoan && (
                    <div style={{ marginTop: 10, maxWidth: 260 }} onClick={(e) => e.stopPropagation()}>
                      <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Montant emprunté ({currency})</label>
                      <input
                        type="number"
                        min={1000}
                        step={1000}
                        className="input mono"
                        value={studentLoanPrincipal}
                        onChange={(e) => setStudentLoanPrincipal(Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Personnalisation & Souveraineté */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <h2 style={{ fontSize: 17 }}>Personnalisez votre espace</h2>
                <p className="text-muted" style={{ fontSize: 13.5, marginTop: 3 }}>
                  Choisissez l’apparence de votre interface. Tout reste modifiable dans Personnalisation.
                </p>
              </div>

              <div className="field">
                <label>Mode d’affichage</label>
                <div className="choice-grid">
                  {(
                    [
                      ['light', 'Clair', 'Lumineux et épuré'],
                      ['dark', 'Sombre', 'Confort visuel nocturne'],
                      ['system', 'Système', 'Suit votre appareil'],
                    ] as const
                  ).map(([val, title, desc]) => (
                    <button
                      key={val}
                      type="button"
                      className={`choice-card ${theme === val ? 'selected' : ''}`}
                      onClick={() => {
                        setTheme(val);
                        applyPreviewTheme(val, accent);
                      }}
                    >
                      <strong>{title}</strong>
                      <span className="text-muted" style={{ fontSize: 12 }}>{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Couleur d’accentuation</label>
                <div className="swatch-row">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`swatch-btn ${accent === opt.id ? 'selected' : ''}`}
                      onClick={() => {
                        setAccent(opt.id);
                        applyPreviewTheme(theme, opt.id);
                      }}
                    >
                      <span className="swatch-circle" style={{ background: opt.color }} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  background: 'var(--positive-soft)',
                  color: 'var(--positive)',
                  borderRadius: 12,
                  padding: '14px 16px',
                  fontSize: 13,
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                }}
              >
                <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Garantie 100 % locale et portable</strong>
                  <div style={{ opacity: 0.92, marginTop: 2 }}>
                    Vos relevés PDF, images OCR et paramètres sont traités uniquement sur votre machine.
                    Vous pouvez exporter votre fichier de configuration (.clairsolde.json ou chiffré AES-256)
                    pour le transférer librement sur un autre ordinateur ou téléphone.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="onboarding-footer">
          {step > 1 ? (
            <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={15} /> Retour
            </button>
          ) : (
            <span className="text-muted" style={{ fontSize: 12 }}>
              Zéro compte cloud · Zéro télémétrie
            </span>
          )}

          {step < 4 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Continuer <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleFinish}>
              <Check size={15} /> Lancer ClairSolde
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
