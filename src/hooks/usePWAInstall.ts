import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedInstalled = false;
const promptListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    cachedInstalled = true;
    cachedDeferredPrompt = null;
    promptListeners.forEach((fn) => fn());
  });
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    cachedInstalled ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const sync = () => {
      setDeferredPrompt(cachedDeferredPrompt);
      setIsInstalled(detectStandalone());
    };
    sync();

    const ua = window.navigator.userAgent.toLowerCase();
    const isIPadOS =
      window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
    setIsIOS(/iphone|ipad|ipod/.test(ua) || isIPadOS);

    promptListeners.add(sync);
    return () => {
      promptListeners.delete(sync);
    };
  }, []);

  const install = async () => {
    const promptEvent = cachedDeferredPrompt ?? deferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      cachedInstalled = true;
    }
    cachedDeferredPrompt = null;
    promptListeners.forEach((fn) => fn());
    return outcome === 'accepted';
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return isOnline;
}

export type OfflineReadiness = 'checking' | 'ready' | 'unsupported' | 'pending';

export function useOfflineReadiness(): OfflineReadiness {
  const [status, setStatus] = useState<OfflineReadiness>('checking');

  useEffect(() => {
    let active = true;
    async function check() {
      if (!('serviceWorker' in navigator)) {
        if (active) setStatus('unsupported');
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) {
          if (active) setStatus('pending');
          return;
        }
        if (reg.active) {
          // Verify at least one cache store holds entries or SW is active
          if ('caches' in window) {
            const keys = await caches.keys();
            if (keys.length > 0) {
              if (active) setStatus('ready');
              return;
            }
          }
          if (active) setStatus('ready');
        } else {
          if (active) setStatus('pending');
        }
      } catch {
        if (active) setStatus('pending');
      }
    }
    check();

    const onController = () => {
      if (active) check();
    };
    navigator.serviceWorker?.addEventListener('controllerchange', onController);
    const timer = window.setTimeout(check, 2500);
    return () => {
      active = false;
      window.clearTimeout(timer);
      navigator.serviceWorker?.removeEventListener('controllerchange', onController);
    };
  }, []);

  return status;
}
