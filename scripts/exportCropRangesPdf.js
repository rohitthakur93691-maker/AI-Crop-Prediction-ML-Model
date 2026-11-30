import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CROP_INFO_PATH = path.resolve(__dirname, '../data/crop_info.json');
const OUTPUT_PDF = path.resolve(__dirname, '../../crop_ranges_guide.pdf');

const cropInfo = JSON.parse(fs.readFileSync(CROP_INFO_PATH, 'utf-8'));

const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
const stream = fs.createWriteStream(OUTPUT_PDF);
doc.pipe(stream);

// Title
doc
  .fontSize(18)
  .fillColor('#15803d')
  .text('AI Crop Advisor — Optimal Soil & Weather Ranges (All 22 Crops)', { align: 'left' });
doc
  .fontSize(9.5)
  .fillColor('#4b5563')
  .text('Reference guide for Nitrogen (N), Phosphorus (P), Potassium (K) in kg/ha, Soil pH, Temperature (°C), Humidity (%), and Rainfall (mm).');
doc.moveDown(0.8);

const cols = [
  { label: 'Crop', width: 115 },
  { label: 'Season', width: 72 },
  { label: 'N (kg/ha)', width: 65 },
  { label: 'P (kg/ha)', width: 65 },
  { label: 'K (kg/ha)', width: 65 },
  { label: 'pH', width: 58 },
  { label: 'Temp (°C)', width: 65 },
  { label: 'Hum (%)', width: 65 },
  { label: 'Rain (mm)', width: 75 },
  { label: 'Water / Days', width: 85 },
];

const startX = 36;
const rowHeight = 20;

function drawHeader(y) {
  doc.rect(startX, y, cols.reduce((s, c) => s + c.width, 0), rowHeight).fill('#15803d');
  let x = startX;
  doc.fontSize(8.5).fillColor('#ffffff').font('Helvetica-Bold');
  for (const col of cols) {
    doc.text(col.label, x + 4, y + 6, { width: col.width - 8, align: 'left' });
    x += col.width;
  }
  doc.font('Helvetica');
  return y + rowHeight;
}

let y = drawHeader(doc.y);
const entries = Object.entries(cropInfo.crops);

entries.forEach(([_, crop], idx) => {
  if (y + rowHeight > doc.page.height - 40) {
    doc.addPage({ margin: 36, size: 'A4', layout: 'landscape' });
    y = drawHeader(36);
  }

  const totalW = cols.reduce((s, c) => s + c.width, 0);
  if (idx % 2 === 1) {
    doc.rect(startX, y, totalW, rowHeight).fill('#f1f5f9');
  }
  doc.rect(startX, y, totalW, rowHeight).strokeColor('#cbd5e1').lineWidth(0.5).stroke();

  const r = crop.idealRanges;
  const cells = [
    crop.name,
    crop.season,
    `${r.N[0]} – ${r.N[1]}`,
    `${r.P[0]} – ${r.P[1]}`,
    `${r.K[0]} – ${r.K[1]}`,
    `${r.ph[0]} – ${r.ph[1]}`,
    `${r.temperature[0]} – ${r.temperature[1]}`,
    `${r.humidity[0]} – ${r.humidity[1]}`,
    `${r.rainfall[0]} – ${r.rainfall[1]}`,
    `${crop.waterNeed} / ${crop.durationDays}d`,
  ];

  let x = startX;
  doc.fontSize(8).fillColor('#1e293b');
  cells.forEach((val, i) => {
    doc.text(val, x + 4, y + 6, { width: cols[i].width - 8, ellipsis: true });
    x += cols[i].width;
  });

  y += rowHeight;
});

doc.end();

stream.on('finish', () => {
  console.log(`Generated PDF at ${OUTPUT_PDF}`);
});
