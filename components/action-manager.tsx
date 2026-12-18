"use client";
import { useCallback, useEffect, useState, useRef, type FormEvent } from "react";
import { z } from "zod";
import { getSupabase, friendlyError } from "@/lib/supabase";
const schema = z.array(z.object({ id: z.string(), revision: z.number(), title: z.string(), state: z.string(), run_id: z.string().nullable(), owner_id: z.string().nullable(), due_date: z.string().nullable() }));
type Action = z.infer<typeof schema>[number];
export function ActionManager({ canEdit }: {
    canEdit: boolean;
}) {
    const [owners, setOwners] = useState<{
        id: string;
        label: string;
    }[]>([]);
    const createIdentity=useRef<string|null>(null);
    const [rows, setRows] = useState<Action[]>([]);
    const [offset, setOffset] = useState(0);
    const [editing, setEditing] = useState<Action | null>(null);
    const [title, setTitle] = useState("");
    const [owner, setOwner] = useState("");
    const [due, setDue] = useState("");
    const [run, setRun] = useState("");
    const [state, setState] = useState("open");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const load = useCallback(async () => {
        try {
            const { data, error } = await getSupabase().rpc("koya_actions", { p_offset: offset }).abortSignal(AbortSignal.timeout(15000));
            if (error)
                throw error;
            setRows(schema.parse(data));
        }
        catch (error) {
            setMessage(friendlyError(error));
            setRows([]);
        }
    }, [offset]);
    useEffect(() => { void load(); const timer=setInterval(()=>{if(!document.hidden)void load();},60000);return()=>clearInterval(timer); }, [load]);
    useEffect(() => { let active = true; void (async () => { try {
        const { data, error } = await getSupabase().rpc("koya_action_owners").abortSignal(AbortSignal.timeout(15000));
        if (error)
            throw error;
        const parsed = z.array(z.object({ id: z.string(), label: z.string() })).parse(data);
        if (active)
            setOwners(parsed);
    }
    catch (error) {
        if (active)
            setMessage(friendlyError(error));
    } })(); return () => { active = false; }; }, []);
    function clear() {
        createIdentity.current=null; setEditing(null); setTitle(""); setOwner(""); setDue(""); setRun(""); setState("open"); }
    async function save(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        try {
            const { error } = await getSupabase().rpc("koya_save_action", { p_id: editing?.id ?? (createIdentity.current ??= crypto.randomUUID()), p_revision: editing?.revision ?? 0, p_run: run.trim() || null, p_title: title.trim(), p_owner: owner.trim() || null, p_due: due || null, p_state: state }).abortSignal(AbortSignal.timeout(20000));
            if (error)
                throw error;
            clear();
            await load();
            setMessage("Action saved.");
        }
        catch (error) {
            setMessage(friendlyError(error));
        }
        finally {
            setBusy(false);
        }
    }
    return <section><h3>Action ownership</h3><button type="button" disabled={busy} onClick={()=>void load()}>Refresh actions</button>{canEdit && <form onSubmit={save}><fieldset disabled={busy}><legend>{editing ? "Update action" : "Assign action"}</legend>
    <label>Action <input required minLength={3} maxLength={500} value={title} onChange={event => setTitle(event.target.value)}/></label>{" "}
    <label>Owner (optional) <select value={owner} onChange={event => setOwner(event.target.value)}><option value="">Unassigned</option>{owners.map(person => <option key={person.id} value={person.id}>{person.label}</option>)}</select></label>{" "}
    <label>Due date <input type="date" value={due} onChange={event => setDue(event.target.value)}/></label>{" "}
    <label>Related run ID (optional) <input value={run} onChange={event => setRun(event.target.value)}/></label>{" "}
    <label>Status <select value={state} onChange={event => setState(event.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label>{" "}
    <button type="submit">Save action</button> <button type="button" onClick={clear}>New action</button></fieldset></form>}
    <p role="status">{message}</p><table><caption>Tracked actions</caption><thead><tr><th>Action</th><th>Owner</th><th>Due</th><th>Status</th><th>Update</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{row.title}</td><td>{owners.find(person => person.id === row.owner_id)?.label ?? row.owner_id ?? "Unassigned"}</td><td>{row.due_date ?? "No date"}</td><td>{row.state}</td><td>{canEdit && <button type="button" onClick={() => { setEditing(row); setTitle(row.title); setOwner(row.owner_id ?? ""); setDue(row.due_date ?? ""); setRun(row.run_id ?? ""); setState(row.state); }}>Edit</button>}</td></tr>)}</tbody></table>
    <button type="button" disabled={!offset} onClick={() => setOffset(old => Math.max(0, old - 50))}>Previous actions</button> <button type="button" disabled={rows.length < 50} onClick={() => setOffset(old => old + 50)}>Next actions</button>
  </section>;
}
