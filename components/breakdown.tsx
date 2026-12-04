import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import type { UsageReport } from "../lib/report";
import { formatCost, formatCount, formatLatency, formatRate } from "./format";

type SortKey = "errorRate" | "meanDailyP95";
export type BreakdownSort = { key: SortKey; descending: boolean };
const sortable: { key: SortKey; label: string }[] = [
  { key: "errorRate", label: "Weighted error rate" },
  { key: "meanDailyP95", label: "Mean daily p95" },
];

export function Breakdown({ rows, flagged, sort, onSortChange }: {
  rows: UsageReport["breakdown"];
  flagged: string[];
  sort: BreakdownSort;
  onSortChange: (sort: BreakdownSort) => void;
}) {
  const ordered = [...rows].sort((a, b) => {
    const first = a[sort.key];
    const second = b[sort.key];
    if (first === second) return a.service.localeCompare(b.service);
    if (first === null) return 1;
    if (second === null) return -1;
    return sort.descending ? second - first : first - second;
  });

  return (
    <section className="surface" aria-labelledby="breakdown-title">
      <div className="panel-heading">
        <h2 id="breakdown-title">Service breakdown</h2>
        <span className="text-sm text-muted">{rows.length} {rows.length === 1 ? "service" : "services"}</span>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Service metrics table">
        <table>
          <thead>
            <tr>
              <th scope="col">Service</th>
              <th scope="col">Requests</th>
              {sortable.map(({ key, label }) => {
                const active = sort.key === key;
                const Icon = active ? sort.descending ? ArrowDown : ArrowUp : ArrowDownUp;
                return (
                  <th key={key} scope="col" aria-sort={active ? sort.descending ? "descending" : "ascending" : undefined}>
                    <button type="button" className="sort-button" onClick={() => onSortChange({
                      key, descending: active ? !sort.descending : true,
                    })}>
                      {label} <Icon size={14} aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
              <th scope="col">Valid reported cost</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((row) => (
              <tr key={row.service}>
                <th scope="row">
                  {row.service}
                  {flagged.includes(row.service) && <span className="table-flag">Flagged</span>}
                </th>
                <td>{formatCount(row.requests)}</td>
                <td>{formatRate(row.errorRate)}</td>
                <td>{formatLatency(row.meanDailyP95)}</td>
                <td>{formatCost(row.costCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
