import assert from "node:assert/strict";
import test from "node:test";

import {
  buildE164Phone,
  parseFastApiValidationErrors,
  validateEmailFormat,
  validatePhoneDigits,
} from "../src/lib/validation";
import { ApiError, apiRequest, configureAuthRefresh } from "../src/services/api";

test("email and phone validation helpers enforce E.164 and blank phone omission", () => {
  assert.equal(validateEmailFormat("ananya@gmail.com"), null);
  assert.ok(validateEmailFormat("not-an-email"));
  assert.ok(validateEmailFormat("bad@domain"));

  // Blank optional phone is valid and builds undefined (never empty string)
  assert.equal(validatePhoneDigits("+91", ""), null);
  assert.equal(buildE164Phone("+91", ""), undefined);

  // +91 rules: 10 digits starting with 6-9
  assert.equal(validatePhoneDigits("+91", "9876543210"), null);
  assert.equal(buildE164Phone("+91", "9876543210"), "+919876543210");
  assert.ok(validatePhoneDigits("+91", "1234567890"));
  assert.ok(validatePhoneDigits("+91", "98765"));

  // International code
  assert.equal(validatePhoneDigits("+44", "7911123456"), null);
  assert.equal(buildE164Phone("+44", "7911123456"), "+447911123456");
});

test("parseFastApiValidationErrors maps 422 detail array to fieldErrors", () => {
  const parsed = parseFastApiValidationErrors([
    { loc: ["body", "email"], msg: "Value error, An email address must have an @-sign." },
    { loc: ["body", "phone_e164"], msg: "Value error, Phone number is not valid." },
  ]);

  assert.equal(parsed.fieldErrors.email, "An email address must have an @-sign.");
  assert.equal(parsed.fieldErrors.phone_e164, "Phone number is not valid.");
  assert.equal(parsed.message, "An email address must have an @-sign.");

  const stringErr = parseFastApiValidationErrors("Email already registered");
  assert.equal(stringErr.message, "Email already registered");
  assert.deepEqual(stringErr.fieldErrors, {});
});

test("apiRequest performs at most one refresh retry on 401 and never retries /auth/refresh", async () => {
  const originalFetch = globalThis.fetch;
  let calls: Array<{ url: string; auth: string | null }> = [];
  let refreshCalls = 0;

  try {
    // 1) Successful single retry on protected endpoint
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const auth = headers.get("Authorization");
      calls.push({ url: String(input), auth });

      if (calls.length === 1) {
        return new Response(JSON.stringify({ detail: "Token expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    configureAuthRefresh(async () => {
      refreshCalls += 1;
      return "fresh-token";
    });

    const res = await apiRequest<{ ok: boolean }>("/users/me", {}, "expired-token");
    assert.deepEqual(res, { ok: true });
    assert.equal(refreshCalls, 1);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].auth, "Bearer expired-token");
    assert.equal(calls[1].auth, "Bearer fresh-token");

    // 2) Infinite loop guard: if retried request also returns 401, do not refresh again
    calls = [];
    refreshCalls = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), auth: headers.get("Authorization") });
      return new Response(JSON.stringify({ detail: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    await assert.rejects(
      () => apiRequest("/users/me", {}, "stale-token"),
      (err: unknown) => err instanceof ApiError && err.status === 401
    );
    assert.equal(refreshCalls, 1);
    assert.equal(calls.length, 2);

    // 3) Never retry /auth/refresh or /auth/login
    calls = [];
    refreshCalls = 0;
    await assert.rejects(
      () => apiRequest("/auth/refresh", { method: "POST" }, "any-token"),
      (err: unknown) => err instanceof ApiError && err.status === 401
    );
    assert.equal(refreshCalls, 0);
    assert.equal(calls.length, 1);
  } finally {
    configureAuthRefresh(null);
    globalThis.fetch = originalFetch;
  }
});
