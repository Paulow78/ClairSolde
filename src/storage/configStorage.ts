import type { AppConfig, MenuId } from '../types/finance';

const LOCAL_STORAGE_KEY = 'clairsolde_config_v1';
const IDB_NAME = 'ClairSoldeDB';
const IDB_STORE = 'configStore';
const IDB_KEY = 'active_config';

export const DEFAULT_MENU_ORDER: MenuId[] = [
  'synthese',
  'import',
  'comptes',
  'livret-a',
  'credit-immo',
  'etudiant',
  'conseils',
  'parametres',
];

export function createEmptyConfig(): AppConfig {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    appName: 'ClairSolde',
    exportedAt: now,
    onboardingCompleted: false,
    profile: {
      firstName: '',
      status: 'salarie',
      ageGroup: '26-35',
      household: 'celibataire',
      monthlyIncome: 2500,
      monthlyHousingCost: 800,
      mainGoal: 'epargne_precaution',
      currency: 'EUR',
      primaryBank: 'BoursoBank',
      hasLivretA: true,
      hasMortgage: false,
      hasStudentLoan: false,
      createdAt: now,
    },
    preferences: {
      theme: 'light',
      accent: 'emerald',
      density: 'comfortable',
      privacyMode: false,
      showDecimals: true,
      visibleMenus: [...DEFAULT_MENU_ORDER],
      menuOrder: [...DEFAULT_MENU_ORDER],
    },
    accounts: [],
    transactions: [],
    importBatches: [],
    livretA: {
      balance: 0,
      rate: 2.4,
      ceiling: 22950,
      monthlyDeposit: 200,
      interestYearToDate: 0,
      movements: [],
      lddsBalance: 0,
      lddsRate: 2.4,
      lepEnabled: false,
      lepBalance: 0,
      lepRate: 3.5,
    },
    mortgages: [],
    studentLoans: [],
    budgets: [
      { category: 'alimentation', monthlyLimit: 400 },
      { category: 'restaurants', monthlyLimit: 180 },
      { category: 'transports', monthlyLimit: 120 },
      { category: 'loisirs', monthlyLimit: 150 },
      { category: 'shopping', monthlyLimit: 150 },
      { category: 'abonnements', monthlyLimit: 70 },
    ],
    categoryRules: [],
  };
}

// ---------------- IndexedDB + localStorage persistence ----------------

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveConfigLocally(config: AppConfig): Promise<void> {
  const payload: AppConfig = { ...config, exportedAt: new Date().toISOString() };
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota exceeded on localStorage for huge histories; IndexedDB handles large storage seamlessly
  }
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback to localStorage only
  }
}

export async function loadConfigLocally(): Promise<AppConfig | null> {
  try {
    const db = await openIdb();
    const idbData = await new Promise<AppConfig | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result as AppConfig | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (idbData && validateConfigShape(idbData)) {
      return migrateConfig(idbData);
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (validateConfigShape(parsed)) {
      return migrateConfig(parsed);
    }
  } catch {
    return null;
  }
  return null;
}

export async function clearLocalConfig(): Promise<void> {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

// ---------------- Schema validation & migration ----------------

export function validateConfigShape(obj: unknown): obj is AppConfig {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<AppConfig>;
  return (
    candidate.appName === 'ClairSolde' &&
    typeof candidate.schemaVersion === 'number' &&
    typeof candidate.profile === 'object' &&
    Array.isArray(candidate.accounts) &&
    Array.isArray(candidate.transactions)
  );
}

export function migrateConfig(input: AppConfig): AppConfig {
  const base = createEmptyConfig();
  return {
    ...base,
    ...input,
    profile: { ...base.profile, ...input.profile },
    preferences: {
      ...base.preferences,
      ...input.preferences,
      visibleMenus:
        input.preferences?.visibleMenus?.length > 0
          ? input.preferences.visibleMenus
          : [...DEFAULT_MENU_ORDER],
      menuOrder:
        input.preferences?.menuOrder?.length > 0
          ? input.preferences.menuOrder
          : [...DEFAULT_MENU_ORDER],
    },
    livretA: { ...base.livretA, ...input.livretA },
    accounts: input.accounts ?? [],
    transactions: input.transactions ?? [],
    importBatches: input.importBatches ?? [],
    mortgages: input.mortgages ?? [],
    studentLoans: input.studentLoans ?? [],
    budgets: input.budgets ?? base.budgets,
    categoryRules: input.categoryRules ?? [],
  };
}

// ---------------- Portable File Export & AES-256-GCM Encryption ----------------

interface EncryptedEnvelope {
  appName: 'ClairSolde';
  encrypted: true;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function serializeConfigFile(config: AppConfig, password?: string): Promise<{ content: string; extension: string }> {
  const payload: AppConfig = {
    ...config,
    exportedAt: new Date().toISOString(),
  };
  const plainJson = JSON.stringify(payload, null, 2);

  if (!password || password.trim().length === 0) {
    return { content: plainJson, extension: '.clairsolde.json' };
  }

  const iterations = 200_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, iterations);
  const encoded = new TextEncoder().encode(plainJson);
  const encryptedBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const envelope: EncryptedEnvelope = {
    appName: 'ClairSolde',
    encrypted: true,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuf)),
    exportedAt: payload.exportedAt,
  };

  return {
    content: JSON.stringify(envelope, null, 2),
    extension: '.clairsolde.enc.json',
  };
}

