import { Database, GitBranch, PanelRight } from "lucide-react";
import { estimateError, formatNumber, metric } from "../lib/plan";
import type { PlanNode } from "../lib/plan";
export function NodeDetails({ node }: { node: PlanNode }) {
  const error = estimateError(node);
  const conditions = [
    "Filter",
    "Index Cond",
    "Recheck Cond",
    "Hash Cond",
    "Merge Cond",
    "Join Filter",
    "Sort Key",
  ].filter((key) => node.raw[key] !== undefined);
  const buffers = [
    "Shared Hit Blocks",
    "Shared Read Blocks",
    "Temp Read Blocks",
    "Temp Written Blocks",
  ].filter((key) => node.raw[key] !== undefined);
  const measurement =
    node.loops === 0
      ? "Never executed"
      : node.actualRows === undefined
        ? "Estimates only"
        : error?.factor === null
          ? error.kind === "zero-estimate"
            ? "Zero estimated; rows returned"
            : "Zero actual rows"
          : `${formatNumber(error?.factor ?? 1)}× estimation difference`;
  return (
    <aside className="node-details" aria-labelledby="node-details-heading">
      <div className="panel-heading">
        <div className="panel-title">
          <PanelRight size={17} />
          <h2 id="node-details-heading">Node properties</h2>
        </div>
        <span className="node-id">{node.id}</span>
      </div>
      <div className="selected-operation">
        <span className="inspector-operation-badge">
          {node.type.includes("Scan") ? (
            <Database size={23} />
          ) : (
            <GitBranch size={23} />
          )}
        </span>
        <div>
          <h3>{node.type}</h3>
          <p>{node.relation ?? node.index ?? "Query operation"}</p>
        </div>
      </div>
      <dl className="property-table">
        <div>
          <dt>Time / loop</dt>
          <dd>{metric(node.actualTime, " ms")}</dd>
        </div>
        <div>
          <dt>Actual loops</dt>
          <dd>{metric(node.loops)}</dd>
        </div>
        <div>
          <dt>Inclusive work</dt>
          <dd>{metric(node.cumulativeTime, " ms")}</dd>
        </div>
        <div>
          <dt>Total output rows</dt>
          <dd>{metric(node.totalRows)}</dd>
        </div>
      </dl>
      <section className="property-section">
        <h4>Cardinality · rows per loop</h4>
        <dl className="property-table">
          <div>
            <dt>Estimated</dt>
            <dd>{formatNumber(node.estimatedRows)}</dd>
          </div>
          <div>
            <dt>Actual</dt>
            <dd>{metric(node.actualRows)}</dd>
          </div>
        </dl>
        <p
          className={
            error?.factor === null || (error?.factor ?? 1) >= 10
              ? "estimate-warning"
              : "estimate-label"
          }
        >
          {measurement}
        </p>
      </section>
      <details className="property-section property-disclosure">
        <summary>Planner cost</summary>
        <dl className="property-table">
          <div>
            <dt>Startup</dt>
            <dd>{formatNumber(node.startupCost)}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatNumber(node.totalCost)}</dd>
          </div>
        </dl>
      </details>
      {conditions.length > 0 ? (
        <section className="property-section conditions">
          <h4>Predicates and ordering</h4>
          {conditions.map((key) => (
            <div key={key}>
              <small>{key}</small>
              <pre>
                {Array.isArray(node.raw[key])
                  ? (node.raw[key] as unknown[]).join(", ")
                  : String(node.raw[key])}
              </pre>
            </div>
          ))}
        </section>
      ) : null}
      {buffers.length > 0 ? (
        <details className="property-section buffers property-disclosure">
          <summary>Buffers · inclusive counters</summary>
          <dl className="property-table">
            {buffers.map((key) => (
              <div key={key}>
                <dt>{key.replace(" Blocks", "")}</dt>
                <dd>{String(node.raw[key])}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      <p className="detail-note">
        Costs use planner units. Timings include child operations; row totals
        across loops are approximate.
      </p>
      <details className="raw-details">
        <summary>Raw node JSON</summary>
        <pre>
          {JSON.stringify(
            Object.fromEntries(
              Object.entries(node.raw).filter(([key]) => key !== "Plans"),
            ),
            null,
            2,
          )}
        </pre>
      </details>
    </aside>
  );
}
