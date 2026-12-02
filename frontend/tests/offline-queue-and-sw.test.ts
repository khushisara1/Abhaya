import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  cancelQueuedSOSAction,
  enqueueSOSAction,
  flushQueuedSOSActions,
  getQueuedSOSActions,
  MAX_QUEUE_RETRIES,
  retryFailedSOSActions,
} from "../src/features/sos/offlineQueue";

function installMockStorage() {
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  (globalThis as unknown as { window: typeof mockWindow }).window = mockWindow;
  return store;
}

test("service worker caches app shell and excludes API/auth/token requests", () => {
  const cwdSwPath = path.resolve(process.cwd(), "public/sw.js");
  const swPath = fs.existsSync(cwdSwPath)
    ? cwdSwPath
    : path.resolve(process.cwd(), "frontend/public/sw.js");
  const swSource = fs.readFileSync(swPath, "utf8");

  assert.match(swSource, /SHELL_ASSETS\s*=\s*\[.*"\/".*"\/sos".*\]/);
  assert.match(swSource, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.match(swSource, /url\.pathname\.startsWith\("\/auth\/"\)/);
  assert.match(swSource, /request\.headers\.has\("Authorization"\)/);
});

test("offline queue supports queueing, user cancellation, chronological replay with event_id, and bounded failures", async () => {
  const originalWindow = (globalThis as unknown as { window?: unknown }).window;
  const originalFetch = globalThis.fetch;
  installMockStorage();

  try {
    // 1) Queue an SOS and a later location update, plus an item to cancel
    const afterCreate = enqueueSOSAction({
      kind: "CREATE_SOS",
      queued_at: "2026-12-03T10:00:00.000Z",
      payload: { trigger_type: "MANUAL", latitude: 28.61, longitude: 77.2 },
    });
    assert.equal(afterCreate.length, 1);
    assert.equal(afterCreate[0].status, "queued");
    assert.ok(afterCreate[0].event_id);

    const afterCancelTarget = enqueueSOSAction({
      kind: "CREATE_SOS",
      queued_at: "2026-12-03T10:00:05.000Z",
      payload: { trigger_type: "MANUAL", notes: "accidental tap" },
    });
    assert.equal(afterCancelTarget.length, 2);

    // Cancel the accidental queued SOS before reconnect
    const afterCancel = cancelQueuedSOSAction(afterCancelTarget[1].id);
    assert.equal(afterCancel.length, 1);

    // Add location update with earlier/later timestamps to verify chronological sort
    enqueueSOSAction({
      kind: "LOCATION_UPDATE",
      queued_at: "2026-12-03T10:00:15.000Z",
      payload: { latitude: 28.615, longitude: 77.205 },
    });

    const sentRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      const url = String(input);
      sentRequests.push({ url, body });

      if (url.endsWith("/sos")) {
        return new Response(
          JSON.stringify({
            id: "sos-created-1",
            user_id: "u1",
            trigger_type: "MANUAL",
            status: "ACTIVE",
            battery_level: null,
            notes: null,
            started_at: "2026-12-03T10:00:00.000Z",
            resolved_at: null,
            user: null,
            latest_location: null,
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          id: 1,
          sos_event_id: "sos-created-1",
          latitude: 28.615,
          longitude: 77.205,
          accuracy_m: null,
          battery_level: null,
          recorded_at: "2026-12-03T10:00:15.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const flushRes = await flushQueuedSOSActions("token-123");
    assert.equal(flushRes.synced, 2);
    assert.equal(flushRes.failed, 0);
    assert.equal(flushRes.remaining.length, 0);
    assert.equal(sentRequests.length, 2);
    assert.ok(sentRequests[0].url.endsWith("/sos"));
    assert.ok(sentRequests[0].body.event_id);
    assert.ok(sentRequests[1].url.endsWith("/sos/sos-created-1/locations"));
    assert.ok(sentRequests[1].body.event_id);

    // 2) Bounded retry failure handling: 503 fails after MAX_QUEUE_RETRIES
    enqueueSOSAction({
      kind: "CREATE_SOS",
      payload: { trigger_type: "MANUAL" },
    });
    globalThis.fetch = (async () => {
      return new Response(JSON.stringify({ detail: "Service unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    for (let i = 1; i < MAX_QUEUE_RETRIES; i += 1) {
      const attemptRes = await flushQueuedSOSActions("token-123");
      assert.equal(attemptRes.failed, 0);
      assert.equal(attemptRes.remaining[0].status, "queued");
      assert.equal(attemptRes.remaining[0].attempts, i);
    }

    const finalRes = await flushQueuedSOSActions("token-123");
    assert.equal(finalRes.failed, 1);
    assert.equal(finalRes.remaining[0].status, "failed");
    assert.equal(finalRes.remaining[0].attempts, MAX_QUEUE_RETRIES);
    assert.ok(finalRes.remaining[0].last_error);

    // Manual retry resets failed item back to queued
    const reset = retryFailedSOSActions();
    assert.equal(reset[0].status, "queued");
    assert.equal(reset[0].attempts, 0);
    assert.equal(getQueuedSOSActions().length, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  }
});
