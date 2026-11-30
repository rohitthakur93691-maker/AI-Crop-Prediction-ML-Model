import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DecisionTreeClassifier } from 'ml-cart';
import KNN from 'ml-knn';
import { GaussianNB } from 'ml-naivebayes';
import { RandomForestClassifier } from 'ml-random-forest';

import { generateDataset } from '../scripts/generateDataset.js';
import {
  FEATURE_NAMES,
  loadCropCsv,
  stratifiedSplit,
  fitMinMaxScaler,
  transformWithScaler,
} from './preprocess.js';
import { computeMetrics, computePermutationImportance } from './metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.resolve(__dirname, '../data/crop_data.csv');
const ARTIFACTS_PATH = path.resolve(__dirname, './model_artifacts.json');

export function trainAllModels() {
  if (!fs.existsSync(CSV_PATH)) {
    console.log('crop_data.csv not found, generating synthetic dataset...');
    generateDataset(100);
  }

  const { X, y, classes } = loadCropCsv(CSV_PATH);
  const { XTrain, yTrain, XTest, yTest } = stratifiedSplit(X, y, 0.2, 42);

  const scaler = fitMinMaxScaler(XTrain);
  const XTrainScaled = transformWithScaler(XTrain, scaler);
  const XTestScaled = transformWithScaler(XTest, scaler);

  const results = [];

  // 1. Decision Tree (CART)
  {
    const t0 = performance.now();
    const dt = new DecisionTreeClassifier({ gainFunction: 'gini', maxDepth: 15, minNumSamples: 3 });
    dt.train(XTrainScaled, yTrain);
    const preds = dt.predict(XTestScaled);
    const trainMs = Math.round(performance.now() - t0);
    const m = computeMetrics(yTest, preds, classes.length);
    results.push({ name: 'Decision Tree (CART)', trainMs, ...m });
  }

  // 2. K-Nearest Neighbors (KNN)
  {
    const t0 = performance.now();
    const knn = new KNN(XTrainScaled, yTrain, { k: 5 });
    const preds = knn.predict(XTestScaled);
    const trainMs = Math.round(performance.now() - t0);
    const m = computeMetrics(yTest, preds, classes.length);
    results.push({ name: 'K-Nearest Neighbors (k=5)', trainMs, ...m });
  }

  // 3. Gaussian Naive Bayes
  {
    const t0 = performance.now();
    const nb = new GaussianNB();
    nb.train(XTrainScaled, yTrain);
    const preds = nb.predict(XTestScaled);
    const trainMs = Math.round(performance.now() - t0);
    const m = computeMetrics(yTest, preds, classes.length);
    results.push({ name: 'Gaussian Naive Bayes', trainMs, ...m });
  }

  // 4. Random Forest
  const rfStart = performance.now();
  const rf = new RandomForestClassifier({
    seed: 42,
    maxFeatures: 3,
    replacement: true,
    nEstimators: 60,
    treeOptions: { maxDepth: 16, minNumSamples: 2 },
  });
  rf.train(XTrainScaled, yTrain);
  const rfPreds = rf.predict(XTestScaled);
  const rfTrainMs = Math.round(performance.now() - rfStart);
  const rfMetrics = computeMetrics(yTest, rfPreds, classes.length);
  results.push({ name: 'Random Forest (60 trees)', trainMs: rfTrainMs, ...rfMetrics });

  // Feature importance using permutation on Random Forest
  const featureImportance = computePermutationImportance(
    (mat) => rf.predict(mat),
    XTestScaled,
    yTest,
    rfMetrics.accuracy,
    FEATURE_NAMES
  );

  // Sort comparison by accuracy desc
  const comparisonSummary = results
    .map(({ confusionMatrix: _cm, ...rest }) => rest)
    .sort((a, b) => b.accuracy - a.accuracy);

  const artifacts = {
    trainedAt: new Date().toISOString(),
    datasetInfo: {
      totalRows: X.length,
      trainRows: XTrain.length,
      testRows: XTest.length,
      numCrops: classes.length,
      isSynthetic: true,
    },
    featureNames: FEATURE_NAMES,
    classes,
    scaler,
    bestModelName: 'Random Forest (60 trees)',
    modelComparison: comparisonSummary,
    featureImportance,
    confusionMatrix: rfMetrics.confusionMatrix,
    randomForestModel: rf.toJSON(),
  };

  fs.writeFileSync(ARTIFACTS_PATH, JSON.stringify(artifacts), 'utf-8');
  return artifacts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const artifacts = trainAllModels();
  console.log('\n=== AI Crop Advisor — Model Training Summary ===');
  console.log(`Dataset: ${artifacts.datasetInfo.totalRows} rows (${artifacts.datasetInfo.trainRows} train / ${artifacts.datasetInfo.testRows} test), ${artifacts.datasetInfo.numCrops} crops`);
  console.table(artifacts.modelComparison);
  console.log('\nFeature Importance:');
  console.table(artifacts.featureImportance);
  console.log(`\nSaved model artifacts to ${ARTIFACTS_PATH}`);
}
