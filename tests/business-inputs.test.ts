import { test } from "node:test";
import assert from "node:assert/strict";
import { inputPayload } from "../lib/business-inputs";

test("business inputs preserve zero capacity and explicit open-ended dates",()=>{
 assert.deepEqual(inputPayload("capacity_periods",{owner_key:"owner-1",period_start:"2026-06-01",period_end:"2026-06-30",available_hours:"0"}),{owner_key:"owner-1",period_start:"2026-06-01",period_end:"2026-06-30",available_hours:0});
 assert.equal(inputPayload("employment_episodes",{employee_key:" E1 ",start_date:"2026-06-01",exit_date:""}).exit_date,null);
});
test("business inputs reject missing, negative and fractional-headcount values",()=>{
 assert.throws(()=>inputPayload("capacity_periods",{owner_key:"x",period_start:"2026-01-01",period_end:"2026-01-31",available_hours:"-1"}));
 assert.throws(()=>inputPayload("staffing_targets",{department_id:"id",period_start:"2026-01-01",period_end:"2026-01-31",target_headcount:"1.5"}));
 assert.throws(()=>inputPayload("departments",{}));
});
test("business input schemas reject unknown datasets and status values",()=>{
 assert.throws(()=>inputPayload("arbitrary_sql",{}));
 assert.throws(()=>inputPayload("project_status_events",{project_key:"P1",effective_on:"2026-01-01",status:"Invented"}));
});
