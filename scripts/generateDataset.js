/**
 * Synthetic Crop Recommendation Dataset Generator
 *
 * Generates a realistic 2,200-row dataset (100 samples per crop across 22 crops)
 * modeled after the public Kaggle Crop Recommendation Dataset feature distributions
 * (N, P, K, temperature, humidity, ph, rainfall -> label).
 *
 * Note: This dataset is synthetically generated using Gaussian distributions around
 * typical agronomic ranges for each crop so the project runs deterministically offline
 * without external dataset download dependencies.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../data/crop_data.csv');

// Seeded PRNG (Mulberry32) for deterministic, reproducible dataset generation
function createRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng, mean, std, min, max) {
  let u1 = rng();
  while (u1 === 0) u1 = rng();
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  const val = mean + z * std;
  return Math.min(max, Math.max(min, val));
}

// Agronomic profiles: [mean, std, min, max]
const CROP_PROFILES = {
  rice:        { N: [80, 11, 60, 100], P: [48, 7, 35, 60],  K: [40, 4, 35, 45],   temp: [23.7, 2.0, 20, 27],   hum: [82, 2.5, 78, 86], ph: [6.4, 0.55, 5.0, 7.8], rain: [236, 28, 182, 298] },
  maize:       { N: [78, 11, 60, 100], P: [48, 7, 35, 60],  K: [20, 3, 15, 25],   temp: [22.4, 2.4, 18, 27],   hum: [65, 5.5, 55, 75], ph: [6.2, 0.45, 5.5, 7.0], rain: [85, 14, 60, 110] },
  chickpea:    { N: [40, 10, 20, 60],  P: [68, 7, 55, 80],  K: [80, 4, 75, 85],   temp: [18.9, 1.5, 17, 21],   hum: [17, 2.0, 14, 20], ph: [7.3, 0.55, 6.0, 8.8], rain: [80, 9, 65, 95] },
  kidneybeans: { N: [21, 10, 0, 40],   P: [68, 7, 55, 80],  K: [20, 3, 15, 25],   temp: [20.1, 2.0, 15, 25],   hum: [22, 2.0, 18, 25], ph: [5.7, 0.2, 5.5, 6.0],  rain: [106, 18, 60, 150] },
  pigeonpeas:  { N: [21, 10, 0, 40],   P: [68, 7, 55, 80],  K: [20, 3, 15, 25],   temp: [27.7, 4.0, 18, 37],   hum: [48, 9.0, 30, 70], ph: [5.8, 0.75, 4.5, 7.4], rain: [149, 25, 90, 198] },
  mothbeans:   { N: [21, 10, 0, 40],   P: [48, 7, 35, 60],  K: [20, 3, 15, 25],   temp: [28.2, 2.0, 24, 32],   hum: [53, 6.5, 40, 65], ph: [6.8, 1.1, 3.5, 9.8],  rain: [51, 12, 30, 75] },
  mungbean:    { N: [21, 10, 0, 40],   P: [48, 7, 35, 60],  K: [20, 3, 15, 25],   temp: [28.5, 1.1, 27, 30],   hum: [85, 2.5, 80, 90], ph: [6.7, 0.25, 6.2, 7.2], rain: [48, 6, 36, 60] },
  blackgram:   { N: [40, 10, 20, 60],  P: [67, 7, 55, 80],  K: [19, 3, 15, 25],   temp: [30.0, 2.2, 25, 35],   hum: [65, 2.5, 60, 70], ph: [7.1, 0.35, 6.5, 7.8], rain: [68, 5, 60, 75] },
  lentil:      { N: [19, 10, 0, 40],   P: [68, 7, 55, 80],  K: [19, 3, 15, 25],   temp: [24.5, 2.8, 18, 30],   hum: [65, 2.5, 60, 70], ph: [6.9, 0.45, 5.9, 7.8], rain: [46, 5, 35, 55] },
  pomegranate: { N: [19, 10, 0, 40],   P: [19, 7, 5, 30],   K: [40, 3, 35, 45],   temp: [21.8, 1.8, 18, 25],   hum: [90, 2.5, 85, 95], ph: [6.4, 0.45, 5.5, 7.2], rain: [108, 4, 102, 115] },
  banana:      { N: [100, 11, 80, 120],P: [82, 7, 70, 95],  K: [50, 3, 45, 55],   temp: [27.4, 1.4, 25, 30],   hum: [80, 2.5, 75, 85], ph: [6.0, 0.25, 5.5, 6.5], rain: [105, 8, 90, 120] },
  mango:       { N: [20, 10, 0, 40],   P: [27, 7, 15, 40],  K: [30, 3, 25, 35],   temp: [31.2, 2.2, 27, 36],   hum: [50, 2.5, 45, 55], ph: [5.8, 0.65, 4.5, 7.0], rain: [95, 4, 89, 101] },
  grapes:      { N: [23, 10, 0, 40],   P: [132, 7, 120,145],K: [200, 3, 195,205], temp: [23.8, 6.5, 9, 42],    hum: [82, 1.8, 80, 84], ph: [6.0, 0.25, 5.5, 6.5], rain: [70, 3, 65, 75] },
  watermelon:  { N: [99, 11, 80, 120], P: [17, 7, 5, 30],   K: [50, 3, 45, 55],   temp: [25.6, 0.9, 24, 27],   hum: [85, 2.5, 80, 90], ph: [6.5, 0.25, 6.0, 7.0], rain: [51, 5, 40, 60] },
  muskmelon:   { N: [100, 11, 80, 120],P: [18, 7, 5, 30],   K: [50, 3, 45, 55],   temp: [28.7, 0.7, 27, 30],   hum: [92, 1.8, 90, 95], ph: [6.4, 0.2, 6.0, 6.8],  rain: [25, 3, 20, 30] },
  apple:       { N: [21, 10, 0, 40],   P: [134, 7, 120,145],K: [200, 3, 195,205], temp: [22.6, 0.7, 21, 24],   hum: [92, 1.8, 90, 95], ph: [5.9, 0.25, 5.5, 6.5], rain: [113, 6, 100, 125] },
  orange:      { N: [20, 10, 0, 40],   P: [17, 7, 5, 30],   K: [10, 3, 5, 15],    temp: [22.8, 4.5, 10, 35],   hum: [92, 1.8, 90, 95], ph: [7.0, 0.45, 6.0, 8.0], rain: [110, 5, 100, 120] },
  papaya:      { N: [50, 11, 30, 70],  P: [59, 7, 45, 70],  K: [50, 3, 45, 55],   temp: [33.7, 4.5, 23, 44],   hum: [92, 1.8, 90, 95], ph: [6.7, 0.2, 6.5, 7.0],  rain: [143, 35, 40, 249] },
  coconut:     { N: [22, 10, 0, 40],   P: [17, 7, 5, 30],   K: [31, 3, 25, 35],   temp: [27.4, 1.1, 25, 30],   hum: [95, 1.8, 90, 100],ph: [6.0, 0.25, 5.5, 6.5], rain: [176, 22, 131, 225] },
  cotton:      { N: [118, 11, 100,140],P: [46, 7, 35, 60],  K: [20, 3, 15, 25],   temp: [24.0, 1.1, 22, 26],   hum: [80, 2.5, 75, 85], ph: [6.9, 0.55, 5.8, 8.0], rain: [80, 9, 60, 100] },
  jute:        { N: [78, 11, 60, 100], P: [47, 7, 35, 60],  K: [40, 3, 35, 45],   temp: [25.0, 1.1, 23, 27],   hum: [80, 4.5, 70, 90], ph: [6.7, 0.35, 6.0, 7.5], rain: [175, 14, 150, 200] },
  coffee:      { N: [101, 11, 80, 120],P: [29, 7, 15, 40],  K: [30, 3, 25, 35],   temp: [25.5, 1.4, 23, 28],   hum: [59, 4.5, 50, 70], ph: [6.8, 0.35, 6.0, 7.5], rain: [158, 20, 115, 200] }
};

export function generateDataset(samplesPerCrop = 100) {
  const rng = createRng(2026);
  const rows = ['N,P,K,temperature,humidity,ph,rainfall,label'];

  for (const [crop, p] of Object.entries(CROP_PROFILES)) {
    for (let i = 0; i < samplesPerCrop; i++) {
      const N = Math.round(gaussian(rng, ...p.N));
      const P = Math.round(gaussian(rng, ...p.P));
      const K = Math.round(gaussian(rng, ...p.K));
      const temp = gaussian(rng, ...p.temp).toFixed(2);
      const hum = gaussian(rng, ...p.hum).toFixed(2);
      const ph = gaussian(rng, ...p.ph).toFixed(2);
      const rain = gaussian(rng, ...p.rain).toFixed(2);
      rows.push(`${N},${P},${K},${temp},${hum},${ph},${rain},${crop}`);
    }
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, rows.join('\n') + '\n', 'utf-8');
  return { totalRows: rows.length - 1, crops: Object.keys(CROP_PROFILES).length, outputPath: OUTPUT_PATH };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = generateDataset(100);
  console.log(`Generated synthetic dataset: ${result.totalRows} rows across ${result.crops} crops at ${result.outputPath}`);
}
