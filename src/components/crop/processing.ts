import { refine } from './boundary.ts';
import type * as OpenCV from '@techstark/opencv-js';
import { dimensions, orderCorners, validQuad, type Adjustments, type Quad } from './geometry.ts';

type CV = typeof OpenCV;
export type Pixels = Pick<ImageData, 'width' | 'height' | 'data'>;

// OpenCV objects own WebAssembly memory which JS garbage collection cannot release.
function scope() {
  const objects: Array<{ delete(): void }> = [];
  return {
    use<T extends { delete(): void }>(object: T) { objects.push(object); return object; },
    dispose() { objects.reverse().forEach(object => object.delete()); },
  };
}

function input(cv: CV, image: Pixels) {
  const mat = new cv.Mat(image.height, image.width, cv.CV_8UC4);
  mat.data.set(image.data);
  return mat;
}

export function detect(cv: CV, image: Pixels): Quad | null {
  const { width, height, data } = image;
  const { use, dispose } = scope();
  try {
    const src = use(input(cv, image));
    const gray = use(new cv.Mat()), edges = use(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    const small = use(cv.Mat.ones(5, 5, cv.CV_8U));
    const span = Math.max(5, Math.round(Math.min(width, height) / 90) * 2 + 1);
    const large = use(cv.Mat.ones(span, span, cv.CV_8U));
    const poly = use(new cv.Mat()), hull = use(new cv.Mat());
    let best: Quad | null = null;
    let bestScore = 0;

    function consider(mask: OpenCV.Mat, values: Uint8Array) {
      const contours = new cv.MatVector(), hierarchy = new cv.Mat();
      try {
        cv.findContours(mask, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
        for (let i = 0; i < contours.size(); i++) {
          const contour = contours.get(i);
          try {
            const area = cv.contourArea(contour) / (width * height);
            if (area < 0.12 || area > 0.98) continue;
            cv.convexHull(contour, hull);
            if (cv.contourArea(contour) < cv.contourArea(hull) * 0.72) continue;
            const perimeter = cv.arcLength(hull, true);
            for (const ratio of [0.015, 0.025, 0.045]) {
              cv.approxPolyDP(hull, poly, perimeter * ratio, true);
              if (poly.rows !== 4) continue;
              const rough = orderCorners(Array.from({length: 4}, (_, j) => ({
                x: poly.data32S[2 * j] / (width - 1),
                y: poly.data32S[2 * j + 1] / (height - 1),
              })));
              if (!validQuad(rough)) continue;
              const fit = refine(values, rough, width, height);
              if (!fit || fit.support < 0.55) continue;
              // A thresholded background touching the frame isn't a sheet.
              const border = fit.corners.filter(p => p.x < 0.003 || p.x > 0.997 || p.y < 0.003 || p.y > 0.997);
              if (border.length >= 3) continue;
              const score = area * fit.support;
              if (score > bestScore) {
                bestScore = score;
                best = fit.corners;
              }
              break;
            }
          } finally {
            contour.delete();
          }
        }
      } finally {
        contours.delete();
        hierarchy.delete();
      }
    }

    cv.Canny(gray, edges, 40, 120);
    cv.morphologyEx(edges, edges, cv.MORPH_CLOSE, small);
    consider(edges, gray.data);

    // Paper and light wood can have similar luminance but different saturation.
    // Favor bright, neutral pixels and close gaps from text, shadows and texture.
    const paper = use(new cv.Mat(height, width, cv.CV_8U));
    const values = paper.data;
    for (let i = 0; i < values.length; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const low = Math.min(r, g, b);
      values[i] = Math.max(0, low - 2 * (Math.max(r, g, b) - low));
    }
    cv.GaussianBlur(paper, paper, new cv.Size(5, 5), 0);
    for (const channel of [gray, paper]) {
      const threshold = cv.threshold(channel, edges, 0, 255, cv.THRESH_BINARY | cv.THRESH_OTSU);
      for (const level of [threshold, threshold * 0.85, Math.min(250, threshold * 1.15)]) {
        cv.threshold(channel, edges, level, 255, cv.THRESH_BINARY);
        cv.morphologyEx(edges, edges, cv.MORPH_OPEN, small);
        cv.morphologyEx(edges, edges, cv.MORPH_CLOSE, large);
        consider(edges, channel.data);
      }
    }
    return best;
  } finally {
    dispose();
  }
}

export function correct(cv: CV, image: Pixels, edit: Adjustments): Pixels {
  if (!validQuad(edit.corners)) throw new Error('Adjust the corners to form a page.');
  const { use, dispose } = scope();
  try {
    const src = use(input(cv, image));
    const { width, height } = dimensions(edit.corners, image.width, image.height);
    const points = edit.corners.flatMap(p => [p.x * (image.width - 1), p.y * (image.height - 1)]);
    const from = use(cv.matFromArray(4, 1, cv.CV_32FC2, points));
    const to = use(cv.matFromArray(4, 1, cv.CV_32FC2,
      [0, 0, width - 1, 0, width - 1, height - 1, 0, height - 1]));
    const transform = use(cv.getPerspectiveTransform(from, to));
    const page = use(new cv.Mat());
    cv.warpPerspective(src, page, transform, new cv.Size(width, height), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    if (edit.filter === 'bw' || edit.filter === 'grayscale') {
      const gray = use(new cv.Mat());
      cv.cvtColor(page, gray, cv.COLOR_RGBA2GRAY);
      if (edit.filter === 'bw') {
        const block = 2 * Math.max(2, Math.round(Math.min(width, height) / 60)) + 1;
        cv.adaptiveThreshold(gray, gray, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, block, 10);
      }
      cv.cvtColor(gray, page, cv.COLOR_GRAY2RGBA);
    } else if (edit.filter === 'magic' || edit.filter === 'warm') {
      const bytes = page.data;
      const warm = edit.filter === 'warm';
      for (let i = 0; i < bytes.length; i += 4) {
        for (let k = 0; k < 3; k++) {
          const value = bytes[i + k];
          const adjusted = warm ? value * (1.1 - k * 0.1) : (value - 115) * 1.35 + 125;
          bytes[i + k] = Math.max(0, Math.min(255, adjusted));
        }
      }
    }
    if (edit.turns) {
      const rotations = [0, cv.ROTATE_90_CLOCKWISE, cv.ROTATE_180, cv.ROTATE_90_COUNTERCLOCKWISE];
      cv.rotate(page, page, rotations[edit.turns]);
    }
    return { width: page.cols, height: page.rows, data: new Uint8ClampedArray(page.data) };
  } finally {
    dispose();
  }
}
