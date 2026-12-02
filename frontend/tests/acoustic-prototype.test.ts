import assert from "node:assert/strict";
import test from "node:test";

import {
  extractAcousticFeatures,
  OnDeviceAcousticMonitor,
} from "../src/features/acoustic-detector/audioEngine";
import {
  enqueueSOSAction,
  flushQueuedSOSActions,
} from "../src/features/sos/offlineQueue";

function makeLoudHighPitchBuffers(): { time: Float32Array; freq: Uint8Array } {
  const time = new Float32Array(1024);
  for (let i = 0; i < time.length; i += 1) {
    // High-amplitude alternating signal -> high RMS + high zero-crossing rate
    time[i] = i % 2 === 0 ? 0.85 : -0.85;
  }
  const freq = new Uint8Array(512);
  for (let i = 0; i < freq.length; i += 1) {
    // Concentrate energy in upper 75% of spectrum
    freq[i] = i >= 128 ? 220 : 20;
  }
  return { time, freq };
}

function makeQuietAmbientBuffers(): { time: Float32Array; freq: Uint8Array } {
  const time = new Float32Array(1024).fill(0.01);
  const freq = new Uint8Array(512).fill(5);
  return { time, freq };
}

test("OnDeviceAcousticMonitor enforces hysteresis, cooldown lockout, and resets on quiet audio", () => {
  const monitor = new OnDeviceAcousticMonitor();
  const loud = makeLoudHighPitchBuffers();
  const quiet = makeQuietAmbientBuffers();

  const features = extractAcousticFeatures(loud.time, loud.freq);
  assert.ok(features.rms > 0.8);
  assert.ok(features.highFreqRatio > 0.8);

  let triggers = 0;
  let lastLockedOut = false;
  const opts = {
    threshold: 0.75,
    requiredConsecutiveHits: 3,
    cooldownMs: 30000,
    onTelemetry: (t: { lockedOut: boolean }) => {
      lastLockedOut = t.lockedOut;
    },
    onDistressDetected: () => {
      triggers += 1;
    },
  };

  // Quiet frames do not trigger
  monitor.processFrame(quiet.time, quiet.freq, opts, null, 1000);
  monitor.processFrame(quiet.time, quiet.freq, opts, null, 1500);
  assert.equal(triggers, 0);

  // 3 consecutive loud frames trigger once
  monitor.processFrame(loud.time, loud.freq, opts, null, 2000);
  monitor.processFrame(loud.time, loud.freq, opts, null, 2500);
  assert.equal(triggers, 0);
  monitor.processFrame(loud.time, loud.freq, opts, null, 3000);
  assert.equal(triggers, 1);

  // Continuous loud frames during 30s cooldown are locked out (no repeated triggers)
  monitor.processFrame(loud.time, loud.freq, opts, null, 5000);
  assert.equal(lastLockedOut, true);
  monitor.processFrame(loud.time, loud.freq, opts, null, 10000);
  monitor.processFrame(loud.time, loud.freq, opts, null, 15000);
  assert.equal(triggers, 1);

  // After cooldown expires, 3 more loud frames can trigger again
  monitor.processFrame(loud.time, loud.freq, opts, null, 34000);
  monitor.processFrame(loud.time, loud.freq, opts, null, 34500);
  monitor.processFrame(loud.time, loud.freq, opts, null, 35000);
  assert.equal(triggers, 2);
});

