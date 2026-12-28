import crypto from 'crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { config } from './config';
import { exec, query } from './db';

export interface AddUserInput {
  userId?: string | number | null;
  email?: string | null;
  name?: string | null;
  lang?: string | null;
  socialId?: string | null;
  type?: string | null;
  ISO?: string | null;
}

export async function getRandomUserId(): Promise<string> {
  const id = String(crypto.randomInt(1, 2147483647));
  const rows = await query<RowDataPacket>(
    `SELECT
       (SELECT COUNT(*) FROM smltown_players WHERE id = ?) +
       (SELECT COUNT(*) FROM smltown_plays WHERE userId = ?) AS count`,
    [id, id]
  );
  if (Number(rows[0]?.count ?? 0) > 0) {
    return getRandomUserId();
  }
  return id;
}

export async function addUser(
  rawInput?: AddUserInput | string | number | null
): Promise<{ userId: string; userJson: Record<string, unknown> | null }> {
  let obj: AddUserInput = {};
  if (typeof rawInput === 'string' || typeof rawInput === 'number') {
    obj = { userId: String(rawInput) };
  } else if (rawInput && typeof rawInput === 'object') {
    obj = rawInput;
  }

  let userId = obj.userId ? String(obj.userId) : '';
  const userEmail = obj.email ? String(obj.email) : '';
  const userName = obj.name ? String(obj.name) : '';
  const lang = obj.lang ? String(obj.lang) : 'en';
  const ISO = obj.ISO ? String(obj.ISO) : '';
  const type = obj.type !== undefined && obj.type !== null ? String(obj.type) : undefined;

  let exists = false;
  if (!userId) {
    userId = await getRandomUserId();
  }

  let socialId: string;
  if (obj.socialId) {
    socialId = String(obj.socialId);
    const existing = await query<RowDataPacket>(
      'SELECT id FROM smltown_players WHERE socialId = ?',
      [socialId]
    );
    if (existing.length > 0) {
      exists = true;
      userId = String(existing[0].id);
    }
  } else {
    socialId = crypto.createHash('md5').update(userId).digest('hex');
  }

  if (!exists) {
    const cols = ['id', 'socialId', 'email', 'name', 'lang', 'ISO'];
    const params: unknown[] = [userId, socialId, userEmail, userName, lang, ISO];
    if (type !== undefined) {
      cols.push('type');
      params.push(type);
    }
    const placeholders = cols.map(() => '?').join(', ');
    await exec(
      `INSERT INTO smltown_players (${cols.join(', ')}) VALUES (${placeholders})
       ON DUPLICATE KEY UPDATE name = VALUES(name), lang = VALUES(lang), socialId = VALUES(socialId)`,
      params
    );
  }

  const players = await query<RowDataPacket>(
    'SELECT id, name, facebook, type, socialId, lang, websocket, friends FROM smltown_players WHERE id = ?',
    [userId]
  );

  if (players.length === 0) {
    return { userId, userJson: null };
  }

  const user: Record<string, unknown> = { ...players[0] };
  if (typeof user.friends === 'string' && user.friends.trim().length > 0) {
    const friendIds = user.friends
      .split(',')
      .map((s) => s.trim().replace(/^'|'$/g, ''))
      .filter(Boolean);
    if (friendIds.length > 0) {
      const ph = friendIds.map(() => '?').join(',');
      const coincidences = await query<RowDataPacket>(
        `SELECT socialId, name, picture FROM smltown_players WHERE socialId IN (${ph})`,
        friendIds
      );
      user.friends = JSON.stringify(coincidences);
    }
  }

  return { userId, userJson: user };
}

export function votations(players: Array<{ sel: number | string | null }>): number | null {
  const counts = new Map<number, number>();
  for (const player of players) {
    if (player.sel === null || player.sel === undefined || player.sel === '') {
      continue;
    }
    const sel = Number(player.sel);
    if (!Number.isFinite(sel)) continue;
    counts.set(sel, (counts.get(sel) ?? 0) + 1);
  }

  let deadId: number | null = null;
  let maxVotes = 0;
  for (const [sel, votes] of counts.entries()) {
    if (votes === maxVotes) {
      deadId = null;
    } else if (votes > maxVotes) {
      maxVotes = votes;
      deadId = sel;
    }
  }
  return deadId;
}

