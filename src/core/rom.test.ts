import { describe, expect, it } from "vitest";
import {
  applyChecksum,
  computeChecksum,
  isChecksumValid,
  rawToValue,
  readStoredChecksum,
  readTable,
  valueToRaw,
  writeTable,
} from "./rom";
import { buildSampleRom, SAMPLE_DEFINITION } from "./definitions";
import type { Scaling } from "./types";

const scaling: Scaling = { factor: 0.5, offset: -20, decimals: 1, min: -20, max: 50 };

describe("scaling", () => {
  it("round-trips raw <-> value", () => {
    expect(rawToValue(40, scaling)).toBe(0);
    expect(valueToRaw(0, scaling, 1)).toBe(40);
    expect(valueToRaw(10, scaling, 1)).toBe(60);
  });

  it("clamps raw to the byte range", () => {
    expect(valueToRaw(1000, scaling, 1)).toBe(255);
    expect(valueToRaw(-1000, scaling, 1)).toBe(0);
  });

  it("handles signed bytes", () => {
    const s: Scaling = { factor: 1, offset: 0, decimals: 0, min: -128, max: 127, signed: true };
    expect(valueToRaw(-1, s, 1)).toBe(-1);
    expect(valueToRaw(200, s, 1)).toBe(127);
  });
});

describe("table read/write", () => {
  it("reads the generated sample table with expected shape", () => {
    const { rom } = buildSampleRom();
    const fuel = SAMPLE_DEFINITION.tables[0];
    const table = readTable(rom, fuel);
    expect(table).toHaveLength(fuel.rows);
    expect(table[0]).toHaveLength(fuel.cols);
    for (const row of table) {
      for (const v of row) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(4);
      }
    }
  });

  it("writes values back and reads them within quantization error", () => {
    const { rom } = buildSampleRom();
    const timing = SAMPLE_DEFINITION.tables[1];
    const values = readTable(rom, timing);
    values[0][0] = 12.5;
    values[3][4] = 7.0;
    writeTable(rom, timing, values);
    const readBack = readTable(rom, timing);
    expect(readBack[0][0]).toBeCloseTo(12.5, 5);
    expect(readBack[3][4]).toBeCloseTo(7.0, 5);
  });
});

describe("checksum", () => {
  it("is valid for a freshly built ROM", () => {
    const { rom } = buildSampleRom();
    expect(isChecksumValid(rom, SAMPLE_DEFINITION)).toBe(true);
  });

  it("becomes invalid after an edit and valid again after recompute", () => {
    const { rom } = buildSampleRom();
    rom[0x2000] = (rom[0x2000] + 1) & 0xff;
    expect(isChecksumValid(rom, SAMPLE_DEFINITION)).toBe(false);
    const written = applyChecksum(rom, SAMPLE_DEFINITION.checksum);
    expect(readStoredChecksum(rom, SAMPLE_DEFINITION.checksum)).toBe(written);
    expect(computeChecksum(rom, SAMPLE_DEFINITION.checksum)).toBe(written);
    expect(isChecksumValid(rom, SAMPLE_DEFINITION)).toBe(true);
  });
});
