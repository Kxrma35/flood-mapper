# predict_server.py
import hmac
import os
import warnings

from flask import Flask, request, jsonify
import joblib
import numpy as np

# No CORS: only the backend calls /predict, and the browser's wake-up ping to /health
# doesn't need to read the answer.
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024

# When ML_TOKEN is set, /predict needs it in the X-ML-Token header (the backend sends it).
ML_TOKEN = os.environ.get("ML_TOKEN", "")
MAX_ZONES = 500
NON_NEGATIVE = {"precipitation_mm", "rain_3h_mm", "rain_6h_mm", "rain_24h_mm", "rain_48h_mm", "rain_72h_mm"}

HERE = os.path.dirname(os.path.abspath(__file__))

# Rows are built in FEATURES order, so the scaler's column-name check adds nothing.
warnings.filterwarnings("ignore", message="X does not have valid feature names")

try:
    bundle   = joblib.load(os.path.join(HERE, "model.joblib"))
    model    = bundle["model"]
    scaler   = bundle["scaler"]
    FEATURES = bundle["features"]
    MODEL_READY = True
except FileNotFoundError:
    MODEL_READY = False
    print("WARNING: ml/model.joblib not found. Run ml/train_model.py first.")


@app.route("/health")
def health():
    """For the host's health check: fails until the model has loaded."""
    return jsonify({"status": "ok" if MODEL_READY else "model not loaded"}), 200 if MODEL_READY else 503


@app.route("/predict", methods=["POST"])
def predict():
    """
    Expects {"zones": [{"name", "latitude", "longitude", <every feature in the bundle>}]}
    """
    if ML_TOKEN and not hmac.compare_digest(request.headers.get("X-ML-Token", "").encode(), ML_TOKEN.encode()):
        return jsonify({"error": "Not allowed."}), 401
    if not MODEL_READY:
        return jsonify({"error": "Model not loaded. Run ml/train_model.py first."}), 503

    body = request.get_json(silent=True)
    zones = body.get("zones") if isinstance(body, dict) else None
    if not isinstance(zones, list):
        return jsonify({"error": 'Expected a JSON object with a "zones" list.'}), 400
    if len(zones) > MAX_ZONES:
        return jsonify({"error": f"At most {MAX_ZONES} zones per request."}), 400

    results = []
    for z in zones:
        if not isinstance(z, dict):
            results.append({"name": None, "error": "each zone must be an object"})
            continue
        missing = [f for f in FEATURES if f not in z]
        if missing:
            results.append({"name": z.get("name"), "error": f"missing features: {', '.join(missing)}"})
            continue

        values = [z[f] for f in FEATURES]
        if not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in values):
            results.append({"name": z.get("name"), "error": "features must all be numbers"})
            continue
        X = np.array([values], dtype=float)
        if not np.isfinite(X).all():
            results.append({"name": z.get("name"), "error": "features must all be finite numbers"})
            continue
        if any(z[f] < 0 for f in NON_NEGATIVE):
            results.append({"name": z.get("name"), "error": "rainfall can't be negative"})
            continue

        prob = float(model.predict_proba(scaler.transform(X))[0][1])
        results.append({
            "name": z.get("name"),
            "lat":  z.get("latitude"),
            "lng":  z.get("longitude"),
            "flood_probability": round(prob, 3),
            "risk_level": "HIGH" if prob > 0.65 else "MEDIUM" if prob > 0.35 else "LOW"
        })

    return jsonify(results)

if __name__ == "__main__":
    app.run(port=5001)
