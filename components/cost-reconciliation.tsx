"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { getSupabase, friendlyError } from "@/lib/supabase";
const costs = z.array(z.object({ request_key: z.string(), model: z.string(), reserved_usd: z.number(), actual_usd: z.number().nullable(), receipt_key: z.string().nullable() }));
export function CostReconciliation({ canReconcile }: {
    canReconcile: boolean;
}) {
    const [adjustment, setAdjustment] = useState("");
    const [amount, setAmount] = useState("");
    const [adjustmentEvidence, setAdjustmentEvidence] = useState("");
    const [rows, setRows] = useState<z.infer<typeof costs>>([]);
    const [offset, setOffset] = useState(0);
    const [request, setRequest] = useState("");
    const [receipt, setReceipt] = useState("");
    const [actual, setActual] = useState("");
    const [input, setInput] = useState("");
    const [output, setOutput] = useState("");
    const [evidence, setEvidence] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const load = useCallback(async () => { try {
        const { data, error } = await getSupabase().rpc("koya_ai_costs", { p_offset: offset }).abortSignal(AbortSignal.timeout(15000));
        if (error)
            throw error;
        setRows(costs.parse(data));
    }
    catch (error) {
        setMessage(friendlyError(error));
        setRows([]);
    } }, [offset]);
    useEffect(() => { void load(); const timer=setInterval(()=>{if(!document.hidden)void load();},60000);return()=>clearInterval(timer); }, [load]);
    async function save(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        try {
            const { error } = await getSupabase().rpc("koya_reconcile_ai", { p_receipt: receipt.trim(), p_request: request.trim(), p_actual: Number(actual), p_input: input === "" ? null : Number(input), p_output: output === "" ? null : Number(output), p_evidence: evidence.trim() }).abortSignal(AbortSignal.timeout(20000));
            if (error)
                throw error;
            await load();
            setMessage("Provider receipt reconciled. The protective budget reservation remains unchanged.");
        }
        catch (error) {
            setMessage(friendlyError(error));
        }
        finally {
            setBusy(false);
        }
    }
    async function adjust(event: FormEvent) { event.preventDefault(); setBusy(true); try {
        const { error } = await getSupabase().rpc("koya_adjust_ai_cost", { p_adjustment: adjustment.trim(), p_request: request.trim(), p_amount: Number(amount), p_evidence: adjustmentEvidence.trim() }).abortSignal(AbortSignal.timeout(20000));
        if (error)
            throw error;
        await load();
        setMessage("Adjustment recorded with its own audit trail.");
    }
    catch (error) {
        setMessage(friendlyError(error));
    }
    finally {
        setBusy(false);
    } }
    return <section><h3>AI cost reconciliation</h3><p>Actual provider charges and protective reservations are separate. Attach evidence for each reconciliation; unknown charges stay unknown.</p>
    <table><caption>Requests and provider receipts</caption><thead><tr><th>Request</th><th>Model</th><th>Reserved USD</th><th>Actual USD</th><th>Receipt</th></tr></thead><tbody>{rows.map(row => <tr key={row.request_key}><td>{canReconcile ? <button type="button" onClick={() => setRequest(row.request_key)}>{row.request_key}</button> : row.request_key}</td><td>{row.model}</td><td>{row.reserved_usd}</td><td>{row.actual_usd ?? "Unreconciled"}</td><td>{row.receipt_key ?? "—"}</td></tr>)}</tbody></table>
    <button type="button" disabled={!offset} onClick={() => setOffset(old => Math.max(0, old - 50))}>Previous costs</button> <button type="button" disabled={rows.length < 50} onClick={() => setOffset(old => old + 50)}>Next costs</button>
    {canReconcile && <form onSubmit={save}><fieldset disabled={busy}><legend>Reconcile a verified provider receipt</legend>
      <label>Request key <input required value={request} onChange={event => setRequest(event.target.value)}/></label>{" "}
      <label>Provider receipt reference <input required maxLength={200} value={receipt} onChange={event => setReceipt(event.target.value)}/></label>{" "}
      <label>Actual USD <input required type="number" min={0} step="any" value={actual} onChange={event => setActual(event.target.value)}/></label>{" "}
      <label>Input tokens (optional) <input type="number" min={0} step={1} value={input} onChange={event => setInput(event.target.value)}/></label>{" "}
      <label>Output tokens (optional) <input type="number" min={0} step={1} value={output} onChange={event => setOutput(event.target.value)}/></label>{" "}
      <label>Evidence <textarea required minLength={15} value={evidence} onChange={event => setEvidence(event.target.value)}/></label><button type="submit">Reconcile receipt</button>
    </fieldset></form>}
    {canReconcile && <form onSubmit={adjust}><fieldset disabled={busy}><legend>Provider credit or billing adjustment</legend><p>Select a reconciled request above. Credits use a negative amount; the net charge cannot become negative.</p><label>Adjustment reference <input required maxLength={200} value={adjustment} onChange={event => setAdjustment(event.target.value)}/></label><label>Signed USD adjustment <input required type="number" step="any" value={amount} onChange={event => setAmount(event.target.value)}/></label><label>Adjustment evidence <textarea required minLength={15} value={adjustmentEvidence} onChange={event => setAdjustmentEvidence(event.target.value)}/></label><button type="submit" disabled={!request}>Record adjustment</button></fieldset></form>}
    <p role="status">{message}</p>
  </section>;
}
