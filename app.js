import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';

import { predictCropAdvisory, getModelMetadata, getAllCropsInfo } from './ml/predict.js';
import {
  savePrediction,
  getPredictionHistory,
  getPredictionById,
  deletePredictionById,
  getAnalyticsStats,
} from './db/database.js';
import { fetchWeatherForLocation, INDIAN_REGION_PRESETS } from './services/weatherService.js';
import { generateAdvisoryPdfBuffer } from './services/pdfService.js';
import { swaggerSpec } from './docs/swagger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const REQUIRED_FIELDS = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall'];

function validatePredictInput(body) {
  if (!body || typeof body !== 'object') return 'Request body must be a JSON object.';
  for (const field of REQUIRED_FIELDS) {
    const val = Number(body[field]);
    if (body[field] === undefined || body[field] === null || body[field] === '' || Number.isNaN(val)) {
      return `Missing or invalid numeric field: ${field}`;
    }
  }
  if (Number(body.ph) < 0 || Number(body.ph) > 14) return 'Soil pH must be between 0 and 14.';
  if (Number(body.humidity) < 0 || Number(body.humidity) > 100) return 'Humidity must be between 0 and 100%.';
  if (Number(body.rainfall) < 0) return 'Rainfall cannot be negative.';
  return null;
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // Swagger API Docs
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ai-crop-advisor', timestamp: new Date().toISOString() });
  });

  app.post('/api/predict', (req, res) => {
    const error = validatePredictInput(req.body);
    if (error) {
      return res.status(400).json({ error });
    }
    try {
      const advisory = predictCropAdvisory(req.body);
      const id = savePrediction(advisory);
      return res.json({ id, ...advisory });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Prediction failed' });
    }
  });

  app.get('/api/crops', (_req, res) => {
    res.json(getAllCropsInfo());
  });

  app.get('/api/crops/:name', (req, res) => {
    const all = getAllCropsInfo();
    const key = req.params.name.toLowerCase();
    if (!all.crops[key]) {
      return res.status(404).json({ error: `Crop '${key}' not found` });
    }
    return res.json({ key, ...all.crops[key], disclaimer: all.metadata.disclaimer });
  });

  app.get('/api/weather', async (req, res) => {
    const { city, lat, lon } = req.query;
    const weather = await fetchWeatherForLocation({ city, lat, lon });
    res.json({ ...weather, presets: INDIAN_REGION_PRESETS });
  });

  app.get('/api/analytics', (_req, res) => {
    const mlMetadata = getModelMetadata();
    const dbStats = getAnalyticsStats();
    res.json({
      ml: mlMetadata,
      usage: dbStats,
    });
  });

  app.get('/api/history', (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const history = getPredictionHistory(limit);
    res.json({ items: history });
  });

  app.get('/api/history/:id', (req, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid ID' });
    const item = getPredictionById(id);
    if (!item) return res.status(404).json({ error: 'Record not found' });
    return res.json(item);
  });

  app.delete('/api/history/:id', (req, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid ID' });
    const deleted = deletePredictionById(id);
    if (!deleted) return res.status(404).json({ error: 'Record not found' });
    return res.json({ deleted: true, id });
  });

  app.post('/api/report/pdf', async (req, res) => {
    try {
      const advisory = req.body?.topRecommendation ? req.body : predictCropAdvisory(req.body);
      const pdfBuffer = await generateAdvisoryPdfBuffer(advisory);
      const cropSlug = advisory.topRecommendation?.cropKey || 'crop';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="ai-crop-advisor-${cropSlug}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err) {
      return res.status(400).json({ error: err.message || 'Failed to generate PDF report' });
    }
  });

  // Serve built React client in production
  const clientDist = path.resolve(__dirname, '../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}
