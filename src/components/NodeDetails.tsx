import { ArrowUp, ChevronDown } from "lucide-react";
import { estimateError, formatNumber, metric } from "../lib/plan";
import type { PlanNode } from "../lib/plan";
import { Operator } from "./Operator";

function milliseconds(value: number | undefined) {
  return value === undefined ? "Not recorded" : `${formatNumber(value, 3)} ms`;
}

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
    "Group Key",
  ].filter((key) => node.raw[key] !== undefined);
  const buffers = [
    "Shared Hit Blocks",
    "Shared Read Blocks",
    "Temp Read Blocks",
    "Temp Written Blocks",
  ].filter((key) => node.raw[key] !== undefined);
  const difference =
    node.actualRows !== undefined && node.estimatedRows
      ? (Math.abs(node.actualRows - node.estimatedRows) / node.estimatedRows) * 100
      : 0;
  const measurement =
    node.loops === 0
      ? "Never executed"
      : node.actualRows === undefined
        ? "Estimates only"
        : error?.factor === null
          ? error.kind === "zero-estimate"
            ? "Rows returned despite a zero estimate"
            : "Zero actual rows"
          : error?.kind === "accurate"
            ? "Matched the estimate"
            : `${difference < 0.01 ? "<0.01" : formatNumber(difference)}% ${error?.kind === "underestimate" ? "above" : "below"} estimate`;
  const maximum = Math.max(node.actualRows ?? 0, node.estimatedRows);
  const removal = node.raw["Rows Removed by Filter"];
  return (
    <aside className="panel node-details" aria-labelledby="node-details-heading">
      <div className="panel-heading">
        <h2 id="node-details-heading" tabIndex={-1}>
          Node properties
        </h2>
        <span className="node-id" title={node.id}>
          {node.id}
        </span>
        <a className="back-link" href="#tree-heading">
          <ArrowUp size={14} /> Plan
        </a>
      </div>
      <div className="selected-operation">
        <span className="inspector-operation-badge">
          <Operator type={node.type} size={26} />
        </span>
        <div>
          <h3>{node.type}</h3>
          <p>{node.relation ?? node.index ?? "Query operation"}</p>
        </div>
      </div>
      <dl className="property-table primary-properties">
        <div>
          <dt>Time / loop</dt>
          <dd>{milliseconds(node.actualTime)}</dd>
        </div>
        <div>
          <dt>Actual loops</dt>
          <dd>{metric(node.loops)}</dd>
        </div>
        <div>
          <dt>Inclusive work</dt>
          <dd>{milliseconds(node.cumulativeTime)}</dd>
        </div>
        <div>
          <dt>Total output rows</dt>
          <dd>{metric(node.totalRows)}</dd>
        </div>
        {typeof removal === "number" && (
          <div>
            <dt>Filtered / loop</dt>
            <dd>{formatNumber(removal)}</dd>
          </div>
        )}
      </dl>
      <section className="property-section cardinality">
        <h4>Rows per loop</h4>
        <dl className="cardinality-bars">
          {[node.estimatedRows, node.actualRows].map((value, i) => (
            <div key={i}>
              <dt>{i === 0 ? "Estimated" : "Actual"}</dt>
              <dd>
                <span className="mini-track" aria-hidden>
                  <span style={{ width: `${maximum ? ((value ?? 0) / maximum) * 100 : 0}%` }} />
                </span>
                {value === undefined ? "—" : formatNumber(value)}
              </dd>
            </div>
          ))}
        </dl>
        <p
          className={
            error?.factor === null || (error?.factor ?? 1) >= 10 ? "estimate-warning" : "estimate-label"
          }
        >
          {measurement}
        </p>
      </section>
      {conditions.length > 0 && (
        <section className="property-section conditions">
          {conditions.map((key) => (
            <div key={key}>
              <h4>{key}</h4>
              <pre>
                {Array.isArray(node.raw[key])
                  ? (node.raw[key] as unknown[]).join(", ")
                  : String(node.raw[key])}
              </pre>
            </div>
          ))}
        </section>
      )}
      <details className="property-section property-disclosure">
        <summary>
          Planner cost <ChevronDown size={16} />
        </summary>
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
      {buffers.length > 0 && (
        <details className="property-section buffers property-disclosure">
          <summary>
            Buffers <ChevronDown size={16} />
          </summary>
          <dl className="property-table">
            {buffers.map((key) => (
              <div key={key}>
                <dt>{key.replace(" Blocks", "")}</dt>
                <dd>{String(node.raw[key])}</dd>
              </div>
            ))}
          </dl>
          <p className="detail-note">Inclusive block counters across loops</p>
        </details>
      )}
      <details className="property-section raw-details">
        <summary>
          Raw node JSON <ChevronDown size={16} />
        </summary>
        <pre>
          {JSON.stringify(
            Object.fromEntries(Object.entries(node.raw).filter(([key]) => key !== "Plans")),
            null,
            2,
          )}
        </pre>
      </details>
      <p className="detail-note">
        Costs use planner units. Timings include child operations. Row totals across loops are
        approximate.
      </p>
    </aside>
  );
}
