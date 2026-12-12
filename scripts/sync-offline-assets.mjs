import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFileIfExists(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[sync-offline-assets] Missing source: ${src}`);
    return false;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

// 1. PDF.js worker for 100% offline PDF parsing
copyFileIfExists(
  path.join(rootDir, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
  path.join(publicDir, 'pdf/pdf.worker.min.mjs')
);

// 2. Tesseract.js worker for 100% offline Image OCR
copyFileIfExists(
  path.join(rootDir, 'node_modules/tesseract.js/dist/worker.min.js'),
  path.join(publicDir, 'ocr/worker.min.js')
);

// 3. Tesseract.js WASM core files
const coreDir = path.join(rootDir, 'node_modules/tesseract.js-core');
const coreDest = path.join(publicDir, 'ocr/core');
if (fs.existsSync(coreDir)) {
  ensureDir(coreDest);
  for (const file of fs.readdirSync(coreDir)) {
    if (file.startsWith('tesseract-core') && (file.endsWith('.js') || file.endsWith('.wasm'))) {
      fs.copyFileSync(path.join(coreDir, file), path.join(coreDest, file));
    }
  }
}

// 4. French offline traineddata model
copyFileIfExists(
  path.join(rootDir, 'node_modules/@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz'),
  path.join(publicDir, 'ocr/lang/fra.traineddata.gz')
);

console.log('[sync-offline-assets] Offline PDF & OCR assets synced to public/.');
