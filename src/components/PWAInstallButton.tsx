import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell } from './ui/DesignSystem';

export const PWAInstallButton: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-lg bg-[#2A1810] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#462A1D] transition-colors cursor-pointer ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>Install Offline App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#DFCEB8] bg-[#FFFDF8] px-3 py-2 text-xs font-semibold text-[#2A1810] hover:bg-[#E8DAC8]/50 cursor-pointer ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#2A1810] shrink-0" />
          <span>Install on iOS</span>
        </button>

        <ModalShell
          isOpen={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          labelledBy="ios-pwa-install-title"
          backdropClassName="bg-black/50"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#FFFDF8] border border-[#DFCEB8] p-6 shadow-xl space-y-3">
            <h3
              id="ios-pwa-install-title"
              className="font-display text-lg font-semibold text-[#2A1810]"
            >
              Install TourX AI for Offline Travel
            </h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari toolbar.
              <br />
              2. Select <strong>Add to Home Screen</strong> to keep downloaded
              Tamil Nadu packs accessible offline.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="min-h-[40px] w-full rounded-lg bg-[#2A1810] py-2.5 text-xs font-semibold text-white hover:bg-[#462A1D] cursor-pointer"
            >
              Close
            </button>
          </div>
        </ModalShell>
      </>
    );
  }

  return null;
};

export const OfflineStatusBanner: React.FC<{
  simulatedOffline: boolean;
  onOpenOfflineHub: () => void;
}> = ({ simulatedOffline, onOpenOfflineHub }) => {
  const isBrowserOnline = useOnlineStatus();
  const isOffline = simulatedOffline || !isBrowserOnline;

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-950 text-amber-50 px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-3 border-b border-amber-800"
    >
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>
          {simulatedOffline
            ? 'Airplane Mode Simulation Active — Using Local Offline Vault Only'
            : 'Offline Mode — Device Disconnected · Serving Cached Packs & Saved Trips'}
        </span>
      </span>
      <button
        type="button"
        onClick={onOpenOfflineHub}
        className="underline font-semibold text-amber-300 hover:text-white cursor-pointer"
      >
        Open Offline Vault
      </button>
    </div>
  );
};
