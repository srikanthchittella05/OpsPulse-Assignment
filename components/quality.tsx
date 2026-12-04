import { AlertTriangle, ChevronDown, ShieldCheck } from "lucide-react";
import type { UsageReport } from "../lib/report";
import { formatDay } from "./format";

const categories = [
  ["removed", "Removed records"],
  ["quarantined", "Quarantined records"],
  ["invalid-field", "Invalid fields"],
  ["missing-field", "Missing fields"],
] as const;

export function Quality({ quality }: { quality: UsageReport["quality"] }) {
  const { expected, requestsAndErrors, cost, latency, issues, missingServiceDays } = quality;
  const hasIssues = issues.length > 0 || missingServiceDays.length > 0;
  const Icon = hasIssues ? AlertTriangle : ShieldCheck;

  return (
    <details className="surface quality">
      <summary>
        <Icon size={19} aria-hidden="true" className={hasIssues ? "text-warning" : "text-accent"} />
        <span className="font-semibold">Data quality</span>
        <span className="quality-summary">{requestsAndErrors}/{expected} service-days reported</span>
        <ChevronDown size={17} aria-hidden="true" className="quality-chevron" />
      </summary>
      <div className="quality-body">
        <dl className="grid gap-2 sm:grid-cols-3">
          <div><dt>Requests and errors</dt><dd>{requestsAndErrors}/{expected} service-days</dd></div>
          <div><dt>Valid cost</dt><dd>{cost}/{expected} service-days</dd></div>
          <div><dt>Latency</dt><dd>{latency}/{expected} service-days</dd></div>
        </dl>
        {hasIssues ? (
          <ul className="quality-list">
            {categories.map(([kind, label]) => {
              const matching = issues.filter((issue) => issue.kind === kind);
              if (!matching.length) return null;
              return (
                <li key={kind}>
                  <strong>{label} ({matching.length})</strong>
                  <ul>{matching.map((issue) => (
                    <li key={`${issue.row}-${issue.reason}`}>
                      {issue.date ? `${formatDay(issue.date)} · ` : ""}
                      {issue.service ? `${issue.service} · ` : ""}{issue.reason}
                    </li>
                  ))}</ul>
                </li>
              );
            })}
            {missingServiceDays.length > 0 && (
              <li>
                <strong>Missing service-days ({missingServiceDays.length})</strong>
                <ul>{missingServiceDays.map(({ date, service }) => (
                  <li key={`${date}-${service}`}>{formatDay(date)} · {service}</li>
                ))}</ul>
              </li>
            )}
          </ul>
        ) : <p className="mt-3 text-sm text-muted">No data-quality issues in this selection.</p>}
      </div>
    </details>
  );
}
