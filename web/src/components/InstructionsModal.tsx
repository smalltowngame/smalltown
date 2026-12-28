import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  Crown,
  ExternalLink,
  Flag,
  Heart,
  HelpCircle,
  MessageSquare,
  Moon,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Users,
  X,
} from 'lucide-react';
import { CARD_ARTIST_NAME, CARD_ARTIST_URL, type Dictionary } from '../i18n/translations';
import type { Lang } from '../types/game';

export type GuideTab = 'overview' | 'roles' | 'controls';

interface InstructionsModalProps {
  open: boolean;
  initialTab?: GuideTab;
  focusRoleKey?: string | null;
  onClose: () => void;
  lang: Lang;
  t: Dictionary;
}

const PHASE_ICON = {
  waiting: Users,
  night: Moon,
  dawn: Sunrise,
  day: Sun,
  dusk: Sunset,
  over: Flag,
} as const;

const PHASE_BADGE_STYLE = {
  waiting: 'bg-[#4f6d2f]/15 text-[#2d4a0e]',
  night: 'bg-slate-800 text-indigo-200',
  dawn: 'bg-amber-100 text-amber-900',
  day: 'bg-amber-200/80 text-amber-950',
  dusk: 'bg-orange-100 text-orange-900',
  over: 'bg-[#1c2816] text-[#b4e13c]',
} as const;

const WIN_STYLE = {
  village: { card: 'border-emerald-300 bg-emerald-50/90', title: 'text-emerald-950', icon: Shield, iconColor: 'text-emerald-700' },
  wolves: { card: 'border-red-300 bg-red-50/90', title: 'text-red-950', icon: Moon, iconColor: 'text-red-700' },
  lovers: { card: 'border-rose-300 bg-rose-50/90', title: 'text-rose-950', icon: Heart, iconColor: 'text-rose-600' },
} as const;

const TEAM_BADGE = {
  village: 'bg-emerald-100 text-emerald-900',
  wolves: 'bg-red-100 text-red-900',
  neutral: 'bg-amber-100 text-amber-900',
} as const;

const SECTION_ICON: Record<string, typeof Crown> = {
  card: Sparkles,
  master: Crown,
  rules: Sliders,
  modes: Users,
  chat: MessageSquare,
};

const NIGHT_SEQUENCE_KEYS = [
  'werewolf_classic_cupid',
  'werewolf_classic_angel',
  'werewolf_classic_werewolf',
  'werewolf_other_girl',
  'werewolf_classic_seer',
  'werewolf_classic_witch',
] as const;

