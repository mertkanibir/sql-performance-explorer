import { useMemo, useState } from "react";
import {
  Bookmark,
  Braces,
  Check,
  ChevronDown,
  Code2,
  Database,
  Download,
  Rows3,
  Timer,
  Gauge,
  X,
} from "lucide-react";
import { PlanTree } from "./components/PlanTree";
import { NodeDetails } from "./components/NodeDetails";
import { ImportDialog } from "./components/ImportDialog";
import { Guide } from "./components/Guide";
import { Statement, statement } from "./components/Statement";
import { Comparison } from "./components/Comparison";
import type { Analysis } from "./components/Comparison";
import { Library } from "./components/Library";
import type { Sample, View } from "./components/Library";
import { formatNumber, markdownReport, parsePlan } from "./lib/plan";
import type { ParsedPlan } from "./lib/plan";
import { readSaved, writeSaved } from "./lib/storage";
import type { SavedAnalysis } from "./lib/storage";
import {
  baselineSample,
  optimizedSample,
  estimatedSample,
  capturedSource,
  regionSample,
  regionQuery,
} from "./data/samples";
import setupSql from "../demo/setup.sql?raw";

const samples: Record<Sample, Analysis> = {
  baseline: { name: "Orders lookup · baseline", input: baselineSample, source: capturedSource },
  indexed: { name: "Orders lookup · indexed", input: optimizedSample, source: capturedSource },
  regions: {
    name: "Regional revenue · join",
    input: regionSample,
    source: "PostgreSQL 18.6 / PGlite 0.5.9 · 200,000 orders · 10,000 customers · single local run",
  },
  estimates: {
    name: "Orders lookup · estimates only",
    input: estimatedSample,
    source: "Derived from the baseline capture with actual measurements removed",
  },
};

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
function summaryValue(value: number) {
  if (value > 1e15) return value.toExponential(2);
  return value >= 100_000 ? compact.format(value) : formatNumber(value, 3);
}

