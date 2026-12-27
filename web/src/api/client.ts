import type {
  CardCatalogEntry,
  GameSummary,
  Lang,
  ServerPacket,
  ServerSettings,
  UserProfile,
} from '../types/game';
import { fallbackCardsCatalog } from '../utils/rulesParser';

const DEFAULT_BASE = import.meta.env.VITE_API_BASE_URL ? String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '') : '';

function apiUrl(path: string): string {
  return `${DEFAULT_BASE}${path}`;
}

async function postJsonText(path: string, body: Record<string, unknown>): Promise<string> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.text();
}

export async function fetchSettings(): Promise<ServerSettings> {
  try {
    const res = await fetch(apiUrl('/api/settings'), { credentials: 'include' });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return (await res.json()) as ServerSettings;
    }
  } catch {
    // fallback to settings.php
  }
  const text = await postJsonText('/settings.php', {});
  const raw = JSON.parse(text) as Record<string, unknown>;
  return {
    debug: Number(raw.debug ?? 0),
    websocket_server: Number(raw.websocket_server ?? 0),
    websocket_autoload: Number(raw.websocket_autoload ?? 0),
    local_servers: Number(raw.local_servers ?? 0),
    smalltownURL: String(raw.smalltownURL ?? '/'),
    staticsURL: String(raw.staticsURL ?? '/'),
    activeGames: Number(raw.activeGames ?? 0),
    activePlayers: Number(raw.activePlayers ?? 0),
  };
}

export async function fetchCardsCatalog(lang: Lang, playerCount = 4): Promise<CardCatalogEntry[]> {
  try {
    const res = await fetch(apiUrl(`/api/cards?lang=${encodeURIComponent(lang)}&players=${playerCount}`), {
      credentials: 'include',
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      const data = (await res.json()) as { cards?: CardCatalogEntry[] };
      if (Array.isArray(data.cards) && data.cards.length > 0) {
        return data.cards.map((c) => ({
          ...c,
          image: c.image.replace('/games/mafia-werewolf/cards/', '/assets/cards/'),
        }));
      }
    }
  } catch {
    // fallback locally
  }
  return fallbackCardsCatalog(lang);
}

export async function addUser(payload: { userId?: string; name?: string; lang: Lang }): Promise<UserProfile | null> {
  const text = await postJsonText('/simple_ajax.php', {
    action: 'addUser',
    ...payload,
  });
  try {
    const parsed = JSON.parse(text) as UserProfile;
    if (parsed && parsed.id) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export async function fetchGamesList(params: { userId: string; name?: string; offset?: number }): Promise<GameSummary[]> {
  const text = await postJsonText('/simple_ajax.php', {
    action: 'getGamesInfo',
    userId: params.userId,
    name: params.name ?? '',
    offset: params.offset ?? 0,
  });
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? (parsed as GameSummary[]) : [];
  } catch {
    return [];
  }
}

export async function createGame(name: string): Promise<number> {
  const text = await postJsonText('/simple_ajax.php', {
    action: 'createGame',
    name,
  });
  const id = Number.parseInt(text.trim(), 10);
  return Number.isFinite(id) ? id : 0;
}

export async function removeGame(userId: string, gameId: number): Promise<void> {
  await postJsonText('/simple_ajax.php', {
    action: 'removeGame',
    userId,
    id: gameId,
  });
}

export interface ParsedRpcResult {
  packets: ServerPacket[];
  askPassword: boolean;
  wrongPassword: boolean;
  goLobby: boolean;
  reloadGame: boolean;
  flashCode?: string;
}

/**
 * Parses legacy pipe-delimited JSON packets and known JS directive strings safely (no eval).
 */
export function parseRpcText(raw: string): ParsedRpcResult {
  const result: ParsedRpcResult = {
    packets: [],
    askPassword: false,
    wrongPassword: false,
    goLobby: false,
    reloadGame: false,
  };
  if (!raw || !raw.trim()) return result;

  if (raw.includes('askPassword')) {
    result.askPassword = true;
    if (raw.toLowerCase().includes('wrong')) result.wrongPassword = true;
  }
  if (raw.includes("showPage('gameList'")) {
    result.goLobby = true;
  }
  if (raw.includes('reloadGame()')) {
    result.reloadGame = true;
  }
  const flashMatch = raw.match(/SMLTOWN\.Message\.flash\('([^']+)'\)/);
  if (flashMatch) {
    result.flashCode = flashMatch[1];
  }

  const segments = raw.split('|');
  for (const seg of segments) {
    const s = seg.trim();
    if (!s.startsWith('{')) continue;
    try {
      const obj = JSON.parse(s) as ServerPacket;
      if (obj && typeof obj === 'object') {
        result.packets.push(obj);
      }
    } catch {
      // skip malformed chunk
    }
  }
  return result;
}

export async function sendGameAction(payload: Record<string, unknown>): Promise<ParsedRpcResult> {
  const text = await postJsonText('/smltown_ajax.php', payload);
  return parseRpcText(text);
}

export async function pollGameUpdates(gameId: number, userId?: string): Promise<ParsedRpcResult> {
  const qs = new URLSearchParams({ id: String(gameId) });
  if (userId) qs.set('userId', userId);
  const res = await fetch(apiUrl(`/smltown_ajax.php?${qs.toString()}`), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: '',
  });
  const text = await res.text();
  return parseRpcText(text);
}

export function buildWebSocketUrl(): string {
  if (DEFAULT_BASE) {
    const u = new URL(DEFAULT_BASE);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/smltown_websocket.php`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/smltown_websocket.php`;
}
