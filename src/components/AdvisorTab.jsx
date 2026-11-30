import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Sprout,
  CloudRain,
  MapPin,
  Download,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  Droplets,
  Calendar,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { api } from '../api/client.js';

const FIELD_PRESETS = [
  {
    label: 'Odisha Paddy Belt',
    values: { N: 82, P: 48, K: 40, temperature: 24.0, humidity: 82, ph: 6.4, rainfall: 230, location: 'Cuttack, Odisha' },
  },
  {
    label: 'Punjab Cotton-Maize',
    values: { N: 115, P: 46, K: 20, temperature: 24.2, humidity: 80, ph: 6.9, rainfall: 82, location: 'Ludhiana, Punjab' },
  },
  {
    label: 'MP Chickpea (Rabi)',
    values: { N: 40, P: 68, K: 80, temperature: 19.0, humidity: 17, ph: 7.3, rainfall: 80, location: 'Indore, MP' },
  },
  {
    label: 'Kerala Coconut',
    values: { N: 22, P: 17, K: 30, temperature: 27.4, humidity: 95, ph: 6.0, rainfall: 178, location: 'Thrissur, Kerala' },
  },
];

const SLIDER_FIELDS = [
  { key: 'N', tKey: 'nitrogen', min: 0, max: 150, step: 1 },
  { key: 'P', tKey: 'phosphorus', min: 0, max: 150, step: 1 },
  { key: 'K', tKey: 'potassium', min: 0, max: 210, step: 1 },
  { key: 'ph', tKey: 'ph', min: 3.5, max: 9.5, step: 0.1 },
  { key: 'temperature', tKey: 'temperature', min: 5, max: 45, step: 0.5 },
  { key: 'humidity', tKey: 'humidity', min: 10, max: 100, step: 1 },
  { key: 'rainfall', tKey: 'rainfall', min: 15, max: 300, step: 1 },
];

