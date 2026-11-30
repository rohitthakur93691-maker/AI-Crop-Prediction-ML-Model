import React, { useEffect, useState } from 'react';
import { Search, Droplets, Calendar } from 'lucide-react';
import { api } from '../api/client.js';

export default function CropsTab() {
  const [cropsData, setCropsData] = useState(null);
  const [query, setQuery] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('All');

  useEffect(() => {
    api.getCrops().then(setCropsData).catch(console.error);
  }, []);

  if (!cropsData) {
    return <div className="p-8 text-center text-slate-500">Loading 22 crops encyclopedia...</div>;
  }

  const entries = Object.entries(cropsData.crops).filter(([key, crop]) => {
    const matchesSearch =
      key.includes(query.toLowerCase()) ||
      crop.name.toLowerCase().includes(query.toLowerCase()) ||
      crop.description.toLowerCase().includes(query.toLowerCase());
    const matchesSeason =
      seasonFilter === 'All' || crop.season.toLowerCase().includes(seasonFilter.toLowerCase());
    return matchesSearch && matchesSeason;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search crops (e.g. rice, chickpea, cotton)..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {['All', 'Kharif', 'Rabi', 'Zaid', 'Perennial'].map((s) => (
            <button
              key={s}
              onClick={() => setSeasonFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                seasonFilter === s
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-500 italic px-1">{cropsData.metadata.disclaimer}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {entries.map(([key, crop]) => (
          <div
            key={key}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-800">{crop.name}</h3>
                  <div className="text-xs text-slate-500">
                    {crop.hindiName} • {crop.punjabiName}
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {crop.season}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-2.5">{crop.description}</p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" /> {crop.durationDays} days
                </span>
                <span className="flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" /> {crop.waterNeed} water
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-50 p-2 rounded-xl text-center">
                <div>
                  <div className="text-[10px] text-slate-400">Approx Yield</div>
                  <div className="font-semibold text-slate-700">~{crop.yieldPerAcreQuintals} qtl/ac</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Approx Cost</div>
                  <div className="font-semibold text-slate-700">
                    ~₹{crop.costPerAcreInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Approx Price</div>
                  <div className="font-semibold text-emerald-700">
                    ~₹{crop.marketPricePerQuintalInr}/qtl
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
