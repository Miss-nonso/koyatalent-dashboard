export const referenceDate = "2026-06-30";
export const assessmentPeriods: Record<string, { start: string; end: string }> =
  {
    last_30_days: { start: "2026-05-31", end: referenceDate },
    last_90_days: { start: "2026-04-01", end: referenceDate },
    year_to_date: { start: "2026-01-01", end: referenceDate },
  };
export function periodQuery(
  period: string,
  range: { start: string; end: string },
  mode: ReportingMode = 'assessment',
) {
  const preset = presetsFor(mode)[period];
  // Match the actual dates, even if that report was originally saved as custom.
  if (preset)
    return { p_period: null, p_start: preset.start, p_end: preset.end };
  if (period === "custom" && range.start && range.end)
    return { p_period: null, p_start: range.start, p_end: range.end };
  return {
    p_period: period === "custom" ? "custom" : null,
    p_start: null,
    p_end: null,
  };
}
export function requestedRangeLabel(
  period: string,
  range: { start: string; end: string },
  mode: ReportingMode = 'assessment',
) {
  const target =
    presetsFor(mode)[period] ?? (range.start && range.end ? range : null);
  return target ? `${target.start} to ${target.end}` : "this selection";
}

export type ReportingMode = 'assessment' | 'production';
export function reportingReference(mode: ReportingMode): string {
  return mode === 'assessment' ? referenceDate : new Date(Date.now() - 86400000).toISOString().slice(0,10);
}
function presetsFor(mode: ReportingMode) {
  if (mode === 'assessment') return assessmentPeriods;
  const end = reportingReference(mode);
  const start = (days: number) => new Date(Date.parse(end+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
  return {last_30_days:{start:start(30),end},last_90_days:{start:start(90),end},year_to_date:{start:end.slice(0,4)+'-01-01',end}} as typeof assessmentPeriods;
}
