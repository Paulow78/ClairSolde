import * as pdfjsLib from 'pdfjs-dist';
import * as pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs';
import { createWorker } from 'tesseract.js';
import { BANK_CATALOG } from '../data/categories';
import type { CategoryRule, ParsedStatementResult } from '../types/finance';
import { computeTxFingerprint } from '../utils/formatters';
import { categorizeLabel } from './categorizer';

// Register PDF.js worker module directly in-bundle so PDF parsing works 100% offline with zero extra network fetches
(globalThis as Record<string, unknown>).pdfjsWorker = pdfjsWorker;

async function loadPdfDocument(data: ArrayBuffer) {
  return pdfjsLib.getDocument({ data: data.slice(0) }).promise;
}

export interface ParseProgress {
  stage: 'reading' | 'pdf' | 'ocr' | 'parsing' | 'done';
  progress: number; // 0..100
  message: string;
}

interface TextToken {
  text: string;
  x: number;
  y: number;
  width: number;
}

interface PositionedLine {
  y: number;
  text: string;
  tokens: TextToken[];
}

const FRENCH_MONTHS: Record<string, string> = {
  janv: '01', janvier: '01', jan: '01',
  fev: '02', fevr: '02', fevrier: '02',
  mars: '03', mar: '03',
  avr: '04', avril: '04',
  mai: '05',
  juin: '06',
  juil: '07', juillet: '07',
  aout: '08',
  sept: '09', septembre: '09', sep: '09',
  oct: '10', octobre: '10',
  nov: '11', novembre: '11',
  dec: '12', decembre: '12',
};

const CREDIT_KEYWORDS = [
  /vir(?:ement)?\s*(?:sepa\s*)?re[cç]u/i,
  /salaire/i,
  /remboursement/i,
  /remb\b/i,
  /avoir\b/i,
  /versement\b/i,
  /int[eé]r[eê]ts?\b/i,
  /\bcaf\b/i,
  /\bapl\b/i,
  /bourse\s*crous/i,
  /d[eé]p[oô]t\s*esp[eè]ces/i,
  /remise\s*ch[eè]que/i,
  /virement\s*de\b/i,
  /paie\b/i,
  /prime\b/i,
  /credit\b/i,
];

const DEBIT_KEYWORDS = [
  /\bcb\b/i,
  /carte\b/i,
  /paiement/i,
  /prlv\b/i,
  /pr[eé]l[eè]vement/i,
  /retrait\s*(dab|esp)/i,
  /ch[eè]que\s*n/i,
  /cotisation/i,
  /frais\b/i,
  /agios/i,
  /achat\b/i,
  /facture\b/i,
  /virement\s*vers\b/i,
  /vir\s*sepa\s*emis/i,
  /loyer\b/i,
  /[eé]ch[eé]ance\s*pr[eê]t/i,
];

const NOISE_LINE_PATTERNS = [
  /ancien\s*solde/i,
  /nouveau\s*solde/i,
  /solde\s*(au|pr[eé]c[eé]dent|cr[eé]diteur|d[eé]biteur|final|initial|interm[eé]diaire)/i,
  /total\s*(des\s*)?(op[eé]rations|mouvements|d[eé]bits|cr[eé]dits)/i,
  /sous[\s-]?total/i,
  /report\s*page/i,
  /page\s*\d+\s*\/\s*\d+/i,
  /^date\s+.*(libell[eé]|op[eé]ration)/i,
];

export function detectBankFromText(text: string): string {
  for (const bank of BANK_CATALOG) {
    if (bank.patterns.some((re) => re.test(text))) {
      return bank.name;
    }
  }
  return 'Autre banque';
}

