import {
  Building2,
  Download,
  Plus,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { BANK_CATALOG, CATEGORIES, CATEGORY_LIST } from '../data/categories';
import { detectRecurringExpenses } from '../engine/categorizer';
import type {
  AppConfig,
  BankAccount,
  BudgetTarget,
  CategoryId,
  Transaction,
} from '../types/finance';
import {
  computeTxFingerprint,
  downloadBlob,
  formatDateFr,
  formatMoney,
  uid,
} from '../utils/formatters';

interface Props {
  config: AppConfig;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
}

export function ComptesView({ config, onUpdateConfig }: Props) {
  const [subTab, setSubTab] = useState<'operations' | 'budgets' | 'abonnements'>('operations');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [search, setSearch] = useState('');

  // Modals
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccBank, setNewAccBank] = useState('BoursoBank');
  const [newAccIban, setNewAccIban] = useState('');
  const [newAccBalance, setNewAccBalance] = useState(0);

  const [showAddTx, setShowAddTx] = useState(false);
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txLabel, setTxLabel] = useState('');
  const [txAmount, setTxAmount] = useState(-25);
  const [txCategory, setTxCategory] = useState<CategoryId>('alimentation');
  const [txAccountId, setTxAccountId] = useState(config.accounts[0]?.id || '');

  const currency = config.profile.currency;
  const privacy = config.preferences.privacyMode;
  const decimals = config.preferences.showDecimals;

  const accountBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const acc of config.accounts) {
      map.set(acc.id, acc.initialBalance);
    }
    for (const tx of config.transactions) {
      map.set(tx.accountId, (map.get(tx.accountId) || 0) + tx.amount);
    }
    return map;
  }, [config.accounts, config.transactions]);

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return config.transactions.filter((tx) => {
      if (selectedAccountId !== 'all' && tx.accountId !== selectedAccountId) return false;
      if (selectedCategory !== 'all' && tx.category !== selectedCategory) return false;
      if (typeFilter === 'debit' && tx.amount >= 0) return false;
      if (typeFilter === 'credit' && tx.amount < 0) return false;
      if (q && !tx.label.toLowerCase().includes(q) && !(tx.note || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [config.transactions, selectedAccountId, selectedCategory, typeFilter, search]);

  const recurring = useMemo(
    () => detectRecurringExpenses(config.transactions),
    [config.transactions]
  );

  // Average monthly spending per category for Budgets tab
  const monthlyCategorySpend = useMemo(() => {
    const months = new Set(config.transactions.map((t) => t.date.slice(0, 7)));
    const count = Math.max(1, months.size);
    const map = new Map<CategoryId, number>();
    for (const tx of config.transactions) {
      if (tx.amount < 0) {
        map.set(tx.category, (map.get(tx.category) || 0) + Math.abs(tx.amount) / count);
      }
    }
    return map;
  }, [config.transactions]);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const bankMeta = BANK_CATALOG.find((b) => b.name === newAccBank);
    const acc: BankAccount = {
      id: uid('acc'),
      name: newAccName.trim() || `Compte ${newAccBank}`,
      bankName: newAccBank,
      type: 'depot',
      ibanHint: newAccIban.trim() || 'FR76 •••• ••••',
      initialBalance: Number(newAccBalance) || 0,
      color: bankMeta?.color || '#0D7C66',
      createdAt: new Date().toISOString(),
    };
    onUpdateConfig((prev) => ({ ...prev, accounts: [...prev.accounts, acc] }));
    setNewAccName('');
    setNewAccIban('');
    setNewAccBalance(0);
    setShowAddAccount(false);
  };

  const handleCreateTx = (e: React.FormEvent) => {
    e.preventDefault();
    const accId = txAccountId || config.accounts[0]?.id;
    if (!accId || !txLabel.trim()) return;
    const acc = config.accounts.find((a) => a.id === accId);
    const tx: Transaction = {
      id: uid('tx'),
      accountId: accId,
      date: txDate,
      label: txLabel.trim(),
      rawLabel: txLabel.trim(),
      amount: Number(txAmount) || 0,
      category: txCategory,
      bankName: acc?.bankName,
      fingerprint: computeTxFingerprint(txDate, Number(txAmount) || 0, txLabel.trim()),
    };
    onUpdateConfig((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setTxLabel('');
    setShowAddTx(false);
  };

  const handleExportCsv = () => {
    const header = 'Date;Compte;Libelle;Categorie;Montant\n';
    const accNameMap = new Map(config.accounts.map((a) => [a.id, `${a.name} (${a.bankName})`]));
    const lines = filteredTxs.map(
      (t) =>
        `${t.date};"${accNameMap.get(t.accountId) || ''}";"${t.label.replace(/"/g, '""')}";"${CATEGORIES[t.category]?.label || t.category}";${t.amount.toFixed(2).replace('.', ',')}`
    );
    const blob = new Blob(['\uFEFF' + header + lines.join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    downloadBlob(blob, `ClairSolde_Operations_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const updateBudgetLimit = (category: CategoryId, limit: number) => {
    onUpdateConfig((prev) => {
      const exists = prev.budgets.some((b) => b.category === category);
      const next: BudgetTarget[] = exists
        ? prev.budgets.map((b) => (b.category === category ? { ...b, monthlyLimit: limit } : b))
        : [...prev.budgets, { category, monthlyLimit: limit }];
      return { ...prev, budgets: next };
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* Multi-Bank Accounts Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ fontSize: 16.5 }}>Mes comptes de dépôts (Multi-banques)</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddAccount(true)}>
          <Plus size={15} /> Ajouter un compte bancaire
        </button>
      </div>

      <div className="grid-3" style={{ marginBottom: 0 }}>
        {config.accounts.map((acc) => {
          const bal = accountBalances.get(acc.id) ?? acc.initialBalance;
          const isSelected = selectedAccountId === acc.id;
          return (
            <div
              key={acc.id}
              className="kpi-card"
              onClick={() => setSelectedAccountId(isSelected ? 'all' : acc.id)}
              style={{
                cursor: 'pointer',
                borderColor: isSelected ? 'var(--accent)' : undefined,
                background: isSelected ? 'var(--accent-soft)' : undefined,
              }}
            >
              <div className="kpi-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: acc.color,
                      display: 'inline-block',
                    }}
                  />
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{acc.name}</span>
                </div>
                <span className="badge">{acc.bankName}</span>
              </div>
              <div className="kpi-value" style={{ fontSize: 22 }}>
                {formatMoney(bal, currency, { privacy, decimals })}
              </div>
              <div className="kpi-meta" style={{ justifyContent: 'space-between' }}>
                <span className="mono" style={{ fontSize: 11.5 }}>{acc.ibanHint}</span>
                {config.accounts.length > 1 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ border: 'none', padding: 3, borderRadius: 6, cursor: 'pointer' }}
                    title="Supprimer ce compte"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateConfig((prev) => ({
                        ...prev,
                        accounts: prev.accounts.filter((a) => a.id !== acc.id),
                        transactions: prev.transactions.filter((t) => t.accountId !== acc.id),
                      }));
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${subTab === 'operations' ? 'active' : ''}`}
            onClick={() => setSubTab('operations')}
          >
            Opérations ({filteredTxs.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${subTab === 'budgets' ? 'active' : ''}`}
            onClick={() => setSubTab('budgets')}
          >
            Enveloppes Budget
          </button>
          <button
            type="button"
            className={`tab-btn ${subTab === 'abonnements' ? 'active' : ''}`}
            onClick={() => setSubTab('abonnements')}
          >
            Abonnements détectés ({recurring.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
            <Download size={14} /> Exporter CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddTx(true)}>
            <Plus size={14} /> Nouvelle opération
          </button>
        </div>
      </div>

      {/* TAB 1: Transactions Ledger */}
      {subTab === 'operations' && (
        <div className="card">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
            <div style={{ position: 'relative', flex: '1 1 220px' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Rechercher un commerçant, libellé, note..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              style={{ width: 175 }}
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              <option value="all">Tous les comptes</option>
              {config.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 175 }}
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">Toutes catégories</option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 135 }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'debit' | 'credit')}
            >
              <option value="all">Tout flux</option>
              <option value="debit">Dépenses</option>
              <option value="credit">Revenus</option>
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Libellé</th>
                  <th>Catégorie</th>
                  <th className="text-right">Montant</th>
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {filteredTxs.slice(0, 120).map((tx) => (
                  <tr key={tx.id}>
                    <td className="mono text-muted" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      {formatDateFr(tx.date)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{tx.label}</div>
                      {tx.bankName && (
                        <div className="text-muted" style={{ fontSize: 11.5 }}>{tx.bankName}</div>
                      )}
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ padding: '4px 8px', width: 175, fontSize: 12.5 }}
                        value={tx.category}
                        onChange={(e) => {
                          const nextCat = e.target.value as CategoryId;
                          onUpdateConfig((prev) => ({
                            ...prev,
                            transactions: prev.transactions.map((t) =>
                              t.id === tx.id ? { ...t, category: nextCat } : t
                            ),
                          }));
                        }}
                      >
                        {CATEGORY_LIST.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td
                      className={`text-right mono ${tx.amount >= 0 ? 'text-positive' : ''}`}
                      style={{ fontWeight: 600, whiteSpace: 'nowrap' }}
                    >
                      {formatMoney(tx.amount, currency, { privacy, showSign: true, decimals })}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        title="Supprimer"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            transactions: prev.transactions.filter((t) => t.id !== tx.id),
                          }))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredTxs.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                      Aucune opération ne correspond à vos filtres.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Monthly Budgets */}
      {subTab === 'budgets' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Enveloppes mensuelles par catégorie</h3>
              <p className="card-subtitle">Comparez vos moyennes mensuelles réelles à vos objectifs</p>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 0 }}>
            {config.budgets.map((b) => {
              const cat = CATEGORIES[b.category];
              const actual = monthlyCategorySpend.get(b.category) || 0;
              const ratio = b.monthlyLimit > 0 ? (actual / b.monthlyLimit) * 100 : 0;
              const over = actual > b.monthlyLimit;
              return (
                <div
                  key={b.category}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                      <span className="cat-dot" style={{ background: cat.color }} />
                      {cat.label}
                    </span>
                    <span className={`badge ${over ? 'badge-negative' : 'badge-positive'}`}>
                      {Math.round(ratio)} %
                    </span>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, ratio)}%`,
                        background: over ? 'var(--negative)' : ratio > 85 ? 'var(--warning)' : cat.color,
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                    <span className="mono">
                      Moyenne : <strong>{formatMoney(actual, currency, { privacy, decimals: false })}</strong>/mois
                    </span>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="text-muted">Plafond :</span>
                      <input
                        type="number"
                        step={10}
                        min={20}
                        className="input mono"
                        style={{ width: 92, padding: '4px 8px' }}
                        value={b.monthlyLimit}
                        onChange={(e) => updateBudgetLimit(b.category, Number(e.target.value))}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Auto-Detected Recurring Expenses */}
      {subTab === 'abonnements' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Détecteur automatique d’abonnements & charges fixes</h3>
              <p className="card-subtitle">Identifié localement sur les opérations récurrentes d’un mois à l’autre</p>
            </div>
            <span className="badge badge-accent">
              <Repeat size={13} />{' '}
              {formatMoney(
                recurring.reduce((s, r) => s + r.averageAmount, 0),
                currency,
                { privacy, decimals: false }
              )}
              /mois
            </span>
          </div>

          {recurring.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 13.5 }}>
              Importez au moins 2 mois de relevés pour activer la détection automatique des prélèvements récurrents.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Service / Bénéficiaire</th>
                    <th>Catégorie</th>
                    <th className="text-right">Mois détectés</th>
                    <th className="text-right">Coût mensuel</th>
                    <th className="text-right">Impact annuel</th>
                  </tr>
                </thead>
                <tbody>
                  {recurring.map((r) => (
                    <tr key={r.merchantKey}>
                      <td style={{ fontWeight: 600 }}>{r.displayName}</td>
                      <td>
                        <span className="badge">
                          <span className="cat-dot" style={{ background: CATEGORIES[r.category]?.color }} />
                          {CATEGORIES[r.category]?.label}
                        </span>
                      </td>
                      <td className="text-right mono">{r.occurrences} mois</td>
                      <td className="text-right mono" style={{ fontWeight: 600 }}>
                        {formatMoney(r.averageAmount, currency, { privacy, decimals })}
                      </td>
                      <td className="text-right mono text-negative" style={{ fontWeight: 700 }}>
                        {formatMoney(r.annualCost, currency, { privacy, decimals: false })}/an
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Account Modal */}
      {showAddAccount && (
        <div className="modal-overlay" onClick={() => setShowAddAccount(false)}>
          <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateAccount}>
            <h3 style={{ fontSize: 17, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={18} /> Nouveau compte bancaire
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label>Nom du compte</label>
                <input
                  className="input"
                  required
                  placeholder="Ex. Compte Joint, Compte Secondaire..."
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Établissement bancaire</label>
                <select className="select" value={newAccBank} onChange={(e) => setNewAccBank(e.target.value)}>
                  {BANK_CATALOG.map((b) => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>IBAN (masqué ou partiel)</label>
                  <input
                    className="input mono"
                    placeholder="FR76 •••• 1234"
                    value={newAccIban}
                    onChange={(e) => setNewAccIban(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Solde initial ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input mono"
                    value={newAccBalance}
                    onChange={(e) => setNewAccBalance(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowAddAccount(false)}>
                Annuler
              </button>
              <button type="submit" className="btn btn-primary">Créer le compte</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Manual Transaction Modal */}
      {showAddTx && (
        <div className="modal-overlay" onClick={() => setShowAddTx(false)}>
          <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateTx}>
            <h3 style={{ fontSize: 17, marginBottom: 14 }}>Ajouter une opération manuelle</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Date</label>
                  <input type="date" className="input mono" value={txDate} onChange={(e) => setTxDate(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Compte</label>
                  <select className="select" value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)}>
                    {config.accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Libellé</label>
                <input
                  className="input"
                  required
                  placeholder="Ex. CB BOULANGERIE, VIR SALAIRE..."
                  value={txLabel}
                  onChange={(e) => setTxLabel(e.target.value)}
                />
              </div>
              <div className="grid-2" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label>Montant ({currency}, négatif = débit)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input mono"
                    value={txAmount}
                    onChange={(e) => setTxAmount(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="field">
                  <label>Catégorie</label>
                  <select className="select" value={txCategory} onChange={(e) => setTxCategory(e.target.value as CategoryId)}>
                    {CATEGORY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowAddTx(false)}>Annuler</button>
              <button type="submit" className="btn btn-primary">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
