import {
  ArrowDown,
  ArrowUp,
  Download,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ALL_MENUS, CATEGORIES, CATEGORY_LIST } from '../data/categories';
import { categorizeLabel } from '../engine/categorizer';
import {
  clearLocalConfig,
  createEmptyConfig,
  isEncryptedConfigText,
  mergeConfigs,
  parseConfigFile,
  serializeConfigFile,
} from '../storage/configStorage';
import type {
  AccentPalette,
  AppConfig,
  CategoryId,
  CurrencyCode,
  DensityMode,
  MainGoal,
  MenuId,
  ProfileStatus,
  ThemeMode,
} from '../types/finance';
import { downloadBlob, uid } from '../utils/formatters';

interface Props {
  config: AppConfig;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
  onReplaceConfig: (next: AppConfig) => void;
  onNotify: (msg: string) => void;
}

const ACCENTS: { id: AccentPalette; label: string; color: string }[] = [
  { id: 'emerald', label: 'Émeraude', color: '#0D7C66' },
  { id: 'cobalt', label: 'Cobalt', color: '#1D5FD6' },
  { id: 'ocean', label: 'Océan', color: '#0E7490' },
  { id: 'copper', label: 'Cuivre', color: '#B8522A' },
  { id: 'amber', label: 'Ambre', color: '#B45309' },
  { id: 'slate', label: 'Ardoise', color: '#334155' },
];

