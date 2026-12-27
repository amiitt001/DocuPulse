import assert from 'node:assert/strict';
import { test } from 'node:test';
import moduleCV from '@techstark/opencv-js';
import { defaults, dimensions, fullFrame, orderCorners, validQuad } from '../src/components/crop/geometry.ts';
import { correct, detect, type Pixels } from '../src/components/crop/processing.ts';

const cv = await moduleCV;

function fixture(width = 320, height = 240): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { width, height, data };
}

test('corner ordering and validation reject crossed, tiny and off-image crops', () => {
  const [a, b, c, d] = fullFrame;
  assert.deepEqual(orderCorners([c, b, d, a]), fullFrame);
  assert.ok(validQuad(fullFrame));
  assert.ok(!validQuad([a, c, b, d]));
  assert.ok(!validQuad([a, { x: 0.005, y: 0 }, c, d]));
  assert.ok(!validQuad([{ x: -1, y: 0 }, b, c, d]));
  assert.deepEqual(dimensions(fullFrame, 640, 480), { width: 640, height: 480 });
});

test('uncertain detection leaves a blank image without a suggested crop', () => {
  assert.equal(detect(cv, fixture()), null);
});

test('a trapezoidal sheet becomes a rectangular page without its background', () => {
  const photo = fixture();
  for (let y = 30; y <= 210; y++) {
    const margin = 30 + Math.floor((y - 30) / 6);
    for (let x = margin; x < 320 - margin; x++) {
      photo.data.set([240, 230, 220, 255], (y * 320 + x) * 4);
    }
  }
  const corners = detect(cv, photo);
  assert.ok(corners);
  assert.ok(Math.abs(corners[0].x * 319 - 30) < 5);
  assert.ok(Math.abs(corners[3].x * 319 - 60) < 5);
  const page = correct(cv, photo, { ...defaults, corners });
  assert.ok(Math.abs(page.width - 260) < 6);
  assert.ok(Math.abs(page.height - 182) < 6);
  for (const x of [8, page.width - 9]) {
    for (const y of [8, page.height - 9]) assert.equal(page.data[(y * page.width + x) * 4], 240);
  }
});

test('quarter turns move the top left pixel clockwise and preserve source data', () => {
  const image = fixture(12, 6);
  image.data[0] = 200;
  for (const [turns, destination] of [0, 5, 71, 66].entries()) {
    const result = correct(cv, image, { ...defaults, turns });
    assert.equal(result.width, turns % 2 ? 6 : 12);
    assert.equal(result.data[destination * 4], 200);
  }
  assert.equal(image.data[0], 200);
});

test('enhancement, warm, grayscale and adaptive black and white transform actual pixels', () => {
  const image = fixture(64, 64);
  image.data.fill(255);
  const center = 4 * (32 * 64 + 32);
  image.data.set([160, 100, 50, 255], center);
  function sample(filter: typeof defaults.filter) {
    return [...correct(cv, image, { ...defaults, filter }).data.slice(center, center + 3)];
  }
  assert.deepEqual(sample('original'), [160, 100, 50]);
  assert.deepEqual(sample('warm'), [176, 100, 45]);
  assert.ok(sample('magic')[0] > 160);
  assert.equal(new Set(sample('grayscale')).size, 1);
  assert.deepEqual(sample('bw'), [0, 0, 0]);
});

test('paper on a similarly bright wooden desk survives shadows and a partial obstruction', () => {
  const image = fixture(600, 600);
  for (let y = 0; y < 600; y++) {
    for (let x = 0; x < 600; x++) {
      const onPage = x > 62 + 0.13 * y && x < 450 + 0.16 * y &&
        y > 80 - 0.09 * x && y < 590 - 0.12 * x;
      const light = 1 - x / 3000;
      const color = onPage ? [225, 221, 210] : [236, 210, 174];
      if (onPage && x > 165 && x < 440 && y > 120 && y < 450 && y % 22 < 3) color.fill(60);
      if (x > 450 && y > 517 && x < 565 && y < 552) color.fill(250);
      image.data.set(color.map(v => v * light), (y * 600 + x) * 4);
    }
  }
  const corners = detect(cv, image);
  assert.ok(corners);
  const expected = [[72, 74], [456, 39], [534, 526], [137, 574]];
  corners.forEach(({ x, y }, i) => {
    assert.ok(Math.hypot(x * 599 - expected[i][0], y * 599 - expected[i][1]) < 10);
  });
  const page = correct(cv, image, { ...defaults, corners });
  assert.ok(page.width < 420 && page.height < 520);
});

test('a tightly framed document is still detected', () => {
  const image = fixture(500, 480);
  for (let y = 16; y < 464; y++) {
    for (let x = 16; x < 484; x++) image.data.set([200, 200, 200, 255], (y * 500 + x) * 4);
  }
  const corners = detect(cv, image);
  assert.ok(corners);
  assert.ok(Math.abs(corners[0].x * 499 - 16) < 3);
});
