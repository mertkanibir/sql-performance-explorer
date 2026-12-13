import { Box, Filter, GitMerge, Layers, Table2 } from "lucide-react";

export function Operator({ type, size = 32 }: { type: string; size?: number }) {
  if (!/scan|sort|limit/i.test(type)) {
    const Glyph = /join|loop|merge/i.test(type)
      ? GitMerge
      : /filter/i.test(type)
        ? Filter
        : /aggregate|append|group/i.test(type)
          ? Layers
          : /table|materialize/i.test(type)
            ? Table2
            : Box;
    return <Glyph size={size} strokeWidth={1.75} aria-hidden />;
  }
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/scan/i.test(type) ? (
        <>
          <ellipse cx="20" cy="10.5" rx="14" ry="5.5" />
          <path d="M6 10.5v20c0 3 6.3 5.5 14 5.5M34 10.5v9M6 20c0 3.2 6.3 5.8 14 5.8h.5" />
          {/index/i.test(type) ? (
            <path d="M26 28h13M32 22v12" />
          ) : (
            <>
              <circle cx="30.5" cy="29.5" r="6.4" />
              <path d="M35.3 34.3 40 39" />
            </>
          )}
        </>
      ) : /sort/i.test(type) ? (
        <path d="M6 9h17M6 17h13M6 25h9M6 33h5M32 8v27m-7-7 7 7 7-7" />
      ) : (
        <>
          <path d="M5 6h34M5 38h34M11 14h22M11 22h22M11 30h13" />
          <circle cx="33" cy="30" r="1.8" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

const ticks = Array.from({ length: 60 }, (_, index) => {
  const angle = (index / 30) * Math.PI;
  return [66, index % 5 === 0 ? 72 : 69]
    .map((r) => `${(76 + Math.sin(angle) * r).toFixed(2)} ${(76 - Math.cos(angle) * r).toFixed(2)}`)
    .join("L");
}).join("M");

export function Gauge({ type, ratio }: { type: string; ratio: number }) {
  return (
    <span className="gauge" aria-hidden>
      <svg viewBox="0 0 152 152" fill="none">
        <circle className="gauge-face" cx="76" cy="76" r="74" />
        <path d={`M${ticks}`} stroke="currentColor" strokeWidth="1.3" />
        <circle className="gauge-track" cx="76" cy="76" r="58" />
        <circle
          className="gauge-ring"
          cx="76"
          cy="76"
          r="58"
          pathLength="100"
          transform="rotate(-90 76 76)"
          style={{ strokeDasharray: `${ratio * 100} 100` }}
        />
        <circle className="gauge-inner" cx="76" cy="76" r="48" />
      </svg>
      <Operator type={type} size={44} />
    </span>
  );
}
