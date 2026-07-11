export const ONE_DAY_PERIOD_OPTIONS = [
  { key: "all", label: "All time" },
  { key: "day", label: "Today" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
] as const;

export type OneDayPeriod = (typeof ONE_DAY_PERIOD_OPTIONS)[number]["key"];
