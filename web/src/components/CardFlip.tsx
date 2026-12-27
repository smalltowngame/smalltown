import { X } from 'lucide-react';
import type { CardCatalogEntry } from '../types/game';
import type { Dictionary } from '../i18n/translations';
import { cardImageForKey } from '../utils/rulesParser';
import { triggerTapHaptic } from '../utils/native';

interface CardModalProps {
  open: boolean;
  onClose: () => void;
  flipped: boolean;
  onToggleFlip: () => void;
  cardKey?: string | null;
  cardInfo?: CardCatalogEntry;
  t: Dictionary;
}

export function CardModal({
  open,
  onClose,
  flipped,
  onToggleFlip,
  cardKey,
  cardInfo,
  t,
}: CardModalProps) {
  if (!open) return null;

  const frontImage = cardInfo?.image ?? cardImageForKey(cardKey);
  const hasCard = Boolean(cardKey);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.myCard}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="relative flex w-full max-w-xs flex-col items-center" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="mb-3 self-end rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>

        {hasCard ? (
          <>
            <button
              type="button"
              onClick={() => {
                void triggerTapHaptic();
                onToggleFlip();
              }}
              className="st-card-scene h-[420px] w-full max-w-[290px] cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b4e13c]"
            >
              <div className={`st-card-inner ${flipped ? 'is-flipped' : ''}`}>
                <div className="st-card-face overflow-hidden rounded-2xl border-2 border-[#78af00]/70 bg-[#141e10] shadow-2xl">
                  <img
                    src="/assets/unflipped.jpg"
                    alt={t.tapToFlip}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25 p-6">
                    <img
                      src="/assets/site_logo.png"
                      alt=""
                      aria-hidden="true"
                      className="w-4/5 drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 text-center text-sm font-semibold text-white">
                    {t.tapToFlip}
                  </div>
                </div>

                <div className="st-card-face st-card-back flex flex-col overflow-hidden rounded-2xl border-2 border-[#b4e13c] bg-[#1b2416] text-white shadow-2xl">
                  <div className="relative min-h-0 flex-1 bg-black">
                    <img
                      src={frontImage}
                      alt={cardInfo?.text.name ?? cardKey ?? ''}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="shrink-0 space-y-1 bg-[#141e10] p-4 text-center">
                    <h2 className="m-0 text-xl font-extrabold capitalize text-[#b4e13c]">
                      {cardInfo?.text.name ?? cardKey}
                    </h2>
                    <p className="m-0 text-sm leading-snug text-[#e8f2dc]/90">
                      {cardInfo?.text.rules ?? ''}
                    </p>
                    {cardInfo?.text.quote ? (
                      <p className="m-0 pt-1 text-xs italic text-[#e8f2dc]/60">
                        “{cardInfo.text.quote}”
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </button>
            <p className="mt-3 text-xs text-white/75">{t.tapToFlip}</p>
          </>
        ) : (
          <div className="w-full rounded-2xl border border-white/20 bg-[#1c2816] p-8 text-center text-white shadow-xl">
            <p className="m-0 text-base font-semibold">{t.noCardYet}</p>
          </div>
        )}
      </div>
    </div>
  );
}
