import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MapEditor } from "./MapEditor";

function loadSample() {
  render(<MapEditor />);
  fireEvent.click(screen.getByTestId("load-sample"));
}

describe("<MapEditor />", () => {
  it("shows an empty state until a ROM is loaded", () => {
    render(<MapEditor />);
    expect(screen.getByTestId("map-empty")).toBeInTheDocument();
  });

  it("loads the sample ROM and renders a calibration grid", () => {
    loadSample();
    expect(screen.getByTestId("map-editor")).toBeInTheDocument();
    expect(screen.getByTestId("cell-0-0")).toBeInTheDocument();
    expect(screen.getByTestId("table-tab-timing_hi")).toBeInTheDocument();
  });

  it("sets a selected cell to an absolute value", () => {
    loadSample();
    fireEvent.mouseDown(screen.getByTestId("cell-2-3"));
    fireEvent.change(screen.getByTestId("set-input"), { target: { value: "2.5" } });
    fireEvent.click(screen.getByTestId("set-apply"));
    expect(screen.getByTestId("cell-2-3")).toHaveTextContent("2.50");
  });

  it("supports undo after an edit", () => {
    loadSample();
    const before = screen.getByTestId("cell-1-1").getAttribute("data-value");
    fireEvent.mouseDown(screen.getByTestId("cell-1-1"));
    fireEvent.change(screen.getByTestId("set-input"), { target: { value: "3.1" } });
    fireEvent.click(screen.getByTestId("set-apply"));
    expect(screen.getByTestId("cell-1-1")).toHaveTextContent("3.10");
    fireEvent.click(screen.getByTestId("undo"));
    expect(screen.getByTestId("cell-1-1").getAttribute("data-value")).toBe(before);
  });

  it("scales a range of cells across a drag selection", () => {
    loadSample();
    const target = screen.getByTestId("cell-4-4");
    const original = Number(target.getAttribute("data-value"));
    fireEvent.mouseDown(screen.getByTestId("cell-4-4"));
    fireEvent.mouseEnter(screen.getByTestId("cell-5-5"));
    fireEvent.mouseUp(window);
    fireEvent.change(screen.getByTestId("scale-input"), { target: { value: "10" } });
    fireEvent.click(screen.getByTestId("scale-apply"));
    const scaled = Number(screen.getByTestId("cell-4-4").getAttribute("data-value"));
    expect(scaled).toBeGreaterThan(original);
  });
});
