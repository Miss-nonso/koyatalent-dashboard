import { test } from "node:test";
import assert from "node:assert/strict";
import { fixtureReport } from "./fixtures/published-report";
import {
  catalogSchema,
  comparison,
  csvCell,
  evidenceText,
  format,
  issues,
  metricExport,
  metrics,
  object,
  metricValue,
  publishedSchema,
  toCsv,
} from "../lib/report";
const metric = (key: string) => metrics.find((m) => m.key === key)!;
test("Published contract accepts known aggregate envelope", () =>
  assert.equal(publishedSchema.safeParse(fixtureReport).success, true));
test("Reject malformed report", () =>
  assert.equal(
    publishedSchema.safeParse({ ...fixtureReport, period_start: "oops" })
      .success,
    false,
  ));
test("Catalog validates identifiers", () =>
  assert.equal(
    catalogSchema.safeParse([{ ...fixtureReport, run_id: "not-an-id" }])
      .success,
    false,
  ));
test("Null is not formatted as zero", () =>
  assert.equal(format(null), "Unavailable"));
test("Percentage formatting uses ratio", () =>
  assert.equal(format(0.6, "percent"), "60%"));
test("Metric zero is a real value", () =>
  assert.equal(
    metricValue(fixtureReport, metric("on_time_completion_rate")),
    0,
  ));
test("Incomplete exact headcount remains unavailable", () =>
  assert.equal(metricValue(fixtureReport, metric("active_headcount")), null));
test("Supported win-rate comparison is percentage points", () =>
  assert.equal(comparison(fixtureReport, metric("win_rate")).label, "0 pp"));
test("Historical blocked trend disabled", () =>
  assert.equal(
    comparison(fixtureReport, metric("blocked_projects")).available,
    false,
  ));
test("Missing baseline is unavailable", () =>
  assert.equal(
    comparison(fixtureReport, metric("revenue_won")).available,
    false,
  ));
test("Zero baseline does not invent infinite percentage", () => {
  const r = structuredClone(fixtureReport);
  (
    r.payload.report.metrics.sales.comparison as Record<string, unknown>
  ).total_leads = 0;
  assert.equal(
    comparison(r, metric("total_leads")).label,
    "No percentage baseline",
  );
});
test("Lower delay has favorable direction", () => {
  const r = structuredClone(fixtureReport);
  r.payload.report.metrics.projects.comparison = {
    average_delay: { value: 8 },
  };
  assert.equal(comparison(r, metric("average_delay")).tone, "good");
});
test("Source issue counts reconcile to seven", () =>
  assert.equal(
    issues(fixtureReport).reduce((sum, r) => sum + r.count, 0),
    7,
  ));
test("Evidence uses readable units", () =>
  assert.equal(
    evidenceText({ path: "metrics.sales.selected.win_rate.value", value: 0.6 }),
    "Win rate: 60%",
  ));
