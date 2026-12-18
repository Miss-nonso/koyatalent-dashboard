"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { z } from "zod";
import { getSupabase, friendlyError } from "@/lib/supabase";
import { businessInputs, inputPayload } from "@/lib/business-inputs";
const rowSchema = z.array(z.object({ id: z.string().uuid(), revision: z.number().int().positive() }).catchall(z.unknown()));
type Row = Record<string, unknown> & {
    id: string;
    revision: number;
};
export function BusinessInputEditor() {
    const [retractReason, setRetractReason] = useState("");
    const [history, setHistory] = useState<{
        revision: number;
        payload: Record<string, unknown>;
        actor: string;
        recorded_at: string;
    }[]>([]);
    const [historyId, setHistoryId] = useState("");
    const [historyOffset, setHistoryOffset] = useState(0);
    const [kind, setKind] = useState("departments");
    const createIdentity = useRef<string | null>(null);
    const [rows, setRows] = useState<Row[]>([]);
    const [departments, setDepartments] = useState<Row[]>([]);
    const [offset, setOffset] = useState(0);
    const [editing, setEditing] = useState<Row | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const spec = businessInputs[kind];
    useEffect(() => {
        let active = true;
        void (async () => {
            try {
                const client = getSupabase();
                const [data, roster] = await Promise.all([
                    client.rpc("koya_business_inputs", { p_kind: kind, p_limit: 50, p_offset: offset }).abortSignal(AbortSignal.timeout(15000)),
                    client.rpc("koya_business_inputs", { p_kind: "departments", p_limit: 100, p_offset: 0 }).abortSignal(AbortSignal.timeout(15000)),
                ]);
                if (data.error || roster.error)
                    throw data.error ?? roster.error;
                if (active) {
                    setRows(rowSchema.parse(data.data));
                    setDepartments(rowSchema.parse(roster.data));
                }
            }
            catch (error) {
                if (active) {
                    setRows([]);
                    setMessage(friendlyError(error));
                }
            }
        })();
        return () => { active = false; };
    }, [kind, offset, busy]);
    function clear() {
        createIdentity.current = null;
        setEditing(null);
        setValues({});
    }
    async function save(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        try {
            const payload = inputPayload(kind, values);
            const { error } = await getSupabase().rpc("koya_save_business_input", {
                p_kind: kind, p_id: editing?.id ?? (createIdentity.current ??= crypto.randomUUID()),
                p_payload: payload, p_expected_revision: editing?.revision ?? 0,
            }).abortSignal(AbortSignal.timeout(20000));
            if (error)
                throw error;
            clear();
            setMessage("Saved. Changes affect future reports after review and publication.");
        }
        catch (error) {
            setMessage(friendlyError(error));
        }
        finally {
            setBusy(false);
        }
    }
    async function loadHistory(id: string, offset: number) {
        setBusy(true);
        try {
            const { data, error } = await getSupabase().rpc("koya_business_versions", { p_kind: kind, p_id: id, p_offset: offset }).abortSignal(AbortSignal.timeout(15000));
            if (error)
                throw error;
            const parsed = z.array(z.object({ revision: z.number(), payload: z.record(z.string(), z.unknown()), actor: z.string(), recorded_at: z.string() })).parse(data);
            setHistory(parsed);
            setHistoryId(id);
            setHistoryOffset(offset);
        }
        catch (error) {
            setMessage(friendlyError(error));
        }
        finally {
            setBusy(false);
        }
    }
    async function retract(row: Row) { setBusy(true); try {
        const { error } = await getSupabase().rpc("koya_retract_business_input", { p_kind: kind, p_id: row.id, p_expected_revision: row.revision, p_reason: retractReason.trim() }).abortSignal(AbortSignal.timeout(20000));
        if (error)
            throw error;
        clear();
        setMessage(`Record ${row.id} retracted. Its versions remain in the audit history.`);
    }
    catch (error) {
        setMessage(friendlyError(error));
    }
    finally {
        setBusy(false);
    } }
    return <section>
    <h3>Business inputs</h3>
    <p>Enter verified history and approved plans. Coverage is a separate attestation. Editing a dataset invalidates its earlier coverage attestations until it is checked again.</p>
    <label>Dataset <select disabled={busy} value={kind} onChange={event => { setKind(event.target.value); setRows([]); setHistory([]); setHistoryId(""); setOffset(0); clear(); }}>{Object.entries(businessInputs).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
    <form onSubmit={save}><fieldset disabled={busy}>
      <legend>{editing ? "Edit record" : "Add record"}</legend>
      {spec.fields.map(field => <label key={field.key} style={{ display: "block", margin: "8px 0" }}>{field.label}{field.optional ? " (optional)" : ""}{" "}
        {field.options ? <select required value={values[field.key] ?? ""} onChange={event => setValues(old => ({ ...old, [field.key]: event.target.value }))}><option value="">Choose</option>{field.options.map(option => <option key={option}>{option}</option>)}</select>
                : field.key === "department_id" ? <><input required list="department-choices" value={values[field.key] ?? ""} onChange={event => setValues(old => ({ ...old, [field.key]: event.target.value }))}/><datalist id="department-choices">{departments.map(row => <option key={row.id} value={row.id}>{String(row.name)}</option>)}</datalist><small>Choose a listed department or paste its ID. Suggestions show the first 100 records.</small></>
                    : <input required={!field.optional} type={field.type ?? "text"} min={field.type === "number" ? 0 : undefined} step={field.type === "number" ? (field.key === "target_headcount" ? 1 : "any") : undefined} value={values[field.key] ?? ""} onChange={event => setValues(old => ({ ...old, [field.key]: event.target.value }))}/>}
      </label>)}
      <button type="submit">Save record</button> <button type="button" onClick={clear}>New record</button>
    </fieldset></form>
    <p role="status">{message}</p>
    <label>Reason for retracting an incorrect record <textarea minLength={15} value={retractReason} onChange={event => setRetractReason(event.target.value)}/></label>
    <div style={{ overflowX: "auto" }}><table><caption>{spec.label}</caption><thead><tr>{spec.fields.map(field => <th key={field.key}>{field.label}</th>)}<th>Revision</th><th>Action</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}>{spec.fields.map(field => <td key={field.key}>{String(row[field.key] ?? "—")}</td>)}<td>{row.revision}</td><td><button type="button" onClick={() => { setEditing(row); setValues(Object.fromEntries(spec.fields.map(field => [field.key, String(row[field.key] ?? "")]))); }}>Edit</button> <button type="button" disabled={busy} onClick={() => void loadHistory(row.id, 0)}>History</button> <button type="button" disabled={busy || retractReason.trim().length < 15} onClick={() => void retract(row)}>Retract</button></td></tr>)}</tbody></table></div>
    <label>Record ID to inspect <input value={historyId} onChange={event => setHistoryId(event.target.value)}/></label> <button type="button" disabled={busy || !historyId} onClick={() => void loadHistory(historyId, 0)}>Inspect revisions</button>
    <button type="button" disabled={!offset} onClick={() => setOffset(old => Math.max(0, old - 50))}>Previous records</button> <button type="button" disabled={rows.length < 50} onClick={() => setOffset(old => old + 50)}>Next records</button>
  {historyId && <section><h4>Record history: {historyId}</h4><div style={{ overflowX: "auto" }}><table><caption>Immutable input revisions</caption><thead><tr><th>Revision</th><th>Actor</th><th>Recorded</th><th>Change</th>{spec.fields.map(field => <th key={field.key}>{field.label}</th>)}</tr></thead><tbody>{history.map(item => <tr key={item.revision}><td>{item.revision}</td><td>{item.actor}</td><td>{item.recorded_at}</td><td>{item.payload.retracted ? String(item.payload.retraction_reason ?? "Retracted") : "Saved"}</td>{spec.fields.map(field => <td key={field.key}>{String(item.payload[field.key] ?? "—")}</td>)}</tr>)}</tbody></table></div><button type="button" disabled={busy || !historyOffset} onClick={() => void loadHistory(historyId, Math.max(0, historyOffset - 50))}>Newer revisions</button> <button type="button" disabled={busy || history.length < 50} onClick={() => void loadHistory(historyId, historyOffset + 50)}>Older revisions</button></section>}
  </section>;
}
