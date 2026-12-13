import { ChevronDown, ChevronRight } from "lucide-react";
import type { PlanNode } from "../lib/plan";

export type Operation = {
  node: PlanNode;
  value: string;
  ratio: number;
  selected: boolean;
  matched: boolean;
  warning: boolean;
  inspect: () => void;
  fold: null | { expanded: boolean; toggle: () => void; disabled: boolean };
};

export function Fold({ operation }: { operation: Operation }) {
  const { node, fold } = operation;
  if (!fold) return null;
  const label = `${fold.expanded ? "Collapse" : "Expand"} ${node.type} node ${node.id}`;
  return (
    <button
      className="collapse-button"
      aria-label={label}
      aria-expanded={fold.expanded}
      disabled={fold.disabled}
      title={fold.disabled ? "Clear operation search to change expanded branches" : label}
      onClick={fold.toggle}
    >
      {fold.expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
    </button>
  );
}
