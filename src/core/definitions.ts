import { applyChecksum, valueToRaw } from "./rom";
import type { AxisDef, RomDefinition, TableDef } from "./types";

const ROM_SIZE = 0x20000; // 128 KiB

const RPM_AXIS: AxisDef = {
  label: "Engine Speed",
  unit: "rpm",
  values: Array.from({ length: 16 }, (_, i) => 500 + i * 500),
};

const LOAD_AXIS: AxisDef = {
  label: "Engine Load",
  unit: "kPa",
  values: Array.from({ length: 16 }, (_, i) => 20 + i * 12),
};

const FUEL: TableDef = {
  id: "fuel_hi",
  name: "High Octane Fuel Map",
  kind: "fuel",
  unit: "ms",
  address: 0x1000,
  cols: 16,
  rows: 16,
  bytesPerCell: 1,
  scaling: { factor: 0.016, offset: 0, decimals: 2, min: 0, max: 4 },
  xAxis: RPM_AXIS,
  yAxis: LOAD_AXIS,
};

const TIMING: TableDef = {
  id: "timing_hi",
  name: "High Octane Ignition Timing",
  kind: "timing",
  unit: "\u00b0",
  address: 0x2000,
  cols: 16,
  rows: 16,
  bytesPerCell: 1,
  scaling: { factor: 0.5, offset: -20, decimals: 1, min: -20, max: 50 },
  xAxis: RPM_AXIS,
  yAxis: LOAD_AXIS,
};

const BOOST: TableDef = {
  id: "boost_tgt",
  name: "Boost Target",
  kind: "boost",
  unit: "psi",
  address: 0x3000,
  cols: 16,
  rows: 16,
  bytesPerCell: 1,
  scaling: { factor: 0.1, offset: 0, decimals: 1, min: 0, max: 25 },
  xAxis: RPM_AXIS,
  yAxis: LOAD_AXIS,
};

export const SAMPLE_DEFINITION: RomDefinition = {
  id: "evo9-sample",
  platform: "Mitsubishi",
  name: "Lancer Evolution IX (sample)",
  size: ROM_SIZE,
  tables: [FUEL, TIMING, BOOST],
  checksum: { address: ROM_SIZE - 4, start: 0, end: ROM_SIZE - 4 },
};

function fuelValue(loadFrac: number, rpmFrac: number): number {
  return 1.1 + loadFrac * 2.4 + rpmFrac * 0.3;
}

function timingValue(loadFrac: number, rpmFrac: number): number {
  // Advance timing at light load / mid rpm, pull it out under high load.
  const advance = 30 - loadFrac * 20 + Math.sin(rpmFrac * Math.PI) * 6;
  return Math.max(4, advance);
}

function boostValue(loadFrac: number, rpmFrac: number): number {
  const spool = Math.min(1, Math.max(0, (rpmFrac - 0.25) / 0.4));
  return 4 + spool * 18 * (0.5 + 0.5 * loadFrac);
}

/** Build a synthetic but internally consistent sample ROM plus its definition. */
export function buildSampleRom(): { rom: Uint8Array; definition: RomDefinition } {
  const def = SAMPLE_DEFINITION;
  const rom = new Uint8Array(def.size);

  // Fill unused space with a recognizable pattern instead of all zeroes.
  for (let i = 0; i < rom.length; i++) rom[i] = (i * 7) & 0xff;

  const generators: Record<string, (l: number, r: number) => number> = {
    fuel_hi: fuelValue,
    timing_hi: timingValue,
    boost_tgt: boostValue,
  };

  for (const table of def.tables) {
    const gen = generators[table.id];
    for (let row = 0; row < table.rows; row++) {
      const loadFrac = row / (table.rows - 1);
      for (let col = 0; col < table.cols; col++) {
        const rpmFrac = col / (table.cols - 1);
        const value = gen(loadFrac, rpmFrac);
        const addr = table.address + (row * table.cols + col) * table.bytesPerCell;
        rom[addr] = valueToRaw(value, table.scaling, table.bytesPerCell) & 0xff;
      }
    }
  }

  applyChecksum(rom, def.checksum);
  return { rom, definition: def };
}
