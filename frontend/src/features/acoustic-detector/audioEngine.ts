import type * as tf from "@tensorflow/tfjs";
import {
  ensureAcousticModel,
  scoreAcousticFeatures,
  type AcousticFeatures,
  type InferenceResult,
} from "./model";

export interface AcousticTelemetry {
  confidence: number;
  rms: number;
  consecutiveHits: number;
  lockedOut: boolean;
  source: InferenceResult["source"];
}

export interface AcousticMonitorOptions {
  threshold: number;
  requiredConsecutiveHits: number;
  cooldownMs?: number;
  onTelemetry: (telemetry: AcousticTelemetry) => void;
  onDistressDetected: (confidence: number) => void;
  onBackgroundSuspended: () => void;
  onError: (message: string) => void;
}

export function extractAcousticFeatures(
  timeDomain: Float32Array,
  freqDomain: Uint8Array
): AcousticFeatures {
  let sumSq = 0;
  let zeroCrossings = 0;
  for (let i = 0; i < timeDomain.length; i += 1) {
    const sample = timeDomain[i];
    sumSq += sample * sample;
    if (i > 0) {
      const prev = timeDomain[i - 1];
      if ((sample >= 0 && prev < 0) || (sample < 0 && prev >= 0)) {
        zeroCrossings += 1;
      }
    }
  }
  const rms = Math.sqrt(sumSq / Math.max(1, timeDomain.length));
  const zcr = zeroCrossings / Math.max(1, timeDomain.length);

  let totalEnergy = 0;
  let highFreqEnergy = 0;
  const splitIndex = Math.floor(freqDomain.length * 0.25);
  for (let i = 0; i < freqDomain.length; i += 1) {
    const val = freqDomain[i];
    totalEnergy += val;
    if (i >= splitIndex) {
      highFreqEnergy += val;
    }
  }
  const highFreqRatio = totalEnergy > 0 ? highFreqEnergy / totalEnergy : 0;
  return { rms, zcr, highFreqRatio };
}

export class OnDeviceAcousticMonitor {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private intervalId: number | null = null;
  private consecutiveHits = 0;
  private lockoutUntilMs = 0;
  private running = false;
  private starting = false;
  private startSeq = 0;
  private visibilityHandler: (() => void) | null = null;

  /** Evaluate one audio frame with hysteresis and lockout debouncing. */
  processFrame(
    timeBuffer: Float32Array,
    freqBuffer: Uint8Array,
    options: Pick<
      AcousticMonitorOptions,
      "threshold" | "requiredConsecutiveHits" | "cooldownMs" | "onTelemetry" | "onDistressDetected"
    >,
    model: tf.LayersModel | null,
    nowMs: number = Date.now()
  ): void {
    const features = extractAcousticFeatures(timeBuffer, freqBuffer);
    const result = scoreAcousticFeatures(features, model);
    const lockedOut = nowMs < this.lockoutUntilMs;

    if (lockedOut) {
      this.consecutiveHits = 0;
    } else if (result.confidence >= options.threshold) {
      this.consecutiveHits += 1;
    } else {
      this.consecutiveHits = 0;
    }

    options.onTelemetry({
      confidence: result.confidence,
      rms: features.rms,
      consecutiveHits: this.consecutiveHits,
      lockedOut,
      source: result.source,
    });

    if (!lockedOut && this.consecutiveHits >= options.requiredConsecutiveHits) {
      this.consecutiveHits = 0;
      const cooldown = options.cooldownMs ?? 30000;
      this.lockoutUntilMs = nowMs + cooldown;
      options.onDistressDetected(result.confidence);
    }
  }

  async start(options: AcousticMonitorOptions): Promise<void> {
    if (this.running || this.starting) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      options.onError("Microphone capture is not supported in this browser.");
      return;
    }

    const seq = ++this.startSeq;
    this.starting = true;

    try {
      const model = await ensureAcousticModel();
      if (seq !== this.startSeq) {
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      if (seq !== this.startSeq) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      this.stream = stream;
      this.audioCtx = new AudioContext();
      this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 1024;
      this.sourceNode.connect(this.analyserNode);

      const timeBuffer = new Float32Array(this.analyserNode.fftSize);
      const freqBuffer = new Uint8Array(this.analyserNode.frequencyBinCount);
      this.running = true;
      this.starting = false;
      this.consecutiveHits = 0;
      this.lockoutUntilMs = 0;

      this.visibilityHandler = () => {
        if (document.hidden || this.audioCtx?.state === "suspended") {
          options.onBackgroundSuspended();
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);

      this.intervalId = window.setInterval(() => {
        if (!this.running || !this.audioCtx || !this.analyserNode) return;
        if (this.audioCtx.state === "suspended") {
          options.onBackgroundSuspended();
          return;
        }

        this.analyserNode.getFloatTimeDomainData(timeBuffer);
        this.analyserNode.getByteFrequencyData(freqBuffer);
        this.processFrame(timeBuffer, freqBuffer, options, model);
      }, 450);
    } catch (err) {
      this.stop();
      const message =
        err instanceof Error
          ? err.message
          : "Microphone permission was denied or hardware is unavailable.";
      options.onError(message);
    } finally {
      if (seq === this.startSeq) {
        this.starting = false;
      }
    }
  }

  stop(): void {
    this.startSeq += 1;
    this.starting = false;
    this.running = false;
    this.consecutiveHits = 0;
    this.lockoutUntilMs = 0;

    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.visibilityHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore already-disconnected nodes
      }
      this.sourceNode = null;
    }
    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // ignore already-disconnected nodes
      }
      this.analyserNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
