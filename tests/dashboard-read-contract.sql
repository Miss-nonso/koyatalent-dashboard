-- TEST ONLY, isolated database with v2 fixture and at least one published report.
-- The auth function override is a local stub, never apply it to Supabase.
begin;
create or replace function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
insert into auth.users(id) values('22222222-2222-4222-8222-222222222222') on conflict do nothing;
insert into ops_reporting_v2.dashboard_readers values('22222222-2222-4222-8222-222222222222') on conflict do nothing;
do $test$
declare r uuid; catalog jsonb; denied boolean;
begin
 denied:=false;begin perform public.koya_report_catalog();exception when insufficient_privilege then denied:=true;end;assert denied,'anonymous session rejected';
 perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
 catalog:=public.koya_report_catalog(1,0,null,null,null);
 assert jsonb_array_length(catalog)=1,'bounded catalog';
 r:=(catalog->0->>'run_id')::uuid;
 assert public.koya_report_detail(r)->>'run_id'=r::text,'detail identity';
 assert not (catalog->0 ? 'payload'),'catalog excludes report payload';
 assert public.koya_report_detail(r)->'payload' is not null,'detail includes approved aggregate';
 denied:=false;begin perform public.koya_report_catalog(51,0);exception when others then denied:=true;end;assert denied,'oversized page rejected';
 denied:=false;begin perform public.koya_report_catalog(1,-1);exception when others then denied:=true;end;assert denied,'negative offset rejected';
 denied:=false;begin perform public.koya_report_catalog(1,0,'invalid');exception when others then denied:=true;end;assert denied,'invalid mode rejected';
 assert not has_function_privilege('anon','public.koya_report_detail(uuid)','EXECUTE'),'anonymous role denied';
 assert not has_function_privilege('ops_n8n','public.koya_report_detail(uuid)','EXECUTE'),'runtime does not read dashboard';
end $test$;
rollback;
