import type { LogChannel, LogSample } from "./types";

export const CHANNELS: LogChannel[] = [
  { id: "rpm", name: "Engine Speed", unit: "rpm", min: 0, max: 8000, color: "#4ea1ff" },
  { id: "boost", name: "Boost", unit: "psi", min: -15, max: 25, color: "#ff6b6b" },
  { id: "afr", name: "AFR", unit: ":1", min: 10, max: 18, color: "#ffd166" },
  { id: "timing", name: "Ignition Timing", unit: "\u00b0", min: -5, max: 40, color: "#06d6a0" },
  { id: "coolant", name: "Coolant Temp", unit: "\u00b0C", min: 0, max: 130, color: "#f79f79" },
  { id: "knock", name: "Knock", unit: "ct", min: 0, max: 20, color: "#c77dff" },
];

/** Small deterministic PRNG (mulberry32) so simulated logs are reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EngineState {
  t: number;
  rpm: number;
  throttle: number;
  boost: number;
  afr: number;
  timing: number;
  coolant: number;
  knock: number;
  rand: () => number;
}

export function initialEngineState(seed = 1337): EngineState {
  return {
    t: 0,
    rpm: 850,
    throttle: 0,
    boost: -8,
    afr: 14.7,
    timing: 18,
    coolant: 40,
    knock: 0,
    rand: mulberry32(seed),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Advance the virtual engine by dtMs following a deterministic drive cycle.
 * Mutates and returns the same state object for efficiency.
 */
export function stepEngine(s: EngineState, dtMs: number): EngineState {
  const dt = dtMs / 1000;
  s.t += dtMs;
  const secs = s.t / 1000;

  // Deterministic "driver": layered sine waves that look like real pedal work.
  const pedal =
    0.5 +
    0.35 * Math.sin(secs * 0.7) +
    0.15 * Math.sin(secs * 2.3 + 1) +
    0.05 * Math.sin(secs * 5.1);
  const throttleTarget = Math.max(0, Math.min(1, pedal));
  s.throttle = lerp(s.throttle, throttleTarget, Math.min(1, dt * 4));

  const rpmTarget = 850 + s.throttle * (7200 - 850);
  s.rpm = lerp(s.rpm, rpmTarget, Math.min(1, dt * 2.5));

  const spool = Math.max(0, (s.rpm - 2800) / 4200);
  const boostTarget = -8 + s.throttle * spool * 32;
  s.boost = lerp(s.boost, boostTarget, Math.min(1, dt * 3));

  // Richer under load, near stoich at cruise.
  const afrTarget = s.boost > 2 ? lerp(12.8, 11.2, Math.min(1, s.boost / 22)) : 14.7;
  s.afr = lerp(s.afr, afrTarget + (s.rand() - 0.5) * 0.15, Math.min(1, dt * 5));

  // Occasional knock under high load, which retards timing.
  const knockChance = s.boost > 12 ? 0.06 : 0.005;
  s.knock = s.rand() < knockChance ? Math.round(1 + s.rand() * 4) : Math.max(0, s.knock - 1);
  const baseTiming = lerp(24, 10, Math.min(1, Math.max(0, s.boost) / 22));
  s.timing = baseTiming - s.knock * 1.5;

  // Coolant warms up toward operating temperature.
  s.coolant = lerp(s.coolant, 92, Math.min(1, dt * 0.02));

  return s;
}

function round(n: number, d: number): number {
  const p = 10 ** d;
  return Math.round(n * p) / p;
}

export function sampleChannels(s: EngineState): Record<string, number> {
  return {
    rpm: Math.round(s.rpm),
    boost: round(s.boost, 1),
    afr: round(s.afr, 2),
    timing: round(s.timing, 1),
    coolant: round(s.coolant, 1),
    knock: s.knock,
  };
}

export interface DataSource {
  readonly channels: LogChannel[];
  start(onSample: (sample: LogSample) => void): void;
  stop(): void;
  readonly running: boolean;
}

/**
 * A simulated ECU that emits samples on a timer. The same interface can back a
 * real serial/OBD-II source later; only the sample production differs.
 */
export class SimulatedEcuSource implements DataSource {
  readonly channels = CHANNELS;
  private timer: ReturnType<typeof setInterval> | null = null;
  private state = initialEngineState();
  private startedAt = 0;

  constructor(private readonly intervalMs = 100) {}

  get running(): boolean {
    return this.timer !== null;
  }

  start(onSample: (sample: LogSample) => void): void {
    if (this.timer) return;
    this.state = initialEngineState();
    this.startedAt = Date.now();
    this.timer = setInterval(() => {
      stepEngine(this.state, this.intervalMs);
      onSample({ t: Date.now() - this.startedAt, values: sampleChannels(this.state) });
    }, this.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
