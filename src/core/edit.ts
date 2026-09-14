import type { Scaling } from "./types";

export interface Selection {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

export type Matrix = number[][];

export function normalizeSelection(sel: Selection): Selection {
  return {
    r0: Math.min(sel.r0, sel.r1),
    c0: Math.min(sel.c0, sel.c1),
    r1: Math.max(sel.r0, sel.r1),
    c1: Math.max(sel.c0, sel.c1),
  };
}

export function selectionCells(sel: Selection): Array<[number, number]> {
  const n = normalizeSelection(sel);
  const cells: Array<[number, number]> = [];
  for (let r = n.r0; r <= n.r1; r++) {
    for (let c = n.c0; c <= n.c1; c++) {
      cells.push([r, c]);
    }
  }
  return cells;
}

function cloneMatrix(m: Matrix): Matrix {
  return m.map((row) => row.slice());
}

/** Snap an engineering value to the resolution/range implied by the scaling. */
export function quantize(value: number, scaling: Scaling, bytesPerCell: 1 | 2): number {
  const bits = bytesPerCell * 8;
  const lo = scaling.signed ? -(2 ** (bits - 1)) : 0;
  const hi = scaling.signed ? 2 ** (bits - 1) - 1 : 2 ** bits - 1;
  const raw = Math.max(lo, Math.min(hi, Math.round((value - scaling.offset) / scaling.factor)));
  return raw * scaling.factor + scaling.offset;
}

type CellMapper = (value: number, r: number, c: number) => number;

function mapSelection(m: Matrix, sel: Selection, fn: CellMapper): Matrix {
  const next = cloneMatrix(m);
  for (const [r, c] of selectionCells(sel)) {
    next[r][c] = fn(m[r][c], r, c);
  }
  return next;
}

/** Set every selected cell to an absolute value. */
export function setCells(m: Matrix, sel: Selection, value: number): Matrix {
  return mapSelection(m, sel, () => value);
}

/** Add a signed delta to every selected cell. */
export function adjustCells(m: Matrix, sel: Selection, delta: number): Matrix {
  return mapSelection(m, sel, (v) => v + delta);
}

/** Scale every selected cell by a percentage (e.g. +5 => x1.05). */
export function scaleCells(m: Matrix, sel: Selection, percent: number): Matrix {
  const k = 1 + percent / 100;
  return mapSelection(m, sel, (v) => v * k);
}

/** Linearly interpolate each selected row between its left and right edge. */
export function interpolateHorizontal(m: Matrix, sel: Selection): Matrix {
  const n = normalizeSelection(sel);
  const next = cloneMatrix(m);
  const span = n.c1 - n.c0;
  if (span < 2) return next;
  for (let r = n.r0; r <= n.r1; r++) {
    const left = m[r][n.c0];
    const right = m[r][n.c1];
    for (let c = n.c0 + 1; c < n.c1; c++) {
      const t = (c - n.c0) / span;
      next[r][c] = left + (right - left) * t;
    }
  }
  return next;
}

/** Linearly interpolate each selected column between its top and bottom edge. */
export function interpolateVertical(m: Matrix, sel: Selection): Matrix {
  const n = normalizeSelection(sel);
  const next = cloneMatrix(m);
  const span = n.r1 - n.r0;
  if (span < 2) return next;
  for (let c = n.c0; c <= n.c1; c++) {
    const top = m[n.r0][c];
    const bottom = m[n.r1][c];
    for (let r = n.r0 + 1; r < n.r1; r++) {
      const t = (r - n.r0) / span;
      next[r][c] = top + (bottom - top) * t;
    }
  }
  return next;
}

/** Bilinearly interpolate the selection interior from its four corners. */
export function interpolate2D(m: Matrix, sel: Selection): Matrix {
  const n = normalizeSelection(sel);
  const next = cloneMatrix(m);
  const rSpan = n.r1 - n.r0;
  const cSpan = n.c1 - n.c0;
  if (rSpan < 1 || cSpan < 1) return next;
  const tl = m[n.r0][n.c0];
  const tr = m[n.r0][n.c1];
  const bl = m[n.r1][n.c0];
  const br = m[n.r1][n.c1];
  for (let r = n.r0; r <= n.r1; r++) {
    const tv = rSpan === 0 ? 0 : (r - n.r0) / rSpan;
    for (let c = n.c0; c <= n.c1; c++) {
      const tu = cSpan === 0 ? 0 : (c - n.c0) / cSpan;
      const top = tl + (tr - tl) * tu;
      const bottom = bl + (br - bl) * tu;
      next[r][c] = top + (bottom - top) * tv;
    }
  }
  return next;
}
