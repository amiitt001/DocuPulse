import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, Camera, Check, ChevronLeft, ChevronRight, Crop, Grid3X3, Images,
  Plus, RefreshCw, SwitchCamera, Trash2, Zap, ZapOff,
} from 'lucide-react';
import { PerspectiveCropScreen, type ScanPage } from '../crop/PerspectiveCropScreen';
import { Thumbnail } from '../files/Thumbnail';
import { useCamera } from './useCamera';
import { capture, galleryPage } from './camera';
import { scanFile, updatePages } from '../../library/scans';
import { describeError } from '../../library/database';
import { importFile } from '../../library/media';

interface CameraScannerProps {
  galleryOnly: boolean;
  onBack: () => void;
  onSaved: (filename: string) => void;
}

const control = 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2.5 text-sm font-semibold active:scale-95 disabled:opacity-40';

export function CameraScannerScreen({ galleryOnly, onBack, onSaved }: CameraScannerProps) {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [editing, setEditing] = useState(false);
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState(false);
  const [replacement, setReplacement] = useState<number | null>(null);
  const [batch, setBatch] = useState(true);
  const [grid, setGrid] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState(() => 'Scan ' + new Date().toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '-'));
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useCamera(!review && !galleryOnly);

  useEffect(() => {
    if (!pages.length) return;
    const preventLoss = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [pages.length]);

  function back() {
    setError('');
    if (replacement !== null) {
      setReplacement(null);
      setReview(true);
    } else if (review) {
      setBatch(true);
      setReview(false);
    } else if (!pages.length || window.confirm('Discard all unsaved pages?')) {
      onBack();
    }
  }

  async function add(files?: File[]) {
    if (busy || (files && !files.length)) return;
    setBusy(files ? 'Reading photos…' : 'Capturing…');
    setError('');
    try {
      const additions: Blob[] = [];
      if (files) {
        for (const file of files) additions.push(await galleryPage(file));
      } else {
        additions.push(await capture(camera.video.current!));
      }
      const next = updatePages(pages, additions.map(original => ({ original, output: original })), replacement);
      setPages(next);
      setIndex(replacement ?? next.length - 1);
      setReview(!batch || replacement !== null || !!files);
      setReplacement(null);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy('');
    }
  }

  function remove() {
    if (!window.confirm(`Remove page ${index + 1} from this scan?`)) return;
    const next = pages.filter((_, i) => i !== index);
    setPages(next);
    setIndex(Math.max(0, Math.min(index, next.length - 1)));
    if (!next.length) setReview(false);
    setError('');
  }

  async function save(format: 'pdf' | 'jpg') {
    setBusy('Saving to Files…');
    setError('');
    try {
      const file = await importFile(await scanFile(pages.map(page => page.output), name, format));
      onSaved(file.filename);
    } catch (err) {
      setError(describeError(err));
      setBusy('');
    }
  }

  if (editing) return (
    <PerspectiveCropScreen page={pages[index]} number={index + 1}
      onCancel={() => setEditing(false)}
      onApply={page => {
        setPages(updatePages(pages, [page], index));
        setEditing(false);
        setError('');
      }}
    />
  );

  return (
    <section data-camera={!galleryOnly && !review} className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-2">
        <button aria-label="Back" className={control} disabled={!!busy} onClick={back}><ArrowLeft size={19} /></button>
        <h1 className="text-base font-bold">
          {review ? 'Review scan' : replacement !== null ? `Retake page ${replacement + 1}` : galleryOnly ? 'Images to PDF' : 'Scan document'}
        </h1>
        <span className="text-xs font-semibold text-zinc-600">{pages.length} {pages.length === 1 ? 'page' : 'pages'}</span>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm break-words text-red-900">{error}</p>}
      {busy && <p role="status" className="text-center text-sm">{busy}</p>}
      {review ? (
        <>
          <div className="h-[43dvh] rounded-2xl bg-zinc-100 p-2">
            <Thumbnail blob={pages[index].output} />
          </div>
          <div className="flex items-center justify-center gap-4 text-sm font-semibold">
            <button aria-label="Previous page" className={control} disabled={!!busy || !index} onClick={() => setIndex(index - 1)}>
              <ChevronLeft size={18} />
            </button>
            <span aria-live="polite">Page {index + 1} of {pages.length}</span>
            <button aria-label="Next page" className={control} disabled={!!busy || index === pages.length - 1} onClick={() => setIndex(index + 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <fieldset disabled={!!busy} className="flex flex-wrap justify-center gap-2">
            <button className={control} onClick={() => setEditing(true)}><Crop size={15} />Crop & enhance</button>
            <button className={control} onClick={() => { setReplacement(index); setReview(false); setError(''); }}>
              <RefreshCw size={15} />{galleryOnly ? 'Replace' : 'Retake'}
            </button>
            <button className={control} onClick={remove}><Trash2 size={15} />Remove</button>
            <button className={control} onClick={back}><Plus size={15} />Add page</button>
          </fieldset>
          <label className="text-xs font-semibold text-zinc-600">
            Scan name
            <input className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-base text-zinc-900"
              value={name} disabled={!!busy} onChange={event => setName(event.target.value)} />
          </label>
          <div className="flex gap-2">
            {pages.length === 1 && (
              <button className={control} disabled={!!busy} onClick={() => save('jpg')}>Save JPEG</button>
            )}
            <button className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 p-3 text-sm font-semibold text-white disabled:opacity-50"
              disabled={!!busy} onClick={() => save('pdf')}><Check size={17} />Save PDF</button>
          </div>
          <p className="text-center text-xs text-zinc-500">Pages stay unsaved until you save to Files.</p>
        </>
      ) : (
        <>
          <input ref={gallery} type="file" hidden multiple={batch && replacement === null}
              accept="image/jpeg,image/png,image/webp" onChange={event => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                void add(files);
              }} />
          {galleryOnly ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-zinc-300 px-4 text-center">
              <Images size={36} />
              <p className="text-sm">{replacement !== null ? 'Choose one replacement image.' : 'Choose JPEG, PNG or WebP images in page order.'}</p>
              <button className={control} disabled={!!busy} onClick={() => gallery.current?.click()}>Choose photos</button>
              {!!pages.length && <button className={control} disabled={!!busy} onClick={() => {
                setReplacement(null);
                setReview(true);
              }}>Review</button>}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {!pages.length ? (
                  <div className="flex rounded-full bg-zinc-100 p-1">
                    {['Single', 'Batch'].map(mode => (
                      <button key={mode} disabled={!!busy} aria-pressed={batch === (mode === 'Batch')}
                        className="rounded-full px-3 py-1.5 text-xs font-bold aria-pressed:bg-zinc-900 aria-pressed:text-white"
                        onClick={() => setBatch(mode === 'Batch')}>{mode}</button>
                    ))}
                  </div>
                ) : <span className="text-xs font-semibold">{replacement !== null ? 'Replace one page' : 'Batch scan'}</span>}
                <div className="flex gap-1.5">
                  {camera.hasTorch && (
                    <button aria-label="Torch" aria-pressed={camera.torch} className={control}
                      disabled={!!busy} onClick={camera.toggleTorch}>
                      {camera.torch ? <Zap size={18} /> : <ZapOff size={18} />}
                    </button>
                  )}
                  <button aria-label="Alignment grid" aria-pressed={grid} className={control + ' aria-pressed:bg-zinc-300'} onClick={() => setGrid(!grid)}>
                    <Grid3X3 size={18} />
                  </button>
                  <button aria-label="Switch camera" className={control} disabled={!camera.canSwitch || !!busy} onClick={camera.switchCamera}>
                    <SwitchCamera size={18} />
                  </button>
                </div>
              </div>
              <div className="viewfinder relative flex min-h-52 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-zinc-950">
                <video ref={camera.video} autoPlay muted playsInline aria-label="Camera preview"
                  className="absolute inset-0 h-full w-full object-contain" />
                {grid && camera.ready && (
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }, (_, i) => <div key={i} className="border border-white/25" />)}
                  </div>
                )}
                {!camera.ready && (
                  <div className="relative flex flex-col items-center gap-4 px-6 text-center text-sm text-white">
                    <Camera size={32} />
                    <p role="status">{camera.error || 'Waiting for camera access…'}</p>
                    {camera.error && <button className="rounded-full border px-5 py-2" onClick={camera.retry}>Retry</button>}
                  </div>
                )}
              </div>
              <p className="text-center text-xs text-zinc-600" aria-live="polite">
                {camera.torchError ? 'Could not change the torch.' : camera.ready
                  ? 'Fit the whole page in the frame and hold steady.' : 'You can also add photos from Gallery.'}
              </p>
              <div className="shutter-controls flex items-center justify-between px-4">
                <button disabled={!!busy} className="flex w-16 flex-col items-center gap-2 text-xs font-semibold" onClick={() => gallery.current?.click()}>
                  <Images size={26} />Gallery
                </button>
                <button aria-label="Capture page" disabled={!camera.ready || !!busy}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 text-white ring-2 ring-zinc-900 ring-offset-4 active:scale-95 disabled:opacity-30"
                  onClick={() => add()}><Camera size={26} /></button>
                <button disabled={!pages.length || !!busy} className="flex w-16 flex-col items-center gap-1 text-xs font-semibold disabled:opacity-40"
                  onClick={() => { setReplacement(null); setReview(true); setError(''); }}>
                  <span className="block h-10 w-10 rounded-lg bg-zinc-100">
                    {!!pages.length && <Thumbnail blob={pages[index].output} />}
                  </span>Review
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
