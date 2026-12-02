import assert from "node:assert/strict";
import test from "node:test";

import {
  buildHotspotPopupElement,
  escapeHtmlText,
  formatModerationLabel,
  isValidCoordinate,
  parseCoordinatePair,
} from "../src/features/safe-map/mapHelpers";

test("coordinate validation rejects out-of-range, blank, and non-finite inputs", () => {
  assert.equal(isValidCoordinate(28.6139, 77.209), true);
  assert.equal(isValidCoordinate(-90, 180), true);
  assert.equal(isValidCoordinate(91, 77.2), false);
  assert.equal(isValidCoordinate(28.6, 181), false);
  assert.equal(isValidCoordinate(Number.NaN, 77.2), false);
  assert.equal(isValidCoordinate(28.6, Number.POSITIVE_INFINITY), false);

  assert.deepEqual(parseCoordinatePair("28.6139", "77.2090"), [28.6139, 77.209]);
  assert.equal(parseCoordinatePair("", "77.2090"), null);
  assert.equal(parseCoordinatePair("95", "77.2090"), null);
  assert.equal(parseCoordinatePair("abc", "77.2090"), null);
});

test("moderation badge labels distinguish unverified vs verified reports", () => {
  assert.equal(formatModerationLabel("PENDING"), "Unverified (Pending review)");
  assert.equal(formatModerationLabel("VERIFIED"), "Verified");
  assert.equal(formatModerationLabel("REJECTED"), "Rejected");
});

test("popup DOM builder and HTML escaper neutralize XSS payloads", () => {
  const xssPayload = '<img src=x onerror="alert(1)"><script>evil()</script>';
  const escaped = escapeHtmlText(xssPayload);
  assert.ok(!escaped.includes("<script>"));
  assert.ok(escaped.includes("&lt;script&gt;"));

  const originalDocument = (globalThis as unknown as { document?: unknown }).document;
  try {
    const createdNodes: Array<{ tag: string; textContent: string; children: unknown[] }> = [];
    (globalThis as unknown as { document: unknown }).document = {
      createElement: (tag: string) => {
        const node = {
          tag,
          textContent: "",
          children: [] as unknown[],
          appendChild(child: unknown) {
            this.children.push(child);
            return child;
          },
        };
        createdNodes.push(node);
        return node;
      },
    };

    const el = buildHotspotPopupElement({
      category: xssPayload,
      severity: 5,
      moderation_status: "PENDING",
    }) as unknown as { children: Array<{ tag: string; textContent: string }> };

    // First child is <strong> with literal textContent (never parsed as HTML)
    assert.equal(el.children[0].tag, "strong");
    assert.equal(el.children[0].textContent, xssPayload);
    assert.equal(el.children[2].textContent, "Severity: 5/5");
    assert.equal(el.children[4].textContent, "Status: Unverified (Pending review)");
  } finally {
    if (originalDocument === undefined) {
      delete (globalThis as unknown as { document?: unknown }).document;
    } else {
      (globalThis as unknown as { document: unknown }).document = originalDocument;
    }
  }
});
