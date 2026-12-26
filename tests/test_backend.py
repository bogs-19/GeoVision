import io
from pathlib import Path

import numpy as np
import pytest
import tensorflow as tf
from backend.app import app, classes, metrics, models, preprocess


@pytest.fixture
def client():
    return app.test_client()


def test_read_routes(client):
    assert client.get('/api/health').json['status'] == 'ok'
    assert client.get('/api/models').json['class_names'] == classes
    assert client.get('/api/metrics').json == metrics


@pytest.mark.parametrize("key", ["custom_cnn", "mobilenetv2"])
def test_real_inference(client, key):
    data = (Path(__file__).parents[1] / 'samples' / 'Forest.png').read_bytes()
    expected = tf.image.resize(tf.io.decode_image(data, channels=3), [96, 96])
    np.testing.assert_array_equal(expected, preprocess(data, 'image/png')[0])
    result = client.post('/api/predict', data=dict(model=key, image=(io.BytesIO(data), 'image.png')))
    assert result.status_code == 200
    body = result.json
    probs = body['probabilities']
    expected_scores = models[key](expected[None], training=False).numpy()[0]
    np.testing.assert_allclose([probs[c] for c in classes], expected_scores)
    assert body['predicted_class'] == classes[expected_scores.argmax()]
    assert sum(probs.values()) == pytest.approx(1)
    assert len(body['top3']) == 3 and body['inference_ms'] > 0


def test_validation(client):
    for data in [{}, {'model': 'unknown'}, {'image': (io.BytesIO(b'broken'), 'x.jpg')},
                 {'image': (io.BytesIO(b'<svg/>'), 'x.svg')}]:
        assert client.post('/api/predict', data=data).status_code == 400
    image = io.BytesIO(bytes(10 * 1024 * 1024 + 1))
    assert client.post('/api/predict', data={'image': (image, 'x.png')}).status_code == 413


def test_jpeg_and_content_type(client):
    pixels = tf.io.decode_png((Path(__file__).parents[1] / "samples/River.png").read_bytes())
    data = tf.io.encode_jpeg(pixels[:125, :193], progressive=True).numpy()
    batch = preprocess(data, "image/jpeg")
    assert batch.dtype == tf.float32 and batch.shape == (1, 96, 96, 3)
    expected = tf.image.resize(tf.io.decode_image(data, channels=3), [96, 96])
    np.testing.assert_array_equal(batch[0], expected)
    assert client.post('/api/predict', data={'image': (io.BytesIO(data), 'x.jpg')}).status_code == 200
    assert client.post('/api/predict', data={'image': (io.BytesIO(data), 'x.png')}).status_code == 400