export default function AdvisorTab({ initialAdvisory = null }) {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(
    initialAdvisory?.input || {
      N: 82,
      P: 48,
      K: 40,
      temperature: 24.0,
      humidity: 82,
      ph: 6.4,
      rainfall: 230,
      location: 'Cuttack, Odisha',
    }
  );
  const [cityQuery, setCityQuery] = useState('');
  const [weatherStatus, setWeatherStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState('');
  const [advisory, setAdvisory] = useState(initialAdvisory);

  const handleFieldChange = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: Number(val) }));
  };

  const handleFetchWeather = async (e) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    setWeatherLoading(true);
    setWeatherStatus('');
    try {
      const data = await api.getWeather(cityQuery.trim());
      setForm((prev) => ({
        ...prev,
        temperature: data.temperature,
        humidity: data.humidity,
        rainfall: data.rainfall,
        location: data.location,
      }));
      setWeatherStatus(
        `Loaded ${data.location} (${data.source === 'open-meteo' ? 'Live Open-Meteo' : 'Regional Estimate'})`
      );
    } catch (err) {
      setWeatherStatus(`Weather lookup failed: ${err.message}`);
    } finally {
      setWeatherLoading(false);
    }
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.predict(form);
      setAdvisory(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!advisory) return;
    setPdfLoading(true);
    try {
      await api.downloadPdf(advisory);
    } catch (err) {
      setError(err.message);
    } finally {
      setPdfLoading(false);
    }
  };

  const getLocalizedCropName = (crop) => {
    if (i18n.language === 'hi' && crop.hindiName) return `${crop.hindiName} (${crop.name})`;
    if (i18n.language === 'pa' && crop.punjabiName) return `${crop.punjabiName} (${crop.name})`;
    return crop.name;
  };

  const riskBadgeClass = (risk) => {
    if (risk === 'Low') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (risk === 'Medium') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-rose-100 text-rose-800 border-rose-200';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Input Form */}
      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin className="w-5 h-5 text-emerald-600" />
            <h2 className="font-semibold text-slate-800">{t('autoFillWeather')}</h2>
          </div>
          <form onSubmit={handleFetchWeather} className="flex gap-2">
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder={t('cityPlaceholder')}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={weatherLoading}
              className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50 transition"
            >
              {weatherLoading ? '...' : t('fetchWeather')}
            </button>
          </form>
          {weatherStatus && (
            <p className="mt-2 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
              {weatherStatus}
            </p>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
              {t('quickPresets')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FIELD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setForm(preset.values)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 border border-slate-200 transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form
          onSubmit={handlePredict}
          className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-emerald-600" />
              <h2 className="font-semibold text-slate-800">{t('fieldParams')}</h2>
            </div>
            {form.location && (
              <span className="text-xs text-slate-500 truncate max-w-[130px]">{form.location}</span>
            )}
          </div>

          <div className="space-y-3.5">
            {SLIDER_FIELDS.map(({ key, tKey, min, max, step }) => (
              <div key={key}>
                <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                  <label htmlFor={`input-${key}`}>{t(tKey)}</label>
                  <input
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={form[key]}
                    onChange={(e) => handleFieldChange(key, e.target.value)}
                    className="w-18 text-right rounded-md border border-slate-200 px-1.5 py-0.5 text-xs font-semibold text-emerald-700"
                  />
                </div>
                <input
                  id={`input-${key}`}
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={form[key]}
                  onChange={(e) => handleFieldChange(key, e.target.value)}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm flex items-center justify-center gap-2 disabled:opacity-60 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {loading ? t('analyzing') : t('recommendBtn')}
          </button>
        </form>
      </div>

      {/* Right Column: Results Dashboard */}
      <div className="lg:col-span-8 space-y-5">
        {!advisory ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center flex flex-col items-center justify-center min-h-[420px]">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <Sprout className="w-9 h-9" />
            </div>
            <h3 className="text-lg font-semibold text-slate-800 mb-2">{t('noResultsTitle')}</h3>
            <p className="text-sm text-slate-500 max-w-md">{t('noResultsBody')}</p>
          </div>
        ) : (
          <>
            {/* Top Recommendation Hero */}
            <div className="bg-gradient-to-br from-emerald-700 to-teal-800 rounded-2xl p-6 text-white shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-2">
                    <Sprout className="w-3.5 h-3.5" /> {t('topPick')}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold">
                    {getLocalizedCropName(advisory.topRecommendation)}
                  </h2>
                  <p className="text-emerald-100 text-sm mt-1 max-w-2xl">
                    {advisory.topRecommendation.description}
                  </p>
                </div>

                <button
                  onClick={handleDownloadPdf}
                  disabled={pdfLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-800 font-semibold text-xs sm:text-sm hover:bg-emerald-50 transition shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {pdfLoading ? '...' : t('downloadPdf')}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6">
                <div className="bg-white/10 rounded-xl p-3">
                  <div className="text-xs text-emerald-200">{t('confidence')}</div>
                  <div className="text-xl font-bold">{advisory.topRecommendation.confidencePercent}%</div>
                </div>
                <div className="bg-white/10 rounded-xl p-3">
                  <div className="text-xs text-emerald-200">{t('matchScore')}</div>
                  <div className="text-xl font-bold">{advisory.topRecommendation.avgMatchPercent}%</div>
                </div>
                <div className="bg-white/10 rounded-xl p-3">
                  <div className="text-xs text-emerald-200 flex items-center gap-1">
                    <CloudRain className="w-3 h-3" /> {t('season')}
                  </div>
                  <div className="text-base font-semibold mt-0.5">{advisory.topRecommendation.season}</div>
                </div>
                <div className="bg-white/10 rounded-xl p-3">
                  <div className="text-xs text-emerald-200 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {t('duration')}
                  </div>
                  <div className="text-base font-semibold mt-0.5">
                    {advisory.topRecommendation.durationDays} {t('days')}
                  </div>
                </div>
                <div className="bg-white/10 rounded-xl p-3">
                  <div className="text-xs text-emerald-200 flex items-center gap-1">
                    <Droplets className="w-3 h-3" /> {t('waterNeed')}
                  </div>
                  <div className="text-base font-semibold mt-0.5">{advisory.topRecommendation.waterNeed}</div>
                </div>
              </div>
            </div>

            {/* Alternatives */}
            {advisory.alternatives?.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">{t('alternatives')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {advisory.alternatives.map((alt) => (
                    <div
                      key={alt.cropKey}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 text-sm">
                          {getLocalizedCropName(alt)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {alt.season} • {alt.durationDays} {t('days')} • {alt.waterNeed} water
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-emerald-700">{alt.confidencePercent}%</div>
                        <div className="text-[11px] text-slate-500">{alt.avgMatchPercent}% match</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Profit & Risk */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-semibold text-slate-800">{t('profitAndRisk')}</h3>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full border ${riskBadgeClass(
                    advisory.topRecommendation.economicsAndRisk.riskLevel
                  )}`}
                >
                  {t('riskLevel')}: {advisory.topRecommendation.economicsAndRisk.riskLevel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t('estYield')}</div>
                  <div className="text-lg font-bold text-slate-800">
                    ~{advisory.topRecommendation.economicsAndRisk.estimatedYieldQuintals} qtl
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t('estRevenue')}</div>
                  <div className="text-lg font-bold text-slate-800">
                    ~₹{advisory.topRecommendation.economicsAndRisk.estimatedRevenueInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t('estCost')}</div>
                  <div className="text-lg font-bold text-slate-800">
                    ~₹{advisory.topRecommendation.economicsAndRisk.estimatedCostInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs text-emerald-700">{t('estProfit')}</div>
                  <div className="text-lg font-bold text-emerald-800">
                    ~₹{advisory.topRecommendation.economicsAndRisk.estimatedProfitInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-700">
                    ROI ~{advisory.topRecommendation.economicsAndRisk.roiPercent}%
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500 italic">{t('approxDisclaimer')}</p>
            </div>

            {/* Explainability */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-semibold text-slate-800 mb-3">{t('whyRecommended')}</h3>
              <div className="h-52 w-full mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={advisory.topRecommendation.featureBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                  >
                    <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="feature" type="category" width={85} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => [`${v}%`, 'Suitability Match']} />
                    <Bar dataKey="matchPercent" radius={[0, 6, 6, 0]}>
                      {advisory.topRecommendation.featureBreakdown.map((entry) => (
                        <Cell
                          key={entry.feature}
                          fill={
                            entry.matchPercent >= 85
                              ? '#10b981'
                              : entry.matchPercent >= 65
                              ? '#f59e0b'
                              : '#ef4444'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {advisory.topRecommendation.featureBreakdown.map((f) => (
                  <div key={f.feature} className="flex items-start gap-2 text-xs text-slate-700">
                    {f.status === 'Optimal' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <span>{f.explanation}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Fertilizer & Crop Rotation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <FlaskConical className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-semibold text-slate-800">{t('fertilizerPlan')}</h3>
                </div>
                <p className="text-xs text-slate-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3 mb-3">
                  {advisory.fertilizerPlan.summaryNote}
                </p>
                <div className="space-y-2.5">
                  {advisory.fertilizerPlan.nutrients.map((n) => (
                    <div key={n.nutrient} className="text-xs border-l-2 border-emerald-500 pl-3">
                      <div className="font-semibold text-slate-800">
                        {n.nutrient}{' '}
                        <span className="text-[11px] font-medium text-emerald-700">({n.status})</span>
                      </div>
                      <div className="text-slate-600">{n.advice}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <RefreshCw className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-semibold text-slate-800">{t('cropRotation')}</h3>
                </div>
                <div className="space-y-3">
                  {advisory.cropRotation.map((rot) => (
                    <div
                      key={rot.cropKey}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-800">{rot.name}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {rot.season} • {rot.durationDays}d
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{rot.benefit}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
