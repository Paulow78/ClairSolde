import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { CATEGORY_LIST } from '../data/categories';
import { parseBankStatementFile, type ParseProgress } from '../engine/statementParser';
import type {
  AppConfig,
  CategoryId,
  ImportBatch,
  ParsedStatementResult,
  Transaction,
} from '../types/finance';
import { computeTxFingerprint, formatDateFr, formatMoney, uid } from '../utils/formatters';
import {
  generateSampleStatementImage,
  generateSampleStatementPdf,
} from '../utils/sampleStatementGenerator';

interface Props {
  config: AppConfig;
  onCommitImport: (newTxs: Transaction[], batch: ImportBatch) => void;
  onRevertBatch: (batchId: string) => void;
}

interface EditableRow {
  tempId: string;
  selected: boolean;
  isDuplicate: boolean;
  date: string;
  label: string;
  rawLabel: string;
  amount: number;
  category: CategoryId;
}

export function ImportView({ config, onCommitImport, onRevertBatch }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState<ParseProgress | null>(null);
  const [parsed, setParsed] = useState<ParsedStatementResult | null>(null);
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [targetAccountId, setTargetAccountId] = useState(config.accounts[0]?.id || '');
  const [showRawText, setShowRawText] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingFingerprints = new Set(
    config.transactions.map((t) => `${t.accountId}|${t.fingerprint}`)
  );

  const processFile = async (file: File) => {
    setErrorMsg('');
    setParsed(null);
    setRows([]);
    try {
      const result = await parseBankStatementFile(file, config.categoryRules, setProgress);
      setParsed(result);
      const acctId = targetAccountId || config.accounts[0]?.id || '';
      const editable: EditableRow[] = result.transactions.map((tx) => {
        const isDup = existingFingerprints.has(`${acctId}|${tx.fingerprint}`);
        return {
          tempId: uid('row'),
          selected: !isDup,
          isDuplicate: isDup,
          date: tx.date,
          label: tx.label,
          rawLabel: tx.rawLabel,
          amount: tx.amount,
          category: tx.category,
        };
      });
      setRows(editable);
    } catch (err) {
      const detail =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
          ? err
          : err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Erreur interne lors de la lecture du fichier';
      setErrorMsg(`Erreur lors de l'analyse locale : ${detail}`);
    } finally {
      setTimeout(() => setProgress(null), 600);
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    await processFile(fileList[0]);
  };

  const handleTestSamplePdf = async () => {
    const samplePdf = generateSampleStatementPdf('BNP PARIBAS');
    await processFile(samplePdf);
  };

  const handleTestSampleImage = async () => {
    const samplePng = await generateSampleStatementImage('BOURSOBANK');
    await processFile(samplePng);
  };

  const flipAllSigns = () => {
    setRows((prev) => prev.map((r) => ({ ...r, amount: Number((-r.amount).toFixed(2)) })));
  };

  const handleConfirmImport = () => {
    if (!parsed) return;
    const acctId = targetAccountId || config.accounts[0]?.id;
    if (!acctId) {
      setErrorMsg('Créez d’abord un compte dans Compte de dépôts.');
      return;
    }

    const batchId = uid('batch');
    const selectedRows = rows.filter((r) => r.selected);
    const newTxs: Transaction[] = selectedRows.map((r) => ({
      id: uid('tx'),
      accountId: acctId,
      date: r.date,
      label: r.label,
      rawLabel: r.rawLabel,
      amount: r.amount,
      category: r.category,
      bankName: parsed.bankDetected,
      importBatchId: batchId,
      fingerprint: computeTxFingerprint(r.date, r.amount, r.label),
    }));

    const batch: ImportBatch = {
      id: batchId,
      fileName: parsed.fileName,
      fileType: parsed.fileType,
      bankDetected: parsed.bankDetected,
      importedAt: new Date().toISOString(),
      transactionCount: newTxs.length,
      accountId: acctId,
      totalCredits: newTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0),
      totalDebits: newTxs.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0),
    };

    onCommitImport(newTxs, batch);
    setParsed(null);
    setRows([]);
  };

  const selectedCount = rows.filter((r) => r.selected).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
      {/* Upload Card */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Importer un relevé bancaire (PDF, Image OCR ou CSV)</h2>
            <p className="card-subtitle">
              Compatible avec toutes les banques (Crédit Agricole, BNP, SG, BoursoBank, Revolut, N26, LCL, Caisse d’Épargne, etc.)
            </p>
          </div>
          <span className="badge badge-positive">
            <ShieldCheck size={13} /> Traitement 100 % sur votre appareil
          </span>
        </div>

        <input
          ref={fileInputRef}
          id="statement-file-input"
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.csv"
          style={{ display: 'none' }}
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div
          className={`dropzone ${isDragging ? 'dragover' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
            }}
          >
            <FileUp size={24} />
          </div>
          <h3 style={{ fontSize: 16 }}>Glissez-déposez un relevé bancaire ici</h3>
          <p className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
            Formats acceptés : <strong>PDF</strong> (natif ou scanné), <strong>Image PNG / JPG / WEBP</strong> (OCR français hors-ligne), ou <strong>CSV</strong>
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            <span className="badge"><FileText size={12} /> PDF multi-colonnes</span>
            <span className="badge"><FileImage size={12} /> Capture / Photo OCR</span>
            <span className="badge"><FileSpreadsheet size={12} /> Export CSV bancaire</span>
          </div>
        </div>

        {/* Instant offline test generators */}
        <div
          style={{
            marginTop: 16,
            padding: '12px 16px',
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13 }}>
            <strong>Tester le moteur local sans relevé sous la main :</strong>
            <span className="text-muted"> génère un vrai fichier PDF ou image PNG en mémoire puis l’analyse.</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="btn-test-pdf"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleTestSamplePdf}
              disabled={progress !== null}
            >
              <Sparkles size={14} /> Tester avec un PDF simulé
            </button>
            <button
              id="btn-test-ocr"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleTestSampleImage}
              disabled={progress !== null}
            >
              <FileImage size={14} /> Tester avec une Image (OCR)
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {progress && (
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span style={{ fontWeight: 600 }}>{progress.message}</span>
              <span className="mono">{progress.progress} %</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress.progress}%` }} />
            </div>
          </div>
        )}

        {errorMsg && (
          <div style={{ marginTop: 14, color: 'var(--negative)', fontSize: 13.5, fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}
      </div>

      {/* Interactive Review Table after parsing */}
      {parsed && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                Vérification avant import — {parsed.fileName}
              </h3>
              <p className="card-subtitle">
                Banque détectée : <strong>{parsed.bankDetected}</strong>
                {parsed.ibanDetected ? ` · IBAN ${parsed.ibanDetected}` : ''} · Fiabilité estimée :{' '}
                <strong>{parsed.confidence} %</strong>
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={flipAllSigns}>
                <ArrowLeftRight size={14} /> Inverser les signes
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowRawText(!showRawText)}
              >
                {showRawText ? 'Masquer texte brut' : 'Voir texte brut extrait'}
              </button>
            </div>
          </div>

          {parsed.warnings.map((w) => (
            <div
              key={w}
              style={{
                background: 'var(--warning-soft)',
                color: 'var(--warning)',
                padding: '10px 14px',
                borderRadius: 10,
                fontSize: 13,
                marginBottom: 14,
                display: 'flex',
                gap: 8,
                alignItems: 'center',
              }}
            >
              <AlertTriangle size={16} /> {w}
            </div>
          ))}

          {showRawText && (
            <pre
              className="mono"
              style={{
                background: 'var(--bg-subtle)',
                padding: 14,
                borderRadius: 10,
                fontSize: 11.5,
                maxHeight: 200,
                overflow: 'auto',
                marginBottom: 16,
                whiteSpace: 'pre-wrap',
              }}
            >
              {parsed.rawText || '(Aucun texte extrait)'}
            </pre>
          )}

          {/* Account selector & actions */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
              marginBottom: 16,
            }}
          >
            <div className="field" style={{ minWidth: 250 }}>
              <label htmlFor="import-target-account">Importer dans le compte</label>
              <select
                id="import-target-account"
                className="select"
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
              >
                {config.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.bankName})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setParsed(null)}>
                Annuler
              </button>
              <button
                id="btn-confirm-import"
                type="button"
                className="btn btn-primary"
                disabled={selectedCount === 0}
                onClick={handleConfirmImport}
              >
                <CheckCircle2 size={16} /> Importer {selectedCount} opération{selectedCount > 1 ? 's' : ''}
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 34 }}>
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && selectedCount === rows.length}
                      onChange={(e) =>
                        setRows((prev) => prev.map((r) => ({ ...r, selected: e.target.checked })))
                      }
                    />
                  </th>
                  <th>Date</th>
                  <th>Libellé (modifiable)</th>
                  <th>Catégorie</th>
                  <th className="text-right">Montant ({config.profile.currency})</th>
                  <th style={{ width: 42 }} />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.tempId} style={{ opacity: row.selected ? 1 : 0.55 }}>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId ? { ...r, selected: e.target.checked } : r
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        className="input mono"
                        style={{ padding: '5px 8px', width: 138 }}
                        value={row.date}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId ? { ...r, date: e.target.value } : r
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          className="input"
                          style={{ padding: '5px 8px', minWidth: 200 }}
                          value={row.label}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) =>
                                r.tempId === row.tempId ? { ...r, label: e.target.value } : r
                              )
                            )
                          }
                        />
                        {row.isDuplicate && (
                          <span className="badge badge-warning" title="Cette opération semble déjà exister">
                            Doublon
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ padding: '5px 8px', minWidth: 155 }}
                        value={row.category}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId
                                ? { ...r, category: e.target.value as CategoryId }
                                : r
                            )
                          )
                        }
                      >
                        {CATEGORY_LIST.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-right">
                      <input
                        type="number"
                        step="0.01"
                        className={`input mono text-right ${row.amount >= 0 ? 'text-positive' : 'text-negative'}`}
                        style={{ padding: '5px 8px', width: 118, fontWeight: 700 }}
                        value={row.amount}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r) =>
                              r.tempId === row.tempId
                                ? { ...r, amount: Number(e.target.value) }
                                : r
                            )
                          )
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 30, height: 30 }}
                        title="Retirer la ligne"
                        onClick={() => setRows((prev) => prev.filter((r) => r.tempId !== row.tempId))}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Import History */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Historique des relevés importés</h3>
            <p className="card-subtitle">Annulez un lot d’import en un clic si nécessaire</p>
          </div>
          <span className="badge">{config.importBatches.length} fichier{config.importBatches.length > 1 ? 's' : ''}</span>
        </div>

        {config.importBatches.length === 0 ? (
          <p className="text-muted" style={{ fontSize: 13.5 }}>
            Aucun relevé importé pour le moment.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fichier</th>
                  <th>Type</th>
                  <th>Banque</th>
                  <th>Date d’import</th>
                  <th className="text-right">Opérations</th>
                  <th className="text-right">Entrées / Sorties</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {config.importBatches.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.fileName}</td>
                    <td>
                      <span className="badge">{b.fileType.toUpperCase()}</span>
                    </td>
                    <td>{b.bankDetected}</td>
                    <td className="mono text-muted" style={{ fontSize: 12.5 }}>
                      {formatDateFr(b.importedAt.slice(0, 10))}
                    </td>
                    <td className="text-right mono">{b.transactionCount}</td>
                    <td className="text-right mono" style={{ fontSize: 12.5 }}>
                      <span className="text-positive">
                        +{formatMoney(b.totalCredits, config.profile.currency, { privacy: config.preferences.privacyMode, decimals: false })}
                      </span>{' '}
                      /{' '}
                      <span className="text-negative">
                        −{formatMoney(b.totalDebits, config.profile.currency, { privacy: config.preferences.privacyMode, decimals: false })}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        title="Annuler cet import"
                        onClick={() => onRevertBatch(b.id)}
                      >
                        <RotateCcw size={14} /> Annuler
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
