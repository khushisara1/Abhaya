import assert from "node:assert/strict";
import test from "node:test";

import {
  enqueueSOSAction,
  flushQueuedSOSActions,
} from "../src/features/sos/offlineQueue";
import { buildE164Phone, validateEmailFormat, validatePhoneDigits } from "../src/lib/validation";
import { buildSosWebSocketUrl } from "../src/lib/ws";
import { apiRequest } from "../src/services/api";

test("E2E smoke flow: registration -> manual SOS -> guardian WS URL -> offline replay -> chatbot", async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = (globalThis as unknown as { window?: unknown }).window;
  const store = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };

  try {
    // 1) Registration payload validation
    assert.equal(validateEmailFormat("ananya@gmail.com"), null);
    assert.equal(validatePhoneDigits("+91", "9876543210"), null);
    const phoneE164 = buildE164Phone("+91", "9876543210");
    assert.equal(phoneE164, "+919876543210");

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/auth/register")) {
        return new Response(
          JSON.stringify({
            access_token: "acc-e2e",
            token_type: "bearer",
            user: {
              id: "u-e2e",
              full_name: "Ananya",
              email: "ananya@gmail.com",
              phone_e164: phoneE164,
              role: "user",
              preferred_lang: "en",
              is_active: true,
              created_at: new Date().toISOString(),
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/sos")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            id: "sos-e2e-1",
            user_id: "u-e2e",
            trigger_type: body.trigger_type ?? "MANUAL",
            status: "ACTIVE",
            battery_level: 85,
            notes: null,
            started_at: new Date().toISOString(),
            resolved_at: null,
            user: null,
            latest_location: null,
            notification_summary: { total_guardians: 1, whatsapp_unconfigured: 1 },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/chatbot/query")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        const isOutOfScope = String(body.query).includes("Mars");
        return new Response(
          JSON.stringify({
            answer: isOutOfScope ? "Could not verify." : "You can file a Zero FIR under BNSS 173.",
            language: body.language,
            grounded: !isOutOfScope,
            citations: isOutOfScope ? [] : [{ source_id: "IN-BNSS-173-ZERO-FIR" }],
            disclaimer: "Informational only.",
            provider: isOutOfScope ? "verified-refusal" : "verified-extractive",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    }) as typeof fetch;

    const reg = await apiRequest<{ access_token: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ full_name: "Ananya", email: "ananya@gmail.com", phone_e164: phoneE164 }),
    });
    assert.equal(reg.access_token, "acc-e2e");

    // 2) Manual SOS + Guardian WS URL (without token in URL query string)
    const sos = await apiRequest<{ id: string }>("/sos", {
      method: "POST",
      body: JSON.stringify({ trigger_type: "MANUAL", latitude: 28.61, longitude: 77.2 }),
    }, reg.access_token);
    const wsUrl = buildSosWebSocketUrl(sos.id, "https://abhaya-k1b8.onrender.com/api/v1");
    assert.equal(wsUrl, "wss://abhaya-k1b8.onrender.com/api/v1/ws/sos/sos-e2e-1");
    assert.ok(!wsUrl.includes("token="));

    // 3) Offline SOS queueing & reconnect replay
    enqueueSOSAction({
      kind: "CREATE_SOS",
      payload: { trigger_type: "MANUAL", latitude: 28.61, longitude: 77.2 },
    });
    const replayed = await flushQueuedSOSActions(reg.access_token);
    assert.equal(replayed.synced, 1);

    // 4) Grounded legal chatbot + missing-source refusal
    const okChat = await apiRequest<{ grounded: boolean; citations: unknown[] }>(
      "/chatbot/query",
      { method: "POST", body: JSON.stringify({ query: "Zero FIR", language: "en" }) },
      reg.access_token
    );
    assert.equal(okChat.grounded, true);
    assert.equal(okChat.citations.length, 1);

    const refChat = await apiRequest<{ grounded: boolean; citations: unknown[] }>(
      "/chatbot/query",
      { method: "POST", body: JSON.stringify({ query: "Mars law", language: "en" }) },
      reg.access_token
    );
    assert.equal(refChat.grounded, false);
    assert.equal(refChat.citations.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  }
});
