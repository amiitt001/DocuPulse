import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, routeUrl, openFile, shortcut, type Route } from '../src/navigation.ts';
import { createPages, scanDraft } from '../src/documents.ts';
import type { DocItem } from '../src/types.ts';

const INITIAL_FILES: DocItem[] = [
  { ...scanDraft(3), id: 'a' },
  { ...scanDraft(1), id: 'b', type: 'qr', qrType: 'wifi' },
];

const pdf = INITIAL_FILES.find(file => file.type === 'pdf')!;
const qr = INITIAL_FILES.find(file => file.type === 'qr')!;

test('each PDF opens by stable ID, including after a rename', () => {
  for (const file of INITIAL_FILES.filter(file => file.type === 'pdf')) {
    assert.deepEqual(openFile({ ...file, filename: 'renamed.pdf' }), {
      screen: 'viewer', fileId: file.id,
    });
  }
});

test('feature and document links survive a reload', () => {
  const routes: Route[] = [
    { screen: 'home' }, { screen: 'pdf' }, { screen: 'qr-tools' }, { screen: 'qr', type: 'wifi' },
    { screen: 'scanner' }, { screen: 'gallery' }, { screen: 'settings' }, { screen: 'files' },
    { screen: 'pdf-open' }, { screen: 'pdf-edit' }, { screen: 'merge' }, { screen: 'qr-scan' },
    { screen: 'viewer', fileId: 'a-123', page: 3, editPage: 4 }, { screen: 'edit-pdf', fileId: 'a' },
  ];
  for (const route of routes) {
    assert.deepEqual(parseRoute(new URL(routeUrl(route), 'https://example.test')), route);
  }
});

test('invalid links and page numbers fall back safely', () => {
  const read = (path: string) => parseRoute(new URL(path, 'https://example.test'));
  assert.deepEqual(read('/pdf/'), { screen: 'pdf' });
  assert.deepEqual(read('/qr'), { screen: 'qr-tools' });
  assert.deepEqual(read('/unknown'), { screen: 'home' });
  assert.deepEqual(read('/pdf/view/a?page=-2&edit=0'), { screen: 'viewer', fileId: 'a' });
});

test('QR files and shortcuts preserve the requested payload type', () => {
  assert.deepEqual(openFile(qr), { screen: 'qr', type: 'wifi' });
  assert.deepEqual(shortcut('qr', [], 'contact'), { screen: 'qr', type: 'contact' });
});

test('shortcuts skip incompatible files and handle empty libraries', () => {
  assert.deepEqual(shortcut('viewer', []), { screen: 'files' });
  assert.deepEqual(shortcut('edit-pdf', [qr]), { screen: 'files' });
  assert.deepEqual(shortcut('edit-pdf', [qr, pdf]), { screen: 'edit-pdf', fileId: pdf.id });
});

test('scan previews create independent pages for the batch size', () => {
  const draft = scanDraft(3);
  const pages = createPages(draft.pages);
  assert.deepEqual(pages.map(page => page.pageNum), [1, 2, 3]);
  pages[0].rotation = 90;
  assert.equal(pages[1].rotation, 0);
  assert.equal(createPages(1)[0].rotation, 0);
});
