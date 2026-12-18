import { z } from "zod";

const record = z.record(z.string(), z.unknown());
const catalogItem = z.object({
  run_id: z.string().uuid(),
  period_start: z.iso.date(),
  period_end: z.iso.date(),
  version: z.string(),
  published_at: z.iso.datetime({ offset: true }),
  period_kind: z.string(),
  period_label: z.string(),
});
export const catalogSchema = z.array(catalogItem);
export type CatalogItem = z.infer<typeof catalogItem>;
export const publishedSchema = catalogItem.extend({
  payload: z.object({
    report: z.object({
      reporting_config: record,
      metrics: z.object({
        sales: record,
        projects: record,
        people_ops: record,
      }),
      data_quality: record,
      reporting_assumptions: record.optional(),
      source_limitations: record.optional(),
    }),
    analysis: record,
    review: record,
    source_verification: z.array(record).optional(),
  }),
});
export type PublishedReport = z.infer<typeof publishedSchema>;
export type Department = "sales" | "projects" | "people_ops";
export type Format = "number" | "money" | "percent" | "days";
export interface Metric {
  key: string;
  label: string;
  department: Department;
  format: Format;
  description: string;
  direction: "up" | "down" | "neutral";
}
export const departmentNames: Record<Department, string> = {
  sales: "Sales",
  projects: "Project Delivery",
  people_ops: "People Ops",
};
export const metrics: Metric[] = [
  {
    key: "total_leads",
    label: "Total leads",
    department: "sales",
    format: "number",
    direction: "up",
    description:
      "Source-dated Sales records in the selected period, subject to identity/date exclusions.",
  },
  {
    key: "closed_won_deals",
    label: "Won deals",
    department: "sales",
    format: "number",
    direction: "up",
    description:
      "Recorded Closed Won status for leads dated in the period; no separate deal-close history is available.",
  },
  {
    key: "closed_lost_deals",
    label: "Lost deals",
    department: "sales",
    format: "number",
    direction: "down",
    description:
      "Recorded Closed Lost status for leads dated in the selected period.",
  },
  {
    key: "pipeline_value",
    label: "Pipeline value",
    department: "sales",
    format: "money",
    direction: "up",
    description:
      "Sum for Qualified and Proposal Sent leads in the period cohort. This is not a reconstructed historical pipeline snapshot.",
  },
  {
    key: "revenue_won",
    label: "Revenue won",
    department: "sales",
    format: "money",
    direction: "up",
    description:
      "Recorded deal amounts for Closed Won leads in the selected source-date cohort; not an audited revenue-recognition measure.",
  },
  {
    key: "win_rate",
    label: "Win rate",
    department: "sales",
    format: "percent",
    direction: "up",
    description:
      "Won deals / (won + lost deals). With no decisions, this measure is unavailable, not zero.",
  },
  {
    key: "marketing_spend",
    label: "Marketing spend",
    department: "sales",
    format: "money",
    direction: "neutral",
    description:
      "Sum of per-record attributed spend. USD is an assumption, not a verified source currency.",
  },
  {
    key: "cost_per_lead",
    label: "Cost per lead",
    department: "sales",
    format: "money",
    direction: "down",
    description:
      "Attributed marketing spend divided by the number of eligible leads.",
  },
  {
    key: "active_projects",
    label: "Active projects",
    department: "projects",
    format: "number",
    direction: "neutral",
    description:
      "Activity uses verified status history when eligible; otherwise inclusive kickoff/completion overlap is an estimate that includes completed-in-period projects. Do not add active and completed counts.",
  },
  {
    key: "completed_projects",
    label: "Completed projects",
    department: "projects",
    format: "number",
    direction: "up",
    description:
      "Projects with an eligible completion date in the selected period.",
  },
  {
    key: "blocked_projects",
    label: "Blocked projects",
    department: "projects",
    format: "number",
    direction: "down",
    description:
      "Verified blocking history when eligible; otherwise recorded Blocked status and estimated date overlap. Comparisons require verified history for both periods.",
  },
  {
    key: "on_time_completion_rate",
    label: "On-time completion",
    department: "projects",
    format: "percent",
    direction: "up",
    description:
      "On-time completions / completed projects with valid due and completion dates. Check the denominator before generalizing.",
  },
  {
    key: "average_delay",
    label: "Average late delay",
    department: "projects",
    format: "days",
    direction: "down",
    description:
      "Average calendar days late among late completed projects only.",
  },
  {
    key: "budget_variance",
    label: "Budget variance",
    department: "projects",
    format: "money",
    direction: "down",
    description:
      "Recorded lifetime actual minus budget for the completion cohort, not period spending. Positive means over budget.",
  },
  {
    key: "over_budget_projects",
    label: "Over-budget projects",
    department: "projects",
    format: "number",
    direction: "down",
    description:
      "Completed projects with recorded actual cost greater than budget; missing costs reduce completeness.",
  },
  {
    key: "applications",
    label: "Applications",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description: "Applications dated in the selected period.",
  },
  {
    key: "offers_accepted",
    label: "Offers accepted",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description: "Offer acceptance dates in the selected period.",
  },
  {
    key: "new_hires",
    label: "New hires",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description: "Start dates in the selected period; start date is inclusive.",
  },
  {
    key: "exits",
    label: "Exits",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description:
      "Exit dates in the selected period. Exit date is the first inactive day.",
  },
  {
    key: "active_headcount",
    label: "Active headcount",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description:
      "Active at period end. Null means the exact total is uncertain; the known subset is shown separately.",
  },
  {
    key: "opening_headcount",
    label: "Opening headcount",
    department: "people_ops",
    format: "number",
    direction: "neutral",
    description: "Active immediately before the selected period starts.",
  },
  {
    key: "time_to_hire",
    label: "Time to hire",
    department: "people_ops",
    format: "days",
    direction: "down",
    description:
      "Average application-to-start calendar days for starts in the selected period.",
  },
  {
    key: "offer_acceptance_time",
    label: "Offer acceptance time",
    department: "people_ops",
    format: "days",
    direction: "down",
    description:
      "Average application-to-accepted-offer calendar days for offers accepted in the period.",
  },
  {
    key: "attrition_rate",
    label: "Attrition rate",
    department: "people_ops",
    format: "percent",
    direction: "down",
    description:
      "Exits divided by headcount immediately before period start. Not annualized.",
  },
];
export function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function list(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(object) : [];
}
export function numeric(value: unknown): number | null {
  const n = typeof value === "number" ? value : object(value).value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}
