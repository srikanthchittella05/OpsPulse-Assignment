import { includesDate, shiftDate, type Period } from "./dates";
import { summarize } from "./metrics";
import type { UsageRecord } from "./normalize";

const WINDOW_DAYS = 7;
const MIN_DAYS = 6;
const ERROR_RATE_INCREASE = 0.005;
const LATENCY_INCREASE_MS = 50;
const LATENCY_INCREASE_RATIO = 0.25;

type WindowMetric = { value: number | null; days: number };
type Signal = {
  metric: "errorRate" | "meanDailyP95";
  previous: number;
  recent: number;
  previousDays: number;
  recentDays: number;
};
type ServiceSignal = { service: string; signals: Signal[] };

function compare(metric: Signal["metric"], previous: WindowMetric, recent: WindowMetric) {
  if (previous.days < MIN_DAYS || recent.days < MIN_DAYS || previous.value === null || recent.value === null) {
    return { eligible: false };
  }
  const difference = recent.value - previous.value;
  const crossing = metric === "errorRate"
    ? difference + Number.EPSILON >= ERROR_RATE_INCREASE
    : previous.value > 0 && difference >= LATENCY_INCREASE_MS && difference >= previous.value * LATENCY_INCREASE_RATIO;
  const signal: Signal | undefined = crossing ? {
    metric, previous: previous.value, recent: recent.value, previousDays: previous.days, recentDays: recent.days,
  } : undefined;
  return { eligible: true, signal };
}

export function detectDeterioration(records: UsageRecord[], services: readonly string[], period: Period | null) {
  if (!period) return null;
  const previous = { from: shiftDate(period.to, 1 - WINDOW_DAYS * 2), to: shiftDate(period.to, -WINDOW_DAYS) };
  const recent = { from: shiftDate(period.to, 1 - WINDOW_DAYS), to: period.to };
  if (previous.from < period.from) return null;

  let eligible = 0;
  const flagged: ServiceSignal[] = [];
  for (const service of services) {
    const rows = records.filter((row) => row.service === service);
    const before = summarize(rows.filter((row) => includesDate(previous, row.date)));
    const after = summarize(rows.filter((row) => includesDate(recent, row.date)));
    const checks = [
      compare("errorRate", { value: before.errorRate, days: before.daysWithRequests },
        { value: after.errorRate, days: after.daysWithRequests }),
      compare("meanDailyP95", { value: before.meanDailyP95, days: before.latencyDays },
        { value: after.meanDailyP95, days: after.latencyDays }),
    ];
    eligible += checks.filter((check) => check.eligible).length;
    const signals = checks.flatMap((check) => check.signal ? [check.signal] : []);
    if (signals.length) flagged.push({ service, signals });
  }
  return { previous, recent, flagged, eligible, comparisons: services.length * 2 };
}

export type Deterioration = ReturnType<typeof detectDeterioration>;
