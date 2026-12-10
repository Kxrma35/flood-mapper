require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const axios   = require('axios');

const app = express();   // ← must come FIRST

const askRoute     = require('./routes/ask');
const predictRoute = require('./routes/predict');
const routeRoute   = require('./routes/route');
const placesRoute  = require('./routes/places');
const recordsRoute = require('./routes/records');
const { requireAccessCode } = require('./lib/access');

// Behind a hosting proxy (Render, Railway), set TRUST_PROXY to the number of proxies
// (usually 1) so the rate limits count each visitor's own IP.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// FRONTEND_URL can list several sites, comma-separated (for example while moving hosts).
const allowedOrigins = ['http://localhost:5173', ...(process.env.FRONTEND_URL || '').split(',')]
  .map(origin => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins }));
// Weather readings from the browser are the largest bodies (about 80 KB for a dozen locations).
app.use(express.json({ limit: '300kb' }));

app.use('/api', requireAccessCode(process.env.ACCESS_CODE));
app.get('/api/access', (req, res) => res.status(204).end());

app.use('/api/ask',     askRoute);
app.use('/api/predict', predictRoute);
app.use('/api/route',   routeRoute);
app.use('/api/places',  placesRoute);
app.use('/api/records', recordsRoute);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body is not valid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  console.error('Unhandled error:', err.message);
  res.status(err.status || 500).json({ error: 'Something went wrong on the server.' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend running on :${PORT}${process.env.ACCESS_CODE ? ' (private: access code required)' : ''}`);
  // On free hosting both servers sleep when idle; ask the model service to wake as well. On
  // Render this doesn't wake it (only requests from outside Render do), so the website also asks
  // it directly (VITE_ML_URL).
  if (process.env.ML_URL) {
    axios.get(`${process.env.ML_URL}/health`, { timeout: 90000 }).catch(() => {});
  }
});