import test from "node:test";
import assert from "node:assert/strict";
import { reportConfiguration } from "../lib/report-request";

test("queue payloads use supported preset names and exact custom boundaries", () => {
  for (const reporting_period of ["last_30_days", "last_90_days", "year_to_date"])
    assert.deepEqual(reportConfiguration(reporting_period), { reporting_period, reporting_mode: "assessment" });
  assert.deepEqual(reportConfiguration("custom", "2025-01-01", "2026-06-30"), {
    reporting_period: "custom", reporting_mode: "assessment", custom_start_date: "2025-01-01", custom_end_date: "2026-06-30",
  });
  assert.doesNotThrow(() => reportConfiguration("custom", "2026-06-30", "2026-06-30"));
});
test("invalid or unsupported date requests never reach the queue", () => {
  for (const [period, start, end] of [
    ["all", "", ""], ["custom", "", "2026-06-30"],
    ["custom", "2026-02-30", "2026-06-30"],
    ["custom", "2026-06-30", "2026-06-01"],
    ["custom", "2024-12-31", "2026-06-30"],
    ["custom", "2026-06-01", "2026-07-01"],
  ]) assert.throws(() => reportConfiguration(period, start, end), RangeError);
});

test("production requests preserve mode and validate against yesterday UTC", () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  assert.deepEqual(reportConfiguration("last_30_days", "", "", "production"), {
    reporting_period: "last_30_days", reporting_mode: "production",
  });
  assert.deepEqual(reportConfiguration("custom", yesterday, yesterday, "production"), {
    reporting_period: "custom", reporting_mode: "production",
    custom_start_date: yesterday, custom_end_date: yesterday,
  });
  assert.throws(() => reportConfiguration("custom", yesterday, today, "production"), RangeError);
});
