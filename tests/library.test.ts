import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Library, selectFiles, storageTotals, formatSize } from '../src/library/database.ts';

const original = new Blob(['example'], { type: 'application/pdf' });
const thumb = new Blob(['img'], { type: 'image/webp' });

test('originals, thumbnail, rename and pin persist across connections', async t => {
  const name = crypto.randomUUID();
  const db = new Library(name);
  const saved = await db.save('A.pdf', original, 'pdf', 2, thumb);
  await db.rename(saved.id, 'Report.pdf');
  await db.files.update(saved.id, { pinned: true });
  db.close();
  const reopened = new Library(name);
  t.after(() => reopened.delete());
  const [file] = await reopened.files.toArray();
  assert.equal(file.filename, 'Report.pdf');
  assert.equal(file.pinned, true);
  assert.equal(file.pages, 2);
  assert.equal(await file.thumbnail.text(), 'img');
  assert.equal(await (await reopened.read(file.id)).text(), 'example');
});

test('duplicate and concurrent imports get unique names, deleting the source preserves copies', async t => {
  const db = new Library(crypto.randomUUID());
  t.after(() => db.delete());
  const file = await db.save('A.pdf', original, 'pdf', 2, thumb);
  const copies = await Promise.all([db.duplicate(file.id), db.duplicate(file.id)]);
  assert.deepEqual(copies.map(f => f.filename).sort(), ['A (2).pdf', 'A (3).pdf']);
  await assert.rejects(db.rename(file.id, 'a (2).pdf'), /already/);
  await assert.rejects(db.rename(file.id, '  '), /valid/);
  await assert.rejects(db.rename(file.id, 'A.png'), /extension/);
  await db.remove(file.id);
  await assert.rejects(db.read(file.id), /unavailable/);
  assert.equal(await db.files.count(), 2);
  assert.equal(await db.originals.count(), 2);
  assert.equal(await (await db.read(copies[0].id)).text(), 'example');
});

test('failed binary writes roll back metadata', async t => {
  const db = new Library(crypto.randomUUID());
  t.after(() => db.delete());
  db.originals.hook('creating', () => { throw new Error('write failed'); });
  await assert.rejects(db.save('A.pdf', original, 'pdf', 2, thumb), /write failed/);
  assert.equal(await db.files.count(), 0);
});

test('search combines with filters and sort, storage includes thumbnails', async t => {
  const db = new Library(crypto.randomUUID());
  t.after(() => db.delete());
  const pdf = await db.save('Zebra.pdf', original, 'pdf', 1, thumb);
  const image = await db.save('Apple.jpg', thumb, 'image', 1, thumb);
  image.pinned = true;
  const files = [image, pdf];
  assert.deepEqual(selectFiles(files, ' BRa ', 'pdf', 'name'), [pdf]);
  assert.deepEqual(selectFiles(files, '', 'pinned', 'newest'), [image]);
  assert.deepEqual(selectFiles(files, 'apple', 'pdf', 'size'), []);
  assert.deepEqual(selectFiles(files, '', 'all', 'size'), [pdf, image]);
  assert.deepEqual(selectFiles(files, '', 'all', 'name'), [image, pdf]);
  assert.deepEqual(storageTotals(files), { image: 3, pdf: 7, thumbnails: 6, total: 16 });
  assert.equal(formatSize(1024), '1 KiB');
});
