"use client";
import { ArrowUpRight, ArrowRight, CircleAlert } from "lucide-react";
import { Badge, Panel } from "./report-views";
import {
  evidenceText,
  list,
  numeric,
  periodMetrics,
  riskLabels,
  text,
  format,
  type PublishedReport,
} from "@/lib/report";

export function BusinessPulse({ report }: { report: PublishedReport }) {
  const people = periodMetrics(report, "people_ops");
  const delivery = periodMetrics(report, "projects");
  return (
    <div className="business-pulse">
      <span>
        <b>{format(numeric(people.new_hires))}</b>{" "}
        {numeric(people.new_hires) === 1 ? "new hire" : "new hires"}
      </span>
      <span>
        <b>{format(numeric(people.exits))}</b>{" "}
        {numeric(people.exits) === 1 ? "exit" : "exits"}
      </span>
      <span>
        <b>{format(numeric(delivery.blocked_projects))}</b> recorded blocked
        projects
      </span>
    </div>
  );
}
export function RevenueDistribution({
  report,
  onOpen,
}: {
  report: PublishedReport;
  onOpen: () => void;
}) {
  const rows = list(periodMetrics(report, "sales").revenue_by_lead_source)
    .map((row) => ({
      name: text(row.display_label, text(row.lead_source, "Unspecified")),
      value: numeric(row.revenue),
    }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
  const maximum = Math.max(
    1,
    ...rows.map((row) => Math.max(0, row.value ?? 0)),
  );
  return (
    <Panel
      title="Revenue by lead source"
      eyebrow="Sales performance"
      aside={
        <button className="text-btn" onClick={onOpen}>
          View Sales <ArrowUpRight size={15} />
        </button>
      }
      className="revenue-distribution"
    >
      <div className="revenue-chart">
        {rows.length ? (
          rows.map((row, index) => (
            <div className="revenue-row" key={row.name}>
              <div>
                <span className="source-marker" data-index={index % 3} />
                <strong>{row.name}</strong>
                <b>{format(row.value, "money")}</b>
              </div>
              <div className="revenue-track">
                <span
                  data-index={index % 3}
                  style={{
                    width: `${Math.min(100, (Math.max(0, row.value ?? 0) / maximum) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="muted">
            No revenue breakdown was published for this period.
          </p>
        )}
      </div>
      <div className="distribution-foot">
        <span>Selected reporting period</span>
        <span>USD assumed</span>
      </div>
    </Panel>
  );
}
export function Priorities({
  report,
  onOpen,
}: {
  report: PublishedReport;
  onOpen: () => void;
}) {
  const analysis = report.payload.analysis;
  const risks = list(analysis.operational_risks_or_anomalies);
  const actions = list(analysis.recommended_actions);
  return (
    <Panel
      title="Needs attention"
      eyebrow="Operational review"
      className="priorities-panel"
      aside={
        <Badge tone="amber">
          {analysis.status === "validated"
            ? `${risks.length} ${risks.length === 1 ? "flag" : "flags"}`
            : "Analysis unavailable"}
        </Badge>
      }
    >
      {analysis.status !== "validated" ? (
        <p className="pad muted">
          This report was published with metrics only. No analysis is being
          substituted.
        </p>
      ) : (
        <>
          <div
            className="priority-rows"
            role="region"
            aria-label="Operational risks"
          >
            {risks.slice(0, 3).map((risk, i) => (
              <article className="priority-row" key={i}>
                <span className="priority-icon">
                  <CircleAlert size={16} />
                </span>
                <div>
                  <h3>
                    {riskLabels[text(risk.code, "")] ?? "Operational review"}
                  </h3>
                  <details>
                    <summary>Supporting figures</summary>
                    <ul>
                      {list(risk.evidence).map((fact, n) => (
                        <li key={n}>{evidenceText(fact)}</li>
                      ))}
                    </ul>
                  </details>
                </div>
              </article>
            ))}
            {!risks.length && (
              <p className="muted">
                No material risks were flagged in this report.
              </p>
            )}
          </div>
          <div className="priority-actions">
            <h3>Recommended next steps</h3>
            {actions.slice(0, 2).map((action, i) => (
              <p key={i}>
                <ArrowUpRight size={15} />
                {text(
                  action.action,
                  "Review the reported evidence with the department owner.",
                )}
              </p>
            ))}
            {!actions.length && (
              <p className="muted">
                No actions were included in the saved analysis.
              </p>
            )}
          </div>
        </>
      )}
      <button className="panel-link" onClick={onOpen}>
        Review risks & actions <ArrowRight size={16} />
      </button>
    </Panel>
  );
}
