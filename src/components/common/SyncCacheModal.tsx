import { useEffect, useRef } from 'react';
import { useSync } from '../../context/SyncContext';
import { formatSize } from '../../library/database';

export function SyncCacheModal() {
  const { totals, files, isCacheModalOpen, closeCacheModal } = useSync();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (isCacheModalOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isCacheModalOpen]);

  return (
    <dialog ref={dialog} onClose={closeCacheModal} aria-label="Local storage"
      className="m-auto w-[90%] max-w-sm rounded-2xl p-6 backdrop:bg-black/40">
      <h2 className="text-lg font-bold">Local storage</h2>
      <p className="my-3 text-sm">{files.length} files in this browser</p>
      <dl className="space-y-2 text-sm">
        {Object.entries({ PDFs: totals.pdf, Images: totals.image, Thumbnails: totals.thumbnails, Total: totals.total })
          .map(([label, size]) => (
            <div key={label} className="flex justify-between last:border-t last:pt-2 last:font-bold">
              <dt>{label}</dt><dd>{formatSize(size)}</dd>
            </div>
          ))}
      </dl>
      <p className="my-4 text-xs text-zinc-600">Totals exclude database overhead. Clearing site data removes these copies. Keep a backup of important files.</p>
      <button onClick={closeCacheModal} className="w-full rounded-xl bg-zinc-900 py-3 text-white">Done</button>
    </dialog>
  );
}
