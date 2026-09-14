export type Platform = "Mitsubishi" | "Subaru";

export type TableKind = "fuel" | "timing" | "boost";

/** Linear scaling between a raw ROM value and an engineering value. */
export interface Scaling {
  /** value = raw * factor + offset */
  factor: number;
  offset: number;
  /** Number of decimals to display. */
  decimals: number;
  /** Clamp bounds for the engineering value while editing. */
  min: number;
  max: number;
  /** Whether the raw byte(s) are interpreted as signed. */
  signed?: boolean;
}

export interface AxisDef {
  label: string;
  unit: string;
  /** Length equals the number of columns (x) or rows (y). */
  values: number[];
}

export interface TableDef {
  id: string;
  name: string;
  kind: TableKind;
  unit: string;
  /** Byte offset of the first cell in the ROM. */
  address: number;
  cols: number;
  rows: number;
  bytesPerCell: 1 | 2;
  /** Little-endian when reading 2-byte cells. */
  littleEndian?: boolean;
  scaling: Scaling;
  xAxis: AxisDef;
  yAxis: AxisDef;
}

/** A simple additive 32-bit checksum stored at `address` over [start, end). */
export interface ChecksumDef {
  address: number;
  start: number;
  end: number;
  littleEndian?: boolean;
}

export interface RomDefinition {
  id: string;
  platform: Platform;
  name: string;
  /** Expected ROM size in bytes. */
  size: number;
  tables: TableDef[];
  checksum: ChecksumDef;
}

export interface LogChannel {
  id: string;
  name: string;
  unit: string;
  min: number;
  max: number;
  /** CSS color used for gauges/plots. */
  color: string;
}

export interface LogSample {
  /** Milliseconds since the logging session started. */
  t: number;
  values: Record<string, number>;
}
