import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  adjustCells,
  interpolate2D,
  interpolateHorizontal,
  interpolateVertical,
  normalizeSelection,
  quantize,
  scaleCells,
  selectionCells,
  setCells,
  type Matrix,
  type Selection,
} from "../core/edit";
import { applyChecksum, isChecksumValid, readTable, writeTable } from "../core/rom";
import { buildSampleRom } from "../core/definitions";
import type { RomDefinition, TableDef } from "../core/types";
import { formatAxis, formatValue, heatColor } from "../format";

interface LoadedRom {
  bytes: Uint8Array;
  definition: RomDefinition;
  fileName: string;
}

function matricesFromRom(rom: Uint8Array, def: RomDefinition): Record<string, Matrix> {
  const out: Record<string, Matrix> = {};
  for (const t of def.tables) out[t.id] = readTable(rom, t);
  return out;
}

function tableExtent(m: Matrix): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const row of m) {
    for (const v of row) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (min === max) max = min + 1;
  return { min, max };
}

export function MapEditor() {
  const [loaded, setLoaded] = useState<LoadedRom | null>(null);
  const [matrices, setMatrices] = useState<Record<string, Matrix>>({});
  const [activeId, setActiveId] = useState<string>("");
  const [selection, setSelection] = useState<Selection>({ r0: 0, c0: 0, r1: 0, c1: 0 });
  const [past, setPast] = useState<Matrix[]>([]);
  const [future, setFuture] = useState<Matrix[]>([]);
  const [adjustStep, setAdjustStep] = useState("1");
  const [scalePct, setScalePct] = useState("5");
  const [setValueInput, setSetValueInput] = useState("");
  const [status, setStatus] = useState<string>("");
  const anchor = useRef<{ r: number; c: number } | null>(null);
  const selecting = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeTable: TableDef | undefined = useMemo(
    () => loaded?.definition.tables.find((t) => t.id === activeId),
    [loaded, activeId],
  );
  const matrix = activeId ? matrices[activeId] : undefined;
  const extent = useMemo(() => (matrix ? tableExtent(matrix) : { min: 0, max: 1 }), [matrix]);

  const loadRom = useCallback((bytes: Uint8Array, definition: RomDefinition, fileName: string) => {
    setLoaded({ bytes, definition, fileName });
    setMatrices(matricesFromRom(bytes, definition));
    setActiveId(definition.tables[0]?.id ?? "");
    setSelection({ r0: 0, c0: 0, r1: 0, c1: 0 });
    setPast([]);
    setFuture([]);
    const valid = isChecksumValid(bytes, definition);
    setStatus(`Loaded ${fileName} (${bytes.length} bytes) - checksum ${valid ? "OK" : "invalid"}`);
  }, []);

  const onLoadSample = useCallback(() => {
    const { rom, definition } = buildSampleRom();
    loadRom(rom, definition, `${definition.id}.bin`);
  }, [loadRom]);

  const onFile = useCallback(
    async (file: File) => {
      const buf = new Uint8Array(await file.arrayBuffer());
      const { definition } = buildSampleRom();
      if (buf.length !== definition.size) {
        setStatus(
          `Unrecognized ROM size ${buf.length}; expected ${definition.size}. Load the sample instead.`,
        );
        return;
      }
      loadRom(buf, definition, file.name);
    },
    [loadRom],
  );

  const commit = useCallback(
    (next: Matrix) => {
      if (!activeId || !matrix) return;
      setPast((p) => [...p, matrix]);
      setFuture([]);
      setMatrices((m) => ({ ...m, [activeId]: next }));
    },
    [activeId, matrix],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0 || !activeId) return p;
      const prev = p[p.length - 1];
      setMatrices((m) => {
        setFuture((f) => [m[activeId], ...f]);
        return { ...m, [activeId]: prev };
      });
      return p.slice(0, -1);
    });
  }, [activeId]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0 || !activeId) return f;
      const nextVal = f[0];
      setMatrices((m) => {
        setPast((p) => [...p, m[activeId]]);
        return { ...m, [activeId]: nextVal };
      });
      return f.slice(1);
    });
  }, [activeId]);

  const withQuantize = useCallback(
    (m: Matrix): Matrix => {
      if (!activeTable) return m;
      return m.map((row) =>
        row.map((v) => quantize(v, activeTable.scaling, activeTable.bytesPerCell)),
      );
    },
    [activeTable],
  );

  const applyOp = useCallback(
    (fn: (m: Matrix, sel: Selection) => Matrix) => {
      if (!matrix) return;
      commit(withQuantize(fn(matrix, selection)));
    },
    [matrix, selection, commit, withQuantize],
  );

  const doSet = useCallback(() => {
    const v = Number(setValueInput);
    if (!Number.isFinite(v)) return;
    applyOp((m, sel) => setCells(m, sel, v));
  }, [applyOp, setValueInput]);

  const doAdjust = useCallback(
    (sign: number) => {
      const step = Number(adjustStep);
      if (!Number.isFinite(step)) return;
      applyOp((m, sel) => adjustCells(m, sel, sign * step));
    },
    [applyOp, adjustStep],
  );

  const doScale = useCallback(() => {
    const pct = Number(scalePct);
    if (!Number.isFinite(pct)) return;
    applyOp((m, sel) => scaleCells(m, sel, pct));
  }, [applyOp, scalePct]);

  const onCellMouseDown = useCallback((r: number, c: number, shift: boolean) => {
    selecting.current = true;
    if (shift && anchor.current) {
      setSelection({ r0: anchor.current.r, c0: anchor.current.c, r1: r, c1: c });
    } else {
      anchor.current = { r, c };
      setSelection({ r0: r, c0: c, r1: r, c1: c });
    }
  }, []);

  const onCellMouseEnter = useCallback((r: number, c: number) => {
    if (selecting.current && anchor.current) {
      setSelection({ r0: anchor.current.r, c0: anchor.current.c, r1: r, c1: c });
    }
  }, []);

  useEffect(() => {
    const up = () => {
      selecting.current = false;
    };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
  }, []);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!matrix || !activeTable) return;
      const n = normalizeSelection(selection);
      const move = (dr: number, dc: number) => {
        e.preventDefault();
        const r = Math.max(0, Math.min(activeTable.rows - 1, n.r0 + dr));
        const c = Math.max(0, Math.min(activeTable.cols - 1, n.c0 + dc));
        anchor.current = { r, c };
        setSelection({ r0: r, c0: c, r1: r, c1: c });
      };
      switch (e.key) {
        case "ArrowUp":
          return move(-1, 0);
        case "ArrowDown":
          return move(1, 0);
        case "ArrowLeft":
          return move(0, -1);
        case "ArrowRight":
          return move(0, 1);
        case "+":
        case "=":
          e.preventDefault();
          return doAdjust(1);
        case "-":
        case "_":
          e.preventDefault();
          return doAdjust(-1);
      }
    },
    [matrix, activeTable, selection, doAdjust],
  );

  const onSave = useCallback(() => {
    if (!loaded) return;
    const bytes = loaded.bytes.slice();
    for (const t of loaded.definition.tables) {
      writeTable(bytes, t, matrices[t.id]);
    }
    const checksum = applyChecksum(bytes, loaded.definition.checksum);
    const blob = new Blob([bytes], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tuned-${loaded.fileName}`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Saved tuned-${loaded.fileName} - checksum 0x${checksum.toString(16).padStart(8, "0")}`);
  }, [loaded, matrices]);

  if (!loaded || !activeTable || !matrix) {
    return (
      <div className="empty-state" data-testid="map-empty">
        <p>Load a ROM to begin editing calibration tables.</p>
        <div className="row">
          <button className="primary" onClick={onLoadSample} data-testid="load-sample">
            Load sample ROM
          </button>
          <button onClick={() => fileRef.current?.click()}>Open .bin file…</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".bin"
          hidden
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
        {status && <p className="status">{status}</p>}
      </div>
    );
  }

  const norm = normalizeSelection(selection);
  const inSel = (r: number, c: number) =>
    r >= norm.r0 && r <= norm.r1 && c >= norm.c0 && c <= norm.c1;
  const selCount = selectionCells(selection).length;

  return (
    <div className="map-editor" data-testid="map-editor">
      <div className="toolbar">
        <div className="tabs table-tabs">
          {loaded.definition.tables.map((t) => (
            <button
              key={t.id}
              className={t.id === activeId ? "tab active" : "tab"}
              onClick={() => {
                setActiveId(t.id);
                setPast([]);
                setFuture([]);
                setSelection({ r0: 0, c0: 0, r1: 0, c1: 0 });
              }}
              data-testid={`table-tab-${t.id}`}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="toolbar ops" role="group" aria-label="Edit operations">
        <label>
          Set
          <input
            type="number"
            value={setValueInput}
            onChange={(e) => setSetValueInput(e.target.value)}
            data-testid="set-input"
            step="any"
          />
        </label>
        <button onClick={doSet} data-testid="set-apply">
          Apply
        </button>
        <span className="sep" />
        <label>
          Step
          <input
            type="number"
            value={adjustStep}
            onChange={(e) => setAdjustStep(e.target.value)}
            data-testid="step-input"
            step="any"
          />
        </label>
        <button onClick={() => doAdjust(1)} data-testid="adjust-plus">
          +
        </button>
        <button onClick={() => doAdjust(-1)} data-testid="adjust-minus">
          −
        </button>
        <span className="sep" />
        <label>
          Scale %
          <input
            type="number"
            value={scalePct}
            onChange={(e) => setScalePct(e.target.value)}
            data-testid="scale-input"
            step="any"
          />
        </label>
        <button onClick={doScale} data-testid="scale-apply">
          Scale
        </button>
        <span className="sep" />
        <button onClick={() => applyOp(interpolateHorizontal)} data-testid="interp-h">
          Interp →
        </button>
        <button onClick={() => applyOp(interpolateVertical)} data-testid="interp-v">
          Interp ↓
        </button>
        <button onClick={() => applyOp(interpolate2D)} data-testid="interp-2d">
          Interp ▦
        </button>
        <span className="sep" />
        <button onClick={undo} disabled={past.length === 0} data-testid="undo">
          Undo
        </button>
        <button onClick={redo} disabled={future.length === 0} data-testid="redo">
          Redo
        </button>
        <span className="spacer" />
        <button className="primary" onClick={onSave} data-testid="save-rom">
          Save ROM
        </button>
      </div>

      <div className="table-meta">
        <span>
          {activeTable.name} — {activeTable.unit}
        </span>
        <span>
          Selected: {selCount} cell{selCount === 1 ? "" : "s"}
        </span>
        <span>
          Range: {formatValue(extent.min, activeTable.scaling.decimals)} –{" "}
          {formatValue(extent.max, activeTable.scaling.decimals)} {activeTable.unit}
        </span>
      </div>

      <div
        className="table-scroll"
        tabIndex={0}
        onKeyDown={onKeyDown}
        data-testid="table-grid"
        role="grid"
      >
        <table className="map-table">
          <thead>
            <tr>
              <th className="corner">
                {activeTable.yAxis.unit}\{activeTable.xAxis.unit}
              </th>
              {activeTable.xAxis.values.map((x, c) => (
                <th key={c} className="axis-x">
                  {formatAxis(x)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, r) => (
              <tr key={r}>
                <th className="axis-y">{formatAxis(activeTable.yAxis.values[r])}</th>
                {row.map((v, c) => {
                  const t = (v - extent.min) / (extent.max - extent.min);
                  return (
                    <td
                      key={c}
                      className={inSel(r, c) ? "cell selected" : "cell"}
                      style={{ backgroundColor: heatColor(t) }}
                      onMouseDown={(e) => onCellMouseDown(r, c, e.shiftKey)}
                      onMouseEnter={() => onCellMouseEnter(r, c)}
                      data-testid={`cell-${r}-${c}`}
                      data-value={v}
                    >
                      {formatValue(v, activeTable.scaling.decimals)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {status && (
        <p className="status" data-testid="map-status">
          {status}
        </p>
      )}
    </div>
  );
}
