import type { PublishedReport } from "../../lib/report";
const calculated = (
  value: number | null,
  extra: Record<string, unknown> = {},
) => ({
  value,
  status: value === null ? "incomplete" : "calculated",
  ...extra,
});
// Test-only API fixture. Never imported by application code.
export const fixtureReport: PublishedReport = {
  run_id: "11111111-1111-4111-8111-111111111111",
  period_start: "2026-06-01",
  period_end: "2026-06-30",
  version: "1.0.0",
  published_at: "2026-12-17T00:58:00+00:00",
  period_kind: "custom",
  period_label: "June 2026",
  payload: {
    report: {
      reporting_config: {
        reporting_period: "custom",
        reporting_period_label: "Custom date range",
        period_start: "2026-06-01",
        period_end: "2026-06-30",
        reporting_timezone: "UTC",
        reference_date: "2026-06-30",
        comparison: {
          period_start: "2026-05-02",
          period_end: "2026-05-31",
          available_by_declared_coverage: true,
        },
      },
      metrics: {
        sales: {
          selected: {
            total_leads: 9,
            closed_won_deals: 3,
            closed_lost_deals: 2,
            pipeline_value: calculated(40040),
            revenue_won: calculated(34200),
            win_rate: calculated(0.6, { numerator: 3, denominator: 5 }),
            marketing_spend: calculated(25200),
            cost_per_lead: calculated(2800),
            revenue_by_lead_source: [
              {
                lead_source: "Inbound",
                closed_won_deals: 1,
                revenue: calculated(11400),
              },
              {
                lead_source: "Outbound",
                closed_won_deals: 1,
                revenue: calculated(9450),
              },
              {
                lead_source: "Partner",
                closed_won_deals: 1,
                revenue: calculated(13350),
              },
            ],
          },
          comparison: {
            total_leads: 8,
            closed_won_deals: 3,
            closed_lost_deals: 2,
            win_rate: calculated(0.6),
          },
        },
        projects: {
          selected: {
            active_projects: calculated(14, { status: "estimated" }),
            completed_projects: 2,
            blocked_projects: calculated(5, {
              status: "historical_status_unverified",
            }),
            on_time_completion_rate: calculated(0, {
              numerator: 0,
              denominator: 2,
            }),
            average_delay: calculated(6.5),
            budget_variance: calculated(1050),
            over_budget_projects: calculated(2),
            delivery_load_by_team: [
              {
                team_key: "AI Apps",
                active_during_period_estimate: 3,
                completed_projects: 0,
                recorded_blocked_overlap: 1,
              },
              {
                team_key: "Automation",
                active_during_period_estimate: 3,
                completed_projects: 0,
                recorded_blocked_overlap: 2,
              },
              {
                team_key: "Client Ops",
                active_during_period_estimate: 4,
                completed_projects: 1,
                recorded_blocked_overlap: 1,
              },
              {
                team_key: "Data",
                active_during_period_estimate: 4,
                completed_projects: 1,
                recorded_blocked_overlap: 1,
              },
            ],
          },
          comparison: null,
        },
        people_ops: {
          selected: {
            applications: 5,
            offers_accepted: 4,
            new_hires: 5,
            exits: 1,
            opening_headcount: calculated(77),
            active_headcount: calculated(null, {
              known_active_count: 80,
              uncertain_records: 1,
            }),
            time_to_hire: calculated(29.4),
            offer_acceptance_time: calculated(21.5),
            attrition_rate: calculated(1 / 77),
            headcount_by_department: [
              "Customer Success",
              "Delivery",
              "Engineering",
              "People Ops",
              "Sales",
            ].map((department) => ({
              department,
              known_active_count: 16,
              status: "known_subset_only",
            })),
          },
          comparison: null,
        },
      },
      data_quality: {
        sales: {
          record_count: 148,
          quality_summary: {
            records_with_issues: 4,
            issue_counts: {
              "status:missing_or_invalid_status": 1,
              "deal_amount:missing_amount": 1,
              "date:invalid_or_unsupported_date": 1,
              "lead_source:missing_or_invalid_lead_source": 1,
            },
          },
        },
        projects: {
          record_count: 74,
          quality_summary: {
            records_with_issues: 2,
            issue_counts: {
              "due_date:missing_date": 1,
              "actual_cost:missing_cost": 1,
            },
          },
        },
        people_ops: {
          record_count: 92,
          quality_summary: {
            records_with_issues: 1,
            issue_counts: { "status:missing_or_invalid_status": 1 },
          },
        },
      },
      reporting_assumptions: {
        currency: "USD assumed; no conversion",
        project_activity: "Inclusive date-overlap estimate",
        exit_date: "First inactive day",
        historical_blocked_trends: false,
      },
      source_limitations: {
        projects: ["Historical blocked status cannot be reconstructed."],
        people_ops: [
          "One employment interval per record; recorded department only.",
        ],
      },
    },
    analysis: {
      status: "validated",
      executive_summary: [
        {
          path: "metrics.projects.selected.on_time_completion_rate.value",
          value: 0,
        },
        { path: "metrics.sales.selected.revenue_won.value", value: 34200 },
      ],
      operational_risks_or_anomalies: [
        {
          code: "delivery_timeliness",
          evidence: [
            {
              path: "metrics.projects.selected.on_time_completion_rate.value",
              value: 0,
            },
            {
              path: "metrics.projects.selected.average_delay.value",
              value: 6.5,
            },
          ],
        },
        {
          code: "delivery_cost",
          evidence: [
            {
              path: "metrics.projects.selected.budget_variance.value",
              value: 1050,
            },
          ],
        },
        {
          code: "data_quality",
          evidence: [
            {
              path: "metrics.people_ops.selected.active_headcount.value",
              value: null,
            },
          ],
        },
      ],
      recommended_actions: [
        {
          code: "review_overdue_work",
          action: "Review late and unfinished work with delivery owners.",
          evidence: [
            {
              path: "metrics.projects.selected.average_delay.value",
              value: 6.5,
            },
          ],
        },
        {
          code: "correct_source_data",
          action:
            "Resolve source-data gaps before relying on affected metrics.",
          evidence: [
            {
              path: "metrics.people_ops.selected.active_headcount.value",
              value: null,
            },
          ],
        },
      ],
    },
    review: {
      operator: "Demo reviewer",
      reason: "Preview only. This is not a live approval record.",
    },
    source_verification: ["sales", "projects", "people_ops"].map((source) => ({
      source,
      received_count:
        source === "sales" ? 148 : source === "projects" ? 74 : 92,
      reconciliation_status: "matched",
      retrieval_status: "succeeded",
    })),
  },
};
