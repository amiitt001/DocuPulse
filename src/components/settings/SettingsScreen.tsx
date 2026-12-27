import { formatSize } from '../../library/database';
import React, { useState } from 'react';
import {
  FileText,
  Sliders,
  HardDrive
} from 'lucide-react';
import { useSync } from '../../context/SyncContext';
import { PWAInstallBanner } from '../common/PWAInstallBanner';

interface SettingsProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

export const SettingsScreen: React.FC<SettingsProps> = ({ onBack, onShowToast }) => {
  const { files, totals, openCacheModal } = useSync();

  const [dpiQuality, setDpiQuality] = useState<'150' | '300' | '600'>('300');
  const [pdfStandard, setPdfStandard] = useState<string>('PDF/A-1b (Archival)');

  const cycleDpi = () => {
    const list: ('150' | '300' | '600')[] = ['150', '300', '600'];
    const next = list[(list.indexOf(dpiQuality) + 1) % list.length];
    setDpiQuality(next);
    onShowToast(`Scanner DPI set to ${next} DPI`);
  };

  return (
    <div className="flex flex-col w-full max-w-2xl mx-auto pt-20 pb-28 px-4 select-none relative">
      <div className="mb-4 rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-sm font-bold">Storage and privacy</h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-600">
          Files stay in this browser. DocuPulse does not encrypt them, remove metadata or require a biometric unlock.
          Keep a separate backup before clearing site data.
        </p>
      </div>

      {/* Document & Scanner Engine Defaults */}
      <div className="flex flex-col gap-2 mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">
          Document & Optics Defaults
        </span>
        <div className="bg-white rounded-2xl border border-zinc-200/90 shadow-sm divide-y divide-zinc-100 overflow-hidden">
          {/* Scanner DPI */}
          <button
            onClick={cycleDpi}
            className="w-full flex items-center justify-between p-3.5 hover:bg-zinc-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-800">
                <Sliders className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-900">Default Scanner Resolution</span>
                <span className="text-[11px] text-zinc-500">Target output optical fidelity</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-900">
              {dpiQuality} DPI
            </span>
          </button>

          {/* PDF Standard */}
          <div className="flex items-center justify-between p-3.5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-800">
                <FileText className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-900">Output PDF Format</span>
                <span className="text-[11px] text-zinc-500">ISO 19005 Archival compliance</span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-xs font-semibold text-zinc-800">
              {pdfStandard}
            </span>
          </div>
        </div>
      </div>

      <button onClick={openCacheModal} className="mb-4 flex w-full items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 text-sm">
        <span className="flex items-center gap-2 font-semibold"><HardDrive size={16} /> Local storage</span>
        <span>{files.length} files • {formatSize(totals.total)}</span>
      </button>

      {/* App Installation & Native Experience */}
      <div className="flex flex-col gap-2 mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-1">
          Install App
        </span>
        <PWAInstallBanner variant="settings-card" onShowToast={onShowToast} />
      </div>


    </div>
  );
};
