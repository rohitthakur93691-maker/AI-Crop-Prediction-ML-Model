/**
 * Classification evaluation metrics & permutation feature importance.
 */

export function computeMetrics(yTrue, yPred, numClasses) {
  const confusion = Array.from({ length: numClasses }, () => new Array(numClasses).fill(0));
  let correct = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const t = yTrue[i];
    const p = yPred[i];
    if (t === p) correct++;
    if (t >= 0 && t < numClasses && p >= 0 && p < numClasses) {
      confusion[t][p]++;
    }
  }

  const accuracy = yTrue.length > 0 ? correct / yTrue.length : 0;

  let precisionSum = 0;
  let recallSum = 0;
  let f1Sum = 0;
  let validClasses = 0;

  for (let c = 0; c < numClasses; c++) {
    const tp = confusion[c][c];
    let fp = 0;
    let fn = 0;
    for (let k = 0; k < numClasses; k++) {
      if (k !== c) {
        fp += confusion[k][c];
        fn += confusion[c][k];
      }
    }
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    if (tp + fn > 0) {
      precisionSum += precision;
      recallSum += recall;
      f1Sum += f1;
      validClasses++;
    }
  }

  return {
    accuracy: Number(accuracy.toFixed(4)),
    precision: Number((validClasses > 0 ? precisionSum / validClasses : 0).toFixed(4)),
    recall: Number((validClasses > 0 ? recallSum / validClasses : 0).toFixed(4)),
    f1Score: Number((validClasses > 0 ? f1Sum / validClasses : 0).toFixed(4)),
    confusionMatrix: confusion,
  };
}

/**
 * Permutation importance: measures drop in accuracy when each feature column is shuffled.
 */
export function computePermutationImportance(predictFn, XTest, yTest, baselineAccuracy, featureNames) {
  const importances = [];
  const n = XTest.length;

  for (let col = 0; col < featureNames.length; col++) {
    // Deterministic rotation/permutation of column `col`
    const XPermuted = XTest.map((row, idx) => {
      const copy = [...row];
      const swapIdx = (idx * 37 + 13) % n;
      copy[col] = XTest[swapIdx][col];
      return copy;
    });

    const preds = predictFn(XPermuted);
    let correct = 0;
    for (let i = 0; i < n; i++) {
      if (preds[i] === yTest[i]) correct++;
    }
    const permAcc = correct / n;
    const drop = Math.max(0, baselineAccuracy - permAcc);
    importances.push({ feature: featureNames[col], rawDrop: drop });
  }

  const totalDrop = importances.reduce((sum, item) => sum + item.rawDrop, 0);
  return importances
    .map((item) => ({
      feature: item.feature,
      importance: Number((totalDrop > 0 ? item.rawDrop / totalDrop : 1 / featureNames.length).toFixed(4)),
    }))
    .sort((a, b) => b.importance - a.importance);
}
