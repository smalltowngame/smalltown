import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addUser,
  buildWebSocketUrl,
  createGame,
  fetchCardsCatalog,
  fetchGamesList,
  fetchSettings,
  parseRpcText,
  pollGameUpdates,
  removeGame,
  sendGameAction,
} from './api/client';
import { LobbyView } from './components/LobbyView';
import { GameRoomView } from './components/GameRoomView';
import { NotificationModal } from './components/NotificationModal';
import { detectInitialLang, persistLang, TRANSLATIONS } from './i18n/translations';
import type {
  CardCatalogEntry,
  ChatEntry,
  GameInfo,
  GameSummary,
  Lang,
  MyPlayState,
  PlayerState,
  RoomNotification,
  ServerPacket,
  ServerSettings,
  UserProfile,
} from './types/game';
import {
  registerAndroidBackHandler,
  setScreenKeepAwake,
  triggerWakeVibration,
} from './utils/native';
import { formatServerMessage, parseRulesJS } from './utils/rulesParser';

function parseHashGameId(): number | null {
  const match = window.location.hash.match(/^#\/game\/(\d+)/);
  if (match) return Number(match[1]);
  const legacy = window.location.hash.match(/^#(\d+)/);
  if (legacy) return Number(legacy[1]);
  return null;
}

export function App() {
  const [lang, setLang] = useState<Lang>(detectInitialLang);
  const t = TRANSLATIONS[lang];

  const [settings, setSettings] = useState<ServerSettings | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [games, setGames] = useState<GameSummary[]>([]);
  const [gamesLoading, setGamesLoading] = useState(true);
  const [creatingGame, setCreatingGame] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const [activeGameId, setActiveGameId] = useState<number | null>(parseHashGameId);
  const [gameInfo, setGameInfo] = useState<GameInfo | null>(null);
  const [players, setPlayers] = useState<Record<number, PlayerState>>({});
  const [myPlay, setMyPlay] = useState<MyPlayState | null>(null);
  const [cardsCatalog, setCardsCatalog] = useState<CardCatalogEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatEntry[]>([]);
  const [witchDyingIds, setWitchDyingIds] = useState<number[]>([]);

  const [notifications, setNotifications] = useState<RoomNotification[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [passwordModal, setPasswordModal] = useState<{ gameId: number; wrong: boolean } | null>(null);
  const [passwordInput, setPasswordInput] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const lastNightRef = useRef<string | null>(null);
  const playersRef = useRef<Record<number, PlayerState>>({});
  playersRef.current = players;
  const myPlayRef = useRef<MyPlayState | null>(null);
  myPlayRef.current = myPlay;
  const tRef = useRef(t);
  tRef.current = t;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const handleChangeLang = useCallback((next: Lang) => {
    persistLang(next);
    setLang(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onHash = () => setActiveGameId(parseHashGameId());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Keep screen awake inside active room on Android
  useEffect(() => {
    void setScreenKeepAwake(activeGameId !== null);
    return () => {
      void setScreenKeepAwake(false);
    };
  }, [activeGameId]);

  const navigateLobby = useCallback(() => {
    window.location.hash = '';
    setActiveGameId(null);
    setGameInfo(null);
    setPlayers({});
    setMyPlay(null);
    setChatMessages([]);
    setWitchDyingIds([]);
    setNotifications([]);
    lastNightRef.current = null;
  }, []);

  // Native Android back button handling
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (passwordModal) {
        setPasswordModal(null);
        return true;
      }
      if (activeGameId !== null) {
        navigateLobby();
        return true;
      }
      return false;
    });
  }, [activeGameId, navigateLobby, passwordModal]);

  const enqueueNotification = useCallback((raw: string, ackRequired: boolean) => {
    const formatted = formatServerMessage(raw, tRef.current, playersRef.current);
    setNotifications((prev) => {
      if (prev.some((n) => n.body === formatted.body && n.ackRequired === ackRequired)) return prev;
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          title: formatted.title,
          body: formatted.body,
          ackRequired,
        },
      ];
    });
    if (ackRequired) {
      void triggerWakeVibration();
    }
  }, []);

  const applyPacket = useCallback(
    (pkt: ServerPacket) => {
      if (!pkt || typeof pkt !== 'object') return;

      if (pkt.type === 'update') {
        if (pkt.user && typeof pkt.user === 'object') {
          setMyPlay((prev) => {
            const nextId = pkt.user!.id !== undefined ? Number(pkt.user!.id) : prev?.id;
            if (nextId === undefined) return prev;
            return {
              id: nextId,
              userId: pkt.user!.userId !== undefined ? pkt.user!.userId : prev?.userId,
              card: pkt.user!.card !== undefined ? pkt.user!.card : prev?.card,
              sel: pkt.user!.sel !== undefined ? pkt.user!.sel : prev?.sel,
              rulesJS: pkt.user!.rulesJS !== undefined ? pkt.user!.rulesJS : prev?.rulesJS,
              message: pkt.user!.message !== undefined ? pkt.user!.message : prev?.message,
            };
          });
          if (pkt.user.message) {
            enqueueNotification(String(pkt.user.message), true);
          }
        }
        if (Array.isArray(pkt.players)) {
          setPlayers((prev) => {
            const next: Record<number, PlayerState> = {};
            for (const p of pkt.players!) {
              const id = Number(p.id);
              next[id] = { ...(prev[id] ?? { id }), ...p, id };
            }
            return next;
          });
        }
        if (pkt.player && pkt.player.id !== undefined) {
          const id = Number(pkt.player.id);
          setPlayers((prev) => ({
            ...prev,
            [id]: { ...(prev[id] ?? { id }), ...pkt.player!, id },
          }));
        }
        if (pkt.game && typeof pkt.game === 'object') {
          setGameInfo((prev) => {
            const gamePatch = pkt.game as Partial<GameInfo>;
            const merged: GameInfo = {
              ...(prev ?? { id: 0, status: 0 }),
              ...gamePatch,
              id: Number(gamePatch.id !== undefined ? gamePatch.id : prev?.id ?? 0),
              status: Number(gamePatch.status !== undefined ? gamePatch.status : prev?.status ?? 0),
            };
            const myCard = myPlayRef.current?.card;
            if (myCard && merged.night === myCard && lastNightRef.current !== merged.night) {
              lastNightRef.current = merged.night ?? null;
              void triggerWakeVibration();
            } else if (!merged.night) {
              lastNightRef.current = null;
            }
            return merged;
          });
        }
      } else if (pkt.type === 'flash' && pkt.data !== undefined) {
        const formatted = formatServerMessage(String(pkt.data), tRef.current, playersRef.current);
        showToast(formatted.body);
      } else if (pkt.type === 'notify' && pkt.data !== undefined) {
        enqueueNotification(String(pkt.data), false);
      } else if (pkt.type === 'chat' && pkt.text) {
        const senderId = pkt.playId ? Number(pkt.playId) : undefined;
        const senderName =
          pkt.name ||
          (senderId ? playersRef.current[senderId]?.name : null) ||
          `#${senderId ?? '?'}`;
        setChatMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random()}`,
            playId: senderId,
            name: String(senderName),
            text: String(pkt.text),
            isNight: false,
            isSelf: false,
            timestamp: Date.now(),
          },
        ]);
      } else if (pkt.type === 'extra' && Array.isArray(pkt.data)) {
        const ids = pkt.data.map((d: { id?: number }) => Number(d.id)).filter(Number.isFinite);
        setWitchDyingIds(ids);
      }
    },
    [enqueueNotification, showToast]
  );

  // Bootstrap settings, user & cards catalog
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await fetchSettings();
        if (cancelled) return;
        setSettings(cfg);

        const savedUserId = localStorage.getItem('smltown_userId') || undefined;
        const savedName = localStorage.getItem('smltown_userName') || undefined;
        const profile = await addUser({ userId: savedUserId, name: savedName, lang });
        if (cancelled) return;
        if (profile) {
          try {
            localStorage.setItem('smltown_userId', String(profile.id));
          } catch {
            // ignore storage errors
          }
          setUser(profile);
        }
      } catch {
        // offline fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    const count = Math.max(4, Object.keys(players).length);
    fetchCardsCatalog(lang, count).then((list) => {
      if (!cancelled) setCardsCatalog(list);
    });
    return () => {
      cancelled = true;
    };
  }, [lang, Object.keys(players).length]);

  const reloadLobby = useCallback(async () => {
    if (!user?.id) {
      setGamesLoading(false);
      return;
    }
    setGamesLoading(true);
    try {
      const [cfg, list] = await Promise.all([
        fetchSettings().catch(() => null),
        fetchGamesList({ userId: user.id }),
      ]);
      if (cfg) setSettings(cfg);
      setGames(list);
    } finally {
      setGamesLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (activeGameId === null && user?.id) {
      void reloadLobby();
    }
  }, [activeGameId, user?.id, reloadLobby]);

  const dispatchAction = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      if (!activeGameId) return;
      const payload: Record<string, unknown> = {
        action,
        gameId: activeGameId,
        playId: myPlayRef.current?.id,
        userId: user?.id,
        ...extra,
      };

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
        return;
      }

      const res = await sendGameAction(payload);
      if (res.askPassword) {
        setPasswordModal({ gameId: activeGameId, wrong: res.wrongPassword });
        return;
      }
      if (res.goLobby) {
        navigateLobby();
        return;
      }
      if (res.flashCode) {
        showToast(formatServerMessage(res.flashCode, tRef.current, playersRef.current).body);
      }
      for (const pkt of res.packets) applyPacket(pkt);
    },
    [activeGameId, applyPacket, navigateLobby, showToast, user?.id]
  );

  // Join active room & keep updated via WebSocket or polling
  useEffect(() => {
    if (activeGameId === null || !user?.id) return;
    let cancelled = false;
    let pollTimer: number | null = null;

    const joinRoom = async (password?: string) => {
      const res = await sendGameAction({
        action: 'addUserInGame',
        gameId: activeGameId,
        userId: user.id,
        ...(password !== undefined ? { password } : {}),
      });
      if (cancelled) return;
      if (res.askPassword) {
        setPasswordModal({ gameId: activeGameId, wrong: res.wrongPassword });
        return;
      }
      if (res.goLobby) {
        navigateLobby();
        return;
      }
      for (const pkt of res.packets) applyPacket(pkt);
    };

    void joinRoom();

    if (settings?.websocket_server === 1) {
      try {
        const ws = new WebSocket(buildWebSocketUrl());
        wsRef.current = ws;
        ws.onmessage = (evt) => {
          const parsed = parseRpcText(String(evt.data));
          for (const pkt of parsed.packets) applyPacket(pkt);
        };
        ws.onerror = () => {
          ws.close();
        };
        ws.onclose = () => {
          if (wsRef.current === ws) wsRef.current = null;
        };
      } catch {
        // fallback polling kicks in below
      }
    }

    // Polling fallback (active whenever WS is disabled/closed)
    pollTimer = window.setInterval(async () => {
      if (cancelled) return;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
      try {
        const res = await pollGameUpdates(activeGameId, user.id);
        if (cancelled) return;
        if (res.goLobby) {
          navigateLobby();
          return;
        }
        for (const pkt of res.packets) applyPacket(pkt);
      } catch {
        // ignore transient network error
      }
    }, 2500);

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [activeGameId, applyPacket, navigateLobby, settings?.websocket_server, user?.id]);

  // When it becomes the Witch's night turn, fetch dying players list
  useEffect(() => {
    if (activeGameId && myPlay?.card === 'werewolf_classic_witch' && gameInfo?.night === 'werewolf_classic_witch') {
      void dispatchAction('nightExtra');
    }
  }, [activeGameId, dispatchAction, gameInfo?.night, myPlay?.card]);

  const cardMemory = useMemo(() => parseRulesJS(myPlay?.rulesJS), [myPlay?.rulesJS]);

  async function handleCreateGame(name: string) {
    setCreatingGame(true);
    try {
      const id = await createGame(name);
      if (id === -1) {
        showToast(t.nameExists);
      } else if (id > 0) {
        window.location.hash = `#/game/${id}`;
        setActiveGameId(id);
      }
    } finally {
      setCreatingGame(false);
    }
  }

  function handleOpenGame(game: GameSummary) {
    window.location.hash = `#/game/${game.id}`;
    setActiveGameId(game.id);
  }

  async function handleDeleteGame(gameId: number) {
    if (!user?.id) return;
    await removeGame(user.id, gameId);
    void reloadLobby();
  }

  async function handleExitGame(gameId: number) {
    if (!user?.id) return;
    await sendGameAction({ action: 'exitGame', gameId, userId: user.id });
    void reloadLobby();
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordModal || !user?.id) return;
    const res = await sendGameAction({
      action: 'addUserInGame',
      gameId: passwordModal.gameId,
      userId: user.id,
      password: passwordInput,
    });
    if (res.askPassword) {
      setPasswordModal({ gameId: passwordModal.gameId, wrong: true });
      return;
    }
    setPasswordModal(null);
    setPasswordInput('');
    for (const pkt of res.packets) applyPacket(pkt);
  }

  const currentNotification = notifications[0] ?? null;

  function handleConfirmNotification() {
    if (!currentNotification) return;
    const needsAck = currentNotification.ackRequired;
    setNotifications((prev) => prev.slice(1));
    if (needsAck) {
      void dispatchAction('messageReceived');
    }
  }

  const myDisplayName =
    (myPlay && players[myPlay.id]?.name) || user?.name || localStorage.getItem('smltown_userName') || 'Player';

  return (
    <>
      {activeGameId !== null && gameInfo ? (
        <GameRoomView
          lang={lang}
          onChangeLang={handleChangeLang}
          t={t}
          game={gameInfo}
          players={players}
          myPlay={myPlay}
          myName={myDisplayName}
          cardsCatalog={cardsCatalog}
          cardMemory={cardMemory}
          chatMessages={chatMessages}
          witchDyingIds={witchDyingIds}
          onBackToLobby={navigateLobby}
          onSendChat={(text, isNight) => {
            setChatMessages((prev) => [
              ...prev,
              {
                id: `${Date.now()}-${Math.random()}`,
                playId: myPlay?.id,
                name: myDisplayName,
                text,
                isNight,
                isSelf: true,
                timestamp: Date.now(),
              },
            ]);
            void dispatchAction(isNight ? 'nightChat' : 'chat', { text, name: myDisplayName });
          }}
          onDealCards={() => void dispatchAction('restartGame')}
          onStartGame={() => void dispatchAction('startGame')}
          onEndDayTurn={() => void dispatchAction('endTurn')}
          onSaveCards={(cards) => void dispatchAction('saveCards', { cards })}
          onSetRule={(action, value) => void dispatchAction(action, { value })}
          onSetDayTime={(time) => void dispatchAction('setDayTime', { time })}
          onSetPassword={(password) => void dispatchAction('setPassword', { password })}
          onSetName={(name) => {
            if (!name) return;
            localStorage.setItem('smltown_userName', name);
            setUser((prev) => (prev ? { ...prev, name } : prev));
            void dispatchAction('setName', { name });
            showToast(t.saved);
          }}
          onToggleSpectator={() => {
            const isSpec = Number(myPlay && players[myPlay.id]?.admin) === -1;
            void dispatchAction(isSpec ? 'playGame' : 'spectatorMode');
          }}
          onBecomeAdmin={() => void dispatchAction('becomeAdmin')}
          onKickPlayer={(id) => void dispatchAction('deletePlayer', { id })}
          onVotePlayer={(id) => {
            if (id === null) void dispatchAction('unSelectPlayer');
            else void dispatchAction('selectPlayer', { id });
          }}
          onNightSelect={(payload) => void dispatchAction('nightSelect', payload)}
          onFlash={showToast}
        />
      ) : (
        <LobbyView
          lang={lang}
          onChangeLang={handleChangeLang}
          t={t}
          settings={settings}
          games={games}
          loading={gamesLoading}
          creating={creatingGame}
          onReload={() => void reloadLobby()}
          onCreateGame={handleCreateGame}
          onOpenGame={handleOpenGame}
          onDeleteGame={handleDeleteGame}
          onExitGame={handleExitGame}
          isOnline={isOnline}
        />
      )}

      <NotificationModal
        notification={currentNotification}
        onConfirm={handleConfirmNotification}
        t={t}
      />

      {passwordModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handlePasswordSubmit}
            className="w-full max-w-sm rounded-2xl border border-[#78af00]/40 bg-white p-5 shadow-2xl"
          >
            <h2 className="m-0 mb-2 text-lg font-bold text-[#1c2816]">{t.passwordRequired}</h2>
            {passwordModal.wrong ? (
              <p className="m-0 mb-2 text-xs font-semibold text-red-700">{t.wrongPassword}</p>
            ) : null}
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={t.passwordPlaceholder}
              autoFocus
              className="h-11 w-full rounded-xl border border-[#b4bea9] px-3 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasswordModal(null);
                  navigateLobby();
                }}
                className="h-10 cursor-pointer rounded-xl border border-[#c0c8b8] bg-white px-4 text-sm font-semibold text-[#3f4938]"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="h-10 cursor-pointer rounded-xl bg-[#5f9600] px-5 text-sm font-bold text-white"
              >
                {t.join}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1c2816]/95 px-4 py-2 text-xs font-semibold text-[#e8f2dc] shadow-lg"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}

export default App;
