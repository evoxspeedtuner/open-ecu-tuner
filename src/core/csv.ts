import type { LogChannel, LogSample } from "./types";

/** Serialize recorded samples to CSV with a header row of time + channels. */
export function toCsv(samples: LogSample[], channels: LogChannel[]): string {
  const header = ["time_s", ...channels.map((c) => `${c.id}_${c.unit}`)].join(",");
  const rows = samples.map((s) => {
    const cols = [(s.t / 1000).toFixed(3), ...channels.map((c) => formatNum(s.values[c.id]))];
    return cols.join(",");
  });
  return [header, ...rows].join("\n");
}

function formatNum(n: number | undefined): string {
  if (n === undefined || Number.isNaN(n)) return "";
  return String(n);
}

/** Parse CSV produced by {@link toCsv} back into samples. */
export function fromCsv(csv: string, channels: LogChannel[]): LogSample[] {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length <= 1) return [];
  return lines.slice(1).map((line) => {
    const cols = line.split(",");
    const values: Record<string, number> = {};
    channels.forEach((c, i) => {
      const raw = cols[i + 1];
      if (raw !== undefined && raw !== "") values[c.id] = Number(raw);
    });
    return { t: Number(cols[0]) * 1000, values };
  });
}
