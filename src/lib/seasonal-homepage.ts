export type SeasonalHomePhase = "christmas" | "new-year";

/** The 2026 holiday greeting ends after January 3 in PropertyArk's timezone. */
export function seasonalHomePhase(now: Date): SeasonalHomePhase | null {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const year = value("year");
  const month = value("month");
  const day = value("day");

  if (year === 2026 && month === 12 && day >= 23) return "christmas";
  if (year === 2027 && month === 1 && day <= 3) return "new-year";
  return null;
}
