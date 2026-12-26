<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/planscope-dark.svg" />
    <img src="public/planscope-logo.svg" width="260" alt="PlanScope" />
  </picture>
</p>

<p align="center">Turn PostgreSQL EXPLAIN JSON into an interactive map. Inspect a scan, follow a join and compare query plans in your browser.</p>

<p align="center">
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp; <a href="#15-second-demo">15-second demo</a> &nbsp; · &nbsp; <a href="docs/motion-demo.webm">Walkthrough</a> &nbsp; · &nbsp; <a href="#a-real-demo">Explore the samples</a> &nbsp; · &nbsp; <a href="#reproduce-the-experiment">Reproduce the experiment</a>
</p>

## 15-second demo

Compare the same PostgreSQL lookup before and after adding an index. In this sample, execution time drops from 21.659 ms to 0.313 ms.

https://github.com/user-attachments/assets/94949e64-32a0-44b6-86b3-25ef83f25e2c

<p align="center">
  <a href="docs/preview.png"><img src="docs/preview.png" width="960" alt="PlanScope mapping a regional revenue hash join on desktop and an orders lookup on a phone" /></a>
</p>

**Why scan 200,000 orders to return 20?** Select **Seq Scan** in the [original plan](docs/screenshot.png) to see where PostgreSQL discarded 199,980 rows. Open [the indexed plan](docs/indexed-plan.png) to see how the access path changed. Both recordings work without a database connection.

<details>
<summary>See the indexed lookup and mobile workbench</summary>

<p align="center">
  <a href="docs/indexed-plan.png"><img src="docs/indexed-plan.png" width="960" alt="Bitmap index scan and heap scan feeding the sort and limit after indexing" /></a>
</p>

<p align="center">
  <a href="docs/mobile.png"><img src="docs/mobile.png" width="390" alt="Execution map and selected operation on mobile" /></a>
</p>

</details>

## What it does

- Paste, drop or upload PostgreSQL JSON and get actionable parse errors.
- Follow the **Map** from inputs to output. Choose inclusive work, estimated cost or rows per loop. Each ring scales to the largest reading across the whole plan.
- Pan, zoom or fit the map. Use the arrow keys to move between operators and Enter to inspect one. Switch to **Table** for aligned measurements.
- Search operations by type, relation, index, or node ID while preserving each match’s ancestor context. Expand or collapse the full tree.
- Inspect any operation’s predicates, costs, rows, loops, buffers, and original JSON. Cost and buffer groups expand when needed.
- Compare estimated and actual **rows per loop**, including zero-row and never-executed operations.
- Inspect deterministic signals for large cardinality differences, selective sequential scans, disk sorts, repeated operations, and parallel work.
- Compare execution times, root costs, node counts and tree shapes. Open an operation from either comparison tree to inspect its plan.
- Save up to 20 analyses in browser-local storage, reload them, delete them or undo a deletion.
- Export a Markdown report with provenance, node measurements, signals, comparisons, and interpretation limits.
- Work with ordinary `EXPLAIN`, `EXPLAIN ANALYZE`, and `ANALYZE` with `TIMING OFF`.
- Open **SQL** on a sample to inspect or copy the exact statement. Narrow layouts support screens down to 320 px and honor reduced motion.

## Run locally

Requires Node.js 24 or newer.

```bash
npm ci
npm run dev
```

