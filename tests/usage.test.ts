import { describe, expect, it } from "vitest";
import { GET } from "../app/api/usage/route";
import source from "../data/service-usage.json";
import { summarize } from "../lib/metrics";
import { normalizeUsage } from "../lib/normalize";
import { createReport } from "../lib/report";

const row = {
  date: "2026-10-01", service: "payments-api", region: "ap-south-1",
  requests: 100, errors: 2, cost_usd: 12.35, p95_ms: 180,
};

function get(query = "") {
  return GET(new Request(`http://localhost/api/usage${query}`));
}

describe("usage normalization", () => {
  it("removes an exact duplicate even when JSON keys were reordered", () => {
    const { records, issues } = normalizeUsage([row, { ...{ errors: row.errors }, ...row }]);
    expect(records).toHaveLength(1);
    expect(issues).toEqual([expect.objectContaining({ kind: "removed", row: 2 })]);
  });

  it("quarantines a case conflict and leaves the absent service-day uncovered", () => {
    const dataset = normalizeUsage([row, { ...row, service: "Payments-API", requests: 927 }], [
      "payments-api", "web-gateway",
    ]);
    expect(dataset.records).toEqual([expect.objectContaining({ service: "payments-api", requests: 100 })]);
    expect(dataset.issues).toEqual([expect.objectContaining({ kind: "quarantined", service: "Payments-API" })]);
    const report = createReport(dataset, { service: "web-gateway", from: null, to: null });
    expect(report.quality.missingServiceDays).toEqual([{ date: row.date, service: "web-gateway" }]);
  });

  it("quarantines competing canonical records without awarding coverage", () => {
    const dataset = normalizeUsage([row, { ...row, errors: 3 }]);
    expect(dataset.records).toHaveLength(0);
    expect(dataset.issues.map((issue) => issue.kind)).toEqual(["quarantined", "quarantined"]);
  });

  it("excludes negative cost while retaining other valid fields and exact cents", () => {
    const { records, issues } = normalizeUsage([
      { ...row, cost_usd: -12.35 }, { ...row, date: "2026-10-02", cost_usd: 4.11 },
    ]);
    expect(records[0]).toMatchObject({ costCents: null, requests: 100, errors: 2, p95Ms: 180 });
    expect(summarize(records)).toMatchObject({ requests: 200, costCents: 411, costDays: 1 });
    expect(issues[0]).toMatchObject({ kind: "invalid-field", reason: "Negative reported cost excluded" });
  });

  it("preserves null latency and valid zero latency as distinct values", () => {
    const { records, issues } = normalizeUsage([
      { ...row, p95_ms: null }, { ...row, date: "2026-10-02", p95_ms: 0 },
    ]);
    expect(records.map((record) => record.p95Ms)).toEqual([null, 0]);
    expect(summarize(records)).toMatchObject({ meanDailyP95: 0, latencyDays: 1 });
    expect(issues[0].kind).toBe("missing-field");
  });

  it("rejects impossible dates, fractional counts and errors above requests", () => {
    const { records, issues } = normalizeUsage([
      { ...row, date: "2026-02-30" }, { ...row, requests: 10.5 }, { ...row, errors: 101 },
    ]);
    expect(records).toHaveLength(0);
    expect(issues.every((issue) => issue.kind === "quarantined")).toBe(true);
  });
});

describe("metrics and API", () => {
  it("weights rates by request volume", () => {
    const { records } = normalizeUsage([
      { ...row, requests: 10, errors: 1 }, { ...row, date: "2026-10-02", requests: 90, errors: 1 },
    ]);
    expect(summarize(records).errorRate).toBeCloseTo(0.02, 10);
  });

  it("distinguishes zero observed requests from an empty result", () => {
    const { records } = normalizeUsage([{ ...row, requests: 0, errors: 0, cost_usd: 0 }]);
    expect(summarize(records)).toMatchObject({ requests: 0, errors: 0, costCents: 0, errorRate: null });
    expect(summarize([])).toMatchObject({ requests: null, errors: null, costCents: null, errorRate: null });
  });

  it("distinguishes invalid filters from inclusive date ranges with no records", async () => {
    for (const query of ["?service=Payments-API", "?from=2026-10-40", "?service=a&service=b", "?foo=1", "?from=2026-10-20&to=2026-10-01"]) {
      const response = get(query);
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ data: null, error: { code: "INVALID_FILTER" } });
    }
    const empty = get("?service=web-gateway&from=2026-10-19&to=2026-10-19");
    expect(empty.status).toBe(200);
    await expect(empty.json()).resolves.toMatchObject({
      error: null, data: { records: [], quality: { expected: 1, requestsAndErrors: 0 } },
    });
    const inclusive = get("?service=search&from=2026-10-09&to=2026-10-09");
    await expect(inclusive.json()).resolves.toMatchObject({
      error: null, data: { records: [expect.objectContaining({ service: "search", date: "2026-10-09" })] },
    });
  });

  it("keeps a valid daily latency next to an explicit chart gap", async () => {
    const response = get("?service=auth-api&from=2026-10-14&to=2026-10-15");
    await expect(response.json()).resolves.toMatchObject({
      data: {
        trend: [
          { date: "2026-10-14", meanDailyP95: 92, latencyCoverage: 1 },
          { date: "2026-10-15", meanDailyP95: null, latencyCoverage: 0 },
        ],
      },
    });
  });

  it("reconciles the unchanged snapshot against the independent audit", async () => {
    const response = get();
    expect(response.status).toBe(200);
    const { data, error } = await response.json();
    expect(source).toHaveLength(241);
    expect(error).toBeNull();
    expect(data.records).toHaveLength(239);
    expect(data.metrics).toMatchObject({ requests: 44_229_319, errors: 167_518, costCents: 1_671_325 });
    expect(data.metrics.errorRate * 100).toBeCloseTo(0.37875, 5);
    expect(data.quality).toMatchObject({ expected: 240, requestsAndErrors: 239, cost: 238, latency: 237 });
    expect(data.quality.missingServiceDays).toEqual([{ date: "2026-10-19", service: "web-gateway" }]);
    const dates = data.records.map((record: { date: string }) => record.date);
    expect(dates).toEqual([...dates].sort());
  });
});
