import type { ReactNode } from 'react';
import type { Lang } from '../types/game';
import type { Dictionary } from '../i18n/translations';

interface HeaderProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  t: Dictionary;
  subtitle?: string;
  hideSubtitleMobile?: boolean;
  hideLang?: boolean;
  mobileStyle?: boolean;
  maxWidthClass?: string;
  rightSlot?: ReactNode;
  leftSlot?: ReactNode;
  compact?: boolean;
}

export function Header({
  lang,
  onChangeLang,
  t,
  subtitle,
  hideSubtitleMobile = false,
  hideLang = false,
  mobileStyle = false,
  maxWidthClass,
  rightSlot,
  leftSlot,
  compact = false,
}: HeaderProps) {
  return (
    <header
      className="z-20 shrink-0 border-b-2 border-[#78af00] bg-gradient-to-b from-[#1c2816] to-[#141e10] pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-3 text-[#e8f2dc] shadow-md"
    >
      <div
        className={`flex flex-nowrap items-center justify-between gap-2 px-3 sm:px-4 ${
          mobileStyle ? '' : 'sm:gap-4'
        } ${maxWidthClass ? `mx-auto w-full ${maxWidthClass}` : 'w-full'}`}
      >
        <div className={`flex min-w-0 flex-1 items-center gap-2 ${mobileStyle ? '' : 'sm:gap-3'}`}>
          {leftSlot ? <div className="shrink-0">{leftSlot}</div> : null}
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="m-0 leading-none">
              <img
                src="/assets/site_logo.png"
                alt="Small Town"
                width={300}
                height={86}
                className={
                  compact
                    ? 'block h-6 w-auto max-w-[125px] object-contain object-left sm:h-8 sm:max-w-none'
                    : mobileStyle
                    ? 'block h-7 w-auto max-w-[155px] object-contain object-left'
                    : 'block h-7 w-auto max-w-[155px] object-contain object-left sm:h-9 sm:max-w-none'
                }
              />
            </h1>
            {subtitle && !mobileStyle ? (
              <p
                className={`m-0 truncate text-[11px] text-[#e8f2dc]/75 sm:text-xs ${
                  hideSubtitleMobile ? 'hidden sm:block' : 'block'
                }`}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className={`flex shrink-0 items-center gap-1.5 ${mobileStyle ? '' : 'sm:gap-2.5'}`}>
          {rightSlot}
          {!hideLang ? (
            <div
              role="group"
              aria-label={t.langLabel}
              className="hidden items-center opacity-75 transition-opacity hover:opacity-100 focus-within:opacity-100 sm:flex"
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
          ) : null}
        </div>
      </div>
    </header>
  );
}