test("OnDeviceAcousticMonitor cleans up MediaStream tracks and AudioContext nodes on stop and start/stop race", async () => {
  const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalWindow = (globalThis as unknown as { window?: unknown }).window;
  const originalDocument = (globalThis as unknown as { document?: unknown }).document;
  const originalAudioContext = (globalThis as unknown as { AudioContext?: unknown }).AudioContext;

  let trackStopped = 0;
  let sourceDisconnected = 0;
  let analyserDisconnected = 0;
  let audioCtxClosed = 0;
  let resolveGUM!: (stream: unknown) => void;

  try {
    (globalThis as unknown as { document: unknown }).document = {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    (globalThis as unknown as { window: unknown }).window = {
      setInterval: () => 42,
      clearInterval: () => {},
    };
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        mediaDevices: {
          getUserMedia: () =>
            new Promise((resolve) => {
              resolveGUM = resolve;
            }),
        },
      },
    });
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = class {
      state = "running";
      createMediaStreamSource() {
        return {
          connect: () => {},
          disconnect: () => {
            sourceDisconnected += 1;
          },
        };
      }
      createAnalyser() {
        return {
          fftSize: 1024,
          frequencyBinCount: 512,
          disconnect: () => {
            analyserDisconnected += 1;
          },
          getFloatTimeDomainData: () => {},
          getByteFrequencyData: () => {},
        };
      }
      close() {
        audioCtxClosed += 1;
        return Promise.resolve();
      }
    };

    // 1) Race condition: stop() called while getUserMedia() is still pending
    const monitorRace = new OnDeviceAcousticMonitor();
    const startPromise = monitorRace.start({
      threshold: 0.75,
      requiredConsecutiveHits: 3,
      onTelemetry: () => {},
      onDistressDetected: () => {},
      onBackgroundSuspended: () => {},
      onError: () => {},
    });
    // Wait a microtask so ensureAcousticModel() resolves and getUserMedia() is pending
    await new Promise((r) => setTimeout(r, 10));
    monitorRace.stop();
    resolveGUM({
      getTracks: () => [
        {
          stop: () => {
            trackStopped += 1;
          },
        },
      ],
    });
    await startPromise;
    assert.equal(trackStopped, 1);

    // 2) Normal start -> stop releases tracks, disconnects nodes, closes AudioContext
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        mediaDevices: {
          getUserMedia: async () => ({
            getTracks: () => [
              {
                stop: () => {
                  trackStopped += 1;
                },
              },
            ],
          }),
        },
      },
    });
    const monitorNormal = new OnDeviceAcousticMonitor();
    await monitorNormal.start({
      threshold: 0.75,
      requiredConsecutiveHits: 3,
      onTelemetry: () => {},
      onDistressDetected: () => {},
      onBackgroundSuspended: () => {},
      onError: () => {},
    });
    monitorNormal.stop();
    assert.equal(trackStopped, 2);
    assert.equal(sourceDisconnected, 1);
    assert.equal(analyserDisconnected, 1);
    assert.equal(audioCtxClosed, 1);
  } finally {
    if (originalNavigatorDesc) {
      Object.defineProperty(globalThis, "navigator", originalNavigatorDesc);
    }
    (globalThis as unknown as { window: unknown }).window = originalWindow;
    (globalThis as unknown as { document: unknown }).document = originalDocument;
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = originalAudioContext;
  }
});

test("acoustic SOS queues cleanly without GPS when offline and replays with event_id on reconnect", async () => {
  const originalWindow = (globalThis as unknown as { window?: unknown }).window;
  const originalFetch = globalThis.fetch;
  const store = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };

  try {
    const queued = enqueueSOSAction({
      kind: "CREATE_SOS",
      payload: {
        trigger_type: "ACOUSTIC",
        latitude: null,
        longitude: null,
        accuracy_m: null,
        notes: "Triggered by experimental on-device sound monitor.",
      },
    });
    assert.equal(queued.length, 1);

    let replayedBody: Record<string, unknown> | null = null;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      replayedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          id: "acoustic-sos-1",
          user_id: "u1",
          trigger_type: "ACOUSTIC",
          status: "ACTIVE",
          battery_level: null,
          notes: "Triggered by experimental on-device sound monitor.",
          started_at: new Date().toISOString(),
          resolved_at: null,
          user: null,
          latest_location: null,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const result = await flushQueuedSOSActions("token-123");
    assert.equal(result.synced, 1);
    assert.equal(result.failed, 0);
    assert.equal(replayedBody?.["trigger_type"], "ACOUSTIC");
    assert.equal(replayedBody?.["latitude"], null);
    assert.ok(replayedBody?.["event_id"]);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  }
});
