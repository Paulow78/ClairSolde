import { CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { OnboardingWizard } from './components/OnboardingWizard';
import {
  createEmptyConfig,
  loadConfigLocally,
  saveConfigLocally,
  serializeConfigFile,
} from './storage/configStorage';
import type { AppConfig, ImportBatch, MenuId, Transaction } from './types/finance';
import { downloadBlob } from './utils/formatters';
import { ComptesView } from './views/ComptesView';
import { ConseilsView } from './views/ConseilsView';
import { CreditImmoView } from './views/CreditImmoView';
import { EtudiantView } from './views/EtudiantView';
import { ImportView } from './views/ImportView';
import { LivretAView } from './views/LivretAView';
import { ParametresView } from './views/ParametresView';
import { SyntheseView } from './views/SyntheseView';

export function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [activeMenu, setActiveMenu] = useState<MenuId>('synthese');
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial load from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    loadConfigLocally().then((loaded) => {
      if (!active) return;
      setConfig(loaded ?? createEmptyConfig());
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save whenever config changes & apply visual theme tokens
  useEffect(() => {
    if (!config) return;
    saveConfigLocally(config);

    const { theme, accent, density } = config.preferences;
    const resolvedTheme =
      theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : theme;
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-accent', accent);
    document.documentElement.setAttribute('data-density', density);
  }, [config]);

  const updateConfig = useCallback((updater: (prev: AppConfig) => AppConfig) => {
    setConfig((prev) => (prev ? updater(prev) : prev));
  }, []);

  const handleCommitImport = useCallback(
    (newTxs: Transaction[], batch: ImportBatch) => {
      updateConfig((prev) => ({
        ...prev,
        transactions: [...newTxs, ...prev.transactions].sort((a, b) =>
          b.date.localeCompare(a.date)
        ),
        importBatches: [batch, ...prev.importBatches],
      }));
      notify(`${newTxs.length} opérations importées depuis ${batch.fileName}.`);
    },
    [updateConfig, notify]
  );

  const handleRevertBatch = useCallback(
    (batchId: string) => {
      updateConfig((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.importBatchId !== batchId),
        importBatches: prev.importBatches.filter((b) => b.id !== batchId),
      }));
      notify('Lot d’import annulé et opérations retirées.');
    },
    [updateConfig, notify]
  );

  const handleQuickExport = useCallback(async () => {
    if (!config) return;
    const { content, extension } = await serializeConfigFile(config);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `ClairSolde_Config_${stamp}${extension}`);
    notify('Sauvegarde portable exportée.');
  }, [config, notify]);

  if (!config) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
        }}
      >
        Chargement local de ClairSolde...
      </div>
    );
  }

  if (!config.onboardingCompleted) {
    return (
      <OnboardingWizard
        initialConfig={config}
        onComplete={(completed) => {
          setConfig(completed);
          setActiveMenu('synthese');
          notify(`Bienvenue ${completed.profile.firstName || ''} ! Votre espace local est prêt.`);
        }}
      />
    );
  }

  return (
    <>
      <AppShell
        config={config}
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        onTogglePrivacy={() =>
          updateConfig((prev) => ({
            ...prev,
            preferences: { ...prev.preferences, privacyMode: !prev.preferences.privacyMode },
          }))
        }
        onToggleTheme={() =>
          updateConfig((prev) => ({
            ...prev,
            preferences: {
              ...prev.preferences,
              theme: prev.preferences.theme === 'dark' ? 'light' : 'dark',
            },
          }))
        }
        onQuickExport={handleQuickExport}
      >
        {activeMenu === 'synthese' && (
          <SyntheseView config={config} onNavigate={setActiveMenu} />
        )}
        {activeMenu === 'import' && (
          <ImportView
            config={config}
            onCommitImport={handleCommitImport}
            onRevertBatch={handleRevertBatch}
          />
        )}
        {activeMenu === 'comptes' && (
          <ComptesView config={config} onUpdateConfig={updateConfig} />
        )}
        {activeMenu === 'livret-a' && (
          <LivretAView config={config} onUpdateConfig={updateConfig} />
        )}
        {activeMenu === 'credit-immo' && (
          <CreditImmoView config={config} onUpdateConfig={updateConfig} />
        )}
        {activeMenu === 'etudiant' && (
          <EtudiantView config={config} onUpdateConfig={updateConfig} />
        )}
        {activeMenu === 'conseils' && (
          <ConseilsView config={config} onNavigate={setActiveMenu} />
        )}
        {activeMenu === 'parametres' && (
          <ParametresView
            config={config}
            onUpdateConfig={updateConfig}
            onReplaceConfig={(next) => setConfig(next)}
            onNotify={notify}
          />
        )}
      </AppShell>

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={16} style={{ color: 'var(--positive)' }} />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}

export default App;
