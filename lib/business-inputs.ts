export type Field = {
    key: string;
    label: string;
    type?: "date" | "number";
    optional?: boolean;
    options?: string[];
};
export const businessInputs: Record<string, {
    label: string;
    fields: Field[];
}> = {
    departments: { label: "Department roster", fields: [{ key: "name", label: "Department name" }, { key: "valid_from", label: "Active from", type: "date" }, { key: "valid_to", label: "First inactive date", type: "date", optional: true }] },
    employment_episodes: { label: "Employment episodes and rehires", fields: [{ key: "employee_key", label: "Source employee ID" }, { key: "start_date", label: "Start date", type: "date" }, { key: "exit_date", label: "First inactive date", type: "date", optional: true }] },
    department_assignments: { label: "Department assignments and transfers", fields: [{ key: "employee_key", label: "Source employee ID" }, { key: "department_id", label: "Department" }, { key: "valid_from", label: "Assignment starts", type: "date" }, { key: "valid_to", label: "First inactive date", type: "date", optional: true }] },
    project_status_events: { label: "Project status history", fields: [{ key: "project_key", label: "Source project ID" }, { key: "effective_on", label: "Effective date", type: "date" }, { key: "status", label: "Status", options: ["In Progress", "Blocked", "Completed", "Cancelled", "Not Started"] }] },
    project_team_history: { label: "Project team history", fields: [{key:"project_key",label:"Source project ID"},{key:"team",label:"Team"},{key:"valid_from",label:"Assignment starts",type:"date"},{key:"valid_to",label:"First inactive date",type:"date",optional:true}] },
    capacity_periods: { label: "Owner capacity", fields: [{ key: "owner_key", label: "Owner reference" }, { key: "period_start", label: "Period starts", type: "date" }, { key: "period_end", label: "Period ends (inclusive)", type: "date" }, { key: "available_hours", label: "Available hours", type: "number" }] },
    project_allocations: { label: "Project effort allocations", fields: [{ key: "project_key", label: "Source project ID" }, { key: "owner_key", label: "Owner reference" }, { key: "period_start", label: "Period starts", type: "date" }, { key: "period_end", label: "Period ends (inclusive)", type: "date" }, { key: "planned_hours", label: "Planned hours", type: "number" }] },
    staffing_targets: { label: "Approved staffing targets", fields: [{ key: "department_id", label: "Department" }, { key: "period_start", label: "Period starts", type: "date" }, { key: "period_end", label: "Period ends (inclusive)", type: "date" }, { key: "target_headcount", label: "Target headcount", type: "number" }] },
    coverage: { label: "Verified dataset coverage", fields: [{ key: "dataset", label: "Complete dataset", options: ["departments", "employment_episodes", "department_assignments", "project_status_events", "capacity_periods", "project_allocations", "staffing_targets", "project_team_history"] }, { key: "period_start", label: "Verified from", type: "date" }, { key: "period_end", label: "Verified through", type: "date" }, { key: "evidence", label: "Verification evidence (at least 15 characters)" }] },
};
export function inputPayload(kind: string, values: Record<string, string>): Record<string, unknown> {
    const spec = businessInputs[kind];
    if (!spec)
        throw new Error("Unknown business input");
    return Object.fromEntries(spec.fields.map(field => {
        const raw = (values[field.key] ?? "").trim();
        if (!raw && !field.optional)
            throw new Error(`${field.label} is required`);
        if (!raw)
            return [field.key, null];
        if (field.type === "number") {
            const number = Number(raw);
            if (!Number.isFinite(number) || number < 0)
                throw new Error(`${field.label} must be non-negative`);
            if (field.key === "target_headcount" && !Number.isInteger(number))
                throw new Error("Headcount must be an integer");
            return [field.key, number];
        }
        if (field.options && !field.options.includes(raw))
            throw new Error(`Invalid ${field.label}`);
        return [field.key, raw];
    }));
}
