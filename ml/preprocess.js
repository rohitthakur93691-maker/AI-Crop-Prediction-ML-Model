import fs from 'node:fs';

export const FEATURE_NAMES = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall'];

/**
 * Deterministic seeded PRNG for reproducible stratified split.
 */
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

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Load and parse crop_data.csv into { X, yLabels, classes, labelToIndex }.
 */
export function loadCropCsv(csvPath) {
  const raw = fs.readFileSync(csvPath, 'utf-8').trim();
  const lines = raw.split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  const labelIdx = headers.indexOf('label');
  const featureIndices = FEATURE_NAMES.map((f) => headers.indexOf(f));

  if (labelIdx === -1 || featureIndices.some((idx) => idx === -1)) {
    throw new Error(`Invalid CSV headers in ${csvPath}. Expected ${FEATURE_NAMES.join(', ')}, label`);
  }

  const X = [];
  const yLabels = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split(',');
    if (cols.length < headers.length) continue;

    const features = featureIndices.map((idx) => Number(cols[idx]));
    if (features.some((v) => Number.isNaN(v))) continue;

    X.push(features);
    yLabels.push(cols[labelIdx].trim());
  }

  const classes = Array.from(new Set(yLabels)).sort();
  const labelToIndex = Object.fromEntries(classes.map((c, i) => [c, i]));
  const y = yLabels.map((lbl) => labelToIndex[lbl]);

  return { X, y, yLabels, classes, labelToIndex };
}

/**
 * Perform an 80/20 stratified train/test split by class.
 */
export function stratifiedSplit(X, y, testRatio = 0.2, seed = 42) {
  const rng = createRng(seed);
  const byClass = new Map();

  for (let i = 0; i < y.length; i++) {
    const cls = y[i];
    if (!byClass.has(cls)) byClass.set(cls, []);
    byClass.get(cls).push(i);
  }

  const trainIndices = [];
  const testIndices = [];

  for (const indices of byClass.values()) {
    shuffleInPlace(indices, rng);
    const testCount = Math.max(1, Math.round(indices.length * testRatio));
    testIndices.push(...indices.slice(0, testCount));
    trainIndices.push(...indices.slice(testCount));
  }

  shuffleInPlace(trainIndices, rng);
  shuffleInPlace(testIndices, rng);

  return {
    XTrain: trainIndices.map((i) => X[i]),
    yTrain: trainIndices.map((i) => y[i]),
    XTest: testIndices.map((i) => X[i]),
    yTest: testIndices.map((i) => y[i]),
  };
}

/**
 * Fit Min-Max scaler on training data and return { min, max }.
 */
export function fitMinMaxScaler(XTrain) {
  const numFeatures = XTrain[0].length;
  const min = new Array(numFeatures).fill(Infinity);
  const max = new Array(numFeatures).fill(-Infinity);

  for (const row of XTrain) {
    for (let j = 0; j < numFeatures; j++) {
      if (row[j] < min[j]) min[j] = row[j];
      if (row[j] > max[j]) max[j] = row[j];
    }
  }

  return { min, max };
}

/**
 * Transform feature matrix or single vector using fitted Min-Max scaler.
 */
export function transformWithScaler(X, scaler) {
  const { min, max } = scaler;
  return X.map((row) =>
    row.map((val, j) => {
      const range = max[j] - min[j];
      return range === 0 ? 0 : (val - min[j]) / range;
    })
  );
}

export function transformSingle(row, scaler) {
  const { min, max } = scaler;
  return row.map((val, j) => {
    const range = max[j] - min[j];
    return range === 0 ? 0 : (val - min[j]) / range;
  });
}
