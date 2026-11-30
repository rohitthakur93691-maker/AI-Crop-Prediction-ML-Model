import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { closeDb } from '../db/database.js';

let app;

beforeAll(() => {
  process.env.DB_PATH = ':memory:';
  app = createApp();
});

afterAll(() => {
  closeDb();
});

describe('AI Crop Advisor API', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/crops returns all 22 crops', async () => {
    const res = await request(app).get('/api/crops');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.crops).length).toBe(22);
    expect(res.body.crops.rice).toBeDefined();
  });

  it('POST /api/predict validates missing/invalid fields', async () => {
    const res = await request(app).post('/api/predict').send({ N: 80, ph: 18 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('POST /api/predict recommends rice and logs to SQLite history', async () => {
    const payload = {
      N: 82,
      P: 48,
      K: 40,
      temperature: 23.8,
      humidity: 82,
      ph: 6.4,
      rainfall: 235,
      location: 'Cuttack, Odisha',
    };

    const res = await request(app).post('/api/predict').send(payload);
    expect(res.status).toBe(200);
    expect(res.body.id).toBeGreaterThan(0);
    expect(res.body.topRecommendation.cropKey).toBe('rice');
    expect(res.body.topRecommendation.featureBreakdown.length).toBe(7);
    expect(res.body.topRecommendation.economicsAndRisk.isApproximate).toBe(true);
    expect(res.body.fertilizerPlan.nutrients.length).toBeGreaterThanOrEqual(3);
    expect(res.body.cropRotation.length).toBeGreaterThan(0);

    // Verify history & delete
    const histRes = await request(app).get('/api/history');
    expect(histRes.status).toBe(200);
    expect(histRes.body.items.length).toBeGreaterThanOrEqual(1);

    const delRes = await request(app).delete(`/api/history/${res.body.id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  it('GET /api/analytics returns ML comparison and usage stats', async () => {
    const res = await request(app).get('/api/analytics');
    expect(res.status).toBe(200);
    expect(res.body.ml.modelComparison.length).toBe(4);
    expect(res.body.ml.featureImportance.length).toBe(7);
  });

  it('POST /api/report/pdf returns a valid PDF buffer', async () => {
    const res = await request(app).post('/api/report/pdf').send({
      N: 40,
      P: 68,
      K: 80,
      temperature: 19,
      humidity: 17,
      ph: 7.3,
      rainfall: 80,
      location: 'Indore, MP',
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.body.slice(0, 4).toString()).toBe('%PDF');
  });
});
