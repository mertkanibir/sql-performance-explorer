import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  GitBranch,
  Database,
  ArrowRight,
  TriangleAlert,
  Search,
  X,
} from "lucide-react";
import { estimateError, formatNumber, metric } from "../lib/plan";
import type { ParsedPlan, PlanNode } from "../lib/plan";
interface Props {
  plan: ParsedPlan;
  selectedId: string;
  onSelect: (id: string) => void;
}
export function PlanTree({ plan, selectedId, onSelect }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const matching = new Set(
    plan.nodes
      .filter(
        (node) =>
          search &&
          [node.type, node.relation, node.index, node.id]
            .join(" ")
            .toLowerCase()
            .includes(search),
      )
      .map((node) => node.id),
  );
  // Keep each match's ancestors visible so a filtered result retains execution context.
  const contextIds = new Set<string>();
  for (const id of matching) {
    const parts = id.split(".");
    for (let length = 1; length <= parts.length; length++)
      contextIds.add(parts.slice(0, length).join("."));
  }
  const visible: PlanNode[] = [];
  function visit(node: PlanNode) {
    if (!search || contextIds.has(node.id)) visible.push(node);
    if (search || !collapsed.has(node.id)) node.children.forEach(visit);
  }
  visit(plan.root);
  const hasRecordedTime = plan.nodes.some(
    (node) => node.cumulativeTime !== undefined,
  );
  const largestValue = Math.max(
    ...plan.nodes.map((node) =>
      hasRecordedTime ? (node.cumulativeTime ?? 0) : node.totalCost,
    ),
  );
  const toggle = (id: string) =>
    setCollapsed((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <section className="panel tree-panel" aria-labelledby="tree-heading">
      <div className="panel-heading">
        <div className="panel-title">
          <GitBranch size={18} />
          <h2 id="tree-heading">Execution tree</h2>
        </div>
        <div className="tree-actions">
          <button
            className="text-button"
            disabled={Boolean(search)}
            onClick={() =>
              setCollapsed(
                new Set(
                  plan.nodes
                    .filter((node) => node.children.length)
                    .map((node) => node.id),
                ),
              )
            }
          >
            Collapse all
          </button>
          <button
            className="text-button"
            disabled={Boolean(search)}
            onClick={() => setCollapsed(new Set())}
          >
            Expand all <ChevronDown size={12} />
          </button>
        </div>
      </div>
      <div className="tree-toolbar">
        <label className="operation-search">
          <Search size={13} aria-hidden="true" />
          <span className="visually-hidden">Find an operation</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Operation, relation or node ID"
            type="search"
          />
        </label>
        {query ? (
          <button
            className="icon-button"
            aria-label="Clear operation search"
            onClick={() => setQuery("")}
          >
            <X size={13} />
          </button>
        ) : null}
        <span className="operation-count" aria-live="polite">
          {search ? `${matching.size} matched / ` : ""}
          {plan.nodes.length} nodes
        </span>
      </div>
      <div
        className="tree-table"
        tabIndex={0}
        role="region"
        aria-label="Query plan table"
      >
        <div className="tree-column-head">
          <span>OPERATION</span>
          <span>
            ROWS / LOOP <small>EST. → ACTUAL</small>
          </span>
          <span>
            {hasRecordedTime ? "INCLUSIVE WORK" : "ESTIMATED COST"}
            <small>{hasRecordedTime ? "TIME × LOOPS" : "PLANNER UNITS"}</small>
          </span>
        </div>
        <ul className="plan-nodes" aria-label="Execution plan operations">
          {visible.map((node) => {
            const expanded = Boolean(search) || !collapsed.has(node.id);
            const error = estimateError(node);
            const flagged =
              error && (error.factor === null || error.factor >= 10);
            const value = hasRecordedTime
              ? (node.cumulativeTime ?? 0)
              : node.totalCost;
            const width = largestValue > 0 ? (value / largestValue) * 100 : 0;
            return (
              <li
                key={node.id}
                className={`plan-row ${selectedId === node.id ? "selected" : ""} ${search && matching.has(node.id) ? "search-match" : ""}`}
              >
                <div
                  className="node-main"
                  style={{
                    paddingLeft: `${16 + Math.min(node.depth, 12) * 23}px`,
                  }}
                >
                  {node.children.length > 0 ? (
                    <button
                      className="collapse-button"
                      aria-label={`${expanded ? "Collapse" : "Expand"} ${node.type} node ${node.id}`}
                      aria-expanded={expanded}
                      disabled={Boolean(search)}
                      title={
                        search
                          ? "Clear operation search to change expanded branches"
                          : undefined
                      }
                      onClick={() => toggle(node.id)}
                    >
                      {!expanded ? (
                        <ChevronRight size={16} />
                      ) : (
                        <ChevronDown size={16} />
                      )}
                    </button>
                  ) : (
                    <span className="leaf-connector" />
                  )}
                  <button
                    className="node-select"
                    onClick={() => onSelect(node.id)}
                    aria-pressed={selectedId === node.id}
                    aria-label={`Inspect ${node.type} node ${node.id}`}
                  >
                    <span
                      className={`node-icon ${node.type.includes("Scan") ? "scan" : ""}`}
                    >
                      {node.type.includes("Scan") ? (
                        <Database size={15} />
                      ) : (
                        <GitBranch size={15} />
                      )}
                    </span>
                    <span className="node-name">
                      <strong>{node.type}</strong>
                      <small>
                        {node.relation ?? node.index ?? `Node ${node.id}`}
                      </small>
                    </span>
                    {flagged ? (
                      <TriangleAlert size={14} className="warning-icon" />
                    ) : null}
                  </button>
                </div>
                <div className="row-estimate">
                  <span>{formatNumber(node.estimatedRows)}</span>
                  <ArrowRight size={12} />
                  <strong>
                    {node.loops === 0
                      ? "Skipped"
                      : node.actualRows === undefined
                        ? "—"
                        : formatNumber(node.actualRows)}
                  </strong>
                </div>
                <div className="row-time">
                  <strong>
                    {hasRecordedTime
                      ? metric(node.cumulativeTime, " ms")
                      : `${formatNumber(node.totalCost)} cost`}
                  </strong>
                  <span className="mini-track">
                    <span style={{ width: `${Math.min(width, 100)}%` }} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        {search && matching.size === 0 ? (
          <p className="search-empty">
            No operations match “{query}”. Try an operation type, relation name
            or node ID.
          </p>
        ) : null}
      </div>
      <div className="tree-footnote">
        {hasRecordedTime
          ? "Bars compare inclusive node work. Timings overlap and must never be summed."
          : "Bars compare inclusive estimated node costs in planner units. Costs include descendants and must never be summed."}
      </div>
    </section>
  );
}
