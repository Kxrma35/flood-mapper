// Weather straight from Open-Meteo, asked by the browser so each visitor uses their own free
// allowance (hosting servers share addresses that Open-Meteo rate-limits). The backend gets
// these readings for the flood model and the AI chat.

export const CENTRAL_NAIROBI = { latitude: -1.286, longitude: 36.817 };

const HOURLY = ['precipitation', 'weathercode', 'windspeed_10m', 'relativehumidity_2m', 'temperature_2m', 'cloudcover'];
const MAX_PER_REQUEST = 50;

// One Open-Meteo request per 50 points; returns one forecast per point, in order.
export async function fetchForecasts(points, signal) {
  const batches = [];
  for (let i = 0; i < points.length; i += MAX_PER_REQUEST) batches.push(points.slice(i, i + MAX_PER_REQUEST));
  const results = await Promise.all(batches.map(async batch => {
    const params = new URLSearchParams({
      latitude: batch.map(p => p.latitude).join(','),
      longitude: batch.map(p => p.longitude).join(','),
      hourly: HOURLY.join(','),
      past_days: '3', // enough for the model's 72-hour rain total
      forecast_days: '2',
      timezone: 'Africa/Nairobi',
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
    const body = await res.json();
    if (!res.ok) throw new Error(body?.reason || `Open-Meteo HTTP ${res.status}`);
    return Array.isArray(body) ? body : [body];
  }));
  // Only what the backend needs, so requests to it stay small.
  return results.flat().map(d => ({
    latitude: d.latitude,
    longitude: d.longitude,
    utc_offset_seconds: d.utc_offset_seconds,
    hourly: Object.fromEntries(['time', ...HOURLY].map(key => [key, d.hourly[key]])),
  }));
}

function describeWeather(code) {
  if (code == null) return 'Unknown';
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 49) return 'Foggy';
  if (code <= 59) return 'Drizzle';
  if (code <= 69) return 'Rain';
  if (code <= 82) return 'Rain Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

// Open-Meteo times are Nairobi-local ("2026-11-27T14:00"), so the current hour is found the
// same way the backend finds it.
function currentIndex(forecast) {
  const localNow = new Date(Date.now() + forecast.utc_offset_seconds * 1000);
  return forecast.hourly.time.indexOf(localNow.toISOString().slice(0, 13) + ':00');
}

// Null when any hour in the window is missing, so a gap is never read as a dry spell.
function rainOverLast(hourly, index, hours) {
  const readings = hourly.precipitation.slice(index - hours + 1, index + 1);
  if (readings.length < hours || readings.some(mm => mm == null)) return null;
  return readings.reduce((sum, mm) => sum + mm, 0);
}

// The central reading the rain widget, header and alerts show. Missing readings stay null,
// never 0, so the app can show them as unknown.
export function summariseWeather(forecast) {
  const hourly = forecast.hourly;
  const i = currentIndex(forecast);
  if (i === -1) throw new Error('Open-Meteo returned no reading for the current hour');
  const round2 = mm => (mm == null ? null : parseFloat(mm.toFixed(2)));
  return {
    current_mm_per_hour: hourly.precipitation[i] ?? null,
    temperature_c: hourly.temperature_2m[i] ?? null,
    humidity_pct: hourly.relativehumidity_2m[i] ?? null,
    wind_kmh: hourly.windspeed_10m[i] ?? null,
    cloud_cover: hourly.cloudcover[i] ?? null,
    description: describeWeather(hourly.weathercode[i]),
    rolling: {
      rain_3h_mm: round2(rainOverLast(hourly, i, 3)),
      rain_6h_mm: round2(rainOverLast(hourly, i, 6)),
      rain_24h_mm: round2(rainOverLast(hourly, i, 24)),
    },
    forecast: hourly.time.slice(i, i + 6).map((time, k) => ({ time, precipitation: hourly.precipitation[i + k] ?? null })),
  };
}
