import { useState } from "react";
import { MapEditor } from "./components/MapEditor";
import { DataLogger } from "./components/DataLogger";

type Tab = "editor" | "logger";

export default function App() {
  const [tab, setTab] = useState<Tab>("editor");

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo" aria-hidden>
            ◈
          </span>
          <div>
            <h1>Open ECU Tuner</h1>
            <p>Cross-platform map editor &amp; logger — Mitsubishi / Subaru</p>
          </div>
        </div>
        <nav className="tabs">
          <button
            className={tab === "editor" ? "tab active" : "tab"}
            onClick={() => setTab("editor")}
            data-testid="tab-editor"
          >
            Map Editor
          </button>
          <button
            className={tab === "logger" ? "tab active" : "tab"}
            onClick={() => setTab("logger")}
            data-testid="tab-logger"
          >
            Data Logger
          </button>
        </nav>
      </header>

      <main className="app-main">
        {tab === "editor" ? <MapEditor /> : <DataLogger />}
      </main>

      <footer className="app-footer">
        <span>open-ecu-tuner · GPL-3.0</span>
        <span>Simulated ECU data source · no vehicle connected</span>
      </footer>
    </div>
  );
}
