import { liveQuery } from 'dexie';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { library, storageTotals, type StoredFile } from '../library/database';

function useLibraryState() {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [isCacheModalOpen, setOpen] = useState(false);

  useEffect(() => {
    const subscription = liveQuery(() => library.files.orderBy('created').reverse().toArray())
      .subscribe({
        next: records => {
          setFiles(records);
          setLoading(false);
        },
        error: () => {
          setFailed(true);
          setLoading(false);
        },
      });
    return () => subscription.unsubscribe();
  }, []);

  return {
    files, loading, failed, totals: storageTotals(files), isCacheModalOpen,
    openCacheModal: () => setOpen(true), closeCacheModal: () => setOpen(false),
  };
}

const SyncContext = createContext<ReturnType<typeof useLibraryState> | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const state = useLibraryState();
  return <SyncContext.Provider value={state}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) throw new Error('Missing library provider.');
  return context;
}
