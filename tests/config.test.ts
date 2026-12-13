import test from "node:test";
import assert from "node:assert/strict";
import { envInt } from "../src/lib/config.ts";

test("envInt uses default when unset, blank, invalid or out of range", () => {
  delete process.env.T_X;
  assert.equal(envInt("T_X", 30, 5, 120), 30);
  for (const v of ["", "  ", "abc", "NaN", "3", "9999", "-1"]) {
    process.env.T_X = v;
    assert.equal(envInt("T_X", 30, 5, 120), 30, v);
  }
});

test("envInt accepts in-range values and floors decimals", () => {
  process.env.T_X = "45";
  assert.equal(envInt("T_X", 30, 5, 120), 45);
  process.env.T_X = "7.9";
  assert.equal(envInt("T_X", 30, 5, 120), 7);
  delete process.env.T_X;
});
