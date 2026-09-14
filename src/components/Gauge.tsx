import type { LogChannel } from "../core/types";

interface GaugeProps {
  channel: LogChannel;
  value: number | undefined;
}

export function Gauge({ channel, value }: GaugeProps) {
  const v = value ?? channel.min;
  const t = Math.max(0, Math.min(1, (v - channel.min) / (channel.max - channel.min)));
  return (
    <div className="gauge" data-testid={`gauge-${channel.id}`}>
      <div className="gauge-head">
        <span className="gauge-name">{channel.name}</span>
        <span className="gauge-value" style={{ color: channel.color }} data-testid={`gauge-value-${channel.id}`}>
          {value === undefined ? "—" : v}
          <small> {channel.unit}</small>
        </span>
      </div>
      <div className="gauge-bar">
        <div
          className="gauge-fill"
          style={{ width: `${t * 100}%`, backgroundColor: channel.color }}
        />
      </div>
    </div>
  );
}
