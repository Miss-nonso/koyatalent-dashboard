import {
  format,
  evidenceText,
  list,
  metricRaw,
  metrics,
  numeric,
  object,
  periodMetrics,
  text,
  type Department,
  type PublishedReport,
} from "./report";

export function summaryStatements(report: PublishedReport): string[] {
  if (report.payload.analysis.status !== "validated") return [];
  const selected = list(report.payload.analysis.executive_summary);
  return [
    ...new Set(
      selected
        .map((f) => {
          const path = text(f.path, "");
          const value = numeric(f.value);
          const metric = metrics.find(
            (m) =>
              path === `metrics.${m.department}.selected.${m.key}` ||
              path === `metrics.${m.department}.selected.${m.key}.value`,
          );
          if (!metric) return `${evidenceText(f)}.`;
          const raw = object(metricRaw(report, metric));
          if (value === null) {
            if (
              metric.key === "active_headcount" &&
              typeof raw.known_active_count === "number"
            )
              return `Exact headcount is unavailable; ${format(raw.known_active_count)} employees are confirmed active${typeof raw.uncertain_records === "number" ? ` and ${format(raw.uncertain_records)} record(s) need review` : ""}.`;
            return `${metric.label} is unavailable because its calculation is incomplete.`;
          }
          if (metric.key === "on_time_completion_rate")
            return typeof raw.denominator === "number"
              ? `${format(value, "percent")} of completed projects with valid dates were on time (${format(numeric(raw.numerator))} of ${format(raw.denominator)}).`
              : `On-time completion was ${format(value, "percent")}.`;
          if (metric.key === "average_delay")
            return `Late completed projects averaged ${format(value, "days")} beyond their due dates.`;
          if (metric.key === "budget_variance")
            return `Recorded costs for completed projects were ${format(Math.abs(value), "money")} ${value > 0 ? "over" : value < 0 ? "under" : "in line with"} budget.`;
          if (metric.key === "revenue_won")
            return `Revenue won was ${format(value, "money")} for leads in the selected period.`;
          if (metric.key === "win_rate")
            return `Win rate was ${format(value, "percent")}${typeof raw.denominator === "number" ? ` across ${format(raw.denominator)} won or lost deals` : ""}.`;
          return `${metric.label}: ${format(value, metric.format)}.`;
        })
        .filter(Boolean),
    ),
  ];
}

export function periodWarnings(
  report: PublishedReport,
  department: Department,
): string[] {
  const selected = periodMetrics(report, department);
  const messages = [selected.warnings, selected.monetary_warnings]
    .flatMap((v) => (Array.isArray(v) ? v : []))
    .filter((v): v is string => typeof v === "string" && !!v.trim());
  for (const m of metrics.filter((m) => m.department === department)) {
    const raw = selected[m.key];
    const value = numeric(raw);
    const item = object(raw);
    if (value === null && item.status !== "no_late_projects")
      messages.push(
        `${m.label}: ${item.denominator === 0 ? "no eligible denominator; a rate cannot be calculated." : "not fully available. See the metric details for known values and exclusions."}`,
      );
    const excluded =
      numeric(item.excluded_records) ??
      numeric(item.excluded_projects) ??
      numeric(item.excluded_completed_projects);
    if (excluded !== null && excluded > 0)
      messages.push(
        `${m.label}: ${format(excluded)} record(s) excluded from this calculation.`,
      );
  }
  const coverage = object(selected.coverage);
  const exclusions = object(coverage.source_level_exclusions);
  for (const [key, count] of Object.entries(exclusions))
    if (typeof count === "number" && count > 0)
      messages.push(
        `${format(count)} source record(s) excluded: ${key.replaceAll("_", " ")}. Their reporting-period impact may be unknown.`,
      );
  if (selected.total_leads === 0)
    messages.push(
      "No eligible Sales records were dated in this reporting period. This does not prove that no business activity occurred.",
    );
  if (
    department === "projects" &&
    numeric(selected.active_projects) === 0 &&
    numeric(selected.completed_projects) === 0
  )
    messages.push(
      "No eligible active or completed projects were found for this period. Verify the source coverage.",
    );
  if (
    department === "people_ops" &&
    ["applications", "offers_accepted", "new_hires", "exits"].every(
      (k) => selected[k] === 0,
    )
  )
    messages.push(
      "No hiring or exit events were recorded for this period. This is separate from active headcount.",
    );
  return [...new Set(messages)];
}

export function analysisCoverage(
  report: PublishedReport,
  department: Department,
): string[] {
  const selected = periodMetrics(report, department);
  if (department === "projects")
    return [
      "Team workload is shown as project counts. Capacity and historical status changes are not supplied, so overload and changes in blocking cannot be established.",
      ...(Array.isArray(selected.delivery_load_by_owner)
        ? []
        : [
            "An owner-level workload breakdown was not included in this report.",
          ]),
    ];
  if (department === "people_ops")
    return [
      ...(Array.isArray(selected.exits_by_department)
        ? []
        : ["An exit breakdown by department was not included in this report."]),
      "Hiring sufficiency needs an agreed staffing plan and capacity data; hiring counts alone cannot establish it.",
      ...(Array.isArray(selected.department_period_activity)
        ? []
        : [
            "The report does not include an expected-department roster and period-activity counts. Missing departments cannot be treated as zero activity.",
          ]),
    ];
  return [
    "Marketing spend, pipeline and revenue are reported for the source-date cohort. They do not establish campaign ROI or whether spend meets a business target.",
  ];
}

export function qualityLabel(code: string) {
  const [field, issue] = code.split(":");
  const labels: Record<string, string> = {
    missing_or_invalid_status: "missing or unsupported status",
    missing_amount: "missing amount",
    missing_cost: "missing cost",
    missing_date: "blank date",
    invalid_or_unsupported_date: "invalid or unsupported date",
    missing_or_invalid_lead_source: "missing lead source",
  };
  return `${field.replaceAll("_", " ")} · ${labels[issue] ?? issue?.replaceAll("_", " ") ?? "requires review"}`;
}
