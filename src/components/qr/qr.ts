import QRCode from 'qrcode';
import jsQR from 'jsqr';
import type { QRErrorCorrection, QRModuleStyle, QRPayloadType } from '../../types.ts';

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface QrFields {
  url: string;
  text: string;
  wifiSsid: string;
  wifiPass: string;
  wifiSecurity: WifiSecurity;
  wifiHidden: boolean;
  contactName: string;
  contactOrg: string;
  contactPhone: string;
  contactEmail: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  phone: string;
  latitude: string;
  longitude: string;
  locationLabel: string;
}

export const DEFAULT_QR_FIELDS: QrFields = {
  url: 'https://docupulse.app/download',
  text: 'DocuPulse local secure document token',
  wifiSsid: 'Office-Guest',
  wifiPass: 'securePassword123',
  wifiSecurity: 'WPA',
  wifiHidden: false,
  contactName: 'Dr. Aris Vance',
  contactOrg: 'DocuPulse',
  contactPhone: '+1 555-019-2834',
  contactEmail: 'aris@docupulse.local',
  emailTo: 'aris@docupulse.local',
  emailSubject: 'DocuPulse Export',
  emailBody: '',
  phone: '+1 555-019-2834',
  latitude: '37.7749',
  longitude: '-122.4194',
  locationLabel: 'San Francisco',
};

