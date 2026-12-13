import { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ArrowRight,
  TriangleAlert,
  Search,
  X,
  FoldHorizontal,
  UnfoldHorizontal,
  Network,
  ListTree,
  CircleAlert,
  Info,
} from "lucide-react";
import { analyzePlan, formatNumber, metric } from "../lib/plan";
import type { ParsedPlan, PlanNode } from "../lib/plan";
import { Operator } from "./Operator";
import { Fold } from "./Operation";
import type { Operation } from "./Operation";
import { PlanMap } from "./PlanMap";

interface Props {
  plan: ParsedPlan;
  selectedId: string;
  onSelect: (id: string) => void;
}
type Measure = "time" | "cost" | "rows";
export function PlanTree({ plan, selectedId, onSelect }: Props) {
  const insights = useMemo(() => analyzePlan(plan), [plan]);
  const warnings = new Set(insights.filter((i) => i.kind === "warning").map((i) => i.nodeId));
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(plan.nodes.length <= 40);
  const hasRecordedTime = plan.nodes.some((node) => node.cumulativeTime !== undefined);
  const [measure, setMeasure] = useState<Measure>(hasRecordedTime ? "time" : "cost");
  const searchRef = useRef<HTMLInputElement>(null);
  const search = query.trim().toLowerCase();
  const matching = useMemo(
    () =>
      new Set(
        plan.nodes
          .filter(
            (node) =>
              search &&
              [node.type, node.relation, node.index, node.id].join(" ").toLowerCase().includes(search),
          )
          .map((node) => node.id),
      ),
    [plan, search],
  );

  const visible = useMemo(() => {
    const result: PlanNode[] = [];
    // Include ancestors without changing collapse state during search.
    function visit(node: PlanNode) {
      const start = result.length;
      result.push(node);
      if (search || !collapsed.has(node.id)) node.children.forEach(visit);
      if (search && !matching.has(node.id) && result.length === start + 1) {
        result.pop();
      }
    }
    visit(plan.root);
    return result;
  }, [plan, collapsed, matching, search]);

  const toggle = (id: string) =>
    setCollapsed((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const reveal = (id: string) => {
    if (!visible.some((node) => node.id === id)) setQuery("");
    setCollapsed((old) => new Set([...old].filter((ancestor) => !id.startsWith(ancestor + "."))));
    onSelect(id);
    if (window.matchMedia("(min-width: 1051px)").matches) {
      requestAnimationFrame(() => {
        const operation = document.getElementById("operation-" + id);
        operation?.focus({ preventScroll: true });
        operation?.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
    }
  };
  const valueOf = (node: PlanNode) =>
    measure === "time"
      ? node.cumulativeTime
      : measure === "cost"
        ? node.totalCost
        : plan.analyzed
          ? node.actualRows
          : node.estimatedRows;
  const largest = Math.max(...plan.nodes.map((node) => valueOf(node) ?? 0));
  const operations: Operation[] = visible.map((node) => {
    const value = valueOf(node);
    return {
      node,
      value:
        measure === "time"
          ? value === undefined
            ? "Not recorded"
            : `${formatNumber(value, 3)} ms`
          : measure === "cost"
            ? metric(value, " cost")
            : node.loops === 0
              ? "Skipped"
              : metric(value, " rows"),
      ratio: largest > 0 && value !== undefined ? value / largest : 0,
      selected: node.id === selectedId,
      warning: warnings.has(node.id),
      matched: matching.has(node.id),
      inspect: () => onSelect(node.id),
      fold: node.children.length
        ? {
            expanded: Boolean(search) || !collapsed.has(node.id),
            disabled: Boolean(search),
            toggle: () => toggle(node.id),
          }
        : null,
    };
  });
  const column =
    measure === "cost"
      ? ["ESTIMATED COST", "PLANNER UNITS"]
      : measure === "time"
        ? ["INCLUSIVE WORK", "TIME × LOOPS"]
        : ["ROWS / LOOP", plan.analyzed ? "ACTUAL" : "ESTIMATED"];
  const canFold = !search && !!plan.root.children.length;
  return (
    <>
      <section className="panel tree-panel" aria-labelledby="tree-heading">
        <div className="panel-heading">
          <div className="panel-title">
            <h2 id="tree-heading" tabIndex={-1}>
              Execution plan
            </h2>
            <span className="operation-count" aria-live="polite">
              {search
                ? `${matching.size} matched / `
                : visible.length < plan.nodes.length
                  ? `${visible.length} / `
                  : ""}
              {plan.nodes.length} {plan.nodes.length === 1 ? "node" : "nodes"}
            </span>
          </div>
          <div className="mode-switch" role="group" aria-label="Plan view">
            <button aria-label="Map" aria-pressed={map} onClick={() => setMap(true)}>
              <Network size={16} />
              <span>Map</span>
            </button>
            <button aria-label="Table" aria-pressed={!map} onClick={() => setMap(false)}>
              <ListTree size={16} />
              <span>Table</span>
            </button>
          </div>
        </div>
        <div className="tree-toolbar">
          <div className="operation-search">
            <Search size={15} aria-hidden />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find operation"
              aria-label="Find an operation"
              type="search"
            />
            {query && (
              <button
                className="icon-button"
                aria-label="Clear operation search"
                onClick={() => {
                  setQuery("");
                  searchRef.current?.focus();
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="fold-controls">
            <button
              className="icon-button"
              title="Collapse all"
              aria-label="Collapse all"
              disabled={!canFold}
              onClick={() =>
                setCollapsed(
                  new Set(plan.nodes.filter((node) => node.children.length).map((node) => node.id)),
                )
              }
            >
              <FoldHorizontal size={17} />
            </button>
            <button
              className="icon-button"
              title="Expand all"
              aria-label="Expand all"
              disabled={!canFold}
              onClick={() => setCollapsed(new Set())}
            >
              <UnfoldHorizontal size={17} />
            </button>
          </div>
          <label className="metric-control">
            <span>Measure</span>
            <select
              aria-label="Operation measure"
              value={measure}
              onChange={(event) => setMeasure(event.target.value as Measure)}
            >
              {hasRecordedTime && <option value="time">Time × loops</option>}
              <option value="cost">Cost</option>
              <option value="rows">Rows / loop</option>
            </select>
            <ChevronDown size={15} aria-hidden />
          </label>
        </div>
        {visible.length === 0 ? (
          <p className="search-empty">
            No operations match “{query}”. Try an operation type, relation name or node ID.
          </p>
        ) : map ? (
          <PlanMap operations={operations} visible={visible} selectedId={selectedId} />
        ) : (
          <div className="tree-table" tabIndex={0} role="region" aria-label="Query plan table">
            <div className="tree-column-head">
              <span>OPERATION</span>
              <span>
                ROWS / LOOP <small>EST. → ACTUAL</small>
              </span>
              <span>
                {column[0]} <small>{column[1]}</small>
              </span>
            </div>
            <ul className="plan-nodes" aria-label="Execution plan operations">
              {operations.map((operation) => {
                const { node, selected, warning, matched, fold, inspect, value, ratio } = operation;
                return (
                  <li
                    key={node.id}
                    className={`plan-row ${selected ? "selected" : ""} ${matched ? "search-match" : ""} ${warning ? "flagged" : ""}`}
                  >
                    <div
                      className="node-main"
                      style={{ paddingLeft: `min(${8 + Math.min(node.depth, 6) * 14}px, 12cqw)` }}
                    >
                      {fold ? <Fold operation={operation} /> : <span className="leaf-connector" />}
                      <button
                        id={"operation-" + node.id}
                        className="node-select"
                        onClick={inspect}
                        aria-pressed={selected}
                      >
                        <span className="visually-hidden">Inspect </span>
                        <Operator type={node.type} size={22} />
                        <span className="node-name">
                          <strong>{node.type}</strong>
                          <small>{node.relation ?? node.index ?? `Node ${node.id}`}</small>
                          {(node.relation || node.index) && (
                            <span className="visually-hidden"> Node {node.id}</span>
                          )}
                        </span>
                        {warning && <TriangleAlert size={15} className="warning-icon" />}
                      </button>
                    </div>
                    <div className="row-estimate">
                      <span>{formatNumber(node.estimatedRows)}</span>
                      <ArrowRight size={13} />
                      <strong>
                        {node.loops === 0
                          ? "Skipped"
                          : node.actualRows === undefined
                            ? "—"
                            : formatNumber(node.actualRows)}
                      </strong>
                    </div>
                    <div className="row-time">
                      <strong>{value}</strong>
                      <span className="mini-track">
                        <span style={{ width: `${ratio * 100}%` }} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="tree-footnote">
          <CircleAlert size={15} aria-hidden />
          <span>
            {map ? "Rings" : "Bars"} compare{" "}
            {measure === "time"
              ? "inclusive node work. Timings overlap and must never be summed."
              : measure === "cost"
                ? "inclusive estimated node costs in planner units. Costs include descendants and must never be summed."
                : `${plan.analyzed ? "actual" : "estimated"} rows per loop against the largest operation.`}
          </span>
        </div>
      </section>
      <section className="signals-panel" aria-labelledby="signals-title">
        <div className="panel-title">
          <h2 id="signals-title">Review signals</h2>
          <span>{insights.length}</span>
        </div>
        <div className="signals-list" data-large={insights.length > 50}>
          {insights.length ? (
            insights.map((insight, i) => (
              <button
                className={`insight ${insight.kind}`}
                key={`${insight.nodeId}-${i}`}
                onClick={() => reveal(insight.nodeId)}
              >
                <span className="insight-symbol">
                  {insight.kind === "warning" ? <TriangleAlert size={19} /> : <Info size={19} />}
                </span>
                <span>
                  <strong>
                    {insight.title} <small>Node {insight.nodeId}</small>
                  </strong>
                  <span>{insight.message}</span>
                </span>
                <ArrowRight size={17} />
              </button>
            ))
          ) : (
            <p className="no-signals">
              No configured signals triggered. Compare repeated runs and review the operations before
              drawing conclusions.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
