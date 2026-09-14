import { describe, expect, it } from "vitest";
import {
  adjustCells,
  interpolate2D,
  interpolateHorizontal,
  interpolateVertical,
  normalizeSelection,
  scaleCells,
  selectionCells,
  setCells,
  type Matrix,
} from "./edit";

function grid(rows: number, cols: number, fill = 0): Matrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

describe("selection helpers", () => {
  it("normalizes reversed selections", () => {
    expect(normalizeSelection({ r0: 3, c0: 5, r1: 1, c1: 2 })).toEqual({
      r0: 1,
      c0: 2,
      r1: 3,
      c1: 5,
    });
  });

  it("enumerates cells in a rectangle", () => {
    expect(selectionCells({ r0: 0, c0: 0, r1: 1, c1: 1 })).toEqual([
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]);
  });
});

describe("cell operations are immutable", () => {
  it("does not mutate the source matrix", () => {
    const m = grid(2, 2, 1);
    const sel = { r0: 0, c0: 0, r1: 1, c1: 1 };
    const next = setCells(m, sel, 5);
    expect(m[0][0]).toBe(1);
    expect(next[0][0]).toBe(5);
  });

  it("adjusts and scales only selected cells", () => {
    const m = grid(2, 3, 10);
    const sel = { r0: 0, c0: 1, r1: 0, c1: 2 };
    expect(adjustCells(m, sel, 5)[0]).toEqual([10, 15, 15]);
    expect(scaleCells(m, sel, 50)[0]).toEqual([10, 15, 15]);
    expect(scaleCells(m, sel, 50)[1]).toEqual([10, 10, 10]);
  });
});

describe("interpolation", () => {
  it("interpolates horizontally", () => {
    const m = [[0, 99, 99, 10]];
    const out = interpolateHorizontal(m, { r0: 0, c0: 0, r1: 0, c1: 3 });
    expect(out[0][0]).toBe(0);
    expect(out[0][1]).toBeCloseTo(10 / 3, 9);
    expect(out[0][2]).toBeCloseTo(20 / 3, 9);
    expect(out[0][3]).toBe(10);
  });

  it("interpolates vertically", () => {
    const m = [[0], [99], [99], [30]];
    const out = interpolateVertical(m, { r0: 0, c0: 0, r1: 3, c1: 0 });
    expect(out.map((r) => r[0])).toEqual([0, 10, 20, 30]);
  });

  it("interpolates a 2D block from its corners", () => {
    const m = grid(3, 3, 0);
    m[0][0] = 0;
    m[0][2] = 20;
    m[2][0] = 20;
    m[2][2] = 40;
    const out = interpolate2D(m, { r0: 0, c0: 0, r1: 2, c1: 2 });
    expect(out[1][1]).toBeCloseTo(20, 6);
    expect(out[0][1]).toBeCloseTo(10, 6);
    expect(out[1][0]).toBeCloseTo(10, 6);
    expect(out[2][2]).toBeCloseTo(40, 6);
  });
});
