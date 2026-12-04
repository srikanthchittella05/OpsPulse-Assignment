export type Period = { from: string; to: string };

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function shiftDate(value: string, days: number): string {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function calendarDays(period: Period | null): string[] {
  const days: string[] = [];
  if (!period) return days;
  for (let day = period.from; day <= period.to; day = shiftDate(day, 1)) {
    days.push(day);
    if (day === period.to) break;
  }
  return days;
}

export function includesDate(period: Period | null, date: string): boolean {
  return period !== null && date >= period.from && date <= period.to;
}
