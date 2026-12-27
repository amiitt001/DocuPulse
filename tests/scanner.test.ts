import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constraints, stopStream, cameraError } from '../src/components/scanner/camera.ts';
import { updatePages, scanFile } from '../src/library/scans.ts';

test('camera constraints request video only and support a specific device', () => {
  const front = constraints('user');
  assert.equal(front.audio, false);
  assert.deepEqual((front.video as MediaTrackConstraints).facingMode, { ideal: 'user' });
  const webcam = constraints('environment', 'webcam-2').video as MediaTrackConstraints;
  assert.deepEqual(webcam.deviceId, { exact: 'webcam-2' });
  assert.equal(webcam.facingMode, undefined);
});

test('all media tracks stop on release', () => {
  let stopped = 0;
  const tracks = [{ stop: () => stopped++ }, { stop: () => stopped++ }];
  stopStream({ getTracks: () => tracks } as unknown as MediaStream);
  assert.equal(stopped, 2);
});

test('camera failures offer actionable feedback', () => {
  assert.match(cameraError(new DOMException('', 'NotAllowedError')), /site settings/);
  assert.match(cameraError(new DOMException('', 'NotFoundError')), /Gallery/);
});

test('appending and retaking keep page order without mutating the draft', () => {
  const [first, second, third] = ['a', 'b', 'c'].map(text => new Blob([text]));
  const pages = updatePages([first], [second], null);
  const revised = updatePages(pages, [third], 0);
  assert.equal(revised[0], third);
  assert.equal(revised[1], second);
  assert.equal(pages[0], first);
  assert.throws(() => updatePages(pages, [third], 4));
});

test('single JPEG output preserves the capture and invalid saves fail', async () => {
  const capture = new Blob(['frame'], { type: 'image/jpeg' });
  const file = await scanFile([capture], ' Receipt.pdf ', 'jpg');
  assert.equal(file.name, 'Receipt.jpg');
  assert.equal(await file.text(), 'frame');
  await assert.rejects(scanFile([], 'Receipt', 'pdf'), /Capture/);
  await assert.rejects(scanFile([capture, capture], 'Receipt', 'jpg'), /multiple/);
  await assert.rejects(scanFile([capture], ' ', 'pdf'), /name/);
});
