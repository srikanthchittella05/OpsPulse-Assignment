import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { UsageReport } from "../lib/report";
import { formatDay, formatLatency, formatRate } from "./format";

const options = [
  { key: "errorRate", label: "Weighted error rate" },
  { key: "meanDailyP95", label: "Mean daily p95" },
] as const;

export type TrendMetric = (typeof options)[number]["key"];

export function Trend({ points, metric, onMetricChange }: {
  points: UsageReport["trend"];
  metric: TrendMetric;
  onMetricChange: (metric: TrendMetric) => void;
}) {
  const isRate = metric === "errorRate";
  const label = isRate ? options[0].label : options[1].label;
  const formatter = isRate ? formatRate : formatLatency;
  const hasValues = points.some((point) => point[metric] !== null);
  const showDots = points.length === 1 || points.some((point) => point[metric] === null);

  return (
    <section className="surface" aria-labelledby="trend-title">
      <div className="panel-heading">
        <div>
          <h2 id="trend-title">Performance trend</h2>
          <p className="panel-note">{isRate
            ? "Daily errors divided by requests across the selection."
            : "Average of the available service-level daily p95 values."}</p>
        </div>
        <div className="segmented" role="group" aria-label="Chart metric">
          {options.map(({ key, label: name }) => (
            <button type="button" key={key} aria-pressed={metric === key} onClick={() => onMetricChange(key)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      {hasValues ? (
        <div className="trend-chart">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 248 }}>
            <LineChart data={points} margin={{ top: 12, right: 12, bottom: 2, left: 2 }} accessibilityLayer aria-label={`Daily ${label.toLowerCase()}`}>
              <CartesianGrid vertical={false} stroke="#e5ebee" />
              <XAxis dataKey="date" tickFormatter={formatDay} tick={{ fill: "#556477", fontSize: 12 }}
                tickLine={false} axisLine={{ stroke: "#dce2e8" }} minTickGap={25} tickMargin={9}
                padding={{ left: 10, right: 10 }} />
              <YAxis tickFormatter={formatter} width={64} tick={{ fill: "#556477", fontSize: 12 }}
                tickLine={false} axisLine={false} tickCount={5} domain={[0, "auto"]} />
              <Tooltip filterNull={false} cursor={{ stroke: "#abbec3" }} isAnimationActive={false} content={({ active, label: date }) => {
                const point = points.find((item) => item.date === date);
                if (!active || !point) return null;
                return (
                  <div className="chart-tooltip" role="status">
                    <strong>{formatDay(point.date)}</strong>
                    <div>{label} · {formatter(point[metric])}</div>
                    <div className="panel-note">{isRate ? point.trafficCoverage : point.latencyCoverage}/{point.expected} services reported</div>
                  </div>
                );
              }} />
              <Line type="linear" dataKey={metric} stroke="#216775" strokeWidth={2.5} connectNulls={false}
                dot={showDots ? { r: 4 } : false} activeDot={{ r: 4 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="trend-empty">No {label.toLowerCase()} values are available for this selection.</p>}
    </section>
  );
}
