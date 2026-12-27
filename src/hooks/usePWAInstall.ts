import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export const ANDROID_APK_URL =
  'https://github.com/amiitt001/DocuPulse/releases/latest/download/docupulse.apk';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Capture install events at module scope so navigating between screens never loses the prompt.
let cachedPrompt: BeforeInstallPromptEvent | null = null;
let cachedInstalled = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

function detectAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /android/i.test(window.navigator.userAgent);
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Capacitor.isNativePlatform() ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isLegacyIOS = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isLegacyIOS || isIPadOS;
}

if (typeof window !== 'undefined') {
  cachedInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    cachedInstalled = true;
    cachedPrompt = null;
    notify();
  });

  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener?.('change', (e) => {
    cachedInstalled = e.matches || detectStandalone();
    notify();
  });
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS] = useState<boolean>(detectIOS);
  const [isAndroid] = useState<boolean>(detectAndroid);

  useEffect(() => {
    const update = () => setTick((t) => t + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!cachedPrompt) return false;
    const promptEvent = cachedPrompt;
    // BeforeInstallPromptEvent is single-use; clear before awaiting user choice.
    cachedPrompt = null;
    notify();
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      cachedInstalled = true;
      notify();
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!cachedPrompt,
    isInstalled: cachedInstalled,
    isIOS,
    isAndroid,
    isNative: Capacitor.isNativePlatform(),
    install,
  };
}
