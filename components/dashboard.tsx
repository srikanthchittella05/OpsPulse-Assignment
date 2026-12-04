"use client";

import { useEffect, useState } from "react";
import {
  Activity, Archive, CalendarDays, CircleAlert, Database, Inbox, Layers3, ReceiptText,
} from "lucide-react";
import type { UsageReport } from "../lib/report";
import { fetchUsage } from "../lib/fetch-usage";
import { Breakdown, type BreakdownSort } from "./breakdown";
import { Filters, type DateBounds } from "./filters";
import { formatCost, formatCount, formatPeriod, formatRate } from "./format";
import { Insights } from "./insights";
import { Trend, type TrendMetric } from "./trend";
import { Quality } from "./quality";

type LoadState =
  | { key: string; data: UsageReport; error: null }
  | { key: string; data: null; error: string };

function Kpis({ report }: { report: UsageReport }) {
  const { metrics, quality } = report;
  const cards = [
    { title: "Total requests", value: formatCount(metrics.requests), Icon: Layers3,
      note: `${quality.requestsAndErrors} of ${quality.expected} service-days reported` },
    { title: "Weighted error rate", value: formatRate(metrics.errorRate), Icon: Activity,
      note: metrics.errorRate === null ? "Unavailable without request volume" : `${formatCount(metrics.errors)} reported errors` },
    { title: "Valid reported cost", value: formatCost(metrics.costCents), Icon: ReceiptText,
      note: `${quality.cost} of ${quality.expected} service-days reported` },
  ];

  return (
    <section className="kpi-grid" aria-label="Key performance indicators">
      {cards.map(({ title, value, Icon, note }) => (
        <article className="surface kpi" key={title}>
          <div className="flex items-center gap-3">
            <span className="kpi-icon"><Icon size={19} aria-hidden="true" /></span>
            <h2>{title}</h2>
          </div>
          <p className="kpi-value">{value}</p>
          <p className="kpi-note">{note}</p>
        </article>
      ))}
    </section>
  );
}

export function Dashboard() {
  const [service, setService] = useState("");
  const [dates, setDates] = useState<DateBounds | null>(null);
  const [draft, setDraft] = useState<DateBounds | null>(null);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("errorRate");
  const [sort, setSort] = useState<BreakdownSort>({ key: "errorRate", descending: true });
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  const [catalog, setCatalog] = useState<Pick<UsageReport, "services" | "snapshotPeriod"> | null>(null);
  const params = new URLSearchParams();
  if (service) params.set("service", service);
  if (dates?.from) params.set("from", dates.from);
  if (dates?.to) params.set("to", dates.to);
  const query = params.toString();
  const key = `${query}/${attempt}`;
  const current = state?.key === key ? state : null;
  const selected = current?.data;
  const period = selected?.period ?? (dates?.from && dates.to ? dates : catalog?.snapshotPeriod);
  const appliedDates = dates ?? catalog?.snapshotPeriod ?? { from: "", to: "" };
  const shownDates = draft ?? appliedDates;
  const datesChanged = shownDates.from !== appliedDates.from || shownDates.to !== appliedDates.to;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const data = await fetchUsage(query, controller);
        if (!active) return;
        setCatalog({ services: data.services, snapshotPeriod: data.snapshotPeriod });
        setState({ key, data, error: null });
      } catch (error) {
        if (!active) return;
        setState({ key, data: null, error: error instanceof Error ? error.message : "The report could not be loaded." });
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [key, query]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to report</a>
      <header className="masthead">
        <div className="shell masthead-inner">
          <div className="wordmark"><span className="brand-icon"><Activity size={20} aria-hidden="true" /></span>OpsPulse</div>
          <span className="snapshot"><Archive size={15} aria-hidden="true" /> Historical report</span>
        </div>
      </header>
      <main id="main-content" className="shell main-content">
        <div className="page-heading">
          <h1>Usage overview</h1>
          <p><CalendarDays size={17} aria-hidden="true" />{period ? formatPeriod(period) : "Historical reporting period"}</p>
        </div>
        <Filters services={catalog?.services ?? []} service={service} dates={shownDates}
          available={catalog !== null} dirty={datesChanged} canReset={Boolean(service || dates || datesChanged)}
          onService={setService} onDates={setDraft}
          onApply={() => { setDates(shownDates); setDraft(null); }}
          onReset={() => { setService(""); setDates(null); setDraft(null); }}
        />
        {!current && (
          <div className="surface state" role="status">
            <Database size={22} aria-hidden="true" /><h2>Loading usage report…</h2>
          </div>
        )}
        {current?.error && (
          <div className="surface state" role="alert">
            <CircleAlert size={22} className="text-warning" aria-hidden="true" />
            <h2>Couldn’t load usage</h2><p>{current.error}</p>
            <button type="button" className="primary-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
          </div>
        )}
        {selected && (selected.records.length > 0 ? (
          <div className="report">
            <Kpis report={selected} />
            <Insights insights={selected.insights} allServices={!service} onSelect={setService} />
            <Trend points={selected.trend} metric={trendMetric} onMetricChange={setTrendMetric} />
            <Breakdown rows={selected.breakdown} flagged={selected.insights?.flagged.map(({ service }) => service) ?? []}
              sort={sort} onSortChange={setSort} />
            <Quality quality={selected.quality} />
          </div>
        ) : (
          <div className="report">
            <div className="surface state" role="status">
              <Inbox size={23} aria-hidden="true" /><h2>No usage records</h2>
              <p>No validated records match this selection.</p>
            </div>
            {selected.quality.expected > 0 && <Quality quality={selected.quality} />}
          </div>
        ))}
      </main>
    </>
  );
}
