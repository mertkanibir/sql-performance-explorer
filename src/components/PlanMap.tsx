import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Maximize, Minus, Plus, TriangleAlert } from "lucide-react";
import { layoutTree } from "../lib/layout";
import type { Point, MapLayout } from "../lib/layout";
import type { PlanNode } from "../lib/plan";
import { Gauge } from "./Operator";
import { Fold } from "./Operation";
import type { Operation } from "./Operation";

interface Props {
  operations: Operation[];
  visible: PlanNode[];
  selectedId: string;
}

// The filaments show data-flow direction. Only the node arcs encode magnitude.
function Wire({ from, to, layout }: { from: Point; to: Point; layout: MapLayout }) {
  const { vertical, mode } = layout;
  const point = (x: number, y: number) => (vertical ? `${y} ${x}` : `${x} ${y}`);
  const [start, a, end, b] = vertical ? [from.y, from.x, to.y, to.x] : [from.x, from.y, to.x, to.y];
  const middle = (start + end) / 2;
  if (mode === "branches") {
    // Siblings share one trunk instead of crossing each other's labels.
    const turn = Math.sign(b - a) * Math.min(Math.abs(b - a) / 2, 11);
    const route = `M${point(start, a)} L${point(middle - 11, a)} Q${point(middle, a)} ${point(middle, a + turn)} L${point(middle, b - turn)} Q${point(middle, b)} ${point(middle + 11, b)} L${point(end, b)}`;
    return <path d={route} strokeWidth="2" className="wire-branch" />;
  }
  const count = mode === "wide" ? 11 : 3;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const shift = i - (count - 1) / 2;
        const y = a + shift * 3;
        const z = b + shift * 3;
        const path = `M${point(start, y)} C${point(middle, y + shift * 6)} ${point(middle, z - shift * 6)} ${point(end, z)}`;
        return (
          <g key={i}>
            <path d={path} strokeWidth="1.2" className="wire-line" />
            {layout.points.length <= 30 && i % 3 === 1 && (
              <path
                className="wire-pulse"
                d={path}
                pathLength="100"
                style={{ animationDelay: `${-i * 0.16}s` }}
              />
            )}
          </g>
        );
      })}
      <g
        transform={`translate(${point(middle, a)}) rotate(${vertical ? 90 : 0}) scale(${mode === "strip" ? 0.72 : 1})`}
      >
        <circle r="12.5" className="wire-marker" />
        <path d="M-5 0H5M1 -4 5 0 1 4" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

// A large fan-out can put hundreds of long, overlapping strokes on a
// single route. Emit one shared trunk per parent and one stub per child.
function BranchTrunks({ layout }: { layout: MapLayout }) {
  const path = useMemo(() => {
    const point = (depth: number, lane: number) =>
      layout.vertical ? `${lane} ${depth}` : `${depth} ${lane}`;
    const depth = (p: Point) => (layout.vertical ? p.y : p.x);
    const lane = (p: Point) => (layout.vertical ? p.x : p.y);
    const groups = new Map<Point, Point[]>();
    for (const { from, to } of layout.edges) {
      const children = groups.get(to);
      if (children) children.push(from);
      else groups.set(to, [from]);
    }
    return Array.from(groups, ([parent, children]) => {
      const middle = (depth(parent) + depth(children[0])) / 2;
      const trunk = `M${point(middle, lane(children[0]))}L${point(middle, lane(children.at(-1)!))}`;
      return (
        trunk + [parent, ...children].map((p) => `M${p.x} ${p.y}L${point(middle, lane(p))}`).join("")
      );
    }).join("");
  }, [layout]);
  return <path d={path} strokeWidth={2} className="wire-branch" />;
}

