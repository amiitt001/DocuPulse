import { formatSize } from '../../library/database';
import { Thumbnail } from '../files/Thumbnail';
import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Crop,
  FileText,
  QrCode,
  Scan,
  Images,
  FolderOpen,
  ChevronRight,
  GitMerge,
  Split,
  Minimize2,
  RotateCw,
  ArrowUpDown,
  ArrowRight,
  MoreVertical,
  CheckCircle2,
  Globe,
  FileEdit,
  Wifi,
  Pin,
  User,
  Mail,
  Phone,
  MapPin,
  Share2,
  ExternalLink,
  UserPlus,
  History
} from 'lucide-react';
import { ScreenType, HomeMode, QRPayloadType, DocItem } from '../../types';
import { INITIAL_QR_CODES } from '../../data/mockData';
import { useSync } from '../../context/SyncContext';

interface HomeScreenProps {
  mode: HomeMode;
  onNavigate: (screen: ScreenType, type?: QRPayloadType) => void;
  onOpenFile: (file: DocItem) => void;
  onShowToast: (msg: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ mode, onNavigate, onOpenFile, onShowToast }) => {
  const [recentQRs, setRecentQRs] = useState(INITIAL_QR_CODES);
  const [selectedPayloadType, setSelectedPayloadType] = useState<QRPayloadType>('url');

  const { files, totals, openCacheModal } = useSync();

  const payloadTypes: { id: QRPayloadType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'url', label: 'URL', icon: Globe },
    { id: 'text', label: 'Text', icon: FileEdit },
    { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
    { id: 'contact', label: 'Contact', icon: User },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'phone', label: 'Phone', icon: Phone },
    { id: 'location', label: 'Location', icon: MapPin },
  ];

  const handleClearQRs = () => {
    setRecentQRs([]);
    onShowToast('QR History cleared locally');
  };

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto pt-20 md:pt-24 pb-28 px-4 sm:px-6 gap-5 md:gap-7 select-none">
      {/* Signature Segmented Mode Switch */}
      <div className="w-full flex justify-center">
        <div className="w-full max-w-md h-12 p-1 bg-zinc-100 rounded-full flex items-center border border-zinc-200 relative select-none shadow-sm">
          {([['home', 'All tools', '/'], ['pdf', 'PDF', '/pdf'], ['qr-tools', 'QR Code', '/qr']] as const)
            .map(([screen, label, href]) => (
              <a key={screen} href={href} aria-current={mode === screen ? 'page' : undefined}
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onNavigate(screen);
                }}
                className={`flex h-full flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold ${mode === screen ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-600 hover:text-zinc-900'}`}>
                {screen === 'pdf' && <FileText size={16} />}
                {screen === 'qr-tools' && <QrCode size={16} />}
                {label}
              </a>
            ))}
        </div>
      </div>

      {mode !== 'qr-tools' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">PDF Tools</h1>
              <p className="mt-1 text-sm text-zinc-500">Scan, edit and organize documents on this device.</p>
            </div>
            <div className="flex w-full items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white px-4 py-3 sm:w-auto">
            <button className="text-left" onClick={openCacheModal}>
              <span className="block text-sm font-bold">Local library</span>
              <span className="text-xs text-zinc-500">{files.length} files • {formatSize(totals.total)}</span>
            </button>
            <button onClick={() => onNavigate('files')} className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white">
              Import files
            </button>
          </div>

          </div>
          {/* Primary Action Cards */}
          <div className="grid gap-3 md:grid-cols-3">
            {/* Scan Document */}
            <button
              onClick={() => onNavigate('scanner')}
              className="group min-w-0 w-full text-left p-4 bg-white rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all duration-200 flex items-center justify-between active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-900 shrink-0 group-hover:bg-[#18181b] group-hover:text-white transition-colors border border-zinc-200/60">
                  <Scan className="w-6 h-6 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-semibold text-zinc-900 truncate">Scan Document</span>
                  <span className="text-xs text-zinc-500">Use your camera</span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:text-zinc-900 transition-colors shrink-0" />
            </button>

            {/* Images to PDF */}
            <button
              onClick={() => onNavigate('gallery')}
              className="group min-w-0 w-full text-left p-4 bg-white rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all duration-200 flex items-center justify-between active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-900 shrink-0 group-hover:bg-[#18181b] group-hover:text-white transition-colors border border-zinc-200/60">
                  <Images className="w-6 h-6 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-semibold text-zinc-900 truncate">Images to PDF</span>
                  <span className="text-xs text-zinc-500">Combine photos</span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:text-zinc-900 transition-colors shrink-0" />
            </button>

            {/* Open PDF */}
            <div
              role="button"
              onClick={() => onNavigate('pdf-open')}
              className="group min-w-0 w-full p-4 bg-white rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all duration-200 flex items-center justify-between active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-900 shrink-0 group-hover:bg-[#18181b] group-hover:text-white transition-colors border border-zinc-200/60">
                  <FolderOpen className="w-6 h-6 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-semibold text-zinc-900 truncate">Open PDF</span>
                  <span className="text-xs text-zinc-500">Browse local PDFs</span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:text-zinc-900 transition-colors shrink-0" />
            </div>
          </div>

          {/* Quick Tools Grid */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-900">Quick Tools</h2>

            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
              <button onClick={() => onNavigate('pdf-crop')}
                className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-left shadow-sm hover:border-zinc-300">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-zinc-100"><Crop size={20} /></span>
                <span className="flex flex-col"><strong className="text-sm font-semibold">Crop PDF</strong>
                  <span className="text-xs text-zinc-500">Adjust a single page</span>
                </span>
              </button>
              <button onClick={() => onNavigate('pdf-edit')}
                className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-left shadow-sm hover:border-zinc-300">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-zinc-100"><FileEdit size={20} /></span>
                <span className="flex flex-col"><strong className="text-sm font-semibold">Edit PDF</strong>
                  <span className="text-xs text-zinc-500">Select a page to edit</span>
                </span>
              </button>
              {/* Merge */}
              <button
                onClick={() => onNavigate('merge')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <GitMerge className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">Merge PDF</span>
                  <span className="text-xs text-zinc-500 truncate">Coming soon</span>
                </div>
              </button>

              {/* Split */}
              <button
                onClick={() => onNavigate('split')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <Split className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">Split PDF</span>
                  <span className="text-xs text-zinc-500 truncate">Coming soon</span>
                </div>
              </button>

              {/* Compress */}
              <button
                onClick={() => onNavigate('compress')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <Minimize2 className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">Compress PDF</span>
                  <span className="text-xs text-zinc-500 truncate">Coming soon</span>
                </div>
              </button>

              {/* Rotate */}
              <button
                onClick={() => onNavigate('rotate')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <RotateCw className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">Rotate PDF</span>
                  <span className="text-xs text-zinc-500 truncate">90° / 180° fix</span>
                </div>
              </button>

              {/* Reorder */}
              <button
                onClick={() => onNavigate('pdf-edit')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <ArrowUpDown className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">Reorder Pages</span>
                  <span className="text-xs text-zinc-500 truncate">Preview only</span>
                </div>
              </button>

              {/* PDF to Images */}
              <button
                onClick={() => onNavigate('pdf-images')}
                className="flex flex-col p-3.5 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 transition-all active:scale-[0.98] text-left gap-2"
              >
                <div className="w-10 h-10 rounded-lg bg-zinc-100 flex items-center justify-center text-zinc-900">
                  <ImageIcon className="w-5 h-5 stroke-[2]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-zinc-900 truncate">PDF → Images</span>
                  <span className="text-xs text-zinc-500 truncate">Coming soon</span>
                </div>
              </button>
            </div>
          </div>

          {/* Recent Files */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-900">Recent Files</h2>
              <button
                onClick={() => onNavigate('files')}
                className="text-sm text-zinc-900 font-semibold flex items-center gap-0.5 hover:opacity-80 active:opacity-60 transition-opacity"
              >
                <span>See all</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {!files.length && <p className="text-sm text-zinc-500">Imported documents will appear here.</p>}
              {files.slice(0, 3).map((file) => {
                const isPinned = file.pinned;
                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenFile(file)}
                    className="p-3 bg-white border border-zinc-200 rounded-xl shadow-sm hover:shadow-md hover:border-zinc-300 flex items-center justify-between gap-3 transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-14 rounded-lg bg-zinc-100 flex flex-col items-center justify-center shrink-0 text-zinc-900 border border-zinc-200/80 relative">
                        <Thumbnail blob={file.thumbnail} />
                        {isPinned && (
                          <div 
                            title="Pinned in local offline cache"
                            className="absolute -top-1 -right-1 w-4 h-4 bg-zinc-900 text-white rounded-full flex items-center justify-center shadow-2xs"
                          >
                            <Pin className="w-2.5 h-2.5" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span title={file.filename} className="text-sm font-semibold text-zinc-900 truncate">
                          {file.filename}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-normal">
                          <span>{file.pages} {file.pages === 1 ? 'pg' : 'pgs'}</span>
                          <span>•</span>
                          <span>{file.size}</span>
                          <span>•</span>
                          <span className="truncate">{file.date}</span>
                        </div>
                        {/* Visual indicator for document cache status */}
                        <div className="flex items-center gap-1.5 mt-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openCacheModal();
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200/80 transition-colors"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                            <span>Saved locally</span>
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigate('files');
                      }}
                      className="w-10 h-10 flex items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors shrink-0"
                    >
                      <MoreVertical className="w-5 h-5 stroke-[2]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      {mode !== 'pdf' && (
        <>
          {/* QR Tools Screen Content */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">QR Tools</h1>
                <p className="text-sm text-zinc-500">Explore QR formats and sample codes</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-900 shadow-sm">
                <QrCode className="w-7 h-7 stroke-[2]" />
              </div>
            </div>

          </section>

          {/* Primary Dual Action Cards */}
          <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Card 1: Create QR Code */}
            <div
              role="button"
              onClick={() => onNavigate('qr', selectedPayloadType)}
              className="relative overflow-hidden rounded-2xl bg-white border border-zinc-200 p-4 shadow-sm flex flex-col justify-between gap-4 transition-all hover:border-zinc-400 active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-900 flex items-center justify-center shrink-0 border border-zinc-200">
                    <QrCode className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Create custom QR code</h2>
                    <p className="text-xs text-zinc-500">URL, Wi-Fi, vCard, Text & more</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-400" />
              </div>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-xs border border-zinc-200 font-medium">
                  Preview
                </span>
                <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-xs border border-zinc-200 font-medium">
                  Sample data
                </span>
                <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-700 text-xs border border-zinc-200 font-medium">
                  Local
                </span>
              </div>
            </div>

            {/* Card 2: Scan QR Code */}
            <div
              role="button"
              onClick={() => onNavigate('qr-scan')}
              className="relative overflow-hidden rounded-2xl bg-white border border-zinc-200 p-4 shadow-sm flex flex-col justify-between gap-4 transition-all hover:border-zinc-400 active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-900 flex items-center justify-center shrink-0 border border-zinc-200">
                    <Scan className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Scan QR Code</h2>
                    <p className="text-xs text-zinc-500">Scan via camera or pick from gallery</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-400" />
              </div>
              <span className="text-xs text-zinc-500">Coming soon</span>
            </div>
          </section>

          {/* Quick Payload Type Selector */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
                Quick Payload Type
              </span>
              <button
                onClick={() => onNavigate('qr', selectedPayloadType)}
                className="text-xs text-zinc-900 font-semibold underline underline-offset-2 hover:opacity-80"
              >
                All Templates
              </button>
            </div>

            {/* Horizontal Scrolling Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {payloadTypes.map((item) => {
                const isSelected = selectedPayloadType === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'location') return onNavigate('qr-location');
                      setSelectedPayloadType(item.id);
                      onNavigate('qr', item.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 transition-all active:scale-95 ${
                      isSelected
                        ? 'bg-[#18181b] text-white shadow-sm'
                        : 'bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Recent QR Codes Section */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-zinc-900">Recent QR Codes</h3>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-100 text-zinc-900 text-xs font-bold border border-zinc-200">
                  {recentQRs.length}
                </span>
              </div>
              {recentQRs.length > 0 && (
                <button
                  onClick={handleClearQRs}
                  className="text-xs font-semibold text-red-600 hover:bg-red-50 px-2 py-1 rounded transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            {recentQRs.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-zinc-200 text-center flex flex-col items-center justify-center gap-2 shadow-sm">
                <History className="w-8 h-8 text-zinc-400" />
                <span className="text-sm font-semibold text-zinc-900">History Cleared</span>
                <span className="text-xs text-zinc-500">Generated and scanned codes will appear here</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {recentQRs.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white border border-zinc-200 p-3 shadow-sm flex items-center justify-between gap-3 hover:border-zinc-300 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Stylized QR Matrix Thumbnail */}
                      <div className="w-14 h-14 rounded-xl bg-zinc-100 flex items-center justify-center shrink-0 p-2 text-zinc-900 border border-zinc-200">
                        <QrCode className="w-full h-full stroke-[1.8]" />
                      </div>
                      <div className="min-w-0 flex flex-col">
                        <span className="text-sm font-semibold text-zinc-900 truncate">
                          {item.title}
                        </span>
                        <div className="flex items-center gap-1 text-zinc-500 text-xs truncate">
                          {item.type === 'wifi' && <Wifi className="w-3.5 h-3.5 shrink-0" />}
                          {item.type === 'url' && <ExternalLink className="w-3.5 h-3.5 shrink-0" />}
                          {item.type === 'contact' && <User className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{item.subtitle}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.type === 'wifi' && (
                        <button
                          onClick={() => onShowToast('Guest Wi-Fi credentials copied!')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-900 text-xs font-semibold border border-zinc-200 hover:bg-zinc-200 active:scale-95 transition-all"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share</span>
                        </button>
                      )}
                      {item.type === 'url' && (
                        <button
                          onClick={() => onShowToast(`Opened ${item.payload}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#18181b] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </button>
                      )}
                      {item.type === 'contact' && (
                        <button
                          onClick={() => onShowToast('Contact vCard saved locally')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-900 text-xs font-semibold border border-zinc-200 hover:bg-zinc-200 active:scale-95 transition-all"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      )}
                      <button
                        onClick={() => onShowToast(`Options for ${item.title}`)}
                        className="w-8 h-8 flex items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </>
      )}
    </div>
  );
};
