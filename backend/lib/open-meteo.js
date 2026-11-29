// Helpers for Open-Meteo hourly forecasts. The browser fetches them (see lib/forecast-input.js).

// Open-Meteo times are Nairobi-local ("2026-11-27T14:00"). The current hour comes from this
// server's clock, not the sender's, so old or shifted readings can't pass as current.
function atCurrentHour(data) {
  const localNow = new Date(Date.now() + data.utc_offset_seconds * 1000);
  const currentTime = localNow.toISOString().slice(0, 13) + ':00';
  const index = data.hourly.time.indexOf(currentTime);
  if (index === -1) throw new Error(`no hourly reading for ${currentTime}`);
  return { hourly: data.hourly, index, currentTime, grid: { latitude: data.latitude, longitude: data.longitude } };
}

// Null when any hour in the window is missing, so a gap is never read as a dry spell.
function rainOverLast(hourly, index, hours) {
  const readings = hourly.precipitation.slice(index - hours + 1, index + 1);
  if (readings.length < hours || readings.some(mm => mm == null)) return null;
  return readings.reduce((sum, mm) => sum + mm, 0);
}

module.exports = { atCurrentHour, rainOverLast };
