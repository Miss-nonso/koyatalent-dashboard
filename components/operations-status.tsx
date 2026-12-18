"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { OperatorDesk } from "./operator-desk";
import { reportingReference, type ReportingMode } from "@/lib/periods";
import { reportConfiguration } from "@/lib/report-request";
import { z } from "zod";
import { getSupabase } from "@/lib/supabase";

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
  const [mode, setMode] = useState<ReportingMode>("assessment");
  const requestIdentity = useRef<{ key: string; id: string } | null>(null);
  const submitting = useRef(false);
  const statusSequence = useRef(0);
  const [period, setPeriod] = useState("last_30_days");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const sequence = ++statusSequence.current;
    try {
      const { data: value, error: failure } = await getSupabase()
        .rpc("koya_operations_status").abortSignal(AbortSignal.timeout(15000));
      if (failure) throw failure;
      const parsed = statusSchema.safeParse(value);
      if (!parsed.success) throw new Error("Invalid system status");
      if (sequence !== statusSequence.current) return;
      setData(parsed.data); setError("");
    } catch (failure) {
      if (sequence !== statusSequence.current) return;
      setData(null);
      const code = (failure as { code?: string }).code;
      setError(code === "PGRST202" || code === "42883"
        ? "Operations database functions are missing. Your administrator must install the existing operations migrations before report requests can run."
        : code === "42501"
          ? "Your account needs an operations membership. Ask your administrator to grant viewer, operator or approver access."
          : "System status is unavailable. Check your connection and use Check status to retry.");
    }
  }, []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden && navigator.onLine) void load(); }, 30000);
    return () => { clearInterval(timer); statusSequence.current++; };
  }, [load]);
  async function requestReport() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setMessage("");
    try {
      const configuration = reportConfiguration(period, start, end, mode);
      const key = JSON.stringify(configuration);
      // Keep the same identity after a lost response, so Retry cannot duplicate the write.
      if (requestIdentity.current?.key !== key)
        requestIdentity.current = { key, id: crypto.randomUUID() };
      const { data: job, error: failure } = await getSupabase().rpc("koya_request_report", {
        p_configuration: configuration, p_request: requestIdentity.current.id,
      }).abortSignal(AbortSignal.timeout(20000));
      if (failure) throw failure;
      const id = z.string().uuid().parse(job);
      setQueued(true);
      setMessage(`Report request queued. Job ID: ${id}. Processing, review and publication must finish before it appears in the published reports. Repeating this unchanged request reuses its request ID.`);
      await load();
    } catch (failure) {
      const code = (failure as { code?: string }).code;
      setMessage(failure instanceof RangeError ? failure.message
        : code === "42501" ? "Only an operator can queue a report. Ask your administrator to grant the operator role."
        : code === "PGRST202" || code === "42883" ? "The report queue function is missing. Ask your administrator to install the operations migrations."
        : "The request could not be confirmed. Check the operations queue, then retry the same range; its request ID is preserved in this tab to avoid a duplicate.");
    } finally { submitting.current = false; setBusy(false); }
  }
  return <details className="panel" style={{ margin: "16px 0", padding: 16 }}>
    <summary>System operations and AI budget</summary>
    <p>Request source processing below; Refresh only reloads published results.</p>
    <button className="btn" type="button" onClick={() => void load()}>Check status</button>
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
        <label>Mode <select aria-label="Mode" value={mode} onChange={event => {setMode(event.target.value as ReportingMode);setStart("");setEnd("");}}><option value="assessment">Assessment</option><option value="production">Production — verified real sources required</option></select></label>
        <label>Reporting period <select aria-label="Reporting period" value={period} onChange={event => setPeriod(event.target.value)}>
          <option value="last_30_days">Last 30 days</option><option value="last_90_days">Last 90 days</option><option value="year_to_date">Year to date</option><option value="custom">Custom range</option>
        </select></label>
        {period === "custom" && <><label>Start date <input type="date" min={mode === "assessment" ? "2025-01-01" : undefined} value={start} max={reportingReference(mode)} onChange={event => setStart(event.target.value)} /></label><label>End date <input type="date" min={start} max={reportingReference(mode)} value={end} onChange={event => setEnd(event.target.value)} /></label></>}
        <button className="btn primary" type="button" disabled={period === "custom" && (!start || !end || start > end)} onClick={() => void requestReport()}>Queue report</button>
      </fieldset>}
      {!data.roles?.includes("operator") && <p>Report requests require the operator role. Approvers can review and publish reports; queueing requires a separate operator role.</p>}
      {data.cloud_runtime?.wake_enabled === false && <p role="alert">Automatic processing is not enabled. An administrator must enable Cloud queue wake, or process pending jobs through workflow 02. Queuing alone does not run workflow 01.</p>}
      {data.actions?.length > 0 && <ul>{data.actions.map(action => <li key={action.id}>{action.title} · {action.state} · due {action.due_date ?? "not set"}</li>)}</ul>}
      <p role="status">{message}</p>
      {queued && <button className="btn" type="button" disabled={busy} onClick={() => { requestIdentity.current = null; setQueued(false); setMessage("Ready for a new request. Queueing again may run another paid analysis."); }}>Start another request</button>}
      {(data.roles?.includes("operator") || data.roles?.includes("approver")) && <OperatorDesk roles={data.roles??[]}/>}

    </>}
  </details>;
}