export const QR_MAX_BYTES: Record<QRErrorCorrection, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildQrPayload(type: QRPayloadType, fields: QrFields): string {
  switch (type) {
    case 'url':
      return fields.url.trim();
    case 'text':
      return fields.text;
    case 'wifi': {
      const ssid = fields.wifiSsid.trim();
      if (!ssid) return '';
      const passPart =
        fields.wifiSecurity !== 'nopass'
          ? `P:${escapeWifi(fields.wifiPass)};`
          : '';
      const hiddenPart = fields.wifiHidden ? 'H:true;' : '';
      return `WIFI:T:${fields.wifiSecurity};S:${escapeWifi(ssid)};${passPart}${hiddenPart};`;
    }
    case 'contact': {
      const name = fields.contactName.trim();
      const org = fields.contactOrg.trim();
      const phone = fields.contactPhone.trim();
      const email = fields.contactEmail.trim();
      if (!name && !org && !phone && !email) return '';
      const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
      if (name) lines.push(`FN:${escapeVCard(name)}`);
      if (org) lines.push(`ORG:${escapeVCard(org)}`);
      if (phone) lines.push(`TEL:${escapeVCard(phone)}`);
      if (email) lines.push(`EMAIL:${escapeVCard(email)}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'email': {
      const to = fields.emailTo.trim();
      if (!to) return '';
      const params: string[] = [];
      if (fields.emailSubject.trim()) {
        params.push(`subject=${encodeURIComponent(fields.emailSubject.trim())}`);
      }
      if (fields.emailBody.trim()) {
        params.push(`body=${encodeURIComponent(fields.emailBody.trim())}`);
      }
      return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}${params.length ? '?' + params.join('&') : ''}`;
    }
    case 'phone': {
      const cleaned = fields.phone.replace(/[^\d+*#]/g, '');
      return cleaned ? `tel:${cleaned}` : '';
    }
    case 'location': {
      const lat = fields.latitude.trim();
      const lng = fields.longitude.trim();
      if (!lat || !lng) return '';
      const latNum = Number(lat);
      const lngNum = Number(lng);
      if (!Number.isFinite(latNum) || !Number.isFinite(lngNum) || Math.abs(latNum) > 90 || Math.abs(lngNum) > 180) {
        return '';
      }
      const label = fields.locationLabel.trim();
      return label
        ? `geo:${latNum},${lngNum}?q=${latNum},${lngNum}(${encodeURIComponent(label)})`
        : `geo:${latNum},${lngNum}`;
    }
    default:
      return fields.url.trim();
  }
}

export function detectQrPayloadType(payload: string): QRPayloadType {
  const trimmed = payload.trim();
  if (/^https?:\/\//i.test(trimmed)) return 'url';
  if (/^WIFI:/i.test(trimmed)) return 'wifi';
  if (/^BEGIN:VCARD/i.test(trimmed)) return 'contact';
  if (/^mailto:/i.test(trimmed)) return 'email';
  if (/^tel:/i.test(trimmed)) return 'phone';
  if (/^geo:/i.test(trimmed)) return 'location';
  return 'text';
}

export function summarizeQrPayload(type: QRPayloadType, payload: string): { title: string; subtitle: string } {
  switch (type) {
    case 'url': {
      try {
        const u = new URL(payload);
        return { title: u.hostname, subtitle: payload };
      } catch {
        return { title: 'Website Link', subtitle: payload };
      }
    }
    case 'wifi': {
      const ssidMatch = payload.match(/S:((?:\\.|[^;])*)/);
      const ssid = ssidMatch ? ssidMatch[1].replace(/\\(.)/g, '$1') : 'Wi-Fi Network';
      const secMatch = payload.match(/T:([^;]*)/);
      const sec = secMatch?.[1] === 'nopass' ? 'Open' : (secMatch?.[1] || 'WPA');
      return { title: ssid, subtitle: `Wi-Fi • ${sec}` };
    }
    case 'contact': {
      const fnMatch = payload.match(/^FN:(.+)$/m);
      const name = fnMatch ? fnMatch[1].replace(/\\n/g, ' ').replace(/\\(.)/g, '$1') : 'Contact Card';
      const telMatch = payload.match(/^TEL:(.+)$/m);
      const emailMatch = payload.match(/^EMAIL:(.+)$/m);
      return { title: name, subtitle: telMatch?.[1] || emailMatch?.[1] || 'vCard 3.0' };
    }
    case 'email': {
      const addr = payload.replace(/^mailto:/i, '').split('?')[0];
      return { title: decodeURIComponent(addr) || 'Email', subtitle: payload };
    }
    case 'phone': {
      const num = payload.replace(/^tel:/i, '');
      return { title: num || 'Phone', subtitle: 'Telephone number' };
    }
    case 'location': {
      const coords = payload.replace(/^geo:/i, '').split('?')[0];
      return { title: 'Location Pin', subtitle: coords };
    }
    default:
      return {
        title: payload.length > 32 ? payload.slice(0, 32) + '…' : payload || 'Text',
        subtitle: `${new TextEncoder().encode(payload).length} bytes`,
      };
  }
}

export interface QrMatrix {
  size: number;
  version: number;
  data: Uint8Array;
}

export function generateQrMatrix(payload: string, ecc: QRErrorCorrection): QrMatrix {
  if (!payload) {
    throw new Error('Enter content to generate a QR code.');
  }
  const byteLength = new TextEncoder().encode(payload).length;
  const maxBytes = QR_MAX_BYTES[ecc];
  if (byteLength > maxBytes) {
    throw new Error(`Payload exceeds max capacity (${maxBytes} bytes) for ECC level ${ecc}.`);
  }
  const qr = QRCode.create(payload, { errorCorrectionLevel: ecc });
  return {
    size: qr.modules.size,
    version: qr.version,
    data: new Uint8Array(qr.modules.data),
  };
}

export function isFinderModule(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= size - 7;
  const inBottomLeft = row >= size - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

export function isWatermarkCutout(
  row: number,
  col: number,
  size: number,
  showWatermark: boolean,
  ecc: QRErrorCorrection,
): boolean {
  if (!showWatermark) return false;
  // Keep cutout conservative so the QR stays reliably scannable.
  const radiusRatio = ecc === 'H' ? 0.13 : ecc === 'Q' ? 0.105 : 0.085;
  const center = (size - 1) / 2;
  const radius = size * radiusRatio;
  const dx = col - center;
  const dy = row - center;
  return dx * dx + dy * dy <= radius * radius;
}

export function decodeQrFromImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return result?.data ?? null;
}

export function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  matrix: QrMatrix,
  options: {
    moduleStyle: QRModuleStyle;
    showWatermark: boolean;
    ecc: QRErrorCorrection;
    pixelSize?: number;
    quietZone?: number;
    foreground?: string;
    background?: string;
  },
): void {
  const {
    moduleStyle,
    showWatermark,
    ecc,
    pixelSize = 1024,
    quietZone = 4,
    foreground = '#18181b',
    background = '#ffffff',
  } = options;

  const totalModules = matrix.size + quietZone * 2;
  const cell = pixelSize / totalModules;
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create canvas context.');

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, pixelSize, pixelSize);
  ctx.fillStyle = foreground;

  const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  };

  // Keep finder patterns crisp so the 1:1:3:1:1 timing ratio stays reliable on all scanners.
  const drawFinder = (startRow: number, startCol: number) => {
    const x = (startCol + quietZone) * cell;
    const y = (startRow + quietZone) * cell;
    const outerRadius = moduleStyle === 'dots' ? cell * 0.6 : moduleStyle === 'smooth' ? cell * 0.4 : 0;
    const innerRadius = moduleStyle === 'dots' ? cell * 0.35 : moduleStyle === 'smooth' ? cell * 0.25 : 0;
    const dotRadius = moduleStyle === 'dots' ? cell * 0.35 : moduleStyle === 'smooth' ? cell * 0.2 : 0;

    ctx.fillStyle = foreground;
    drawRoundedRect(x, y, cell * 7, cell * 7, outerRadius);
    ctx.fillStyle = background;
    drawRoundedRect(x + cell, y + cell, cell * 5, cell * 5, innerRadius);
    ctx.fillStyle = foreground;
    drawRoundedRect(x + cell * 2, y + cell * 2, cell * 3, cell * 3, dotRadius);
  };

  drawFinder(0, 0);
  drawFinder(0, matrix.size - 7);
  drawFinder(matrix.size - 7, 0);

  // Draw data modules.
  for (let row = 0; row < matrix.size; row++) {
    for (let col = 0; col < matrix.size; col++) {
      if (isFinderModule(row, col, matrix.size)) continue;
      if (isWatermarkCutout(row, col, matrix.size, showWatermark, ecc)) continue;
      if (!matrix.data[row * matrix.size + col]) continue;

      const x = (col + quietZone) * cell;
      const y = (row + quietZone) * cell;

      if (moduleStyle === 'dots') {
        const radius = cell * 0.485;
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, radius, 0, Math.PI * 2);
        ctx.fill();
        // Connect adjacent orthogonal dots so timing and data runs stay readable on all scanners.
        const rightFilled = col + 1 < matrix.size && !isFinderModule(row, col + 1, matrix.size) && !isWatermarkCutout(row, col + 1, matrix.size, showWatermark, ecc) && matrix.data[row * matrix.size + col + 1];
        const downFilled = row + 1 < matrix.size && !isFinderModule(row + 1, col, matrix.size) && !isWatermarkCutout(row + 1, col, matrix.size, showWatermark, ecc) && matrix.data[(row + 1) * matrix.size + col];
        if (rightFilled) ctx.fillRect(x + cell / 2, y + cell / 2 - radius, cell, radius * 2);
        if (downFilled) ctx.fillRect(x + cell / 2 - radius, y + cell / 2, radius * 2, cell);
      } else if (moduleStyle === 'smooth') {
        drawRoundedRect(x, y, cell + 0.25, cell + 0.25, cell * 0.24);
      } else {
        // Tiny overlap avoids hairline anti-aliasing gaps between square modules.
        ctx.fillRect(x, y, cell + 0.35, cell + 0.35);
      }
    }
  }

  // Optional center logo watermark (scaled to stay inside cutout).
  if (showWatermark) {
    const center = pixelSize / 2;
    const badgeRatio = ecc === 'H' ? 0.115 : ecc === 'Q' ? 0.095 : 0.075;
    const outerR = matrix.size * cell * badgeRatio;
    const innerR = outerR * 0.82;

    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.arc(center, center, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = foreground;
    ctx.beginPath();
    ctx.arc(center, center, innerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = background;
    ctx.lineWidth = Math.max(2, innerR * 0.16);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const s = innerR * 0.55;
    ctx.beginPath();
    ctx.moveTo(center - s, center);
    ctx.lineTo(center - s * 0.45, center + s * 0.35);
    ctx.lineTo(center, center - s * 0.55);
    ctx.lineTo(center + s * 0.45, center + s * 0.2);
    ctx.lineTo(center + s, center);
    ctx.stroke();
  }
}
