-- Read-only. Run using Supabase SQL Editor. This changes no tables or settings.
select name, exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname=name) as installed
from unnest(array[
 'koya_operations_status','koya_request_report','koya_operator_workspace',
 'koya_review_draft','koya_attest_source','koya_approve_reviewed_report',
 'koya_source_issues','koya_retry_dead_job','koya_actions','koya_action_owners',
 'koya_save_action','koya_business_inputs','koya_business_versions',
 'koya_retract_business_input','koya_save_business_input','koya_ai_costs',
 'koya_reconcile_ai','koya_adjust_ai_cost'
]) as functions(name);
-- Existing names alone do not verify signatures, privileges or runtime configuration.
