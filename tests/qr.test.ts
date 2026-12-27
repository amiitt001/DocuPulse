import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QR_FIELDS,
  buildQrPayload,
  decodeQrFromImageData,
  detectQrPayloadType,
  escapeVCard,
  escapeWifi,
  generateQrMatrix,
  isFinderModule,
  isWatermarkCutout,
  summarizeQrPayload,
} from '../src/components/qr/qr.ts';
import { parseRoute, routeUrl } from '../src/navigation.ts';
import type { QRErrorCorrection, QRPayloadType } from '../src/types.ts';

function rasterizeMatrix(
  matrix: ReturnType<typeof generateQrMatrix>,
  scale = 4,
  quietZone = 4,
  options?: { showWatermark?: boolean; ecc?: QRErrorCorrection },
) {
  const total = matrix.size + quietZone * 2;
  const width = total * scale;
  const height = total * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255); // White background

  for (let row = 0; row < matrix.size; row++) {
    for (let col = 0; col < matrix.size; col++) {
      if (
        options?.showWatermark &&
        options.ecc &&
        !isFinderModule(row, col, matrix.size) &&
        isWatermarkCutout(row, col, matrix.size, true, options.ecc)
      ) {
        continue;
      }
      if (!matrix.data[row * matrix.size + col]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (col + quietZone) * scale + dx;
          const py = (row + quietZone) * scale + dy;
          const idx = (py * width + px) * 4;
          data[idx] = 24;
          data[idx + 1] = 24;
          data[idx + 2] = 27;
          data[idx + 3] = 255;
        }
      }
    }
  }
  return { data, width, height };
}

test('escapes special characters for Wi-Fi and vCard payloads', () => {
  assert.equal(escapeWifi('My;Net:Name,1\\2"'), 'My\\;Net\\:Name\\,1\\\\2\\"');
  assert.equal(escapeVCard('A, B; C\nD\\E'), 'A\\, B\\; C\\nD\\\\E');
});

test('builds valid payloads for all 7 QR types', () => {
  assert.equal(buildQrPayload('url', DEFAULT_QR_FIELDS), 'https://docupulse.app/download');
  assert.equal(buildQrPayload('text', DEFAULT_QR_FIELDS), 'DocuPulse local secure document token');
  assert.equal(
    buildQrPayload('wifi', { ...DEFAULT_QR_FIELDS, wifiSsid: 'Cafe;1', wifiPass: 'a:b', wifiSecurity: 'WPA', wifiHidden: true }),
    'WIFI:T:WPA;S:Cafe\\;1;P:a\\:b;H:true;;',
  );
  assert.equal(
    buildQrPayload('wifi', { ...DEFAULT_QR_FIELDS, wifiSsid: 'Guest', wifiSecurity: 'nopass', wifiHidden: false }),
    'WIFI:T:nopass;S:Guest;;',
  );
  assert.equal(
    buildQrPayload('contact', DEFAULT_QR_FIELDS),
    'BEGIN:VCARD\nVERSION:3.0\nFN:Dr. Aris Vance\nORG:DocuPulse\nTEL:+1 555-019-2834\nEMAIL:aris@docupulse.local\nEND:VCARD',
  );
  assert.equal(
    buildQrPayload('email', { ...DEFAULT_QR_FIELDS, emailTo: 'a@b.com', emailSubject: 'Hi there', emailBody: 'Test' }),
    'mailto:a@b.com?subject=Hi%20there&body=Test',
  );
  assert.equal(buildQrPayload('phone', { ...DEFAULT_QR_FIELDS, phone: '+1 (555) 019-2834' }), 'tel:+15550192834');
  assert.equal(
    buildQrPayload('location', DEFAULT_QR_FIELDS),
    'geo:37.7749,-122.4194?q=37.7749,-122.4194(San%20Francisco)',
  );
  assert.equal(buildQrPayload('location', { ...DEFAULT_QR_FIELDS, latitude: '999' }), '');
});

test('detects and summarizes QR payload types', () => {
  const cases: Array<[QRPayloadType, string]> = [
    ['url', 'https://example.com/docs'],
    ['wifi', 'WIFI:T:WPA;S:Studio;P:secret;;'],
    ['contact', 'BEGIN:VCARD\nVERSION:3.0\nFN:Alice\nEND:VCARD'],
    ['email', 'mailto:alice@example.com?subject=Hello'],
    ['phone', 'tel:+15551234567'],
    ['location', 'geo:37.7749,-122.4194'],
    ['text', 'Plain note'],
  ];
  for (const [expectedType, payload] of cases) {
    assert.equal(detectQrPayloadType(payload), expectedType);
    const summary = summarizeQrPayload(expectedType, payload);
    assert.ok(summary.title.length > 0);
  }
});

