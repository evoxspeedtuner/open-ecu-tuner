import type { ChecksumDef, RomDefinition, Scaling, TableDef } from "./types";

/** Convert a raw integer cell value to an engineering value. */
export function rawToValue(raw: number, scaling: Scaling): number {
  return raw * scaling.factor + scaling.offset;
}

/** Convert an engineering value back to a clamped, rounded raw integer. */
export function valueToRaw(value: number, scaling: Scaling, bytesPerCell: 1 | 2): number {
  const raw = Math.round((value - scaling.offset) / scaling.factor);
  const { lo, hi } = rawRange(scaling, bytesPerCell);
  return clamp(raw, lo, hi);
}

/** Inclusive raw integer range for the given cell width and signedness. */
export function rawRange(scaling: Scaling, bytesPerCell: 1 | 2): { lo: number; hi: number } {
  const bits = bytesPerCell * 8;
  if (scaling.signed) {
    const half = 2 ** (bits - 1);
    return { lo: -half, hi: half - 1 };
  }
  return { lo: 0, hi: 2 ** bits - 1 };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function readCell(rom: Uint8Array, addr: number, def: TableDef): number {
  if (def.bytesPerCell === 1) {
    const b = rom[addr];
    return def.scaling.signed && b > 127 ? b - 256 : b;
  }
  const b0 = rom[addr];
  const b1 = rom[addr + 1];
  const u = def.littleEndian ? b0 | (b1 << 8) : (b0 << 8) | b1;
  return def.scaling.signed && u > 32767 ? u - 65536 : u;
}

function writeCell(rom: Uint8Array, addr: number, raw: number, def: TableDef): void {
  if (def.bytesPerCell === 1) {
    rom[addr] = raw & 0xff;
    return;
  }
  const u = raw & 0xffff;
  if (def.littleEndian) {
    rom[addr] = u & 0xff;
    rom[addr + 1] = (u >> 8) & 0xff;
  } else {
    rom[addr] = (u >> 8) & 0xff;
    rom[addr + 1] = u & 0xff;
  }
}

/** Read a table from a ROM as a rows x cols matrix of engineering values. */
export function readTable(rom: Uint8Array, def: TableDef): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < def.rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < def.cols; c++) {
      const addr = def.address + (r * def.cols + c) * def.bytesPerCell;
      row.push(rawToValue(readCell(rom, addr, def), def.scaling));
    }
    out.push(row);
  }
  return out;
}

/** Write a rows x cols matrix of engineering values back into the ROM bytes. */
export function writeTable(rom: Uint8Array, def: TableDef, values: number[][]): void {
  for (let r = 0; r < def.rows; r++) {
    for (let c = 0; c < def.cols; c++) {
      const addr = def.address + (r * def.cols + c) * def.bytesPerCell;
      const raw = valueToRaw(values[r][c], def.scaling, def.bytesPerCell);
      writeCell(rom, addr, raw, def);
    }
  }
}

/** Additive 32-bit checksum over the configured region. */
export function computeChecksum(rom: Uint8Array, def: ChecksumDef): number {
  let sum = 0;
  for (let i = def.start; i < def.end; i++) {
    sum = (sum + rom[i]) >>> 0;
  }
  return sum >>> 0;
}

/** Write the freshly computed checksum into the ROM and return it. */
export function applyChecksum(rom: Uint8Array, def: ChecksumDef): number {
  const sum = computeChecksum(rom, def);
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  view.setUint32(def.address, sum, def.littleEndian ?? false);
  return sum;
}

/** Read the checksum currently stored in the ROM. */
export function readStoredChecksum(rom: Uint8Array, def: ChecksumDef): number {
  const view = new DataView(rom.buffer, rom.byteOffset, rom.byteLength);
  return view.getUint32(def.address, def.littleEndian ?? false);
}

export function isChecksumValid(rom: Uint8Array, romDef: RomDefinition): boolean {
  return computeChecksum(rom, romDef.checksum) === readStoredChecksum(rom, romDef.checksum);
}
