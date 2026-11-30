import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RandomForestClassifier } from 'ml-random-forest';
import { FEATURE_NAMES, transformSingle } from './preprocess.js';
import { trainAllModels } from './train.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_PATH = path.resolve(__dirname, './model_artifacts.json');
const CROP_INFO_PATH = path.resolve(__dirname, '../data/crop_info.json');

let cachedArtifacts = null;
let cachedRfModel = null;
let cachedCropInfo = null;

function ensureLoaded() {
  if (!cachedArtifacts) {
    if (!fs.existsSync(ARTIFACTS_PATH)) {
      cachedArtifacts = trainAllModels();
    } else {
      cachedArtifacts = JSON.parse(fs.readFileSync(ARTIFACTS_PATH, 'utf-8'));
    }
    cachedRfModel = RandomForestClassifier.load(cachedArtifacts.randomForestModel);
  }
  if (!cachedCropInfo) {
    cachedCropInfo = JSON.parse(fs.readFileSync(CROP_INFO_PATH, 'utf-8'));
  }
  return { artifacts: cachedArtifacts, rf: cachedRfModel, cropInfo: cachedCropInfo };
}

export function getModelMetadata() {
  const { artifacts } = ensureLoaded();
  const { randomForestModel: _rf, ...publicMetadata } = artifacts;
  return publicMetadata;
}

export function getAllCropsInfo() {
  const { cropInfo } = ensureLoaded();
  return cropInfo;
}

const FEATURE_LABELS = {
  N: { label: 'Nitrogen (N)', unit: 'kg/ha' },
  P: { label: 'Phosphorus (P)', unit: 'kg/ha' },
  K: { label: 'Potassium (K)', unit: 'kg/ha' },
  temperature: { label: 'Temperature', unit: '°C' },
  humidity: { label: 'Humidity', unit: '%' },
  ph: { label: 'Soil pH', unit: '' },
  rainfall: { label: 'Rainfall', unit: 'mm' },
};

function evaluateFeatureMatch(feature, value, range) {
  const [min, max] = range;
  const span = Math.max(1, max - min);

  if (value >= min && value <= max) {
    return {
      feature,
      label: FEATURE_LABELS[feature].label,
      unit: FEATURE_LABELS[feature].unit,
      actual: value,
      idealMin: min,
      idealMax: max,
      status: 'Optimal',
      matchPercent: 100,
      explanation: `${FEATURE_LABELS[feature].label} (${value}${FEATURE_LABELS[feature].unit ? ' ' + FEATURE_LABELS[feature].unit : ''}) is within the ideal range (${min}–${max}).`,
    };
  }

  const diff = value < min ? min - value : value - max;
  const ratio = diff / span;
  const matchPercent = Math.max(10, Math.round(100 - ratio * 65));
  const direction = value < min ? 'Low' : 'High';
  const severity = ratio <= 0.35 ? `Slightly ${direction}` : direction;

  return {
    feature,
    label: FEATURE_LABELS[feature].label,
    unit: FEATURE_LABELS[feature].unit,
    actual: value,
    idealMin: min,
    idealMax: max,
    status: severity,
    matchPercent,
    explanation: `${FEATURE_LABELS[feature].label} (${value}${FEATURE_LABELS[feature].unit ? ' ' + FEATURE_LABELS[feature].unit : ''}) is ${severity.toLowerCase()} compared to ideal (${min}–${max}).`,
  };
}

