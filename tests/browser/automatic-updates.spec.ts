import { test, expect } from "@playwright/test";
import { fixtureReport } from "../fixtures/published-report";
import { mockDatabase, signIn } from "./helpers";

test("new publication for the selected dates appears without manual refresh", async ({ page }) => {
  await page.clock.install();
  const reports = [structuredClone(fixtureReport)];
  await mockDatabase(page, reports);
  await signIn(page);
  const replacement = structuredClone(fixtureReport);
  replacement.run_id = "22222222-2222-4222-8222-222222222222";
  replacement.published_at = "2026-12-17T02:00:00+00:00";
  const selected = replacement.payload.report.metrics.sales.selected as Record<string, unknown>;
  selected.revenue_won = { value: 99999, status: "calculated" };
  reports.splice(0, 1, replacement);
  await page.clock.fastForward(31000);
  await expect(page.getByText("$99,999.00", { exact: true })).toBeVisible();
});

test("network failure retains the report and reconnect recovers", async ({ page }) => {
  await page.clock.install();
  const control = await mockDatabase(page);
  await signIn(page);
  control.unavailable = true;
  await page.clock.fastForward(31000);
  await expect(page.getByText(/Automatic update check failed/)).toBeVisible();
  await expect(page.getByText("$34,200.00", { exact: true })).toBeVisible();
  control.unavailable = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText(/Automatic update check failed/)).toHaveCount(0);
});

test("revoked access clears the previously loaded report", async ({ page }) => {
  await page.clock.install();
  const control = await mockDatabase(page);
  await signIn(page);
  control.denied = true;
  await page.clock.fastForward(31000);
  await expect(page.getByText(/Dashboard access is no longer available/)).toBeVisible();
  await expect(page.getByText("$34,200.00", { exact: true })).toHaveCount(0);
});