export function PlanMap({ operations, visible, selectedId }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 720, height: 320 });
  const [scale, setScale] = useState<number | "fit" | "auto">("auto");
  const drag = useRef<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const frame = viewport.current!;
    const resize = () => setSize({ width: frame.clientWidth, height: frame.clientHeight });
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => layoutTree(visible, size.width, size.height), [visible, size]);
  const { points, vertical, edges, width, height, mode, lanes } = layout;
  const largeMap = points.length > 80;
  const fit = Math.min(1, size.width / width, size.height / height);
  const zoom = scale === "fit" ? fit : scale === "auto" ? Math.max(0.68, fit) : scale;
  const level = zoom < 0.01 ? "<1%" : `${Math.round(zoom * 100)}%`;
  const canPan = width * zoom > size.width + 1 || height * zoom > size.height + 1;

  useLayoutEffect(() => {
    const frame = viewport.current!;
    const target = points.find(({ node }) => node.id === selectedId) ?? points[0];
    if (!target) return;
    const centerX = (target.x + (mode === "stack" ? 70 : 0)) * zoom;
    const centerY = (target.y + (mode === "wide" ? 30 : 0)) * zoom;
    frame.scrollLeft = centerX - size.width / 2;
    frame.scrollTop = centerY - size.height / 2;
  }, [points, selectedId, size, mode, zoom]);

  const Direction = vertical ? ArrowDown : ArrowRight;
  const moveFocus = (id: string, direction: string) => {
    const point = points.find((p) => p.node.id === id);
    if (!point) return;
    const dx = direction === "ArrowLeft" ? -1 : direction === "ArrowRight" ? 1 : 0;
    const dy = direction === "ArrowUp" ? -1 : direction === "ArrowDown" ? 1 : 0;
    const candidates = points.flatMap((p) => {
      const x = p.x - point.x;
      const y = p.y - point.y;
      const forward = x * dx + y * dy;
      if (forward <= 0) return [];
      return [{ id: p.node.id, distance: forward + Math.abs(y * dx - x * dy) }];
    });
    const next = candidates.sort((a, b) => a.distance - b.distance)[0];
    if (next) document.getElementById("operation-" + next.id)?.focus();
  };
  return (
    <div className="map" data-layout={mode} data-large={largeMap}>
      <div
        ref={viewport}
        role="region"
        aria-label="Execution map"
        aria-describedby="map-help"
        tabIndex={canPan ? 0 : undefined}
        className={`map-window ${canPan ? "pannable" : ""}`}
        style={
          mode === "branches" && !vertical
            ? { height: Math.min(540, Math.max(lanes * 128, 320)) }
            : undefined
        }
        onPointerDown={(event) => {
          if (
            !canPan ||
            event.pointerType === "touch" ||
            event.button !== 0 ||
            (event.target as Element).closest("button, label")
          )
            return;
          const frame = event.currentTarget;
          frame.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX + frame.scrollLeft, y: event.clientY + frame.scrollTop };
        }}
        onPointerMove={(event) => {
          if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
          event.currentTarget.scrollLeft = drag.current.x - event.clientX;
          event.currentTarget.scrollTop = drag.current.y - event.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div className="map-size" style={{ width: width * zoom, height: height * zoom }}>
          <div className="map-plane" style={{ width, height, transform: `scale(${zoom})` }}>
            <svg
              className="map-wires"
              aria-hidden
              width={width}
              height={height}
              fill="none"
              stroke="currentColor"
            >
              {largeMap ? (
                <BranchTrunks layout={layout} />
              ) : (
                edges.map(({ from, to }) => (
                  <Wire key={from.node.id} from={from} to={to} layout={layout} />
                ))
              )}
            </svg>
            {points.map(({ node, x, y }, index) => {
              const operation = operations[index];
              const { selected, matched, warning, inspect, value, ratio } = operation;
              const id = `operation-${node.id}`;
              return (
                <div
                  className={`station ${selected ? "selected" : ""} ${matched ? "search-match" : ""} ${warning ? "flagged" : ""}`}
                  key={node.id}
                  style={{ left: x, top: y }}
                >
                  <button
                    id={id}
                    className="inspect"
                    onKeyDown={(event) => {
                      if (
                        event.key.startsWith("Arrow") &&
                        !event.altKey &&
                        !event.metaKey &&
                        !event.ctrlKey
                      ) {
                        event.preventDefault();
                        moveFocus(node.id, event.key);
                      }
                    }}
                    aria-label={`Inspect ${node.type} node ${node.id}`}
                    title={`${node.type} · ${node.relation ?? node.index ?? node.id} · ${value}`}
                    aria-pressed={selected}
                    onClick={inspect}
                    aria-describedby={id + "-value"}
                  >
                    <Gauge type={node.type} ratio={ratio} />
                  </button>
                  <label htmlFor={id} className="station-caption">
                    <span className="station-name">
                      {warning && <TriangleAlert aria-hidden size={16} />}
                      <strong title={node.type}>{node.type}</strong>
                    </span>
                    <span id={id + "-value"} className="station-value" title={value}>
                      {value}
                    </span>
                  </label>
                  <span className="station-id">
                    <span title={node.id}>{node.id}</span>
                    <Fold operation={operation} />
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <span id="map-help" className="visually-hidden">
        Use arrow keys to move between nodes. Press Enter to inspect a node.
      </span>
      <div className="map-controls">
        <span className="map-key">
          <Direction size={16} /> {canPan ? "Drag to pan" : "Data flow"}
        </span>
        <div className="zoom-controls">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            className="icon-button"
            disabled={zoom <= 0.5}
            onClick={() => setScale(Math.max(0.5, zoom - 0.25))}
          >
            <Minus size={15} />
          </button>
          <button className="level" title="Reset zoom" onClick={() => setScale(1)}>
            {level}
            <span className="visually-hidden"> Reset zoom</span>
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            className="icon-button"
            disabled={zoom >= 2}
            onClick={() => setScale(Math.min(2, zoom + 0.25))}
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            aria-label="Fit map"
            title="Fit map"
            className="icon-button"
            onClick={() => setScale("fit")}
          >
            <Maximize size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
