import { PdfPages } from './PdfPages';
import { useEffect, useRef } from 'react';
import { preview, download } from '../../library/media';
import { describeError } from '../../library/database';
import React, { useState } from 'react';
import {
  ArrowLeft,
  MoreVertical,
  X,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  List,
  Maximize2,
  Minimize2,
  Download,
  Printer,
  Eye,
  UnfoldVertical,
  HardDriveDownload
} from 'lucide-react';
import { useSync } from '../../context/SyncContext';

import type { DocItem } from '../../types';

interface DocumentViewerProps {
  file: DocItem;
  onBack: () => void;
  onEdit: () => void;
  initialPage: number;
  onEditPage: (page: number) => void;
  onShowToast: (msg: string) => void;
}

export const DocumentViewerScreen: React.FC<DocumentViewerProps> = ({ file, onBack, onEdit, initialPage, onEditPage, onShowToast }) => {
  const { openCacheModal } = useSync();
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const totalPages = file.pages;
  const [isZoomed, setIsZoomed] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isJumpModalOpen, setIsJumpModalOpen] = useState<boolean>(false);
  const [jumpPageInput, setJumpPageInput] = useState<string>('1');
  const [readingMode, setReadingMode] = useState<boolean>(false);
  const [isTocOpen, setIsTocOpen] = useState<boolean>(false);

  const viewport = useRef<HTMLDivElement>(null);
  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    const root = viewport.current;
    const slot = root?.querySelector<HTMLElement>(`[data-page="${page}"]`);
    if (root && slot) root.scrollTop = slot.offsetTop;
    setCurrentPage(page);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const page = Number(jumpPageInput);
    if (Number.isInteger(page) && page >= 1 && page <= totalPages) {
      goToPage(page);
      setIsJumpModalOpen(false);
    } else {
      onShowToast(`Please enter a valid page number (1-${totalPages})`);
    }
  };

  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (file.type === 'pdf') return;
    const target = container.current!;
    let active = true;
    target.textContent = 'Loading preview…';
    preview(file, currentPage).then(canvas => {
      if (!active) return;
      canvas.className = 'w-full';
      canvas.setAttribute('aria-label', file.filename + ' page ' + currentPage);
      target.replaceChildren(canvas);
    }).catch(error => {
      if (active) target.textContent = describeError(error);
    });
    return () => { active = false; };
  }, [file, currentPage]);

  const toggleZoom = () => {
    setIsZoomed(!isZoomed);
    onShowToast(!isZoomed ? 'Zoom: 115% (Fit Width)' : 'Zoom: Reset to 100%');
  };

  return (
    <div className="reader fixed inset-0 flex flex-col bg-zinc-100">
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-zinc-200 bg-white px-2 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button aria-label="Back" onClick={onBack} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-zinc-100">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 title={file.filename} className="truncate text-sm font-semibold sm:text-base">{file.filename}</h1>
            <p className="text-xs text-zinc-500">{file.size} • {file.type.toUpperCase()}</p>
          </div>
        </div>
        {/* Minimal Document Appbar Actions */}
        <div className="flex items-center gap-1 shrink-0 relative">
          {file.type === 'pdf' && (
            <button onClick={() => onEditPage(currentPage)} className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white">
              Edit page
            </button>
          )}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label="Overflow Menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100 active:scale-95 transition-all"
          >
            <MoreVertical className="w-4 h-4 stroke-[2]" />
          </button>

          {/* Quick Document Overflow Menu Dropdown */}
          {isMenuOpen && (
            <div className="absolute top-11 right-0 z-50 bg-white text-zinc-900 border border-zinc-200 rounded-2xl shadow-xl p-1.5 w-56 flex flex-col gap-0.5 animate-in fade-in duration-150">
              {file.type === 'pdf' && (
                <button onClick={onEdit} className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-100">
                  Edit PDF
                </button>
              )}
              <button
                onClick={() => {
                  setReadingMode(!readingMode);
                  setIsMenuOpen(false);
                  onShowToast(!readingMode ? 'Reading mode activated' : 'Standard view restored');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left text-xs font-semibold text-zinc-800"
              >
                <Eye className="w-4 h-4 text-zinc-500" />
                <span>Reading Mode ({readingMode ? 'ON' : 'OFF'})</span>
              </button>
              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  openCacheModal();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left text-xs font-semibold text-zinc-800"
              >
                <HardDriveDownload className="w-4 h-4 text-emerald-600" />
                <span>Local storage</span>
              </button>
              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  window.print?.();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left text-xs font-semibold text-zinc-800"
              >
                <Printer className="w-4 h-4 text-zinc-500" />
                <span>Print current view</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div ref={viewport} role="region" aria-label="Document pages" tabIndex={0}
        className="min-h-0 flex-1 overflow-auto overscroll-contain bg-zinc-100 px-2 sm:px-5 [overflow-anchor:none]">
        <div className={`mx-auto text-center text-sm ${readingMode ? 'invert' : ''} ${isZoomed ? 'w-[115%] max-w-[1035px]' : 'w-full max-w-[900px]'}`}>
          {file.type === 'pdf' ? (
            <PdfPages fileId={file.id} filename={file.filename} count={totalPages}
              viewport={viewport} onPageChange={setCurrentPage} initialPage={initialPage} onEditPage={onEditPage} />
          ) : <div ref={container} className="min-h-32" />}
        </div>
      </div>

      {/* Jump-to-Page Modal Overlay */}
      {isJumpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-zinc-900 w-full max-w-xs rounded-2xl p-5 shadow-2xl border border-zinc-200 flex flex-col gap-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900">Jump to Page</h3>
              <button
                onClick={() => setIsJumpModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleJumpSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-zinc-500 font-medium">
                  Enter page number (1 - {totalPages})
                </label>
                <div className="flex items-center gap-2 bg-zinc-100 px-3 py-2 rounded-xl border border-zinc-200">
                  <BookOpen className="w-4 h-4 text-zinc-600" />
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={jumpPageInput}
                    onChange={(e) => setJumpPageInput(e.target.value)}
                    className="w-full bg-transparent text-base font-bold text-zinc-900 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIsJumpModalOpen(false)}
                  className="px-3 py-2 rounded-lg text-zinc-600 text-xs font-semibold hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#18181b] text-white text-xs font-bold shadow-sm active:scale-95 transition-transform"
                >
                  Go
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table of Contents Drawer Modal */}
      {isTocOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end">
          <div className="w-full max-w-md mx-auto bg-white rounded-t-3xl p-5 shadow-2xl border-t border-zinc-200 flex flex-col gap-3 animate-in slide-in-from-bottom duration-200">
            <div className="w-12 h-1 bg-zinc-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-base font-bold text-zinc-900">Document Outline</h3>
              <button onClick={() => setIsTocOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-col gap-1 max-h-64 overflow-y-auto">
              {Array.from({ length: totalPages }, (_, index) => ({
                page: index + 1,
                title: `Page ${index + 1}`,
              })).map((item) => (
                <button
                  key={item.page}
                  onClick={() => {
                    goToPage(item.page);
                    setIsTocOpen(false);
                    onShowToast(`Jumped to Page ${item.page}`);
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs transition-colors ${
                    currentPage === item.page
                      ? 'bg-zinc-100 text-zinc-950 font-bold border border-zinc-200'
                      : 'hover:bg-zinc-50 text-zinc-700'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  <span className="font-mono text-zinc-400 text-[11px] shrink-0">Pg {item.page}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Tonal Toolbar */}
      <div className="reader-controls flex shrink-0 justify-center bg-white px-1 py-1 sm:py-2">
        <div className="w-full max-w-lg bg-white text-zinc-900 flex items-center justify-between">
          {/* Previous Page Arrow */}
          <button
            disabled={currentPage === 1}
            onClick={() => goToPage(currentPage - 1)}
            aria-label="Previous Page"
            className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 active:scale-90 transition-all"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Center Page Count Pill */}
          <button
            onClick={() => {
              setJumpPageInput(String(currentPage));
              setIsJumpModalOpen(true);
            }}
            className="min-w-0 px-2 py-2 rounded-full bg-zinc-100 border border-zinc-200/70 hover:bg-zinc-200/70 flex items-center gap-1.5 text-zinc-900 active:scale-95 transition-all shadow-sm"
          >
            <BookOpen className="hidden size-4 text-zinc-700 sm:block" />
            <span className="whitespace-nowrap text-xs font-semibold tracking-tight">
              Page {currentPage} of {totalPages}
            </span>
            <UnfoldVertical className="w-3.5 h-3.5 text-zinc-500" />
          </button>

          {/* Next Page Arrow */}
          <button
            disabled={currentPage === totalPages}
            onClick={() => goToPage(currentPage + 1)}
            aria-label="Next Page"
            className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 active:scale-90 transition-all"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Vertical Divider */}
          <div className="w-px h-6 bg-zinc-200 mx-0.5" />

          {/* Integrated Secondary Utility Actions */}
          <div className="flex items-center gap-0.5">
            {/* Table of Contents */}
            <button
              onClick={() => setIsTocOpen(true)}
              aria-label="Table of Contents"
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100 active:scale-90 transition-all"
            >
              <List className="w-5 h-5 stroke-[2]" />
            </button>

            {/* Zoom / Fit View Toggle */}
            <button
              onClick={toggleZoom}
              aria-label={isZoomed ? "Zoom Reset" : "Zoom in"}
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 hover:bg-zinc-100 active:scale-90 transition-all"
            >
              {isZoomed ? (
                <Minimize2 className="w-4 h-4 stroke-[2]" />
              ) : (
                <Maximize2 className="w-4 h-4 stroke-[2]" />
              )}
            </button>

            <button
              onClick={() => download(file).catch(err => onShowToast(describeError(err)))}
              aria-label="Download original"
              className="w-10 h-10 rounded-full bg-[#18181b] text-white flex items-center justify-center hover:bg-zinc-800 active:scale-90 transition-all shadow-sm"
            >
              <Download className="w-4 h-4 stroke-[2]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