test('generated QR matrices decode accurately across all payload types and ECC levels', () => {
  const types: QRPayloadType[] = ['url', 'text', 'wifi', 'contact', 'email', 'phone', 'location'];
  const levels: QRErrorCorrection[] = ['L', 'M', 'Q', 'H'];

  for (const type of types) {
    const payload = buildQrPayload(type, DEFAULT_QR_FIELDS);
    for (const ecc of levels) {
      const matrix = generateQrMatrix(payload, ecc);
      const image = rasterizeMatrix(matrix, 4, 4);
      const decoded = decodeQrFromImageData(image.data, image.width, image.height);
      assert.equal(decoded, payload, `Round-trip failed for ${type} at ECC ${ecc}`);
    }
  }
});

test('QR code remains scannable with watermark cutout at H and Q error correction', () => {
  const payload = 'https://docupulse.app/download?ref=qr';
  for (const ecc of ['Q', 'H'] as QRErrorCorrection[]) {
    const matrix = generateQrMatrix(payload, ecc);
    const image = rasterizeMatrix(matrix, 5, 4, { showWatermark: true, ecc });
    const decoded = decodeQrFromImageData(image.data, image.width, image.height);
    assert.equal(decoded, payload, `Watermark round-trip failed at ECC ${ecc}`);
  }
});

test('dots style QR code decodes with jsQR at Q and H error correction', () => {
  const payload = 'https://docupulse.app/download';
  for (const ecc of ['Q', 'H'] as QRErrorCorrection[]) {
    const matrix = generateQrMatrix(payload, ecc);
    const scale = 12;
    const qz = 4;
    const total = matrix.size + qz * 2;
    const width = total * scale;
    const height = total * scale;
    const data = new Uint8ClampedArray(width * height * 4);
    data.fill(255);
    const put = (x: number, y: number) => {
      const idx = (y * width + x) * 4;
      data[idx] = 24; data[idx + 1] = 24; data[idx + 2] = 27; data[idx + 3] = 255;
    };
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (!isFinderModule(r, c, matrix.size) && isWatermarkCutout(r, c, matrix.size, true, ecc)) continue;
        if (!matrix.data[r * matrix.size + c]) continue;
        const x0 = (c + qz) * scale;
        const y0 = (r + qz) * scale;
        if (!isFinderModule(r, c, matrix.size)) {
          const cx = x0 + scale / 2;
          const cy = y0 + scale / 2;
          const rad = scale * 0.485;
          for (let y = y0; y < y0 + scale; y++) {
            for (let x = x0; x < x0 + scale; x++) {
              if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad ** 2) put(x, y);
            }
          }
          const rightFilled = c + 1 < matrix.size && !isFinderModule(r, c + 1, matrix.size) && !isWatermarkCutout(r, c + 1, matrix.size, true, ecc) && matrix.data[r * matrix.size + c + 1];
          const downFilled = r + 1 < matrix.size && !isFinderModule(r + 1, c, matrix.size) && !isWatermarkCutout(r + 1, c, matrix.size, true, ecc) && matrix.data[(r + 1) * matrix.size + c];
          if (rightFilled) {
            for (let y = Math.floor(cy - rad); y < Math.ceil(cy + rad); y++) {
              for (let x = Math.floor(cx); x < Math.ceil(cx + scale); x++) put(x, y);
            }
          }
          if (downFilled) {
            for (let y = Math.floor(cy); y < Math.ceil(cy + scale); y++) {
              for (let x = Math.floor(cx - rad); x < Math.ceil(cx + rad); x++) put(x, y);
            }
          }
        } else {
          for (let y = y0; y < y0 + scale; y++) {
            for (let x = x0; x < x0 + scale; x++) put(x, y);
          }
        }
      }
    }
    assert.equal(decodeQrFromImageData(data, width, height), payload, `Dots round-trip failed at ECC ${ecc}`);
  }
});

test('rejects empty payloads and oversized inputs clearly', () => {
  assert.throws(() => generateQrMatrix('', 'M'), /Enter content/);
  assert.throws(() => generateQrMatrix('x'.repeat(3000), 'H'), /exceeds max capacity/);
});

test('location and scan QR routes resolve properly', () => {
  assert.deepEqual(
    parseRoute(new URL(routeUrl({ screen: 'qr', type: 'location' }), 'https://example.test')),
    { screen: 'qr', type: 'location' },
  );
  assert.deepEqual(
    parseRoute(new URL('/qr/location', 'https://example.test')),
    { screen: 'qr', type: 'location' },
  );
  assert.deepEqual(
    parseRoute(new URL('/qr/scan', 'https://example.test')),
    { screen: 'qr-scan' },
  );
});
