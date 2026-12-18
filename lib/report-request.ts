import { z } from "zod";
import { reportingReference, type ReportingMode } from "./periods";

/** Dates are validated before queueing; the database remains the authorization boundary. */
export function reportConfiguration(period: string, start = "", end = "", mode: ReportingMode = "assessment") {
  if (mode !== "assessment" && mode !== "production") throw new RangeError("Choose a supported reporting mode.");
  if (!["last_30_days", "last_90_days", "year_to_date", "custom"].includes(period))
    throw new RangeError("Choose a supported reporting period.");
  if (period !== "custom") return { reporting_period: period, reporting_mode: mode };
  if (!z.iso.date().safeParse(start).success || !z.iso.date().safeParse(end).success)
    throw new RangeError("Enter valid start and end dates.");
  if (start > end) throw new RangeError("The start date must be on or before the end date.");
  if (mode === "assessment" && (start < "2025-01-01" || end > reportingReference(mode)))
    throw new RangeError("Choose dates within the source coverage: 1 January 2025 to 30 June 2026.");
  if (mode === "production" && end > reportingReference(mode))
    throw new RangeError("Production dates must end on or before yesterday (UTC).");
  return { reporting_period: period, reporting_mode: mode, custom_start_date: start, custom_end_date: end };
}