export function ParametresView({ config, onUpdateConfig, onReplaceConfig, onNotify }: Props) {
  const [exportPassword, setExportPassword] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [pendingRaw, setPendingRaw] = useState<string | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [importError, setImportError] = useState('');

  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleCat, setNewRuleCat] = useState<CategoryId>('alimentation');
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportPortable = async () => {
    const { content, extension } = await serializeConfigFile(config, exportPassword);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `ClairSolde_Sauvegarde_${stamp}${extension}`);
    onNotify(
      exportPassword
        ? 'Fichier de configuration chiffré AES-256 exporté.'
        : 'Fichier de configuration portable (.clairsolde.json) exporté.'
    );
  };

  const applyImportedConfig = (incoming: AppConfig) => {
    if (importMode === 'merge') {
      const merged = mergeConfigs(config, incoming);
      onReplaceConfig(merged);
      onNotify('Sauvegarde fusionnée avec succès (sans doublons).');
    } else {
      onReplaceConfig({ ...incoming, onboardingCompleted: true });
      onNotify('Configuration importée et restaurée avec succès.');
    }
    setPendingRaw(null);
    setImportPassword('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    if (isEncryptedConfigText(raw)) {
      setPendingRaw(raw);
      return;
    }
    try {
      const parsed = await parseConfigFile(raw);
      applyImportedConfig(parsed);
    } catch {
      setImportError('Fichier non reconnu. Sélectionnez un export .clairsolde.json valide.');
    }
  };

  const handleDecryptAndImport = async () => {
    if (!pendingRaw) return;
    setImportError('');
    try {
      const parsed = await parseConfigFile(pendingRaw, importPassword);
      applyImportedConfig(parsed);
    } catch {
      setImportError('Mot de passe incorrect.');
    }
  };

  const toggleMenuVisibility = (menuId: MenuId) => {
    if (menuId === 'synthese' || menuId === 'parametres') return;
    onUpdateConfig((prev) => {
      const visible = prev.preferences.visibleMenus.includes(menuId)
        ? prev.preferences.visibleMenus.filter((m) => m !== menuId)
        : [...prev.preferences.visibleMenus, menuId];
      return { ...prev, preferences: { ...prev.preferences, visibleMenus: visible } };
    });
  };

  const moveMenu = (index: number, delta: -1 | 1) => {
    onUpdateConfig((prev) => {
      const order = [...prev.preferences.menuOrder];
      const target = index + delta;
      if (target < 0 || target >= order.length) return prev;
      [order[index], order[target]] = [order[target], order[index]];
      return { ...prev, preferences: { ...prev.preferences, menuOrder: order } };
    });
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleKeyword.trim()) return;
    const nextRules = [
      ...config.categoryRules,
      { id: uid('rule'), keyword: newRuleKeyword.trim(), category: newRuleCat },
    ];
    onUpdateConfig((prev) => ({ ...prev, categoryRules: nextRules }));
    setNewRuleKeyword('');
    onNotify('Règle de catégorisation ajoutée.');
  };

  const handleRecategorizeAll = () => {
    onUpdateConfig((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => ({
        ...t,
        category: categorizeLabel(t.label, t.amount, prev.categoryRules),
      })),
    }));
    onNotify('Toutes les transactions ont été recatégorisées selon vos règles.');
  };

  const handleResetAll = async () => {
    await clearLocalConfig();
    onReplaceConfig(createEmptyConfig());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* PORTABLE CONFIG TRANSFER SECTION */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} style={{ color: 'var(--accent)' }} />
              Fichier de configuration portable (Transfert d’appareil à appareil)
            </h2>
            <p className="card-subtitle">
              Toutes vos données ({config.accounts.length} comptes, {config.transactions.length} opérations, livrets, crédits et thème) tiennent dans un seul fichier local.
            </p>
          </div>
          <span className="badge badge-positive">100 % Hors-ligne</span>
        </div>

        <div className="grid-2" style={{ marginBottom: 0 }}>
          {/* Export box */}
          <div style={{ padding: 16, borderRadius: 12, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ fontSize: 15 }}>Exporter vers un autre appareil</h3>
            <p className="text-muted" style={{ fontSize: 13 }}>
              Laissez le mot de passe vide pour un fichier JSON clair, ou saisissez un mot de passe pour chiffrer la sauvegarde en <strong>AES-256-GCM</strong>.
            </p>
            <div className="field">
              <label htmlFor="export-pwd">Mot de passe de chiffrement (optionnel)</label>
              <input
                id="export-pwd"
                type="password"
                className="input"
                placeholder="Vide = JSON clair · Rempli = Chiffré AES-256"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
              />
            </div>
            <button id="btn-export-config" type="button" className="btn btn-primary" onClick={handleExportPortable}>
              {exportPassword ? <Lock size={15} /> : <Download size={15} />}
              {exportPassword ? 'Exporter fichier chiffré (.enc.json)' : 'Exporter configuration (.clairsolde.json)'}
            </button>
          </div>

          {/* Import box */}
          <div style={{ padding: 16, borderRadius: 12, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 style={{ fontSize: 15 }}>Importer depuis un autre appareil</h3>
            <p className="text-muted" style={{ fontSize: 13 }}>
              Restaurez intégralement votre configuration ou fusionnez les nouvelles opérations sans doublons.
            </p>
            <div className="field">
              <label>Mode d’importation</label>
              <select
                className="select"
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'replace' | 'merge')}
              >
                <option value="replace">Remplacer toute la configuration actuelle</option>
                <option value="merge">Fusionner (conserver + ajouter sans doublons)</option>
              </select>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} /> Choisir un fichier .clairsolde.json
            </button>

            {pendingRaw && (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="password"
                  className="input"
                  placeholder="Mot de passe du fichier chiffré"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={handleDecryptAndImport}>
                  Déchiffrer
                </button>
              </div>
            )}
            {importError && <span className="text-negative" style={{ fontSize: 12.5, fontWeight: 600 }}>{importError}</span>}
          </div>
        </div>
      </div>

      {/* APPEARANCE & MENU CUSTOMIZATION */}
      <div className="grid-2" style={{ marginBottom: 0 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={17} /> Apparence & Confort
          </h3>

          <div className="field">
            <label>Thème</label>
            <div className="tabs" style={{ width: 'fit-content' }}>
              {(
                [
                  ['light', 'Clair'],
                  ['dark', 'Sombre'],
                  ['system', 'Système'],
                ] as [ThemeMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  className={`tab-btn ${config.preferences.theme === m ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, theme: m },
                    }))
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Couleur d’accentuation</label>
            <div className="swatch-row">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`swatch-btn ${config.preferences.accent === a.id ? 'selected' : ''}`}
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, accent: a.id },
                    }))
                  }
                >
                  <span className="swatch-circle" style={{ background: a.color }} />
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Densité d’affichage</label>
            <div className="tabs" style={{ width: 'fit-content' }}>
              {(
                [
                  ['compact', 'Compact'],
                  ['comfortable', 'Confort'],
                  ['spacious', 'Spacieux'],
                ] as [DensityMode, string][]
              ).map(([d, label]) => (
                <button
                  key={d}
                  type="button"
                  className={`tab-btn ${config.preferences.density === d ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      preferences: { ...prev.preferences, density: d },
                    }))
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13.5 }}>
            <input
              type="checkbox"
              checked={config.preferences.showDecimals}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  preferences: { ...prev.preferences, showDecimals: e.target.checked },
                }))
              }
            />
            Afficher les centimes sur les montants (ex. 1 240,50 €)
          </label>
        </div>

        {/* Sidebar Menu Order & Visibility */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={17} /> Menus de la barre latérale
          </h3>
          <p className="text-muted" style={{ fontSize: 13 }}>
            Affichez, masquez ou réordonnez les modules selon vos produits bancaires.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {config.preferences.menuOrder.map((menuId, idx) => {
              const meta = ALL_MENUS.find((m) => m.id === menuId);
              if (!meta) return null;
              const locked = menuId === 'synthese' || menuId === 'parametres';
              const isVisible = config.preferences.visibleMenus.includes(menuId) || locked;
              return (
                <div
                  key={menuId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: locked ? 'default' : 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={isVisible}
                      disabled={locked}
                      onChange={() => toggleMenuVisibility(menuId)}
                    />
                    <span style={{ fontWeight: 600, fontSize: 13.5 }}>{meta.label}</span>
                  </label>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 26, height: 26 }}
                      disabled={idx === 0}
                      onClick={() => moveMenu(idx, -1)}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 26, height: 26 }}
                      disabled={idx === config.preferences.menuOrder.length - 1}
                      onClick={() => moveMenu(idx, 1)}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PROFILE & CUSTOM RULES */}
      <div className="grid-2" style={{ marginBottom: 0 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={17} /> Mon profil utilisateur
          </h3>
          <div className="grid-2" style={{ marginBottom: 0 }}>
            <div className="field">
              <label>Prénom</label>
              <input
                className="input"
                value={config.profile.firstName}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, firstName: e.target.value },
                  }))
                }
              />
            </div>
            <div className="field">
              <label>Statut</label>
              <select
                className="select"
                value={config.profile.status}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, status: e.target.value as ProfileStatus },
                  }))
                }
              >
                <option value="etudiant">Étudiant</option>
                <option value="salarie">Salarié</option>
                <option value="cadre">Cadre</option>
                <option value="independant">Indépendant</option>
                <option value="fonctionnaire">Fonctionnaire</option>
                <option value="retraite">Retraité</option>
                <option value="autre">Autre</option>
              </select>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 0 }}>
            <div className="field">
              <label>Revenu mensuel net</label>
              <input
                type="number"
                step={50}
                className="input mono"
                value={config.profile.monthlyIncome}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, monthlyIncome: Number(e.target.value) },
                  }))
                }
              />
            </div>
            <div className="field">
              <label>Devise</label>
              <select
                className="select"
                value={config.profile.currency}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, currency: e.target.value as CurrencyCode },
                  }))
                }
              >
                <option value="EUR">Euro (€)</option>
                <option value="CHF">CHF</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>Objectif principal</label>
            <select
              className="select"
              value={config.profile.mainGoal}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, mainGoal: e.target.value as MainGoal },
                }))
              }
            >
              <option value="epargne_precaution">Épargne de précaution</option>
              <option value="achat_immo">Achat immobilier</option>
              <option value="rembourser_etudiant">Maîtriser prêt étudiant</option>
              <option value="reduire_depenses">Réduire les dépenses</option>
              <option value="investir">Développer mon patrimoine</option>
            </select>
          </div>
        </div>

        {/* Auto-categorization Rules */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 className="card-title">Règles de catégorisation automatique</h3>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleRecategorizeAll}>
              <RefreshCw size={13} /> Réappliquer
            </button>
          </div>

          <form onSubmit={handleAddRule} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ flex: '1 1 140px' }}
              placeholder="Mot-clé (ex. BOULANGERIE)"
              value={newRuleKeyword}
              onChange={(e) => setNewRuleKeyword(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 165 }}
              value={newRuleCat}
              onChange={(e) => setNewRuleCat(e.target.value as CategoryId)}
            >
              {CATEGORY_LIST.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={14} /> Ajouter
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
            {config.categoryRules.map((rule) => (
              <div
                key={rule.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 11px',
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  fontSize: 13,
                }}
              >
                <span>
                  Si contient <strong className="mono">"{rule.keyword}"</strong> →{' '}
                  <span className="badge">{CATEGORIES[rule.category]?.label}</span>
                </span>
                <button
                  type="button"
                  className="btn-icon"
                  style={{ width: 26, height: 26 }}
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      categoryRules: prev.categoryRules.filter((r) => r.id !== rule.id),
                    }))
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Danger zone */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3 className="card-title">Réinitialisation locale</h3>
          <p className="text-muted" style={{ fontSize: 13 }}>
            Efface toutes les données stockées sur ce navigateur et relance l’assistant de profil initial.
          </p>
        </div>
        {!confirmReset ? (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmReset(true)}>
            <Trash2 size={14} /> Réinitialiser l’application
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmReset(false)}>
              Annuler
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleResetAll}>
              Confirmer l’effacement
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
