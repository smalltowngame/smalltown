import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Layers,
  Play,
  Settings,
  ShieldCheck,
  Shuffle,
  User,
  X,
} from 'lucide-react';
import type { CardCatalogEntry, GameInfo, Lang, PlayerState } from '../types/game';
import type { Dictionary } from '../i18n/translations';

interface RoomDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  t: Dictionary;
  game: GameInfo;
  myPlayer: PlayerState | undefined;
  myName: string;
  isAdmin: boolean;
  playerCount: number;
  cardsCatalog: CardCatalogEntry[];
  selectedCards: Record<string, number>;
  onSaveCards: (cards: Record<string, number>) => void;
  onDealCards: () => void;
  onStartGame: () => void;
  onEndDayTurn: () => void;
  onSetRule: (action: 'setPublicGameRule' | 'setOpenVoting' | 'setEndTurnRule', value: number) => void;
  onSetDayTime: (seconds: number) => void;
  onSetPassword: (password: string) => void;
  onSetName: (name: string) => void;
  onToggleSpectator: () => void;
  onBecomeAdmin: () => void;
}

type TabKey = 'master' | 'cards' | 'rules' | 'profile';

export function RoomDrawer({
  open,
  onClose,
  lang,
  onChangeLang,
  t,
  game,
  myPlayer,
  myName,
  isAdmin,
  playerCount,
  cardsCatalog,
  selectedCards,
  onSaveCards,
  onDealCards,
  onStartGame,
  onEndDayTurn,
  onSetRule,
  onSetDayTime,
  onSetPassword,
  onSetName,
  onToggleSpectator,
  onBecomeAdmin,
}: RoomDrawerProps) {
  const [tab, setTab] = useState<TabKey>(isAdmin ? 'master' : 'profile');
  const [draftName, setDraftName] = useState(myName);
  const [draftPassword, setDraftPassword] = useState('');
  const [draftDayTime, setDraftDayTime] = useState(String(game.dayTime ?? 60));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftName(myName);
      setDraftDayTime(String(game.dayTime ?? 60));
    }
  }, [open, myName, game.dayTime]);

  if (!open) return null;

  const isInGame = game.status > 0 && game.status < 5;
  const isSpectator = Number(myPlayer?.admin) === -1 || Number(myPlayer?.admin) === 9;

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/#/game/${game.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback prompt
      window.prompt(t.copyRoomLink, shareUrl);
    }
  }

  function handleToggleCard(key: string) {
    if (!isAdmin || isInGame) return;
    if (key === 'werewolf_classic_werewolf') return; // Werewolf is required in every game
    const next = { ...selectedCards };
    if (key in next) {
      delete next[key];
    } else {
      next[key] = 0;
    }
    onSaveCards(next);
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Crown }> = [
    { key: 'master', label: t.menuMaster, icon: Crown },
    { key: 'cards', label: t.menuCards, icon: Layers },
    { key: 'rules', label: t.menuRules, icon: Settings },
    { key: 'profile', label: t.menuUser, icon: User },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="st-safe-top st-safe-bottom flex h-full w-full max-w-sm flex-col bg-[#f7faf4] text-[#1c2816] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#78876e]/25 bg-[#1c2816] px-4 py-3 text-[#e8f2dc]">
          <span className="truncate text-sm font-bold">{game.name || `#${game.id}`}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="cursor-pointer rounded-lg p-1.5 text-[#e8f2dc]/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid shrink-0 grid-cols-4 border-b border-[#78876e]/25 bg-white">
          {tabs.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex cursor-pointer flex-col items-center gap-1 border-b-2 px-1 py-2.5 text-[11px] font-bold transition ${
                  active
                    ? 'border-[#5f9600] text-[#325400]'
                    : 'border-transparent text-[#606d58] hover:text-[#2a3820]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === 'master' ? (
            <div className="space-y-3">
              {playerCount < 4 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                  {t.addBotsNotice}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  onDealCards();
                  onClose();
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[#829173] bg-white p-3.5 text-left shadow-sm transition hover:border-[#5f9600] hover:bg-[#f1f6ea]"
              >
                <Shuffle className="h-5 w-5 shrink-0 text-[#4c7d00]" />
                <div>
                  <div className="text-sm font-bold text-[#1c2816]">{t.dealCards}</div>
                  <div className="text-xs text-[#54614b]">{t.dealCardsHint}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onStartGame();
                  onClose();
                }}
                className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-[#375f00] bg-[#5f9600] p-3.5 text-left text-white shadow-sm transition hover:bg-[#4e7e00]"
              >
                <Play className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">{t.startGame}</div>
                  <div className="text-xs text-white/85">{t.startGameHint}</div>
                </div>
              </button>

              {game.status === 3 && isAdmin && Number(game.endTurn ?? 1) === 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    onEndDayTurn();
                    onClose();
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-800 transition hover:bg-red-100"
                >
                  {t.endDayTurn}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#78876e]/40 bg-white px-4 py-2.5 text-xs font-bold text-[#2f421a] transition hover:bg-[#eef3e8]"
              >
                {copied ? <Check className="h-4 w-4 text-green-700" /> : <Copy className="h-4 w-4" />}
                {copied ? t.copied : t.copyRoomLink}
              </button>
            </div>
          ) : null}

          {tab === 'cards' ? (
            <div className="space-y-2.5">
              {isInGame ? (
                <p className="m-0 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {t.cannotModifyInGame}
                </p>
              ) : null}
              {cardsCatalog
                .filter((c) => c.key !== '_villager')
                .map((card) => {
                  const isRequired = card.key === 'werewolf_classic_werewolf';
                  const enabled = isRequired || card.key in selectedCards;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      disabled={!isAdmin || isInGame || isRequired}
                      onClick={() => handleToggleCard(card.key)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 p-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-65 ${
                        enabled
                          ? 'border-[#5f9600] bg-[#edf6dc]'
                          : 'border-[#c8d0bf] bg-white hover:border-[#8da179]'
                      }`}
                    >
                      <img
                        src={card.image}
                        alt={card.text.name}
                        className="h-14 w-10 shrink-0 rounded-md object-cover shadow-sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold capitalize text-[#1c2816]">
                            {card.text.name}
                          </span>
                          <span
                            className={`h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                              enabled
                                ? 'border-[#4b7c00] bg-[#5f9600] text-white'
                                : 'border-[#b0bba6] bg-white'
                            }`}
                          >
                            {enabled ? <Check className="h-3 w-3" /> : null}
                          </span>
                        </div>
                        <p className="m-0 mt-0.5 text-xs leading-snug text-[#4e5b46]">
                          {card.text.rules}
                        </p>
                      </div>
                    </button>
                  );
                })}
            </div>
          ) : null}

          {tab === 'rules' ? (
            <div className="space-y-4">
              {(
                [
                  {
                    label: t.publicGame,
                    action: 'setPublicGameRule' as const,
                    checked: Number(game.public ?? 1) === 1,
                  },
                  {
                    label: t.openVoting,
                    action: 'setOpenVoting' as const,
                    checked: Number(game.openVoting ?? 1) === 1,
                  },
                  {
                    label: t.adminCanEndTurn,
                    action: 'setEndTurnRule' as const,
                    checked: Number(game.endTurn ?? 1) === 1,
                  },
                ]
              ).map((item) => (
                <label
                  key={item.action}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#cfd6c7] bg-white px-3.5 py-3 text-sm font-medium text-[#1c2816]"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    disabled={!isAdmin}
                    onChange={(e) => onSetRule(item.action, e.target.checked ? 1 : 0)}
                    className="h-4 w-4 accent-[#5f9600]"
                  />
                </label>
              ))}

              <div className="rounded-xl border border-[#cfd6c7] bg-white p-3.5">
                <label htmlFor="day-time-input" className="block text-xs font-bold text-[#3f4c36]">
                  {t.dayTimeLabel}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="day-time-input"
                    type="number"
                    min={10}
                    max={300}
                    disabled={!isAdmin}
                    value={draftDayTime}
                    onChange={(e) => setDraftDayTime(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#b4bea9] px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => onSetDayTime(Number(draftDayTime) || 60)}
                    className="h-10 shrink-0 cursor-pointer rounded-lg bg-[#5f9600] px-4 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {t.savePassword}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#cfd6c7] bg-white p-3.5">
                <label htmlFor="room-pw-input" className="block text-xs font-bold text-[#3f4c36]">
                  {t.gamePassword}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="room-pw-input"
                    type="password"
                    disabled={!isAdmin}
                    value={draftPassword}
                    onChange={(e) => setDraftPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="h-10 w-full rounded-lg border border-[#b4bea9] px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => {
                      onSetPassword(draftPassword);
                      setDraftPassword('');
                    }}
                    className="h-10 shrink-0 cursor-pointer rounded-lg bg-[#5f9600] px-3 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {t.savePassword}
                  </button>
                </div>
                {game.password && isAdmin ? (
                  <button
                    type="button"
                    onClick={() => onSetPassword('')}
                    className="mt-2 cursor-pointer text-xs font-semibold text-red-700 underline"
                  >
                    {t.clearPassword}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === 'profile' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#cfd6c7] bg-white p-3.5">
                <label htmlFor="player-name-input" className="block text-xs font-bold text-[#3f4c36]">
                  {t.yourName}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="player-name-input"
                    type="text"
                    maxLength={24}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#b4bea9] px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => onSetName(draftName.trim())}
                    className="h-10 shrink-0 cursor-pointer rounded-lg bg-[#5f9600] px-3 text-xs font-bold text-white"
                  >
                    {t.saveName}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#cfd6c7] bg-white px-3.5 py-3 text-sm font-medium">
                <span>{t.spectatorMode}</span>
                <input
                  type="checkbox"
                  checked={isSpectator}
                  disabled={isInGame}
                  onChange={onToggleSpectator}
                  className="h-4 w-4 accent-[#5f9600]"
                />
              </label>

              {!isAdmin ? (
                <button
                  type="button"
                  onClick={onBecomeAdmin}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#78876e]/40 bg-white px-4 py-2.5 text-xs font-bold text-[#2f421a] transition hover:bg-[#eef3e8]"
                >
                  <Crown className="h-4 w-4 text-amber-600" />
                  {t.becomeMaster}
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#78876e]/40 bg-white px-4 py-2.5 text-xs font-bold text-[#2f421a] transition hover:bg-[#eef3e8]"
              >
                {copied ? <Check className="h-4 w-4 text-green-700" /> : <Copy className="h-4 w-4" />}
                {copied ? t.copied : t.copyRoomLink}
              </button>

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

              <div className="border-t border-[#78876e]/20 pt-3">
                <a
                  href="/policy.html"
                  className="flex w-full items-center gap-2 rounded-xl border border-[#cfd6c7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#3f4c36] transition hover:border-[#5f9600] hover:bg-[#f1f6ea]"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#4c7d00]" aria-hidden="true" />
                  {t.privacyPolicy}
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