function Summary({ plan }: { plan: ParsedPlan }) {
  const stats = [
    { label: "Execution time", icon: Timer, value: plan.executionTime, unit: "ms" },
    { label: "Planning time", icon: Braces, value: plan.planningTime, unit: "ms" },
    { label: "Root cost", icon: Gauge, value: plan.root.totalCost, unit: "units" },
    {
      label: plan.analyzed ? "Rows returned" : "Estimated rows",
      icon: Rows3,
      value: plan.analyzed ? plan.root.totalRows : plan.root.estimatedRows,
      unit: "rows",
    },
  ];
  return (
    <dl className="plan-summary" aria-label="Plan summary">
      {stats.map(({ label, icon: Icon, value, unit }, i) => (
        <div key={label} className={`summary-stat ${i === 0 ? "execution" : ""}`}>
          <dt>
            <Icon size={16} />
            {label}
          </dt>
          <dd title={value === undefined ? undefined : formatNumber(value, 3) + " " + unit}>
            {value === undefined ? (
              <span className="missing-value">
                {i === 0 ? "No execution timing recorded" : "Not recorded"}
              </span>
            ) : (
              <>
                {summaryValue(value)}
                <span className="metric-unit"> {unit}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function App() {
  const [analysis, setAnalysis] = useState<Analysis>(samples.baseline);
  const [comparison, setComparison] = useState<Analysis>(samples.indexed);
  const [view, setView] = useState<View>("analyze");
  const [selectedId, setSelectedId] = useState("1.1.1");
  const [importMode, setImportMode] = useState<"baseline" | "comparison" | null>(null);
  const [saved, setSaved] = useState<SavedAnalysis[]>(readSaved);
  const [notice, setNotice] = useState("");
  const [undoDeletion, setUndoDeletion] = useState<SavedAnalysis[] | null>(null);
  const [showSql, setShowSql] = useState(false);
  const plan = useMemo(() => parsePlan(analysis.input), [analysis.input]);
  const comparedPlan = useMemo(() => parsePlan(comparison.input), [comparison.input]);
  const selected = plan.nodes.find((node) => node.id === selectedId) ?? plan.root;
  const activeSample =
    (Object.keys(samples) as Sample[]).find(
      (key) => samples[key].input === analysis.input && samples[key].source === analysis.source,
    ) ?? "";
  const existing = saved.find((item) => item.input === analysis.input && item.name === analysis.name);

  const navigate = (destination: View) => {
    setView(destination);
    setUndoDeletion(null);
    setNotice("");
    window.scrollTo(0, 0);
  };
  const inspect = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1050px)").matches) {
      requestAnimationFrame(() => {
        const inspector = document.getElementById("node-details-heading");
        inspector?.focus({ preventScroll: true });
        inspector?.scrollIntoView({ block: "start" });
      });
    }
  };
  const openAnalysis = (next: Analysis) => {
    if (next.input === comparison.input) {
      setComparison(next.input === optimizedSample ? samples.baseline : samples.indexed);
    }
    setAnalysis(next);
    setSelectedId(next.input === baselineSample ? "1.1.1" : next.input === regionSample ? "1.1" : "1");
    setShowSql(false);
    navigate("analyze");
  };
  const persist = (next: SavedAnalysis[], success: string, undo: SavedAnalysis[] | null = null) => {
    try {
      writeSaved(next);
      setSaved(next);
      setUndoDeletion(undo);
      setNotice(success);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to save.");
    }
  };
  const save = () => {
    setUndoDeletion(null);
    if (existing) {
      setNotice("This analysis is already saved in your browser.");
    } else if (saved.length >= 20) {
      setNotice("Library is full (20 analyses). Delete an analysis before saving another.");
    } else {
      persist(
        [{ ...analysis, id: crypto.randomUUID(), savedAt: new Date().toISOString() }, ...saved],
        "Analysis saved in this browser.",
      );
    }
  };
  const exportReport = () => {
    setUndoDeletion(null);
    download(
      "planscope-report.md",
      markdownReport(
        analysis.name,
        plan,
        analysis.source,
        view === "compare"
          ? { name: comparison.name, plan: comparedPlan, source: comparison.source }
          : undefined,
      ),
      "text/markdown",
    );
    setNotice("Report exported as Markdown.");
  };
  const openImport = () => setImportMode(view === "compare" ? "comparison" : "baseline");
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to analysis
      </a>
      <Library
        view={view}
        active={activeSample}
        saved={saved}
        setView={navigate}
        openImport={openImport}
        openSample={(id) => openAnalysis(samples[id])}
        openSaved={openAnalysis}
        deleteSaved={(id) =>
          persist(
            saved.filter((row) => row.id !== id),
            "Saved analysis deleted.",
            saved,
          )
        }
      />
      <main id="main-content" className="main-stage">
        <div className="view-content">
          {notice && (
            <div className="notice" role="status">
              <span>{notice}</span>
              {undoDeletion && (
                <button
                  className="undo"
                  onClick={() => persist(undoDeletion, "Saved analysis restored.")}
                >
                  Undo
                </button>
              )}
              <button
                className="icon-button"
                aria-label="Dismiss notification"
                onClick={() => {
                  setNotice("");
                  setUndoDeletion(null);
                }}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {view === "guide" ? (
            <Guide
              openImport={openImport}
              downloadSetup={() => download("planscope-setup.sql", setupSql, "text/plain")}
            />
          ) : (
            <>
              <header className="page-heading">
                <div>
                  <p className="eyebrow">
                    <Database size={15} /> PostgreSQL <span>/</span>
                    {view === "compare" ? "Comparison" : plan.analyzed ? "EXPLAIN ANALYZE" : "EXPLAIN"}
                  </p>
                  {view === "compare" ? (
                    <h1>Compare plans</h1>
                  ) : (
                    <h1>
                      {activeSample ? (
                        <>
                          {analysis.name.split(" · ")[0]} <span>· {analysis.name.split(" · ")[1]}</span>
                        </>
                      ) : (
                        analysis.name
                      )}
                    </h1>
                  )}
                  {view === "analyze" && (
                    <p className="document-source" title={analysis.source}>
                      {activeSample && activeSample !== "estimates"
                        ? "PostgreSQL 18.6 · 200,000 orders · Local sample"
                        : analysis.source}
                    </p>
                  )}
                </div>
                <div className="document-actions">
                  {activeSample && view === "analyze" && (
                    <button
                      className="secondary-button"
                      aria-expanded={showSql}
                      onClick={() => setShowSql(!showSql)}
                    >
                      <Code2 size={16} /> SQL <ChevronDown size={14} />
                    </button>
                  )}
                  <button
                    className="secondary-button"
                    onClick={save}
                    title={view === "compare" ? "Save baseline" : "Save this analysis"}
                  >
                    {existing ? (
                      <>
                        <Check size={16} /> Saved
                      </>
                    ) : (
                      <>
                        <Bookmark size={16} /> Save
                      </>
                    )}
                  </button>
                  <button className="primary-button" onClick={exportReport}>
                    <Download size={16} /> Export report
                  </button>
                </div>
              </header>
              {view === "analyze" ? (
                <>
                  {activeSample && showSql && (
                    <Statement
                      text={activeSample === "regions" ? regionQuery : statement}
                      file={activeSample === "regions" ? "regions.sql" : "sample.sql"}
                    />
                  )}
                  <Summary plan={plan} />
                  <div className="explorer-grid">
                    <div className="explorer-left">
                      <PlanTree
                        key={analysis.input}
                        plan={plan}
                        selectedId={selected.id}
                        onSelect={inspect}
                      />
                    </div>
                    <NodeDetails key={selected.id} node={selected} />
                  </div>
                </>
              ) : (
                <Comparison
                  analysis={analysis}
                  comparison={comparison}
                  plan={plan}
                  compared={comparedPlan}
                  options={[...Object.values(samples), ...saved]}
                  choose={setComparison}
                  inspect={(candidate, nodeId) => {
                    if (candidate === comparison && analysis !== comparison) {
                      setAnalysis(comparison);
                      setComparison(analysis);
                    }
                    setSelectedId(nodeId);
                    setShowSql(false);
                    navigate("analyze");
                  }}
                  swap={() => {
                    setAnalysis(comparison);
                    setComparison(analysis);
                    setSelectedId("1");
                    setShowSql(false);
                    setNotice("");
                  }}
                />
              )}
            </>
          )}
        </div>
      </main>
      {importMode && (
        <ImportDialog
          mode={importMode}
          onClose={() => setImportMode(null)}
          onImport={(name, input) => {
            const next = { name, input, source: "Imported JSON · local capture" };
            if (importMode === "comparison") {
              setComparison(next);
              navigate("compare");
            } else openAnalysis(next);
            setImportMode(null);
          }}
        />
      )}
    </div>
  );
}
