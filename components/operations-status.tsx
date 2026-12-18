"use client";
import { useCallback, useEffect, useState } from "react";
import { OperatorDesk } from "./operator-desk";
import { reportingReference, type ReportingMode } from "@/lib/periods";
import { z } from "zod";
import { getSupabase, friendlyError } from "@/lib/supabase";

const statusSchema = z.object({
  roles: z.array(z.string()).nullable(),
  jobs: z.array(z.object({kind: z.string(), status: z.string(), count: z.number()})),
  ai: z.object({reserved_or_charged_usd: z.number(), requests: z.number(), daily_reserved_or_charged_usd: z.number(), daily_limit_usd: z.number().nullable(), monthly_limit_usd: z.number().nullable(), policy_enabled: z.boolean()}),
  actions: z.array(z.object({id: z.string().uuid(), title: z.string(), due_date: z.string().nullable(), state: z.string()})),
  cloud_runtime: z.object({wake_enabled:z.boolean(),last_wake_attempt:z.string().nullable(),last_http_status:z.number().nullable(),last_error:z.string().nullable(),next_attempt:z.string().nullable(),email_enabled:z.boolean()}).optional(),
  checked_at: z.string(),
});
type Status = z.infer<typeof statusSchema>;

/** Operational visibility uses a separately authorized RPC, never direct tables. */
export function OperationsStatus() {
  const [data, setData] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<ReportingMode>('assessment');
  const [period, setPeriod] = useState("last_30_days");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data: value, error: failure } = await getSupabase()
      .rpc("koya_operations_status").abortSignal(AbortSignal.timeout(15000));
    if (failure) { setData(null); setError("System status is unavailable. Ask your administrator to check access and service health."); return; }
    const parsed = statusSchema.safeParse(value);
    if (!parsed.success) { setError("System status could not be read. Please try again later."); return; }
    setData(parsed.data); setError("");
  }, []);
  useEffect(() => { void load(); const timer = setInterval(() => { if (!document.hidden) void load(); }, 60000); return () => clearInterval(timer); }, [load]);
  async function requestReport() {
    setBusy(true); setMessage("");
    try {
      const configuration = period === "custom"
        ? { reporting_period: period, custom_start_date: start, custom_end_date: end }
        : { reporting_period: period };
      const { data, error } = await getSupabase().rpc("koya_request_report", { p_configuration: {...configuration, reporting_mode:mode}, p_request: crypto.randomUUID() });
      if (error) throw error;
      setMessage(`Report request queued: ${data}. Review and approval are required before publication.`);
      await load();
    } catch (error) { setMessage(friendlyError(error)); }
    finally { setBusy(false); }
  }
  return <details className="panel" style={{ margin: "16px 0", padding: 16 }}>
    <summary>System operations and AI budget</summary>
    <button type="button" onClick={() => void load()}>Check status</button>
    {error && <p role="status">{error}</p>}
    {data && <>
      <p>AI policy: {data.ai.policy_enabled ? "Enabled" : "Disabled — pricing and limits require configuration"}. Daily usage ${data.ai.daily_reserved_or_charged_usd.toFixed(4)} / {data.ai.daily_limit_usd === null ? "limit not configured" : `$${data.ai.daily_limit_usd.toFixed(2)}`}.</p>
      <p>AI usage this month: ${Number(data.ai.reserved_or_charged_usd).toFixed(4)} reserved or charged · {data.ai.requests} requests · monthly limit {data.ai.monthly_limit_usd === null ? "not configured" : `$${data.ai.monthly_limit_usd.toFixed(2)}`}. Unknown billing retains its reservation.</p>
      <table><caption>Durable processing queues</caption><thead><tr><th>Queue</th><th>Status</th><th>Jobs</th></tr></thead>
        <tbody>{data.jobs.map((job) => <tr key={`${job.kind}:${job.status}`}><td>{job.kind}</td><td>{job.status}</td><td>{job.count}</td></tr>)}</tbody></table>
      {data.cloud_runtime && <p>Cloud queue wake: {data.cloud_runtime.wake_enabled ? 'enabled' : 'not enabled'}. Email: {data.cloud_runtime.email_enabled ? 'enabled' : 'not enabled'}. Last wake HTTP: {data.cloud_runtime.last_http_status ?? 'not yet recorded'}.{data.cloud_runtime.last_error && <> Action needed: {data.cloud_runtime.last_error}.</>}</p>}
      <p>Checked {new Date(data.checked_at).toLocaleString()}</p>
      {data.roles?.includes("operator") && <fieldset disabled={busy}>
        <legend>Request a source refresh</legend>
        <label>Mode <select value={mode} onChange={event => {setMode(event.target.value as ReportingMode);setStart('');setEnd('');}}><option value="assessment">Assessment</option><option value="production">Production — verified real sources required</option></select></label>
        <label>Reporting period <select value={period} onChange={event => setPeriod(event.target.value)}>
          <option value="last_30_days">Last 30 days</option><option value="last_90_days">Last 90 days</option><option value="year_to_date">Year to date</option><option value="custom">Custom range</option>
        </select></label>
        {period === "custom" && <><label>Start date <input type="date" value={start} max={reportingReference(mode)} onChange={event => setStart(event.target.value)} /></label><label>End date <input type="date" min={start} max={reportingReference(mode)} value={end} onChange={event => setEnd(event.target.value)} /></label></>}
        <button type="button" disabled={period === "custom" && (!start || !end || start > end)} onClick={() => void requestReport()}>Queue report</button>
      </fieldset>}
      {data.actions?.length > 0 && <ul>{data.actions.map(action => <li key={action.id}>{action.title} · {action.state} · due {action.due_date ?? "not set"}</li>)}</ul>}
      <p role="status">{message}</p>
      {(data.roles?.includes("operator") || data.roles?.includes("approver")) && <OperatorDesk roles={data.roles??[]}/>}

    </>}
  </details>;
}
