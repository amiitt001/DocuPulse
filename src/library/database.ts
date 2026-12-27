import { Dexie, type Table } from 'dexie';
import type { DocItem } from '../types.ts';

export interface StoredFile extends DocItem {
  type: 'pdf' | 'image';
  created: number;
  bytes: number;
  thumbnail: Blob;
  pinned: boolean;
  nameKey: string;
}

interface Original {
  id: string;
  blob: Blob;
}

export function formatSize(bytes: number) {
  const unit = Math.min(3, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)));
  return `${Number((bytes / 1024 ** unit).toFixed(unit ? 2 : 0))} ${['B', 'KiB', 'MiB', 'GiB'][unit]}`;
}

export function storageTotals(files: StoredFile[]) {
  const result = { image: 0, pdf: 0, thumbnails: 0, total: 0 };
  for (const file of files) {
    result[file.type] += file.bytes;
    result.thumbnails += file.thumbnail.size;
    result.total += file.bytes + file.thumbnail.size;
  }
  return result;
}

export type Category = 'all' | 'pdf' | 'image' | 'pinned';
export type Order = 'newest' | 'name' | 'size';

export function selectFiles(files: StoredFile[], query: string, category: Category, order: Order) {
  const needle = query.trim().normalize().toLowerCase();
  return files.filter(file =>
    file.nameKey.includes(needle) &&
    (category === 'all' || (category === 'pinned' ? file.pinned : file.type === category))
  ).sort((a, b) => {
    if (order === 'size') return b.bytes - a.bytes;
    if (order === 'name') return a.filename.localeCompare(b.filename, undefined, { numeric: true });
    return b.created - a.created;
  });
}

function validName(name: string) {
  const clean = name.trim().normalize();
  if (!clean || /^[. ]+$|[\\/\x00-\x1f]/.test(clean)) throw new Error('Enter a valid filename.');
  return clean;
}

export class Library extends Dexie {
  files!: Table<StoredFile, string>;
  originals!: Table<Original, string>;

  constructor(name = 'DocuPulse') {
    super(name);
    this.version(1).stores({ files: 'id, &nameKey, created', originals: 'id' });
  }

  async read(id: string) {
    const original = await this.originals.get(id);
    if (!original) throw new Error('The original file is unavailable.');
    return original.blob;
  }

  async save(name: string, blob: Blob, type: StoredFile['type'], pages: number, thumbnail: Blob) {
    if (!blob.size || !thumbnail.size || !Number.isSafeInteger(pages) || pages < 1) {
      throw new Error('Invalid document or thumbnail.');
    }
    const base = validName(name);
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const extension = base.slice(stem.length);
    return this.transaction('rw', this.files, this.originals, async () => {
      let filename = base;
      let n = 2;
      while (await this.files.where('nameKey').equals(filename.toLowerCase()).count()) {
        filename = `${stem} (${n++})${extension}`;
      }
      const created = Date.now();
      const file: StoredFile = {
        id: crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-'), filename, nameKey: filename.toLowerCase(),
        bytes: blob.size, size: formatSize(blob.size), type, pages, thumbnail,
        created, date: new Date(created).toLocaleDateString(), pinned: false,
      };
      await this.files.add(file);
      await this.originals.add({ id: file.id, blob });
      return file;
    });
  }

  async rename(id: string, name: string) {
    const filename = validName(name);
    const nameKey = filename.toLowerCase();
    return this.transaction('rw', this.files, async () => {
      const file = await this.files.get(id);
      if (!file) throw new Error('File no longer exists.');
      const dot = file.nameKey.lastIndexOf('.');
      if (dot > 0 && (!nameKey.endsWith(file.nameKey.slice(dot)) || nameKey.length <= file.nameKey.length - dot)) {
        throw new Error('Keep the original file extension.');
      }
      const existing = await this.files.where({ nameKey }).first();
      if (existing && existing.id !== id) throw new Error('That name is already in use.');
      await this.files.update(id, { filename, nameKey });
    });
  }

  duplicate(id: string) {
    return this.transaction('rw', this.files, this.originals, async () => {
      const file = await this.files.get(id);
      if (!file) throw new Error('File no longer exists.');
      return this.save(file.filename, await this.read(id), file.type, file.pages, file.thumbnail);
    });
  }

  remove(id: string) {
    return this.transaction('rw', this.files, this.originals, async () => {
      await this.files.delete(id);
      await this.originals.delete(id);
    });
  }
}

export const library = new Library();

export function describeError(error: unknown) {
  if (error instanceof Error) {
    if (error.name === 'QuotaExceededError') return 'Storage is full. Free space and try again.';
    if (error.name === 'PasswordException') return 'Password-protected PDFs are unsupported.';
    return error.message;
  }
  return 'Could not access the local library.';
}
