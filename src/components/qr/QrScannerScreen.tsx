import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Flashlight,
  FlashlightOff,
  ImagePlus,
  QrCode,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  Wifi,
  User,
  Mail,
  Phone,
  MapPin,
  FileEdit,
  Globe,
} from 'lucide-react';
import type { QRPayloadType } from '../../types';
import { useCamera } from '../scanner/useCamera';
import { decodeQrFromImageData, detectQrPayloadType, summarizeQrPayload } from './qr';
import { addQrHistoryEntry } from './history';

interface QrScannerScreenProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
  onOpenGenerator: (type: QRPayloadType) => void;
}

interface NativeBarcodeDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap): Promise<Array<{ rawValue?: string }>>;
}

function createBarcodeDetector(): NativeBarcodeDetector | null {
  try {
    const Detector = (globalThis as { BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector }).BarcodeDetector;
    if (!Detector) return null;
    return new Detector({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

const TYPE_ICONS: Record<QRPayloadType, React.ComponentType<{ className?: string }>> = {
  url: Globe,
  text: FileEdit,
  wifi: Wifi,
  contact: User,
  email: Mail,
  phone: Phone,
  location: MapPin,
};

export const QrScannerScreen: React.FC<QrScannerScreenProps> = ({
  onBack,
  onShowToast,
  onOpenGenerator,
}) => {
  const [scanned, setScanned] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [decodingImage, setDecodingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const camera = useCamera(!scanned);

  // Continuously decode video frames using native BarcodeDetector (when available) + jsQR fallback.
  useEffect(() => {
    if (scanned || !camera.ready) return;
    let active = true;
    let rafId = 0;
    let lastScan = 0;
    let frameCount = 0;
    let busy = false;

    const detector = createBarcodeDetector();
    const canvas = workCanvasRef.current ?? document.createElement('canvas');
    workCanvasRef.current = canvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const finish = (decoded: string) => {
      if (!active) return;
      const type = detectQrPayloadType(decoded);
      addQrHistoryEntry(type, decoded);
      setScanned(decoded);
      setScanError(null);
      onShowToast('QR code detected');
    };

    const decodeRegionWithJsQr = (
      video: HTMLVideoElement,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      maxDim: number,
    ) => {
      if (!ctx) return null;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const width = Math.max(1, Math.round(sw * scale));
      const height = Math.max(1, Math.round(sh * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      return decodeQrFromImageData(imageData.data, width, height);
    };

    const scanFrame = async (video: HTMLVideoElement) => {
      // 1. Fast native hardware-accelerated BarcodeDetector on full video frame.
      if (detector) {
        try {
          const codes = await detector.detect(video);
          const value = codes.find((c) => c.rawValue)?.rawValue;
          if (value) {
            finish(value);
            return;
          }
        } catch {
          // Fall through to jsQR.
        }
      }
      if (!active || video.readyState < 2 || !video.videoWidth) return;

      // 2. jsQR fallback: alternate between a high-res center crop (viewfinder) and full frame.
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      let decoded: string | null = null;

      if (frameCount++ % 2 === 0) {
        const cropSize = Math.round(Math.min(vw, vh) * 0.72);
        const sx = Math.round((vw - cropSize) / 2);
        const sy = Math.round((vh - cropSize) / 2);
        decoded = decodeRegionWithJsQr(video, sx, sy, cropSize, cropSize, 960);
      } else {
        decoded = decodeRegionWithJsQr(video, 0, 0, vw, vh, 1280);
      }

      if (decoded) finish(decoded);
    };

    const tick = (now: number) => {
      if (!active) return;
      const video = camera.video.current;
      if (!busy && video && video.readyState >= 2 && video.videoWidth > 0 && now - lastScan > 140) {
        lastScan = now;
        busy = true;
        void scanFrame(video).finally(() => {
          busy = false;
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [scanned, camera.ready, camera.video, onShowToast]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setDecodingImage(true);
    setScanError(null);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        let decoded: string | null = null;
        const detector = createBarcodeDetector();
        if (detector) {
          try {
            const codes = await detector.detect(bitmap);
            decoded = codes.find((c) => c.rawValue)?.rawValue ?? null;
          } catch {
            // Fall through to jsQR.
          }
        }
        if (!decoded) {
          const canvas = document.createElement('canvas');
          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) throw new Error('Unable to read image.');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          decoded = decodeQrFromImageData(imageData.data, canvas.width, canvas.height);
        }
        if (!decoded) {
          setScanError('No QR code found in that image. Try a clearer, well-lit, or closer photo.');
          return;
        }
        const type = detectQrPayloadType(decoded);
        addQrHistoryEntry(type, decoded);
        setScanned(decoded);
        onShowToast('QR code decoded from image');
      } finally {
        bitmap.close();
      }
    } catch {
      setScanError('Could not read that image. Choose a JPEG, PNG, or WebP file.');
    } finally {
      setDecodingImage(false);
    }
  };

  const handleCopy = async () => {
    if (!scanned) return;
    try {
      await navigator.clipboard.writeText(scanned);
      setCopied(true);
      onShowToast('Copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onShowToast('Could not access clipboard');
    }
  };

  const detectedType = scanned ? detectQrPayloadType(scanned) : null;
  const summary = scanned && detectedType ? summarizeQrPayload(detectedType, scanned) : null;
  const canOpenExternally = scanned
    ? /^(https?:|mailto:|tel:|geo:)/i.test(scanned.trim())
    : false;
  const ResultIcon = detectedType ? TYPE_ICONS[detectedType] : QrCode;

  return (
    <div className="flex flex-col w-full max-w-2xl mx-auto pt-20 pb-28 px-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">Scan QR Code</h1>
          <p className="text-xs text-zinc-500">Decoded locally in your browser. Nothing is uploaded.</p>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={decodingImage}
          className="h-9 px-3.5 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-900 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-60"
        >
          <ImagePlus className="w-4 h-4" />
          <span>{decodingImage ? 'Reading…' : 'Upload image'}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleImageUpload}
        />
      </div>

      {!scanned ? (
        <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-200 shadow-sm flex items-center justify-center">
          <video
            ref={camera.video}
            playsInline
            muted
            autoPlay
            className="w-full h-full object-cover"
          />

          {/* Loading state while camera initializes */}
          {!camera.ready && !camera.error && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-300 text-xs">
              <Camera className="w-7 h-7 animate-pulse" />
              <span>Starting camera…</span>
            </div>
          )}

          {/* Viewfinder guide */}
          {camera.ready && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          )}

          {/* Camera error state */}
          {camera.error && (
            <div className="absolute inset-0 bg-zinc-950/90 text-white p-6 flex flex-col items-center justify-center text-center gap-3">
              <Camera className="w-9 h-9 text-zinc-400" />
              <p className="text-sm text-zinc-200 max-w-xs">{camera.error}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={camera.retry}
                  className="h-9 px-4 rounded-full bg-white text-zinc-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry camera</span>
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-4 rounded-full bg-zinc-800 border border-zinc-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Upload image</span>
                </button>
              </div>
            </div>
          )}

          {/* Camera controls */}
          {camera.ready && (
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-center gap-2">
              {camera.hasTorch && (
                <button
                  onClick={() => void camera.toggleTorch()}
                  aria-label={camera.torch ? 'Turn torch off' : 'Turn torch on'}
                  className="h-10 px-4 rounded-full bg-zinc-900/80 backdrop-blur border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {camera.torch ? <FlashlightOff className="w-4 h-4" /> : <Flashlight className="w-4 h-4" />}
                  <span>{camera.torch ? 'Flash off' : 'Flash'}</span>
                </button>
              )}
              {camera.canSwitch && (
                <button
                  onClick={camera.switchCamera}
                  aria-label="Switch camera"
                  className="h-10 px-4 rounded-full bg-zinc-900/80 backdrop-blur border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <SwitchCamera className="w-4 h-4" />
                  <span>Switch</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-900 shrink-0">
              <ResultIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-0.5">
                {detectedType}
              </span>
              <h2 className="text-base font-bold text-zinc-900 break-words">{summary?.title}</h2>
            </div>
          </div>

          <pre className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 whitespace-pre-wrap break-all font-mono">
            {scanned}
          </pre>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void handleCopy()}
              className="h-10 px-4 rounded-full bg-[#18181b] hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {canOpenExternally && (
              <a
                href={scanned.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-900 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open</span>
              </a>
            )}

            <button
              onClick={() => {
                setScanned(null);
                setScanError(null);
              }}
              className="h-10 px-4 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-900 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Scan another</span>
            </button>
          </div>
        </div>
      )}

      {scanError && (
        <p role="alert" className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {scanError}
        </p>
      )}

      <div className="mt-5 flex items-center justify-between pt-4 border-t border-zinc-200">
        <button onClick={onBack} className="text-xs font-semibold text-zinc-600 hover:text-zinc-900">
          Back
        </button>
        <button
          onClick={() => onOpenGenerator(detectedType ?? 'url')}
          className="text-xs font-semibold text-zinc-900 underline underline-offset-2"
        >
          Open QR Generator
        </button>
      </div>
    </div>
  );
};
