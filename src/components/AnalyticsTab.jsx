import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { Cpu, Database, BarChart3 } from 'lucide-react';
import { api } from '../api/client.js';

export default function AnalyticsTab() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAnalytics()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <div className="p-6 bg-rose-50 text-rose-700 rounded-2xl">{error}</div>;
  }
  if (!data) {
    return <div className="p-8 text-center text-slate-500">Loading ML & Usage Analytics...</div>;
  }

  const { ml, usage } = data;
  const chartModels = ml.modelComparison.map((m) => ({
    name: m.name.replace(' (CART)', '').replace(' (60 trees)', '').replace(' (k=5)', ''),
    Accuracy: Number((m.accuracy * 100).toFixed(1)),
    Precision: Number((m.precision * 100).toFixed(1)),
    F1: Number((m.f1Score * 100).toFixed(1)),
  }));

  const featureData = ml.featureImportance.map((f) => ({
    feature: f.feature,
    importance: Number((f.importance * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium uppercase">
            <Cpu className="w-4 h-4 text-emerald-600" /> Active Production Model
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">{ml.bestModelName}</div>
          <div className="text-xs text-slate-500 mt-1">
            Trained on {ml.datasetInfo.trainRows} samples, tested on {ml.datasetInfo.testRows} (80/20 stratified)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium uppercase">
            <Database className="w-4 h-4 text-emerald-600" /> Dataset Coverage
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">
            {ml.datasetInfo.numCrops} Crops • {ml.datasetInfo.totalRows} Rows
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Synthetic agronomic dataset (7 NPK + climate features)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500 text-xs font-medium uppercase">
            <BarChart3 className="w-4 h-4 text-emerald-600" /> SQLite Logged Queries
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">{usage.totalPredictions}</div>
          <div className="text-xs text-slate-500 mt-1">
            Avg. AI Confidence: {usage.avgConfidencePercent}%
          </div>
        </div>
      </div>

      {/* Model Comparison Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-4">
            Node.js ML Algorithm Comparison (%)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartModels}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Accuracy" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Precision" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="F1" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-4">
            Permutation Feature Importance (%)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={featureData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" unit="%" tick={{ fontSize: 11 }} />
                <YAxis dataKey="feature" type="category" width={85} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${v}%`, 'Importance']} />
                <Bar dataKey="importance" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Metrics Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
        <h3 className="font-semibold text-slate-800 mb-3">Evaluation Metrics Table</h3>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
            <tr>
              <th className="px-4 py-2.5">Algorithm</th>
              <th className="px-4 py-2.5">Accuracy</th>
              <th className="px-4 py-2.5">Macro Precision</th>
              <th className="px-4 py-2.5">Macro Recall</th>
              <th className="px-4 py-2.5">Macro F1</th>
              <th className="px-4 py-2.5">Train + Eval (ms)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ml.modelComparison.map((m) => (
              <tr key={m.name} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-800">{m.name}</td>
                <td className="px-4 py-2.5 font-semibold text-emerald-700">
                  {(m.accuracy * 100).toFixed(2)}%
                </td>
                <td className="px-4 py-2.5">{(m.precision * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5">{(m.recall * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5">{(m.f1Score * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5 text-slate-500">{m.trainMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
