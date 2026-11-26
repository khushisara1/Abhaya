import * as tf from "@tensorflow/tfjs";

export interface AcousticFeatures {
  rms: number;
  zcr: number;
  highFreqRatio: number;
}

export interface InferenceResult {
  confidence: number;
  source: "tfjs-layers-model" | "tfjs-baseline";
}

let cachedModel: tf.LayersModel | null = null;
let modelLoadAttempted = false;

/**
 * Load an optional hosted/local TF.js LayersModel if configured via env.
 * Falls back to the calibrated TF.js tensor baseline when absent.
 */
export async function ensureAcousticModel(): Promise<tf.LayersModel | null> {
  if (modelLoadAttempted) return cachedModel;
  modelLoadAttempted = true;

  const modelUrl = process.env.NEXT_PUBLIC_ACOUSTIC_MODEL_URL;
  if (!modelUrl) return null;

  try {
    cachedModel = await tf.loadLayersModel(modelUrl);
    return cachedModel;
  } catch {
    cachedModel = null;
    return null;
  }
}

/**
 * Run on-device distress confidence scoring inside tf.tidy() to prevent tensor leaks.
 * Zero audio leaves the device.
 */
export function scoreAcousticFeatures(
  features: AcousticFeatures,
  model: tf.LayersModel | null
): InferenceResult {
  const confidence = tf.tidy(() => {
    const input = tf.tensor2d([[features.rms, features.zcr, features.highFreqRatio]]);
    if (model) {
      const prediction = model.predict(input) as tf.Tensor;
      const val = prediction.dataSync()[0] ?? 0;
      return Math.max(0, Math.min(1, val));
    }

    // Calibrated TF.js tensor baseline (requires sustained high energy + vocal-range ZCR/high-freq ratio)
    const weights = tf.tensor2d([[2.8], [1.4], [1.9]]);
    const logit = input.matMul(weights).add(tf.scalar(-1.65));
    const prob = tf.sigmoid(logit).dataSync()[0] ?? 0;
    return Math.max(0, Math.min(1, prob));
  });

  return {
    confidence,
    source: model ? "tfjs-layers-model" : "tfjs-baseline",
  };
}
