import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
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
