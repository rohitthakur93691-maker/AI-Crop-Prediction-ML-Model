import React, { useEffect, useState } from 'react';
import { Trash2, Eye, Clock } from 'lucide-react';
import { api } from '../api/client.js';

export default function HistoryTab({ onLoadAdvisory }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .getHistory()
      .then((res) => setItems(res.items || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    await api.deleteHistoryItem(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleView = async (id) => {
    const full = await api.getHistoryItem(id);
    if (full?.advisory && onLoadAdvisory) {
      onLoadAdvisory(full.advisory);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading prediction history...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
        <Clock className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h3 className="font-semibold text-slate-700">No predictions saved yet</h3>
        <p className="text-xs text-slate-500 mt-1">
          Run a crop recommendation in the Advisor tab to see it logged in SQLite here.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
          <tr>
            <th className="px-4 py-3">Location</th>
            <th className="px-4 py-3">N-P-K / pH</th>
            <th className="px-4 py-3">Weather</th>
            <th className="px-4 py-3">Recommended</th>
            <th className="px-4 py-3">Est. Profit</th>
            <th className="px-4 py-3">Risk</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-800">{row.location || 'Custom'}</td>
              <td className="px-4 py-3 text-xs text-slate-600">
                {row.n}-{row.p}-{row.k} | pH {row.ph}
              </td>
              <td className="px-4 py-3 text-xs text-slate-600">
                {row.temperature}°C, {row.humidity}%, {row.rainfall}mm
              </td>
              <td className="px-4 py-3">
                <span className="font-semibold text-emerald-700 capitalize">{row.top_crop}</span>{' '}
                <span className="text-xs text-slate-500">({Math.round(row.confidence * 100)}%)</span>
              </td>
              <td className="px-4 py-3 text-xs font-medium text-slate-800">
                ~₹{Number(row.estimated_profit_inr).toLocaleString('en-IN')}
              </td>
              <td className="px-4 py-3 text-xs">{row.risk_level}</td>
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => handleView(row.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  onClick={() => handleDelete(row.id)}
                  className="inline-flex items-center p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
