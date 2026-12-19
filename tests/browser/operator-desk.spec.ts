import { test, expect } from "@playwright/test";
import { mockDatabase, signIn } from "./helpers";

test("operator can create verified-input records with revision checks",async({page})=>{
 const control=await mockDatabase(page);control.roles=["operator"];
 const writes:Record<string,unknown>[]=[];
 await page.route("**/rpc/koya_operator_workspace",route=>route.fulfill({json:{runs:[],dead_jobs:[]}}));
 await page.route("**/rpc/koya_business_inputs",route=>route.fulfill({json:[]}));
 await page.route("**/rpc/koya_save_business_input",route=>{const body=route.request().postDataJSON();writes.push(body);return route.fulfill({json:{id:body.p_id,revision:1,...body.p_payload}});});
 await signIn(page);
 await page.getByText("System operations and AI budget",{exact:true}).click();
 await page.getByRole("button",{name:"Business inputs",exact:true}).click();
 await page.getByLabel("Department name",{exact:true}).fill("Engineering");
 await page.getByLabel("Active from",{exact:true}).fill("2025-01-01");
 await page.getByRole("button",{name:"Save record",exact:true}).click();
 await expect(page.getByText(/Saved. Changes affect future reports/)).toBeVisible();
 expect(writes).toHaveLength(1);expect(writes[0].p_expected_revision).toBe(0);expect(writes[0].p_kind).toBe("departments");
 expect(writes[0].p_payload).toEqual({name:"Engineering",valid_from:"2025-01-01",valid_to:null});
});

test("viewer sees operational summaries without editing business inputs",async({page})=>{
 await mockDatabase(page);await signIn(page);
 await page.getByText("System operations and AI budget",{exact:true}).click();
 await expect(page.getByRole("heading",{name:"Operations desk",exact:true})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Save record",exact:true})).toHaveCount(0);
});
