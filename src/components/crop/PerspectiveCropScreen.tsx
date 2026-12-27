import { useEffect, useRef, useState } from 'react';
import { Check, RotateCw, ScanLine, Undo2, X } from 'lucide-react';
import { defaults, validQuad, type Adjustments, type Quad } from './geometry';
import { formatSize } from '../../library/database';
import type { Pixels } from './processing';
import type { DocumentFilter } from '../../types';
import { Thumbnail } from '../files/Thumbnail';

export interface ScanPage {
  original: Blob;
  output: Blob;
  edit?: Adjustments;
}

interface Props {
  page: ScanPage;
  number: number;
  applyLabel?: string;
  notice?: string;
  onCancel: () => void;
  onApply: (page: ScanPage) => void;
}

const filters: [DocumentFilter, string][] = [
  ['original', 'Original'], ['magic', 'Enhance'], ['grayscale', 'Grayscale'], ['bw', 'B&W'], ['warm', 'Warm'],
];
const names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const control = 'inline-flex items-center justify-center gap-1 rounded-xl bg-zinc-100 px-3 py-2.5 text-xs font-semibold disabled:opacity-40';

async function encode(result: Pixels, quality: number) {
  const canvas = document.createElement('canvas');
  canvas.width = result.width;
  canvas.height = result.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  const image = ctx.createImageData(result.width, result.height);
  image.data.set(result.data);
  ctx.putImageData(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('Could not save the preview.')),
    'image/jpeg', quality,
  ));
}

