import { describe, expect, it } from "vitest";
import { fromCsv, toCsv } from "./csv";
import { CHANNELS } from "./logger";
import type { LogSample } from "./types";

const samples: LogSample[] = [
  { t: 0, values: { rpm: 850, boost: -8, afr: 14.7, timing: 18, coolant: 40, knock: 0 } },
  { t: 100, values: { rpm: 1200, boost: -6.5, afr: 14.7, timing: 20, coolant: 41, knock: 0 } },
];

describe("csv", () => {
  it("includes a header with units and one row per sample", () => {
    const csv = toCsv(samples, CHANNELS);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("time_s,rpm_rpm,boost_psi,afr_:1,timing_\u00b0,coolant_\u00b0C,knock_ct");
    expect(lines).toHaveLength(3);
    expect(lines[1].startsWith("0.000,850,-8,14.7,18,40,0")).toBe(true);
  });

  it("round-trips through fromCsv", () => {
    const parsed = fromCsv(toCsv(samples, CHANNELS), CHANNELS);
    expect(parsed).toHaveLength(2);
    expect(parsed[1].values.rpm).toBe(1200);
    expect(parsed[1].t).toBeCloseTo(100, 6);
  });

  it("returns no samples for a header-only file", () => {
    expect(fromCsv("time_s,rpm_rpm", CHANNELS)).toEqual([]);
  });
});
