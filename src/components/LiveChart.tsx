import { useMemo } from "react";
import type { LogChannel, LogSample } from "../core/types";

interface LiveChartProps {
  samples: LogSample[];
  channels: LogChannel[];
  windowMs?: number;
  width?: number;
  height?: number;
}

/** Lightweight multi-series line chart; each channel is scaled to its own range. */
export function LiveChart({
  samples,
  channels,
  windowMs = 30000,
  width = 720,
  height = 260,
}: LiveChartProps) {
  const pad = { top: 10, right: 12, bottom: 22, left: 12 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { visible, tMin, tMax } = useMemo(() => {
    if (samples.length === 0) return { visible: [] as LogSample[], tMin: 0, tMax: windowMs };
    const last = samples[samples.length - 1].t;
    const min = Math.max(0, last - windowMs);
    return { visible: samples.filter((s) => s.t >= min), tMin: min, tMax: Math.max(last, min + 1) };
  }, [samples, windowMs]);

  const x = (t: number) => pad.left + ((t - tMin) / (tMax - tMin)) * plotW;
  const y = (v: number, ch: LogChannel) =>
    pad.top + plotH - ((v - ch.min) / (ch.max - ch.min)) * plotH;

  return (
    <svg
      className="live-chart"
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label="Live data chart"
      data-testid="live-chart"
    >
      <rect x={0} y={0} width={width} height={height} className="chart-bg" />
      {[0.25, 0.5, 0.75].map((g) => (
        <line
          key={g}
          x1={pad.left}
          x2={pad.left + plotW}
          y1={pad.top + plotH * g}
          y2={pad.top + plotH * g}
          className="chart-grid"
        />
      ))}
      {channels.map((ch) => {
        if (visible.length < 2) return null;
        const d = visible
          .map((s, i) => {
            const vy = y(s.values[ch.id] ?? ch.min, ch);
            return `${i === 0 ? "M" : "L"}${x(s.t).toFixed(1)},${vy.toFixed(1)}`;
          })
          .join(" ");
        return <path key={ch.id} d={d} fill="none" stroke={ch.color} strokeWidth={1.75} />;
      })}
      <text x={pad.left} y={height - 6} className="chart-label">
        {(tMin / 1000).toFixed(0)}s
      </text>
      <text x={pad.left + plotW} y={height - 6} textAnchor="end" className="chart-label">
        {(tMax / 1000).toFixed(0)}s
      </text>
    </svg>
  );
}
