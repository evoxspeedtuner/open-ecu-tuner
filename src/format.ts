/** Map a normalized value [0,1] to a blue->green->yellow->red heatmap color. */
export function heatColor(t: number): string {
  const x = Math.max(0, Math.min(1, t));
  const stops = [
    [40, 90, 160], // low - blue/grey
    [40, 150, 120], // green
    [230, 200, 60], // yellow
    [210, 70, 60], // red
  ];
  const seg = x * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(seg));
  const f = seg - i;
  const [r0, g0, b0] = stops[i];
  const [r1, g1, b1] = stops[i + 1];
  const r = Math.round(r0 + (r1 - r0) * f);
  const g = Math.round(g0 + (g1 - g0) * f);
  const b = Math.round(b0 + (b1 - b0) * f);
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatValue(v: number, decimals: number): string {
  return v.toFixed(decimals);
}

export function formatAxis(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}
