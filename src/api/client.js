const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  predict: (payload) =>
    request('/predict', { method: 'POST', body: JSON.stringify(payload) }),
  getWeather: (city) =>
    request(`/weather?city=${encodeURIComponent(city)}`),
  getCrops: () => request('/crops'),
  getAnalytics: () => request('/analytics'),
  getHistory: () => request('/history'),
  getHistoryItem: (id) => request(`/history/${id}`),
  deleteHistoryItem: (id) => request(`/history/${id}`, { method: 'DELETE' }),
  downloadPdf: async (advisory) => {
    const res = await fetch(`${API_BASE}/report/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(advisory),
    });
    if (!res.ok) throw new Error('Failed to generate PDF');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-crop-advisor-${advisory.topRecommendation?.cropKey || 'report'}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
