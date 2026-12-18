"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowDownToLine,
  ArrowUpRight,
  CheckCheck,
  CircleAlert,
  CircleHelp,
  Database,
  Search,
  X,
} from "lucide-react";
import {
  summaryStatements,
  periodWarnings,
  analysisCoverage,
  qualityLabel,
} from "@/lib/findings";
import {
  comparison,
  departmentNames,
  evidenceText,
  format,
  issues,
  list,
  metricRaw,
  metricValue,
  metrics,
  numeric,
  object,
  periodMetrics,
  riskLabels,
  text,
  statusLabel,
  type Department,
  type Metric,
  type PublishedReport,
} from "@/lib/report";

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Panel({
  title,
  eyebrow,
  aside,
  children,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2>{title}</h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Database size={28} />
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Modal({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    else if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          className="icon-btn"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function MetricCard({
  report,
  metric,
  onOpen,
}: {
  report: PublishedReport;
  metric: Metric;
  onOpen: (metric: Metric) => void;
}) {
  const value = metricValue(report, metric);
  const change = comparison(report, metric);
  const raw = object(metricRaw(report, metric));
  const status = text(raw.status, "calculated");
  const uncertain = status !== "calculated";
  return (
    <button
      className="metric-card"
      onClick={() => onOpen(metric)}
      title="View calculation and details"
    >
      <span className="metric-department">
        {departmentNames[metric.department]}
      </span>
      <span className="metric-label">
        {metric.label}
        <CircleHelp size={14} />
      </span>
      <strong className={value === null ? "missing" : ""}>
        {value === null && typeof raw.known_active_count === "number" && Number.isFinite(raw.known_active_count)
          ? `${format(raw.known_active_count, "number")} confirmed active`
          : format(value, metric.format)}
      </strong>
      <span className="metric-footer">
        <span className={`change ${change.tone}`}>
          {change.available &&
            /^[+-]/.test(change.label) &&
            (change.label.startsWith("-") ? (
              <ArrowDownRight size={13} />
            ) : (
              <ArrowUpRight size={13} />
            ))}{" "}
          {change.label}
        </span>
        {uncertain && (
          <span className="small-state">{statusLabel(status)}</span>
        )}
      </span>
      {value === null && typeof raw.known_active_count === "number" && (
        <span className="known-subset">
          Total incomplete · open details for calculation warnings
        </span>
      )}
    </button>
  );
}
function Evidence({ facts }: { facts: unknown }) {
  return (
    <ul className="evidence-list">
      {list(facts).map((f, i) => (
        <li key={i}>{evidenceText(f)}</li>
      ))}
    </ul>
  );
}
export function ExecutiveSummary({ report }: { report: PublishedReport }) {
  const statements = summaryStatements(report);
  return (
    <section className="management-brief" aria-label="Executive summary">
      <div className="brief-heading">
        <span className="brief-mark" />
        <h2>Executive summary</h2>
        <span>For the selected period</span>
      </div>
      {statements.length ? (
        <>
          <p className="brief-copy">{statements.slice(0, 2).join(" ")}</p>
          {statements.length > 2 && (
            <details className="brief-details">
              <summary>Read full summary</summary>
              {statements.slice(2).map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </details>
          )}
        </>
      ) : (
        <p className="brief-copy">
          No executive summary was published. The approved metrics remain
          available.
        </p>
      )}
    </section>
  );
}

export function DepartmentHighlights({
  report,
  department,
}: {
  report: PublishedReport;
  department: Department;
}) {
  const analysis = report.payload.analysis;
  const facts = list(object(analysis.department_insights)[department]);
  return (
    <Panel title="Department findings">
      {analysis.status === "validated" && facts.length ? (
        <Evidence facts={facts} />
      ) : (
        <p className="pad muted">
          No department findings were published for this period.
        </p>
      )}
      <details className="coverage-details">
        <summary>What this report cannot establish</summary>
        <ul>
          {analysisCoverage(report, department).map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </details>
    </Panel>
  );
}

export function Insights({
  report,
  full = false,
}: {
  report: PublishedReport;
  full?: boolean;
}) {
  const a = report.payload.analysis;
  const risks = list(a.operational_risks_or_anomalies);
  const actions = list(a.recommended_actions);
  if (a.status !== "validated")
    return (
      <Panel title="Risks and actions unavailable">
        <div className="notice amber">
          <CircleAlert size={20} />
          <p>This report was published with metrics only.</p>
        </div>
      </Panel>
    );
  return (
    <div className={full ? "insights-grid" : "overview-bottom"}>
      <Panel title="Operational risks">
        {risks.length ? (
          risks.map((r, i) => (
            <article className="risk" key={i}>
              <div>
                <h3>{riskLabels[text(r.code, "")] ?? "Operational review"}</h3>
                <Evidence facts={r.evidence} />
              </div>
            </article>
          ))
        ) : (
          <p className="muted pad">This report flagged no material risks.</p>
        )}
      </Panel>
      <Panel title="Recommended next steps">
        <div className="action-stack">
          {actions.length ? (
            actions.map((a, i) => (
              <article className="action" key={i}>
                <div className="action-icon">
                  <ArrowUpRight size={18} />
                </div>
                <div>
                  <h3>
                    {text(
                      a.action,
                      "Review the supporting metrics with the department owner.",
                    )}
                  </h3>
                  <Evidence facts={a.evidence} />
                </div>
              </article>
            ))
          ) : (
            <p className="muted">No actions were selected for this report.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
export function Breakdown({
  report,
  department,
  onExport,
}: {
  report: PublishedReport;
  department: Department;
  onExport: (rows: unknown[][], name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"label" | "value">("value");
  const selected = periodMetrics(report, department);
  const data =
    department === "sales"
      ? list(selected.revenue_by_lead_source).map((r) => ({
          name: text(r.display_label, text(r.lead_source, "Unspecified")),
          value: numeric(r.revenue),
          secondary: numeric(r.closed_won_deals),
          third: null,
        }))
      : department === "projects"
        ? list(selected.delivery_load_by_team).map((r) => ({
            name: text(r.display_label, text(r.team_key, "Unassigned")),
            value: numeric(r.active_during_period_estimate),
            secondary: numeric(r.completed_projects),
            third: numeric(r.recorded_blocked_overlap),
          }))
        : list(selected.headcount_by_department).map((r) => ({
            name: text(r.display_label, text(r.department, "Unassigned")),
            value: numeric(r.known_active_count),
            secondary: null,
            third: null,
          }));
  const rows = data
    .filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "label"
        ? a.name.localeCompare(b.name)
        : (b.value ?? -Infinity) - (a.value ?? -Infinity),
    );
  const max = Math.max(1, ...data.map((r) => Math.abs(r.value ?? 0)));
  const title =
    department === "sales"
      ? "Revenue by lead source"
      : department === "projects"
        ? "Delivery load by team"
        : "Known headcount by department";
  const verifiedDelivery = object(selected.active_projects).basis === "verified_status_history";
  const verifiedPeople = object(selected.active_headcount).basis === "verified_employment_history";
  const blockedTitle = verifiedDelivery ? "Blocked · history" : "Recorded blocked";
  const valueTitle =
    department === "sales"
      ? "Revenue won"
      : department === "projects"
        ? (verifiedDelivery ? "Active · verified history" : "Active · estimate")
        : (verifiedPeople ? "Active · verified history" : "Known active");
  return (
    <Panel
      title={title}
      aside={
        <button
          className="text-btn"
          disabled={!rows.length}
          onClick={() =>
            onExport(
              [
                [
                  "Group",
                  valueTitle,
                  ...(department === "projects"
                    ? ["Completed", blockedTitle]
                    : department === "sales"
                      ? ["Won deals"]
                      : []),
                ],
                ...rows.map((r) => [
                  r.name,
                  r.value,
                  ...(department === "projects"
                    ? [r.secondary, r.third]
                    : department === "sales"
                      ? [r.secondary]
                      : []),
                ]),
              ],
              department + "-breakdown",
            )
          }
        >
          <ArrowDownToLine size={15} /> Export rows
        </button>
      }
    >
      <div className="table-toolbar">
        <label className="search-field">
          <Search size={16} />
          <input
            aria-label="Search breakdown"
            placeholder="Search groups…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="select-label">
          Sort{" "}
          <select
            aria-label="Sort breakdown"
            value={sort}
            onChange={(e) => setSort(e.target.value as "label" | "value")}
          >
            <option value="value">Highest value</option>
            <option value="label">Name A–Z</option>
          </select>
        </label>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Group</th>
              <th>{valueTitle}</th>
              {department === "sales" && <th>Won deals</th>}
              {department === "projects" && (
                <>
                  <th>Completed</th>
                  <th>{blockedTitle}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">
                  <span>{r.name}</span>
                  <span className="bar-track">
                    <span
                      style={{
                        width: `${Math.min(100, (Math.abs(r.value ?? 0) / max) * 100)}%`,
                      }}
                    />
                  </span>
                </th>
                <td>
                  {format(r.value, department === "sales" ? "money" : "number")}
                </td>
                {department === "sales" && <td>{format(r.secondary)}</td>}
                {department === "projects" && (
                  <>
                    <td>{format(r.secondary)}</td>
                    <td>{format(r.third)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="empty-inline">
            No matching groups. Clear the search to see all available groups.
          </p>
        )}
      </div>
      <p className="panel-note">
        {department === "projects"
          ? "Activity includes completed projects. Do not add these columns; counts do not establish team overload."
          : department === "people_ops"
            ? "Known subset only when exact headcount is incomplete. Recorded departments do not reconstruct transfers."
            : "USD is assumed. Revenue is from leads in the selected date cohort."}{" "}
        Filters affect this table only.
      </p>
    </Panel>
  );
}
export function CompareBars({ report }: { report: PublishedReport }) {
  const keys = ["total_leads", "closed_won_deals", "closed_lost_deals"];
  const rows = metrics.filter((m) => keys.includes(m.key));
  const max = Math.max(
    1,
    ...rows.flatMap((m) => [
      metricValue(report, m) ?? 0,
      metricValue(report, m, true) ?? 0,
    ]),
  );
  return (
    <Panel
      title="Sales activity"
      eyebrow="Selected vs comparison period"
      aside={
        <span className="chart-legend">
          <i /> Selected <i /> Comparison
        </span>
      }
    >
      <div className="compare-chart">
        {rows.map((m) => (
          <div className="compare-group" key={m.key}>
            <div className="compare-values">
              <span>{m.label}</span>
              <strong>{format(metricValue(report, m))}</strong>
            </div>
            <div
              className="chart-track"
              title={`Selected: ${format(metricValue(report, m))}`}
            >
              <span
                style={{
                  width: `${((metricValue(report, m) ?? 0) / max) * 100}%`,
                }}
              />
            </div>
            <div
              className="chart-track secondary"
              title={`Comparison: ${format(metricValue(report, m, true))}`}
            >
              <span
                style={{
                  width: `${((metricValue(report, m, true) ?? 0) / max) * 100}%`,
                }}
              />
            </div>
            <span className="chart-caption">
              Comparison: {format(metricValue(report, m, true))}
            </span>
          </div>
        ))}
      </div>
      <p className="panel-note">
        Equal-duration preceding period where source coverage permits. No daily
        trend is inferred.
      </p>
    </Panel>
  );
}
export function Quality({ report }: { report: PublishedReport }) {
  const rows = issues(report);
  return (
    <>
      <div className="source-grid">
        {(Object.keys(departmentNames) as Department[]).map((d) => {
          const q = object(report.payload.report.data_quality[d]);
          const v = report.payload.source_verification?.find(
            (v) => v.source === d,
          );
          return (
            <Panel
              key={d}
              title={departmentNames[d]}
              aside={<Database size={18} />}
            >
              <div className="source-stat">
                <strong>{format(numeric(q.record_count))}</strong>
                <span>records retained</span>
              </div>
              <Badge
                tone={v?.reconciliation_status === "matched" ? "good" : "amber"}
              >
                {v?.reconciliation_status === "matched" ? (
                  <CheckCheck size={13} />
                ) : (
                  <CircleAlert size={13} />
                )}{" "}
                {text(v?.reconciliation_status, "Verification unavailable")}
              </Badge>
              <p className="muted source-detail">
                {format(numeric(object(q.quality_summary).records_with_issues))}{" "}
                records flagged during normalization
              </p>
            </Panel>
          );
        })}
      </div>
      <Panel title="Selected-period warnings">
        {(Object.keys(departmentNames) as Department[]).map((department) => {
          const warnings = periodWarnings(report, department);
          return (
            <div className="quality-period" key={department}>
              <h3>{departmentNames[department]}</h3>
              {warnings.length ? (
                <ul>
                  {warnings.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No period warning was published.</p>
              )}
            </div>
          );
        })}
      </Panel>
      <Panel title="Source-wide data issues">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Field / issue</th>
                <th>Occurrences</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{departmentNames[r.department]}</td>
                  <td>{qualityLabel(r.code)}</td>
                  <td>
                    <Badge tone="amber">{r.count}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <p className="empty-inline">
              No normalization issues were recorded. Source limitations may
              still apply.
            </p>
          )}
        </div>
        <p className="panel-note">
          These are source-wide normalization findings, not necessarily all in
          the selected period. A matched count verifies count agreement, not
          full content equality.
        </p>
      </Panel>
    </>
  );
}
