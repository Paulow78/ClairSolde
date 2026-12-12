import { jsPDF } from 'jspdf';

const SAMPLE_ROWS = [
  { date: '02/11/2026', label: 'VIR SEPA RECU SALAIRE NOVEMBRE', debit: '', credit: '2 850,00' },
  { date: '04/11/2026', label: 'PRLV FONCIA LOYER APPARTEMENT', debit: '840,00', credit: '' },
  { date: '05/11/2026', label: 'PRLV EDF ELECTRICITE MENSUEL', debit: '78,40', credit: '' },
  { date: '07/11/2026', label: 'CB CARREFOUR MARKET LYON', debit: '94,65', credit: '' },
  { date: '09/11/2026', label: 'CB NETFLIX.COM ABONNEMENT', debit: '13,49', credit: '' },
  { date: '11/11/2026', label: 'CB SNCF CONNECT TGV PARIS', debit: '69,00', credit: '' },
  { date: '14/11/2026', label: 'CB BRASSERIE LES HALLES', debit: '38,50', credit: '' },
  { date: '16/11/2026', label: 'CB PHARMACIE REPUBLIQUE', debit: '22,80', credit: '' },
  { date: '18/11/2026', label: 'VIR SEPA RECU REMBOURSEMENT MUTUELLE', debit: '', credit: '42,50' },
  { date: '20/11/2026', label: 'VIR INTERNE VERS LIVRET A', debit: '300,00', credit: '' },
  { date: '22/11/2026', label: 'CB BOULANGERIE ARTISANALE', debit: '11,20', credit: '' },
  { date: '25/11/2026', label: 'PRLV FREE MOBILE FORFAIT', debit: '19,99', credit: '' },
];

/**
 * Génère un véritable relevé bancaire PDF multi-colonnes en local
 * pour permettre à l'utilisateur de tester l'import PDF immédiatement.
 */
export function generateSampleStatementPdf(bankName = 'BNP PARIBAS'): File {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(bankName, 40, 50);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('RELEVE DE COMPTE DE DEPOTS — PERIODE DU 01/11/2026 AU 30/11/2026', 40, 72);
  doc.text('IBAN : FR76 3000 4012 3400 0102 3456 789', 40, 88);

  doc.setDrawColor(180);
  doc.line(40, 102, 555, 102);

  doc.setFont('helvetica', 'bold');
  doc.text('DATE', 40, 120);
  doc.text('LIBELLE OPERATION', 120, 120);
  doc.text('DEBIT', 410, 120);
  doc.text('CREDIT', 495, 120);
  doc.line(40, 127, 555, 127);

  doc.setFont('helvetica', 'normal');
  doc.text('ANCIEN SOLDE AU 31/10/2026', 120, 146);
  doc.text('1 945,30', 495, 146);

  let y = 170;
  for (const row of SAMPLE_ROWS) {
    doc.text(row.date, 40, y);
    doc.text(row.label, 120, y);
    if (row.debit) doc.text(row.debit, 410, y);
    if (row.credit) doc.text(row.credit, 495, y);
    y += 22;
  }

  doc.line(40, y + 6, 555, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.text('NOUVEAU SOLDE AU 30/11/2026', 120, y + 26);
  doc.text('3 349,77', 495, y + 26);

  const blob = doc.output('blob');
  return new File([blob], `Releve_${bankName.replace(/\s+/g, '_')}_Nov2026.pdf`, {
    type: 'application/pdf',
  });
}

/**
 * Génère une image PNG haute résolution d'un relevé bancaire
 * pour tester l'OCR 100% local (Tesseract français) en un clic.
 */
export async function generateSampleStatementImage(bankName = 'BOURSOBANK'): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 820;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(`${bankName} — RELEVE DE COMPTE`, 50, 70);

  ctx.font = '20px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Période : Novembre 2026   |   IBAN : FR76 4061 8802 1234 5678 9012 345', 50, 110);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(50, 132);
  ctx.lineTo(1150, 132);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillText('DATE', 50, 168);
  ctx.fillText('OPERATION', 220, 168);
  ctx.fillText('MONTANT EUR', 920, 168);

  const imgRows = [
    ['03/11/2026', 'VIR SEPA RECU SALAIRE MENSUEL', '+2 420,00'],
    ['05/11/2026', 'PRLV LOYER RESIDENCE', '-720,00'],
    ['08/11/2026', 'CB E.LECLERC COURSES', '-86,40'],
    ['10/11/2026', 'CB SPOTIFY PREMIUM', '-11,12'],
    ['13/11/2026', 'CB RATP NAVIGO MENSUEL', '-86,40'],
    ['17/11/2026', 'CB UBER EATS LIVRAISON', '-29,90'],
    ['21/11/2026', 'CB PHARMACIE DU CENTRE', '-19,50'],
    ['24/11/2026', 'VIR INTERNE LIVRET A', '-250,00'],
  ];

  ctx.font = '22px Arial, sans-serif';
  let y = 225;
  for (const [date, label, amount] of imgRows) {
    ctx.fillStyle = '#1E293B';
    ctx.fillText(date, 50, y);
    ctx.fillText(label, 220, y);
    ctx.fillText(amount, 940, y);
    y += 58;
  }

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/png')
  );
  return new File([blob], `Capture_Releve_${bankName}_Nov2026.png`, { type: 'image/png' });
}
