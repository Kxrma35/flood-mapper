import { useEffect, useState } from 'react';
import { CENTRAL_NAIROBI, fetchForecasts, summariseWeather } from './weather';

const REQUEST_TIMEOUT_MS = 45000; // room for a server waking from sleep on free hosting
const RETRY_MS = 30000; // a failed refresh is retried sooner than the regular one

const EMPTY = { weather: null, weatherError: false, reports: null, central: null };

// Polls the live weather for central Nairobi and every zone, then the backend's per-zone
// reports (local rain plus the flood model). Zones in the same Open-Meteo grid cell share one
// reading. `zones` is [{ name, point: [lat, lon] }], or null while they're still loading (nothing
// is requested until then); reports stay null until the first answer.
export function useLiveWeather(api, zones, intervalMs) {
  const [state, setState] = useState(EMPTY);
  const zonesKey = JSON.stringify(zones);

  useEffect(() => {
    const zoneList = JSON.parse(zonesKey);
    if (!zoneList) return undefined;
    let active = true;
    let latest = 0;
    let retry = null;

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
        const res = await fetch(`${api}/api/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forecasts, zones: zoneIndex }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
        if (current()) setState(s => ({ ...s, reports: body }));
      } catch (err) {
        console.error('Zone reports failed:', err.message);
        if (current()) {
          setState(s => ({ ...s, reports: [] }));
          tryAgain();
        }
      }
    }

    load();
    const timer = setInterval(load, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(retry);
    };
  }, [api, zonesKey, intervalMs]);

  return state;
}
