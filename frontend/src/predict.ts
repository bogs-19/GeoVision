import * as tf from "@tensorflow/tfjs";
import { labels, type Model, type Result, type Label } from "./data";
const cache = new Map<Model, Promise<tf.GraphModel>>();
function load(model: Model) {
  if (!cache.has(model)) {
    cache.set(
      model,
      tf.loadGraphModel("/models/" + model + "/model.json").catch(() => {
        cache.delete(model);
        throw new Error(
          "Model download failed. Check your connection and try again.",
        );
      }),
    );
  }
  return cache.get(model)!;
}
export async function predict(file: File, model: Model): Promise<Result> {
  await tf.ready();
  const net = await load(model);
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "none",
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  let output: tf.Tensor | undefined;
  try {
    const start = performance.now();
    output = tf.tidy(() => {
      const rgb = tf.browser.fromPixels(bitmap, 3).toFloat();
      // Match tf.image.resize with half-pixel centers. Scaling lives inside each graph.
      const batch = tf.image
        .resizeBilinear(rgb, [96, 96], false, true)
        .expandDims(0);
      return net.predict(batch) as tf.Tensor;
    });
    const scores = Array.from(await output.data());
    if (
      scores.length !== labels.length ||
      !scores.every(Number.isFinite) ||
      Math.abs(scores.reduce((a, b) => a + b, 0) - 1) > 0.001
    )
      throw new Error(
        "Invalid model output on this device. Try another inference engine.",
      );
    return {
      model,
      inference_ms: performance.now() - start,
      probabilities: Object.fromEntries(
        labels.map((l, i) => [l, scores[i]]),
      ) as Record<Label, number>,
    };
  } finally {
    output?.dispose();
    bitmap.close();
  }
}
