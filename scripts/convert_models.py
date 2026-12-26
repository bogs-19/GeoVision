"""Export inference-only TF graphs directly in the TFJS GraphModel format."""
import json
from pathlib import Path

import tensorflow as tf
from google.protobuf.json_format import MessageToDict
from tensorflow.python.framework.convert_to_constants import convert_variables_to_constants_v2

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts'


def export(name, checkpoint):
    model = tf.keras.models.load_model(checkpoint, compile=False)

    @tf.function(input_signature=[tf.TensorSpec([None, 96, 96, 3], tf.float32, name="rgb")])
    def predict(rgb):
        return model(rgb, training=False)

    frozen = convert_variables_to_constants_v2(predict.get_concrete_function())
    graph = frozen.graph.as_graph_def()
    weights = []
    data = bytearray()
    for node in graph.node:
        node.device = ""
        if node.op != "Const":
            continue
        array = tf.make_ndarray(node.attr["value"].tensor)
        if array.dtype.name not in ("float32", "int32", "bool"):
            raise ValueError(f"Unsupported TFJS weight type {array.dtype}")
        weights.append(dict(name=node.name, shape=list(array.shape), dtype=array.dtype.name))
        data.extend(array.tobytes())
        del node.attr["value"]
    folder = ROOT / 'frontend' / 'public' / 'models' / name
    folder.mkdir(exist_ok=True, parents=True)
    manifest = {
        "format": "graph-model",
        "generatedBy": f"TensorFlow {tf.__version__}",
        "modelTopology": MessageToDict(graph),
        "weightsManifest": [{"paths": ["weights.bin"], "weights": weights}],
        "signature": {
            "inputs": {"rgb": {"name": frozen.inputs[0].name, "dtype": "DT_FLOAT"}},
            "outputs": {"probabilities": {"name": frozen.outputs[0].name, "dtype": "DT_FLOAT"}}
        }
    }
    (folder / 'weights.bin').write_bytes(data)
    (folder / 'model.json').write_text(json.dumps(manifest, separators=(',', ':')))
    print(name, len(data), sorted({node.op for node in graph.node}))


if __name__ == '__main__':
    for key, spec in json.loads((ART / 'model_metadata.json').read_text())['models'].items():
        export(key, ART / spec['filename'])
