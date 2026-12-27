import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  History,
  Globe,
  FileEdit,
  Wifi,
  User,
  Mail,
  Phone,
  MapPin,
  Clipboard,
  X,
  Bolt,
  Square,
  Circle,
  Disc,
  Check,
  Share2,
  Download,
  AlertTriangle,
  Trash2,
  Copy,
} from 'lucide-react';
import { QRPayloadType, QRErrorCorrection, QRModuleStyle, QRItem } from '../../types';
import {
  DEFAULT_QR_FIELDS,
  QR_MAX_BYTES,
  buildQrPayload,
  generateQrMatrix,
  renderQrToCanvas,
  type QrFields,
  type WifiSecurity,
} from './qr';
import {
  addQrHistoryEntry,
  clearQrHistory,
  loadQrHistory,
  removeQrHistoryEntry,
} from './history';

interface QrGeneratorProps {
  initialType?: QRPayloadType;
  onTypeChange: (type: QRPayloadType) => void;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

const PAYLOAD_TABS: { id: QRPayloadType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'url', label: 'URL', icon: Globe },
  { id: 'text', label: 'Text', icon: FileEdit },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'contact', label: 'Contact', icon: User },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'phone', label: 'Phone', icon: Phone },
  { id: 'location', label: 'Location', icon: MapPin },
];

