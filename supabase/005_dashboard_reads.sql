-- Additive read-only dashboard API. Requires the previously installed v2 schema.
begin;
create or replace function public.koya_report_catalog(p_limit integer default 20,p_offset integer default 0,p_period text default null,p_start date default null,p_end date default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from ops_reporting_v2.dashboard_readers where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_limit is null or p_limit<1 or p_limit>50 or p_offset is null or p_offset<0 then raise exception 'Invalid page request'; end if;
 if p_period is not null and p_period not in ('last_30_days','last_90_days','year_to_date','custom') then raise exception 'Invalid period'; end if;
 if (p_start is not null and p_end is null) or (p_start is null and p_end is not null) or p_start>p_end then raise exception 'Invalid date range'; end if;
 return coalesce((select jsonb_agg(x.item order by x.published_at desc,x.run_id) from (
 select p.run_id,p.published_at,jsonb_build_object('run_id',p.run_id,'period_start',q.period_start,'period_end',q.period_end,'version',q.calculation_version,'published_at',p.published_at,'period_kind',p.payload#>>'{report,reporting_config,reporting_period}','period_label',p.payload#>>'{report,reporting_config,reporting_period_label}') as item
 from ops_reporting_v2.publication_pointers q join ops_reporting_v2.published_reports p on p.run_id=q.run_id
 where (p_period is null or p.payload#>>'{report,reporting_config,reporting_period}'=p_period)
 and (p_start is null or (q.period_start=p_start and q.period_end=p_end))
 order by p.published_at desc,p.run_id limit p_limit offset p_offset
 ) x),'[]'::jsonb);
end $$;
create or replace function public.koya_report_detail(p_run uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from ops_reporting_v2.dashboard_readers where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 select jsonb_build_object('run_id',p.run_id,'period_start',q.period_start,'period_end',q.period_end,'version',q.calculation_version,'published_at',p.published_at,'period_kind',p.payload#>>'{report,reporting_config,reporting_period}','period_label',p.payload#>>'{report,reporting_config,reporting_period_label}','payload',p.payload) into result
 from ops_reporting_v2.publication_pointers q join ops_reporting_v2.published_reports p on p.run_id=q.run_id where p.run_id=p_run;
 if result is null then raise exception 'Published report no longer current; refresh the catalog' using errcode='P0002'; end if;
 return result;
end $$;
revoke all on function public.koya_report_catalog(integer,integer,text,date,date) from public,anon;
revoke all on function public.koya_report_detail(uuid) from public,anon;
grant execute on function public.koya_report_catalog(integer,integer,text,date,date) to authenticated;
grant execute on function public.koya_report_detail(uuid) to authenticated;
commit;
