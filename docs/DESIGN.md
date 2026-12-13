# PlanScope workbench

PlanScope is a local PostgreSQL query-plan inspector. Its execution map follows rows from scans toward the root. Selecting an operation opens the measured work, predicates and raw node data for that exact path.

## Identity

The reticle in the PlanScope mark and the graduated rings around each operation share one visual language. The bundled artwork and typography keep the workbench independent of external services.

- `public/planscope-mark.svg` is the square application icon and favicon.
- `public/planscope-logo.svg` pairs the icon with the repository wordmark.
- `public/field.svg` draws the line field in the navigation rail. It is decorative.
- `src/components/Operator.tsx` draws operation glyphs, the tick marks and the data-driven SVG arcs.
- Deep spruce (`#0d3831`) identifies the workspace. Lime (`#c9f98c`) marks the import action and active navigation. The canvas uses warm paper (`#f6f6f0`) and a dot grid. Orange (`#f07337`) marks operations with review warnings. Each warning also has an icon and text.
- Space Grotesk sets headings and summary measurements, Inter sets interface text, and IBM Plex Mono sets SQL, identifiers and node readings. The three font licenses are included in this directory.

## Reading the diagram

The filled center shows the selected operation. The arc compares the chosen measure to the maximum across the **whole** plan. Search and collapse keep that scale stable. Table bars use exactly the same values. A recorded zero stays zero, and absent measurements have an explicit label.

- **Time × loops** shows inclusive work in milliseconds. Parent and child timings overlap. Never add them.
- **Cost** shows the planner's inclusive estimate in cost units.
- **Rows / loop** shows observed rows when available, or estimates for a plan without actual measurements.

Connection lines indicate flow direction. Their width, number and animation speed encode no measurements. Straight runs use the full-size instruments. Branches use smaller instruments with orthogonal connectors. Shared trunks keep plans with many siblings legible. Larger plans open in the table above 40 nodes, with the map available on demand.

Search matches operation type, relation, index or node ID. Ancestors stay visible while filtering, and clearing the query restores the previous collapse state. Choosing a review signal reveals its branch and selects the matching node. The inspector compares per-loop row counts and exposes planner costs, inclusive buffers and raw JSON separately.

Comparison bars put both captures on one scale for execution time, root cost or operation count. An operation in either tree opens that plan in the inspector. The two trees may have different shapes. The comparison does not infer a one-to-one mapping.

## Responsive behavior and access

Short query paths fit horizontally on phones. Longer paths turn vertically, and branching plans retain separate lanes. Fit, zoom, native scrolling and drag-to-pan support larger maps. The table switches to stacked rows on narrow screens. The node inspector follows the map there and includes a link back to it.

Tab enters controls, arrow keys move between map operations, and Enter opens the selected reading. The native import dialog restores focus on dismissal. Reduced motion disables all transitions and animated connector marks. No network request is needed to import or analyze a capture.

## Verify and refresh evidence

Run `npm run check` after installing dependencies and Playwright Chromium. Set `PLAYWRIGHT_PORT` to use another local test port. Run `npm run experiment` to reproduce the PostgreSQL captures in the ignored `demo/generated/` directory.

| Browser artifact | What it shows |
| --- | --- |
| `docs/screenshot.png` | Baseline query with the sequential scan selected |
| `docs/regional-join.png` | A captured join with two input branches |
| `docs/comparison.png` | Baseline and indexed query comparison |
| `docs/mobile.png` | Phone layout at 390 px |
| `docs/import-dialog.png` | Local JSON import |
| `docs/motion-demo.webm` | Selection, comparison, join, measure switching, import and guide |

The browser suite refreshes the files using fresh contexts and local samples. Screenshot tests wait for fonts. Layout checks exercise 320, 390, 760, 1280 and 1440 px widths.
