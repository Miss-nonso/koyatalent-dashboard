# Koya Talent Operations Dashboard

Koya Talent tracks sales in Google Sheets, project delivery in Airtable, and people operations through an internal API. The dashboard brings those numbers together so a team lead can see how the business performed in a reporting period and decide where to follow up.

The n8n workflow pulls the source data, calculates the metrics and uses Claude to help flag risks and suggest follow-up. The dashboard reads the approved reports from Supabase.

## Run it locally

1. Install Node.js 22 or later. Open a terminal in the project folder, where `package.json` is.
2. Ask the project admin for the Supabase project URL, its public key and a reader account. The admin needs to add your account’s user ID to the dashboard reader list.
3. Run these commands. If you already have a working `.env.local`, keep it and skip the copy command.

   ```sh
   npm ci
   cp -n .env.example .env.local
   ```

4. Open `.env.local` and replace the placeholders with your project’s values. Use the public publishable key or legacy anon key. Keep any Supabase secret or service-role key out of this file.

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_KEY
   ```

5. Run `npm run dev`. Open [http://localhost:3000](http://localhost:3000) or the address shown in your terminal. Sign in with your reader email and password.

### If you get stuck

| What you see                      | What to do                                                                                                                                                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration or connection error | Check that the HTTPS URL and public key are for the same Supabase project. Restart the dev server after editing `.env.local`.                                                                                         |
| Email or password rejected        | Confirm your credentials with the project admin.                                                                                                                                                                      |
| Signed in but access denied       | Ask the admin to check that your Supabase Auth user ID is in `ops_reporting_v2.dashboard_readers`.                                                                                                                    |
| Read functions missing            | Ask the admin to install [005_dashboard_reads.sql](supabase/005_dashboard_reads.sql) in the existing reporting database. A fresh Supabase project needs the upstream reporting schema and publication workflow first. |
| No report for those dates         | Try **All published periods**. If the dates you need are missing, the reporting team must run, check and publish that report in the upstream system. Then click **Refresh**.                                          |

## Choose a report

Use **Reporting period** to narrow the list, then open a report under **Available reports**. Check the dates shown above the results before comparing numbers. **Published** shows when the report was released.

| Period        | Dates covered                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Last 30 days  | 31 May to 30 June 2026                                                                         |
| Last 90 days  | 1 April to 30 June 2026                                                                        |
| Year to date  | 1 January to 30 June 2026                                                                      |
| Custom ranges | Enter your dates between 1 January 2025 and 30 June 2026, then click **Find published range**. |

The presets are fixed to 30 June 2026. The start and end dates must match a published report exactly. For example, a report covering 1–30 June can be opened from **All published periods** or by entering those exact dates under **Custom ranges**.

## Start with Overview

| Number                      | What it means                                                                                                                                                                     |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Revenue won**             | The recorded value of deals marked won among the leads included in the period. Open **Sales** to see which lead sources contributed.                                              |
| **Win rate**                | Wins as a share of wins and losses. Open **Sales** to check how many deals were decided before reading too much into a change.                                                    |
| **On-time completion rate** | The share of completed projects that met their due date, using projects with valid due and completion dates. Open **Project Delivery** to check delays and delivery load by team. |
| **Active headcount**        | The number of employees active at the end of the period based on their recorded employment dates. Open **People Ops** to check hires, exits and headcount by department.          |

Read the **Executive summary** for the main findings. If on-time completion fell, for example, open the metric to check how many projects were counted. Then check project delays and see whether **Data quality** flags missing dates before deciding which team to follow up with.

## Where to find what you need

| Open                 | Look here for                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sales**            | Lead volume, won and lost deals, pipeline value, revenue, marketing spend and cost per lead. Sort **Revenue by lead source** to see where won deal value came from. Pipeline value covers leads marked Qualified or Proposal Sent in the selected cohort. Marketing spend is summed per record. Money is shown in USD by assumption, with no conversion. |
| **Project Delivery** | Active, completed and recorded blocked projects, delivery load by team, delays and budget overruns. Active projects are those that overlapped the period, so some also count as completed. Average delay covers late completions. A positive budget variance means recorded actual cost exceeded budget for the completed projects included.             |
| **People Ops**       | Applications, accepted offers, hires, exits, headcount and hiring times. Time to hire runs from application to start date. Attrition is exits during the period divided by headcount at the start. If headcount is marked as a known subset, some employee records could not be counted with confidence.                                                 |
| **Risks & actions**  | Report findings and suggested follow-up. Check the related metric and its reporting dates before acting.                                                                                                                                                                                                                                                 |
| **Data quality**     | Missing or invalid data and records excluded from calculations. Source-wide issue counts can include records outside the selected period.                                                                                                                                                                                                                |
| **Metric explorer**  | Search for a metric by name. Open it to see how it was calculated, the comparison value and, where available, how many records were counted or excluded.                                                                                                                                                                                                 |

A **0** is a reported zero. A dash means the metric is unavailable. For example, there is no win rate for a period with zero wins and zero losses. Use **Definitions & audit trail** to check the comparison dates and publication details. To take numbers into a meeting, use **Export** for the report or **Export rows** for a breakdown table.

## What the dashboard covers

The dashboard covers the 26 required Week 2 metrics and breakdowns, plus opening headcount. It helps answer questions such as where won deals came from, whether delivery slowed, and how hiring and exits affected headcount. Some questions need more source data. For example, recorded blocked status cannot show how blocking changed over time, and project counts alone cannot tell you whether a team is over capacity. See [KPI_COVERAGE.md](KPI_COVERAGE.md) for the full list and limitations.

## Requesting reports and checking operations

Expand **System operations and AI budget** above the report filters. It remains available when no published report exists. Operators can select assessment or production mode and request Last 30 days, Last 90 days, Year to date, or a custom range. Assessment custom dates must fall between 1 January 2025 and 30 June 2026; production ranges must end on or before yesterday in UTC. Approvers can review and publish, but need the operator role to queue requests.

**Queue report** requests source processing. **Refresh** reloads published data. Keep the returned job ID: processing, evidence review, and publication must finish before the report appears. Automatic publication checks run every 30 seconds while visible and online, with backoff after failures, preserving the selected reporting period.

After an unconfirmed write, retry the unchanged mode and range to reuse its request ID. The ID is retained only in this mounted tab session; after reloading, inspect the queue before resubmitting. **Start another request** explicitly resets the ID after a confirmed request and may incur additional AI cost.

When Cloud queue wake is disabled, an administrator must enable it or process pending jobs through workflow 02. Queueing alone does not execute workflow 01. AI pricing and limits must also be configured. Missing RPCs and missing memberships display setup guidance. The read-only check in `tests/operations-database-contract.sql` lists required function names; it does not verify signatures, grants, or workflow execution. Use the existing ordered migrations for database setup.

The operations update was merged from `Koya_Dashboard_Operations_Updatexxx.zip`, preserving this project's production/assessment modes, business context, historical comparisons, and automatic-refresh safeguards. Browser tests use mocked Supabase responses; live queue execution and publication require separate operational verification.
