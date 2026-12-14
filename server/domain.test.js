import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDaysToKey,
  dateKey,
  isValidDateKey,
  periodKeyFor,
  weekKey,
} from "./domain.js";

test("date keys use the Asia/Shanghai day boundary", () => {
  assert.equal(dateKey(new Date("2026-11-09T15:59:59Z")), "2026-11-09");
  assert.equal(dateKey(new Date("2026-11-09T16:00:00Z")), "2026-11-10");
  assert.equal(dateKey(new Date("2026-01-01T00:00:00+08:00")), "2026-01-01");
});

test("ISO week keys are stable across boundaries", () => {
  assert.equal(weekKey(new Date("2026-11-09T12:00:00+08:00")), "2026-W46");
  assert.equal(weekKey(new Date("2027-01-01T12:00:00+08:00")), "2026-W53");
  assert.equal(weekKey(new Date("2024-12-30T12:00:00+08:00")), "2025-W01");
});

test("period keys follow the cadence", () => {
  const date = new Date("2026-11-09T12:00:00+08:00");
  assert.equal(periodKeyFor("daily", date), "2026-11-09");
  assert.equal(periodKeyFor("weekly", date), "2026-W46");
  assert.equal(periodKeyFor("once", date), "once");
});

test("date key arithmetic moves across months and years", () => {
  assert.equal(addDaysToKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToKey("2024-02-28", 1), "2024-02-29");
  assert.equal(addDaysToKey("2024-03-01", -1), "2024-02-29");
  assert.equal(addDaysToKey("2026-01-01", -1), "2025-12-31");
});

test("date validation rejects impossible days", () => {
  assert.equal(isValidDateKey("2024-02-29"), true);
  assert.equal(isValidDateKey("2026-02-29"), false);
  assert.equal(isValidDateKey("2026-13-01"), false);
  assert.equal(isValidDateKey("not-a-date"), false);
});
