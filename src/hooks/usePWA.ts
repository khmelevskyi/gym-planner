import { useState, useEffect } from 'react';

/**
 * PWA installation state and handlers
 */
interface PWAInstallState {
  /** Whether the app can be installed (install prompt is available) */
  canInstall: boolean;
  /** Whether the app is already installed (running in standalone mode) */
  isInstalled: boolean;
  /** Trigger the install prompt */
  promptInstall: () => Promise<boolean>;
}

/**
 * Hook for managing PWA installation.
 * 
 * Captures the `beforeinstallprompt` event and provides methods to:
 * - Check if the app can be installed
 * - Check if already running as installed PWA
 * - Trigger the native install prompt
 * 
 * @example
 * ```tsx
 * function InstallButton() {
 *   const { canInstall, isInstalled, promptInstall } = usePWAInstall();
 *   
 *   if (isInstalled) return <p>App installed!</p>;
 *   if (!canInstall) return null;
 *   
 *   return <button onClick={promptInstall}>Install App</button>;
 * }
 * ```
 */
export function usePWAInstall(): PWAInstallState {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Check if already installed (running in standalone mode)
    const isStandalone = 
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error - iOS Safari specific property
      window.navigator.standalone === true;
    
    setIsInstalled(isStandalone);

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the default browser prompt
      e.preventDefault();
      // Save the event for later use
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    // Listen for app installed event
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<boolean> => {
    if (!installPrompt) {
      return false;
    }

    // Show the install prompt
    installPrompt.prompt();

    // Wait for the user's response
    const { outcome } = await installPrompt.userChoice;

    // Clear the saved prompt (it can only be used once)
    setInstallPrompt(null);

    return outcome === 'accepted';
  };

  return {
    canInstall: !!installPrompt,
    isInstalled,
    promptInstall,
  };
}

/**
 * Hook to check if the app is online/offline.
 * Useful for showing offline indicators in the UI.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

// Type definition for the BeforeInstallPromptEvent
// This is not in standard TypeScript libs
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Extend Window interface
declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