export function detectIbanFromText(text: string): string | undefined {
  const m = text.match(/\b([A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?)\b/);
  return m ? m[1].replace(/\s+/g, ' ').trim() : undefined;
}

function detectStatementYear(text: string): number {
  const periodMatch = text.match(/(?:relev[eé]|p[eé]riode|du\s+\d{1,2}[/.]\d{1,2}[/.]|au\s+\d{1,2}[/.]\d{1,2}[/.])\D*(20\d{2})/i);
  if (periodMatch) return Number(periodMatch[1]);
  const anyYear = text.match(/\b(202[0-9])\b/);
  if (anyYear) return Number(anyYear[1]);
  return new Date().getFullYear();
}

function parseAmountString(raw: string): number | null {
  let s = raw.replace(/[€$£\u00A0\u202F]/g, '').trim();
  let negative = false;

  if (s.endsWith('-') || s.startsWith('-') || s.startsWith('−')) {
    negative = true;
    s = s.replace(/^[-−]+|[-−]+$/g, '').trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  if (/\b(db|deb|d)\b$/i.test(s)) {
    negative = true;
    s = s.replace(/\b(db|deb|d)\b$/i, '').trim();
  } else if (/\b(cr|cred|c)\b$/i.test(s)) {
    s = s.replace(/\b(cr|cred|c)\b$/i, '').trim();
  }

  // Handle French "1 234,56" or "1.234,56" vs US "1,234.56"
  s = s.replace(/\s+/g, '');
  if (/^\d{1,3}(\.\d{3})*,\d{2}$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d{2}$/.test(s)) {
    s = s.replace(',', '.');
  } else if (/^\d{1,3}(,\d{3})*\.\d{2}$/.test(s)) {
    s = s.replace(/,/g, '');
  } else if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    return null;
  }

  const val = Number.parseFloat(s);
  if (!Number.isFinite(val) || val === 0) return null;
  return negative ? -val : val;
}

function parseDatePrefix(line: string, fallbackYear: number): { isoDate: string; rest: string } | null {
  // DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY
  let m = line.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b\s*(.*)$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2000 && year <= 2035) {
      return {
        isoDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        rest: m[4].trim(),
      };
    }
  }

  // YYYY-MM-DD
  m = line.match(/^(\d{4})-(\d{2})-(\d{2})\b\s*(.*)$/);
  if (m) {
    return { isoDate: `${m[1]}-${m[2]}-${m[3]}`, rest: m[4].trim() };
  }

  // DD/MM or DD.MM (common on French statements like BNP, CA, SG where year is in header)
  m = line.match(/^(\d{1,2})[/.-](\d{1,2})\b\s+(.*)$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return {
        isoDate: `${fallbackYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        rest: m[3].trim(),
      };
    }
  }

  // "12 janv. 2026" or "05 oct 2026"
  m = line.match(/^(\d{1,2})\s+([a-zA-Zéèêëàâîïôùûç.]{3,10})(?:\s+(\d{4}))?\s+(.*)$/);
  if (m) {
    const day = Number(m[1]);
    const rawMon = m[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\./g, '');
    const monNum = FRENCH_MONTHS[rawMon];
    const year = m[3] ? Number(m[3]) : fallbackYear;
    if (monNum && day >= 1 && day <= 31) {
      return {
        isoDate: `${year}-${monNum}-${String(day).padStart(2, '0')}`,
        rest: m[4].trim(),
      };
    }
  }

  return null;
}

function cleanLabel(raw: string): string {
  return raw
    // remove second value date at beginning (e.g. "12/05 12/05 CARREFOUR")
    .replace(/^\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-•|]+|[\s\-•|]+$/g, '')
    .trim();
}

function inferSignByKeywords(label: string, explicitSign: number, rawAmountStr: string): number {
  const hasExplicitMinus = /^[-−]|[-−]$|\b(db|deb)\b/i.test(rawAmountStr.trim());
  const hasExplicitPlus = /^\+|\b(cr|cred)\b/i.test(rawAmountStr.trim());

  if (hasExplicitMinus) return -Math.abs(explicitSign);
  if (hasExplicitPlus) return Math.abs(explicitSign);

  const isCredit = CREDIT_KEYWORDS.some((re) => re.test(label));
  const isDebit = DEBIT_KEYWORDS.some((re) => re.test(label));

  if (isCredit && !isDebit) return Math.abs(explicitSign);
  if (isDebit && !isCredit) return -Math.abs(explicitSign);
  return -Math.abs(explicitSign);
}

// ---------------- PDF Coordinate-Aware Extraction ----------------

async function extractLinesFromPdf(
  file: File,
  onProgress?: (p: ParseProgress) => void
): Promise<{ lines: PositionedLine[]; rawText: string; debitColX?: number; creditColX?: number }> {
  onProgress?.({ stage: 'pdf', progress: 15, message: 'Lecture du document PDF en local...' });
  const buffer = await file.arrayBuffer();
  const pdf = await loadPdfDocument(buffer);

  const allLines: PositionedLine[] = [];
  let debitColX: number | undefined;
  let creditColX: number | undefined;
  const textChunks: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.({
      stage: 'pdf',
      progress: 15 + Math.round((pageNum / pdf.numPages) * 60),
      message: `Extraction locale de la page ${pageNum}/${pdf.numPages}...`,
    });

    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const tokens: TextToken[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim().length > 0) {
        const tx = item.transform;
        tokens.push({
          text: item.str.trim(),
          x: Math.round(tx[4]),
          y: Math.round(tx[5]),
          width: Math.round(item.width || 0),
        });
      }
    }

    // Group tokens into horizontal lines (tolerance 4px on Y)
    tokens.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: PositionedLine[] = [];
    for (const tok of tokens) {
      let matched = pageLines.find((l) => Math.abs(l.y - tok.y) <= 4);
      if (!matched) {
        matched = { y: tok.y, text: '', tokens: [] };
        pageLines.push(matched);
      }
      matched.tokens.push(tok);
    }

    for (const line of pageLines) {
      line.tokens.sort((a, b) => a.x - b.x);
      line.text = line.tokens.map((t) => t.text).join(' ');
      textChunks.push(line.text);

      // Detect column header X positions for Débit / Crédit
      for (const tok of line.tokens) {
        if (/^d[eé]bits?$/i.test(tok.text) || /sorties/i.test(tok.text)) {
          debitColX = tok.x + tok.width / 2;
        }
        if (/^cr[eé]dits?$/i.test(tok.text) || /entr[eé]es/i.test(tok.text)) {
          creditColX = tok.x + tok.width / 2;
        }
      }
    }

    allLines.push(...pageLines);
  }

  return { lines: allLines, rawText: textChunks.join('\n'), debitColX, creditColX };
}

// ---------------- Image Canvas Preprocessing + Offline OCR ----------------

async function preprocessImageForOcr(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  // Upscale smaller screenshots for higher OCR accuracy
  const scale = bitmap.width < 1400 ? Math.min(2, 1600 / bitmap.width) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Subtle grayscale + contrast boost for crisp banking digits
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.35 + 128));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

let cachedOfflineOcrWorkerUrl: string | null = null;

async function getOfflineOcrWorkerBlobUrl(): Promise<string> {
  if (cachedOfflineOcrWorkerUrl) return cachedOfflineOcrWorkerUrl;

  const [coreResp, workerResp, langResp] = await Promise.all([
    fetch('/ocr/core/tesseract-core-lstm.wasm.js'),
    fetch('/ocr/worker.min.js'),
    fetch('/ocr/lang/fra.traineddata.gz'),
  ]);

  if (!coreResp.ok || !workerResp.ok || !langResp.ok) {
    throw new Error(
      `Ressources OCR locales introuvables (core:${coreResp.status}, worker:${workerResp.status}, lang:${langResp.status}). Lancez "npm run sync-assets".`
    );
  }

  const [coreText, workerText, langBuf] = await Promise.all([
    coreResp.text(),
    workerResp.text(),
    langResp.arrayBuffer(),
  ]);

  // Encode local French traineddata into base64 so the Worker never needs HTTP access
  const bytes = new Uint8Array(langBuf);
  const chunks: string[] = [];
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + step)));
  }
  const langB64 = btoa(chunks.join(''));

  const preamble = `
(function() {
  var __LANG_B64__ = ${JSON.stringify(langB64)};
  var __origFetch = self.fetch ? self.fetch.bind(self) : null;
  self.fetch = function(input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.indexOf('fra.traineddata') !== -1) {
      var bin = atob(__LANG_B64__);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return Promise.resolve(new Response(arr.buffer, {
        status: 200,
        headers: { 'Content-Type': 'application/gzip' }
      }));
    }
    return __origFetch ? __origFetch(input, init) : Promise.reject(new Error('Offline fetch blocked: ' + u));
  };
})();
`;

  const blob = new Blob([preamble, '\n', coreText, '\n', workerText], {
    type: 'application/javascript',
  });
  cachedOfflineOcrWorkerUrl = URL.createObjectURL(blob);
  return cachedOfflineOcrWorkerUrl;
}

async function extractTextFromImageOffline(
  file: File,
  onProgress?: (p: ParseProgress) => void
): Promise<string> {
  onProgress?.({ stage: 'ocr', progress: 10, message: 'Prétraitement de l’image (contraste & netteté)...' });
  const canvas = await preprocessImageForOcr(file);

  onProgress?.({ stage: 'ocr', progress: 20, message: 'Chargement du moteur OCR local (français)...' });
  const workerBlobUrl = await getOfflineOcrWorkerBlobUrl();

  let lastWorkerError = '';
  const worker = await createWorker('fra', 1, {
    workerPath: workerBlobUrl,
    corePath: 'http://localhost/offline-preloaded.js',
    langPath: 'http://localhost/ocr/lang',
    cacheMethod: 'none',
    workerBlobURL: false,
    errorHandler: (err) => {
      lastWorkerError = err instanceof Error ? err.message : String(err);
      console.error('[ClairSolde OCR]', err);
    },
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.({
          stage: 'ocr',
          progress: 28 + Math.round(m.progress * 58),
          message: `Reconnaissance OCR locale : ${Math.round(m.progress * 100)} %`,
        });
      }
    },
  }).catch((err) => {
    throw new Error(
      lastWorkerError ||
        (err instanceof Error ? err.message : typeof err === 'string' && err ? err : 'Impossible de démarrer le moteur OCR local')
    );
  });

  try {
    const { data } = await worker.recognize(canvas);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

// ---------------- CSV Parser (Universal French/EU Bank CSV) ----------------

function parseCsvStatement(
  fileName: string,
  text: string,
  customRules: CategoryRule[]
): ParsedStatementResult {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const bankDetected = detectBankFromText(text);
  const sep = (lines[0]?.split(';').length || 0) >= (lines[0]?.split(',').length || 0) ? ';' : ',';
  const rows = lines.map((line) =>
    line.split(sep).map((cell) => cell.replace(/^"|"$/g, '').trim())
  );

  // Locate header row
  let headerIdx = 0;
  let dateCol = 0;
  let labelCol = 1;
  let amountCol = -1;
  let debitCol = -1;
  let creditCol = -1;

  for (let i = 0; i < Math.min(8, rows.length); i++) {
    const lower = rows[i].map((c) => c.toLowerCase());
    const dIdx = lower.findIndex((c) => c.includes('date'));
    const lIdx = lower.findIndex((c) => c.includes('libell') || c.includes('label') || c.includes('opér') || c.includes('oper') || c.includes('description'));
    if (dIdx !== -1 && lIdx !== -1) {
      headerIdx = i;
      dateCol = dIdx;
      labelCol = lIdx;
      amountCol = lower.findIndex((c) => c.includes('montant') || c.includes('amount'));
      debitCol = lower.findIndex((c) => c.includes('débit') || c.includes('debit'));
      creditCol = lower.findIndex((c) => c.includes('crédit') || c.includes('credit'));
      break;
    }
  }

  const fallbackYear = detectStatementYear(text);
  const transactions: ParsedStatementResult['transactions'] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 2) continue;
    const dParsed = parseDatePrefix(cols[dateCol] || '', fallbackYear);
    if (!dParsed) continue;

    const rawLabel = cols[labelCol] || 'Opération bancaire';
    const label = cleanLabel(rawLabel) || rawLabel;
    let amount: number | null = null;

    if (amountCol >= 0 && cols[amountCol]) {
      amount = parseAmountString(cols[amountCol]);
    } else {
      const deb = debitCol >= 0 && cols[debitCol] ? parseAmountString(cols[debitCol]) : null;
      const cred = creditCol >= 0 && cols[creditCol] ? parseAmountString(cols[creditCol]) : null;
      if (deb !== null) amount = -Math.abs(deb);
      else if (cred !== null) amount = Math.abs(cred);
    }

    if (amount === null) continue;
    const category = categorizeLabel(label, amount, customRules);
    transactions.push({
      date: dParsed.isoDate,
      label,
      rawLabel,
      amount,
      category,
      bankName: bankDetected,
      fingerprint: computeTxFingerprint(dParsed.isoDate, amount, label),
    });
  }

  return {
    fileName,
    fileType: 'csv',
    bankDetected,
    ibanDetected: detectIbanFromText(text),
    rawText: text,
    confidence: transactions.length > 0 ? 96 : 35,
    transactions,
    warnings: transactions.length === 0 ? ['Aucune ligne CSV reconnue. Vérifiez les colonnes Date / Libellé / Montant.'] : [],
  };
}

// ---------------- Universal Line-Based Transaction Extractor ----------------

const AMOUNT_REGEX = /([+\-−]?\s?\d{1,3}(?:[\s.\u00A0\u202F]\d{3})*[,.]\d{2}\s?(?:€|EUR|CHF|\$|£)?\s?(?:[-−]|CR|DB)?|[+\-−]?\d+[,.]\d{2}\s?(?:€|EUR|CHF|\$|£)?\s?(?:[-−]|CR|DB)?)/gi;

function extractBalances(rawText: string): { openingBalance?: number; closingBalance?: number } {
  let openingBalance: number | undefined;
  let closingBalance: number | undefined;

  for (const line of rawText.split('\n')) {
    if (/ancien\s*solde|solde\s*(pr[eé]c[eé]dent|initial|d[eé]but)/i.test(line)) {
      const matches = line.match(AMOUNT_REGEX);
      if (matches?.length) {
        const val = parseAmountString(matches[matches.length - 1]);
        if (val !== null) openingBalance = val;
      }
    }
    if (/nouveau\s*solde|solde\s*(final|au\s*\d|cr[eé]diteur\s*au)/i.test(line)) {
      const matches = line.match(AMOUNT_REGEX);
      if (matches?.length) {
        const val = parseAmountString(matches[matches.length - 1]);
        if (val !== null) closingBalance = val;
      }
    }
  }
  return { openingBalance, closingBalance };
}

function parsePositionedOrPlainLines(
  fileName: string,
  fileType: 'pdf' | 'image',
  rawText: string,
  customRules: CategoryRule[],
  positionedLines?: PositionedLine[],
  debitColX?: number,
  creditColX?: number
): ParsedStatementResult {
  const bankDetected = detectBankFromText(rawText);
  const ibanDetected = detectIbanFromText(rawText);
  const fallbackYear = detectStatementYear(rawText);
  const { openingBalance, closingBalance } = extractBalances(rawText);

  const linesToProcess: { text: string; tokens?: TextToken[] }[] = positionedLines
    ? positionedLines.map((l) => ({ text: l.text, tokens: l.tokens }))
    : rawText.split('\n').map((l) => ({ text: l.trim() })).filter((l) => l.text.length > 0);

  const transactions: ParsedStatementResult['transactions'] = [];
  const warnings: string[] = [];

  for (let i = 0; i < linesToProcess.length; i++) {
    const lineObj = linesToProcess[i];
    const text = lineObj.text.trim();
    if (!text || NOISE_LINE_PATTERNS.some((re) => re.test(text))) continue;

    const dateInfo = parseDatePrefix(text, fallbackYear);
    if (!dateInfo) continue;

    // Look for amounts on this line (or next line if wrapped)
    let workRest = dateInfo.rest;
    let matches = [...workRest.matchAll(AMOUNT_REGEX)];

    // If no amount on this line, check if next line has continuation without date
    if (matches.length === 0 && i + 1 < linesToProcess.length) {
      const nextText = linesToProcess[i + 1].text.trim();
      if (!parseDatePrefix(nextText, fallbackYear) && !NOISE_LINE_PATTERNS.some((re) => re.test(nextText))) {
        const nextMatches = [...nextText.matchAll(AMOUNT_REGEX)];
        if (nextMatches.length > 0) {
          workRest = `${workRest} ${nextText}`.trim();
          matches = [...workRest.matchAll(AMOUNT_REGEX)];
          i += 1;
        }
      }
    }

    if (matches.length === 0) continue;

    // If two amounts exist on a row where the last is running balance, pick the transaction amount carefully
    // Heuristic: if debitColX and creditColX are known from PDF headers, match token X coordinate!
    let rawAmountStr = matches[matches.length - 1][0];
    let parsedVal = parseAmountString(rawAmountStr);

    // If there are >= 2 amounts and no explicit +/- sign and line mentions solde column, pick first amount if running balance is last
    if (matches.length >= 2 && !debitColX && !creditColX) {
      // Often columns are: Amount | Running Balance, or Debit | Credit (only one populated)
      const firstAmt = parseAmountString(matches[0][0]);
      if (firstAmt !== null && Math.abs(firstAmt) < 100_000) {
        rawAmountStr = matches[0][0];
        parsedVal = firstAmt;
      }
    }

    if (parsedVal === null) continue;

    // Extract label by stripping amount substrings from the rest
    const firstAmtIndex = workRest.indexOf(matches[0][0]);
    const labelRaw = firstAmtIndex > 0 ? workRest.slice(0, firstAmtIndex) : workRest.replace(rawAmountStr, '');
    const label = cleanLabel(labelRaw) || 'Opération bancaire';

    // Determine exact sign using PDF column X-position when available
    let finalAmount = parsedVal;
    let signDeterminedByColumn = false;

    if (lineObj.tokens && debitColX !== undefined && creditColX !== undefined) {
      const amtNorm = rawAmountStr.replace(/[€$£\s]/g, '');
      const amtToken = [...lineObj.tokens]
        .reverse()
        .find((t) => t.text.replace(/[€$£\s]/g, '').includes(amtNorm.slice(0, 4)));
      if (amtToken) {
        const tokenCenterX = amtToken.x + amtToken.width / 2;
        const distDebit = Math.abs(tokenCenterX - debitColX);
        const distCredit = Math.abs(tokenCenterX - creditColX);
        if (Math.min(distDebit, distCredit) < 95) {
          finalAmount = distCredit < distDebit ? Math.abs(parsedVal) : -Math.abs(parsedVal);
          signDeterminedByColumn = true;
        }
      }
    }

    if (!signDeterminedByColumn) {
      finalAmount = inferSignByKeywords(label, parsedVal, rawAmountStr);
    }

    const category = categorizeLabel(label, finalAmount, customRules);
    transactions.push({
      date: dateInfo.isoDate,
      label,
      rawLabel: text,
      amount: Number(finalAmount.toFixed(2)),
      category,
      bankName: bankDetected,
      fingerprint: computeTxFingerprint(dateInfo.isoDate, finalAmount, label),
    });
  }

  let confidence = 0;
  if (transactions.length > 0) {
    confidence = fileType === 'pdf' ? (debitColX && creditColX ? 94 : 84) : 76;
    if (bankDetected !== 'Autre banque') confidence = Math.min(98, confidence + 4);
  } else {
    warnings.push(
      fileType === 'pdf'
        ? "Aucune opération détectée dans le texte du PDF. Si le PDF est un scan image, convertissez-le ou capturez-le en image PNG/JPG pour activer l'OCR local."
        : "Peu ou pas d'opérations détectées sur l'image. Essayez une capture plus nette ou vérifiez le texte brut ci-dessous."
    );
  }

  return {
    fileName,
    fileType,
    bankDetected,
    ibanDetected,
    openingBalance,
    closingBalance,
    rawText,
    confidence,
    transactions,
    warnings,
  };
}

// ---------------- Public Entry Point ----------------

export async function parseBankStatementFile(
  file: File,
  customRules: CategoryRule[] = [],
  onProgress?: (p: ParseProgress) => void
): Promise<ParsedStatementResult> {
  const lowerName = file.name.toLowerCase();
  onProgress?.({ stage: 'reading', progress: 5, message: `Ouverture locale de ${file.name}...` });

  if (lowerName.endsWith('.csv') || file.type === 'text/csv') {
    const text = await file.text();
    onProgress?.({ stage: 'parsing', progress: 80, message: 'Analyse des colonnes CSV...' });
    const result = parseCsvStatement(file.name, text, customRules);
    onProgress?.({ stage: 'done', progress: 100, message: 'Analyse terminée.' });
    return result;
  }

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const { lines, rawText, debitColX, creditColX } = await extractLinesFromPdf(file, onProgress);

    // If PDF contains virtually no selectable text, it is probably a scanned PDF — render page 1 to canvas & run offline OCR!
    if (rawText.trim().length < 40) {
      onProgress?.({
        stage: 'ocr',
        progress: 25,
        message: 'PDF scanné détecté — bascule automatique vers l’OCR local...',
      });
      const buffer = await file.arrayBuffer();
      const pdf = await loadPdfDocument(buffer);
      const ocrTexts: string[] = [];
      for (let p = 1; p <= Math.min(pdf.numPages, 5); p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
          if (blob) {
            const imgFile = new File([blob], `${file.name}_p${p}.png`, { type: 'image/png' });
            const pageText = await extractTextFromImageOffline(imgFile, onProgress);
            ocrTexts.push(pageText);
          }
        }
      }
      const combined = ocrTexts.join('\n');
      onProgress?.({ stage: 'parsing', progress: 92, message: 'Extraction des opérations bancaires...' });
      const res = parsePositionedOrPlainLines(file.name, 'pdf', combined, customRules);
      onProgress?.({ stage: 'done', progress: 100, message: 'Analyse terminée.' });
      return res;
    }

    onProgress?.({ stage: 'parsing', progress: 88, message: 'Extraction multi-banque des opérations...' });
    const res = parsePositionedOrPlainLines(file.name, 'pdf', rawText, customRules, lines, debitColX, creditColX);
    onProgress?.({ stage: 'done', progress: 100, message: 'Analyse terminée.' });
    return res;
  }

  // Image (PNG, JPG, WEBP, BMP) -> Offline Tesseract OCR
  const ocrText = await extractTextFromImageOffline(file, onProgress);
  onProgress?.({ stage: 'parsing', progress: 92, message: 'Structuration des transactions détectées...' });
  const res = parsePositionedOrPlainLines(file.name, 'image', ocrText, customRules);
  onProgress?.({ stage: 'done', progress: 100, message: 'Analyse terminée.' });
  return res;
}