export function text(value: unknown, fallback = "Not available"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}
export function periodMetrics(
  report: PublishedReport,
  department: Department,
  comparison = false,
) {
  return object(
    report.payload.report.metrics[department][
      comparison ? "comparison" : "selected"
    ],
  );
}
export function metricRaw(
  report: PublishedReport,
  metric: Metric,
  comparison = false,
) {
  return periodMetrics(report, metric.department, comparison)[metric.key];
}
export function metricValue(
  report: PublishedReport,
  metric: Metric,
  comparison = false,
) {
  return numeric(metricRaw(report, metric, comparison));
}
export function format(value: number | null, kind: Format = "number"): string {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  if (kind === "money")
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(value);
  if (kind === "percent")
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  return (
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value) +
    (kind === "days" ? " days" : "")
  );
}
export function dateLabel(date: string) {
  const d = new Date(date.length === 10 ? date + "T00:00:00Z" : date);
  return Number.isNaN(d.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(d);
}
export function comparison(
  report: PublishedReport,
  metric: Metric,
): { label: string; tone: "good" | "bad" | "neutral"; available: boolean } {
  const a = metricValue(report, metric),
    b = metricValue(report, metric, true);
  if (metric.key === "blocked_projects" && !(object(metricRaw(report, metric)).trend_available === true && object(metricRaw(report, metric, true)).trend_available === true))
    return {
      label: "Historical trend unavailable",
      tone: "neutral",
      available: false,
    };
  if (a === null || b === null)
    return {
      label: "Comparison unavailable",
      tone: "neutral",
      available: false,
    };
  const delta = a - b;
  const label =
    metric.format === "percent"
      ? `${delta > 0 ? "+" : ""}${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(delta * 100)} pp`
      : b === 0
        ? delta === 0
          ? "No change"
          : "No percentage baseline"
        : `${delta > 0 ? "+" : ""}${new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(delta / Math.abs(b))}`;
  return {
    label,
    available: true,
    tone:
      delta === 0 || metric.direction === "neutral"
        ? "neutral"
        : (metric.direction === "up") === delta > 0
          ? "good"
          : "bad",
  };
}
export function issues(report: PublishedReport) {
  return (Object.keys(departmentNames) as Department[]).flatMap((department) =>
    Object.entries(
      object(
        object(report.payload.report.data_quality[department]).quality_summary,
      ).issue_counts ?? {},
    ).map(([code, count]) => ({
      department,
      code,
      count: numeric(count) ?? 0,
    })),
  );
}
export function evidenceLabel(path: unknown): string {
  if (typeof path !== "string") return "Supporting metric";
  const key =
    path
      .split(".")
      .filter((p) => p !== "value")
      .at(-1) ?? "";
  return metrics.find((m) => m.key === key)?.label ?? key.replaceAll("_", " ");
}
export function evidenceText(fact: Record<string, unknown>): string {
  const path = text(fact.path, "");
  const metric = metrics.find(
    (m) =>
      (path.includes(`.${m.department}.`) &&
        path.endsWith(`.${m.key}.value`)) ||
      path.endsWith(`.${m.key}`),
  );
  return `${evidenceLabel(path)}: ${format(numeric(fact.value), metric?.format)}`;
}
export const riskLabels: Record<string, string> = {
  delivery_timeliness: "Delivery deadlines need attention",
  delivery_cost: "Completed work exceeded budget",
  data_quality: "Some figures need source clarification",
  hiring: "Review the hiring picture",
  sales_performance: "Review sales performance",
  workload_review: "Review workload distribution",
};

// CSV is always quoted and protects spreadsheet formula injection.
export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[\s]*[=+@-]/.test(s) && typeof value !== "number") s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function toCsv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
export function metricExport(
  report: PublishedReport,
  scope: "all" | Department,
) {
  const rows: unknown[][] = [
    [
      "Period start",
      "Period end",
      "Department",
      "Metric",
      "Value",
      "Unit",
      "Status",
      "Comparison value",
      "Definition",
    ],
  ];
  for (const metric of metrics.filter(
    (m) => scope === "all" || m.department === scope,
  )) {
    const raw = metricRaw(report, metric);
    const value = metricValue(report, metric);
    rows.push([
      report.period_start,
      report.period_end,
      departmentNames[metric.department],
      metric.label,
      value,
      metric.format === "money"
        ? "USD"
        : metric.format === "percent"
          ? "ratio"
          : metric.format,
      text(object(raw).status, value === null ? "unavailable" : "calculated"),
      metricValue(report, metric, true),
      metric.description,
    ]);
  }
  return toCsv(rows);
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    calculated: "Calculated",
    estimated: "Estimate",
    historical_status_unverified: "Recorded status",
    incomplete: "Incomplete",
    partial: "Partial",
    no_late_projects: "No late projects",
    no_qualifying_records: "No qualifying records",
    unavailable_no_leads: "No leads in period",
    unavailable_no_closed_deals: "No won/lost deals",
    unavailable_incomplete_marketing_spend: "Spend incomplete",
    unavailable: "Unavailable",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}
