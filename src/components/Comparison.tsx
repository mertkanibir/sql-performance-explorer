import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowLeftRight, ChevronRight, TriangleAlert } from "lucide-react";
import { comparePlans, formatNumber, metric } from "../lib/plan";
import type { Delta, ParsedPlan } from "../lib/plan";
import type { SavedAnalysis } from "../lib/storage";
import { Operator } from "./Operator";

export type Analysis = Pick<SavedAnalysis, "name" | "source" | "input">;
type Metric = "execution" | "cost" | "nodes";

interface Props {
  analysis: Analysis;
  comparison: Analysis;
  plan: ParsedPlan;
  compared: ParsedPlan;
  swap: () => void;
  options: Analysis[];
  choose: (next: Analysis) => void;
  inspect: (candidate: Analysis, nodeId: string) => void;
}

function Change({ value, suffix }: { value: Delta | null; suffix: string }) {
  if (!value) return <span>Unavailable</span>;
  const Direction = value.change > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={`delta ${value.change === 0 ? "" : value.change < 0 ? "lower" : "higher"}`}>
      {value.change !== 0 && <Direction size={15} />}
      {value.percent === null
        ? `${formatNumber(value.change)}${suffix} · zero baseline`
        : `${formatNumber(Math.abs(value.percent))}% ${value.change < 0 ? "lower" : value.change > 0 ? "higher" : "change"}`}
    </span>
  );
}

function CompactPlan({
  plan,
  name,
  inspect,
}: {
  plan: ParsedPlan;
  name: string;
  inspect: (id: string) => void;
}) {
  return (
    <section className="panel compact-plan">
      <div className="panel-heading">
        <h3>{name}</h3>
        <span>{plan.nodes.length} operations</span>
      </div>
      <ol>
        {plan.nodes.map((node) => (
          <li key={node.id}>
            <button
              onClick={() => inspect(node.id)}
              title={"Inspect " + node.type + " in " + name}
              style={{ paddingLeft: `${18 + Math.min(node.depth, 5) * 12}px` }}
            >
              <Operator type={node.type} size={23} />
              <span className="compact-operation">
                <strong>{node.type}</strong>
                <small>{node.relation ?? node.index ?? `Node ${node.id}`}</small>
              </span>
              <span className="compact-time">
                {node.actualTime === undefined
                  ? `${formatNumber(node.totalCost)} cost`
                  : `${formatNumber(node.cumulativeTime!, 3)} ms`}
              </span>
              <ChevronRight size={15} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

const metrics = [
  { id: "execution", label: "Execution time", suffix: " ms" },
  { id: "cost", label: "Root estimated cost", suffix: " units" },
  { id: "nodes", label: "Operation count", suffix: "" },
] as const;

export function Comparison({
  analysis,
  comparison,
  plan,
  compared,
  swap,
  options,
  choose,
  inspect,
}: Props) {
  const differences = comparePlans(plan, compared);
  const [measure, setMeasure] = useState<Metric>("execution");
  const series = [
    {
      label: "Baseline",
      item: analysis,
      execution: plan.executionTime,
      cost: plan.root.totalCost,
      nodes: plan.nodes.length,
    },
    {
      label: "Comparison",
      item: comparison,
      execution: compared.executionTime,
      cost: compared.root.totalCost,
      nodes: compared.nodes.length,
    },
  ];
  const maximum = Math.max(...series.map((item) => item[measure] ?? 0));
  return (
    <div className="comparison-view">
      <section className="panel comparison-chart">
        <div className="panel-heading">
          <div className="mode-switch" role="group" aria-label="Compare by">
            {metrics.map(({ id, label }) => (
              <button key={id} aria-pressed={measure === id} onClick={() => setMeasure(id)}>
                {label}
              </button>
            ))}
          </div>
          <button className="secondary-button" onClick={swap}>
            <ArrowLeftRight size={16} /> Swap plans
          </button>
        </div>
        {series.map((seriesItem, index) => {
          const value = seriesItem[measure];
          return (
            <div className="series" key={seriesItem.label}>
              <div className="series-header">
                <div className="series-name">
                  <span>{seriesItem.label}</span>
                  <h2>{seriesItem.item.name}</h2>
                </div>
                <strong>
                  {value === undefined
                    ? "Not recorded"
                    : formatNumber(value, 3) + metrics.find(({ id }) => id === measure)!.suffix}
                </strong>
              </div>
              <div className="compare-track" data-order={index} aria-hidden>
                {value !== undefined && (
                  <span style={{ width: `${maximum ? (value / maximum) * 100 : 0}%` }} />
                )}
              </div>
              <p>{seriesItem.item.source}</p>
            </div>
          );
        })}
        <div className="comparison-selector">
          <label htmlFor="comparison-saved">Change comparison</label>
          <select
            id="comparison-saved"
            value=""
            onChange={(event) => choose(options[Number(event.target.value)])}
          >
            <option value="" disabled>
              Choose a capture…
            </option>
            {options.map((item, i) => (
              <option key={i} value={i}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      </section>
      {differences.outputRows && differences.outputRows.change !== 0 && (
        <p className="caution">
          <TriangleAlert size={17} /> Root output counts differ. Verify equivalent results before
          attributing the change to an optimization.
        </p>
      )}
      <div className="panel comparison-table-wrapper">
        <table className="comparison-table">
          <thead>
            <tr>
              <th>Measurement</th>
              <th>Baseline</th>
              <th>Comparison</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map(({ id, label, suffix }) => (
              <tr key={id}>
                <th scope="row">{label}</th>
                {series.map((row) => (
                  <td key={row.label}>
                    {id === "execution" && row.execution !== undefined
                      ? `${formatNumber(row.execution, 3)} ms`
                      : metric(row[id], suffix)}
                  </td>
                ))}
                <td>
                  <Change value={differences[id]} suffix={suffix} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="side-by-side">
        <CompactPlan plan={plan} name="Baseline operations" inspect={(id) => inspect(analysis, id)} />
        <CompactPlan
          plan={compared}
          name="Comparison operations"
          inspect={(id) => inspect(comparison, id)}
        />
      </div>
      <p className="comparison-caveat">
        Compare equivalent results under similar conditions. Planner costs use abstract units. Timing
        depends on hardware, data, cache and configuration. Nodes in different trees may perform
        different work.
      </p>
    </div>
  );
}