Open [the local app](http://127.0.0.1:5173). The dev server binds to localhost. No environment variables or database setup are needed to use the included plans.

```bash
npm run build        # Type-check and produce dist/
npm run preview      # Serve the production build locally
```

## A real demo

The default example is an orders lookup over **200,000 deterministic rows**. Before indexing, PostgreSQL scans all orders and discards 199,980 rows. A composite index changes the plan to a bitmap index/heap scan. The planner retains a small in-memory sort; PlanScope displays that actual behavior.

The checked-in plans were captured on PostgreSQL **18.6**, compiled to WebAssembly through **PGlite 0.5.9**. Their execution times are **21.659 ms before** and **0.313 ms after**. These are single local observations, not a production benchmark or a promised speedup. Hardware, engine, data, cache state, and configuration all affect timing.

1. Open the baseline and select **Seq Scan**. Notice the filter and **199,980 rows discarded** signal.
2. Select **Sort** to see ordering, inclusive timing, and raw node properties.
3. Open **Compare plans**. The default comparison contains the indexed capture. Inspect the added bitmap index scan and the execution delta.
4. Open **Regional join** to follow orders and customers into a hash join. Change the measure to **Rows / loop** to see 160,000 paid orders become four regional totals.
5. Select **Estimates only** to see how missing measurements are represented rather than invented. This example is derived from the baseline by removing observed measurements.
6. Import your own output, save it, reload the page, and export the report.

![Before and after comparison](docs/comparison.png)

<details>
<summary>Inspect the regional join sample</summary>

![A hash join between the orders and customers scans](docs/regional-join.png)

This sample joins 200,000 orders to 10,000 customers and groups the paid orders by region. The [capture metadata](demo/regionSource.json) includes the exact SQL, engine and execution time.

</details>

### Reproduce the experiment

A real PostgreSQL server is optional. The bundled script runs the same SQL in an in-memory PGlite database and verifies that the index preserves all 20 returned rows:

```bash
npm run experiment
```

It writes fresh before, after and regional join plans plus their provenance to **`demo/generated/`**, leaving the checked-in captures intact. It also verifies that the regional totals account for all 160,000 paid orders. Import the generated plans to inspect your own run. The script runs PGlite only in the development environment.

For a PostgreSQL server, use an empty disposable database:

```bash
psql "$DATABASE_URL" -f demo/setup.sql
```

Copy only each JSON array from the output into PlanScope. `setup.sql` creates a sample table, inserts data, captures the baseline, adds the index, captures the indexed plan, then adds the customer table and captures the regional join. It is intended for an empty test database and is not idempotent. Full capture metadata is in [demo/provenance.json](demo/provenance.json).

For your own read-only query:

```sql
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT ...;
```

`ANALYZE` executes the SQL in your database. PlanScope itself only reads JSON. Use `EXPLAIN (FORMAT JSON)` if you want planner estimates without execution.

## Architecture

```mermaid
flowchart LR
    Capture[PostgreSQL EXPLAIN JSON] --> Import[Paste or file upload]
    Import --> Parser[Validated parser]
    Parser --> Tree[Typed plan tree]
    Tree --> Metrics[Loop-aware metrics]
    Metrics --> Explorer[Explorer and node inspector]
    Metrics --> Signals[Deterministic review signals]
    Metrics --> Comparison[Statement comparison]
    Parser --> Library[Versioned localStorage library]
    Library --> Parser
    Metrics --> Report[Markdown report download]
```

The application has one input boundary: `parsePlan` validates JSON before it becomes app state. It accepts the standard single-element PostgreSQL array, the statement wrapper, or a bare node. Input is limited to 2 MB, 1,000 nodes, and 64 nesting levels. Required fields, numeric ranges, loop integers, and cumulative overflow are validated; unknown properties are preserved for inspection.

| Area         | Files                                    | Responsibility                                                       |
| ------------ | ---------------------------------------- | -------------------------------------------------------------------- |
| Plan model   | `src/lib/plan.ts`                        | Parsing, metrics, heuristics, comparison, report generation          |
| Map          | `src/lib/layout.ts`, `src/components/PlanMap.tsx` | Responsive tree layout, routed branches and interactive gauges |
| Persistence  | `src/lib/storage.ts`                     | Versioned local library, schema checks, quota handling               |
| UI           | `src/App.tsx`, `src/components/`         | Import, exploration, comparison, capture guide                       |
| Captures     | `demo/`                                  | Original PostgreSQL output, SQL, provenance, reproducible experiment |
| Verification | `src/lib/*.test.ts`, `tests/*.spec.ts` | Numeric/structural behavior and full browser flows                   |

The workbench layout, vector identity, color roles, and screenshot workflow are documented in [docs/DESIGN.md](docs/DESIGN.md).

### Decisions and tradeoffs

**Local processing.** Query plans may expose table names and predicates. Keeping processing in the browser avoids a server trust boundary and makes a demo usable immediately. The tradeoff is device-local history without accounts, collaboration, or synchronization. Saved inputs are plain text in localStorage; deleting an analysis removes its persisted copy.

**Deterministic signals.** Heuristics are small, inspectable functions with known thresholds, rather than generated diagnoses. A signal suggests what to investigate; it does not guarantee that an index or memory setting is the right fix.

**Statement-level comparisons.** A new index can radically change the tree. PlanScope compares statement summaries and displays both shapes without pretending every baseline node has an equivalent node in the new plan. It does not prove query equivalence; the bundled experiment separately verifies its results.

**Inclusive measurements.** PostgreSQL timings and costs include descendant work. Node actual times and rows are per-loop averages. PlanScope multiplies them by actual loops to show inclusive work and approximate aggregate output, while cardinality error compares per-loop rows. It deliberately avoids computed self time and a misleading “percentage of execution time.” Parallel workers can overlap, so node work is not wall-clock duration. Buffer counters are already accumulated and are never multiplied by loops or summed across the tree.

**Small dependency surface.** The UI uses React and Lucide icons, native dialogs/downloads, and ordinary CSS. Fontsource bundles [Space Grotesk](docs/SPACE-GROTESK-LICENSE.txt), [Inter](docs/INTER-LICENSE.txt) and [IBM Plex Mono](docs/IBM-PLEX-MONO-LICENSE.txt) locally. Each link opens its OFL license. PGlite is used only for the reproducible developer experiment. No database engine is included in the production client bundle.

## Verification

<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-149ECA?style=plastic&logo=react&logoColor=white" alt="React" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=plastic&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-646CFF?style=plastic&logo=vite&logoColor=white" alt="Vite" /></a>
</p>

<p align="center">
  <a href="https://www.postgresql.org/docs/current/using-explain.html"><img src="https://img.shields.io/badge/PostgreSQL%20EXPLAIN-4169E1?style=plastic&logo=postgresql&logoColor=white" alt="PostgreSQL EXPLAIN" /></a>
  <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-5C7C2F?style=plastic&logo=vitest&logoColor=white" alt="Vitest" /></a>
  <a href="https://playwright.dev/"><img src="https://img.shields.io/badge/Playwright-2EAD33?style=plastic&logoColor=white" alt="Playwright" /></a>
</p>

```bash
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
npm run experiment
```

Verified locally on Node.js 24.22.3:

- **39 unit tests** cover tree layout, parsing, loop-aware metrics, zero rows, missing timings, numeric limits, review signals, comparisons, report content and storage recovery.
- **16 Chromium browser stories** cover map and table selection, keyboard navigation, zoom, fit, measures, branching, search, collapse, local saving and undo, drag and file import, validation, report downloads, comparison drill-down, estimated plans, zero-time operations, reduced motion, dialog focus and responsive layout from 320 to 1440 px.
- **Production build**: strict TypeScript check and Vite build.
- **Reproducible database experiment**: original and indexed SQL return identical rows.
- **Browser observation**: no uncaught page errors, no external network requests during the verified flows, and a 390 px mobile page with no document overflow.

The GitHub Actions workflow runs clean installs, the unit suite, build, actual database experiment, and Chromium stories on Node 24. Failed browser traces are uploaded as artifacts. Screenshots in `docs/` were refreshed from the working local app after fonts loaded. A [short interaction recording](docs/motion-demo.webm) shows node selection, comparison, the regional join, changing measures, capture instructions and the import dialog.


## Limits

PlanScope supports PostgreSQL JSON for one statement at a time. It does not accept text, YAML, MySQL, or other engines. Worker details and engine-specific fields remain available in raw node JSON; the analyzer does not deeply model worker timelines, JIT, trigger timings, or every PostgreSQL operator.

Planner costs are arbitrary planner units, not milliseconds. Estimated rows generally assume full completion, so a `LIMIT` or another early-stopping parent can make the estimate comparison look worse. PostgreSQL rounds per-loop averages, making aggregate row counts approximate. A plan can have observed rows without node timing (`TIMING OFF`), or without statement timing; those measurements remain absent in the UI and report.

No heuristic triggering does not prove a query is optimal. A faster single run does not prove a production improvement. Repeat measurements on comparable data, configuration, and cache conditions; verify equivalent query results. Saving is limited by browser storage quotas, and analyses are not shared between devices or browser profiles.

## License

[MIT](LICENSE) · Mert Kanıbir
