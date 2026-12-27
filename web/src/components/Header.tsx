import type { ReactNode } from 'react';
import type { Lang } from '../types/game';
import type { Dictionary } from '../i18n/translations';

interface HeaderProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  t: Dictionary;
  subtitle?: string;
  rightSlot?: ReactNode;
  leftSlot?: ReactNode;
  compact?: boolean;
}

export function Header({
  lang,
  onChangeLang,
  t,
  subtitle,
  rightSlot,
  leftSlot,
  compact = false,
}: HeaderProps) {
  return (
    <header
      className="st-safe-top z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b-2 border-[#78af00] bg-gradient-to-b from-[#1c2816] to-[#141e10] px-4 py-2.5 text-[#e8f2dc] shadow-md"
    >
      <div className="flex min-w-0 items-center gap-3">
        {leftSlot}
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="m-0 leading-none">
            <img
              src="/assets/site_logo.png"
              alt="Small Town"
              width={300}
              height={86}
              className={compact ? 'block h-7 w-auto sm:h-8' : 'block h-8 w-auto sm:h-9'}
            />
          </h1>
          {subtitle ? (
            <p className="m-0 truncate text-xs text-[#e8f2dc]/75">{subtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {rightSlot}
        <div
          role="group"
          aria-label={t.langLabel}
          className="flex items-center opacity-70 transition-opacity hover:opacity-100 focus-within:opacity-100"
        >
          {(['es', 'en'] as const).map((code, idx) => {
            const active = lang === code;
            return (
              <span key={code} className="inline-flex items-center">
                {idx > 0 ? (
                  <span aria-hidden="true" className="mx-1 text-[10px] text-[#e8f2dc]/30">
                    /
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`cursor-pointer rounded-sm px-1 py-0.5 text-[11px] uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b4e13c] ${
                    active
                      ? 'font-bold text-[#e8f2dc]/95 underline decoration-[#b4e13c]/70 underline-offset-4'
                      : 'font-medium text-[#e8f2dc]/45 hover:text-[#e8f2dc]/90'
                  }`}
                >
                  {code}
                </button>
              </span>
            );
          })}
        </div>
      </div>
    </header>
  );
}
