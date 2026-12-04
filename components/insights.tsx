import { AlertTriangle, ChartNoAxesCombined } from "lucide-react";
import type { Deterioration } from "../lib/insights";
import { formatLatency, formatPeriod, formatRate } from "./format";

export function Insights({ insights, allServices, onSelect }: {
  insights: Deterioration;
  allServices: boolean;
  onSelect: (service: string) => void;
}) {
  const flagged = insights?.flagged ?? [];
  const Icon = flagged.length ? AlertTriangle : ChartNoAxesCombined;

  return (
    <section className="surface insights" aria-labelledby="insights-title">
      <div className="panel-heading">
        <div className="flex items-center gap-3">
          <span className={`kpi-icon${flagged.length ? " warning-icon" : ""}`}><Icon size={19} aria-hidden="true" /></span>
          <div>
            <h2 id="insights-title">Deterioration signals</h2>
            <p className="panel-note">{insights
              ? `${formatPeriod(insights.previous)} compared with ${formatPeriod(insights.recent)}`
              : "Two seven-day windows are needed for a comparison."}</p>
          </div>
        </div>
        {flagged.length > 0 && <span className="warning-label">{flagged.length} {flagged.length === 1 ? "service" : "services"} flagged</span>}
      </div>
      {insights && flagged.length === 0 && (
        <p className="insight-message">{insights.eligible
          ? "No threshold crossings among the comparisons with sufficient coverage."
          : "Neither metric had sufficient coverage for a comparison."}</p>
      )}
      {flagged.map(({ service, signals }) => (
        <article className="insight-row" key={service}>
          <div className="insight-service">
            <h3>{service}</h3>
            {allServices && <button type="button" className="text-button" onClick={() => onSelect(service)} aria-label={`View ${service} service`}>View service</button>}
          </div>
          <div className="insight-metrics">
            {signals.map(({ metric, previous, recent, previousDays, recentDays }) => {
              const error = metric === "errorRate";
              const format = error ? formatRate : formatLatency;
              const delta = recent - previous;
              return (
                <div className="signal" key={metric}>
                  <div className="signal-top">
                    <h4>{error ? "Weighted error rate" : "Mean daily p95"}</h4>
                    <span className="signal-delta">{error
                      ? `+${(delta * 100).toFixed(2)} pp`
                      : `+${Math.round(delta)} ms (+${Math.round(delta / previous * 100)}%)`}</span>
                  </div>
                  <dl className="signal-evidence">
                    <div><dt>Previous</dt><dd>{format(previous)} <small>({previousDays}/7 days)</small></dd></div>
                    <div><dt>Recent</dt><dd>{format(recent)} <small>({recentDays}/7 days)</small></dd></div>
                  </dl>
                </div>
              );
            })}
          </div>
        </article>
      ))}
      {insights && (
        <p className="insight-footnote">
          Heuristic thresholds · {insights.eligible}/{insights.comparisons} metric comparisons had sufficient coverage
        </p>
      )}
    </section>
  );
}
