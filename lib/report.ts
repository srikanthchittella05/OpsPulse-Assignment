import { calendarDays, includesDate, isDate, type Period } from "./dates";
import { detectDeterioration } from "./insights";
import { summarize } from "./metrics";
import { SERVICES, type Dataset } from "./normalize";

export type Selection = { service: string | null; from: string | null; to: string | null };

export function parseSelection(params: URLSearchParams): Selection | string {
  for (const key of params.keys()) {
    if (!["service", "from", "to"].includes(key)) return `Unknown filter "${key}".`;
    if (params.getAll(key).length > 1) return `Filter "${key}" must occur only once.`;
  }
  const service = params.get("service");
  const from = params.get("from");
  const to = params.get("to");
  if (service !== null && !SERVICES.some((name) => name === service)) return "Unknown service.";
  if ((from !== null && !isDate(from)) || (to !== null && !isDate(to))) return "Dates must use YYYY-MM-DD.";
  if (from && to && from > to) return "Start date must be on or before end date.";
  return { service, from, to };
}

function selectPeriod(period: Period | null, selection: Selection): Period | null {
  if (!period) return null;
  const from = selection.from && selection.from > period.from ? selection.from : period.from;
  const to = selection.to && selection.to < period.to ? selection.to : period.to;
  return from <= to ? { from, to } : null;
}

export function createReport(dataset: Dataset, selection: Selection) {
  const period = selectPeriod(dataset.period, selection);
  const days = calendarDays(period);
  const services = selection.service ? [selection.service] : SERVICES;
  const records = dataset.records.filter((row) => includesDate(period, row.date) &&
    (!selection.service || row.service === selection.service));
  const metrics = summarize(records);
  const serviceDays = new Set(records.map((row) => `${row.date}/${row.service}`));
  const missingServiceDays = days.flatMap((date) =>
    services.filter((service) => !serviceDays.has(`${date}/${service}`)).map((service) => ({ date, service })),
  );
  const issues = dataset.issues.filter((issue) => {
    if (issue.date ? !includesDate(period, issue.date) : selection.from || selection.to) return false;
    // A quarantined spelling has no confirmed service identity. It appears on the all-services view.
    return !selection.service || issue.service === selection.service;
  });

  return {
    services: SERVICES,
    snapshotPeriod: dataset.period,
    selection,
    period,
    records,
    metrics,
    insights: detectDeterioration(records, services, period),
    trend: days.map((date) => {
      const day = summarize(records.filter((row) => row.date === date));
      return {
        date,
        errorRate: day.errorRate,
        meanDailyP95: day.meanDailyP95,
        trafficCoverage: day.reportedDays,
        latencyCoverage: day.latencyDays,
        expected: services.length,
      };
    }),
    breakdown: services.map((service) => ({
      service,
      ...summarize(records.filter((row) => row.service === service)),
    })),
    quality: {
      expected: days.length * services.length,
      requestsAndErrors: metrics.reportedDays,
      cost: metrics.costDays,
      latency: metrics.latencyDays,
      issues,
      missingServiceDays,
    },
  };
}

export type UsageReport = ReturnType<typeof createReport>;
export type ApiResponse =
  | { data: UsageReport; error: null }
  | { data: null; error: { code: "INVALID_FILTER" | "USAGE_UNAVAILABLE"; message: string } };
