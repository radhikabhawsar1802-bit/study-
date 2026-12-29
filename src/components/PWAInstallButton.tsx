import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const canShow = isInstallable || isIOS;
  if (!canShow) {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <div className="rounded-2xl bg-gradient-to-br from-[#EEF3FF] via-[#F4F1FF] to-white border border-[#E5E9F6] p-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#141B2D]">
              Install StudySphere
            </p>
            <p className="text-xs text-[#56617C] mt-0.5">
              Add it to your home screen for quick, app-like access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 study-shadow hover:brightness-105 transition-all"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isIOS && !isInstallable ? 'How to install' : 'Install'}</span>
          </button>
        </div>
      ) : variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[34px] px-2.5 rounded-lg bg-[#EEF2FF] text-[#4F46E5] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-[#E0E7FF] transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#EEF2FF] text-[#2563EB] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#E0E7FF] transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>{isIOS && !isInstallable ? 'Install on iOS' : 'Install app'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-6 study-shadow-lg">
            <div className="w-10 h-1.5 bg-[#DCE2F0] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-semibold text-[#141B2D]"
                >
                  Install on iPhone or iPad
                </h3>
                <p className="text-xs text-[#56617C] mt-0.5">
                  Add StudySphere to your home screen in two steps
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close instructions"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F0F3FA] text-[#56617C] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-3 text-sm text-[#3C465E]">
              <li className="flex items-start gap-3 rounded-2xl bg-[#F7F9FC] p-3">
                <Share className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-[#F7F9FC] p-3">
                <Download className="h-4 w-4 text-[#6D28D9] shrink-0 mt-0.5" />
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#141B2D] text-white text-sm font-semibold hover:bg-[#1E2942] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
