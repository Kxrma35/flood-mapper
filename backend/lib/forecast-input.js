// Weather readings sent by the browser. The browser asks Open-Meteo itself, so each visitor uses
// their own free allowance: hosting servers share addresses that Open-Meteo rate-limits. The
// readings are checked strictly (only Open-Meteo's fields, in possible ranges), and anyone who
// sends made-up readings only changes the answers they get back.

const VARIABLES = {
  precipitation: [0, 500],
  weathercode: [0, 99],
  windspeed_10m: [0, 400],
  relativehumidity_2m: [0, 100],
  temperature_2m: [-60, 70],
  cloudcover: [0, 100],
};
const HOUR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MAX_HOURS = 24 * 8;
const MAX_LOCATIONS = 60;

const isNumber = value => typeof value === 'number' && Number.isFinite(value);

function readForecast(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('each location must be an object');
  const { latitude, longitude, utc_offset_seconds: offset, hourly } = raw;
  if (!isNumber(latitude) || Math.abs(latitude) > 90 || !isNumber(longitude) || Math.abs(longitude) > 180) {
    throw new Error('latitude or longitude is missing or impossible');
  }
  if (!Number.isInteger(offset) || Math.abs(offset) > 14 * 3600) throw new Error('utc_offset_seconds is missing or impossible');
  const times = hourly?.time;
  if (!Array.isArray(times) || !times.length || times.length > MAX_HOURS || !times.every(t => typeof t === 'string' && HOUR.test(t))) {
    throw new Error('hourly.time is missing or malformed');
  }
  const clean = { time: times };
  for (const [name, [min, max]] of Object.entries(VARIABLES)) {
    const values = hourly[name];
    if (!Array.isArray(values) || values.length !== times.length) throw new Error(`hourly.${name} is missing or the wrong length`);
    clean[name] = values.map(value => {
      if (value === null) return null;
      if (!isNumber(value) || value < min || value > max) throw new Error(`hourly.${name} has an impossible value`);
      return value;
    });
  }
  return { latitude, longitude, utc_offset_seconds: offset, hourly: clean };
}

function readForecasts(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_LOCATIONS) {
    throw new Error(`forecasts must be a list of 1 to ${MAX_LOCATIONS} locations`);
  }
  return raw.map(readForecast);
}

module.exports = { readForecast, readForecasts };
