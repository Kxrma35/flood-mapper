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

app.use('/api/ask',     askRoute);
app.use('/api/predict', predictRoute);
app.use('/api/route',   routeRoute);
app.use('/api/places',  placesRoute);
app.use('/api/records', recordsRoute);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Backend running on :${PORT}`);
  // On free hosting both servers sleep when idle; ask the model service to wake as well. On
  // Render this doesn't wake it (only requests from outside Render do), so the website also asks
  // it directly (VITE_ML_URL).
  if (process.env.ML_URL) {
    axios.get(`${process.env.ML_URL}/health`, { timeout: 90000 }).catch(() => {});
  }
});