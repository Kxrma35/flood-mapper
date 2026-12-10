const axios = require('axios');
const FLOOD_RULE = require('../data/flood-rule.json');
const { atCurrentHour, rainOverLast } = require('./open-meteo');
const { modelFeatures } = require('./model-features');

const ML_URL = process.env.ML_URL || 'http://localhost:5001';
const CENTRAL_NAIROBI = { name: 'Central Nairobi', latitude: -1.286, longitude: 36.817 };
const FORECAST_HOURS = 5;

async function modelEstimate(features) {
  if (Object.values(features).some(value => value == null)) return null;
  try {
    const { data } = await axios.post(
      `${ML_URL}/predict`,
      { zones: [{ ...CENTRAL_NAIROBI, ...features }] },
      { timeout: 15000 },
    );
    return data[0]?.flood_probability != null ? data[0] : null;
  } catch (err) {
    console.warn('Flood model unavailable for chat:', err.message);
    return null;
  }
}

// From central Nairobi's Open-Meteo forecast, as fetched by the browser and checked by
// lib/forecast-input.js.
async function currentConditions(forecast) {
  const { hourly, index, currentTime } = atCurrentHour(forecast);
  const features = modelFeatures(hourly, index, currentTime);

  return {
    time: currentTime,
    rainNow: features.precipitation_mm,
    rain3h: rainOverLast(hourly, index, 3),
    rain24h: rainOverLast(hourly, index, 24),
    rain72h: rainOverLast(hourly, index, 72),
    forecast: hourly.time
      .slice(index + 1, index + 1 + FORECAST_HOURS)
      .map((time, k) => ({ time, mm: hourly.precipitation[index + 1 + k] ?? null })),
    model: await modelEstimate(features),
  };
}

// Each rain total next to the threshold the model's flood rule uses for that window, so the AI
// chat describes rain by the same standard as the model instead of by its own sense of "heavy".
function againstRule(mm, limit, unit) {
  if (mm == null) return 'not available';
  const share = mm / limit;
  const level = share > 1 ? 'ABOVE the flood threshold' : share >= 0.5 ? 'below the flood threshold, but over half of it' : 'well below the flood threshold';
  return `${mm.toFixed(1)} ${unit} (${level} of ${limit} ${unit})`;
}

function describeConditions(c) {
  const clock = t => t.slice(11, 16);
  const forecast = c.forecast.length
    ? c.forecast.map(f => `${clock(f.time)} ${f.mm == null ? 'n/a' : f.mm.toFixed(1)}`).join(', ')
    : 'not available';
  const model = c.model
    ? `${Math.round(c.model.flood_probability * 100)}% heavy-rain risk (${c.model.risk_level}); a rainfall estimate, not a measured chance of flooding`
    : 'unavailable';

  return [
    `Live conditions for central Nairobi at ${clock(c.time)} EAT (Open-Meteo):`,
    `- Rain now: ${againstRule(c.rainNow, FLOOD_RULE.precipitation_mm, 'mm/hr')}`,
    `- Rain over the last 3 hours: ${againstRule(c.rain3h, FLOOD_RULE.rain_3h_mm, 'mm')}`,
    `- Rain over the last 24 hours: ${againstRule(c.rain24h, FLOOD_RULE.rain_24h_mm, 'mm')}`,
    `- Rain over the last 3 days: ${againstRule(c.rain72h, FLOOD_RULE.rain_72h_mm, 'mm')}`,
    `- Forecast for the next ${FORECAST_HOURS} hours (mm/hr): ${forecast}`,
    `- FloodSafe model: ${model}`,
  ].join('\n');
}

module.exports = { currentConditions, describeConditions };
