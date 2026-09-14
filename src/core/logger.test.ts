import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHANNELS,
  initialEngineState,
  sampleChannels,
  SimulatedEcuSource,
  stepEngine,
} from "./logger";
import type { LogSample } from "./types";

describe("engine model", () => {
  it("is deterministic for a fixed seed", () => {
    const a = initialEngineState(42);
    const b = initialEngineState(42);
    for (let i = 0; i < 50; i++) {
      stepEngine(a, 100);
      stepEngine(b, 100);
    }
    expect(sampleChannels(a)).toEqual(sampleChannels(b));
  });

  it("keeps channel values within their declared ranges", () => {
    const s = initialEngineState(7);
    for (let i = 0; i < 600; i++) {
      stepEngine(s, 100);
      const v = sampleChannels(s);
      for (const ch of CHANNELS) {
        expect(v[ch.id]).toBeGreaterThanOrEqual(ch.min);
        expect(v[ch.id]).toBeLessThanOrEqual(ch.max);
      }
    }
  });

  it("builds boost as rpm rises under throttle", () => {
    const s = initialEngineState(1);
    let maxBoost = -Infinity;
    for (let i = 0; i < 300; i++) {
      stepEngine(s, 100);
      maxBoost = Math.max(maxBoost, s.boost);
    }
    expect(maxBoost).toBeGreaterThan(0);
  });
});

describe("SimulatedEcuSource", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("emits samples on the configured interval until stopped", () => {
    const src = new SimulatedEcuSource(100);
    const received: LogSample[] = [];
    expect(src.running).toBe(false);
    src.start((s) => received.push(s));
    expect(src.running).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(received.length).toBe(10);
    src.stop();
    vi.advanceTimersByTime(1000);
    expect(received.length).toBe(10);
    expect(src.running).toBe(false);
    for (const ch of src.channels) {
      expect(received[0].values[ch.id]).toBeTypeOf("number");
    }
  });
});
