import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5A93C]/50 bg-[#E5A93C]/12 font-semibold text-[#F5CB74] transition-colors hover:bg-[#E5A93C]/22 whitespace-nowrap ${
          compact ? 'w-full px-3 py-2 text-xs' : 'px-4 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Install Android / App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#2A354D] bg-[#171D2B] font-medium text-[#E6ECF5] hover:border-[#E5A93C]/50 whitespace-nowrap ${
            compact ? 'w-full px-3 py-2 text-xs' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 text-[#E5A93C]" />
          Install on iOS
        </button>

        {showGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install FocusFlow AI on iPhone or iPad"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          >
            <div className="w-full max-w-sm rounded-xl border border-[#232B3D] bg-[#121722] p-6">
              <h3 className="text-base font-semibold text-[#F8FAFC]">Install FocusFlow AI on iOS</h3>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#CBD5E1]">
                <li>1. Tap the <strong>Share</strong> icon in Safari’s bottom toolbar.</li>
                <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>3. Tap <strong>Add</strong> to launch FocusFlow AI full-screen offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#E5A93C] py-2 text-xs font-semibold text-[#0B0E14] hover:bg-[#EEB854]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#E5A93C]/50 bg-[#121722] px-3.5 py-2 text-xs font-medium text-[#F5CB74] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      Offline Mode — Timetable, Salah & SM-2 cards are cached locally.
    </div>
  );
};