export function PerspectiveCropScreen({ page, number, onApply, onCancel, applyLabel = 'Apply', notice }: Props) {
  const [edit, setEdit] = useState(page.edit ?? defaults);
  const [url, setUrl] = useState<string>();
  const [preview, setPreview] = useState<Blob>();
  const [busy, setBusy] = useState('');
  const [hint, setHint] = useState('Drag the corners to the edges of the page.');
  const [error, setError] = useState('');
  const image = useRef<HTMLImageElement>(null);
  const worker = useRef<Worker | null>(null);
  const initial = useRef(!page.edit);

  useEffect(() => {
    const source = URL.createObjectURL(page.original);
    setUrl(source);
    return () => {
      URL.revokeObjectURL(source);
      worker.current?.terminate();
      worker.current = null;
    };
  }, [page.original]);

  function run(action: 'detect' | 'auto' | 'preview' | 'apply', settings = edit) {
    const detecting = action === 'detect' || action === 'auto';
    const photo = image.current;
    if (!photo?.naturalWidth || busy) return;
    setBusy(detecting ? 'Finding page edges…' : 'Processing page…');
    setError('');
    const fail = (message: string) => {
      worker.current?.terminate();
      worker.current = null;
      setError(message);
      setBusy('');
    };
    try {
      const engine = worker.current ??= new Worker(new URL('./crop.worker.ts', import.meta.url), { type: 'module' });
      engine.onerror = () => fail('Could not load the crop tool. Retry or cancel to keep this page.');
      engine.onmessage = async ({ data }: MessageEvent<{ error?: string; result?: Pixels; corners?: Quad }>) => {
        if (data.error) return fail(data.error);
        if (data.result) {
          try {
            const output = await encode(data.result, settings.quality);
            if (engine !== worker.current) return;
            if (action === 'apply') onApply({ original: page.original, edit: settings, output });
            else setPreview(output);
          } catch {
            fail('Unable to encode this page. Try a smaller photo.');
          }
        } else {
          if (data.corners) {
            const detected = { ...settings, corners: data.corners };
            setEdit(detected);
            if (action === 'auto') return run('preview', detected);
          }
          setHint(data.corners ? 'Edges found. Check the corners before applying.' : 'No clear edges found. Adjust the corners manually.');
        }
        setBusy('');
      };
      const canvas = document.createElement('canvas');
      const w = photo.naturalWidth, h = photo.naturalHeight;
      const scale = Math.min(1, (detecting ? 900 : 4096) / Math.max(w, h), Math.sqrt(12000000 / (w * h)));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error();
      context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      engine.postMessage({ image: pixels, edit: detecting ? undefined : settings }, [pixels.data.buffer]);
    } catch {
      fail('Cannot read this photo. Cancel to keep the original.');
    }
  }

  function move(index: number, x: number, y: number) {
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    setEdit(prev => {
      const corners = [...prev.corners] as Quad;
      corners[index] = { x: clamp(x), y: clamp(y) };
      return validQuad(corners) ? { ...prev, corners } : prev;
    });
  }

  return (
    <section className="crop-layout mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 px-4 py-4">
      <header className="flex items-center justify-between">
        <button className={control} aria-label="Cancel crop" onClick={onCancel}><X size={18} /></button>
        <h1 className="font-bold">{preview ? 'Preview' : 'Crop & enhance'} • Page {number}</h1>
        <button className={control} disabled={!!busy} onClick={() => {
          setPreview(undefined);
          setEdit(defaults);
          setError('');
          setHint('Full image restored. Drag the corners or detect edges.');
        }}><Undo2 size={15} />Reset</button>
      </header>
      <div className="crop-stage flex h-[49dvh] min-h-52 items-center justify-center rounded-2xl bg-zinc-900 p-5">
        {preview && <Thumbnail blob={preview} />}
        <div className={preview ? 'hidden' : 'relative max-h-full max-w-full'}>
          <img ref={image} src={url} alt="Original scan" draggable={false}
            className="block max-h-[max(10.5rem,calc(49dvh-2.5rem))] max-w-full select-none"
            onError={() => setError('Could not display this photo.')}
            onLoad={() => {
              if (initial.current) {
                initial.current = false;
                run('detect');
              }
            }} />
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={`M0,0 H100 V100 H0 Z M${edit.corners.map(p => p.x * 100 + ',' + p.y * 100).join(' L')} Z`}
              fillRule="evenodd" fill="black" fillOpacity={0.55} />
            <polygon points={edit.corners.map(p => p.x * 100 + ',' + p.y * 100).join(' ')}
              fill="none" stroke="#5eead4" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          {edit.corners.map(({ x, y }, i) => (
            <button key={i} aria-label={names[i] + ' corner'} disabled={!!busy}
              className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full focus-visible:outline-white"
              style={{ left: x * 100 + '%', top: y * 100 + '%' }}
              onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
              onPointerMove={event => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                const rect = image.current!.getBoundingClientRect();
                move(i, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
              }}
              onKeyDown={event => {
                const directions: Record<string, number[]> = {
                  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
                };
                const delta = directions[event.key];
                if (!delta) return;
                event.preventDefault();
                move(i, x + delta[0] / 100, y + delta[1] / 100);
              }}>
              <span className="h-5 w-5 rounded-full border-[3px] border-white bg-teal-500 shadow-md ring-1 ring-black/30" />
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="text-center text-xs text-zinc-600">
        {busy || (preview ? `JPEG • ${formatSize(preview.size)}` : hint)}
      </p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!preview && (
        <fieldset disabled={!!busy} className="space-y-3">
          <div className="flex justify-between">
            <button className={control} onClick={() => run('auto')}><ScanLine size={16} />Auto-crop</button>
            <button className={control} onClick={() => setEdit({ ...edit, turns: (edit.turns + 1) % 4 })}>
              <RotateCw size={16} />Rotate {edit.turns * 90}°
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {filters.map(([filter, label]) => (
              <button key={filter} aria-pressed={edit.filter === filter}
                className={control + ' flex-1 aria-pressed:bg-zinc-900 aria-pressed:text-white'}
                onClick={() => setEdit({ ...edit, filter })}>{label}</button>
            ))}
          </div>
          <label className="flex items-center justify-between gap-2 text-xs font-semibold">
            JPEG quality
            <input type="range" min="60" max="100" step="1" value={Math.round(edit.quality * 100)}
              className="min-w-0 flex-1 accent-zinc-900"
              onChange={event => setEdit({ ...edit, quality: Number(event.target.value) / 100 })} />
            {Math.round(edit.quality * 100)}%
          </label>
        </fieldset>
      )}
      {notice && <p className="text-center text-xs text-zinc-600">{notice}</p>}
      <div className="crop-buttons mt-auto flex gap-2">
        <button className={control + ' flex-1'} disabled={!!busy}
          onClick={() => preview ? setPreview(undefined) : run('preview')}>{preview ? 'Adjust' : 'Preview'}</button>
        <button disabled={!!busy} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-zinc-900 p-3 text-sm font-semibold text-white disabled:opacity-50"
          onClick={() => preview ? onApply({ original: page.original, edit, output: preview }) : run('apply')}>
          <Check size={16} />{applyLabel}
        </button>
      </div>
    </section>
  );
}
