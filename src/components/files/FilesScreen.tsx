import { useRef, useState } from 'react';
import { EllipsisVertical, Grid2X2, List, Pin, Plus, Search } from 'lucide-react';
import type { DocItem } from '../../types';
import { useSync } from '../../context/SyncContext';
import { library, formatSize, describeError, selectFiles, type Category, type Order } from '../../library/database';
import { importFile, download } from '../../library/media';
import { Thumbnail } from './Thumbnail';

interface FilesScreenProps {
  onOpenFile: (file: DocItem) => void;
  onShowToast: (msg: string) => void;
}

export function FilesScreen({ onOpenFile, onShowToast }: FilesScreenProps) {
  const { files, totals, openCacheModal } = useSync();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [order, setOrder] = useState<Order>('newest');
  const [grid, setGrid] = useState(false);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const current = files.find(file => file.id === selected);
  const visible = selectFiles(files, query, category, order);

  async function run(action: () => Promise<unknown>, message: string) {
    dialog.current?.close();
    setError('');
    setBusy('Working…');
    try {
      await action();
      onShowToast(message);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy('');
    }
  }

  async function add(batch: File[]) {
    const failures: string[] = [];
    setError('');
    for (const [index, file] of batch.entries()) {
      setBusy(`Importing ${index + 1} of ${batch.length}…`);
      try {
        await importFile(file);
      } catch (err) {
        failures.push(`${file.name} — ${describeError(err)}`);
      }
    }
    setBusy('');
    setError(failures.join('\n'));
    if (batch.length > failures.length) {
      setQuery('');
      setCategory('all');
      setOrder('newest');
      onShowToast(`Imported ${batch.length - failures.length} of ${batch.length}`);
    }
  }

  return (
    <section className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-20 md:pt-24 pb-32">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Files</h1>
          <button onClick={openCacheModal} className="text-xs text-zinc-600 underline underline-offset-2">
            {files.length} files • {formatSize(totals.total)} stored locally
          </button>
        </div>
        <input type="file" multiple hidden ref={input} accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={event => {
            const batch = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (batch.length) void add(batch);
          }} />
        <button disabled={!!busy} onClick={() => input.current?.click()}
          className="flex items-center gap-1 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
          <Plus size={17} /> Import
        </button>
      </div>
      {busy && <p role="status" className="text-sm">{busy}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm break-words whitespace-pre-line text-red-900">{error}</p>}
      <label className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3">
        <Search size={17} className="text-zinc-400" />
        <input type="search" className="h-11 w-full text-sm" placeholder="Search filenames" aria-label="Search filenames"
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <select aria-label="Filter files" className="rounded-lg border border-zinc-200 bg-white p-2"
          value={category} onChange={e => setCategory(e.target.value as Category)}>
          <option value="all">All files</option><option value="pdf">PDFs</option>
          <option value="image">Images</option><option value="pinned">Pinned</option>
        </select>
        <select aria-label="Sort files" className="rounded-lg border border-zinc-200 bg-white p-2"
          value={order} onChange={e => setOrder(e.target.value as Order)}>
          <option value="newest">Newest first</option><option value="name">Name A–Z</option>
          <option value="size">Largest first</option>
        </select>
        <button aria-label={grid ? 'List view' : 'Grid view'} className="ml-auto p-2" onClick={() => setGrid(!grid)}>
          {grid ? <List size={18} /> : <Grid2X2 size={18} />}
        </button>
      </div>
      {!visible.length && (
        <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-12 text-center">
          <h2 className="font-semibold">{files.length ? 'No matching files' : 'Your library is empty'}</h2>
          <p className="mt-2 text-sm text-zinc-500">{files.length ? 'Try another name or filter.' : 'Import PDFs, JPEGs, PNGs or WebP images. Copies stay in this browser.'}</p>
        </div>
      )}
      <div className={grid ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4' : 'space-y-2'}>
        {visible.map(file => (
          <article key={file.id} className="relative flex min-w-0 items-center rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
            <button onClick={() => onOpenFile(file)} className={`flex min-w-0 flex-1 gap-3 text-left ${grid ? 'flex-col' : 'items-center'}`}>
              <div className={grid ? 'h-32 w-full bg-zinc-50' : 'h-14 w-12 shrink-0 bg-zinc-50'}>
                <Thumbnail blob={file.thumbnail} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold" title={file.filename}>
                  {file.pinned && <Pin size={12} className="mr-1 inline" />}{file.filename}
                </div>
                <p className="mt-1 text-xs text-zinc-500">{file.type === 'pdf' ? `${file.pages} pg` : 'Image'} • {file.size}</p>
                <p className="text-xs text-zinc-500">{file.date}</p>
              </div>
            </button>
            <button aria-label={`Actions for ${file.filename}`} disabled={!!busy}
              className={`rounded-full bg-white p-2 hover:bg-zinc-100 ${grid ? 'absolute top-2 right-2' : ''}`}
              onClick={() => { setSelected(file.id); dialog.current?.showModal(); }}>
              <EllipsisVertical size={18} />
            </button>
          </article>
        ))}
      </div>
      <dialog ref={dialog} aria-label="File actions" className="m-auto w-[90%] max-w-sm rounded-2xl p-5 backdrop:bg-black/40">
        {current ? (
          <div className="flex flex-col gap-1 text-sm [&>button]:rounded-xl [&>button]:p-3 [&>button]:text-left [&>button:hover]:bg-zinc-100">
            <h2 className="mb-2 break-all font-bold">{current.filename}</h2>
            <button onClick={() => {
              const name = window.prompt('Rename file', current.filename);
              if (name !== null) void run(() => library.rename(current.id, name), 'File renamed');
            }}>Rename</button>
            <button onClick={() => run(() => library.duplicate(current.id), 'Copy created')}>Duplicate</button>
            <button onClick={() => run(() => library.files.update(current.id, { pinned: !current.pinned }),
              current.pinned ? 'Unpinned' : 'Pinned')}>{current.pinned ? 'Unpin' : 'Pin'}</button>
            <button onClick={() => run(() => download(current), 'Download started')}>Download original</button>
            <button className="text-red-700" onClick={() => {
              if (window.confirm(`Delete “${current.filename}” from this browser? This cannot be undone.`)) {
                void run(() => library.remove(current.id), 'File deleted');
              }
            }}>Delete</button>
          </div>
        ) : <p>File unavailable</p>}
        <button onClick={() => dialog.current?.close()} className="mt-2 w-full rounded-xl bg-zinc-100 p-3 text-sm font-semibold">Close</button>
      </dialog>
    </section>
  );
}
