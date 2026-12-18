import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MetricCard } from "../components/report-views";
import { fixtureReport } from "./fixtures/published-report";
import { metrics, metricValue } from "../lib/report";

test("Incomplete headcount displays confirmed subset without inventing exact value", () => {
  const metric = metrics.find(item => item.key === "active_headcount")!;
  const html = renderToStaticMarkup(<MetricCard report={fixtureReport} metric={metric} onOpen={() => {}} />);
  assert.match(html, /confirmed active/);
  assert.match(html, /Total incomplete/);
  assert.equal(metricValue(fixtureReport, metric), null);
});
