/**
 * Open-Meteo Weather Service (free, no API key required)
 * Fetches current temperature, relative humidity, and recent/seasonal rainfall estimate
 * for any Indian city or coordinates, with curated fallback presets if offline.
 */

export const INDIAN_REGION_PRESETS = [
  { name: 'Ludhiana, Punjab', lat: 30.901, lon: 75.8573, temperature: 24.5, humidity: 68, rainfall: 95 },
  { name: 'Karnal, Haryana', lat: 29.6857, lon: 76.9905, temperature: 25.0, humidity: 65, rainfall: 85 },
  { name: 'Nagpur, Maharashtra', lat: 21.1458, lon: 79.0882, temperature: 27.5, humidity: 72, rainfall: 110 },
  { name: 'Cuttack, Odisha', lat: 20.4625, lon: 85.883, temperature: 26.8, humidity: 83, rainfall: 225 },
  { name: 'Thrissur, Kerala', lat: 10.5276, lon: 76.2144, temperature: 27.2, humidity: 91, rainfall: 210 },
  { name: 'Shimla, Himachal Pradesh', lat: 31.1048, lon: 77.1734, temperature: 21.8, humidity: 88, rainfall: 115 },
  { name: 'Jodhpur, Rajasthan', lat: 26.2389, lon: 73.0243, temperature: 30.5, humidity: 48, rainfall: 45 },
  { name: 'Indore, Madhya Pradesh', lat: 22.7196, lon: 75.8577, temperature: 23.0, humidity: 58, rainfall: 82 },
];

export async function fetchWeatherForLocation({ city, lat, lon }) {
  let resolvedName = city || 'Custom Coordinates';
  let targetLat = lat !== undefined ? Number(lat) : null;
  let targetLon = lon !== undefined ? Number(lon) : null;

  try {
    if ((targetLat === null || Number.isNaN(targetLat)) && city) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
      const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(5000) });
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        if (geoData.results && geoData.results.length > 0) {
          const hit = geoData.results[0];
          targetLat = hit.latitude;
          targetLon = hit.longitude;
          resolvedName = [hit.name, hit.admin1, hit.country].filter(Boolean).join(', ');
        }
      }
    }

    if (targetLat !== null && targetLon !== null && !Number.isNaN(targetLat) && !Number.isNaN(targetLon)) {
      const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${targetLat}&longitude=${targetLon}&current=temperature_2m,relative_humidity_2m,rain&daily=precipitation_sum&forecast_days=7&timezone=auto`;
      const wxRes = await fetch(wxUrl, { signal: AbortSignal.timeout(5000) });
      if (wxRes.ok) {
        const wxData = await wxRes.json();
        const temp = wxData.current?.temperature_2m ?? 25;
        const hum = wxData.current?.relative_humidity_2m ?? 70;
        const weeklyRain = Array.isArray(wxData.daily?.precipitation_sum)
          ? wxData.daily.precipitation_sum.reduce((s, v) => s + (v || 0), 0)
          : 0;
        // Extrapolate seasonal rainfall estimate (mm) with sensible agronomic floor
        const seasonalRainfall = Math.max(25, Math.min(300, Math.round(weeklyRain * 6 + 40)));

        return {
          source: 'open-meteo',
          location: resolvedName,
          latitude: targetLat,
          longitude: targetLon,
          temperature: Number(temp.toFixed(1)),
          humidity: Math.round(hum),
          rainfall: seasonalRainfall,
        };
      }
    }
  } catch {
    // Fall through to regional preset fallback
  }

  // Fallback: match against Indian region presets
  if (city) {
    const q = city.toLowerCase();
    const matched = INDIAN_REGION_PRESETS.find((p) => p.name.toLowerCase().includes(q));
    if (matched) {
      return {
        source: 'preset-fallback',
        location: matched.name,
        latitude: matched.lat,
        longitude: matched.lon,
        temperature: matched.temperature,
        humidity: matched.humidity,
        rainfall: matched.rainfall,
      };
    }
  }

  const defaultPreset = INDIAN_REGION_PRESETS[0];
  return {
    source: 'preset-fallback',
    location: city ? `${city} (Estimated)` : defaultPreset.name,
    latitude: defaultPreset.lat,
    longitude: defaultPreset.lon,
    temperature: defaultPreset.temperature,
    humidity: defaultPreset.humidity,
    rainfall: defaultPreset.rainfall,
  };
}
