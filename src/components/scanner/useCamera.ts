import { useEffect, useRef, useState } from 'react';
import { cameraError, constraints, stopStream, type Facing } from './camera';

export function useCamera(enabled: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(!document.hidden);
  const [source, setSource] = useState<{ facing: Facing; deviceId?: string }>({ facing: 'environment' });
  const [track, setTrack] = useState<MediaStreamTrack>();
  const [devices, setDevices] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [torch, setTorch] = useState(false);
  const [torchError, setTorchError] = useState(false);

  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    const hide = () => setVisible(false);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', update);
    };
  }, []);

  useEffect(() => {
    const element = video.current;
    setTrack(undefined);
    setTorch(false);
    setTorchError(false);
    setError('');
    if (!enabled || !visible || !element) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(window.isSecureContext ? 'Camera access is unavailable here. Use Gallery.' :
        'Open DocuPulse on HTTPS or localhost to use the camera, or use Gallery.');
      return;
    }
    let cancelled = false;
    let stream: MediaStream | undefined;
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints(source.facing, source.deviceId));
        if (cancelled) return stopStream(stream);
        const [camera] = stream.getVideoTracks();
        camera.onended = () => {
          if (cancelled) return;
          setTrack(undefined);
          setError('Camera disconnected. Reconnect it and retry.');
        };
        element.srcObject = stream;
        await element.play();
        if (cancelled || camera.readyState !== 'live') return;
        setTrack(camera);
        const available = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!cancelled) setDevices(available.filter(d => d.kind === 'videoinput').map(d => d.deviceId));
      } catch (err) {
        stopStream(stream);
        if (!cancelled) setError(cameraError(err));
      }
    };
    void start();
    return () => {
      cancelled = true;
      stopStream(stream);
      element.srcObject = null;
    };
  }, [enabled, visible, source]);

  const capabilities = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
  async function toggleTorch() {
    if (!track || !capabilities?.torch) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      if (track.readyState === 'live') setTorch(!torch);
    } catch {
      if (track.readyState === 'live') setTorchError(true);
    }
  }

  function switchCamera() {
    const settings = track?.getSettings();
    const facing = (settings?.facingMode ?? source.facing) === 'user' ? 'environment' : 'user';
    // Prefer the opposite lens on phones, cycle device IDs for unlabeled webcams.
    if (settings?.facingMode || devices.length < 2) {
      setSource({ facing });
    } else {
      const index = devices.indexOf(settings?.deviceId ?? '');
      setSource({ facing, deviceId: devices[(index + 1) % devices.length] });
    }
  }

  return {
    video, error, ready: !!track, torch, torchError, toggleTorch, switchCamera,
    canSwitch: !!track && devices.length !== 1,
    hasTorch: !!capabilities?.torch,
    retry: () => setSource({ facing: source.facing }),
  };
}
