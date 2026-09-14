# open-ecu-tuner

Modern, cross-platform open-source ECU map editor and logger for Mitsubishi and Subaru platforms.

Open ECU Tuner is a browser-based application for viewing and editing ECU
calibration tables (fuel, ignition timing, boost) and for streaming and
recording live engine data. It ships with a built-in simulated ECU data source
so the full workflow can be exercised without any vehicle connected; the same
`DataSource` interface can later back a real serial / OBD-II connection.

## Features

- **Map editor** — load a ROM, browse fuel/timing/boost tables on RPM × Load
  axes with heatmap coloring, select cells or ranges, and edit with set / adjust
  / scale / horizontal / vertical / 2D interpolation, plus undo & redo.
- **Checksum-aware saving** — edits are written back to the ROM bytes with the
  correct inverse scaling, the 32-bit checksum is recomputed, and the tuned
  binary can be downloaded.
- **Data logger** — connect to the simulated ECU, watch live gauges and a
  real-time multi-channel chart, then export the recorded session to CSV.

## Getting started

Requires Node.js 20+.

```bash
npm ci        # install dependencies
npm run dev   # start the dev server on http://localhost:5173
```

## Development

| Command            | Description                          |
| ------------------ | ------------------------------------ |
| `npm run dev`      | Start the Vite dev server            |
| `npm run build`    | Type-check and build for production   |
| `npm run preview`  | Preview the production build          |
| `npm run lint`     | Run ESLint                           |
| `npm run typecheck`| Run the TypeScript type checker      |
| `npm test`         | Run the unit/component test suite    |

## Project layout

```
src/
  core/          # framework-agnostic ECU logic (fully unit tested)
    rom.ts       # scaling, table read/write, checksum
    edit.ts      # immutable table edit operations
    definitions.ts  # sample ROM + calibration definitions
    logger.ts    # simulated ECU data source & engine model
    csv.ts       # log import/export
  components/    # React UI (map editor, logger, gauges, chart)
```

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
