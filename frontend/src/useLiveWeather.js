import { useEffect, useState } from 'react';
import { CENTRAL_NAIROBI, fetchForecasts, summariseWeather } from './weather';
import { apiFetch } from './access';

const REQUEST_TIMEOUT_MS = 45000; // room for a server waking from sleep on free hosting
const RETRY_MS = 30000; // a failed refresh is retried sooner than the regular one
const MODEL_RETRIES = 6; // quick retries while the model service wakes (about a minute on free hosting)

const EMPTY = { weather: null, weatherError: false, reports: null, central: null };

// Polls the live weather for central Nairobi and every zone, then the backend's per-zone
// reports (local rain plus the flood model). Zones in the same Open-Meteo grid cell share one
// reading. `zones` is [{ name, point: [lat, lon] }], or null while they're still loading (nothing
// is requested until then); reports stay null until the first answer.
//
// `modelUrl` is the model service's public address. On Render's free plan a sleeping model
// service isn't woken by the backend's requests, only by requests from outside Render, so the
// browser asks it directly (when the page opens, and whenever reports come back without model
// estimates) and retries soon after.
export function useLiveWeather(api, zones, intervalMs, modelUrl) {
  const [state, setState] = useState(EMPTY);
  const zonesKey = JSON.stringify(zones);

  useEffect(() => {
    const zoneList = JSON.parse(zonesKey);
    if (!zoneList) return undefined;
    let active = true;
    let latest = 0;
    let retry = null;
    let modelRetries = 0;

    // The answer is opaque (the model service doesn't allow other sites to read it); the request
    // itself is what wakes the service.
    const wakeModel = () => {
      if (modelUrl) fetch(`${modelUrl}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    };

    async function load() {
      const request = ++latest;
      clearTimeout(retry);
      const current = () => active && request === latest;
      const tryAgain = () => { retry = setTimeout(load, RETRY_MS); };

      const points = [CENTRAL_NAIROBI];
      const pointIndex = new Map();
      const zoneIndex = {};
      for (const zone of zoneList) {
        const key = zone.point.map(v => v.toFixed(4)).join(',');
        if (!pointIndex.has(key)) {
          pointIndex.set(key, points.length);
          points.push({ latitude: zone.point[0], longitude: zone.point[1] });
        }
        zoneIndex[zone.name] = pointIndex.get(key);
      }

      let forecasts;
      try {
        forecasts = await fetchForecasts(points, AbortSignal.timeout(REQUEST_TIMEOUT_MS));
        const weather = summariseWeather(forecasts[0]);
        if (current()) setState(s => ({ ...s, weather, weatherError: false, central: forecasts[0] }));
      } catch (err) {
        console.error('Live weather failed:', err.message);
        if (current()) {
          setState({ ...EMPTY, weatherError: true, reports: [] });
          tryAgain();
        }
        return;
      }

      // No areas (the map file failed to load): the central weather is all there is to show.
      if (!zoneList.length) {
        if (current()) setState(s => ({ ...s, reports: [] }));
        return;
      }

      try {
        const res = await apiFetch(`${api}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forecasts, zones: zoneIndex }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
        if (!current()) return;
        setState(s => ({ ...s, reports: body }));
        // Rain readings but no estimates anywhere: the model service is asleep or down.
        const modelMissing = body.some(r => r.rain_72h_mm != null) && !body.some(r => r.flood_probability != null);
        if (!modelMissing) {
          modelRetries = 0;
        } else {
          wakeModel();
          if (modelRetries < MODEL_RETRIES) {
            modelRetries += 1;
            tryAgain();
          }
        }
      } catch (err) {
        console.error('Zone reports failed:', err.message);
        if (current()) {
          setState(s => ({ ...s, reports: [] }));
          tryAgain();
        }
      }
    }

    wakeModel();
    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(retry);
    };
  }, [api, zonesKey, intervalMs, modelUrl]);

  return state;
}
