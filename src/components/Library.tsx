import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  ChevronRight,
  FileJson,
  GitCompareArrows,
  LockKeyhole,
  Network,
  Plus,
  Trash2,
} from "lucide-react";
import type { SavedAnalysis } from "../lib/storage";

export type View = "analyze" | "compare" | "guide";
export type Sample = "baseline" | "indexed" | "estimates" | "regions";
interface Props {
  view: View;
  active: Sample | "";
  saved: SavedAnalysis[];
  setView: (view: View) => void;
  openImport: () => void;
  openSample: (sample: Sample) => void;
  openSaved: (item: SavedAnalysis) => void;
  deleteSaved: (id: string) => void;
}

const views = [
  { id: "analyze", label: "Execution plan", compact: "Plan", icon: Network },
  { id: "compare", label: "Compare plans", compact: "Compare", icon: GitCompareArrows },
  { id: "guide", label: "Capture instructions", compact: "Capture", icon: BookOpen },
] as const;
const samples = [
  { id: "baseline", label: "Before index", compact: "Before index" },
  { id: "indexed", label: "After index", compact: "After index" },
  { id: "estimates", label: "Estimates only", compact: "Estimates" },
  { id: "regions", label: "Regional join", compact: "Join" },
] as const;

export function Library({
  view,
  active,
  saved,
  setView,
  openImport,
  openSample,
  openSaved,
  deleteSaved,
}: Props) {
  return (
    <aside className="library-panel" aria-label="Plan library">
      <div className="library-inner">
        <div className="brand-strip">
          <button className="app-name" onClick={() => setView("analyze")}>
            <img src={import.meta.env.BASE_URL + "planscope-mark.svg"} width="35" height="35" alt="" />
            <span>PlanScope</span>
          </button>
          <button className="import-button" onClick={openImport}>
            <Plus size={18} /> Import {view === "compare" ? "comparison" : "plan"}
          </button>
        </div>
        <nav aria-label="Main navigation">
          {views.map(({ id, icon: Icon, label, compact }) => (
            <button
              key={id}
              className="nav-item"
              aria-label={label}
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
            >
              <Icon size={18} />
              <span className="long">{label}</span>
              <span className="short">{compact}</span>
            </button>
          ))}
        </nav>
        <section className="sample-library">
          <h2>Sample captures</h2>
          <div className="sample-list">
            {samples.map(({ id, label, compact }) => (
              <button
                key={id}
                className="sample-button"
                aria-label={label}
                aria-pressed={active === id}
                onClick={() => openSample(id)}
              >
                <FileJson size={16} /> <span className="sample-long">{label}</span>
                <span className="sample-short">{compact}</span>
                {active === id && <ChevronRight size={14} />}
              </button>
            ))}
          </div>
        </section>
        <section className={`saved-library ${!saved.length ? "empty" : ""}`}>
          <h2>
            Saved analyses <span>{saved.length}/20</span>
          </h2>
          <div className="saved-list">
            {saved.length ? (
              saved.map((item) => (
                <div className="saved-item" key={item.id}>
                  <button className="saved-load" title={item.name} onClick={() => openSaved(item)}>
                    <Bookmark size={15} />
                    <span>{item.name}</span>
                  </button>
                  <button
                    className="icon-button saved-delete"
                    aria-label={`Delete saved ${item.name}`}
                    onClick={() => deleteSaved(item.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            ) : (
              <p className="empty-library">No saved plans yet</p>
            )}
          </div>
        </section>
        <div className="rail-footer">
          <div className="rail-art" aria-hidden />
          <div className="rail-caption">
            <LockKeyhole size={15} /> Local workspace
          </div>
          <p>Plans stay in this browser.</p>
          <a
            className="documentation-link"
            href="https://www.postgresql.org/docs/current/using-explain.html"
            target="_blank"
            rel="noreferrer"
          >
            PostgreSQL docs <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </aside>
  );
}
