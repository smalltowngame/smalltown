import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Lock,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { GameSummary, Lang, ServerSettings } from '../types/game';
import { CARD_ARTIST_NAME, CARD_ARTIST_URL, type Dictionary } from '../i18n/translations';
import { Header } from './Header';
import { AppDownloadBanner } from './AppDownloadBanner';
import { getMobileStoreTarget } from '../utils/store';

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
  onSearchGameByName: (name: string) => Promise<GameSummary[]>;
  onOpenGame: (game: GameSummary) => void;
  onObserveGame: (game: GameSummary) => void;
  onDeleteGame: (gameId: number) => Promise<void>;
  onExitGame: (gameId: number) => Promise<void>;
  onOpenInstructions: (tab?: 'overview' | 'roles' | 'controls', roleKey?: string) => void;
  isOnline: boolean;
}

function parseTimestampMs(rawTs?: number | null, rawStr?: string | null): number | null {
  if (rawTs != null) {
    const ts = Number(rawTs);
    if (Number.isFinite(ts) && ts > 0) {
      return ts < 1e12 ? ts * 1000 : ts;
    }
  }
  if (!rawStr) return null;
  const trimmed = String(rawStr).trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) {
      return num < 1e12 ? num * 1000 : num;
    }
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function formatCreated(
  game: GameSummary,
  nowMs: number,
  lang: Lang,
  t: Dictionary
): { label: string; title: string; ms: number } | null {
  const ms = parseTimestampMs(game.createdAtTs, game.createdAt);
  if (ms === null) return null;

  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  let label: string;
  if (diffSec < 60) {
    label = t.createdNow;
  } else if (diffMin < 60) {
    label = t.createdMinutesAgo(diffMin);
  } else if (diffHours < 24) {
    label = t.createdHoursAgo(diffHours);
  } else {
    label = t.createdDaysAgo(diffDays);
  }

  const locale = lang === 'es' ? 'es-ES' : 'en-US';
  const exact = new Date(ms).toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return {
    label,
    title: t.createdTitle(exact),
    ms,
  };
}

function formatActivity(
  game: GameSummary,
  nowMs: number,
  lang: Lang,
  t: Dictionary
): { label: string; title: string; dotClass: string; textClass: string; ms: number } | null {
  const ms = parseTimestampMs(game.lastConnectionTs, game.lastConnection);
  if (ms === null) return null;

  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  let label: string;
  let dotClass: string;
  let textClass: string;

  if (diffSec < 60) {
    label = t.activeNow;
    dotClass = 'bg-emerald-500';
    textClass = 'font-semibold text-emerald-800';
  } else if (diffMin <= 5) {
    label = t.activeMinutesAgo(diffMin);
    dotClass = 'bg-emerald-500';
    textClass = 'font-semibold text-emerald-800';
  } else if (diffMin < 60) {
    label = t.minutesAgo(diffMin);
    dotClass = 'bg-amber-500';
    textClass = 'font-medium text-amber-900';
  } else if (diffHours < 24) {
    label = t.hoursAgo(diffHours);
    dotClass = 'bg-[#8d9685]';
    textClass = 'text-[#4b5642]';
  } else {
    label = t.daysAgo(diffDays);
    dotClass = 'bg-[#a4aca0]';
    textClass = 'text-[#5b6553]';
  }

  const locale = lang === 'es' ? 'es-ES' : 'en-US';
  const exact = new Date(ms).toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return {
    label,
    title: t.lastActivityTitle(exact),
    dotClass,
    textClass,
    ms,
  };
}

