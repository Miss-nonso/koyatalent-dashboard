export function periodQuery(
  period: string,
  range: { start: string; end: string },
) {
  const preset = presetsFor()[period];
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
) {
  const target =
    presetsFor()[period] ?? (range.start && range.end ? range : null);
  return target ? `${target.start} to ${target.end}` : "this selection";
}

export function reportingReference(): string {
  return new Date(Date.now() - 86400000).toISOString().slice(0,10);
}
function presetsFor(): Record<string, { start: string; end: string }> {
  const end = reportingReference();
  const start = (days: number) => new Date(Date.parse(end+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
  return {last_30_days:{start:start(30),end},last_90_days:{start:start(90),end},year_to_date:{start:end.slice(0,4)+'-01-01',end}};
}