function buildFertilizerPlan(input, cropMeta) {
  const ranges = cropMeta.idealRanges;
  const recommendations = [];

  const nMid = (ranges.N[0] + ranges.N[1]) / 2;
  const pMid = (ranges.P[0] + ranges.P[1]) / 2;
  const kMid = (ranges.K[0] + ranges.K[1]) / 2;

  const nGap = Math.round(nMid - input.N);
  const pGap = Math.round(pMid - input.P);
  const kGap = Math.round(kMid - input.K);

  if (nGap > 15) {
    const ureaKgPerAcre = Math.round((nGap / 2.47) / 0.46);
    recommendations.push({
      nutrient: 'Nitrogen (N)',
      status: 'Deficient',
      advice: `Apply ~${ureaKgPerAcre} kg/acre Urea (46% N) in 2–3 split doses or supplement with Vermicompost / Neem-coated Urea.`,
    });
  } else if (nGap < -20) {
    recommendations.push({
      nutrient: 'Nitrogen (N)',
      status: 'Surplus',
      advice: 'Soil already has high Nitrogen. Reduce basal Urea to avoid excessive leafy growth and lodging.',
    });
  } else {
    recommendations.push({
      nutrient: 'Nitrogen (N)',
      status: 'Balanced',
      advice: 'Nitrogen level is well-suited. Maintain with standard basal organic manure.',
    });
  }

  if (pGap > 12) {
    const dapKgPerAcre = Math.round((pGap / 2.47) / 0.46);
    recommendations.push({
      nutrient: 'Phosphorus (P)',
      status: 'Deficient',
      advice: `Apply ~${dapKgPerAcre} kg/acre DAP (or Single Super Phosphate) at sowing for strong root establishment.`,
    });
  } else {
    recommendations.push({
      nutrient: 'Phosphorus (P)',
      status: 'Balanced',
      advice: 'Phosphorus level is adequate for root and flowering development.',
    });
  }

  if (kGap > 12) {
    const mopKgPerAcre = Math.round((kGap / 2.47) / 0.60);
    recommendations.push({
      nutrient: 'Potassium (K)',
      status: 'Deficient',
      advice: `Apply ~${mopKgPerAcre} kg/acre Muriate of Potash (MOP) to improve drought tolerance and grain/fruit quality.`,
    });
  } else {
    recommendations.push({
      nutrient: 'Potassium (K)',
      status: 'Balanced',
      advice: 'Potassium level is adequate for crop vigor and disease resistance.',
    });
  }

  if (input.ph < 5.5) {
    recommendations.push({
      nutrient: 'Soil pH',
      status: 'Acidic',
      advice: 'Soil is acidic (pH < 5.5). Apply agricultural lime (dolomite/limestone) 2–3 weeks before sowing.',
    });
  } else if (input.ph > 8.0) {
    recommendations.push({
      nutrient: 'Soil pH',
      status: 'Alkaline',
      advice: 'Soil is alkaline (pH > 8.0). Apply Gypsum and incorporate organic compost / green manure.',
    });
  }

  return {
    summaryNote: cropMeta.fertilizerNote,
    nutrients: recommendations,
  };
}

function buildEconomicsAndRisk(cropMeta, confidence, featureBreakdown) {
  const avgMatch = featureBreakdown.reduce((s, f) => s + f.matchPercent, 0) / featureBreakdown.length;
  const yieldFactor = 0.8 + (avgMatch / 100) * 0.25; // 0.80 to 1.05

  const estimatedYieldQuintals = Number((cropMeta.yieldPerAcreQuintals * yieldFactor).toFixed(1));
  const estimatedRevenueInr = Math.round(estimatedYieldQuintals * cropMeta.marketPricePerQuintalInr);
  const estimatedCostInr = cropMeta.costPerAcreInr;
  const estimatedProfitInr = estimatedRevenueInr - estimatedCostInr;
  const roiPercent = Math.round((estimatedProfitInr / estimatedCostInr) * 100);

  const riskFactors = featureBreakdown
    .filter((f) => f.status !== 'Optimal')
    .map((f) => f.explanation);

  let riskLevel = 'Low';
  if (confidence < 0.45 || avgMatch < 60) {
    riskLevel = 'High';
  } else if (confidence < 0.72 || avgMatch < 80 || riskFactors.length >= 2) {
    riskLevel = 'Medium';
  }

  return {
    isApproximate: true,
    unit: 'per acre',
    currency: 'INR',
    estimatedYieldQuintals,
    marketPricePerQuintalInr: cropMeta.marketPricePerQuintalInr,
    estimatedRevenueInr,
    estimatedCostInr,
    estimatedProfitInr,
    roiPercent,
    riskLevel,
    riskFactors,
    disclaimer: 'Approximate estimates based on typical Indian MSP/mandi averages. Actual returns depend on variety, weather, and local market prices.',
  };
}

