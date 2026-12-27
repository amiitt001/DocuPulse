import { useEffect, useRef, useState } from 'react';
import { PerspectiveCropScreen, type ScanPage } from '../crop/PerspectiveCropScreen';
import { describeError, library } from '../../library/database';
import { importFile, pageImage } from '../../library/media';
import { replacePdfPage } from '../../library/pdfEdit';
import type { DocItem } from '../../types';

interface Props {
  file: DocItem;
  number: number;
  onCancel: () => void;
  onSaved: (copy: DocItem, page: number) => void;
}

export function PageEditor({ file, number, onCancel, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<ScanPage>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    let active = true;
    pageImage(file.id, number).then(original => {
      if (active) setPage({ original, output: original });
    }).catch(err => { if (active) setError(describeError(err)); });
    return () => {
      active = false;
      modal.close();
    };
  }, [file.id, number]);

  async function save({ output }: ScanPage) {
    setSaving(true);
    setError('');
    try {
      const edited = await replacePdfPage(await library.read(file.id), number, output, file.filename);
      const saved = await importFile(edited);
      if (dialog.current?.open) onSaved(saved, number);
    } catch (err) {
      setError(describeError(err));
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-label={`Edit PDF page ${number}`}
      onCancel={event => { event.preventDefault(); if (!saving) onCancel(); }}
      className="m-auto h-dvh max-h-dvh w-full max-w-5xl overflow-auto overscroll-contain bg-white backdrop:bg-black/60">
      {error && <p role="alert" className="bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {page ? (
        <>
          <div inert={saving}>
            <PerspectiveCropScreen page={page} number={number} onCancel={onCancel} onApply={save}
              applyLabel="Save copy" notice="The edited page becomes an image in a new PDF. Your original stays unchanged." />
          </div>
          {saving && <p role="status" className="fixed inset-0 grid place-items-center bg-white/95">Saving edited PDF…</p>}
        </>
      ) : (
        <div className="grid h-full place-content-center gap-4">
          {!error && <p role="status">Loading page {number}…</p>}
          <button className="rounded-xl bg-zinc-100 p-3" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </dialog>
  );
}