export async function getGamesInfo(
  obj: Record<string, unknown>,
  remoteAddr = '',
  reload = false
): Promise<Array<Record<string, unknown>> | string> {
  if (!obj.userId) {
    return "can't get games without user";
  }
  const userId = String(obj.userId);
  const name = obj.name ? String(obj.name) : '';
  const start = Math.max(0, Number.parseInt(String(obj.offset ?? 0), 10) || 0);

  const params: unknown[] = [userId, userId, userId];
  let sql = `SELECT id, name, status, public, dayTime, openVoting, endTurn, lastConnection,
      UNIX_TIMESTAMP(lastConnection) AS lastConnectionTs,
      createdAt,
      UNIX_TIMESTAMP(createdAt) AS createdAtTs,
      CASE WHEN password IS NOT NULL THEN 1 END AS password,
      (SELECT name FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE gameId = smltown_games.id AND admin = 1 LIMIT 1) LIMIT 1) AS admin,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id) AS players,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND admin = -2) AS bots,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND admin = -1) AS spectators,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND status > 0 AND admin != -1) AS alivePlayers,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ?) AS playing,
      (SELECT message FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ? LIMIT 1) AS message,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ? AND admin = 1) AS own
    FROM smltown_games WHERE true`;

  if (!name) {
    await exec(
      'DELETE FROM smltown_plays WHERE 0 = (SELECT count(*) FROM smltown_games WHERE id = smltown_plays.gameId)'
    );
  } else {
    params.push(name);
    sql += ' AND LOWER(name) LIKE ?';
  }

  if (config.publicGames === 0) {
    params.push(userId);
    sql += ' AND ((SELECT count(*) FROM smltown_plays WHERE userId = ? AND gameId = smltown_games.id) > 0';
    sql += ' OR 1 = public';
    if (remoteAddr !== '::1') {
      sql += ' AND lastConnection > NOW() - INTERVAL 1 DAY';
    }
    sql += ')';
  }

  if (name) {
    params.push(name);
    sql += " UNION SELECT '', name, '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '' FROM smltown_games WHERE name = ?";
  }

  sql += ` ORDER BY playing DESC, message DESC, status, lastConnection DESC LIMIT ${start}, 15`;

  const games = await query<RowDataPacket>(sql, params);

  if (!reload && !name && games.length === 0 && remoteAddr === '::1') {
    await exec("INSERT IGNORE INTO smltown_games (id, name) VALUES (1, '')");
    return getGamesInfo(obj, remoteAddr, true);
  }

  return games as unknown as Array<Record<string, unknown>>;
}

export async function createGame(
  obj: Record<string, unknown> | null = null,
  forcedId?: number
): Promise<number> {
  const defaultCards = {
    werewolf_classic_werewolf: 0,
    werewolf_classic_seer: 0,
    werewolf_classic_witch: 0,
  };
  const name = obj?.name ? String(obj.name) : '';
  const ISO = obj?.ISO ? String(obj.ISO) : '';

  if (forcedId === undefined) {
    const res = await query<RowDataPacket>(
      `SELECT
         (SELECT id FROM smltown_games WHERE name = ?) AS idGame,
         (SELECT count(*) FROM smltown_plays WHERE gameId = (SELECT id FROM smltown_games WHERE name = ?)) AS count`,
      [name, name]
    );
    const countGames = Number(res[0]?.count ?? 0);
    if (countGames > 0) {
      return -1;
    }
    if (res[0]?.idGame !== null && res[0]?.idGame !== undefined) {
      return Number(res[0].idGame);
    }
    const ins = await exec(
      'INSERT IGNORE INTO smltown_games (name, cards, createdAt) VALUES (?, ?, NOW())',
      [name, JSON.stringify(defaultCards)]
    );
    return ins.insertId;
  }

  await exec(
    'INSERT INTO smltown_games (id, name, cards, ISO, createdAt) VALUES (?, ?, ?, ?, NOW())',
    [forcedId, name, JSON.stringify(defaultCards), ISO]
  );
  return forcedId;
}

export async function removeGame(obj: Record<string, unknown>): Promise<void> {
  const userId = obj.userId ? String(obj.userId) : '';
  const gameId = Number.parseInt(String(obj.id ?? 0), 10);
  if (!userId || !Number.isFinite(gameId) || gameId <= 0) {
    return;
  }
  const del = await exec(
    `DELETE FROM smltown_games
     WHERE id = ?
       AND (SELECT count(*) FROM smltown_plays WHERE admin = 1 AND userId = ? AND gameId = ?) > 0`,
    [gameId, userId, gameId]
  );
  if (del.affectedRows > 0) {
    await exec('DELETE FROM smltown_plays WHERE gameId = ?', [gameId]);
  }
}

export async function findFriends(rawFriends: unknown): Promise<Array<Record<string, unknown>>> {
  let list: unknown[] = [];
  if (typeof rawFriends === 'string') {
    const parsed = JSON.parse(rawFriends);
    if (Array.isArray(parsed)) {
      list = parsed;
    }
  } else if (Array.isArray(rawFriends)) {
    list = rawFriends;
  }
  if (list.length === 0) {
    return [];
  }
  const ph = list.map(() => '?').join(',');
  const rows = await query<RowDataPacket>(
    `SELECT socialId, name, picture FROM smltown_players WHERE socialId IN (${ph})`,
    list
  );
  return rows as unknown as Array<Record<string, unknown>>;
}

export async function getServerStats(): Promise<{ activeGames: string; activePlayers: string }> {
  const gamesRows = await query<RowDataPacket>(
    'SELECT count(*) AS count FROM smltown_games WHERE lastConnection > DATE_SUB(NOW(), INTERVAL 5 MINUTE)'
  );
  const playersRows = await query<RowDataPacket>(
    `SELECT count(*) AS count FROM smltown_players
     WHERE gameId IN (SELECT id FROM smltown_games WHERE lastConnection > DATE_SUB(NOW(), INTERVAL 5 MINUTE))`
  );
  return {
    activeGames: String(gamesRows[0]?.count ?? 0),
    activePlayers: String(playersRows[0]?.count ?? 0),
  };
}
