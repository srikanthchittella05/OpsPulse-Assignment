import { describe, expect, it } from "vitest";
import { shiftDate } from "../lib/dates";
import { detectDeterioration } from "../lib/insights";
import type { UsageRecord } from "../lib/normalize";

const period = { from: "2026-11-01", to: "2026-11-14" };
const service = "example";
const rows: UsageRecord[] = Array.from({ length: 14 }, (_, index) => ({
  date: shiftDate(period.from, index),
  service,
  region: "example-region",
  requests: 1_000,
  errors: index < 7 ? 10 : 15,
  p95Ms: index < 7 ? 200 : 250,
  costCents: null,
}));

describe("deterioration comparisons", () => {
  it("anchors adjacent calendar windows to the selected last day and includes threshold boundaries", () => {
    const result = detectDeterioration(rows, [service], period);
    expect(result).toMatchObject({
      previous: { from: "2026-11-01", to: "2026-11-07" },
      recent: { from: "2026-11-08", to: "2026-11-14" },
      eligible: 2,
      flagged: [{ service, signals: [
        { metric: "errorRate", previous: 0.01, recent: 0.015, previousDays: 7, recentDays: 7 },
        { metric: "meanDailyP95", previous: 200, recent: 250, previousDays: 7, recentDays: 7 },
      ] }],
    });
    expect(detectDeterioration(rows, [service], { ...period, to: "2026-11-13" })).toBeNull();
  });

  it("checks coverage independently and keeps missing days in their calendar window", () => {
    const incomplete = rows.map((row, index) => index === 8 || index === 9 ? { ...row, p95Ms: null } : row)
      .filter((_, index) => index !== 2);
    const result = detectDeterioration(incomplete, [service], period);
    expect(result).toMatchObject({
      eligible: 1,
      flagged: [{ signals: [{ metric: "errorRate", previousDays: 6, recentDays: 7 }] }],
    });
    expect(result?.flagged[0].signals).toHaveLength(1);
  });
});
