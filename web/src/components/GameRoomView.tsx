import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Crown,
  Eye,
  Heart,
  Menu,
  MessageSquare,
  Moon,
  Send,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import type {
  CardCatalogEntry,
  ChatEntry,
  GameInfo,
  Lang,
  MyPlayState,
  ParsedCardMemory,
  PlayerState,
} from '../types/game';
import type { Dictionary } from '../i18n/translations';
import { Header } from './Header';
import { CardModal } from './CardFlip';
import { RoomDrawer } from './RoomDrawer';
import { cardImageForKey } from '../utils/rulesParser';
import { triggerTapHaptic } from '../utils/native';

interface GameRoomViewProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  t: Dictionary;
  game: GameInfo;
  players: Record<number, PlayerState>;
  myPlay: MyPlayState | null;
  myName: string;
  cardsCatalog: CardCatalogEntry[];
  cardMemory: ParsedCardMemory;
  chatMessages: ChatEntry[];
  witchDyingIds: number[];
  isObserving?: boolean;
  onJoinAsPlayer?: () => void;
  onBackToLobby: () => void;
  onSendChat: (text: string, isNight: boolean) => void;
  onDealCards: () => void;
  onStartGame: () => void;
  onEndDayTurn: () => void;
  onOpenVotingEnd: () => void;
  onSaveCards: (cards: Record<string, number>) => void;
  onSetRule: (action: 'setPublicGameRule' | 'setOpenVoting' | 'setEndTurnRule', value: number) => void;
  onSetDayTime: (seconds: number) => void;
  onSetPassword: (password: string) => void;
  onSetName: (name: string) => void;
  onToggleSpectator: () => void;
  onBecomeAdmin: () => void;
  onKickPlayer: (playId: number) => void;
  onVotePlayer: (targetPlayId: number | null) => void;
  onNightSelect: (payload: Record<string, unknown>) => void;
  onFlash: (msg: string) => void;
  onOpenRoleGuide?: (roleKey: string) => void;
}

