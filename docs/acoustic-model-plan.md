# ABHAYA — TensorFlow.js Acoustic Model Training & Evaluation Plan

> **Current Status:** No trained distress classification model is bundled in this repository. The `/acoustic` route currently runs `tfjs-baseline` (heuristic weighted audio features in `frontend/src/features/acoustic-detector/model.ts`) as an **Experimental Sound-Triggered Prototype**.

---

## 1. Existing TensorFlow.js Loader & Inference Contract

Inspecting [`frontend/src/features/acoustic-detector/model.ts`](../frontend/src/features/acoustic-detector/model.ts):
- **Model loader:** `ensureAcousticModel()` checks `process.env.NEXT_PUBLIC_ACOUSTIC_MODEL_URL` and loads a hosted or static `tf.LayersModel` via `tf.loadLayersModel(modelUrl)`. If unset or unreachable, it falls back to `tfjs-baseline`.
- **Current input tensor:** `scoreAcousticFeatures()` constructs `tf.tensor2d([[features.rms, features.zcr, features.highFreqRatio]])` (shape `[1, 3]`) inside `tf.tidy()` and reads a scalar probability `[0, 1]`.
- **Recommended v1 model upgrade:** Keep the `[0, 1]` scalar distress probability output inside `tf.tidy()`, and either:
  1. Train an MLP/classifier over expanded frame-level + temporal summary features (e.g. log-mel band energies + delta RMS + ZCR + spectral centroid, updating `extractAcousticFeatures` to match the exact feature vector shape `[1, N]`), or
  2. Replace the input tensor with a fixed-length log-mel spectrogram patch (e.g. `[1, frames, mel_bins, 1]`) for a compact 2D CNN / Depthwise-Separable CNN.

---

## 2. Consented & Licensed Multi-Environment Dataset Criteria

1. **Licensing & Consent:**
   - Use only openly licensed datasets (e.g., **ESC-50**, **FSD50K**, **AudioSet** subsets where license permits) combined with **explicitly consented**, IRB/policy-compliant recordings for regional languages/shouts (e.g., Hindi/regional "bachao" / "help").
   - Never scrape or repurpose private user microphone audio. Store no PII or speaker identities with training clips.
2. **Required Environment Coverage:**
   - **Quiet indoor** (rooms, hallways)
   - **Urban street / traffic** (horns, engines, wind)
   - **Public transit / crowds** (chatter, announcements)
   - **Hard negatives:** loud music, TV/movie screams, laughter, applause, door slams, kitchen/utensil clatter.
3. **Class Balance:**
   - Positive (`distress`): sustained vocal screams, urgent cries for help, struggle + vocalization.
   - Negative (`non_distress`): ambient noise, normal speech, music, laughter, transient non-vocal impacts.

---

## 3. Train / Validation / Test Split Strategy

- **Speaker- & Recording-Disjoint Splits:** Group clips by `speaker_id` and `recording_session_id` before splitting (e.g., 70% train / 15% validation / 15% held-out test). Never place segments from the same recording session or speaker in both train and test sets.
- **Stratification:** Stratify across environment type (quiet, traffic, crowd) and gender/pitch range so performance is measured per subgroup rather than only in aggregate.
- **Data Augmentation (Train Split Only):** Additive background noise at varying SNRs (`0 dB`, `5 dB`, `10 dB`, `20 dB`), room impulse response (reverb), and mild gain/mic-response variations. Never augment the held-out test set with synthetic copies of train clips.

---

## 4. Evaluation Metrics & Acceptance Gates

Before enabling a trained model in production, measure on the **held-out test set** and on **continuous ambient replay** (do not report unmeasured numbers):

1. **False Negatives (Missed Distress):**
   - Measure **Recall / False-Negative Rate (FNR)** per environment SNR bucket and per vocal pitch group.
2. **False Positives (False Alerts):**
   - Measure **False-Positive Rate (FPR)** on hard-negative audio (music, movies, laughter, traffic) AND **false triggers per hour** after applying the `audioEngine.ts` hysteresis (`requiredConsecutiveHits = 3`, `cooldownMs = 30000`).
3. **End-to-End Browser Latency:**
   - Measure wall-clock time from `AnalyserNode` frame read -> `scoreAcousticFeatures()` (`tf.tidy()`) -> `onDistressDetected` callback on target mid-range Android Chrome, iOS Safari, and desktop browsers (excluding the intentional user-configurable `5–15s` pre-SOS cancellation countdown).

---

## 5. Exact TensorFlow.js Conversion & Loading Steps

1. **Train & Export SavedModel / Keras `.keras` or `.h5`:**
   ```python
   # Example after training in Python (Keras 3 / TensorFlow 2.x)
   model.save("artifacts/abhaya_acoustic_v1.h5")
   ```
2. **Convert & Quantize to TensorFlow.js LayersModel:**
   ```bash
   pip install tensorflowjs
   tensorflowjs_converter \
     --input_format=keras \
     --quantize_uint8 \
     artifacts/abhaya_acoustic_v1.h5 \
     frontend/public/models/acoustic-v1/
   ```
   This produces `model.json` and quantized weight shard `.bin` files.
3. **Configure Frontend Environment:**
   - Host `frontend/public/models/acoustic-v1/model.json` (same-origin `/models/acoustic-v1/model.json` or HTTPS CDN with CORS enabled).
   - Set `NEXT_PUBLIC_ACOUSTIC_MODEL_URL=/models/acoustic-v1/model.json` in Vercel / `frontend/.env.local`.
4. **Verify Loading in Browser:**
   - Open `/acoustic`, grant mic consent, start monitoring, and confirm the UI badge switches from **`Prototype · Heuristic Features`** to **`Custom TF.js Model`** (`telemetry.source === "tfjs-layers-model"`).
