import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SimulatedEcuSource } from "../core/logger";
import { toCsv } from "../core/csv";
import type { LogSample } from "../core/types";
import { Gauge } from "./Gauge";
import { LiveChart } from "./LiveChart";

const MAX_SAMPLES = 6000; // ~10 min at 100ms

export function DataLogger() {
  const sourceRef = useRef<SimulatedEcuSource | null>(null);
  if (sourceRef.current === null) sourceRef.current = new SimulatedEcuSource(100);
  const source = sourceRef.current;

  const [samples, setSamples] = useState<LogSample[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Disconnected. Press Connect & Log to stream live data.");
  const chartChannels = useMemo(
    () => source.channels.filter((c) => ["rpm", "boost", "afr", "timing"].includes(c.id)),
    [source],
  );

  const start = useCallback(() => {
    setSamples([]);
    source.start((s) => {
      setSamples((prev) => {
        const next = prev.length >= MAX_SAMPLES ? prev.slice(1) : prev.slice();
        next.push(s);
        return next;
      });
    });
    setRunning(true);
    setStatus("Streaming from simulated ECU @ 10 Hz…");
  }, [source]);

  const stop = useCallback(() => {
    source.stop();
    setRunning(false);
    setStatus((prev) => prev.replace("Streaming", "Stopped"));
  }, [source]);

  useEffect(() => () => source.stop(), [source]);

  const exportCsv = useCallback(() => {
    if (samples.length === 0) return;
    const csv = toCsv(samples, source.channels);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ecu-log-${new Date().toISOString().replace(/[:.]/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${samples.length} samples to CSV.`);
  }, [samples, source.channels]);

  const latest = samples[samples.length - 1];
  const durationS = latest ? (latest.t / 1000).toFixed(1) : "0.0";

  return (
    <div className="data-logger" data-testid="data-logger">
      <div className="toolbar ops">
        {running ? (
          <button className="danger" onClick={stop} data-testid="log-stop">
            Stop
          </button>
        ) : (
          <button className="primary" onClick={start} data-testid="log-start">
            Connect &amp; Log
          </button>
        )}
        <button onClick={exportCsv} disabled={samples.length === 0} data-testid="log-export">
          Export CSV
        </button>
        <span className="spacer" />
        <span className="log-meta" data-testid="log-count">
          {samples.length} samples · {durationS}s
        </span>
      </div>

      <div className="gauges" data-testid="gauges">
        {source.channels.map((ch) => (
          <Gauge key={ch.id} channel={ch} value={latest?.values[ch.id]} />
        ))}
      </div>

      <div className="chart-wrap">
        <div className="legend">
          {chartChannels.map((ch) => (
            <span key={ch.id} className="legend-item">
              <span className="swatch" style={{ backgroundColor: ch.color }} />
              {ch.name} ({ch.unit})
            </span>
          ))}
        </div>
        <LiveChart samples={samples} channels={chartChannels} />
      </div>

      <p className="status" data-testid="log-status">
        {status}
      </p>
    </div>
  );
}