export function isEncryptedConfigText(rawText: string): boolean {
  try {
    const parsed = JSON.parse(rawText);
    return parsed?.appName === 'ClairSolde' && parsed?.encrypted === true;
  } catch {
    return false;
  }
}

export async function parseConfigFile(rawText: string, password?: string): Promise<AppConfig> {
  const parsed = JSON.parse(rawText);
  if (parsed?.appName === 'ClairSolde' && parsed?.encrypted === true) {
    if (!password) {
      throw new Error('PASSWORD_REQUIRED');
    }
    const env = parsed as EncryptedEnvelope;
    try {
      const salt = base64ToBytes(env.salt);
      const iv = base64ToBytes(env.iv);
      const ciphertext = base64ToBytes(env.ciphertext);
      const key = await deriveAesKey(password, salt, env.iterations || 200_000);
      const plainBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        ciphertext as BufferSource
      );
      const plainStr = new TextDecoder().decode(plainBuf);
      const config = JSON.parse(plainStr);
      if (!validateConfigShape(config)) {
        throw new Error('INVALID_CONFIG');
      }
      return migrateConfig(config);
    } catch {
      throw new Error('INVALID_PASSWORD');
    }
  }

  if (!validateConfigShape(parsed)) {
    throw new Error('INVALID_CONFIG');
  }
  return migrateConfig(parsed);
}

export function mergeConfigs(current: AppConfig, incoming: AppConfig): AppConfig {
  const existingAccountIds = new Set(current.accounts.map((a) => a.id));
  const mergedAccounts = [
    ...current.accounts,
    ...incoming.accounts.filter((a) => !existingAccountIds.has(a.id)),
  ];

  const existingFingerprints = new Set(current.transactions.map((t) => `${t.accountId}|${t.fingerprint}`));
  const mergedTransactions = [
    ...current.transactions,
    ...incoming.transactions.filter((t) => !existingFingerprints.has(`${t.accountId}|${t.fingerprint}`)),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const existingBatchIds = new Set(current.importBatches.map((b) => b.id));
  const mergedBatches = [
    ...current.importBatches,
    ...incoming.importBatches.filter((b) => !existingBatchIds.has(b.id)),
  ];

  const existingMortgageIds = new Set(current.mortgages.map((m) => m.id));
  const mergedMortgages = [
    ...current.mortgages,
    ...incoming.mortgages.filter((m) => !existingMortgageIds.has(m.id)),
  ];

  const existingStudentIds = new Set(current.studentLoans.map((s) => s.id));
  const mergedStudentLoans = [
    ...current.studentLoans,
    ...incoming.studentLoans.filter((s) => !existingStudentIds.has(s.id)),
  ];

  const existingRuleKeywords = new Set(current.categoryRules.map((r) => r.keyword.toLowerCase()));
  const mergedRules = [
    ...current.categoryRules,
    ...incoming.categoryRules.filter((r) => !existingRuleKeywords.has(r.keyword.toLowerCase())),
  ];

  return {
    ...current,
    accounts: mergedAccounts,
    transactions: mergedTransactions,
    importBatches: mergedBatches,
    mortgages: mergedMortgages,
    studentLoans: mergedStudentLoans,
    categoryRules: mergedRules,
  };
}