function buildRotationPlan(cropKey, cropInfo) {
  const cropMeta = cropInfo.crops[cropKey];
  const nextKeys = cropMeta.rotationNext || [];
  return nextKeys
    .filter((k) => cropInfo.crops[k])
    .map((k) => {
      const next = cropInfo.crops[k];
      const isLegume = ['chickpea', 'lentil', 'mungbean', 'blackgram', 'pigeonpeas', 'kidneybeans', 'mothbeans'].includes(k);
      return {
        cropKey: k,
        name: next.name,
        season: next.season,
        durationDays: next.durationDays,
        waterNeed: next.waterNeed,
        benefit: isLegume
          ? 'Legume crop that naturally fixes atmospheric nitrogen, replenishing soil fertility and breaking pest cycles.'
          : 'Diversifies root depth and nutrient uptake while maintaining farm cash flow across seasons.',
      };
    });
}

export function predictCropAdvisory(input) {
  const { artifacts, rf, cropInfo } = ensureLoaded();
  const vector = FEATURE_NAMES.map((f) => Number(input[f]));
  const scaled = transformSingle(vector, artifacts.scaler);

  // Compute class probabilities from Random Forest
  const rawProbs = artifacts.classes.map((cls, idx) => {
    const probArr = rf.predictProbability([scaled], idx);
    return {
      cropKey: cls,
      rawProb: Array.isArray(probArr) ? probArr[0] : 0,
    };
  });

  const totalProb = rawProbs.reduce((s, p) => s + p.rawProb, 0) || 1;
  const enriched = rawProbs.map((p) => {
    const confidence = Number((p.rawProb / totalProb).toFixed(4));
    const meta = cropInfo.crops[p.cropKey];
    const featureBreakdown = FEATURE_NAMES.map((f) =>
      evaluateFeatureMatch(f, Number(input[f]), meta.idealRanges[f])
    );
    const avgMatchPercent = Math.round(
      featureBreakdown.reduce((s, f) => s + f.matchPercent, 0) / featureBreakdown.length
    );

    return {
      cropKey: p.cropKey,
      name: meta.name,
      hindiName: meta.hindiName,
      punjabiName: meta.punjabiName,
      confidence,
      confidencePercent: Math.round(confidence * 100),
      avgMatchPercent,
      season: meta.season,
      waterNeed: meta.waterNeed,
      durationDays: meta.durationDays,
      description: meta.description,
      featureBreakdown,
      economicsAndRisk: buildEconomicsAndRisk(meta, confidence, featureBreakdown),
    };
  });

  // Rank primarily by ML confidence, breaking ties by agronomic match %
  enriched.sort((a, b) => {
    if (b.confidencePercent !== a.confidencePercent) {
      return b.confidencePercent - a.confidencePercent;
    }
    return b.avgMatchPercent - a.avgMatchPercent;
  });

  const top3 = enriched.slice(0, 3);

  const primary = top3[0];
  const primaryMeta = cropInfo.crops[primary.cropKey];

  return {
    input: {
      N: Number(input.N),
      P: Number(input.P),
      K: Number(input.K),
      temperature: Number(input.temperature),
      humidity: Number(input.humidity),
      ph: Number(input.ph),
      rainfall: Number(input.rainfall),
      location: input.location || null,
    },
    modelUsed: artifacts.bestModelName,
    topRecommendation: primary,
    alternatives: top3.slice(1),
    fertilizerPlan: buildFertilizerPlan(input, primaryMeta),
    cropRotation: buildRotationPlan(primary.cropKey, cropInfo),
    generatedAt: new Date().toISOString(),
  };
}
