import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import type { Dictionary } from '../i18n/translations';
import { isStandaloneDisplay, type MobileStoreTarget } from '../utils/store';

const DISMISS_STORAGE_KEY = 'smltown_app_banner_dismissed';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface AppDownloadBannerProps {
  target: MobileStoreTarget | null;
  t: Dictionary;
}

export function AppDownloadBanner({ target, t }: AppDownloadBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());

  if (!target || dismissed || isStandaloneDisplay()) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <aside
      aria-label={t.appBannerTitle(target.storeName)}
      className="relative mt-4 flex flex-col gap-3 rounded-2xl border border-[#5f9600]/35 bg-[#eef5e3]/95 p-3.5 pr-10 text-[#1c2816] shadow-sm sm:flex-row sm:items-center sm:pr-3.5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5f9600] text-white shadow-sm">
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-bold leading-snug text-[#1c2c0a]">
            {t.appBannerTitle(target.storeName)}
          </p>
          <p className="mt-0.5 mb-0 text-xs leading-snug text-[#3d4c31]">
            {t.appBannerDesc}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:justify-end">
        <a
          href={target.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#416900] bg-[#5f9600] px-3.5 text-xs font-bold whitespace-nowrap text-white shadow-sm transition hover:bg-[#4e7e00] sm:w-auto"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.appBannerCta}</span>
        </a>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t.appBannerDismiss}
          className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-[#4b5642] transition hover:bg-black/5 hover:text-[#1c2816] sm:static sm:h-9 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
