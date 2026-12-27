import { validQuad, type Point, type Quad } from './geometry.ts';

interface Line {
  a: number;
  b: number;
  c: number;
  support: number;
}

// Fit the straight part of each outline. A finger, shadow or other page can
// extend the convex hull beyond the actual sheet, particularly near a corner.
function fitSide(values: Uint8Array, width: number, height: number, start: Point, end: Point, tolerance: number): Line | null {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length < 12) return null;
  const ux = (end.x - start.x) / length, uy = (end.y - start.y) / length;
  const samples: Point[] = [];
  // Look for a transition into lighter, less saturated paper along normals
  // to the coarse hull. Ignore isolated bright lines that fade immediately.
  const radius = Math.max(2, Math.round(tolerance));
  function contrastAt(x: number, d: number) {
    const px = start.x + x * ux, py = start.y + x * uy;
    const at = (d: number) => {
      const col = Math.round(px - d * uy), row = Math.round(py + d * ux);
      return col < 0 || row < 0 || col >= width || row >= height ? NaN : values[row * width + col];
    };
    const inner = Math.min(at(d + radius), at(d + 2 * radius), at(d + 4 * radius));
    return inner - Math.max(at(d - radius), at(d - 2 * radius), at(d - 3 * radius));
  }
  for (let i = 3; i < 58; i++) {
    const x = i * length / 60;
    let strongest = 10, y = 0;
    for (let d = -Math.round(length * 0.06); d <= length * 0.18; d++) {
      const contrast = contrastAt(x, d);
      const score = contrast - 0.25 * Math.abs(d);
      if (score > strongest) { strongest = score; y = d; }
    }
    if (strongest > 10) samples.push({ x, y });
  }
  if (samples.length < 8) return null;

  // Sample widely separated pairs deterministically. Score coverage instead
  // of point count so a jagged, short edge cannot outweigh a long straight one.
  let best = 0, slope = 0, offset = 0;
  const stride = Math.max(1, Math.floor(samples.length / 32));
  for (let i = 0; i < samples.length; i += stride) {
    for (let j = i + stride; j < samples.length; j += stride) {
      const p = samples[i], q = samples[j];
      if (Math.abs(p.x - q.x) < length * 0.24) continue;
      const m = (q.y - p.y) / (q.x - p.x);
      if (Math.abs(m) > 0.35) continue;
      const k = p.y - m * p.x;
      let score = 0;
      for (let bin = 1; bin <= 28; bin++) {
        const x = (bin + 0.5) * length / 30;
        const contrast = contrastAt(x, m * x + k);
        if (contrast > 10) {
          const y = m * x + k;
          const px = start.x + x * ux - y * uy, py = start.y + x * uy + y * ux;
          const margin = Math.min(px, width - px, py, height - py);
          score += Math.min(1, contrast / 40) * Math.min(1, margin / (radius * 10));
        }
      }
      if (score > best) { best = score; slope = m; offset = k; }
    }
  }
  if (best < 8) return null;
  let n = 0, x = 0, y = 0, xx = 0, xy = 0;
  for (const p of samples) {
    if (Math.abs(p.y - slope * p.x - offset) > tolerance) continue;
    n++; x += p.x; y += p.y; xx += p.x * p.x; xy += p.x * p.y;
  }
  if (n < 3 || n * xx <= x * x) return null;
  slope = (n * xy - x * y) / (n * xx - x * x);
  offset = (y - slope * x) / n;
  const a = -uy - slope * ux, b = ux - slope * uy;
  return { a, b, c: a * start.x + b * start.y + offset, support: best / 28 };
}

export function refine(values: Uint8Array, rough: Quad, width: number, height: number) {
  const points = rough.map(p => ({ x: p.x * (width - 1), y: p.y * (height - 1) }));
  const lines: Line[] = [];
  for (let i = 0; i < 4; i++) {
    const line = fitSide(values, width, height, points[i], points[(i + 1) % 4], Math.max(1.5, Math.min(width, height) * 0.005));
    if (!line) return null;
    lines.push(line);
  }
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const corners = lines.map((p, i) => {
    const q = lines[(i + 3) % 4];
    const det = p.a * q.b - q.a * p.b;
    return {
      x: clamp((p.c * q.b - q.c * p.b) / det / (width - 1)),
      y: clamp((p.a * q.c - q.a * p.c) / det / (height - 1)),
    };
  }) as Quad;
  if (!validQuad(corners)) return null;
  const support = lines.reduce((sum, line) => sum + line.support, 0) / 4;
  return { corners, support };
}
