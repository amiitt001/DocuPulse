import { ArrowLeft, HardDrive, Settings } from 'lucide-react';
import type { ScreenType } from '../../types';
import { useSync } from '../../context/SyncContext';
import { PWAInstallBanner } from './PWAInstallBanner';

interface HeaderProps {
  currentScreen: ScreenType;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  onOpenSettings: () => void;
  onShowToast?: (msg: string) => void;
}

export function Header({ currentScreen, title, subtitle, onBack, onOpenSettings, onShowToast }: HeaderProps) {
  const root = ['home', 'pdf', 'qr-tools', 'files', 'tools'].includes(currentScreen);
  const { files, openCacheModal } = useSync();
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-zinc-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
        {root ? (
          <div className="flex min-w-0 items-center gap-2">
            <img src="/icon.svg" alt="" className="size-9 rounded-xl" />
            <span className="truncate text-lg font-bold tracking-tight">DocuPulse</span>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <button onClick={onBack} aria-label="Back" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-zinc-100">
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-bold">{title}</h1>
              {subtitle && <p className="truncate text-xs text-zinc-500">{subtitle}</p>}
            </div>
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {root && <PWAInstallBanner variant="button" onShowToast={onShowToast} />}
          <button onClick={openCacheModal} aria-label="Local storage"
            className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl px-2 text-xs font-medium hover:bg-zinc-100">
            <HardDrive size={18} /><span className="hidden sm:inline">{files.length} local files</span>
          </button>
          {currentScreen !== 'settings' && (
            <button onClick={onOpenSettings} aria-label="Settings" className="grid size-10 place-items-center rounded-full hover:bg-zinc-100">
              <Settings size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
