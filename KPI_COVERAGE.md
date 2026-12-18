# Required KPI and output mapping

All 26 minimum metrics/breakdowns map to stored selected-period values. The matching comparison object holds the preceding equal inclusive interval when coverage supports it. This is an implementation map, not real-source verification.

| Department | Published field under payload.report.metrics |
| --- | --- |
| Sales | `sales.selected.total_leads` |
| Sales | `sales.selected.closed_won_deals` |
| Sales | `sales.selected.closed_lost_deals` |
| Sales | `sales.selected.pipeline_value` |
| Sales | `sales.selected.revenue_won` |
| Sales | `sales.selected.win_rate` |
| Sales | `sales.selected.marketing_spend` |
| Sales | `sales.selected.cost_per_lead` |
| Sales | `sales.selected.revenue_by_lead_source` |
| Project Delivery | `projects.selected.active_projects` |
| Project Delivery | `projects.selected.completed_projects` |
| Project Delivery | `projects.selected.blocked_projects` |
| Project Delivery | `projects.selected.on_time_completion_rate` |
| Project Delivery | `projects.selected.average_delay` |
| Project Delivery | `projects.selected.budget_variance` |
| Project Delivery | `projects.selected.over_budget_projects` |
| Project Delivery | `projects.selected.delivery_load_by_team` |
| People Ops | `people_ops.selected.applications` |
| People Ops | `people_ops.selected.offers_accepted` |
| People Ops | `people_ops.selected.new_hires` |
| People Ops | `people_ops.selected.exits` |
| People Ops | `people_ops.selected.active_headcount` |
| People Ops | `people_ops.selected.time_to_hire` |
| People Ops | `people_ops.selected.offer_acceptance_time` |
| People Ops | `people_ops.selected.attrition_rate` |
| People Ops | `people_ops.selected.headcount_by_department` |

Assessment presets remain 31 May–30 June, 1 April–30 June and 1 January–30 June 2026, plus custom ranges. Production has its own verified source coverage and closed-day reference. Source filtering/calculation precede AI and publication; frontend filters select saved publications.

AI outputs are the executive summary, operational risks/anomalies, recommended actions and data-quality warnings. The model selects grounded facts; validated references do not prove sensible interpretation, so new analyses need review. Department-specific conclusions require the corresponding source history, staffing plan and capacity evidence.

Project activity/blocking use verified status/team history only when eligible; otherwise their disclosed source-based proxies remain. Headcount preserves a confirmed subset when exact totals are uncertain, unless verified employment/department history can consistently supply the figures. Source/history conflicts block automatic publication. Currency is a declared assumption, not inferred foreign-exchange conversion. Missing due dates/costs, zero denominators, excluded records and incomplete coverage remain explicit.

Real-source formula samples, source counts, live selected-period changes and publication/email/browser acceptance remain to verify. See root TEST_RESULTS.md and SETUP.md.