/** Renders `**bold**` markers safely as <strong> elements for quick diagonal reading. */
function renderBold(text: string, strongClass = 'font-bold text-[#152010]'): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className={strongClass}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export function InstructionsModal({
  open,
  initialTab = 'overview',
  focusRoleKey = null,
  onClose,
  lang,
  t,
}: InstructionsModalProps) {
  const shotsBase = `/assets/guide/shots/${lang}`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<GuideTab>(initialTab);
  const tabRefs = useRef<Record<GuideTab, HTMLButtonElement | null>>({
    overview: null,
    roles: null,
    controls: null,
  });

  // Sync React open prop with native top-layer <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setActiveTab(initialTab);
      if (!dialog.open) {
        dialog.showModal();
      }
      if (initialTab === 'roles' && focusRoleKey) {
        window.requestAnimationFrame(() => {
          const el = dialog.querySelector(`[data-role-key="${focusRoleKey}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, initialTab, focusRoleKey]);

  // Fallback light-dismiss for browsers without HTMLDialogElement closedby support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const tabs: Array<{ key: GuideTab; label: string; icon: typeof BookOpen }> = [
    { key: 'overview', label: t.guideTabOverview, icon: BookOpen },
    { key: 'roles', label: t.guideTabRoles, icon: Sparkles },
    { key: 'controls', label: t.guideTabControls, icon: Sliders },
  ];

  function handleTabKeyDown(e: React.KeyboardEvent, idx: number) {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const nextKey = tabs[nextIdx].key;
    setActiveTab(nextKey);
    const btn = tabRefs.current[nextKey];
    btn?.focus();
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="st-guide-dialog m-auto h-[min(90dvh,760px)] w-[min(96vw,780px)] flex-col overflow-hidden rounded-2xl border-2 border-[#78af00]/50 bg-[#f7faf4] p-0 text-[#1c2816] shadow-2xl"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#78af00] bg-gradient-to-b from-[#1c2816] to-[#141e10] px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-3 text-[#e8f2dc] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#78af00]/20 text-[#b4e13c]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 id={titleId} className="m-0 truncate text-base font-extrabold text-white sm:text-lg">
              {t.instructionsTitle}
            </h1>
            <p className="m-0 truncate text-xs text-[#e8f2dc]/75">{t.instructionsSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current?.close()}
          aria-label={t.close}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#e8f2dc] transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b4e13c]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label={t.guideTabsLabel}
        className="st-tablist-scroll flex shrink-0 overflow-x-auto border-b border-[#78876e]/25 bg-white px-2 sm:px-4"
      >
        {tabs.map(({ key, label, icon: Icon }, idx) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              id={`guide-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={(e) => {
                setActiveTab(key);
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-4 py-3 text-xs font-bold transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#5f9600] sm:text-sm ${
                selected ? 'text-[#2c4f00]' : 'text-[#5b6852] hover:text-[#1c2816]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
              {selected ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 border-b-[3px] border-[#5f9600]"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        {/* Overview Tab */}
        <div
          role="tabpanel"
          aria-labelledby="guide-tab-overview"
          hidden={activeTab !== 'overview'}
          className="space-y-5"
        >
          <section className="overflow-hidden rounded-2xl border border-[#788c69]/30 bg-white shadow-sm">
            <img
              src="/assets/guide/overview.webp"
              alt={t.guideOverviewImgAlt}
              width={800}
              height={450}
              className="aspect-video w-full object-cover"
            />
            <div className="p-4">
              <h2 className="m-0 flex items-center gap-2 text-sm font-extrabold text-[#1c2816] sm:text-base">
                <HelpCircle className="h-4 w-4 text-[#5f9600]" aria-hidden="true" />
                {t.guideIntroTitle}
              </h2>
              <p className="mt-2 mb-0 text-sm leading-relaxed text-[#384430]">
                {renderBold(t.guideIntroBody)}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#788c69]/30 bg-[#eef4e5] p-4">
            <h2 className="m-0 mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#315009]">
              {t.guideQuickStartTitle}
            </h2>
            <ol className="m-0 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-[#25311e]">
              {t.guideQuickStartSteps.map((step, i) => (
                <li key={i}>{renderBold(step)}</li>
              ))}
            </ol>
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            <figure className="m-0 overflow-hidden rounded-2xl border border-slate-700/40 bg-slate-900 shadow-sm">
              <img
                src="/assets/guide/night.webp"
                alt={t.guideNightImgAlt}
                width={800}
                height={450}
                loading="lazy"
                className="aspect-video w-full object-cover"
              />
              <figcaption className="px-3 py-2 text-xs leading-snug text-indigo-100">
                {renderBold(t.guideNightCaption, 'font-bold text-white')}
              </figcaption>
            </figure>
            <figure className="m-0 overflow-hidden rounded-2xl border border-amber-400/50 bg-amber-50 shadow-sm">
              <img
                src="/assets/guide/day.webp"
                alt={t.guideDayImgAlt}
                width={800}
                height={450}
                loading="lazy"
                className="aspect-video w-full object-cover"
              />
              <figcaption className="px-3 py-2 text-xs leading-snug text-amber-950">
                {renderBold(t.guideDayCaption, 'font-bold text-amber-950')}
              </figcaption>
            </figure>
          </div>

          <section>
            <h2 className="m-0 mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#315009]">
              {t.guideRealShotsTitle}
            </h2>
            <div className="st-tablist-scroll flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
              {[
                { src: `${shotsBase}/lobby.webp`, alt: t.guideShotLobbyAlt, caption: t.guideShotLobbyCaption },
                { src: `${shotsBase}/night.webp`, alt: t.guideShotNightAlt, caption: t.guideShotNightCaption },
                { src: `${shotsBase}/day.webp`, alt: t.guideShotDayAlt, caption: t.guideShotDayCaption },
              ].map((shot) => (
                <figure key={shot.src} className="m-0 flex w-44 shrink-0 flex-col sm:w-auto">
                  <div className="overflow-hidden rounded-[20px] border-[3px] border-[#1c2816] bg-[#1c2816] shadow-md">
                    <img
                      src={shot.src}
                      alt={shot.alt}
                      width={480}
                      height={935}
                      loading="lazy"
                      className="block aspect-[480/935] w-full object-cover"
                    />
                  </div>
                  <figcaption className="mt-2 px-1 text-center text-[11px] leading-snug text-[#42503a]">
                    {renderBold(shot.caption)}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section>
            <h2 className="m-0 mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#315009]">
              {t.guidePhasesTitle}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {t.guidePhases.map((phase) => {
                const Icon = PHASE_ICON[phase.key];
                return (
                  <article
                    key={phase.key}
                    className="flex gap-3 rounded-xl border border-[#cfd6c7] bg-white p-3.5 shadow-sm"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${PHASE_BADGE_STYLE[phase.key]}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="m-0 text-sm font-bold text-[#1c2816]">{phase.title}</h3>
                      <p className="m-0 mt-1 text-xs leading-relaxed text-[#46533e]">
                        {renderBold(phase.desc)}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="m-0 mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#315009]">
              {t.guideWinTitle}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {t.guideWinConditions.map((cond) => {
                const style = WIN_STYLE[cond.key];
                const Icon = style.icon;
                return (
                  <article
                    key={cond.key}
                    className={`rounded-xl border p-3.5 ${style.card}`}
                  >
                    <h3 className={`m-0 flex items-center gap-1.5 text-sm font-bold ${style.title}`}>
                      <Icon className={`h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
                      {cond.title}
                    </h3>
                    <p className="m-0 mt-1.5 text-xs leading-relaxed text-[#2d3826]">
                      {renderBold(cond.desc)}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        </div>

        {/* Roles Tab */}
        <div
          role="tabpanel"
          aria-labelledby="guide-tab-roles"
          hidden={activeTab !== 'roles'}
          className="space-y-4"
        >
          <section className="rounded-xl border border-indigo-200 bg-indigo-50/90 p-3.5 text-indigo-950">
            <h2 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <Moon className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              {t.guideNightOrderTitle}
            </h2>
            <div className="st-tablist-scroll mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
              {NIGHT_SEQUENCE_KEYS.map((key, idx) => {
                const role = t.guideRoles.find((r) => r.key === key);
                if (!role) return null;
                return (
                  <div key={key} className="flex shrink-0 items-center gap-1.5">
                    <div className="flex flex-col items-center">
                      <div className="relative">
                        <img
                          src={role.image}
                          alt={role.name}
                          className="h-14 w-10 rounded-md border border-indigo-300/80 object-cover shadow-sm"
                        />
                        <span className="absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-900 text-[9px] font-extrabold text-white shadow">
                          {idx + 1}
                        </span>
                      </div>
                      <span className="mt-1 max-w-[56px] truncate text-[10px] font-bold text-indigo-950">
                        {role.name}
                      </span>
                    </div>
                    {idx < NIGHT_SEQUENCE_KEYS.length - 1 ? (
                      <ArrowRight className="mb-4 h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <p className="m-0 mt-1.5 text-xs leading-relaxed text-indigo-900/90">
              {renderBold(t.guideNightOrderHint, 'font-bold text-indigo-950')}
            </p>
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            {t.guideRoles.map((role) => {
              const isHighlighted = focusRoleKey === role.key;
              return (
                <article
                  key={role.key}
                  data-role-key={role.key}
                  className={`flex gap-3 rounded-2xl border p-3 shadow-sm transition ${
                    isHighlighted
                      ? 'border-2 border-[#5f9600] bg-[#f1f8e2] ring-2 ring-[#5f9600]/20'
                      : 'border-[#cfd6c7] bg-white'
                  }`}
                >
                <img
                  src={role.image}
                  alt={role.name}
                  loading="lazy"
                  className="h-24 w-[68px] shrink-0 rounded-lg border border-black/10 object-cover shadow-sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="m-0 text-sm font-extrabold text-[#1c2816]">{role.name}</h3>
                    <span className="rounded-full bg-[#1c2816] px-2 py-0.5 text-[10px] font-bold text-[#e8f2dc]">
                      {role.order}
                    </span>
                  </div>
                  <span
                    className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${TEAM_BADGE[role.team]}`}
                  >
                    {role.teamLabel}
                  </span>
                  <p className="m-0 mt-1.5 text-xs leading-relaxed text-[#3a4632]">
                    {renderBold(role.desc)}
                  </p>
                  {role.tip ? (
                    <p className="m-0 mt-1 text-[11px] leading-snug text-[#5b6952] italic">
                      {renderBold(role.tip, 'font-bold not-italic text-[#2f3d26]')}
                    </p>
                  ) : null}
                </div>
              </article>
              );
            })}
          </div>

          <p className="m-0 border-t border-[#78876e]/20 pt-3 text-center text-xs text-[#4a5642]">
            {t.cardArtCreditPrefix}{' '}
            <a
              href={CARD_ARTIST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#3f6800] underline decoration-[#5f9600]/45 underline-offset-2 transition hover:text-[#2a4a00] hover:decoration-[#2a4a00]"
            >
              {CARD_ARTIST_NAME}
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          </p>
        </div>

        {/* Controls & Rooms Tab */}
        <div
          role="tabpanel"
          aria-labelledby="guide-tab-controls"
          hidden={activeTab !== 'controls'}
          className="space-y-4"
        >
          {t.guideControlsSections.map((sec) => {
            const Icon = SECTION_ICON[sec.key] ?? Sliders;
            const banner =
              sec.key === 'card'
                ? { src: '/assets/guide/secret-card.webp', alt: t.guideSecretCardImgAlt }
                : sec.key === 'master'
                ? { src: '/assets/guide/master.webp', alt: t.guideMasterImgAlt }
                : null;
            const shot =
              sec.key === 'card'
                ? { src: `${shotsBase}/card.webp`, alt: t.guideShotCardAlt }
                : sec.key === 'master'
                ? { src: `${shotsBase}/master.webp`, alt: t.guideShotMasterAlt }
                : null;
            return (
              <section
                key={sec.key}
                className="overflow-hidden rounded-2xl border border-[#cfd6c7] bg-white shadow-sm"
              >
                {banner ? (
                  <img
                    src={banner.src}
                    alt={banner.alt}
                    width={800}
                    height={450}
                    loading="lazy"
                    className="aspect-video max-h-56 w-full object-cover"
                  />
                ) : null}
                <div className="p-4">
                  <div className={shot ? 'grid items-start gap-4 sm:grid-cols-[1fr_160px]' : ''}>
                    <div>
                      <h2 className="m-0 mb-2.5 flex items-center gap-2 text-sm font-extrabold text-[#1c2816]">
                        <Icon className="h-4 w-4 shrink-0 text-[#5f9600]" aria-hidden="true" />
                        {sec.title}
                      </h2>
                      <dl className="m-0 space-y-2">
                        {sec.items.map((item) => (
                          <div key={item.label} className="text-xs leading-relaxed text-[#3b4733] sm:text-[13px]">
                            <dt className="inline font-bold text-[#1c2816]">{item.label}: </dt>
                            <dd className="m-0 inline">{renderBold(item.desc)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    {shot ? (
                      <div className="mx-auto w-40 shrink-0 overflow-hidden rounded-[18px] border-[3px] border-[#1c2816] bg-[#1c2816] shadow-md sm:w-full">
                        <img
                          src={shot.src}
                          alt={shot.alt}
                          width={480}
                          height={935}
                          loading="lazy"
                          className="block aspect-[480/935] w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>
            );
          })}

          <section className="rounded-2xl border border-[#cfd6c7] bg-white p-4 shadow-sm">
            <div className="grid items-start gap-4 sm:grid-cols-[1fr_160px]">
              <div>
                <h2 className="m-0 mb-2.5 text-sm font-extrabold text-[#1c2816]">
                  {t.guideLobbyColorsTitle}
                </h2>
                <ul className="m-0 list-none space-y-2 p-0">
                  {t.guideLobbyColors.map((entry) => (
                    <li key={entry.label} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#3b4733] sm:text-[13px]">
                      <span
                        aria-hidden="true"
                        className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-md border ${entry.swatch}`}
                      />
                      <span>
                        <strong className="text-[#1c2816]">{entry.label}:</strong> {renderBold(entry.desc)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mx-auto w-40 shrink-0 overflow-hidden rounded-[18px] border-[3px] border-[#1c2816] bg-[#1c2816] shadow-md sm:w-full">
                <img
                  src={`${shotsBase}/lobby.webp`}
                  alt={t.guideShotLobbyAlt}
                  width={480}
                  height={935}
                  loading="lazy"
                  className="block aspect-[480/935] w-full object-cover"
                />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 justify-end border-t border-[#78876e]/25 bg-white px-4 pt-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+0.625rem)] sm:px-5">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="h-10 cursor-pointer rounded-xl bg-[#5f9600] px-5 text-sm font-bold text-white transition hover:bg-[#4e7e00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c2816]"
        >
          {t.close}
        </button>
      </div>
    </dialog>
  );
}
