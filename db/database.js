import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/crop_advisor.db');

let dbInstance = null;

export function getDb(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbInstance) return dbInstance;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location TEXT,
      n REAL NOT NULL,
      p REAL NOT NULL,
      k REAL NOT NULL,
      temperature REAL NOT NULL,
      humidity REAL NOT NULL,
      ph REAL NOT NULL,
      rainfall REAL NOT NULL,
      top_crop TEXT NOT NULL,
      confidence REAL NOT NULL,
      risk_level TEXT NOT NULL,
      estimated_profit_inr INTEGER NOT NULL,
      advisory_json TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  dbInstance = db;
  return dbInstance;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function savePrediction(advisory, dbPath) {
  const db = getDb(dbPath);
  const { input, topRecommendation } = advisory;
  const stmt = db.prepare(`
    INSERT INTO predictions (
      location, n, p, k, temperature, humidity, ph, rainfall,
      top_crop, confidence, risk_level, estimated_profit_inr, advisory_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    input.location || 'Custom Field',
    input.N,
    input.P,
    input.K,
    input.temperature,
    input.humidity,
    input.ph,
    input.rainfall,
    topRecommendation.cropKey,
    topRecommendation.confidence,
    topRecommendation.economicsAndRisk.riskLevel,
    topRecommendation.economicsAndRisk.estimatedProfitInr,
    JSON.stringify(advisory)
  );

  return Number(info.lastInsertRowid);
}

export function getPredictionHistory(limit = 50, dbPath) {
  const db = getDb(dbPath);
  const rows = db
    .prepare(
      `SELECT id, location, n, p, k, temperature, humidity, ph, rainfall,
              top_crop, confidence, risk_level, estimated_profit_inr, created_at
       FROM predictions
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);
  return rows;
}

export function getPredictionById(id, dbPath) {
  const db = getDb(dbPath);
  const row = db.prepare('SELECT * FROM predictions WHERE id = ?').get(id);
  if (!row) return null;
  return {
    ...row,
    advisory: JSON.parse(row.advisory_json),
  };
}

export function deletePredictionById(id, dbPath) {
  const db = getDb(dbPath);
  const info = db.prepare('DELETE FROM predictions WHERE id = ?').run(id);
  return info.changes > 0;
}

export function getAnalyticsStats(dbPath) {
  const db = getDb(dbPath);
  const totalRow = db.prepare('SELECT COUNT(*) as total, AVG(confidence) as avgConfidence FROM predictions').get();
  const cropDist = db
    .prepare(
      `SELECT top_crop as crop, COUNT(*) as count
       FROM predictions
       GROUP BY top_crop
       ORDER BY count DESC
       LIMIT 10`
    )
    .all();

  const riskDist = db
    .prepare(
      `SELECT risk_level as riskLevel, COUNT(*) as count
       FROM predictions
       GROUP BY risk_level`
    )
    .all();

  return {
    totalPredictions: totalRow.total || 0,
    avgConfidencePercent: totalRow.avgConfidence ? Math.round(totalRow.avgConfidence * 100) : 0,
    cropDistribution: cropDist,
    riskDistribution: riskDist,
  };
}
