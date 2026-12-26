"""GeoVision's optional local inference service."""
import io
import json
import os
import threading
import time
from pathlib import Path

import numpy as np
import tensorflow as tf
from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image, UnidentifiedImageError

ART = Path(__file__).resolve().parents[1] / "artifacts"
metadata = json.loads((ART / "model_metadata.json").read_text())
classes = json.loads((ART / "class_names.json").read_text())
metrics = json.loads((ART / "metrics.json").read_text())
if metadata["class_names"] != classes:
    raise RuntimeError("Class order differs from model metadata")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 11 * 1024 * 1024
CORS(app, resources={r"/api/*": {
    "origins": os.getenv("GEOVISION_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
}})
models = {}
lock = threading.Lock()


def get_model(key):
    with lock:
        if key not in models:
            path = ART / metadata["models"][key]["filename"]
            models[key] = tf.keras.models.load_model(path, compile=False)
        return models[key]


def preprocess(data, mime):
    with Image.open(io.BytesIO(data), formats=["JPEG", "PNG"]) as image:
        if image.width * image.height > 16_000_000 or getattr(image, "is_animated", False):
            raise ValueError("Choose a still image up to 16 megapixels.")
        if Image.MIME[image.format] != mime:
            raise ValueError("The image type does not match its contents.")
        image.verify()
    # Match the notebook. Both networks include their own Rescaling layer.
    pixels = tf.io.decode_image(data, channels=3, expand_animations=False)
    return tf.image.resize(pixels, metadata["input_shape"][:2])[None, ...]


@app.get("/api/health")
def health():
    return jsonify(status="ok", loaded=sorted(models))


@app.get("/api/models")
def model_info():
    return jsonify(metadata)


@app.get("/api/metrics")
def model_metrics():
    return jsonify(metrics)


@app.errorhandler(413)
def too_large(_):
    return jsonify(error="Choose a file up to 10 MB."), 413


@app.post("/api/predict")
def predict():
    key = request.form.get("model", "mobilenetv2")
    if key not in metadata["models"]:
        return jsonify(error="Unknown model."), 400
    upload = request.files.get("image")
    if upload is None or upload.mimetype not in ("image/png", "image/jpeg"):
        return jsonify(error="Upload a JPEG or PNG image."), 400
    data = upload.read()
    if len(data) > 10 * 1024 * 1024:
        return too_large(None)
    try:
        batch = preprocess(data, upload.mimetype)
    except (OSError, SyntaxError, ValueError, UnidentifiedImageError,
            Image.DecompressionBombError, tf.errors.InvalidArgumentError):
        return jsonify(error="Use a valid, still JPEG or PNG up to 16 megapixels."), 400
    try:
        model = get_model(key)
        start = time.perf_counter()
        probs = model(batch, training=False).numpy()[0]
        elapsed = (time.perf_counter() - start) * 1000
        if (len(probs) != len(classes) or not np.isfinite(probs).all()
                or not np.isclose(probs.sum(), 1, atol=1e-5)):
            raise ValueError("Invalid model output")
    except Exception:
        app.logger.exception("Inference failed for %s", key)
        return jsonify(error="Model inference failed. Check the server log."), 500
    scores = dict(zip(classes, probs.tolist()))
    ranked = sorted(scores, key=scores.get, reverse=True)
    return jsonify(model=key, predicted_class=ranked[0], confidence=scores[ranked[0]],
                   top3=[dict(label=k, probability=scores[k]) for k in ranked[:3]],
                   probabilities=scores, inference_ms=elapsed)
