import { isDate, type Period } from "./dates";

export const SERVICES = [
  "auth-api", "ledger", "media-resize", "notifications",
  "payments-api", "reports", "search", "web-gateway",
] as const;

export type UsageRecord = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costCents: number | null;
};

export type QualityIssue = {
  kind: "removed" | "quarantined" | "invalid-field" | "missing-field";
  reason: string;
  row: number;
  date: string | null;
  service: string | null;
};

export type Dataset = {
  records: UsageRecord[];
  issues: QualityIssue[];
  period: Period | null;
};

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function nonnegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function toCents(value: unknown): number | null {
  if (!nonnegativeNumber(value)) return null;
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && cents / 100 === value ? cents : null;
}

function readRecord(row: Record<string, unknown>, services: readonly string[], report: (
  kind: QualityIssue["kind"], reason: string,
) => void): UsageRecord | null {
  const { date, service, region, requests, errors, p95_ms, cost_usd } = row;
  if (!isDate(date) || typeof service !== "string" || typeof region !== "string" || !region.trim()) {
    report("quarantined", "Invalid date, service, or region");
    return null;
  }
  if (!services.includes(service)) {
    const reason = services.includes(service.toLowerCase())
      ? "Ambiguous service spelling matches a canonical service"
      : "Service is outside the expected roster";
    report("quarantined", reason);
    return null;
  }
  if (!isCount(requests) || !isCount(errors) || errors > requests) {
    report("quarantined", "Requests and errors must be nonnegative integers with errors ≤ requests");
    return null;
  }
  const costCents = toCents(cost_usd);
  if (costCents === null) {
    report("invalid-field", typeof cost_usd === "number" && cost_usd < 0
      ? "Negative reported cost excluded" : "Invalid reported cost excluded");
  }
  if (p95_ms === null) report("missing-field", "Daily p95 latency was unreported");
  else if (!nonnegativeNumber(p95_ms)) report("invalid-field", "Invalid daily p95 latency excluded");

  return { date, service, region, requests, errors, p95Ms: nonnegativeNumber(p95_ms) ? p95_ms : null, costCents };
}

export function normalizeUsage(input: unknown, services: readonly string[] = SERVICES): Dataset {
  if (!Array.isArray(input)) throw new TypeError("Expected an array of usage records");

  const issues: QualityIssue[] = [];
  const seen = new Set<string>();
  const dates = new Set<string>();
  const groups = new Map<string, { record: UsageRecord; row: number; issues: QualityIssue[] }[]>();

  for (const [index, value] of input.entries()) {
    const row = index + 1;
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      issues.push({ kind: "quarantined", reason: "Expected a record object", row, date: null, service: null });
      continue;
    }
    const fields = value as Record<string, unknown>;
    const date = isDate(fields.date) ? fields.date : null;
    const service = typeof fields.service === "string" ? fields.service : null;
    if (date && service && services.includes(service)) dates.add(date);

    // Compare the original flat JSON values before normalizing any field.
    const signature = JSON.stringify(Object.entries(fields).sort(([a], [b]) => a.localeCompare(b)));
    if (seen.has(signature)) {
      issues.push({ kind: "removed", reason: "Exact duplicate removed", row, date, service });
      continue;
    }
    seen.add(signature);

    const rowIssues: QualityIssue[] = [];
    const record = readRecord(fields, services, (kind, reason) => rowIssues.push({ kind, reason, row, date, service }));
    if (!record) {
      issues.push(...rowIssues);
      continue;
    }
    const key = `${record.date}/${record.service}`;
    const group = groups.get(key) ?? [];
    group.push({ record, row, issues: rowIssues });
    groups.set(key, group);
  }

  const records: UsageRecord[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      records.push(group[0].record);
      issues.push(...group[0].issues);
      continue;
    }
    for (const { record, row } of group) {
      issues.push({ kind: "quarantined", reason: "Multiple different records for this service-day", row,
        date: record.date, service: record.service });
    }
  }
  records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  issues.sort((a, b) => a.row - b.row);
  const ordered = [...dates].sort();
  const from = ordered[0];
  const to = ordered.at(-1);
  return { records, issues, period: from && to ? { from, to } : null };
}
