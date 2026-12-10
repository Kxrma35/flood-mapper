// The private-mode access code: kept in this browser's local storage and sent with every
// backend request. A 401 from the backend means the code is missing or was changed, so the
// app locks itself and asks again.
const STORAGE_KEY = 'floodsafe-access-code';
const LOCKED_EVENT = 'floodsafe:locked';

export function getAccessCode() {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAccessCode(code) {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Storage blocked (private browsing): the code then lasts only for this page.
  }
  sessionCode = code;
}

let sessionCode = '';
const currentCode = () => getAccessCode() || sessionCode;

export function forgetAccessCode() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing stored
  }
  sessionCode = '';
}

export function onLocked(handler) {
  window.addEventListener(LOCKED_EVENT, handler);
  return () => window.removeEventListener(LOCKED_EVENT, handler);
}

export async function apiFetch(url, options = {}) {
  const code = currentCode();
  const headers = { ...options.headers, ...(code ? { 'X-Access-Code': code } : {}) };
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    forgetAccessCode();
    window.dispatchEvent(new Event(LOCKED_EVENT));
  }
  return res;
}

// 'open' (no code needed or the code works), 'denied', 'limited' (too many wrong codes)
// or 'unreachable' (the backend is down or still waking up).
export async function checkAccess(api, code = currentCode()) {
  try {
    const res = await fetch(`${api}/api/access`, {
      headers: code ? { 'X-Access-Code': code } : {},
      signal: AbortSignal.timeout(45000),
    });
    if (res.ok) return 'open';
    if (res.status === 401) return 'denied';
    if (res.status === 429) return 'limited';
    return 'unreachable';
  } catch {
    return 'unreachable';
  }
}