test("CSV formula injection protected", () =>
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'));
test("CSV leading whitespace injection protected", () =>
  assert.ok(csvCell("  +cmd").startsWith("\"'")));
test("Negative numeric CSV values retained", () =>
  assert.equal(csvCell(-100), '"-100"'));
test("CSV commas and multiline content quoted", () =>
  assert.equal(toCsv([["a,b", "c\nd"]]), '\uFEFF"a,b","c\nd"'));
test("Export is restricted to selected department", () => {
  const s = metricExport(fixtureReport, "projects");
  assert.ok(s.includes("Budget variance"));
  assert.ok(!s.includes("Revenue won"));
});
test("CSV contains unavailable state and no raw records", () => {
  const s = metricExport(fixtureReport, "people_ops");
  assert.ok(s.includes("incomplete"));
  assert.ok(!s.includes("employee_id"));
});

import { periodQuery } from "../lib/periods";
import {
  analysisCoverage,
  periodWarnings,
  summaryStatements,
} from "../lib/findings";
import { statusLabel } from "../lib/report";
test("Assessment presets query exact fixed dates", () => {
  for (const [period, start] of [
    ["last_30_days", "2026-05-31"],
    ["last_90_days", "2026-04-01"],
    ["year_to_date", "2026-01-01"],
  ])
    assert.deepEqual(periodQuery(period, { start: "", end: "" }), {
      p_period: null,
      p_start: start,
      p_end: "2026-06-30",
    });
});
test("Custom dates do not depend on the original saved mode", () =>
  assert.deepEqual(
    periodQuery("custom", { start: "2026-06-01", end: "2026-06-30" }),
    { p_period: null, p_start: "2026-06-01", p_end: "2026-06-30" },
  ));
test("All published periods use an unfiltered catalog", () =>
  assert.deepEqual(periodQuery("all", { start: "", end: "" }), {
    p_period: null,
    p_start: null,
    p_end: null,
  }));
test("Executive summary uses readable sourced values", () => {
  const summary = summaryStatements(fixtureReport).join(" ");
  assert.ok(summary.includes("$34,200"));
  assert.ok(!summary.includes("metrics.projects.selected"));
});
test("Unavailable analysis does not manufacture an executive summary", () => {
  const r = structuredClone(fixtureReport);
  r.payload.analysis.status = "unavailable";
  assert.deepEqual(summaryStatements(r), []);
});
test("Missing exact headcount generates a calculation warning", () =>
  assert.ok(
    periodWarnings(fixtureReport, "people_ops").some((w) =>
      w.includes("Active headcount"),
    ),
  ));
test("No late projects is not reported as incomplete data", () => {
  const r = structuredClone(fixtureReport);
  (
    r.payload.report.metrics.projects.selected as Record<string, unknown>
  ).average_delay = { value: null, status: "no_late_projects" };
  assert.ok(
    !periodWarnings(r, "projects").some((w) =>
      w.startsWith("Average late delay"),
    ),
  );
});
test("Empty Sales cohort is explicitly disclosed", () => {
  const r = structuredClone(fixtureReport);
  (
    r.payload.report.metrics.sales.selected as Record<string, unknown>
  ).total_leads = 0;
  assert.ok(
    periodWarnings(r, "sales").some((w) =>
      w.includes("No eligible Sales records"),
    ),
  );
});
test("Unavailable department concentration is disclosed", () =>
  assert.ok(
    analysisCoverage(fixtureReport, "people_ops").some((w) =>
      w.includes("exit breakdown"),
    ),
  ));
test("Normal zero-cohort status is not labeled incomplete", () =>
  assert.equal(statusLabel("no_qualifying_records"), "No qualifying records"));
test("Application source cannot import test fixtures or sample data", () => {
  const fs = require("node:fs") as typeof import("node:fs");
  for (const folder of ["app", "components", "lib"])
    for (const name of fs.readdirSync(folder)) {
      if (!/\.(tsx?|css)$/.test(name)) continue;
      const source = fs.readFileSync(`${folder}/${name}`, "utf8");
      assert.ok(
        !/lib\/demo|enterDemo|setDemo|fixtures\/published/.test(source),
        `${folder}/${name}`,
      );
    }
  assert.equal(fs.existsSync("lib/demo.ts"), false);
});
test("Blocked trends require authoritative history in both periods", () => {
  const report=structuredClone(fixtureReport);
  object(report.payload.report.metrics.projects.selected).blocked_projects={value:2,trend_available:true,basis:'verified_status_history'};
  report.payload.report.metrics.projects.comparison={blocked_projects:{value:1,trend_available:true,basis:'verified_status_history'}};
  assert.equal(comparison(report,metric('blocked_projects')).available,true);
  object(report.payload.report.metrics.projects.comparison).blocked_projects={value:1,trend_available:false};
  assert.equal(comparison(report,metric('blocked_projects')).available,false);
});
