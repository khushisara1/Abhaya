import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSosWebSocketUrl,
  computeReconnectBackoffMs,
  resolveWebSocketBaseUrl,
} from "../src/lib/ws";

test("WebSocket URL builder always produces absolute ws:// or wss:// backend URLs", () => {
  // Never returns a relative /api/v1 path even when NEXT_PUBLIC_API_BASE_URL is relative
  assert.equal(resolveWebSocketBaseUrl("/api/v1", "localhost"), "ws://127.0.0.1:8000/api/v1");
  assert.equal(
    resolveWebSocketBaseUrl("/api/v1", "abhaya-chi.vercel.app"),
    "wss://abhaya-k1b8.onrender.com/api/v1"
  );

  assert.equal(
    resolveWebSocketBaseUrl("https://abhaya-k1b8.onrender.com/api/v1", "abhaya-chi.vercel.app"),
    "wss://abhaya-k1b8.onrender.com/api/v1"
  );

  const fullUrl = buildSosWebSocketUrl(
    "sos-123",
    "https://abhaya-k1b8.onrender.com/api/v1"
  );
  assert.equal(
    fullUrl,
    "wss://abhaya-k1b8.onrender.com/api/v1/ws/sos/sos-123"
  );
  assert.ok(!fullUrl.includes("token="));
});

test("computeReconnectBackoffMs grows exponentially and caps at 30s", () => {
  assert.equal(computeReconnectBackoffMs(0), 1000);
  assert.equal(computeReconnectBackoffMs(1), 2000);
  assert.equal(computeReconnectBackoffMs(2), 4000);
  assert.equal(computeReconnectBackoffMs(10), 30000);
});
