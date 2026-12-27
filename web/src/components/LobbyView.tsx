import { useMemo, useState } from 'react';
import { Lock, LogOut, RefreshCw, Search, Trash2, Users } from 'lucide-react';
import type { GameSummary, Lang, ServerSettings } from '../types/game';
import type { Dictionary } from '../i18n/translations';
import { Header } from './Header';

interface LobbyViewProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  t: Dictionary;
  settings: ServerSettings | null;
  games: GameSummary[];
  loading: boolean;
  creating: boolean;
  onReload: () => void;
  onCreateGame: (name: string) => Promise<void>;
  onOpenGame: (game: GameSummary) => void;
  onDeleteGame: (gameId: number) => Promise<void>;
  onExitGame: (gameId: number) => Promise<void>;
  isOnline: boolean;
}

export function LobbyView({
  lang,
  onChangeLang,
  t,
  settings,
  games,
  loading,
  creating,
  onReload,
  onCreateGame,
  onOpenGame,
  onDeleteGame,
  onExitGame,
  isOnline,
}: LobbyViewProps) {
  const [query, setQuery] = useState('');

  const trimmed = query.trim();

  const filteredGames = useMemo(() => {
    if (!trimmed) return games;
    const lower = trimmed.toLowerCase();
    return games.filter((g) => g.name.toLowerCase().includes(lower));
  }, [games, trimmed]);

  const exactMatch = useMemo(() => {
    if (!trimmed) return false;
    return games.some((g) => g.name.toLowerCase() === trimmed.toLowerCase());
  }, [games, trimmed]);

  const canCreate = trimmed.length >= 3 && !exactMatch && !creating;

  let hintText = t.roomNameHint;
  let hintClass = 'text-[#374132]';
  if (trimmed.length > 0 && trimmed.length < 3) {
    hintText = t.roomHintTooShort;
    hintClass = 'text-[#9a3412] font-medium';
  } else if (trimmed.length >= 3 && exactMatch) {
    hintText = t.roomHintExists;
    hintClass = 'text-[#9a3412] font-medium';
  } else if (trimmed.length >= 3) {
    hintText = t.roomHintAvailable;
    hintClass = 'text-[#166534] font-semibold';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canCreate) return;
    await onCreateGame(trimmed);
  }

  async function handleQuickCreate() {
    const code = Math.floor(1000 + Math.random() * 9000);
    await onCreateGame(`room-${code}`);
  }

  const activePlayers = settings?.activePlayers ?? 0;
  const activeGames = settings?.activeGames ?? games.length;

  return (
    <div className="flex h-full flex-col overflow-hidden st-bg-pattern">
      <Header
        lang={lang}
        onChangeLang={onChangeLang}
        t={t}
        subtitle={t.appTagline}
        rightSlot={
          <span className="text-xs font-semibold text-[#e8f2dc]/85">
            {t.activeStats(activePlayers, activeGames)}
          </span>
        }
      />

      {!isOnline ? (
        <div className="shrink-0 border-b border-amber-500/40 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-900">
          {t.offlineBanner}
        </div>
      ) : null}

      <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-4 pt-4">
        <form onSubmit={handleSubmit} noValidate className="mb-3 shrink-0">
          <label htmlFor="room-name-input" className="sr-only">
            {t.roomInputLabel}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7862]"
              />
              <input
                id="room-name-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={40}
                autoComplete="off"
                placeholder={t.roomPlaceholder}
                aria-describedby="room-name-hint"
                className="h-12 w-full rounded-xl border border-[#829173] bg-white pr-4 pl-10 text-base text-[#1e2319] shadow-sm outline-none transition focus:border-[#5f9600] focus:ring-2 focus:ring-[#5f9600]/25"
              />
            </div>
            <button
              type="submit"
              disabled={!canCreate}
              className={`h-12 shrink-0 rounded-xl border px-5 text-sm font-bold shadow-sm transition sm:min-w-[144px] ${
                canCreate
                  ? 'cursor-pointer border-[#416900] bg-[#6ca200] text-white hover:bg-[#5c8c00]'
                  : 'cursor-not-allowed border-[#b9c0b2] bg-[#e8ece4] text-[#6e7669] shadow-none'
              }`}
            >
              {creating ? '...' : t.createGame}
            </button>
          </div>
          <p id="room-name-hint" aria-live="polite" className={`mt-1.5 px-1 text-xs sm:text-[13px] ${hintClass}`}>
            {hintText}
          </p>
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          {filteredGames.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {filteredGames.map((game) => {
                const isPlaying = Number(game.playing) > 0;
                const isOwner = Number(game.own) > 0;
                const isStarted = Number(game.status) > 0 && Number(game.status) < 5;
                const hasPassword = Boolean(game.password);
                const hasUnread = Boolean(game.message);

                let cardStyle = 'border-[#879878] bg-[#eef2ea] hover:border-[#5f9100] hover:bg-[#f6faf2]';
                if (isPlaying && hasUnread) {
                  cardStyle = 'border-[#73be00] bg-[#dcff6e]';
                } else if (isPlaying) {
                  cardStyle = 'border-[#73af00] bg-[#d2ee82]';
                } else if (isStarted) {
                  cardStyle = 'border-[#9b6464] bg-[#e6cdcd]';
                }

                return (
                  <li key={game.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenGame(game)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenGame(game);
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d] ${cardStyle}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-base font-bold text-[#1c2a0e]">
                            {game.name}
                          </span>
                          {hasPassword ? (
                            <Lock className="h-3.5 w-3.5 text-[#5a6354]" aria-label={t.passwordRequired} />
                          ) : null}
                          {isPlaying ? (
                            <span className="rounded-full bg-[#2e5200]/15 px-2 py-0.5 text-[11px] font-bold text-[#2e5200]">
                              {t.playingHere}
                            </span>
                          ) : null}
                          {isStarted ? (
                            <span className="rounded-full bg-[#7f1d1d]/15 px-2 py-0.5 text-[11px] font-bold text-[#7f1d1d]">
                              {t.gameStarted}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#4b5642]">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Users className="h-3.5 w-3.5" />
                            {t.playersCount(Number(game.players) || 0)}
                          </span>
                          {game.admin ? (
                            <span>
                              {t.hostLabel}: <strong className="font-semibold text-[#2d3824]">{game.admin}</strong>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {isPlaying && !isOwner ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onExitGame(game.id);
                            }}
                            title={t.exitGame}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-black/15 bg-white/80 px-2.5 text-xs font-semibold text-[#3f4938] transition hover:bg-white"
                          >
                            <LogOut className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{t.exitGame}</span>
                          </button>
                        ) : null}
                        {isOwner ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onDeleteGame(game.id);
                            }}
                            title={t.deleteGame}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-300 bg-white/90 px-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{t.deleteGame}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : trimmed.length > 0 ? (
            <div className="rounded-2xl border border-dashed border-[#6e825f]/60 bg-white/90 px-5 py-6 text-center text-sm text-[#323e2a]">
              {t.noSearchMatches}
            </div>
          ) : !loading ? (
            <section
              aria-labelledby="onboarding-title"
              className="rounded-2xl border border-[#6e825f]/35 bg-white/95 p-5 shadow-lg shadow-[#14230a]/10"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#78876e]/25 pb-4">
                <div>
                  <h2 id="onboarding-title" className="m-0 text-xl font-bold text-[#1c2c0a]">
                    {t.emptyTitle}
                  </h2>
                  <p className="mt-1 mb-0 max-w-xl text-sm leading-relaxed text-[#414b3a]">
                    {t.emptyIntro}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => void handleQuickCreate()}
                  className="h-11 w-full shrink-0 cursor-pointer rounded-xl border border-[#375f00] bg-[#5f9600] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#4e7e00] sm:w-auto"
                >
                  {t.quickCreate}
                </button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#788c69]/25 bg-[#f6f9f2] p-4">
                  <h3 className="m-0 mb-2 text-xs font-extrabold uppercase tracking-wider text-[#38560e]">
                    {t.howToTitle}
                  </h3>
                  <ol className="m-0 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-[#2a3224]">
                    <li>{t.howToStep1}</li>
                    <li>{t.howToStep2}</li>
                    <li>{t.howToStep3}</li>
                  </ol>
                </div>

                <div className="rounded-xl border border-[#788c69]/25 bg-[#f6f9f2] p-4">
                  <h3 className="m-0 mb-2 text-xs font-extrabold uppercase tracking-wider text-[#38560e]">
                    {t.rolesTitle}
                  </h3>
                  <ul className="m-0 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-[#2a3224]">
                    {t.roleDescriptions.map((r) => (
                      <li key={r.key}>
                        <strong>{r.name}</strong> — {r.desc}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ) : (
            <div className="flex justify-center py-12 text-sm text-[#4a5642]">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              {t.reconnecting}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between px-1 text-[11px] text-[#4b5642]/75">
            <span>Small Town</span>
            <a href="/policy.html" className="underline hover:text-[#1c2816]">
              {t.privacyPolicy}
            </a>
          </div>
        </div>
      </main>

      <footer className="st-safe-bottom shrink-0 border-t border-black/15 bg-white">
        <button
          type="button"
          onClick={onReload}
          disabled={loading}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 text-sm font-bold text-[#2a3c12] transition hover:bg-[#f2f6ec] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          {t.reload}
        </button>
      </footer>
    </div>
  );
}
