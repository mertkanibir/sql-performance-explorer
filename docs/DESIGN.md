# PlanScope workbench

PlanScope is a query-plan inspection tool. The interface places the imported capture, measurements, execution tree, and selected operation together. The visual language uses small rectangular surfaces, rules, restrained color, and aligned numeric columns so the plan remains the subject.

## Identity

The mark is an execution tree: a single source branches into two operations. The inset on one operation distinguishes inspection from a generic list. It is drawn as SVG and remains readable as a favicon.

- `public/planscope-mark.svg`: square application mark and favicon.
- `public/planscope-logo.svg`: mark and wordmark for repository documentation.
- Forest green (`#174b3c`, `#215d46`): identity, primary action, selected operations.
- Pale green and neutral surfaces: library, code context, table divisions.
- Amber: review signals and SQL literals. Warnings also use an icon and explicit text.
- Inter: interface labels and prose. System monospace: SQL, identifiers, node paths, timings, and numeric measurements.

These assets are original vector artwork and use the repository's MIT license. The type remains locally bundled; no external image or font service is needed.

## Information layout

The header identifies the tool and its local workspace. The left rail contains the three views, bundled captures, and saved browser-local analyses. There is no simulated database connection or service health status.

The current capture shows provenance before measurements. Bundled examples include their SQL statement in a collapsible code section. Imported JSON does not invent a SQL statement: PostgreSQL plans need not contain the original query text.

The tree uses one consistent scale for inclusive work or estimated planner cost. It never substitutes planner cost for a recorded zero time. The selected row, node inspector, and review signals share the same node IDs. Tree timings are inclusive and cannot be summed.

Operation search matches type, relation, index, and path by case-insensitive substring. It shows matching operations together with their ancestors. Search temporarily reveals results inside collapsed branches; clearing it restores the prior collapse state. A result count and an explicit empty state make filtering visible. The inspector retains the selected operation while searching.

The inspector keeps execution and cardinality measurements visible. Planner cost, buffers, and raw JSON expand independently. The comparison view keeps statement measurements and both tree shapes visible without assuming equivalent nodes.

## Responsive behavior and interaction

Below 760 px, navigation becomes a compact horizontal row and the inspector follows the execution tree. Metrics use two columns; very narrow screens put units below values. SQL wraps on mobile. Wide comparison tables scroll inside their own container.

Buttons, native details controls, dialog dismissal, and focus indicators work with a keyboard. State changes do not move the analysis surface. The interface honors reduced-motion preferences.

## Verify and refresh evidence

From the repository root:

```bash
npm run test
npm run build
npm run test:e2e
npm run experiment
```

The browser suite refreshes these files from the actual app:

| File                     | Capture                                            |
| ------------------------ | -------------------------------------------------- |
| `docs/screenshot.png`    | Baseline execution tree and selected scan, 1440 px |
| `docs/comparison.png`    | Recorded baseline and indexed comparison, 1440 px  |
| `docs/mobile.png`        | Mobile execution workbench, 390 px                 |
| `docs/import-dialog.png` | JSON import dialog, 1280 px                        |
| `docs/motion-demo.webm`  | Short interaction walkthrough                      |

Fonts finish loading before screenshots. Each browser story starts with a fresh context, so evidence contains the bundled captures and no saved personal query plans. The mobile test also checks 320 px and 390 px metric widths; document overflow alone would not catch a unit clipped inside a panel.
