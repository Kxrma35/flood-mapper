import { useEffect, useState } from 'react';
import { checkAccess, forgetAccessCode, getAccessCode, onLocked, saveAccessCode } from '../access';

const API = import.meta.env.VITE_API_URL || '';
const WAKE_RETRY_MS = 10000;

// Shows the app only once the backend accepts this browser's access code (or needs none).
export default function AccessGate({ children }) {
  const [status, setStatus] = useState('checking');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    let retry = null;
    async function check() {
      const result = await checkAccess(API, getAccessCode());
      if (!active) return;
      if (result === 'unreachable') {
        setStatus('waking');
        retry = setTimeout(check, WAKE_RETRY_MS);
        return;
      }
      if (result === 'denied') forgetAccessCode();
      setStatus(result === 'open' ? 'open' : 'locked');
    }
    check();
    const stopListening = onLocked(() => {
      setMessage('The access code has changed. Please enter the new one.');
      setStatus('locked');
    });
    return () => {
      active = false;
      clearTimeout(retry);
      stopListening();
    };
  }, []);

  async function submit(e) {
    e.preventDefault();
    const entered = code.trim();
    if (!entered) return;
    setStatus('submitting');
    const result = await checkAccess(API, entered);
    if (result === 'open') {
      saveAccessCode(entered);
      setMessage('');
      setStatus('open');
      return;
    }
    setMessage({
      denied: "That code isn't right. Check it with the person who invited you.",
      limited: 'Too many wrong codes. Wait 15 minutes and try again.',
      unreachable: "Can't reach the server. It may be waking up: wait a minute and try again.",
    }[result]);
    setStatus('locked');
  }

  if (status === 'open') return children;

  return (
    <div style={st.page}>
      <form onSubmit={submit} style={st.card}>
        <h1 style={st.title}>FloodSafe Nairobi</h1>
        {status === 'checking' || status === 'waking' ? (
          <p style={st.text}>
            {status === 'waking' ? 'Starting the server. This can take up to a minute…' : 'Loading…'}
          </p>
        ) : (
          <>
            <p style={st.text}>FloodSafe is in private testing. Enter the access code you were given.</p>
            <label htmlFor="access-code" style={st.label}>Access code</label>
            <input
              id="access-code"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={code}
              onChange={e => setCode(e.target.value)}
              style={st.input}
            />
            {message && <p role="alert" style={st.error}>{message}</p>}
            <button type="submit" disabled={status === 'submitting' || !code.trim()} style={st.button}>
              {status === 'submitting' ? 'Checking…' : 'Enter'}
            </button>
          </>
        )}
        <p style={st.footer}>
          In an emergency call 999 or 112. <a href="/terms.html" style={st.link}>Terms</a> · <a href="/privacy.html" style={st.link}>Privacy</a>
        </p>
      </form>
    </div>
  );
}

const st = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#111', padding: 16 },
  card: { width: '100%', maxWidth: 360, background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 10, padding: 24, color: '#d0d0d0', fontFamily: 'system-ui, sans-serif' },
  title: { margin: '0 0 8px', fontSize: 20, color: '#fff' },
  text: { fontSize: 14, lineHeight: 1.5, margin: '0 0 16px' },
  label: { display: 'block', fontSize: 12, color: '#999', marginBottom: 6 },
  input: { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 6, border: '1px solid #333', background: '#111', color: '#fff', fontSize: 15 },
  error: { color: '#e24b4a', fontSize: 13, margin: '10px 0 0' },
  button: { marginTop: 14, width: '100%', padding: '10px 12px', borderRadius: 6, border: 'none', background: '#1D9E75', color: '#fff', fontSize: 15, cursor: 'pointer' },
  footer: { fontSize: 11, color: '#666', margin: '18px 0 0' },
  link: { color: '#888' },
};
