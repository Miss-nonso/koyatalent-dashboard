import { test, expect, type Page } from "@playwright/test";
import { mockDatabase, signIn } from "./helpers";

async function operations(page: Page, roles = ["operator"], missing = false, jobCount = 0) {
  const database = await mockDatabase(page);
  const requests: Record<string, unknown>[] = [];
  const control = { failNext: false };
  await page.route("**/rest/v1/rpc/koya_operations_status", route => route.fulfill(missing
    ? { status: 404, json: { code: "PGRST202", message: "missing" } }
    : { json: { roles, jobs: Array.from({ length: jobCount }, (_, index) => ({
      kind: `queue-${index}`, status: "pending", count: index,
    })), ai: { reserved_or_charged_usd: 0, requests: 0,
      daily_reserved_or_charged_usd: 0, daily_limit_usd: null, monthly_limit_usd: null, policy_enabled: false },
      actions: [], cloud_runtime: { wake_enabled: false, last_wake_attempt: null,
        last_http_status: null, last_error: null, next_attempt: null, email_enabled: false }, checked_at: new Date().toISOString() } }));
  await page.route("**/rest/v1/rpc/koya_operator_workspace", route => route.fulfill({json: { runs: [], dead_jobs: [] }}));
  await page.route("**/rest/v1/rpc/koya_request_report", route => {
    requests.push(route.request().postDataJSON());
    if (control.failNext) { control.failNext = false; return route.fulfill({status: 503, json: {message: "lost response"}}); }
    return route.fulfill({json: "11111111-1111-4111-8111-111111111111"});
  });
  await signIn(page);
  await page.getByText("System operations and AI budget", { exact: true }).click();
  return { requests, control, database };
}

test("expanded system operations scrolls internally when queue data is long", async ({ page }) => {
  await operations(page, ["operator"], false, 40);
  const panel = page.locator("details.operations-panel");
  const summary = panel.locator("summary");
  const dimensions = await panel.evaluate(element => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  expect(dimensions.overflowY).toBe("auto");
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);

  await panel.evaluate(element => { element.scrollTop = element.scrollHeight; });
  const headingBounds = await summary.boundingBox();
  const panelBounds = await panel.boundingBox();
  expect(headingBounds).not.toBeNull();
  expect(panelBounds).not.toBeNull();
  expect(headingBounds!.y).toBeGreaterThanOrEqual(panelBounds!.y);
  expect(headingBounds!.y).toBeLessThan(panelBounds!.y + panelBounds!.height);
});

test("operator queues exact custom range and sees processing prerequisites", async ({page}) => {
  const { requests } = await operations(page);
  await expect(page.getByText(/Automatic processing is not enabled/)).toBeVisible();
  await page.getByLabel("Reporting period", {exact:true}).selectOption("custom");
  await expect(page.getByRole("button", {name:"Queue report",exact:true})).toBeDisabled();
  await page.getByLabel("Start date", {exact:true}).fill("2026-04-01");
  await page.getByLabel("End date", {exact:true}).fill("2026-06-30");
  await page.getByRole("button", {name:"Queue report",exact:true}).click();
  await expect(page.getByText(/Report request queued. Job ID:/)).toBeVisible();
  expect(requests[0].p_configuration).toEqual({reporting_period:"custom",reporting_mode:"production",custom_start_date:"2026-04-01",custom_end_date:"2026-06-30"});
});
test("viewer cannot queue reports", async ({page}) => {
  const { requests } = await operations(page, ["viewer"]);
  await expect(page.getByRole("button", {name:"Queue report",exact:true})).toHaveCount(0);
  await expect(page.getByText(/Report requests require the operator role/)).toBeVisible();
  expect(requests).toHaveLength(0);
});
test("missing database functions produce a setup message", async ({page}) => {
  await operations(page, ["operator"], true);
  await expect(page.getByText(/Operations database functions are missing/)).toBeVisible();
  await expect(page.getByRole("button", {name:"Queue report",exact:true})).toHaveCount(0);
});
test("retry after an unconfirmed write keeps the same idempotency key", async ({page}) => {
  const { requests, control } = await operations(page);
  control.failNext = true;
  await page.getByRole("button", {name:"Queue report",exact:true}).click();
  await expect(page.getByText(/request could not be confirmed/)).toBeVisible();
  await page.getByRole("button", {name:"Queue report",exact:true}).click();
  await expect(page.getByText(/Report request queued. Job ID:/)).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0].p_request).toBe(requests[1].p_request);
});

test("published report catalog refreshes automatically in a visible tab", async ({page}) => {
  await page.clock.install();
  const { database } = await operations(page);
  const initial = database.catalogCalls.length;
  await page.clock.fastForward(31000);
  await expect.poll(() => database.catalogCalls.length).toBeGreaterThan(initial);
  await expect(page.getByRole("button", {name:"Export",exact:true})).toBeEnabled();
});

test("a confirmed request is reused until explicitly starting another request", async ({page}) => {
  const { requests } = await operations(page);
  const queue = page.getByRole("button", {name: "Queue report", exact: true});
  await queue.click();
  await expect(page.getByText(/Report request queued. Job ID:/)).toBeVisible();
  await queue.click();
  await expect(queue).toBeEnabled();
  expect(requests[1].p_request).toBe(requests[0].p_request);
  await page.getByRole("button", {name: "Start another request", exact: true}).click();
  await queue.click();
  await expect(page.getByText(/Report request queued. Job ID:/)).toBeVisible();
  expect(requests[2].p_request).not.toBe(requests[0].p_request);
});

test("approver cannot queue without the operator role", async ({page}) => {
  await operations(page, ["approver"]);
  await expect(page.getByRole("button", {name: "Queue report", exact: true})).toHaveCount(0);
  await expect(page.getByRole("heading", {name: "Operations desk", exact: true})).toBeVisible();
});

test("production requests retain their reporting mode", async ({page}) => {
  const { requests } = await operations(page);
  await expect(page.getByLabel("Mode", {exact: true})).toHaveCount(0);
  await page.getByRole("button", {name: "Queue report", exact: true}).click();
  await expect(page.getByText(/Report request queued. Job ID:/)).toBeVisible();
  expect(requests[0].p_configuration).toEqual({reporting_period: "last_30_days", reporting_mode: "production"});
});

test("operators can request reports when no published reports exist", async ({page}) => {
  await operations(page);
  await page.route("**/rest/v1/rpc/koya_report_catalog_mode", route => route.fulfill({json: []}));
  await page.getByRole("button", {name: "Refresh", exact: true}).click();
  await expect(page.getByRole("button", {name: "Export", exact: true})).toBeDisabled();
  await expect(page.getByRole("button", {name: "Queue report", exact: true})).toBeVisible();
});
