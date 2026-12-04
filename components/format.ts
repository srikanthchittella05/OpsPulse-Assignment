import type { Period } from "../lib/dates";

const integer = new Intl.NumberFormat("en-US");
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

export function formatDay(date: string) {
  return shortDate.format(new Date(date + "T00:00:00Z"));
}

export function formatPeriod(period: Period) {
  const from = new Date(period.from + "T00:00:00Z");
  const to = new Date(period.to + "T00:00:00Z");
  return longDate.formatRange(from, to);
}

export function formatCount(value: number | null) {
  return value === null ? "—" : integer.format(value);
}

export function formatRate(value: number | null) {
  return value === null ? "—" : `${(value * 100).toFixed(2)}%`;
}

export function formatCost(value: number | null) {
  return value === null ? "—" : money.format(value / 100);
}

export function formatLatency(value: number | null) {
  return value === null ? "—" : `${integer.format(Math.round(value))} ms`;
}
