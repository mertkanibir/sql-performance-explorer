import type { PlanNode } from './plan';

export type Point = { x: number; y: number };
export type Placement = Point & { node: PlanNode };
export interface MapLayout {
  width: number;
  height: number;
  vertical: boolean;
  lanes: number;
  mode: 'wide' | 'strip' | 'stack' | 'branches';
  points: Placement[];
  edges: { from: Placement; to: Placement }[];
}

// Leaves occupy separate lanes. A parent sits between its outermost visible
// children, so collapsing a branch or filtering reclaims the unused space.
export function layoutTree(visible: PlanNode[], width: number, height: number): MapLayout {
  const ids = new Set(visible.map((node) => node.id));
  const levels = Math.max(0, ...visible.map((node) => node.depth)) + 1;
  const lanes = new Map<string, number>();
  let leaves = 0;
  function place(node: PlanNode): number {
    const children = node.children.filter((child) => ids.has(child.id)).map(place);
    const lane = children.length ? (children[0] + children[children.length - 1]) / 2 : leaves++;
    lanes.set(node.id, lane);
    return lane;
  }
  if (visible.length) place(visible[0]);

  const branched = leaves > 1;
  const narrow = width < 560;
  const strip =
    !branched && narrow && levels <= 3 && visible.every((node) => node.type.length <= 10);
  const vertical = narrow && !strip;
  const mode = branched ? 'branches' : strip ? 'strip' : vertical ? 'stack' : 'wide';
  const depthSpace = vertical
    ? Math.max(142, Math.min(176, height / levels))
    : Math.max(branched ? 214 : strip ? 96 : 184, Math.min(350, width / levels));
  const laneSpace = vertical ? Math.max(198, width / Math.max(leaves, 1)) : branched ? 128 : 0;
  const mapWidth = Math.max(width, vertical ? laneSpace * leaves : depthSpace * levels);
  const mapHeight = Math.max(height, vertical ? depthSpace * levels : laneSpace * leaves);
  const points = visible.map((node) => {
    const step = (levels - 1) / 2 - node.depth;
    const lane = (lanes.get(node.id) ?? 0) - (leaves - 1) / 2;
    return {
      node,
      x: vertical
        ? mapWidth / 2 + lane * laneSpace - (branched ? 0 : 70)
        : mapWidth / 2 + step * depthSpace,
      y: vertical
        ? mapHeight / 2 + step * depthSpace
        : mapHeight / 2 + lane * laneSpace - (branched ? 0 : strip ? 14 : 30),
    };
  });
  const positions = new Map(points.map((placement) => [placement.node.id, placement]));
  const edges = points.flatMap((to) =>
    to.node.children.flatMap((node) => {
      const from = positions.get(node.id);
      return from ? [{ from, to }] : [];
    }),
  );
  return { width: mapWidth, height: mapHeight, vertical, mode, lanes: leaves, points, edges };
}
