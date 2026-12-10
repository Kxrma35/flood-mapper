const axios = require('axios');

const ML_URL = process.env.ML_URL || 'http://localhost:5001';
const ML_TOKEN = process.env.ML_TOKEN || '';

// The model service rejects /predict without this token when its own ML_TOKEN is set.
function predict(zones, timeout = 15000) {
  const headers = ML_TOKEN ? { 'X-ML-Token': ML_TOKEN } : {};
  return axios.post(`${ML_URL}/predict`, { zones }, { timeout, headers });
}

module.exports = { ML_URL, predict };
