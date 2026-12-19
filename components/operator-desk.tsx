"use client";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { getSupabase, friendlyError } from "@/lib/supabase";
import { metrics, object, format } from "@/lib/report";
import { BusinessInputEditor } from "./business-input-editor";
import { ActionManager } from "./action-manager";
import { CostReconciliation } from "./cost-reconciliation";
const workspace = z.object({ runs: z.array(z.object({ run_id: z.string(), status: z.string(), period_start: z.string(), period_end: z.string() })), dead_jobs: z.array(z.object({ id: z.string(), kind: z.string(), last_error: z.string().nullable(), attempts: z.number() })) });
const reviewSchema = z.object({ review_token:z.string(), run_id: z.string(), status: z.string(), report: z.record(z.string(), z.unknown()).nullable(), source_checks: z.array(z.object({ source: z.string(), received_count: z.number().nullable(), reconciliation_status: z.string() })), analysis: z.record(z.string(), z.unknown()).nullable() });
export function OperatorDesk({ roles }: {
    roles: string[];
}) {
    const operator = roles.includes("operator"), approver = roles.includes("approver");
    const [tab, setTab] = useState("runs");
    const [data, setData] = useState<z.infer<typeof workspace> | null>(null);
    const [lookup,setLookup]=useState("");
    const [jobOffset,setJobOffset]=useState(0);
    const [offset, setOffset] = useState(0);
    const [review, setReview] = useState<z.infer<typeof reviewSchema> | null>(null);
    const [issues, setIssues] = useState<unknown>(null);
    const [issueOffset, setIssueOffset] = useState(0);
    const [reason, setReason] = useState("");
    const [numericOnly, setNumericOnly] = useState(false);
    const [source, setSource] = useState("sales");
    const [count, setCount] = useState("");
    const [evidence, setEvidence] = useState("");
    const [recoveryReason, setRecoveryReason] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const load = useCallback(async () => { try {
        const { data, error } = await getSupabase().rpc("koya_operator_workspace", { p_limit: 20, p_offset: offset, p_job_offset:jobOffset }).abortSignal(AbortSignal.timeout(15000));
        if (error)
            throw error;
        setData(workspace.parse(data));
    }
    catch (error) {
        setData(null);
        setMessage(friendlyError(error));
    } }, [offset,jobOffset]);
    useEffect(() => { void load(); const timer=setInterval(()=>{if(!document.hidden)void load();},60000);return()=>clearInterval(timer); }, [load]);
    async function execute(name: string, args: Record<string, unknown>, success: string) { setBusy(true); setMessage(""); try {
        const { data, error } = await getSupabase().rpc(name, args).abortSignal(AbortSignal.timeout(20000));
        if (error)
            throw error;
        setMessage(success);
        await load();
        return data;
    }
    catch (error) {
        setMessage(friendlyError(error));
        return null;
    }
    finally {
        setBusy(false);
    } }
    async function inspect(run: string) { const value = await execute("koya_review_draft", { p_run: run }, "Draft loaded. Check data and evidence before approval."); if (value) {
        const parsed = reviewSchema.safeParse(value);
        if (!parsed.success) {
            setMessage("The draft response is invalid. Contact your administrator.");
            return;
        }
        setReview(parsed.data);
        setIssues(null);
        setIssueOffset(0);
        setReason("");
        setNumericOnly(false);
    } }
    return <section className="operations-desk"><h3>Operations desk</h3><nav className="operations-tabs" aria-label="Operations tools">{["runs", ...(operator ? ["business inputs"] : []), "actions", "costs"].map(item => <button className="btn" type="button" key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item === "runs" ? "Runs" : item === "business inputs" ? "Business inputs" : item === "actions" ? "Actions" : "Costs"}</button>)}</nav>
    {tab === "business inputs" && operator && <BusinessInputEditor />}{tab === "actions" && <ActionManager canEdit={operator}/>} {tab === "costs" && <CostReconciliation canReconcile={approver}/>}
    {tab === "runs" && <><div className="operations-toolbar"><label>Inspect run by ID <input value={lookup} onChange={event=>setLookup(event.target.value)}/></label> <button className="btn" type="button" disabled={busy||!lookup.trim()} onClick={()=>void inspect(lookup.trim())}>Open run</button><button className="btn" type="button" disabled={busy} onClick={() => void load()}>Refresh operations</button></div><table><caption>Reporting runs</caption><thead><tr><th>Period</th><th>Status</th><th>Review</th></tr></thead><tbody>{data?.runs.map(run => <tr key={run.run_id}><td>{run.period_start} – {run.period_end}</td><td>{run.status}</td><td><button className="btn" type="button" disabled={busy} onClick={() => void inspect(run.run_id)}>Inspect run</button></td></tr>)}</tbody></table>
      <button className="btn" type="button" disabled={!offset || busy} onClick={() => setOffset(old => Math.max(0, old - 20))}>Previous runs</button> <button className="btn" type="button" disabled={busy || data?.runs.length !== 20} onClick={() => setOffset(old => old + 20)}>Next runs</button>
      {review && <section><h4>Review {review.run_id}</h4><p>Status: {review.status}</p><table><caption>Source reconciliation</caption><thead><tr><th>Source</th><th>Received</th><th>Status</th></tr></thead><tbody>{review.source_checks.map(check => <tr key={check.source}><td>{check.source}</td><td>{check.received_count ?? "Unknown"}</td><td>{check.reconciliation_status}</td></tr>)}</tbody></table>
        <table><caption>Draft metrics</caption><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>{metrics.map(metric => { const raw = object(object(object(review.report?.metrics)[metric.department]).selected)[metric.key]; const value = typeof raw === "number" ? raw : object(raw).value; return <tr key={metric.department + metric.key}><td>{metric.label}</td><td>{format(typeof value === "number" ? value : null, metric.format)}</td></tr>; })}</tbody></table>
        <details><summary>Analysis and report warnings</summary><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify({ analysis: review.analysis, data_quality: review.report?.data_quality }, null, 2)}</pre></details>
        {operator && <fieldset disabled={busy}><legend>Verify source evidence</legend><label>Source <select value={source} onChange={event => setSource(event.target.value)}><option value="sales">Sales</option><option value="projects">Projects</option><option value="people_ops">People Ops</option></select></label>{" "}<label>Independently checked count <input type="number" min={0} step={1} value={count} onChange={event => setCount(event.target.value)}/></label><label>Evidence <textarea minLength={15} value={evidence} onChange={event => setEvidence(event.target.value)}/></label><button className="btn" type="button" disabled={count === "" || evidence.trim().length < 15} onClick={() => void execute("koya_attest_source", { p_run: review.run_id, p_source: source, p_expected: Number(count), p_evidence: evidence.trim() }, "Attestation recorded. Reload this draft to inspect the result.")}>Record source verification</button>
          <button className="btn" type="button" onClick={async () => { const value = await execute("koya_source_issues", { p_run: review.run_id, p_offset: issueOffset }, "Source diagnostics loaded."); if (value) {
                    setIssues(value);
                    setIssueOffset(old => old + 50);
                } }}>Load next source-issue page</button><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{issues ? JSON.stringify(issues, null, 2) : "No diagnostics loaded."}</pre>
        </fieldset>}
        {approver && <fieldset disabled={busy}><legend>Publish reviewed report</legend><label>Review findings <textarea minLength={15} value={reason} onChange={event => setReason(event.target.value)}/></label><label><input type="checkbox" checked={numericOnly} onChange={event => setNumericOnly(event.target.checked)}/> Explicitly approve numeric-only publication if AI is unavailable</label><button className="btn" type="button" disabled={reason.trim().length < 15 || !review.report || !["blocked","ready"].includes(review.status)} onClick={() => void execute("koya_approve_reviewed_report", { p_run: review.run_id, p_review_token:review.review_token, p_reason: reason.trim(), p_numeric_only: numericOnly }, "Report published. Automatic dashboard checks will detect it.")}>Approve report</button></fieldset>}
      </section>}
      <h4>Exhausted jobs</h4><p>Recovery creates a new bounded job and retains the original failure history.</p>{operator && <label>Recovery rationale <textarea minLength={15} value={recoveryReason} onChange={event => setRecoveryReason(event.target.value)}/></label>}
      <ul>{data?.dead_jobs.map(job => <li key={job.id}><span style={{overflowWrap:"anywhere"}}>{job.id}</span> · {job.kind} · {job.attempts} attempts · {job.last_error ?? "No error detail"}{operator && <button className="btn" type="button" disabled={busy || recoveryReason.trim().length < 15} onClick={() => void execute("koya_retry_dead_job", { p_job: job.id, p_reason: recoveryReason.trim() }, "Recovery queued with a new bounded attempt group.")}>Recover job</button>}</li>)}</ul>
      <button className="btn" type="button" disabled={busy||!jobOffset} onClick={()=>setJobOffset(old=>Math.max(0,old-20))}>Previous failed jobs</button> <button className="btn" type="button" disabled={busy||data?.dead_jobs.length!==20} onClick={()=>setJobOffset(old=>old+20)}>Next failed jobs</button>
    </>}<p role="status">{message}</p>
  </section>;
}
