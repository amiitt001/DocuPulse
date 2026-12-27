import type { QRItem, QRPayloadType } from '../../types.ts';
import { summarizeQrPayload } from './qr.ts';

const STORAGE_KEY = 'docupulse.qr.history.v1';
const MAX_ENTRIES = 25;

export function loadQrHistory(): QRItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QRItem =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.subtitle === 'string' &&
        typeof item.type === 'string' &&
        typeof item.payload === 'string' &&
        typeof item.date === 'string',
    );
  } catch {
    return [];
  }
}

function persistQrHistory(items: QRItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ENTRIES)));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function addQrHistoryEntry(type: QRPayloadType, payload: string): QRItem[] {
  const trimmed = payload.trim();
  if (!trimmed) return loadQrHistory();
  const existing = loadQrHistory().filter((item) => item.payload !== trimmed);
  const { title, subtitle } = summarizeQrPayload(type, trimmed);
  const entry: QRItem = {
    id: crypto.randomUUID?.() ?? String(Date.now()),
    title,
    subtitle,
    type,
    payload: trimmed,
    date: new Date().toLocaleDateString(),
  };
  const next = [entry, ...existing].slice(0, MAX_ENTRIES);
  persistQrHistory(next);
  return next;
}

export function removeQrHistoryEntry(id: string): QRItem[] {
  const next = loadQrHistory().filter((item) => item.id !== id);
  persistQrHistory(next);
  return next;
}

export function clearQrHistory(): QRItem[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore errors.
  }
  return [];
}
