# ABHAYA — Acoustic Distress Detection Evaluation & Limitations

> **Document Purpose:** Defines the dataset evaluation methodology, false-positive/false-negative management, and technical limitations for **Feature 2: AI Acoustic Distress Detector** (`T4.1`).

---

## 1. Target Acoustic Classes

| Class | Category | Examples |
| :--- | :--- | :--- |
| `scream` | Distress (Positive) | High-pitch sustained vocal distress, panic screams |
| `cry_for_help` | Distress (Positive) | Urgent shouting ("help", "bachao") |
| `struggle` | Distress (Positive) | Physical scuffle, muffled impact + vocalization |
| `ambient_noise` | Non-Distress (Negative) | Traffic, wind, crowd chatter, fans |
| `speech_music` | Non-Distress (Negative) | Normal conversation, laughter, TV/movie audio, music |

---

## 2. On-Device Pipeline & Hysteresis

1. **Preprocessing (`Web Audio API`):** 16–48 kHz mono frames analyzed via `AnalyserNode` (time-domain RMS, zero-crossing rate, and high-frequency spectral energy ratio).
2. **Inference (`TensorFlow.js`):** Runs strictly inside `tf.tidy()` in the browser. **Zero raw audio is recorded or transmitted to any server.**
3. **False-Positive Mitigation (Hysteresis + Grace Countdown):**
   - Single-frame spikes (door slams, claps) are ignored; confidence must exceed threshold `T` (default `0.75`) for `K` consecutive windows (default `3` windows ≈ `1.5s`).
   - Triggering opens a **cancellable pre-SOS grace countdown** (default `10s`) with vibration and a high-contrast **"I am Safe — Cancel Alert"** control before dispatching `POST /api/v1/sos` (`trigger_type="ACOUSTIC"`).

---

## 3. Baseline Status & Model Replacement Path

- **Current Phase 4 Baseline:** Uses a calibrated TensorFlow.js tensor-scoring baseline (`frontend/src/features/acoustic-detector/model.ts`) with optional loading of a quantized TF.js `LayersModel` (`NEXT_PUBLIC_ACOUSTIC_MODEL_URL`).
- **Pending Production Training:** Before production release (`docs/ending.md`), a supervised model trained on curated distress/non-distress audio (e.g., ESC-50 / AudioSet subsets + consent-collected regional speech) must be evaluated against the targets below.

### Proposed Evaluation Metrics (Unvalidated Targets)
- **Recall (Sensitivity) on Distress:** ≥ 85%
- **False-Positive Rate (Normal Ambient):** < 1–2 triggers per 24 hours of active monitoring
- **Inference Latency:** < 50ms per window on mid-range mobile devices

---

## 4. Documented Limitations (Mandatory User Disclosure)

1. **No Guaranteed Background Monitoring in PWAs:** Mobile browsers (iOS Safari, Android Chrome) suspend `AudioContext` and revoke microphone capture when the screen locks or the tab is backgrounded.
2. **Environmental Factors:** Loud music, movies, wind, or distant/muffled sounds can cause false positives or missed detections.
3. **Battery & CPU Usage:** Continuous Web Audio + TF.js inference increases battery consumption.
4. **No Guarantee:** Automatic acoustic detection is an **assistive layer** and must never be presented as 100% reliable.
