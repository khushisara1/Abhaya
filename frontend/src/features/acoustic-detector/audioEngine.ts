import {
  ensureAcousticModel,
  scoreAcousticFeatures,
  type AcousticFeatures,
  type InferenceResult,
} from "@/features/acoustic-detector/model";

export interface AcousticTelemetry {
  confidence: number;
  rms: number;
  consecutiveHits: number;
  source: InferenceResult["source"];
}

export interface AcousticMonitorOptions {
  threshold: number;
  requiredConsecutiveHits: number;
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
  private intervalId: number | null = null;
  private consecutiveHits = 0;
  private running = false;
  private visibilityHandler: (() => void) | null = null;

  async start(options: AcousticMonitorOptions): Promise<void> {
    if (this.running) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      options.onError("Microphone capture is not supported in this browser.");
      return;
    }

    try {
      const model = await ensureAcousticModel();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      this.audioCtx = new AudioContext();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const timeBuffer = new Float32Array(analyser.fftSize);
      const freqBuffer = new Uint8Array(analyser.frequencyBinCount);
      this.running = true;
      this.consecutiveHits = 0;

      this.visibilityHandler = () => {
        if (document.hidden || this.audioCtx?.state === "suspended") {
          options.onBackgroundSuspended();
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);

      this.intervalId = window.setInterval(() => {
        if (!this.running || !this.audioCtx) return;
        if (this.audioCtx.state === "suspended") {
          options.onBackgroundSuspended();
          return;
        }

        analyser.getFloatTimeDomainData(timeBuffer);
        analyser.getByteFrequencyData(freqBuffer);
        const features = extractAcousticFeatures(timeBuffer, freqBuffer);
        const result = scoreAcousticFeatures(features, model);

        if (result.confidence >= options.threshold) {
          this.consecutiveHits += 1;
        } else {
          this.consecutiveHits = 0;
        }

        options.onTelemetry({
          confidence: result.confidence,
          rms: features.rms,
          consecutiveHits: this.consecutiveHits,
          source: result.source,
        });

        if (this.consecutiveHits >= options.requiredConsecutiveHits) {
          this.consecutiveHits = 0;
          options.onDistressDetected(result.confidence);
        }
      }, 450);
    } catch (err) {
      this.stop();
      const message =
        err instanceof Error
          ? err.message
          : "Microphone permission was denied or hardware is unavailable.";
      options.onError(message);
    }
  }

  stop(): void {
    this.running = false;
    this.consecutiveHits = 0;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
