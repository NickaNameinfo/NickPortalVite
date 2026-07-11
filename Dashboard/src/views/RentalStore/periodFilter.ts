export const RENTAL_PERIOD_OPTIONS = [
  { key: "all", label: "All time" },
  { key: "day", label: "Today" },
  { key: "week", label: "Last 7 days" },
  { key: "month", label: "Last 30 days" },
] as const;

export type RentalPeriod = (typeof RENTAL_PERIOD_OPTIONS)[number]["key"];

export function rentalPeriodLabel(period: RentalPeriod) {
  const match = RENTAL_PERIOD_OPTIONS.find((o) => o.key === period);
  return match?.label ?? "All time";
}
