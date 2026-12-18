import { object, type PublishedReport, format } from "@/lib/report";
function rows(value: unknown) { return Array.isArray(value) ? value.map(object) : []; }
function hours(value: unknown) { return typeof value === "number" ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value) : "Unknown"; }
function amount(value: unknown) { return format(typeof value === "number" ? value : null, "number"); }
/** Display the immutable planning/history snapshot saved with this publication. */
export function BusinessContextView({ report }: {
    report: PublishedReport;
}) {
    const projects = object(object(report.payload.report.metrics.projects.business_context).selected);
    const previous = object(object(report.payload.report.metrics.projects.business_context).comparison);
    const previousHistory = object(previous.project_history);
    const people = object(object(report.payload.report.metrics.people_ops.business_context).selected);
    if (!Object.keys(projects).length && !Object.keys(people).length)
        return null;
    const history = object(projects.project_history);
    const policy = object(object(report.payload.report.reporting_assumptions).authoritative_source_policy);
    return <section className="panel" style={{ padding: 16, margin: "16px 0" }}>
    <h3>History and planning review</h3>
    {Object.keys(policy).length > 0 && <p>Headline headcount basis: {String(policy.headcount_basis).replaceAll('_',' ')}. Delivery activity basis: {String(policy.delivery_activity_basis).replaceAll('_',' ')}. History replaces proxies only when coverage and cohorts reconcile in both periods.</p>}
    <p>These inputs were captured with this report. Unverified coverage limits the conclusions; later planning edits do not rewrite this publication.</p>
    <p>Project history: {projects.history_complete ? "coverage verified" : "partial or not verified"} · People history: {people.people_complete ? "coverage verified" : "partial or not verified"} · Capacity: {projects.capacity_complete ? "coverage verified" : "partial or not verified"}</p>
    <p>{projects.history_complete ? "Historical" : "Known historical"} project counts: {amount(history.known_active_projects)} active · {amount(history.known_blocked_projects)} blocked · {amount(history.known_completed_projects)} completed.</p>
    <div style={{ overflowX: "auto" }}><table><caption>Historical delivery comparison — preceding equal reporting interval</caption><thead><tr><th>Measure</th><th>Selected period</th><th>Comparison period</th></tr></thead><tbody>{[["Active projects","known_active_projects"],["Blocked projects","known_blocked_projects"],["Completed projects","known_completed_projects"]].map(([label,key])=><tr key={key}><td>{label}</td><td>{projects.history_complete===true?amount(history[key]):"Unverified total"}</td><td>{previous.history_complete===true?amount(previousHistory[key]):"Unverified or unavailable"}</td></tr>)}</tbody></table><table><caption>Department headcount and exits{people.people_complete ? "" : " — confirmed subset"}</caption><thead><tr><th>Department</th><th>Headcount</th><th>Exits</th></tr></thead><tbody>{rows(people.departments).map((row, index) => <tr key={index}><td>{String(row.department ?? "Unassigned")}</td><td>{amount(row.known_headcount)}</td><td>{amount(row.known_exits)}</td></tr>)}</tbody></table>
    <table><caption>Staffing targets{people.people_complete && people.staffing_plan_complete ? "" : " — completeness not established"}</caption><thead><tr><th>Department</th><th>Known headcount</th><th>Approved target</th></tr></thead><tbody>{rows(people.staffing_targets).map((row, index) => <tr key={index}><td>{String(row.department ?? "Unassigned")}</td><td>{amount(row.known_headcount)}</td><td>{amount(row.target_headcount)}</td></tr>)}</tbody></table>
    <table><caption>Owner allocation versus capacity — hours prorated uniformly across dates</caption><thead><tr><th>Owner</th><th>Available hours</th><th>Planned hours</th><th>Review</th></tr></thead><tbody>{rows(projects.owner_load).map((row, index) => <tr key={index}><td>{String(row.owner_key ?? "Unassigned")}</td><td>{hours(row.available_hours)}</td><td>{hours(row.planned_hours)}</td><td>{projects.capacity_complete === true && row.over_capacity === true ? "Over capacity" : projects.capacity_complete === true && row.over_capacity === false ? "Within planned capacity" : "Insufficient verified capacity data"}</td></tr>)}</tbody></table></div>
  </section>;
}
