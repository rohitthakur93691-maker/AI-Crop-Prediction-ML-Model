import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sprout, BarChart2, BookOpen, History, ExternalLink, Globe } from 'lucide-react';
import AdvisorTab from './components/AdvisorTab.jsx';
import AnalyticsTab from './components/AnalyticsTab.jsx';
import CropsTab from './components/CropsTab.jsx';
import HistoryTab from './components/HistoryTab.jsx';

export default function App() {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState('advisor');
  const [loadedAdvisory, setLoadedAdvisory] = useState(null);

  const tabs = [
    { id: 'advisor', label: t('navAdvisor'), icon: Sprout },
    { id: 'analytics', label: t('navAnalytics'), icon: BarChart2 },
    { id: 'crops', label: t('navCrops'), icon: BookOpen },
    { id: 'history', label: t('navHistory'), icon: History },
  ];

  const handleLoadAdvisory = (adv) => {
    setLoadedAdvisory(adv);
    setActiveTab('advisor');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-lg leading-tight">{t('appTitle')}</h1>
              <p className="text-xs text-slate-500">{t('appSubtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <a
              href="/api-docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              {t('navApiDocs')} <ExternalLink className="w-3 h-3" />
            </a>

            <div className="flex items-center gap-1 border border-slate-200 rounded-xl px-2 py-1 bg-white">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={i18n.language}
                onChange={(e) => i18n.changeLanguage(e.target.value)}
                aria-label="Language"
                className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="en">EN</option>
                <option value="hi">हिन्दी</option>
                <option value="pa">ਪੰਜਾਬੀ</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'advisor' && (
          <AdvisorTab key={loadedAdvisory?.generatedAt || 'fresh'} initialAdvisory={loadedAdvisory} />
        )}
        {activeTab === 'analytics' && <AnalyticsTab />}
        {activeTab === 'crops' && <CropsTab />}
        {activeTab === 'history' && <HistoryTab onLoadAdvisory={handleLoadAdvisory} />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        AI Crop Advisor • Pure Node.js ML (Random Forest, CART, KNN, Naive Bayes) • Open-Meteo Weather • SQLite
      </footer>
    </div>
  );
}
