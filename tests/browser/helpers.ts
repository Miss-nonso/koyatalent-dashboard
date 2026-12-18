import { expect, type Page } from "@playwright/test";
import { fixtureReport } from "../fixtures/published-report";
import type { PublishedReport } from "../../lib/report";

export async function mockDatabase(
  page: Page,
  reports: PublishedReport[] = [fixtureReport],
) {
  const control = {
    roles: ["viewer"] as string[],
    denied: false,
    unavailable: false,
    detailDelay: 0,
    catalogCalls: [] as Record<string, unknown>[],
  };
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id: "22222222-2222-4222-8222-222222222222",
    email: "reader@example.test",
    aud: "authenticated",
    role: "authenticated",
    created_at: "2026-01-01T00:00:00Z",
  };
  const token = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({
        sub: user.id,
        role: "authenticated",
        exp: now + 3600,
        iat: now,
      }),
    ).toString("base64url"),
    "test-signature",
  ].join(".");
  await page.route("https://test-project.supabase.co/auth/v1/**", (route) =>
    route.fulfill({
      json: route.request().url().includes("/token")
        ? {
            access_token: token,
            refresh_token: "test-refresh",
            expires_in: 3600,
            token_type: "bearer",
            user,
          }
        : user,
    }),
  );
  await page.route(
    "https://test-project.supabase.co/rest/v1/rpc/**",
    async (route) => {
      if (control.denied)
        return route.fulfill({
          status: 403,
          json: { code: "42501", message: "Not authorized" },
        });
      if (control.unavailable)
        return route.fulfill({
          status: 503,
          json: { message: "Service unavailable" },
        });
      if (route.request().url().endsWith("koya_operations_status")) {
        return route.fulfill({ json: { roles: control.roles, jobs: [], ai: { reserved_or_charged_usd: 0, requests: 0, daily_reserved_or_charged_usd: 0, daily_limit_usd: null, monthly_limit_usd: null, policy_enabled: false }, actions: [], checked_at: "2026-12-17T00:00:00Z" } });
      }
      const args = route.request().postDataJSON();
      if (route.request().url().endsWith("koya_report_catalog_mode")) {
        control.catalogCalls.push(args);
        const matches = reports.filter(
          (r) =>
            (!args.p_period || r.period_kind === args.p_period) &&
            (!args.p_start ||
              (r.period_start === args.p_start && r.period_end === args.p_end)),
        );
        return route.fulfill({
          json: matches.slice(args.p_offset, args.p_offset + args.p_limit),
        });
      }
      if (control.detailDelay)
        await new Promise((r) => setTimeout(r, control.detailDelay));
      const report = reports.find((r) => r.run_id === args.p_run);
      return route.fulfill(
        report
          ? { json: report }
          : { status: 404, json: { code: "P0002", message: "Not found" } },
      );
    },
  );
  return control;
}
export async function signIn(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: /demo|sample|preview/i }),
  ).toHaveCount(0);
  await page.getByLabel("Email address").fill("reader@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Operations overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeEnabled();
}

export async function choosePeriod(page: Page, value: string) {
  const labels: Record<string, string> = {
    all: "All published periods",
    last_30_days: "Last 30 days",
    last_90_days: "Last 90 days",
    year_to_date: "Year to date",
    custom: "Custom ranges",
  };
  await page.getByRole("combobox", { name: "Period type" }).click();
  await page.getByRole("option", { name: labels[value], exact: true }).click();
}