export function GameRoomView({
  lang,
  onChangeLang,
  t,
  game,
  players,
  myPlay,
  myName,
  cardsCatalog,
  cardMemory,
  chatMessages,
  witchDyingIds,
  isObserving = false,
  onJoinAsPlayer,
  onBackToLobby,
  onSendChat,
  onDealCards,
  onStartGame,
  onEndDayTurn,
  onOpenVotingEnd,
  onSaveCards,
  onSetRule,
  onSetDayTime,
  onSetPassword,
  onSetName,
  onToggleSpectator,
  onBecomeAdmin,
  onKickPlayer,
  onVotePlayer,
  onNightSelect,
  onFlash,
  onOpenRoleGuide,
}: GameRoomViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [mobileTab, setMobileTab] = useState<'players' | 'chat'>('players');
  const [chatDraft, setChatDraft] = useState('');
  const [cupidFirstId, setCupidFirstId] = useState<number | null>(null);
  const [witchSaveId, setWitchSaveId] = useState<number | null>(null);
  const [witchKillId, setWitchKillId] = useState<number | null>(null);
  const [nowSec, setNowSec] = useState(() => Date.now() / 1000);
  const [dayDeadlineSec, setDayDeadlineSec] = useState<number | null>(null);
  const [myVoteId, setMyVoteId] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const firedDayEndRef = useRef(false);

  const playerList = useMemo(() => Object.values(players), [players]);
  const myPlayer = myPlay ? players[myPlay.id] : undefined;
  const isAdmin = Number(myPlayer?.admin) === 1;
  const myCardKey = myPlay?.card ?? null;
  const myCardInfo = useMemo(
    () => cardsCatalog.find((c) => c.key === myCardKey),
    [cardsCatalog, myCardKey]
  );

  const selectedCardsMap = useMemo<Record<string, number>>(() => {
    if (!game.cards) return {};
    if (typeof game.cards === 'object') return game.cards;
    try {
      return JSON.parse(game.cards) as Record<string, number>;
    } catch {
      return {};
    }
  }, [game.cards]);

  const activeDeckRoles = useMemo(() => {
    const keys = new Set(Object.keys(selectedCardsMap));
    keys.add('_villager');
    return t.guideRoles.filter((r) => keys.has(r.key));
  }, [selectedCardsMap, t.guideRoles]);

  const isNightPhase = game.status === 1 || (Boolean(game.night) && game.night !== 'preDay' && game.night !== 'end');
  const isDayPhase = game.status === 3;
  const isGameOver = game.status === 5;
  const isMyNightTurn = Boolean(myCardKey && game.night && game.night === myCardKey);
  const isWitchTurn = isMyNightTurn && myCardKey === 'werewolf_classic_witch';
  const isCupidTurn = isMyNightTurn && myCardKey === 'werewolf_classic_cupid';
  const isHunterTurn = isMyNightTurn && myCardKey === 'werewolf_classic_hunter';

  // Timer tick during day
  useEffect(() => {
    if (isDayPhase && game.time !== undefined && game.time !== null && Number(game.time) > 0) {
      setDayDeadlineSec(Date.now() / 1000 + Number(game.time));
      firedDayEndRef.current = false;
    } else if (!isDayPhase || game.time === null) {
      setDayDeadlineSec(null);
      firedDayEndRef.current = false;
    }
  }, [isDayPhase, game.time]);

  useEffect(() => {
    if (!isDayPhase || dayDeadlineSec === null) return;
    const id = window.setInterval(() => setNowSec(Date.now() / 1000), 1000);
    return () => window.clearInterval(id);
  }, [isDayPhase, dayDeadlineSec]);

  // Trigger server-side vote close when day countdown reaches 0 (idempotent on server)
  useEffect(() => {
    if (
      !isObserving &&
      isDayPhase &&
      dayDeadlineSec !== null &&
      nowSec >= dayDeadlineSec &&
      !firedDayEndRef.current
    ) {
      firedDayEndRef.current = true;
      onOpenVotingEnd();
    }
  }, [isObserving, isDayPhase, dayDeadlineSec, nowSec, onOpenVotingEnd]);

  // Hydrate myVoteId from server state on reload/updates
  useEffect(() => {
    if (isDayPhase && myPlayer) {
      if (myPlayer.sel !== undefined) {
        setMyVoteId(myPlayer.sel === null ? null : Number(myPlayer.sel));
      }
    }
  }, [isDayPhase, myPlayer?.sel]);

  // Clear local vote / selections when leaving phases
  useEffect(() => {
    if (!isDayPhase) setMyVoteId(null);
    if (!isCupidTurn) setCupidFirstId(null);
    if (!isWitchTurn) {
      setWitchSaveId(null);
      setWitchKillId(null);
    }
  }, [isDayPhase, isCupidTurn, isWitchTurn]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const voteCounts = useMemo(() => {
    const map: Record<number, number> = {};
    const isWolfNightTurn = isMyNightTurn && myCardKey === 'werewolf_classic_werewolf';
    if (Number(game.openVoting ?? 1) !== 1 && !isWolfNightTurn) return map;
    for (const p of playerList) {
      if (p.sel !== null && p.sel !== undefined) {
        const target = Number(p.sel);
        map[target] = (map[target] ?? 0) + 1;
      }
    }
    return map;
  }, [playerList, game.openVoting, isMyNightTurn, myCardKey]);

  let phaseLabel = t.phaseWaiting;
  if (game.status === 1) phaseLabel = t.phaseNight;
  else if (game.status === 2) phaseLabel = t.phasePreDay;
  else if (game.status === 3) phaseLabel = t.phaseDay;
  else if (game.status === 4) phaseLabel = t.phasePostDay;
  else if (game.status === 5) phaseLabel = t.phaseGameOver;

  const dayRemaining = isDayPhase && dayDeadlineSec !== null ? Math.max(0, Math.round(dayDeadlineSec - nowSec)) : 0;

  function handlePlayerClick(target: PlayerState) {
    if (isObserving) return;
    void triggerTapHaptic();
    const isTargetDead = Number(target.status) === -1;
    const isTargetSpectator = Number(target.admin) === -1 || Number(target.admin) === 9;
    if (isTargetSpectator) return;

    if (isMyNightTurn && myCardInfo) {
      const mode = myCardInfo.mode;
      if (mode === 'protect') {
        if (myPlay && target.id === myPlay.id) {
          onFlash(t.angelCantSelf);
          return;
        }
        if (cardMemory.protectedId === target.id) {
          onFlash(t.angelCantTwice);
          return;
        }
        onNightSelect({ id: target.id });
        return;
      }
      if (mode === 'seer') {
        if (myPlay && target.id === myPlay.id) return;
        onNightSelect({ id: target.id });
        return;
      }
      if (mode === 'werewolf') {
        if (isTargetDead || (myPlay && target.id === myPlay.id)) return;
        onNightSelect({ id: target.id });
        return;
      }
      if (mode === 'hunter') {
        if (isTargetDead) return;
        onNightSelect({ id: target.id });
        return;
      }
      if (mode === 'cupid') {
        if (isTargetDead) return;
        if (cupidFirstId === null) {
          setCupidFirstId(target.id);
          return;
        }
        if (cupidFirstId === target.id) {
          setCupidFirstId(null);
          return;
        }
        const aName = players[cupidFirstId]?.name || `#${cupidFirstId}`;
        const bName = target.name || `#${target.id}`;
        onFlash(t.cupidConfirm(aName, bName));
        onNightSelect({ id1: cupidFirstId, id2: target.id });
        setCupidFirstId(null);
        return;
      }
      if (mode === 'witch') {
        const isDying = witchDyingIds.includes(target.id);
        if (isDying) {
          if (cardMemory.witchUsedSave) {
            onFlash(t.witchHealUsed);
            return;
          }
          setWitchSaveId((prev) => (prev === target.id ? null : target.id));
        } else if (!isTargetDead) {
          if (cardMemory.witchUsedKill) {
            onFlash(t.witchPoisonUsed);
            return;
          }
          setWitchKillId((prev) => (prev === target.id ? null : target.id));
        }
        return;
      }
    }

    if (isDayPhase && !isTargetDead && Number(myPlayer?.status ?? 1) > -1) {
      if (myVoteId === target.id) {
        setMyVoteId(null);
        onVotePlayer(null);
      } else {
        setMyVoteId(target.id);
        onVotePlayer(target.id);
      }
    }
  }

  function handleSubmitChat(e: React.FormEvent) {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    onSendChat(text, isNightPhase && isMyNightTurn);
    setChatDraft('');
  }

  const themeBg = isNightPhase
    ? 'bg-gradient-to-b from-[#0f172a] via-[#131d33] to-[#0b1120] text-slate-100'
    : 'st-bg-pattern text-[#1c2816]';

  const cardSurface = isNightPhase
    ? 'border-slate-700/80 bg-slate-800/85 text-slate-100'
    : 'border-[#879878]/70 bg-white/95 text-[#1c2816]';

  return (
    <div className={`flex h-full flex-col overflow-hidden transition-colors duration-500 ${themeBg}`}>
      <Header
        lang={lang}
        onChangeLang={onChangeLang}
        t={t}
        compact
        subtitle={game.name || `Room #${game.id}`}
        leftSlot={
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label={t.back}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/10 text-xs font-bold text-[#e8f2dc] transition hover:bg-white/20 sm:w-auto sm:px-2.5"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t.back}</span>
          </button>
        }
        rightSlot={
          isObserving ? (
            onJoinAsPlayer ? (
              <button
                type="button"
                onClick={onJoinAsPlayer}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#b4e13c]/60 bg-[#5f9600] px-2.5 text-xs font-bold whitespace-nowrap text-white shadow-sm transition hover:bg-[#4f7d00] sm:px-3"
              >
                <span>{t.joinAsPlayer}</span>
              </button>
            ) : null
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setCardFlipped(false);
                  setCardOpen(true);
                }}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#b4e13c]/60 bg-[#5f9600] px-2.5 text-xs font-bold whitespace-nowrap text-white shadow-sm transition hover:bg-[#4f7d00] sm:gap-1.5 sm:px-3"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{t.myCard}</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={t.menuMaster}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 text-xs font-bold text-[#e8f2dc] transition hover:bg-white/20 sm:w-auto sm:px-2.5"
              >
                <Menu className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{t.menuMaster}</span>
              </button>
            </div>
          )
        }
      />

      {/* Phase status strip */}
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs font-bold ${
          isNightPhase
            ? 'border-indigo-500/30 bg-indigo-950/80 text-indigo-100'
            : isDayPhase
            ? 'border-amber-500/40 bg-amber-100/95 text-amber-950'
            : 'border-black/10 bg-white/85 text-[#2d3b1e]'
        }`}
      >
        <div className="flex items-center gap-2">
          {isNightPhase ? <Moon className="h-4 w-4 text-indigo-300" /> : <Sun className="h-4 w-4 text-amber-600" />}
          <span>{phaseLabel}</span>
          {isDayPhase && dayRemaining > 0 ? (
            <span className="rounded-full bg-amber-900/15 px-2 py-0.5 tabular-nums">
              {dayRemaining}s
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {isMyNightTurn ? (
            <span className="animate-pulse rounded-full bg-[#78af00] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              {t.yourTurnBadge}
            </span>
          ) : null}
          {isAdmin && game.status === 0 ? (
            <button
              type="button"
              onClick={onDealCards}
              className="cursor-pointer rounded-lg border border-[#5f9600]/40 bg-[#edf6dc] px-2.5 py-1 text-[11px] font-bold text-[#2f5200] hover:bg-[#def0bd]"
            >
              {t.dealCards}
            </button>
          ) : null}
          {isAdmin && game.status === 0 ? (
            <button
              type="button"
              onClick={onStartGame}
              className="cursor-pointer rounded-lg bg-[#5f9600] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#4e7e00]"
            >
              {t.startGame}
            </button>
          ) : null}
        </div>
      </div>

      {/* Active deck cards strip */}
      {activeDeckRoles.length > 0 ? (
        <div
          className={`st-tablist-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-1.5 ${
            isNightPhase
              ? 'border-slate-700/70 bg-slate-900/70 text-slate-200'
              : 'border-black/10 bg-[#f2f6ec]/90 text-[#2d3b1e]'
          }`}
        >
          <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider opacity-70">
            {t.roomCardsInPlay}:
          </span>
          {activeDeckRoles.map((role) => (
            <button
              key={role.key}
              type="button"
              onClick={() => onOpenRoleGuide?.(role.key)}
              title={`${role.name} — ${role.desc.replace(/\*\*/g, '')}`}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-1.5 py-0.5 text-[11px] font-semibold transition ${
                isNightPhase
                  ? 'border-slate-600/80 bg-slate-800/90 text-slate-100 hover:border-[#b4e13c]'
                  : 'border-[#c5cfb9] bg-white text-[#1c2816] hover:border-[#5f9600]'
              }`}
            >
              <img
                src={role.image}
                alt={role.name}
                className="h-5 w-4 shrink-0 rounded-[3px] object-cover"
              />
              <span className="whitespace-nowrap">{role.name}</span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Observing banner */}
      {isObserving ? (
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs font-medium ${
            isNightPhase
              ? 'border-sky-400/30 bg-sky-950/80 text-sky-100'
              : 'border-[#5f9600]/25 bg-[#eef5e3] text-[#28400d]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t.observingBanner}
          </span>
          {onJoinAsPlayer ? (
            <button
              type="button"
              onClick={onJoinAsPlayer}
              className="cursor-pointer rounded-lg bg-[#5f9600] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#4e7e00]"
            >
              {t.joinAsPlayer}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Role-specific action banner */}
      {isMyNightTurn && myCardInfo ? (
        <div className="shrink-0 border-b border-lime-400/40 bg-lime-950/90 px-4 py-2 text-xs text-lime-100">
          <strong className="capitalize text-lime-300">{myCardInfo.text.name}: </strong>
          {isCupidTurn
            ? cupidFirstId === null
              ? t.cupidPickFirst
              : t.cupidPickSecond
            : isHunterTurn
            ? t.hunterShoot
            : isWitchTurn
            ? cardMemory.witchUsedSave && cardMemory.witchUsedKill
              ? t.witchNoPotions
              : t.witchTitle
            : myCardInfo.text.rules}
        </div>
      ) : null}

      {/* Mobile tab switcher */}
      <div className="grid shrink-0 grid-cols-2 border-b border-black/15 bg-white/95 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('players')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold ${
            mobileTab === 'players'
              ? 'border-[#5f9600] text-[#2f5200]'
              : 'border-transparent text-[#5f6b56]'
          }`}
        >
          <Users className="h-4 w-4" />
          {t.playersCount(playerList.length)}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-bold ${
            mobileTab === 'chat'
              ? 'border-[#5f9600] text-[#2f5200]'
              : 'border-transparent text-[#5f6b56]'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          {isNightPhase && isMyNightTurn ? t.nightChatTitle : t.chatTitle}
          {chatMessages.length > 0 ? (
            <span className="rounded-full bg-[#5f9600]/15 px-1.5 py-0.5 text-[10px]">
              {chatMessages.length}
            </span>
          ) : null}
        </button>
      </div>

      {/* Main workspace */}
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-4 p-3 sm:p-4">
        {/* Players column */}
        <section
          className={`min-h-0 flex-1 flex-col overflow-y-auto ${
            mobileTab === 'players' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {isGameOver ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#78af00] bg-[#1c2816] px-4 py-3 text-white shadow-lg">
              <div>
                <div className="text-sm font-extrabold text-[#b4e13c]">{t.winnerTeam}</div>
                {Number(myPlayer?.status ?? -1) > -1 ? (
                  <div className="text-xs text-[#e8f2dc]/85">{t.youWon}</div>
                ) : null}
              </div>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={onDealCards}
                  className="cursor-pointer rounded-xl bg-[#78af00] px-4 py-2 text-xs font-bold text-white hover:bg-[#669600]"
                >
                  {t.playAgain}
                </button>
              ) : null}
            </div>
          ) : null}

          <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
            {playerList.map((p) => {
              const isMe = myPlay?.id === p.id;
              const isBot = Number(p.admin) === -2;
              const isMaster = Number(p.admin) === 1;
              const isSpectator = Number(p.admin) === -1 || Number(p.admin) === 9;
              const isDead = Number(p.status) === -1;
              const isDying = witchDyingIds.includes(p.id);
              const isSelectedVote = myVoteId === p.id;
              const isCupidPick = cupidFirstId === p.id;
              const isWitchSaved = witchSaveId === p.id;
              const isWitchKilled = witchKillId === p.id;
              const seerMark = cardMemory.seerMarks[p.id];
              const isLover = cardMemory.loverId === p.id;
              const votes = voteCounts[p.id] ?? 0;

              let highlightClass = cardSurface;
              if (isDead) highlightClass = isNightPhase ? 'border-slate-800 bg-slate-900/60 opacity-55' : 'border-slate-300 bg-slate-200/80 opacity-65';
              else if (isWitchSaved) highlightClass = 'border-emerald-500 bg-emerald-50 text-emerald-950';
              else if (isWitchKilled || isDying) highlightClass = 'border-red-500 bg-red-50 text-red-950';
              else if (isSelectedVote || isCupidPick) highlightClass = 'border-[#5f9600] bg-[#e5f5c6] text-[#1c2816]';

              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => handlePlayerClick(p)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-3 text-left shadow-sm transition hover:brightness-[0.98] ${highlightClass}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {p.card ? (
                        <img
                          src={cardImageForKey(p.card)}
                          alt={p.card}
                          className="h-12 w-9 shrink-0 rounded-md object-cover shadow"
                        />
                      ) : (
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                            isNightPhase ? 'bg-slate-700 text-slate-200' : 'bg-[#dce7cd] text-[#2c4a0d]'
                          }`}
                        >
                          {isBot ? (
                            <Bot className="h-5 w-5" />
                          ) : isDead ? (
                            <Skull className="h-5 w-5 text-red-500" />
                          ) : (
                            (p.name || 'P').slice(0, 1).toUpperCase()
                          )}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold">
                            {p.name || (isBot ? `${t.playerBot} #${p.id}` : `Player #${p.id}`)}
                          </span>
                          {isMe ? (
                            <span className="rounded bg-[#5f9600]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#3c6300]">
                              you
                            </span>
                          ) : null}
                          {isMaster ? <Crown className="h-3.5 w-3.5 text-amber-500" aria-label={t.playerMaster} /> : null}
                          {isLover ? <Heart className="h-3.5 w-3.5 text-rose-500" aria-label={t.loverTag} /> : null}
                          {cardMemory.protectedId === p.id ? (
                            <Shield className="h-3.5 w-3.5 text-sky-500" aria-label={t.playerProtected} />
                          ) : null}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] opacity-80">
                          {isSpectator ? (
                            <span>{t.playerSpectator}</span>
                          ) : isDead ? (
                            <span className="font-semibold text-red-600">{t.playerDead}</span>
                          ) : isBot ? (
                            <span>{t.playerBot}</span>
                          ) : (
                            <span>{t.playerAlive}</span>
                          )}
                          {p.message ? (
                            <span className="rounded bg-amber-500/20 px-1.5 text-[10px] font-semibold">
                              {t.playerWaitingAck}
                            </span>
                          ) : null}
                          {seerMark ? (
                            <span
                              className={`rounded px-1.5 text-[10px] font-extrabold ${
                                seerMark === 'werewolf'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-emerald-600 text-white'
                              }`}
                            >
                              {seerMark === 'werewolf' ? t.seerWolf : t.seerSafe}
                            </span>
                          ) : null}
                          {isDying ? (
                            <span className="rounded bg-red-600 px-1.5 text-[10px] font-bold text-white">
                              {t.playerDying}
                            </span>
                          ) : null}
                          {isWitchSaved ? (
                            <span className="rounded bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                              {t.witchHeal}
                            </span>
                          ) : null}
                          {isWitchKilled ? (
                            <span className="rounded bg-purple-700 px-1.5 text-[10px] font-bold text-white">
                              {t.witchPoison}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {votes > 0 ? (
                        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-extrabold text-white">
                          {votes}
                        </span>
                      ) : null}
                      {isAdmin && !isMe && game.status === 0 ? (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onKickPlayer(p.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation();
                              onKickPlayer(p.id);
                            }
                          }}
                          className="rounded-lg bg-red-500/15 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-500/25"
                        >
                          {t.kickPlayer}
                        </span>
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {isWitchTurn ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-purple-400/50 bg-purple-950/90 p-3 text-white">
              <div className="text-xs">
                <strong>{t.witchTitle}</strong>
                {witchSaveId ? ` · ${t.witchHeal}: ${players[witchSaveId]?.name ?? witchSaveId}` : ''}
                {witchKillId ? ` · ${t.witchPoison}: ${players[witchKillId]?.name ?? witchKillId}` : ''}
              </div>
              <button
                type="button"
                onClick={() => {
                  onNightSelect({ save: witchSaveId, kill: witchKillId });
                  setWitchSaveId(null);
                  setWitchKillId(null);
                }}
                className="cursor-pointer rounded-xl bg-lime-600 px-4 py-2 text-xs font-bold text-white hover:bg-lime-500"
              >
                {t.witchEndTurn}
              </button>
            </div>
          ) : null}
        </section>

        {/* Chat column */}
        <aside
          className={`min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm lg:flex lg:max-w-sm ${
            isNightPhase
              ? 'border-slate-700 bg-slate-900/90 text-slate-100'
              : 'border-[#879878]/50 bg-white/95 text-[#1c2816]'
          } ${mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'}`}
        >
          <div
            className={`shrink-0 border-b px-4 py-2.5 text-xs font-bold ${
              isNightPhase ? 'border-slate-700 bg-slate-800/80 text-indigo-200' : 'border-black/10 bg-[#f2f6ec] text-[#2f4518]'
            }`}
          >
            {isNightPhase && isMyNightTurn ? t.nightChatTitle : t.chatTitle}
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {chatMessages.length === 0 ? (
              <p className="m-0 py-8 text-center text-xs opacity-60">{t.emptyChat}</p>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.isSelf ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 px-1 text-[10px] font-semibold opacity-65">
                    {msg.name}
                    {msg.isNight ? ' 🌙' : ''}
                  </span>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-snug ${
                      msg.isSelf
                        ? 'bg-[#5f9600] text-white'
                        : isNightPhase
                        ? 'bg-slate-800 text-slate-100'
                        : 'bg-[#edf2e6] text-[#1c2816]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {isObserving ? (
            <div
              className={`shrink-0 border-t px-3 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] text-center text-xs ${
                isNightPhase ? 'border-slate-700 bg-slate-900 text-slate-300' : 'border-black/10 bg-white text-[#4b5642]'
              }`}
            >
              {t.observerChatHint}
            </div>
          ) : (
            <form
              onSubmit={handleSubmitChat}
              className={`flex shrink-0 items-center gap-2 border-t p-2.5 pb-[calc(env(safe-area-inset-bottom,0px)+0.625rem)] ${
                isNightPhase ? 'border-slate-700 bg-slate-900' : 'border-black/10 bg-white'
              }`}
            >
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder={t.chatPlaceholder}
                maxLength={300}
                className={`h-10 min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none ${
                  isNightPhase
                    ? 'border-slate-600 bg-slate-800 text-white focus:border-indigo-400'
                    : 'border-[#b4bea9] bg-[#f8faf5] text-[#1c2816] focus:border-[#5f9600]'
                }`}
              />
              <button
                type="submit"
                aria-label={t.send}
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#5f9600] text-white transition hover:bg-[#4e7e00]"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </aside>
      </div>

      <CardModal
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        flipped={cardFlipped}
        onToggleFlip={() => setCardFlipped((v) => !v)}
        cardKey={myCardKey}
        cardInfo={myCardInfo}
        t={t}
      />

      <RoomDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        lang={lang}
        onChangeLang={onChangeLang}
        t={t}
        game={game}
        myPlayer={myPlayer}
        myName={myName}
        isAdmin={isAdmin}
        playerCount={playerList.length}
        cardsCatalog={cardsCatalog}
        selectedCards={selectedCardsMap}
        onSaveCards={onSaveCards}
        onDealCards={onDealCards}
        onStartGame={onStartGame}
        onEndDayTurn={onEndDayTurn}
        onSetRule={onSetRule}
        onSetDayTime={onSetDayTime}
        onSetPassword={onSetPassword}
        onSetName={onSetName}
        onToggleSpectator={onToggleSpectator}
        onBecomeAdmin={onBecomeAdmin}
      />
    </div>
  );
}