export const QrGeneratorScreen: React.FC<QrGeneratorProps> = ({
  initialType: payloadType = 'url',
  onTypeChange,
  onShowToast,
}) => {
  const [fields, setFields] = useState<QrFields>(DEFAULT_QR_FIELDS);
  const [ecc, setEcc] = useState<QRErrorCorrection>('H');
  const [moduleStyle, setModuleStyle] = useState<QRModuleStyle>('square');
  const [showWatermark, setShowWatermark] = useState<boolean>(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<QRItem[]>(() => loadQrHistory());
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const updateField = <K extends keyof QrFields>(key: K, value: QrFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const payloadString = useMemo(
    () => buildQrPayload(payloadType, fields),
    [payloadType, fields],
  );
  const byteLength = useMemo(
    () => new TextEncoder().encode(payloadString).length,
    [payloadString],
  );

  const qrResult = useMemo(() => {
    if (!payloadString) {
      return { matrix: null, error: 'Enter content above to generate a QR code.', renderMs: 0 };
    }
    const start = performance.now();
    try {
      const matrix = generateQrMatrix(payloadString, ecc);
      return { matrix, error: null, renderMs: Math.max(0.1, performance.now() - start) };
    } catch (err) {
      return {
        matrix: null,
        error: err instanceof Error ? err.message : 'Unable to encode payload.',
        renderMs: 0,
      };
    }
  }, [payloadString, ecc]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !qrResult.matrix) return;
    renderQrToCanvas(canvas, qrResult.matrix, {
      moduleStyle,
      showWatermark,
      ecc,
      pixelSize: 640,
      quietZone: 4,
    });
  }, [qrResult.matrix, moduleStyle, showWatermark, ecc]);

  const eccDescriptions: Record<QRErrorCorrection, string> = {
    L: 'Level L (7% Recovery)',
    M: 'Level M (15% Recovery)',
    Q: 'Level Q (25% Recovery)',
    H: 'Level H (30% Recovery)',
  };

  const handlePasteClipboard = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        onShowToast('Clipboard read is unavailable in this browser');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text) {
        onShowToast('Clipboard is empty');
        return;
      }
      switch (payloadType) {
        case 'url':
          updateField('url', text);
          break;
        case 'text':
          updateField('text', text);
          break;
        case 'wifi':
          updateField('wifiSsid', text);
          break;
        case 'contact':
          updateField('contactName', text);
          break;
        case 'email':
          updateField('emailTo', text);
          break;
        case 'phone':
          updateField('phone', text);
          break;
        case 'location': {
          const match = text.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
          if (match) {
            updateField('latitude', match[1]);
            updateField('longitude', match[2]);
          } else {
            onShowToast('Expected "latitude, longitude"');
            return;
          }
          break;
        }
      }
      onShowToast('Pasted from clipboard');
    } catch {
      onShowToast('Clipboard permission denied');
    }
  };

  const handleCopyPayload = async () => {
    if (!payloadString) return;
    try {
      await navigator.clipboard.writeText(payloadString);
      onShowToast('Payload copied to clipboard');
    } catch {
      onShowToast('Could not copy to clipboard');
    }
  };

  const handleShare = async () => {
    if (!qrResult.matrix) {
      onShowToast('Generate a valid QR code first');
      return;
    }
    setHistory(addQrHistoryEntry(payloadType, payloadString));
    try {
      if (navigator.share) {
        const exportCanvas = document.createElement('canvas');
        renderQrToCanvas(exportCanvas, qrResult.matrix, {
          moduleStyle,
          showWatermark,
          ecc,
          pixelSize: 1024,
          quietZone: 4,
        });
        const blob = await new Promise<Blob | null>((resolve) =>
          exportCanvas.toBlob(resolve, 'image/png'),
        );
        if (blob) {
          const file = new File([blob], `DocuPulse_QR_${payloadType}.png`, { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ title: 'DocuPulse QR Code', text: payloadString, files: [file] });
            return;
          }
        }
        await navigator.share({ title: 'DocuPulse QR Code', text: payloadString });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    await handleCopyPayload();
  };

  const handleSavePng = () => {
    if (!qrResult.matrix) {
      onShowToast('Generate a valid QR code first');
      return;
    }
    const canvas = document.createElement('canvas');
    renderQrToCanvas(canvas, qrResult.matrix, {
      moduleStyle,
      showWatermark,
      ecc,
      pixelSize: 1024,
      quietZone: 4,
    });
    const a = document.createElement('a');
    a.download = `DocuPulse_QR_${payloadType}_${Date.now()}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    setHistory(addQrHistoryEntry(payloadType, payloadString));
    onShowToast('Saved scannable QR PNG (1024×1024)');
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      onShowToast('Geolocation is unavailable in this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateField('latitude', pos.coords.latitude.toFixed(6));
        updateField('longitude', pos.coords.longitude.toFixed(6));
        onShowToast('Current location inserted');
      },
      () => onShowToast('Location permission denied'),
    );
  };

  const handleRestoreHistory = (item: QRItem) => {
    onTypeChange(item.type);
    switch (item.type) {
      case 'url':
        updateField('url', item.payload);
        break;
      case 'text':
        updateField('text', item.payload);
        break;
      case 'email':
        updateField('emailTo', item.payload.replace(/^mailto:/i, '').split('?')[0]);
        break;
      case 'phone':
        updateField('phone', item.payload.replace(/^tel:/i, ''));
        break;
      case 'location': {
        const coords = item.payload.replace(/^geo:/i, '').split('?')[0].split(',');
        if (coords.length >= 2) {
          updateField('latitude', coords[0]);
          updateField('longitude', coords[1]);
        }
        break;
      }
      case 'wifi': {
        const ssid = item.payload.match(/S:((?:\\.|[^;])*)/)?.[1]?.replace(/\\(.)/g, '$1') ?? '';
        const pass = item.payload.match(/P:((?:\\.|[^;])*)/)?.[1]?.replace(/\\(.)/g, '$1') ?? '';
        const sec = item.payload.match(/T:([^;]*)/)?.[1];
        updateField('wifiSsid', ssid);
        updateField('wifiPass', pass);
        updateField('wifiSecurity', sec === 'WEP' || sec === 'nopass' ? sec : 'WPA');
        updateField('wifiHidden', /H:true/i.test(item.payload));
        break;
      }
      case 'contact': {
        const fn = item.payload.match(/^FN:(.+)$/m)?.[1] ?? '';
        const org = item.payload.match(/^ORG:(.+)$/m)?.[1] ?? '';
        const tel = item.payload.match(/^TEL:(.+)$/m)?.[1] ?? '';
        const email = item.payload.match(/^EMAIL:(.+)$/m)?.[1] ?? '';
        updateField('contactName', fn.replace(/\\(.)/g, '$1'));
        updateField('contactOrg', org.replace(/\\(.)/g, '$1'));
        updateField('contactPhone', tel.replace(/\\(.)/g, '$1'));
        updateField('contactEmail', email.replace(/\\(.)/g, '$1'));
        break;
      }
    }
    setHistoryOpen(false);
    onShowToast(`Loaded ${item.title}`);
  };

  return (
    <div className="flex flex-col w-full max-w-2xl mx-auto pt-20 pb-32 px-4 relative">
      {/* Sub-Header / Privacy Callout & History Action */}
      <div className="flex items-center justify-between py-2 mb-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200">
          <ShieldCheck className="w-4 h-4 text-zinc-800" />
          <span className="text-xs text-zinc-800 font-semibold">Zero-Cloud Engine</span>
        </div>
        <button
          onClick={() => {
            setHistory(loadQrHistory());
            setHistoryOpen(true);
          }}
          className="h-8 px-3 rounded-full bg-zinc-100 hover:bg-zinc-200/80 border border-zinc-200 flex items-center gap-1.5 text-zinc-700 transition-all active:scale-95 shadow-sm"
        >
          <History className="w-3.5 h-3.5 text-zinc-800" />
          <span className="text-xs text-zinc-900 font-semibold">History</span>
          <span className="text-[11px] font-bold text-zinc-600">({history.length})</span>
        </button>
      </div>

      {/* Content Type Pill Strip */}
      <section className="mb-4 flex flex-wrap items-center gap-2 py-1">
        {PAYLOAD_TABS.map((item) => {
          const isSelected = payloadType === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onTypeChange(item.id)}
              className={`shrink-0 h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all active:scale-95 ${
                isSelected
                  ? 'bg-[#18181b] text-white'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </section>

      {/* Dynamic Input Card */}
      <div className="bg-white rounded-2xl p-4 border border-zinc-200/90 shadow-sm mb-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-zinc-900 tracking-wide uppercase">
            {payloadType === 'url' && 'Website URL'}
            {payloadType === 'text' && 'Plain Text Payload'}
            {payloadType === 'wifi' && 'Wi-Fi Configuration'}
            {payloadType === 'contact' && 'Contact vCard Details'}
            {payloadType === 'email' && 'Email Recipient & Body'}
            {payloadType === 'phone' && 'Telephone Number'}
            {payloadType === 'location' && 'Geographic Coordinates'}
          </label>
          <div className="flex items-center gap-3">
            {payloadString && (
              <button
                onClick={() => void handleCopyPayload()}
                className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-900 text-xs font-semibold transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            )}
            <button
              onClick={() => void handlePasteClipboard()}
              className="inline-flex items-center gap-1 text-zinc-700 hover:text-zinc-900 text-xs font-bold transition-colors active:scale-95"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>Paste</span>
            </button>
          </div>
        </div>

        {payloadType === 'url' && (
          <div className="relative flex items-center">
            <Globe className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="url"
              value={fields.url}
              onChange={(e) => updateField('url', e.target.value)}
              placeholder="https://example.com"
              className="w-full h-11 pl-9 pr-9 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400 transition-all"
            />
            {fields.url && (
              <button
                onClick={() => updateField('url', '')}
                aria-label="Clear URL"
                className="absolute right-3 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {payloadType === 'text' && (
          <textarea
            rows={3}
            value={fields.text}
            onChange={(e) => updateField('text', e.target.value)}
            placeholder="Enter text to encode into QR..."
            className="w-full p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400 transition-all resize-none"
          />
        )}

        {payloadType === 'wifi' && (
          <div className="space-y-2.5">
            <input
              type="text"
              value={fields.wifiSsid}
              onChange={(e) => updateField('wifiSsid', e.target.value)}
              placeholder="Network Name (SSID)"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
            />
            <div className="grid grid-cols-3 gap-2">
              {(['WPA', 'WEP', 'nopass'] as WifiSecurity[]).map((sec) => (
                <button
                  key={sec}
                  onClick={() => updateField('wifiSecurity', sec)}
                  className={`h-9 rounded-xl text-xs font-semibold border transition-all ${
                    fields.wifiSecurity === sec
                      ? 'bg-[#18181b] text-white border-[#18181b]'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {sec === 'nopass' ? 'Open' : sec}
                </button>
              ))}
            </div>
            {fields.wifiSecurity !== 'nopass' && (
              <input
                type="text"
                value={fields.wifiPass}
                onChange={(e) => updateField('wifiPass', e.target.value)}
                placeholder="Network Password"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            )}
            <label className="flex items-center gap-2 text-xs text-zinc-700 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={fields.wifiHidden}
                onChange={(e) => updateField('wifiHidden', e.target.checked)}
                className="rounded border-zinc-300"
              />
              Hidden network
            </label>
          </div>
        )}

        {payloadType === 'contact' && (
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={fields.contactName}
                onChange={(e) => updateField('contactName', e.target.value)}
                placeholder="Full Name"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
              <input
                type="text"
                value={fields.contactOrg}
                onChange={(e) => updateField('contactOrg', e.target.value)}
                placeholder="Organization (optional)"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="tel"
                value={fields.contactPhone}
                onChange={(e) => updateField('contactPhone', e.target.value)}
                placeholder="Phone Number"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
              <input
                type="email"
                value={fields.contactEmail}
                onChange={(e) => updateField('contactEmail', e.target.value)}
                placeholder="Email Address"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            </div>
          </div>
        )}

        {payloadType === 'email' && (
          <div className="space-y-2">
            <input
              type="email"
              value={fields.emailTo}
              onChange={(e) => updateField('emailTo', e.target.value)}
              placeholder="recipient@example.com"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
            />
            <input
              type="text"
              value={fields.emailSubject}
              onChange={(e) => updateField('emailSubject', e.target.value)}
              placeholder="Subject (optional)"
              className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
            />
            <textarea
              rows={2}
              value={fields.emailBody}
              onChange={(e) => updateField('emailBody', e.target.value)}
              placeholder="Message body (optional)"
              className="w-full p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400 resize-none"
            />
          </div>
        )}

        {payloadType === 'phone' && (
          <div className="relative flex items-center">
            <Phone className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="tel"
              value={fields.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+1 555-019-2834"
              className="w-full h-11 pl-9 pr-9 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400 transition-all"
            />
            {fields.phone && (
              <button
                onClick={() => updateField('phone', '')}
                aria-label="Clear phone"
                className="absolute right-3 text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {payloadType === 'location' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                value={fields.latitude}
                onChange={(e) => updateField('latitude', e.target.value)}
                placeholder="Latitude (-90 to 90)"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
              <input
                type="number"
                step="any"
                value={fields.longitude}
                onChange={(e) => updateField('longitude', e.target.value)}
                placeholder="Longitude (-180 to 180)"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={fields.locationLabel}
                onChange={(e) => updateField('locationLabel', e.target.value)}
                placeholder="Label (optional)"
                className="flex-1 h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:bg-white focus:border-zinc-400"
              />
              <button
                onClick={handleUseLocation}
                className="h-10 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-semibold text-zinc-900 flex items-center gap-1.5 shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Use GPS</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-2 pt-1 text-zinc-500 text-[11px] font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
            <span>
              Payload: <strong className="text-zinc-900">{byteLength}</strong> bytes
            </span>
          </span>
          <span>
            Max: {QR_MAX_BYTES[ecc].toLocaleString()} bytes ({ecc})
          </span>
        </div>
      </div>

      {/* Real-Time Scannable QR Preview Card */}
      <div className="bg-white rounded-2xl p-4 border border-zinc-200/90 shadow-sm mb-4 flex flex-col items-center">
        <div className="w-full flex items-center justify-between mb-3">
          <span className="text-sm font-bold text-zinc-900">Scannable Preview</span>
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-bold">
            <Bolt className="w-3.5 h-3.5 text-zinc-900 fill-zinc-900" />
            <span>
              {qrResult.matrix ? `Version ${qrResult.matrix.version} • ${qrResult.matrix.size}×${qrResult.matrix.size}` : 'Waiting'}
            </span>
          </div>
        </div>

        <div className="relative w-full max-w-64 aspect-square rounded-2xl bg-white p-2 border border-zinc-200 shadow-sm flex items-center justify-center">
          {qrResult.matrix ? (
            <canvas
              ref={previewCanvasRef}
              aria-label={`QR code for ${payloadString}`}
              className="w-full h-full object-contain rounded-lg"
            />
          ) : (
            <div className="p-4 text-center flex flex-col items-center gap-2 text-zinc-500">
              <AlertTriangle className="w-7 h-7 text-amber-500" />
              <p className="text-xs font-medium">{qrResult.error}</p>
            </div>
          )}
        </div>

        {qrResult.matrix && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
            <Check className="w-3.5 h-3.5 text-zinc-900 stroke-[3]" />
            <span>Encoded on-device in {qrResult.renderMs.toFixed(1)} ms</span>
          </div>
        )}
      </div>

      {/* Vector Customization Panel */}
      <div className="bg-white rounded-2xl p-4 border border-zinc-200/90 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-zinc-900">Customization</h2>
          <span className="text-[11px] text-zinc-500 uppercase tracking-wider font-semibold">
            ISO/IEC 18004
          </span>
        </div>

        {/* Error Correction Level */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-zinc-900">Error Correction</span>
            <span className="text-xs font-bold text-zinc-900">{eccDescriptions[ecc]}</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(['L', 'M', 'Q', 'H'] as QRErrorCorrection[]).map((level) => {
              const isSelected = ecc === level;
              return (
                <button
                  key={level}
                  onClick={() => setEcc(level)}
                  className={`h-9 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-[#18181b] text-white shadow-sm'
                      : 'bg-zinc-100 hover:bg-zinc-200/70 border border-zinc-200 text-zinc-800'
                  }`}
                >
                  {level === 'H' ? '★ H (30%)' : level === 'L' ? 'L (7%)' : level === 'M' ? 'M (15%)' : 'Q (25%)'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Module Geometry */}
        <div className="mb-4">
          <span className="block text-xs font-semibold text-zinc-900 mb-2">Module Geometry</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'square' as QRModuleStyle, label: 'Square', icon: Square },
              { id: 'dots' as QRModuleStyle, label: 'Dots', icon: Disc },
              { id: 'smooth' as QRModuleStyle, label: 'Smooth', icon: Circle },
            ].map((st) => {
              const isSelected = moduleStyle === st.id;
              const Icon = st.icon;
              return (
                <button
                  key={st.id}
                  onClick={() => setModuleStyle(st.id)}
                  className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-[#18181b] text-white shadow-sm'
                      : 'bg-zinc-100 border border-zinc-200 text-zinc-700 hover:bg-zinc-200/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Logo Toggle */}
        <div className="flex items-center justify-between pt-2 bg-zinc-50 border border-zinc-200 p-3 rounded-xl">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-zinc-200 flex items-center justify-center text-zinc-900">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="block text-xs font-bold text-zinc-900">DocuPulse Watermark</span>
              <span className="block text-[11px] text-zinc-500">
                {showWatermark && (ecc === 'L' || ecc === 'M')
                  ? 'Tip: use Q or H ECC for best scan reliability'
                  : 'Safe cutout sized for error correction'}
              </span>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={showWatermark}
            onClick={() => setShowWatermark(!showWatermark)}
            className={`w-12 h-7 rounded-full p-0.5 transition-colors relative flex items-center ${
              showWatermark ? 'bg-[#18181b]' : 'bg-zinc-300'
            }`}
          >
            <span
              className={`w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform flex items-center justify-center ${
                showWatermark ? 'translate-x-5' : 'translate-x-0'
              }`}
            >
              {showWatermark && <Check className="w-3.5 h-3.5 text-[#18181b] stroke-[3]" />}
            </span>
          </button>
        </div>
      </div>

      {/* Sticky Bottom Action Buttons */}
      <div className="fixed bottom-0 left-0 right-0 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-xl border-t border-zinc-200 z-40 max-w-2xl mx-auto">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => void handleShare()}
            disabled={!qrResult.matrix}
            className="h-12 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-900 text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 disabled:opacity-50"
          >
            <Share2 className="w-4 h-4" />
            <span>Share QR</span>
          </button>

          <button
            onClick={handleSavePng}
            disabled={!qrResult.matrix}
            className="h-12 rounded-full bg-[#18181b] hover:bg-zinc-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>

      {/* History Modal */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="QR History"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[80vh] bg-white rounded-2xl border border-zinc-200 shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
              <h3 className="text-sm font-bold text-zinc-900">QR History ({history.length})</h3>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button
                    onClick={() => {
                      setHistory(clearQrHistory());
                      onShowToast('QR history cleared');
                    }}
                    className="text-xs font-semibold text-red-600 hover:bg-red-50 px-2 py-1 rounded"
                  >
                    Clear all
                  </button>
                )}
                <button
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history"
                  className="p-1 text-zinc-500 hover:text-zinc-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {history.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">
                  Saved, shared, and scanned QR codes appear here.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-50 border border-zinc-200"
                  >
                    <button
                      onClick={() => handleRestoreHistory(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block text-sm font-semibold text-zinc-900 truncate">
                        {item.title}
                      </span>
                      <span className="block text-xs text-zinc-500 truncate">{item.subtitle}</span>
                    </button>
                    <button
                      onClick={() => setHistory(removeQrHistoryEntry(item.id))}
                      aria-label={`Remove ${item.title}`}
                      className="p-1.5 text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