function getPhaseBadge(status: number, t: Dictionary): { label: string; className: string; icon: typeof Moon | null } {
  switch (status) {
    case 1:
      return {
        label: t.lobbyPhaseNight,
        className: 'bg-[#1e293b]/15 text-[#1e293b]',
        icon: Moon,
      };
    case 2:
      return {
        label: t.lobbyPhasePreDay,
        className: 'bg-amber-600/15 text-amber-900',
        icon: Sunrise,
      };
    case 3:
      return {
        label: t.lobbyPhaseDay,
        className: 'bg-amber-500/20 text-amber-900',
        icon: Sun,
      };
    case 4:
      return {
        label: t.lobbyPhasePostDay,
        className: 'bg-orange-700/15 text-orange-900',
        icon: Sunset,
      };
    case 5:
      return {
        label: t.lobbyPhaseGameOver,
        className: 'bg-[#4b5642]/15 text-[#4b5642]',
        icon: Flag,
      };
    default:
      return {
        label: t.lobbyPhaseWaiting,
        className: 'bg-[#4f6d2f]/12 text-[#365018]',
        icon: null,
      };
  }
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
  onSearchGameByName,
  onOpenGame,
  onObserveGame,
  onDeleteGame,
  onExitGame,
  onOpenInstructions,
  isOnline,
}: LobbyViewProps) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [remoteMatches, setRemoteMatches] = useState<GameSummary[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const mobileStore = useMemo(() => getMobileStoreTarget(), []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const trimmed = query.trim();

  const localExactMatch = useMemo(() => {
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    return games.some((g) => g.name.toLowerCase() === lower);
  }, [games, trimmed]);

  useEffect(() => {
    if (!isOnline || trimmed.length < 3 || localExactMatch) {
      setRemoteMatches([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    setRemoteMatches([]);

    const timer = window.setTimeout(async () => {
      try {
        const found = await onSearchGameByName(trimmed);
        if (!cancelled) {
          setRemoteMatches(found);
        }
      } finally {
        if (!cancelled) {
          setSearchingRemote(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOnline, trimmed, localExactMatch, onSearchGameByName]);

  const filteredGames = useMemo(() => {
    if (!trimmed) return games;
    const lower = trimmed.toLowerCase();
    const localFiltered = games.filter((g) => g.name.toLowerCase().includes(lower));
    if (remoteMatches.length === 0) return localFiltered;
    const seen = new Set(localFiltered.map((g) => g.id));
    const merged = [...localFiltered];
    for (const rm of remoteMatches) {
      if (!seen.has(rm.id) && rm.name.toLowerCase() === lower) {
        merged.push(rm);
        seen.add(rm.id);
      }
    }
    return merged;
  }, [games, remoteMatches, trimmed]);

  const { openGamesCount, inProgressGamesCount, hasUserGame } = useMemo(() => {
    let openCount = 0;
    let startedCount = 0;
    let playingAny = false;
    for (const g of filteredGames) {
      const s = Number(g.status) || 0;
      if (s === 0) openCount += 1;
      else if (s > 0 && s < 5) startedCount += 1;
      if (Number(g.playing) > 0) playingAny = true;
    }
    return {
      openGamesCount: openCount,
      inProgressGamesCount: startedCount,
      hasUserGame: playingAny,
    };
  }, [filteredGames]);

  const exactMatch = useMemo(() => {
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    return localExactMatch || remoteMatches.some((g) => g.name.toLowerCase() === lower);
  }, [localExactMatch, remoteMatches, trimmed]);

  const canCreate = trimmed.length >= 3 && !exactMatch && !searchingRemote && !creating;

  let hintText = t.roomNameHint;
  let hintClass = 'text-[#374132]';
  if (trimmed.length > 0 && trimmed.length < 3) {
    hintText = t.roomHintTooShort;
    hintClass = 'text-[#9a3412] font-medium';
  } else if (trimmed.length >= 3 && exactMatch) {
    hintText = t.roomHintExists;
    hintClass = 'text-[#9a3412] font-medium';
  } else if (trimmed.length >= 3 && searchingRemote) {
    hintText = t.roomHintSearching;
    hintClass = 'text-[#4a5642] font-medium';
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
        mobileStyle
        hideLang
        maxWidthClass="max-w-4xl"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenInstructions('overview')}
              aria-label={t.instructionsBtn}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#b4e13c]/45 bg-[#5f9600]/90 px-2.5 text-xs font-bold text-white transition hover:bg-[#5f9600] sm:px-3"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{t.instructionsBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t.menuLabel}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 text-xs font-bold text-[#e8f2dc] transition hover:bg-white/20"
            >
              <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        }
      />

      {/* Compact status + language bar (aligned with body content width) */}
      <div className="shrink-0 border-b border-black/10 bg-[#1c2816]/90 text-[11px] text-[#e8f2dc]/90">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-3 py-1.5 sm:px-4">
          <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b4e13c]" />
            <span className="truncate">{t.activeStats(activePlayers, activeGames)}</span>
          </span>
          <div role="group" aria-label={t.langLabel} className="flex shrink-0 items-center">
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
                    className={`cursor-pointer rounded px-1 py-0.5 text-[10px] uppercase tracking-wider transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b4e13c] ${
                      active ? 'font-bold text-[#b4e13c]' : 'font-medium text-[#e8f2dc]/55 hover:text-[#e8f2dc]/90'
                    }`}
                  >
                    {code}
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      </div>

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
            <section
              aria-labelledby="active-games-title"
              className="rounded-2xl border border-[#879878]/50 bg-white/80 p-3 shadow-sm backdrop-blur-[1px] sm:p-4"
            >
              <div className="mb-3 flex flex-col gap-2 border-b border-[#78876e]/20 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="active-games-title"
                    className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#2f4d0a]"
                  >
                    {t.activeGamesListTitle}
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-[#1c2816] px-2 py-0.5 text-[11px] font-bold leading-none text-[#e8f2dc]">
                    {filteredGames.length}
                  </span>
                  {openGamesCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#879878]/60 bg-[#eef2ea] px-2 py-0.5 text-[11px] font-semibold leading-none text-[#334128]">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#5f9600]" />
                      {t.activeGamesOpenCount(openGamesCount)}
                    </span>
                  ) : null}
                  {inProgressGamesCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#9b6464]/50 bg-[#e6cdcd] px-2 py-0.5 text-[11px] font-semibold leading-none text-[#5c2b2b]">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#9b4444]" />
                      {t.activeGamesInProgressCount(inProgressGamesCount)}
                    </span>
                  ) : null}
                </div>
                <p className="m-0 text-[11px] font-medium text-[#4a5642]">
                  {t.activeGamesListHint}
                </p>
              </div>

              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {filteredGames.map((game) => {
                const isPlaying = Number(game.playing) > 0;
                const isOwner = Number(game.own) > 0;
                const statusNum = Number(game.status) || 0;
                const isStarted = statusNum > 0 && statusNum < 5;
                const hasPassword = Boolean(game.password);
                const hasUnread = Boolean(game.message);
                const isPrivate = game.public !== null && game.public !== undefined && Number(game.public) === 0;
                const hasOpenVoting = Number(game.openVoting) === 1;
                const dayTimeSec = Number(game.dayTime) || 0;
                const totalPlayers = Number(game.players) || 0;
                const bots = game.bots != null ? Number(game.bots) || 0 : 0;
                const spectators = game.spectators != null ? Number(game.spectators) || 0 : 0;
                const alivePlayers = game.alivePlayers != null ? Number(game.alivePlayers) || 0 : null;
                const phaseBadge = getPhaseBadge(statusNum, t);
                const PhaseIcon = phaseBadge.icon;
                const created = formatCreated(game, nowMs, lang, t);
                const activity = formatActivity(game, nowMs, lang, t);
                const showActivity = Boolean(activity && (!created || Math.abs(activity.ms - created.ms) > 120_000));

                let cardStyle = 'border-[#879878] bg-[#eef2ea] hover:border-[#5f9100] hover:bg-[#f6faf2]';
                if (isPlaying && hasUnread) {
                  cardStyle = 'border-[#73be00] bg-[#dcff6e]';
                } else if (isPlaying) {
                  cardStyle = 'border-[#73af00] bg-[#d2ee82]';
                } else if (isStarted) {
                  cardStyle = 'border-[#9b6464] bg-[#e6cdcd]';
                }

                const playerMetaParts = [t.playersCount(totalPlayers)];
                if (isStarted && alivePlayers !== null) {
                  playerMetaParts.push(t.aliveCount(alivePlayers));
                }
                if (bots > 0) {
                  playerMetaParts.push(t.botsCount(bots));
                }
                if (spectators > 0) {
                  playerMetaParts.push(t.spectatorsCount(spectators));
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
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#5a6354]" aria-label={t.passwordRequired} />
                          ) : null}
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${phaseBadge.className}`}
                          >
                            {PhaseIcon ? <PhaseIcon className="h-3 w-3" aria-hidden="true" /> : null}
                            {phaseBadge.label}
                          </span>
                          {isPlaying ? (
                            <span className="rounded-full bg-[#2e5200]/15 px-2 py-0.5 text-[11px] font-bold text-[#2e5200]">
                              {t.playingHere}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4b5642]">
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {playerMetaParts.join(' · ')}
                          </span>
                          {created ? (
                            <span
                              title={created.title}
                              className="inline-flex items-center gap-1 text-[#4b5642]"
                            >
                              <Calendar className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                              {created.label}
                            </span>
                          ) : null}
                          {showActivity && activity ? (
                            <span
                              title={activity.title}
                              className={`inline-flex items-center gap-1.5 ${activity.textClass}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-2 w-2 rounded-full ${activity.dotClass}`}
                              />
                              <Clock className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                              {activity.label}
                            </span>
                          ) : null}
                          {game.admin ? (
                            <span className="inline-flex items-center gap-1">
                              <Crown className="h-3 w-3 shrink-0 text-[#6d7a5a]" aria-hidden="true" />
                              <span>
                                {t.hostLabel}: <strong className="font-semibold text-[#2d3824]">{game.admin}</strong>
                              </span>
                            </span>
                          ) : null}
                        </div>

                        {isPrivate || hasOpenVoting || dayTimeSec > 0 ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#4b5642]">
                            {isPrivate ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-black/5 px-1.5 py-0.5 font-medium">
                                <EyeOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {t.privateRoom}
                              </span>
                            ) : null}
                            {hasOpenVoting ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-black/5 px-1.5 py-0.5 font-medium">
                                <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {t.openVotingShort}
                              </span>
                            ) : null}
                            {dayTimeSec > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-black/5 px-1.5 py-0.5 font-medium">
                                <Timer className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {t.dayTimeShort(dayTimeSec)}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {!isPlaying ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onObserveGame(game);
                            }}
                            title={t.observeGame}
                            aria-label={t.observeGame}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-black/15 bg-white/85 px-2.5 text-xs font-semibold text-[#3f4938] transition hover:border-[#5f9100]/50 hover:bg-white"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">{t.observeGame}</span>
                          </button>
                        ) : null}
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

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#78876e]/20 pt-2.5 text-[11px] text-[#4a5642]">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm border border-[#879878] bg-[#eef2ea]" />
                  {t.activeGamesLegendOpen}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm border border-[#9b6464] bg-[#e6cdcd]" />
                  {t.activeGamesLegendStarted}
                </span>
                {hasUserGame ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm border border-[#73af00] bg-[#d2ee82]" />
                    {t.activeGamesLegendYours}
                  </span>
                ) : null}
              </div>
            </section>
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

              <div className="mt-4 flex justify-end border-t border-[#78876e]/20 pt-3">
                <button
                  type="button"
                  onClick={() => onOpenInstructions('overview')}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#5f9600]/45 bg-[#eef5e3] px-4 text-xs font-bold text-[#2b4c00] transition hover:bg-[#e1efcb]"
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {t.instructionsViewFull}
                </button>
              </div>
            </section>
          ) : (
            <div className="flex justify-center py-12 text-sm text-[#4a5642]">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              {t.reconnecting}
            </div>
          )}

          <AppDownloadBanner target={mobileStore} t={t} />

          {/* Game cards showcase */}
          <section
            aria-labelledby="home-cards-title"
            className="mt-5 rounded-2xl border border-[#879878]/50 bg-white/90 p-3.5 shadow-sm backdrop-blur-[1px] sm:p-4"
          >
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id="home-cards-title" className="m-0 text-xs font-extrabold uppercase tracking-wider text-[#2f4d0a]">
                {t.homeCardsTitle}
              </h2>
              <button
                type="button"
                onClick={() => onOpenInstructions('roles')}
                className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-[#4c7d00] underline-offset-2 hover:underline"
              >
                {t.homeCardsHint}
              </button>
            </div>
            <div className="st-tablist-scroll flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible md:grid-cols-8">
              {t.guideRoles.map((role) => (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => onOpenInstructions('roles', role.key)}
                  className="group flex w-20 shrink-0 cursor-pointer flex-col items-center rounded-xl border border-[#cfd6c7] bg-[#f7faf4] p-1.5 text-center transition hover:-translate-y-0.5 hover:border-[#5f9600] hover:bg-[#eef6e0] sm:w-auto"
                >
                  <div className="relative w-full overflow-hidden rounded-lg border border-black/15 bg-[#1c2816] shadow-sm">
                    <img
                      src={role.image}
                      alt={role.name}
                      loading="lazy"
                      className="block aspect-[3/4] w-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 py-0.5 text-[9px] font-bold leading-none text-[#e8f2dc]">
                      {role.order}
                    </span>
                  </div>
                  <span className="mt-1.5 w-full truncate text-[11px] font-bold text-[#1c2816]">
                    {role.name}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 mb-0 border-t border-[#78876e]/20 pt-2.5 text-center text-[11px] text-[#4a5642] sm:text-right">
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
          </section>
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

      {menuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.menuLabel}
          className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[2px]"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="st-safe-top st-safe-bottom flex h-full w-full max-w-xs flex-col bg-[#f7faf4] text-[#1c2816] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#78876e]/25 bg-[#1c2816] px-4 py-3 text-[#e8f2dc]">
              <span className="text-sm font-bold">{t.menuLabel}</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={t.close}
                className="cursor-pointer rounded-lg p-1.5 text-[#e8f2dc]/80 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <div className="rounded-xl border border-[#cfd6c7] bg-white p-3.5">
                <div className="mb-2 text-xs font-bold text-[#3f4c36]">{t.langLabel}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['es', 'en'] as const).map((code) => {
                    const active = lang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onChangeLang(code)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold uppercase transition ${
                          active
                            ? 'border-[#416900] bg-[#6ca200] text-white'
                            : 'border-[#c8d0bf] bg-[#f7faf4] text-[#2a3820] hover:border-[#8da179]'
                        }`}
                      >
                        {code === 'es' ? 'Español' : 'English'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenInstructions('overview');
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#cfd6c7] bg-white px-3.5 py-3 text-left text-sm font-medium text-[#1c2816] transition hover:border-[#5f9600] hover:bg-[#f1f6ea]"
              >
                <BookOpen className="h-4 w-4 shrink-0 text-[#4c7d00]" aria-hidden="true" />
                {t.instructionsBtn}
              </button>

              {mobileStore ? (
                <a
                  href={mobileStore.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#5f9600]/40 bg-[#eef5e3] px-3.5 py-3 text-sm font-semibold text-[#2a4a00] transition hover:border-[#5f9600] hover:bg-[#e3efd0]"
                >
                  <Download className="h-4 w-4 shrink-0 text-[#4c7d00]" aria-hidden="true" />
                  {t.appMenuLink(mobileStore.storeName)}
                </a>
              ) : null}

              <a
                href="/policy.html"
                className="flex w-full items-center gap-2.5 rounded-xl border border-[#cfd6c7] bg-white px-3.5 py-3 text-sm font-medium text-[#1c2816] transition hover:border-[#5f9600] hover:bg-[#f1f6ea]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#4c7d00]" aria-hidden="true" />
                {t.privacyPolicy}
              </a>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
