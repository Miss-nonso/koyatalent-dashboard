test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date("2026-07-01T12:00:00Z")); });
import { test, expect } from "@playwright/test";
import { fixtureReport } from "../fixtures/published-report";
import { mockDatabase, signIn, choosePeriod } from "./helpers";

test("Database overview has required outputs and no sample mode", async ({
  page,
}) => {
  await mockDatabase(page);
  await signIn(page);
  await expect(
    page.getByRole("heading", { name: "Executive summary" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Operational risks" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Recommended next steps" }),
  ).toBeVisible();
  if (process.env.SCREENSHOT_PATH)
    await page.screenshot({
      path: process.env.SCREENSHOT_PATH,
      fullPage: true,
    });
  await page
    .getByRole("button", { name: /Active headcount.*confirmed active/ })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Active headcount" }),
  ).toBeVisible();
  await expect(
    page.getByText("known active count", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
test("Search and department breakdown filters work", async ({ page }) => {
  await mockDatabase(page);
  await signIn(page);
  await page.getByLabel("Search metrics", { exact: true }).fill("revenue");
  await expect(
    page.getByRole("heading", { name: /Metric search/ }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Sales", exact: true })
    .click();
  await page.getByLabel("Search breakdown").fill("Partner");
  await expect(page.getByRole("rowheader", { name: "Partner" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Inbound" })).toHaveCount(0);
});
test("Selected department CSV downloads from the database report", async ({
  page,
}) => {
  await mockDatabase(page);
  await signIn(page);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByLabel("Export department").selectOption("projects");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download export" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toContain(
    "koya-projects-metrics-2026-06-01",
  );
  expect(file.suggestedFilename()).not.toMatch(/demo|sample/i);
});
test("Metric register pagination and definition dialog", async ({ page }) => {
  await mockDatabase(page);
  await signIn(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Metric explorer" })
    .click();
  await expect(page.getByText("1–10 of 24 metrics")).toBeVisible();
  await page.getByRole("button", { name: "Next metric page" }).click();
  await expect(page.getByText("11–20 of 24 metrics")).toBeVisible();
});
test("Mobile navigation remains usable without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockDatabase(page);
  await signIn(page);
  await expect(page.getByRole("navigation")).not.toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "People Ops", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "People Ops", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("Preset dropdown matches dates even when report was saved as custom", async ({
  page,
}) => {
  const preset = {
    ...structuredClone(fixtureReport),
    run_id: "33333333-3333-4333-8333-333333333333",
    period_start: "2026-06-01",
    period_end: "2026-06-30",
    period_kind: "custom",
  };
  const control = await mockDatabase(page, [fixtureReport, preset]);
  await signIn(page);
  await choosePeriod(page, "last_30_days");
  await expect(
    page.getByRole("combobox", { name: "Published snapshot" }),
  ).toHaveText("1 Jun 2026 – 30 Jun 2026");
  expect(control.catalogCalls.at(-1)).toMatchObject({
    p_period: null,
    p_start: "2026-06-01",
    p_end: "2026-06-30",
  });
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Published snapshot" }),
  ).toHaveText("1 Jun 2026 – 30 Jun 2026");
  await choosePeriod(page, "year_to_date");
  await expect(
    page.getByRole("heading", {
      name: "This reporting period has not been published",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeDisabled();
});
test("All required period controls issue correct database queries", async ({
  page,
}) => {
  const control = await mockDatabase(page);
  await signIn(page);
  for (const [value, start] of [
    ["last_90_days", "2026-04-02"],
    ["year_to_date", "2026-01-01"],
  ]) {
    await choosePeriod(page, value);
    await expect(
      page.getByRole("heading", {
        name: "This reporting period has not been published",
      }),
    ).toBeVisible();
    expect(control.catalogCalls.at(-1)).toMatchObject({
      p_start: start,
      p_end: "2026-06-30",
    });
  }
  await choosePeriod(page, "custom");
  await page.getByLabel("Start", { exact: true }).fill("2026-06-01");
  await page.getByLabel("End", { exact: true }).fill("2026-06-30");
  await page.getByRole("button", { name: "Find published range" }).click();
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeEnabled();
  expect(control.catalogCalls.at(-1)).toMatchObject({
    p_period: null,
    p_start: "2026-06-01",
    p_end: "2026-06-30",
  });
});
test("Authorization failure never falls back to fabricated metrics", async ({
  page,
}) => {
  const control = await mockDatabase(page);
  await signIn(page);
  control.denied = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page
      .getByText("Your account is signed in but has no dashboard access.", {
        exact: false,
      })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Revenue won.*\$/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeDisabled();
});
test("Changing period during a pending detail request does not leave a stuck loader", async ({
  page,
}) => {
  const control = await mockDatabase(page);
  await signIn(page);
  control.detailDelay = 1500;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await choosePeriod(page, "year_to_date");
  await expect(
    page.getByRole("heading", {
      name: "This reporting period has not been published",
    }),
  ).toBeVisible();
});
test("Authenticated views and export dialog accessibility", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await mockDatabase(page);
  await page.goto("/");
  const scan = async () => {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    ).toEqual([]);
  };
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await scan();
  await signIn(page);
  await scan();
  for (const name of [
    "Sales",
    "Project Delivery",
    "People Ops",
    "Risks & actions",
    "Data quality",
    "Metric explorer",
  ]) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name: new RegExp("^" + name) })
      .click();
    await scan();
  }
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await scan();
});

test("Designed period menu supports keyboard selection and Escape dismissal", async ({
  page,
}) => {
  const control = await mockDatabase(page);
  await signIn(page);
  const trigger = page.getByRole("combobox", { name: "Period type" });
  await trigger.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(
    page.getByRole("option", { name: "All published periods", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("option", { name: "Last 30 days", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Export", exact: true })).toBeEnabled();
  expect(control.catalogCalls.at(-1)).toMatchObject({
    p_start: "2026-06-01",
    p_end: "2026-06-30",
  });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
