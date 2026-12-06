import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

interface PwaInstallSnapshot {
  canInstall: boolean;
  isStandalone: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersInitialized = false;
const subscribers = new Set<() => void>();

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaMatch = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mediaMatch || iosStandalone;
}

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

function ensureGlobalPwaListeners() {
  if (listenersInitialized || typeof window === 'undefined') return;
  listenersInitialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifySubscribers();
  });

  const mq = window.matchMedia?.('(display-mode: standalone)');
  mq?.addEventListener?.('change', () => {
    if (checkIsStandalone()) {
      deferredPrompt = null;
    }
    notifySubscribers();
  });
}

function getSnapshot(): PwaInstallSnapshot {
  const isStandalone = checkIsStandalone();
  return {
    isStandalone,
    canInstall: !isStandalone && deferredPrompt !== null
  };
}

// Inicia la escucha tan pronto se importa el módulo para no perder beforeinstallprompt en /login
ensureGlobalPwaListeners();

export function usePwaInstall() {
  const [snapshot, setSnapshot] = useState<PwaInstallSnapshot>(() => getSnapshot());
  const [isPrompting, setIsPrompting] = useState(false);

  useEffect(() => {
    ensureGlobalPwaListeners();
    const update = () => setSnapshot(getSnapshot());
    subscribers.add(update);
    update();
    return () => {
      subscribers.delete(update);
    };
  }, []);

  const promptInstall = async (): Promise<boolean> => {
    if (!deferredPrompt || isPrompting) return false;
    setIsPrompting(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPrompt = null;
        notifySubscribers();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsPrompting(false);
    }
  };

  return {
    canInstall: snapshot.canInstall,
    isStandalone: snapshot.isStandalone,
    isPrompting,
    promptInstall
  };
}
