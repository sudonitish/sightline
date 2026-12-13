import test from "node:test";
import assert from "node:assert/strict";
import { rateLimit } from "../src/lib/rateLimit.ts";

test("allows up to the limit then blocks with retryAfter", () => {
  const t = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("a", 3, 60_000, t + i).ok, true);
  const r = rateLimit("a", 3, 60_000, t + 10);
  assert.equal(r.ok, false);
  assert.ok(r.retryAfter >= 1);
});

test("window expires and keys are independent", () => {
  const t = 2_000_000;
  rateLimit("b", 1, 1000, t);
  assert.equal(rateLimit("b", 1, 1000, t + 500).ok, false);
  assert.equal(rateLimit("b", 1, 1000, t + 1500).ok, true);
  assert.equal(rateLimit("c", 1, 1000, t).ok, true);
});
