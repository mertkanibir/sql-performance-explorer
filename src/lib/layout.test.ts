import { describe, it, expect } from 'vitest';
import { layoutTree } from './layout';
import { parsePlan } from './plan';

const scan = { 'Node Type': 'Seq Scan', 'Plan Rows': 20, 'Startup Cost': 0, 'Total Cost': 5 };
const plan = parsePlan(
  JSON.stringify({
    ...scan,
    'Node Type': 'Nested Loop',
    Plans: [{ ...scan, 'Node Type': 'Merge Join', Plans: [scan, scan] }, scan],
  }),
);
describe('query map layout', () => {
  it('connects children to parents and centers branches on visible children', () => {
    const { points, edges } = layoutTree(plan.nodes, 800, 360);
    expect(edges).toHaveLength(4);
    for (const { from, to } of edges) expect(from.x).toBeLessThan(to.x);
    expect(points[1].y).toBe((points[2].y + points[3].y) / 2);
    expect(points[0].y).toBe((points[1].y + points[4].y) / 2);
    expect(points[2].y).toBeLessThan(points[3].y);
    expect(points[3].y).toBeLessThan(points[4].y);
  });
  it('reclaims collapsed lanes and keeps a narrow map vertical', () => {
    const { width, points, edges } = layoutTree(
      plan.nodes.slice(0, 3).map((node) => ({ ...node, type: 'Bitmap Heap Scan' })),
      300,
      360,
    );
    expect(width).toBe(300);
    expect(new Set(points.map((p) => p.x)).size).toBe(1);
    for (const { from, to } of edges) expect(from.y).toBeLessThan(to.y);
    expect(edges).toHaveLength(2);
  });
  it('leaves empty searches and single nodes inside the viewport', () => {
    for (const nodes of [[], [plan.root]]) {
      const { width, height, points, edges } = layoutTree(nodes, 700, 320);
      expect(width).toBe(700);
      expect(height).toBe(320);
      expect(edges).toHaveLength(0);
      expect(points).toHaveLength(nodes.length);
    }
  });
});
