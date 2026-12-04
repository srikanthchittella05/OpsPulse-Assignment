import type { UsageRecord } from "./normalize";

export function summarize(records: readonly UsageRecord[]) {
  let requests = 0;
  let errors = 0;
  let costSum = 0;
  let costDays = 0;
  let latencySum = 0;
  let latencyDays = 0;
  let daysWithRequests = 0;

  for (const record of records) {
    requests += record.requests;
    errors += record.errors;
    if (record.requests > 0) daysWithRequests += 1;
    if (record.costCents !== null) {
      costDays += 1;
      costSum += record.costCents;
    }
    if (record.p95Ms !== null) {
      latencyDays += 1;
      latencySum += record.p95Ms;
    }
  }
  return {
    requests: records.length ? requests : null,
    errors: records.length ? errors : null,
    errorRate: requests > 0 ? errors / requests : null,
    costCents: costDays ? costSum : null,
    meanDailyP95: latencyDays ? latencySum / latencyDays : null,
    reportedDays: records.length,
    daysWithRequests,
    costDays,
    latencyDays,
  };
}

export type Metrics = ReturnType<typeof summarize>;
