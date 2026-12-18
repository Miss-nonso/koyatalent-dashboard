import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { BusinessContextView } from "../components/business-context-view";
import { fixtureReport } from "./fixtures/published-report";
test("unverified capacity cannot claim overload even when a stored flag contradicts it",()=>{
 const report=structuredClone(fixtureReport);
 report.payload.report.metrics.projects.business_context={selected:{history_complete:false,capacity_complete:false,project_history:{},owner_load:[{owner_key:"owner",available_hours:1.5,planned_hours:2.5,over_capacity:true}]}};
 const html=renderToStaticMarkup(<BusinessContextView report={report}/>);
 assert.match(html,/Insufficient verified capacity data/);assert.doesNotMatch(html,/>Over capacity</);assert.match(html,/>1.5</);
});
test("existing publications are not retroactively assigned new planning history",()=>{
 assert.equal(renderToStaticMarkup(<BusinessContextView report={fixtureReport}/>),"");
});
