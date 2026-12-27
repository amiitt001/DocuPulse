import type { DocumentFilter } from '../../types.ts';

export type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point];
export interface Adjustments {
  corners: Quad;
  turns: number;
  filter: DocumentFilter;
  quality: number;
}

export const fullFrame: Quad = [{x: 0, y: 0}, {x: 1, y: 0}, {x: 1, y: 1}, {x: 0, y: 1}];
export const defaults: Adjustments = { corners: fullFrame, turns: 0, filter: 'original', quality: 0.92 };

export function validQuad(points: Quad) {
  // Normalized image coordinates, clockwise from top left. Reject folds and tiny edges.
  return points.every(({x, y}, i) => {
    const b = points[(i + 1) % 4], c = points[(i + 2) % 4];
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 &&
      Math.hypot(b.x - x, b.y - y) >= 0.03 &&
      (b.x - x) * (c.y - y) - (b.y - y) * (c.x - x) > 0.002;
  });
}

export function orderCorners(points: Point[]): Quad {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / 4;
  const cy = points.reduce((sum, p) => sum + p.y, 0) / 4;
  const sorted = [...points].sort((a, b) =>
    Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  const start = sorted.reduce((best, p, i) =>
    p.x + p.y < sorted[best].x + sorted[best].y ? i : best, 0);
  return [...sorted.slice(start), ...sorted.slice(0, start)] as Quad;
}

export function dimensions(corners: Quad, width: number, height: number) {
  const edge = (a: Point, b: Point) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
  const [tl, tr, br, bl] = corners;
  const w = Math.max(edge(tl, tr), edge(bl, br));
  const h = Math.max(edge(tl, bl), edge(tr, br));
  const scale = Math.min(1, Math.sqrt(12000000 / (w * h)));
  return { width: Math.max(2, Math.round(w * scale)), height: Math.max(2, Math.round(h * scale)) };
}
