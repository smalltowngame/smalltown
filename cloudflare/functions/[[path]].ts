import { D1CardContext, D1CardDefinition, MAFIA_WEREWOLF_CARDS, votations } from './cards';

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const TURNS = ['start', 'night', 'preDay', 'day', 'postDay'] as const;
const ACTIVE_GAME_WINDOW_SECONDS = 3600; // 1 hour of real gameplay/config activity
const ACTIVITY_ACTIONS = new Set([
  'startGame',
  'restartGame',
  'chat',
  'nightChat',
  'selectPlayer',
  'unSelectPlayer',
  'nightSelect',
  'nightUnselect',
  'messageReceived',
  'endTurn',
  'openVotingEnd',
  'saveCards',
  'setPublicGameRule',
  'setOpenVoting',
  'setEndTurnRule',
  'setDayTime',
  'setPassword',
  'becomeAdmin',
  'playGame',
  'spectatorMode',
  'setName',
]);
const ALLOWED_PLAY_COLS = new Set(['id', 'userId', 'gameId', 'admin', 'card', 'rulesPHP', 'rulesJS', 'status', 'sel', 'message', 'social', 'reply', 'name', 'picture', 'type', 'socialId']);
const ALLOWED_GAME_COLS = new Set(['id', 'name', 'password', 'type', 'status', 'cards', 'night', 'timeStart', 'time', 'dayTime', 'openVoting', 'endTurn', 'players', 'ISO', 'lastConnection', 'createdAt', 'public']);

const ALLOWED_ORIGINS = new Set([
  'https://smltown.pages.dev',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
]);

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin) || origin.endsWith('.smltown.pages.dev') ? origin : 'https://smltown.pages.dev';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'smalltown, smltown_name',
    Vary: 'Origin',
    smalltown: '1',
  };
}

function textResponse(
  body: string,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {},
  status = 200
): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=UTF-8', ...corsHeaders, ...extraHeaders },
  });
}

function parseCookies(header: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { cookies[k] = decodeURIComponent(v); } catch { cookies[k] = v; }
  }
  return cookies;
}

async function sha256Short(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

async function getRandomUserId(db: D1Database): Promise<string> {
  const id = String(1 + randomInt(2147483640));
  const row = await db
    .prepare('SELECT (SELECT count(*) FROM smltown_players WHERE id = ?) + (SELECT count(*) FROM smltown_plays WHERE userId = ?) AS count')
    .bind(id, id)
    .first<{ count: number }>();
  if (Number(row?.count ?? 0) > 0) return getRandomUserId(db);
  return id;
}

async function addUser(db: D1Database, raw: Record<string, unknown> | string | null) {
  const obj: Record<string, unknown> = typeof raw === 'string' ? { userId: raw } : (raw ?? {});
  let userId = obj.userId ? String(obj.userId) : '';
  const email = obj.email ? String(obj.email) : '';
  const name = obj.name ? String(obj.name) : '';
  const lang = obj.lang ? String(obj.lang) : 'en';
  const ISO = obj.ISO ? String(obj.ISO) : '';
  const type = obj.type !== undefined && obj.type !== null ? String(obj.type) : null;

  let exists = false;
  if (!userId) userId = await getRandomUserId(db);

  let socialId: string;
  if (obj.socialId) {
    socialId = String(obj.socialId);
    const ex = await db.prepare('SELECT id FROM smltown_players WHERE socialId = ?').bind(socialId).first<{ id: string }>();
    if (ex) {
      exists = true;
      userId = String(ex.id);
    }
  } else {
    socialId = await sha256Short(userId);
  }

  if (!exists) {
    await db
      .prepare(
        `INSERT INTO smltown_players (id, socialId, email, name, lang, ISO, type, lastConnection)
         VALUES (?, ?, ?, ?, ?, ?, ?, unixepoch())
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, lang = excluded.lang, socialId = excluded.socialId, lastConnection = unixepoch()`
      )
      .bind(userId, socialId, email, name, lang, ISO, type)
      .run();
  }

  const user = await db
    .prepare('SELECT id, name, facebook, type, socialId, lang, websocket, friends FROM smltown_players WHERE id = ?')
    .bind(userId)
    .first<Record<string, unknown>>();

  return { userId, userJson: user };
}

async function createGame(db: D1Database, obj: Record<string, unknown> | null, forcedId?: number): Promise<number> {
  const defaultCards = JSON.stringify({ werewolf_classic_werewolf: 0, werewolf_classic_seer: 0, werewolf_classic_witch: 0 });
  const name = obj?.name ? String(obj.name) : '';
  const ISO = obj?.ISO ? String(obj.ISO) : '';

  if (forcedId !== undefined) {
    await db.prepare('INSERT OR IGNORE INTO smltown_games (id, name, cards, ISO, lastConnection, createdAt) VALUES (?, ?, ?, ?, unixepoch(), unixepoch())')
      .bind(forcedId, name, defaultCards, ISO).run();
    return forcedId;
  }

  const ex = await db.prepare('SELECT id FROM smltown_games WHERE name = ?').bind(name).first<{ id: number }>();
  if (ex) {
    const cnt = await db.prepare('SELECT count(*) AS count FROM smltown_plays WHERE gameId = ?').bind(ex.id).first<{ count: number }>();
    if (Number(cnt?.count ?? 0) > 0) return -1;
    return Number(ex.id);
  }
  const ins = await db.prepare('INSERT INTO smltown_games (name, cards, ISO, lastConnection, createdAt) VALUES (?, ?, ?, unixepoch(), unixepoch())')
    .bind(name, defaultCards, ISO).run();
  return Number(ins.meta.last_row_id);
}

async function getGamesInfo(db: D1Database, obj: Record<string, unknown>) {
  if (!obj.userId) return "can't get games without user";
  const userId = String(obj.userId);
  const name = obj.name ? String(obj.name) : '';
  const offset = Math.max(0, Number.parseInt(String(obj.offset ?? 0), 10) || 0);

  if (!name) {
    await db.prepare('DELETE FROM smltown_plays WHERE NOT EXISTS (SELECT 1 FROM smltown_games WHERE id = smltown_plays.gameId)').run();
  }

  const params: unknown[] = [userId, userId, userId];
  let sql = `SELECT id, name, status, public, dayTime, openVoting, endTurn,
      datetime(lastConnection, 'unixepoch') AS lastConnection,
      lastConnection AS lastConnectionTs,
      datetime(createdAt, 'unixepoch') AS createdAt,
      createdAt AS createdAtTs,
      CASE WHEN password IS NOT NULL THEN 1 END AS password,
      (SELECT name FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE gameId = smltown_games.id AND admin = 1 LIMIT 1) LIMIT 1) AS admin,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id) AS players,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND admin = -2) AS bots,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND admin = -1) AS spectators,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND status > 0 AND admin != -1) AS alivePlayers,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ?) AS playing,
      (SELECT message FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ? LIMIT 1) AS message,
      (SELECT count(*) FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ? AND admin = 1) AS own
    FROM smltown_games WHERE 1=1`;

  if (name) {
    sql += ' AND LOWER(name) = ?';
    params.push(name.toLowerCase());
  } else {
    sql += ` AND (
      EXISTS (SELECT 1 FROM smltown_plays WHERE gameId = smltown_games.id AND userId = ?)
      OR (
        COALESCE(public, 1) = 1
        AND lastConnection > unixepoch() - ${ACTIVE_GAME_WINDOW_SECONDS}
        AND EXISTS (SELECT 1 FROM smltown_plays WHERE gameId = smltown_games.id AND admin != -2)
      )
    )`;
    params.push(userId);
  }
  sql += ` ORDER BY playing DESC, message DESC, status, lastConnection DESC LIMIT 15 OFFSET ${offset}`;

  const res = await db.prepare(sql).bind(...params).all();
  return res.results ?? [];
}

async function removeGame(db: D1Database, obj: Record<string, unknown>) {
  const userId = obj.userId ? String(obj.userId) : '';
  const gameId = Number.parseInt(String(obj.id ?? 0), 10);
  if (!userId || !Number.isFinite(gameId) || gameId <= 0) return;
  const del = await db
    .prepare('DELETE FROM smltown_games WHERE id = ? AND (SELECT count(*) FROM smltown_plays WHERE admin = 1 AND userId = ? AND gameId = ?) > 0')
    .bind(gameId, userId, gameId)
    .run();
  if ((del.meta.changes ?? 0) > 0) {
    await db.prepare('DELETE FROM smltown_plays WHERE gameId = ?').bind(gameId).run();
  }
}

function safeCols(selects: string | string[], allowed: Set<string>): string {
  const list = Array.isArray(selects) ? selects : [selects];
  const valid = list.filter((c) => allowed.has(c));
  return valid.length > 0 ? valid.join(', ') : 'id';
}

function nullFilter(entry: [string, unknown]): boolean {
  return entry[1] !== null && entry[1] !== undefined && entry[1] !== false && entry[1] !== '';
}

class D1GameSession {
  db: D1Database;
  gameId = 0;
  playId?: number;
  userId?: string;
  requestValue: Record<string, unknown>;
  cookies: Record<string, string>;
  output: string[] = [];
  validGame = true;

  constructor(db: D1Database, obj: Record<string, unknown>, cookies: Record<string, string>) {
    this.db = db;
    this.requestValue = { ...obj };
    this.cookies = cookies;
    if (obj.playId !== undefined && obj.playId !== null && obj.playId !== '') {
      const p = Number.parseInt(String(obj.playId), 10);
      if (Number.isFinite(p)) this.playId = p;
    }
    if (obj.userId) this.userId = String(obj.userId);
  }

  static async create(db: D1Database, obj: Record<string, unknown>, cookies: Record<string, string>) {
    const s = new D1GameSession(db, obj, cookies);
    if (obj.gameId !== undefined && obj.gameId !== null && obj.gameId !== '') {
      s.gameId = Number.parseInt(String(obj.gameId), 10) || 0;
      const row = await db.prepare('SELECT count(*) AS count FROM smltown_games WHERE id = ?').bind(s.gameId).first<{ count: number }>();
      if (Number(row?.count ?? 0) === 0 && s.gameId !== 1) {
        s.output.push("SMLTOWN.Load.showPage('gameList', '0 == game count');");
        s.validGame = false;
      }
    } else {
      const g = await db.prepare('SELECT id FROM smltown_games LIMIT 1').first<{ id: number }>();
      s.gameId = g ? Number(g.id) : await createGame(db, null, 1);
    }
    return s;
  }

  async sendResponse(payload: Record<string, unknown>, playId: number | null = null, playerReply = false) {
    const json = JSON.stringify({ ...payload, gameId: this.gameId });
    if (playId !== null) {
      if (this.playId === playId) {
        this.output.push(`|${json}`);
        return;
      }
      const upd = await this.db
        .prepare("UPDATE smltown_plays SET reply = COALESCE(reply, '') || '|' || ? WHERE id = ? AND admin != -2")
        .bind(json, playId)
        .run();
      if (playerReply && (upd.meta.changes ?? 0) === 0) {
        await this.db
          .prepare("UPDATE smltown_players SET reply = COALESCE(reply, '') || '|' || ? WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)")
          .bind(json, playId)
          .run();
      }
      return;
    }
    await this.db
      .prepare("UPDATE smltown_plays SET reply = COALESCE(reply, '') || '|' || ? WHERE gameId = ? AND admin != -2")
      .bind(json, this.gameId)
      .run();
    this.output.push(`|${json}`);
  }

  async touchGame() {
    await this.db.prepare('UPDATE smltown_games SET lastConnection = unixepoch() WHERE id = ?').bind(this.gameId).run();
  }

  getMessageCase() {
    return `CASE WHEN (card IS NULL OR (SELECT night FROM smltown_games WHERE id = ${this.gameId}) IS NULL OR card != (SELECT night FROM smltown_games WHERE id = ${this.gameId})) AND message > '' THEN 1 ELSE message END AS message`;
  }

  async getUserInfo(playId: number, select?: string | string[] | null) {
    const cols = select ? safeCols(select, ALLOWED_PLAY_COLS) : 'smltown_plays.id, userId, card, sel, rulesJS, message';
    return this.db.prepare(`SELECT ${cols} FROM smltown_plays WHERE id = ?`).bind(playId).first();
  }

  async getInfoPlayers(select?: string | string[] | null, playId?: number | null) {
    const turns = TURNS.length;
    let sql = 'SELECT smltown_plays.id, ';
    if (select) {
      if (select === 'card') sql += 'CASE WHEN status < 0 THEN card END AS card';
      else if (select === 'message') sql += this.getMessageCase();
      else sql += safeCols(select, ALLOWED_PLAY_COLS);
    } else {
      sql += `smltown_players.name, smltown_players.picture, smltown_players.type, smltown_players.socialId, admin,
        CASE WHEN 1 = (SELECT openVoting FROM smltown_games WHERE id = ${this.gameId}) THEN sel END AS sel,
        CASE WHEN smltown_plays.status > -1 AND ${turns} > (SELECT status FROM smltown_games WHERE id = ${this.gameId}) THEN 1 ELSE status END AS status,
        ${this.getMessageCase()},
        CASE WHEN smltown_plays.status = -1 OR (SELECT status FROM smltown_games WHERE id = ${this.gameId}) = ${turns}`;
      if (playId !== null && playId !== undefined) {
        sql += ` OR (card = (SELECT night FROM smltown_games WHERE id = ${this.gameId}) AND smltown_plays.id = ${Number(playId)})`;
      }
      sql += ' THEN card ELSE NULL END AS card';
    }
    sql += ' FROM smltown_plays LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id WHERE smltown_plays.gameId = ? AND smltown_plays.admin < 9';
    return (await this.db.prepare(sql).bind(this.gameId).all()).results ?? [];
  }

  async getInfoPlayer(select: string | string[] | null, playId: number) {
    const turns = TURNS.length;
    let sql = 'SELECT smltown_plays.id, ';
    if (select) {
      if (select === 'card') sql += 'CASE WHEN status < 0 THEN card END AS card';
      else if (select === 'message') sql += this.getMessageCase();
      else sql += safeCols(select, ALLOWED_PLAY_COLS);
    } else {
      sql += `name, admin,
        CASE WHEN 1 = (SELECT openVoting FROM smltown_games WHERE id = ${this.gameId}) THEN sel END AS sel,
        CASE WHEN status > -1 AND 'end' <> IFNULL((SELECT night FROM smltown_games WHERE id = ${this.gameId}), '') THEN 1 ELSE status END AS status,
        ${this.getMessageCase()},
        CASE WHEN status = -1 OR (SELECT status FROM smltown_games WHERE id = ${this.gameId}) = ${turns}
          OR (card = (SELECT night FROM smltown_games WHERE id = ${this.gameId}) AND smltown_plays.id = ${Number(playId)})
        THEN card ELSE NULL END AS card`;
    }
    sql += ' FROM smltown_plays LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id WHERE smltown_plays.id = ? AND smltown_plays.gameId = ?';
    return this.db.prepare(sql).bind(playId, this.gameId).first();
  }

  async getGameInfo(playId: number | null = null, select?: string | string[] | null) {
    let sql = 'SELECT ';
    if (select) {
      const list = Array.isArray(select) ? select : [select];
      const cols = list
        .filter((c) => ALLOWED_GAME_COLS.has(c))
        .map((c) => (c === 'password' ? 'CASE WHEN password IS NOT NULL THEN 1 ELSE NULL END AS password' : c));
      sql += cols.length > 0 ? cols.join(', ') : 'id';
    } else {
      sql += "id, name, CASE WHEN password IS NOT NULL THEN 1 ELSE NULL END AS password, type, timeStart, time, public, datetime(lastConnection, 'unixepoch') AS lastConnection, dayTime, openVoting, endTurn, cards, status";
      if (playId !== null) {
        sql += `, CASE WHEN (SELECT card FROM smltown_plays WHERE id = ${Number(playId)}) = night AND 0 = (SELECT count(*) FROM smltown_plays WHERE gameId = ${this.gameId} AND message > '') THEN night ELSE NULL END AS night`;
      } else {
        sql += ', NULL AS night';
      }
    }
    const row = await this.db.prepare(`${sql} FROM smltown_games WHERE id = ?`).bind(this.gameId).first<Record<string, unknown>>();
    if (!row) return false;
    const game = { ...row };
    if (game.time !== null && game.time !== undefined && Number(game.time) !== 0) {
      game.time = Number(game.time) - Date.now() / 1000;
    }
    return game;
  }

  async getRules(playId: number | null = null) {
    let lang = 'en';
    if (playId !== null) {
      const r = await this.db.prepare('SELECT lang FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)').bind(playId).first<{ lang: string }>();
      if (r?.lang) lang = r.lang;
    }
    const cnt = await this.db.prepare('SELECT count(*) AS count FROM smltown_plays WHERE gameId = ?').bind(this.gameId).first<{ count: number }>();
    const playerCount = Number(cnt?.count ?? 0);
    const out: Record<string, unknown> = {};
    for (const [key, card] of Object.entries(MAFIA_WEREWOLF_CARDS)) {
      const min = typeof card.min === 'function' ? card.min(playerCount) : (card.min ?? 0);
      const entry: Record<string, unknown> = { min };
      if (card.max !== undefined) {
        let max = typeof card.max === 'function' ? card.max(playerCount) : card.max;
        if (max < min) max = min;
        entry.max = max;
      }
      entry.lang = card.text[lang] ?? card.text.en ?? { name: key, rules: '' };
      out[key] = entry;
    }
    return out;
  }

  async updateUsers(playId: number | null = null, select: string | string[] | null = null) {
    if (playId === null) {
      const plays = (await this.db.prepare('SELECT id FROM smltown_plays WHERE gameId = ?').bind(this.gameId).all()).results ?? [];
      for (const p of plays) {
        const pid = Number(p.id);
        await this.sendResponse({ type: 'update', user: await this.getUserInfo(pid, select) }, pid);
      }
      return;
    }
    await this.sendResponse({ type: 'update', user: await this.getUserInfo(playId, select) }, playId);
  }

  async updatePlayers(playId: number | null = null, selects: string | string[] | null = null) {
    await this.sendResponse({ type: 'update', players: await this.getInfoPlayers(selects, playId) }, playId);
  }

  async updatePlayer(playId: number, selects: string | string[] | null = null) {
    await this.sendResponse({ type: 'update', player: await this.getInfoPlayer(selects, playId) });
  }

  async updateGame(playId: number | null = null, select: string | string[] | null = null) {
    await this.sendResponse({ type: 'update', game: await this.getGameInfo(playId, select) }, playId);
  }

  async setFlash(message: string, targetPlayId: number | null = null) {
    if (targetPlayId !== null) {
      await this.sendResponse({ type: 'flash', data: message }, targetPlayId);
      return;
    }
    await this.sendResponse({ type: 'flash', data: message });
  }

  async setNotifications(message: string, statusFilter: number | null = null, excludeId: number | null = null) {
    const sql = statusFilter !== null ? 'SELECT id FROM smltown_plays WHERE gameId = ? AND status = ?' : 'SELECT id FROM smltown_plays WHERE gameId = ?';
    const stmt = statusFilter !== null ? this.db.prepare(sql).bind(this.gameId, statusFilter) : this.db.prepare(sql).bind(this.gameId);
    const plays = (await stmt.all()).results ?? [];
    for (const p of plays) {
      const pid = Number(p.id);
      if (excludeId !== pid) await this.sendResponse({ type: 'notify', data: message }, pid);
    }
  }

  async saveMessage(message: string, playId: number | null = null) {
    if (playId !== null) {
      await this.db.prepare('UPDATE smltown_plays SET message = ? WHERE status > -1 AND admin != -2 AND id = ?').bind(message, playId).run();
      await this.updateUsers(playId, 'message');
    } else {
      await this.setNotifications(message, -1);
      await this.db.prepare('UPDATE smltown_plays SET message = ? WHERE status > -1 AND admin != -2 AND gameId = ?').bind(message, this.gameId).run();
      await this.updateUsers(null, 'message');
      await this.updatePlayers(null, 'message');
    }
  }

  buildCardCtx(cardDef: D1CardDefinition, playId?: number): D1CardContext {
    const self = this;
    const pid = playId ?? this.playId ?? 0;
    return {
      gameId: this.gameId,
      playId: pid,
      requestValue: this.requestValue,
      getPlayId: () => pid,
      async getText() {
        const r = await self.db.prepare('SELECT lang FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)').bind(pid).first<{ lang: string }>();
        const lang = r?.lang ?? 'en';
        return cardDef.text[lang] ?? cardDef.text.en ?? { name: cardDef.key, rules: '' };
      },
      async getPlayerName(targetId?: number) {
        const r = await self.db.prepare('SELECT name FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? AND gameId = ? LIMIT 1)').bind(targetId ?? pid, self.gameId).first<{ name: string }>();
        return r?.name ? String(r.name) : '';
      },
      async getPlayers(wheres?: Record<string, unknown>, selects?: string | string[]) {
        const cols = selects ? safeCols(selects, ALLOWED_PLAY_COLS) : 'id, card, status, sel';
        let sql = `SELECT ${cols} FROM smltown_plays WHERE gameId = ?`;
        const params: unknown[] = [self.gameId];
        if (wheres) {
          for (const [k, v] of Object.entries(wheres)) {
            if (k !== 'card' && k !== 'status' && k !== 'sel') continue;
            sql += ` AND ${k} = ?`;
            params.push(v);
          }
        }
        return ((await self.db.prepare(sql).bind(...params).all()).results ?? []) as Array<Record<string, unknown>>;
      },
      async getPlayersCard(card: string, like = false, includeDead = false) {
        const sql = `SELECT * FROM smltown_plays WHERE gameId = ? AND card ${like ? 'LIKE' : '='} ? ${includeDead ? '' : 'AND status > 0'}`;
        return ((await self.db.prepare(sql).bind(self.gameId, like ? `%_${card}` : card).all()).results ?? []) as Array<Record<string, unknown>>;
      },
      async getPlayer(selects?: string | string[], targetId?: number) {
        const target = targetId ?? pid;
        const cols = selects ? safeCols(selects, ALLOWED_PLAY_COLS) : 'name, admin, card, rulesJS, rulesPHP, status, sel, message';
        const row = await self.db
          .prepare(`SELECT smltown_plays.id, ${cols} FROM smltown_plays LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id WHERE smltown_plays.id = ? AND smltown_plays.gameId = ?`)
          .bind(target, self.gameId)
          .first<Record<string, unknown>>();
        if (!row) return null;
        return selects && !Array.isArray(selects) ? row[selects] : row;
      },
      async setPlayer(fields: Record<string, unknown>, targetId?: number) {
        const target = targetId ?? pid;
        const allowed = new Set(['card', 'status', 'sel', 'rulesJS']);
        const sets: string[] = [];
        const params: unknown[] = [];
        for (const [k, v] of Object.entries(fields)) {
          if (!allowed.has(k)) continue;
          sets.push(`${k} = ?`);
          params.push(v);
        }
        if (sets.length === 0) return;
        params.push(self.gameId, target);
        await self.db.prepare(`UPDATE smltown_plays SET ${sets.join(', ')} WHERE gameId = ? AND id = ?`).bind(...params).run();
        if ('card' in fields) await self.updateUsers(target, 'card');
      },
      async setPlayers(assignments: string[], wheres?: string[]) {
        const sql = `UPDATE smltown_plays SET ${assignments.join(', ')} WHERE gameId = ? ${wheres?.length ? 'AND ' + wheres.join(' AND ') : ''}`;
        await self.db.prepare(sql).bind(self.gameId).run();
      },
      async addPlayerRulesJS(rules: string, targetId?: number | true) {
        if (targetId === true) {
          await self.db.prepare("UPDATE smltown_plays SET rulesJS = COALESCE(rulesJS, '') || ';' || ? WHERE gameId = ?").bind(rules, self.gameId).run();
          await self.updateUsers(null, 'rulesJS');
        } else {
          const target = targetId ?? pid;
          await self.db.prepare("UPDATE smltown_plays SET rulesJS = COALESCE(rulesJS, '') || ';' || ? WHERE gameId = ? AND id = ?").bind(rules, self.gameId, target).run();
          await self.updateUsers(target, 'rulesJS');
        }
      },
      async addPlayerRulesPHP(rules: string, targetId?: number) {
        await self.db.prepare('UPDATE smltown_plays SET rulesPHP = ? WHERE gameId = ? AND id = ?').bind(rules, self.gameId, targetId ?? pid).run();
      },
      async kill(targetId: number) {
        await self.db.prepare('UPDATE smltown_plays SET status = 0 WHERE status < 2 AND id = ? AND gameId = ?').bind(targetId, self.gameId).run();
      },
      async endGame() {
        await self.updatePlayers(null, ['status', 'card']);
        await self.db.prepare('UPDATE smltown_games SET status = 5 WHERE id = ?').bind(self.gameId).run();
        await self.updateGame();
        await self.updateUsers(null, 'rulesJS');
      },
      async setMessage(message: string, targetId?: number) {
        await self.saveMessage(message, targetId ?? null);
      },
      async response(type: string, obj: Record<string, unknown> = {}) {
        await self.sendResponse({ ...obj, type }, pid);
      },
    };
  }

  async checkMessages(): Promise<boolean> {
    const r = await this.db.prepare("SELECT count(*) AS count FROM smltown_plays WHERE message <> '' AND gameId = ?").bind(this.gameId).first<{ count: number }>();
    return Number(r?.count ?? 0) === 0;
  }

  async playersAlive(): Promise<number> {
    const r = await this.db.prepare('SELECT count(*) AS count FROM smltown_plays WHERE gameId = ? AND status > 0 AND admin != -1').bind(this.gameId).first<{ count: number }>();
    return Number(r?.count ?? 0);
  }

  async getDying() {
    return (await this.db.prepare('SELECT id, sel, CASE WHEN status = 0 THEN card ELSE NULL END AS card FROM smltown_plays WHERE gameId = ?').bind(this.gameId).all()).results ?? [];
  }

  async getActiveCard() {
    if (!this.playId) return null;
    const row = await this.db
      .prepare(
        `SELECT card FROM smltown_plays
         WHERE id = ? AND status > -1
           AND card = (SELECT night FROM smltown_games WHERE id = ?)
           AND 0 = (SELECT count(*) FROM smltown_plays WHERE message > '' AND id != ? AND gameId = ?)`
      )
      .bind(this.playId, this.gameId, this.playId, this.gameId)
      .first<{ card: string }>();
    return row?.card ? row.card : null;
  }

  async getTurn() {
    const r = await this.db.prepare('SELECT status FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ status: number }>();
    return Number(r?.status ?? 0);
  }

  async setNextTurn(ini: number | null = null) {
    if (!(await this.checkMessages())) return;
    const status = await this.getTurn();
    await this.runTurn(TURNS[status], ini);
  }

  async setNextStatus(ini: number | null = null) {
    let status = (await this.getTurn()) + 1;
    if (status === TURNS.length) status = 1;
    else if (status > TURNS.length) return;
    await this.db.prepare('UPDATE smltown_games SET status = ?, night = NULL WHERE id = ?').bind(status, this.gameId).run();
    await this.updateGame(null, ['status', 'night']);
    if (await this.checkMessages()) await this.runTurn(TURNS[status], ini);
  }

  async runTurn(name: string, ini: number | null = null) {
    if (name === 'night') {
      let eff = ini;
      if (eff === null) {
        const g = await this.db.prepare('SELECT night FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ night: string }>();
        if (!g?.night) eff = -1;
        else if (!Number.isNaN(Number(g.night))) eff = Number(g.night);
        else eff = MAFIA_WEREWOLF_CARDS[g.night]?.initiative ?? -1;
      }
      const cards = (await this.db.prepare("SELECT DISTINCT card FROM smltown_plays WHERE gameId = ? AND status > -1 AND card > '' AND card IS NOT NULL").bind(this.gameId).all()).results ?? [];
      let lowest = 100;
      let next: string | null = null;
      for (const c of cards) {
        const def = MAFIA_WEREWOLF_CARDS[String(c.card)];
        if (!def || def.initiative === undefined) continue;
        if (def.initiative > eff && def.initiative < lowest) {
          lowest = def.initiative;
          next = def.key;
        }
      }
      if (!next) {
        if (eff < -1) {
          await this.db.prepare('UPDATE smltown_games SET status = 0 WHERE id = ?').bind(this.gameId).run();
          await this.updateGame(null, 'status');
          return;
        }
        await this.db.prepare("UPDATE smltown_games SET status = 2, night = 'preDay' WHERE id = ?").bind(this.gameId).run();
        await this.updateGame(null, ['night', 'status']);
        await this.saveMessage(`kills:${JSON.stringify(await this.getDying())}`);
        await this.updatePlayers(null, 'status');
      } else {
        await this.db.prepare('UPDATE smltown_games SET night = ? WHERE id = ?').bind(next, this.gameId).run();
        await this.updateGame(null, 'status');
        const plays = (await this.db.prepare('SELECT id FROM smltown_plays WHERE card = ? AND status > -1 AND gameId = ?').bind(next, this.gameId).all()).results ?? [];
        const def = MAFIA_WEREWOLF_CARDS[next];
        if (!plays.length || !def) { await this.setNextStatus(); return; }
        for (const p of plays) {
          const pid = Number(p.id);
          if (def.nightBefore) {
            const res = await def.nightBefore(this.buildCardCtx(def, pid));
            if (res !== false) await this.setNextTurn(def.initiative ?? null);
          }
          if (def.nightSelect) {
            await this.updatePlayers(pid, ['card']);
            await this.updateGame(pid, ['status', 'night']);
          }
        }
      }
    } else if (name === 'preDay' || name === 'postDay') {
      const PRIORITY: Record<string, number> = {
        werewolf_classic_hunter: 0,
        werewolf_classic_cupid: 1,
        werewolf_classic_werewolf: 2,
      };
      const plays = ((await this.db.prepare('SELECT id, card FROM smltown_plays WHERE gameId = ?').bind(this.gameId).all()).results ?? [])
        .sort((a, b) => (PRIORITY[String(a.card ?? '')] ?? 3) - (PRIORITY[String(b.card ?? '')] ?? 3));
      for (const p of plays) {
        const def = p.card ? MAFIA_WEREWOLF_CARDS[String(p.card)] : undefined;
        if (!def?.statusGameChange) continue;
        const override = await def.statusGameChange(this.buildCardCtx(def, Number(p.id)));
        if (override !== undefined && override !== null) {
          if (typeof override !== 'number' && override !== false) {
            await this.db.prepare('UPDATE smltown_games SET night = ? WHERE id = ?').bind(def.key, this.gameId).run();
            const allPlays = (await this.db.prepare('SELECT id, status, card FROM smltown_plays WHERE gameId = ?').bind(this.gameId).all()).results ?? [];
            for (const ap of allPlays) {
              const apId = Number(ap.id);
              if (ap.card === def.key && Number(ap.status) > -1) {
                await this.updateGame(apId, 'night');
                await this.saveMessage(`statusGameChange:${override}`, apId);
              } else {
                await this.sendResponse({ type: 'notify', data: 'somethingHappend' }, apId);
              }
            }
          }
          return;
        }
      }
      await this.db.prepare("UPDATE smltown_plays SET message = '' WHERE message IS NULL AND status > -1 AND gameId = ?").bind(this.gameId).run();
      await this.db.prepare('UPDATE smltown_plays SET sel = NULL, status = CASE status WHEN 0 THEN -1 WHEN 2 THEN 1 ELSE status END WHERE gameId = ?').bind(this.gameId).run();
      await this.updatePlayers();
      await this.setNextStatus(-1);
    } else if (name === 'day') {
      const g = await this.db.prepare('SELECT time, dayTime FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ time: number; dayTime: number }>();
      if (Number(g?.time ?? 0) > 0) return;
      const alive = await this.playersAlive();
      if (alive < 2) {
        await this.db.prepare("UPDATE smltown_games SET night = 'end', status = 5 WHERE id = ?").bind(this.gameId).run();
        await this.db.prepare('UPDATE smltown_plays SET sel = NULL WHERE gameId = ?').bind(this.gameId).run();
        await this.updatePlayers(null, ['status', 'card', 'sel']);
        await this.updateGame(null, 'status');
        return;
      }
      if (alive === 2) {
        await this.saveMessage('alive2');
        await this.db.prepare('UPDATE smltown_games SET night = NULL WHERE id = ?').bind(this.gameId).run();
        return;
      }
      const now = Math.round(Date.now() / 1000);
      const newTime = now + alive * (Number(g?.dayTime) || 60);
      await this.db.prepare('UPDATE smltown_games SET night = NULL, timeStart = ?, time = ? WHERE id = ?').bind(now, newTime, this.gameId).run();
      await this.updateGame(null, ['timeStart', 'time']);
    }
  }

  async townVotations() {
    const now = Date.now() / 1000;
    const upd = await this.db.prepare('UPDATE smltown_games SET timeStart = NULL, time = NULL, night = NULL WHERE id = ? AND (time < ? OR time = 0)').bind(this.gameId, now).run();
    if ((upd.meta.changes ?? 0) === 0) return;
    const players = (await this.db.prepare('SELECT sel FROM smltown_plays WHERE gameId = ? AND status > 0 AND admin != -2').bind(this.gameId).all()).results ?? [];
    const deadId = votations(players);
    if (deadId !== null) await this.db.prepare('UPDATE smltown_plays SET status = 0 WHERE status < 2 AND id = ? AND gameId = ?').bind(deadId, this.gameId).run();
    await this.updateGame(null, ['timeStart', 'time', 'night']);
    await this.saveMessage(`votations:${JSON.stringify(await this.getDying())}`);
  }

  async isAdmin(): Promise<boolean> {
    if (!this.playId) return false;
    const r = await this.db
      .prepare('SELECT admin FROM smltown_plays WHERE id = ? AND gameId = ?')
      .bind(this.playId, this.gameId)
      .first<{ admin: number }>();
    return Number(r?.admin ?? 0) === 1;
  }

  async dealCards(): Promise<boolean> {
    await this.db.prepare('DELETE FROM smltown_plays WHERE gameId = ? AND admin = -2').bind(this.gameId).run();
    await this.db.prepare("UPDATE smltown_plays SET status = 1, sel = NULL, rulesJS = '', rulesPHP = '', reply = '', message = NULL WHERE gameId = ? AND admin != -1").bind(this.gameId).run();
    await this.db.prepare('UPDATE smltown_games SET status = 0, night = NULL, timeStart = NULL, time = NULL WHERE id = ?').bind(this.gameId).run();
    const players = (await this.db.prepare('SELECT id FROM smltown_plays WHERE admin != -1 AND gameId = ?').bind(this.gameId).all()).results ?? [];
    const g = await this.db.prepare('SELECT cards FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ cards: string }>();
    if (!g?.cards) {
      this.output.push("SMLTOWN.Message.flash('_noCardsSelected')");
      return false;
    }
    const parsed = JSON.parse(g.cards) as Record<string, number>;
    const playingCards: Record<string, number> = { werewolf_classic_werewolf: 0, ...parsed };
    const minCards: string[] = [];
    const maxCards: string[] = [];
    for (const [k, raw] of Object.entries(playingCards)) {
      const def = MAFIA_WEREWOLF_CARDS[k];
      if (!def) continue;
      const n = Number(raw);
      const min = n > 0 ? n : typeof def.min === 'function' ? def.min(players.length) : (def.min ?? 0);
      const max = n > 0 ? n : def.max !== undefined ? (typeof def.max === 'function' ? def.max(players.length) : def.max) : min;
      for (let i = 0; i < min; i++) minCards.push(k);
      for (let i = 0; i < Math.max(0, max - min); i++) maxCards.push(k);
    }
    const shuffle = <T,>(a: T[]) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const idxs = shuffle(players.map((_, i) => i));
    const assigned = new Array<string>(players.length).fill('_villager');
    let pos = 0;
    for (const c of minCards) if (pos < idxs.length) assigned[idxs[pos++]] = c;
    for (const c of shuffle(maxCards)) if (pos < idxs.length && randomInt(2) === 1) assigned[idxs[pos++]] = c;
    for (let i = 0; i < players.length; i++) {
      await this.db.prepare('UPDATE smltown_plays SET card = ? WHERE id = ? AND gameId = ?').bind(assigned[i], players[i].id, this.gameId).run();
    }
    return true;
  }

  async dispatch(action: string): Promise<string> {
    if (!this.validGame && action !== 'addUserInGame') return this.output.join('');
    // Verify playId ownership for actions scoped to an existing participant
    if (this.playId !== undefined && action !== 'addUserInGame' && action !== 'observeGame') {
      const ownRow = this.userId
        ? await this.db.prepare('SELECT id FROM smltown_plays WHERE id = ? AND gameId = ? AND userId = ?').bind(this.playId, this.gameId, this.userId).first<{ id: number }>()
        : await this.db.prepare('SELECT id FROM smltown_plays WHERE id = ? AND gameId = ?').bind(this.playId, this.gameId).first<{ id: number }>();
      if (!ownRow) this.playId = undefined;
    }
    // Only real gameplay/config actions refresh lastConnection (entering, leaving, observing or polling do not).
    if (ACTIVITY_ACTIONS.has(action)) {
      await this.touchGame();
    }

    switch (action) {
      case 'observeGame': {
        const g = await this.db
          .prepare('SELECT password, (SELECT id FROM smltown_plays WHERE userId = ? AND gameId = ?) AS playId FROM smltown_games WHERE id = ?')
          .bind(this.userId ?? '', this.gameId, this.gameId)
          .first<{ password: string | null; playId: number | null }>();
        if (!g) break;
        if (g.password !== null && g.password !== undefined) {
          if (this.requestValue.password === undefined || this.requestValue.password === null) {
            this.output.push('SMLTOWN.Game.askPassword();');
            break;
          }
          if (String(g.password) !== String(this.requestValue.password)) {
            this.output.push("SMLTOWN.Game.askPassword('wrong password');");
            break;
          }
        }
        const existingPlayId = g.playId !== null && g.playId !== undefined ? Number(g.playId) : null;
        if (existingPlayId !== null) this.playId = existingPlayId;
        const gameInfo = await this.getGameInfo(existingPlayId);
        if (existingPlayId === null && gameInfo && typeof gameInfo === 'object') {
          delete (gameInfo as Record<string, unknown>).password;
        }
        const payload: Record<string, unknown> = {
          type: 'update',
          gameId: this.gameId,
          cards: await this.getRules(existingPlayId),
          players: await this.getInfoPlayers(null, existingPlayId),
          game: gameInfo,
        };
        if (existingPlayId !== null) {
          payload.user = await this.getUserInfo(existingPlayId);
        }
        this.output.push(`|${JSON.stringify(payload)}`);
        break;
      }
      case 'addUserInGame': {
        if (this.userId && this.userId !== 'null') {
          const ex = await this.db.prepare('SELECT count(*) AS count FROM smltown_players WHERE id = ?').bind(this.userId).first<{ count: number }>();
          if (Number(ex?.count ?? 0) === 0) await addUser(this.db, { userId: this.userId });
        } else {
          this.userId = (await addUser(this.db, null)).userId;
        }
        const g = await this.db.prepare('SELECT password, (SELECT id FROM smltown_plays WHERE userId = ? AND gameId = ?) AS playId FROM smltown_games WHERE id = ?')
          .bind(this.userId, this.gameId, this.gameId).first<{ password: string | null; playId: number | null }>();
        if (!g) break;
        if (g.password !== null && g.password !== undefined) {
          if (this.requestValue.password === undefined || this.requestValue.password === null) {
            this.output.push('SMLTOWN.Game.askPassword();'); break;
          }
          if (String(g.password) !== String(this.requestValue.password)) {
            this.output.push("SMLTOWN.Game.askPassword('wrong password');"); break;
          }
        }
        await this.db.prepare('UPDATE smltown_players SET gameId = ?, lastConnection = unixepoch() WHERE id = ?').bind(this.gameId, this.userId).run();
        const exists = g.playId !== null && g.playId !== undefined;
        if (exists) this.playId = Number(g.playId);
        else {
          const adminCnt = await this.db.prepare('SELECT count(*) AS count FROM smltown_plays WHERE admin = 1 AND gameId = ?').bind(this.gameId).first<{ count: number }>();
          const adminVal = this.cookies.smltown_spectator ? 9 : Number(adminCnt?.count ?? 0) === 0 ? 1 : -1;
          const ins = await this.db.prepare('INSERT INTO smltown_plays (userId, gameId, admin) VALUES (?, ?, ?)').bind(this.userId, this.gameId, adminVal).run();
          this.playId = Number(ins.meta.last_row_id);
          await this.db.prepare('UPDATE smltown_games SET players = (SELECT count(*) FROM smltown_plays WHERE gameId = ? AND admin > -2) WHERE id = ?').bind(this.gameId, this.gameId).run();
        }
        await this.sendResponse({ type: 'update', cards: await this.getRules(this.playId!) }, this.playId!);
        await this.updateUsers(this.playId!);
        await this.updatePlayers(exists ? this.playId! : null);
        await this.updateGame(this.playId!);
        break;
      }
      case 'getAll':
        if (this.playId) {
          await this.sendResponse({
            type: 'update',
            user: await this.getUserInfo(this.playId),
            players: await this.getInfoPlayers(),
            game: await this.getGameInfo(),
            cards: await this.getRules(),
          }, this.playId);
        }
        break;
      case 'playGame':
        if (this.playId) {
          await this.db.prepare('UPDATE smltown_plays SET admin = 0 WHERE id = ? AND admin < 1 AND 0 = (SELECT status FROM smltown_games WHERE id = ?)').bind(this.playId, this.gameId).run();
          await this.dispatch('resetCards');
        }
        break;
      case 'spectatorMode':
        if (this.playId) {
          const g = await this.db.prepare('SELECT status FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ status: number }>();
          if (!g || g.status === 0 || g.status === 5) {
            await this.db.prepare('UPDATE smltown_plays SET admin = -1 WHERE id = ? AND admin < 1').bind(this.playId).run();
            await this.dispatch('resetCards');
          }
        }
        break;
      case 'resetCards': {
        const upd = await this.db.prepare('UPDATE smltown_plays SET card = NULL WHERE gameId = ? AND (SELECT status FROM smltown_games WHERE id = ?) IN (0, 5)').bind(this.gameId, this.gameId).run();
        await this.updatePlayers(null, 'admin');
        await this.updateUsers(null, 'card');
        await this.updateGame(null, 'status');
        if ((upd.meta.changes ?? 0) > 0) await this.setNotifications('gameRestartForPlayersChange', null, this.playId ?? null);
        break;
      }
      case 'deletePlayer': {
        if (!this.playId) break;
        const targetId = Number(this.requestValue.id);
        const del = await this.db.prepare('DELETE FROM smltown_plays WHERE (1 = (SELECT admin FROM smltown_plays WHERE id = ?) OR id = ?) AND id = ?').bind(this.playId, this.playId, targetId).run();
        if ((del.meta.changes ?? 0) > 0) {
          await this.db.prepare("UPDATE smltown_plays SET card = '', status = NULL WHERE gameId = ?").bind(this.gameId).run();
          await this.updatePlayers(null, 'status');
          await this.updateUsers(null, 'card');
        }
        break;
      }
      case 'setName': {
        if (!this.playId) break;
        const name = String(this.requestValue.name ?? '');
        const dup = await this.db.prepare('SELECT count(*) AS count FROM smltown_players LEFT OUTER JOIN smltown_plays ON smltown_plays.userId = smltown_players.id WHERE name = ? AND smltown_plays.gameId = ?').bind(name, this.gameId).first<{ count: number }>();
        if (Number(dup?.count ?? 0) > 0) {
          await this.sendResponse({ type: 'SMLTOWN.Message.login', log: 'duplicatedName' }, this.playId);
          break;
        }
        await this.db.prepare('UPDATE smltown_players SET name = ? WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)').bind(name, this.playId).run();
        await this.updatePlayer(this.playId, 'name');
        break;
      }
      case 'chat':
      case 'nightChat': {
        const text = String(this.requestValue.text ?? '');
        const name = this.requestValue.name ? String(this.requestValue.name) : null;
        const plays = action === 'chat'
          ? (await this.db.prepare('SELECT id FROM smltown_plays WHERE gameId = ? AND id != ?').bind(this.gameId, this.playId ?? -1).all()).results ?? []
          : (await this.db.prepare('SELECT id FROM smltown_plays WHERE gameId = ? AND id != ? AND card = (SELECT night FROM smltown_games WHERE id = ?) AND card = (SELECT card FROM smltown_plays WHERE id = ?)').bind(this.gameId, this.playId ?? -1, this.gameId, this.playId ?? -1).all()).results ?? [];
        for (const p of plays) await this.sendResponse({ type: 'chat', text, playId: this.playId, name }, Number(p.id), true);
        break;
      }
      case 'startGame': {
        if (!(await this.isAdmin())) break;
        const dealtRow = await this.db
          .prepare("SELECT count(*) AS count FROM smltown_plays WHERE gameId = ? AND admin != -1 AND card IS NOT NULL AND card != ''")
          .bind(this.gameId)
          .first<{ count: number }>();
        if (Number(dealtRow?.count ?? 0) === 0) {
          const ok = await this.dealCards();
          if (!ok) break;
          await this.updateUsers(null, 'card');
        }
        await this.db.prepare('UPDATE smltown_plays SET status = 1 WHERE gameId = ? AND admin != -1 AND status IS NULL').bind(this.gameId).run();
        const cRow = await this.db
          .prepare('SELECT count(*) AS count FROM smltown_plays WHERE gameId = ? AND admin != -1 AND COALESCE(status, 1) > -1')
          .bind(this.gameId)
          .first<{ count: number }>();
        const count = Number(cRow?.count ?? 0);
        if (count < 4) {
          for (let i = count; i < 4; i++) {
            await this.db.prepare("INSERT INTO smltown_plays (gameId, userId, status, card, admin) VALUES (?, ?, 1, '_villager', -2)").bind(this.gameId, await getRandomUserId(this.db)).run();
          }
          await this.saveMessage('_botsAdded <br/> _gameWillStart');
          await this.updatePlayers();
        } else {
          await this.saveMessage('gameWillStart');
        }
        await this.db.prepare("UPDATE smltown_games SET status = 1, night = '-100' WHERE id = ?").bind(this.gameId).run();
        await this.updateGame(null, ['status', 'night']);
        await this.db.prepare("UPDATE smltown_plays SET message = '' WHERE message IS NULL AND gameId = ?").bind(this.gameId).run();
        break;
      }
      case 'restartGame': {
        if (!(await this.isAdmin())) break;
        const ok = await this.dealCards();
        if (!ok) break;
        await this.updateUsers(null, 'card');
        await this.updatePlayers(null, ['status', 'sel']);
        await this.updateGame(null, ['status', 'night', 'timeStart', 'time']);
        break;
      }
      case 'endTurn':
        if (await this.isAdmin()) {
          const rule = await this.db.prepare('SELECT COALESCE(endTurn, 1) AS endTurn FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ endTurn: number }>();
          if (Number(rule?.endTurn ?? 1) === 1) {
            await this.db.prepare('UPDATE smltown_games SET time = 0 WHERE id = ?').bind(this.gameId).run();
            await this.townVotations();
          }
        }
        break;
      case 'saveCards': {
        if (!(await this.isAdmin())) break;
        let rawCards: unknown = {};
        if (typeof this.requestValue.cards === 'string') {
          try { rawCards = JSON.parse(this.requestValue.cards || '{}'); } catch { rawCards = {}; }
        } else {
          rawCards = this.requestValue.cards ?? {};
        }
        const safeCards =
          rawCards && typeof rawCards === 'object' && !Array.isArray(rawCards)
            ? { ...(rawCards as Record<string, unknown>), werewolf_classic_werewolf: Number((rawCards as Record<string, unknown>).werewolf_classic_werewolf ?? 0) }
            : { werewolf_classic_werewolf: 0 };
        await this.db.prepare('UPDATE smltown_games SET cards = ? WHERE id = ?').bind(JSON.stringify(safeCards), this.gameId).run();
        await this.updateGame(null, 'cards');
        break;
      }
      case 'setPublicGameRule': {
        if (!(await this.isAdmin())) break;
        const v = Number(this.requestValue.value) ? 1 : 0;
        await this.db.prepare('UPDATE smltown_games SET public = ? WHERE id = ?').bind(v, this.gameId).run();
        await this.updateGame(null, 'public');
        await this.setFlash(v === 1 ? '_gamePublic' : '_gameNotPublic');
        break;
      }
      case 'setOpenVoting': {
        if (!(await this.isAdmin())) break;
        const v = Number(this.requestValue.value) ? 1 : 0;
        await this.db.prepare('UPDATE smltown_games SET openVoting = ? WHERE id = ?').bind(v, this.gameId).run();
        await this.updateGame(null, 'openVoting');
        await this.setFlash(v === 1 ? '_openVotingEnabled' : '_openVotingDisabled');
        break;
      }
      case 'setEndTurnRule': {
        if (!(await this.isAdmin())) break;
        const v = Number(this.requestValue.value) ? 1 : 0;
        await this.db.prepare('UPDATE smltown_games SET endTurn = ? WHERE id = ?').bind(v, this.gameId).run();
        await this.updateGame(null, 'endTurn');
        await this.setFlash(v === 1 ? '_adminEndTurnEnabled' : '_adminEndTurnDisabled');
        break;
      }
      case 'setDayTime': {
        if (!(await this.isAdmin())) break;
        const raw = this.requestValue.time;
        const parsedDt = raw === 'NULL' || raw === null || raw === undefined || raw === '' ? null : Number.parseInt(String(raw), 10);
        const dt = parsedDt !== null && Number.isFinite(parsedDt) ? Math.min(300, Math.max(10, parsedDt)) : null;
        await this.db.prepare('UPDATE smltown_games SET dayTime = ? WHERE id = ?').bind(dt, this.gameId).run();
        await this.updateGame(null, 'dayTime');
        await this.setFlash('_updatedDayTime');
        break;
      }
      case 'setPassword': {
        if (!(await this.isAdmin())) break;
        const pw = this.requestValue.password ? String(this.requestValue.password) : null;
        await this.db.prepare('UPDATE smltown_games SET password = ? WHERE id = ?').bind(pw, this.gameId).run();
        await this.updateGame(null, 'password');
        await this.setFlash(!pw ? '_passwordRemoved' : '_passwordUpdated');
        break;
      }
      case 'messageReceived': {
        if (!this.playId) break;
        const upd = await this.db.prepare("UPDATE smltown_plays SET message = NULL WHERE message <> '' AND id = ?").bind(this.playId).run();
        if ((upd.meta.changes ?? 0) === 0) break;
        await this.updatePlayer(this.playId, 'message');
        if (!(await this.checkMessages())) break;
        if ((await this.getTurn()) === TURNS.length) break;
        if (Number(this.requestValue.stop ?? 0) === 0) {
          const g = await this.db.prepare('SELECT night FROM smltown_games WHERE id = ?').bind(this.gameId).first<{ night: string | null }>();
          if (g?.night) await this.setNextTurn();
          else await this.setNextStatus();
        }
        break;
      }
      case 'selectPlayer':
      case 'unSelectPlayer': {
        if (!this.playId) break;
        const gStatus = await this.getTurn();
        if (gStatus !== 3) break;
        const voter = await this.db.prepare('SELECT status, admin FROM smltown_plays WHERE id = ? AND gameId = ?').bind(this.playId, this.gameId).first<{ status: number; admin: number }>();
        if (!voter || Number(voter.status) <= 0 || Number(voter.admin) === -1 || Number(voter.admin) === 9) break;
        if (action === 'selectPlayer') {
          const targetId = Number(this.requestValue.id);
          if (!Number.isFinite(targetId)) break;
          const target = await this.db.prepare('SELECT status, admin FROM smltown_plays WHERE id = ? AND gameId = ?').bind(targetId, this.gameId).first<{ status: number; admin: number }>();
          if (!target || Number(target.status) <= 0 || Number(target.admin) === -1 || Number(target.admin) === 9) break;
          await this.db.prepare('UPDATE smltown_plays SET sel = ?, message = NULL WHERE id = ? AND gameId = ?').bind(targetId, this.playId, this.gameId).run();
        } else {
          await this.db.prepare("UPDATE smltown_plays SET sel = NULL, message = '' WHERE id = ? AND gameId = ?").bind(this.playId, this.gameId).run();
        }
        const now = Date.now() / 1000;
        const pending = (await this.db.prepare('SELECT openVoting FROM smltown_plays LEFT OUTER JOIN smltown_games ON smltown_plays.gameId = smltown_games.id WHERE smltown_plays.gameId = ? AND ((smltown_plays.status > 0 AND sel IS NULL AND smltown_plays.admin != -2) OR smltown_games.time > ?)').bind(this.gameId, now).all()).results ?? [];
        if (pending.length === 0) await this.townVotations();
        else if (Number(pending[0].openVoting) === 1) await this.updatePlayers(null, 'sel');
        else {
          const pr = await this.db.prepare("SELECT id, CASE WHEN sel IS NULL AND status > -1 THEN '1' END AS message FROM smltown_plays WHERE id = ?").bind(this.playId).first();
          if (pr) await this.sendResponse({ type: 'update', player: pr });
        }
        break;
      }
      case 'nightExtra': {
        const cardKey = await this.getActiveCard();
        const def = cardKey ? MAFIA_WEREWOLF_CARDS[cardKey] : undefined;
        if (def?.extra && this.playId) await this.sendResponse({ type: 'extra', data: await def.extra(this.buildCardCtx(def)) }, this.playId);
        break;
      }
      case 'nightSelect': {
        const cardKey = await this.getActiveCard();
        const def = cardKey ? MAFIA_WEREWOLF_CARDS[cardKey] : undefined;
        if (!def?.nightSelect) { this.output.push('bad select card request'); break; }
        const data = await def.nightSelect(this.buildCardCtx(def));
        if (data === false) {
          const ps = (await this.db.prepare('SELECT id FROM smltown_plays WHERE gameId = ? AND card = ? AND status > -1').bind(this.gameId, cardKey).all()).results ?? [];
          for (const p of ps) await this.updatePlayers(Number(p.id), 'sel');
          break;
        }
        await this.db.prepare('UPDATE smltown_plays SET sel = NULL WHERE gameId = ?').bind(this.gameId).run();
        if (typeof data === 'string' && data.length > 0) {
          const ps = (await this.db.prepare('SELECT id FROM smltown_plays WHERE gameId = ? AND card = ? AND status > -1').bind(this.gameId, cardKey).all()).results ?? [];
          for (const p of ps) await this.saveMessage(data, Number(p.id));
          break;
        }
        await this.setNextTurn(def.initiative ?? null);
        break;
      }
      case 'nightUnselect': {
        const cardKey = await this.getActiveCard();
        const def = cardKey ? MAFIA_WEREWOLF_CARDS[cardKey] : undefined;
        if (def?.nightUnselect && this.playId) {
          const data = await def.nightUnselect(this.buildCardCtx(def));
          if (data) await this.sendResponse({ type: 'night', data }, this.playId);
        }
        break;
      }
      case 'openVotingEnd':
        await this.townVotations();
        break;
      case 'dayEnd': {
        const r = await this.db.prepare('SELECT count(*) AS count FROM smltown_games WHERE time = 0 AND id = ?').bind(this.gameId).first<{ count: number }>();
        if (Number(r?.count ?? 0) > 0 && this.playId) {
          const pr = await this.db.prepare("SELECT id, CASE WHEN sel IS NULL AND status > -1 THEN '1' END AS message FROM smltown_plays WHERE id = ?").bind(this.playId).first();
          if (pr) await this.sendResponse({ type: 'update', player: pr });
        }
        break;
      }
      case 'exitGame':
        if (this.userId) {
          await this.db.prepare('DELETE FROM smltown_plays WHERE gameId = ? AND userId = ?').bind(Number(this.requestValue.gameId ?? this.gameId), this.userId).run();
          await this.updatePlayers();
        }
        break;
      case 'becomeAdmin':
        if (this.playId) {
          await this.db.prepare('UPDATE smltown_plays SET admin = CASE WHEN admin = 1 THEN 0 WHEN id = ? THEN 1 END WHERE gameId = ?').bind(this.playId, this.gameId).run();
          await this.setFlash('_adminRole', this.playId);
        }
        break;
      case 'setSocialStauts':
        if (this.playId) await this.db.prepare("UPDATE smltown_plays SET social = 'feeded' WHERE id = ?").bind(this.playId).run();
        break;
      case 'addFriend':
        if (this.userId && this.requestValue.socialId) {
          await this.db.prepare("UPDATE smltown_players SET friends = CASE WHEN friends IS NULL OR friends = '' THEN ? ELSE friends || ',' || ? END WHERE id = ?")
            .bind(String(this.requestValue.socialId), String(this.requestValue.socialId), this.userId).run();
        }
        break;
      case 'checkTranslation':
      case 'setPlayerNotifications':
      case 'setPicture':
        break;
      default:
        this.output.push(`error: unknown action ${action}`);
    }
    return this.output.join('');
  }
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;
  const cookies = parseCookies(request.headers.get('Cookie'));
  const CORS_HEADERS = buildCorsHeaders(request);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // Clean JSON settings endpoint
  if (pathname === '/api/settings') {
    const gamesRow = await env.DB.prepare('SELECT count(*) AS count FROM smltown_games WHERE lastConnection > unixepoch() - 300').first<{ count: number }>();
    const playersRow = await env.DB.prepare('SELECT count(*) AS count FROM smltown_players WHERE gameId IN (SELECT id FROM smltown_games WHERE lastConnection > unixepoch() - 300)').first<{ count: number }>();
    const origin = `${url.origin}/`;
    return new Response(
      JSON.stringify({
        debug: 0,
        websocket_server: 0,
        websocket_autoload: 0,
        local_servers: 0,
        smalltownURL: origin,
        staticsURL: origin,
        activeGames: Number(gamesRow?.count ?? 0),
        activePlayers: Number(playersRow?.count ?? 0),
      }),
      { headers: { 'Content-Type': 'application/json; charset=UTF-8', ...CORS_HEADERS } }
    );
  }

  // Clean JSON card catalog endpoint (no legacy HTML/JS fragments)
  if (pathname === '/api/cards') {
    const reqLang = url.searchParams.get('lang') === 'es' ? 'es' : 'en';
    const playerCount = Math.max(0, Number.parseInt(url.searchParams.get('players') ?? '4', 10) || 4);
    const IMAGE_MAP: Record<string, string> = {
      _villager: '/games/mafia-werewolf/cards/card_villager.jpg',
      werewolf_classic_werewolf: '/games/mafia-werewolf/cards/card_werewolf.jpg',
      werewolf_classic_seer: '/games/mafia-werewolf/cards/card_seer.jpg',
      werewolf_classic_witch: '/games/mafia-werewolf/cards/card_witch.jpg',
      werewolf_classic_angel: '/games/mafia-werewolf/cards/card_angel.jpg',
      werewolf_classic_cupid: '/games/mafia-werewolf/cards/card_cupid.jpg',
      werewolf_classic_hunter: '/games/mafia-werewolf/cards/card_hunter.jpg',
      werewolf_other_girl: '/games/mafia-werewolf/cards/card_girl.jpg',
    };
    const MODE_MAP: Record<string, string> = {
      _villager: 'none',
      werewolf_classic_werewolf: 'werewolf',
      werewolf_classic_seer: 'seer',
      werewolf_classic_witch: 'witch',
      werewolf_classic_angel: 'protect',
      werewolf_classic_cupid: 'cupid',
      werewolf_classic_hunter: 'hunter',
      werewolf_other_girl: 'none',
    };
    const cards = Object.values(MAFIA_WEREWOLF_CARDS).map((def) => {
      const min = typeof def.min === 'function' ? def.min(playerCount) : (def.min ?? 0);
      const max = def.max !== undefined ? Math.max(min, typeof def.max === 'function' ? def.max(playerCount) : def.max) : null;
      return {
        key: def.key,
        initiative: def.initiative ?? null,
        min,
        max,
        mode: MODE_MAP[def.key] ?? 'none',
        image: IMAGE_MAP[def.key] ?? '/games/mafia-werewolf/cards/card_villager.jpg',
        text: def.text[reqLang] ?? def.text.en ?? { name: def.key, rules: '' },
      };
    });
    return new Response(JSON.stringify({ gameType: 'mafia-werewolf', lang: reqLang, cards }), {
      headers: { 'Content-Type': 'application/json; charset=UTF-8', ...CORS_HEADERS },
    });
  }

  // settings.php
  if (pathname === '/settings.php') {
    const gamesRow = await env.DB.prepare('SELECT count(*) AS count FROM smltown_games WHERE lastConnection > unixepoch() - 300').first<{ count: number }>();
    const playersRow = await env.DB.prepare('SELECT count(*) AS count FROM smltown_players WHERE gameId IN (SELECT id FROM smltown_games WHERE lastConnection > unixepoch() - 300)').first<{ count: number }>();
    const origin = `${url.origin}/`;
    return textResponse(JSON.stringify({
      debug: 0,
      websocket_server: 0,
      websocket_autoload: 0,
      local_servers: 0,
      smalltownURL: origin,
      staticsURL: origin,
      activeGames: String(gamesRow?.count ?? 0),
      activePlayers: String(playersRow?.count ?? 0),
    }), CORS_HEADERS);
  }

  // simple_ajax.php / ajax.php
  if (pathname === '/simple_ajax.php' || pathname === '/ajax.php') {
    const raw = await request.text();
    let obj: Record<string, unknown> | null = null;
    try { obj = raw.trim() ? JSON.parse(raw) : null; } catch { obj = null; }
    if (!obj || typeof obj.action !== 'string') {
      return textResponse('error request data.', CORS_HEADERS);
    }
    if (!obj.userId && cookies.smltown_userId) obj.userId = cookies.smltown_userId;

    if (obj.action === 'addUser') {
      const { userId, userJson } = await addUser(env.DB, obj);
      return textResponse(userJson ? JSON.stringify(userJson) : 'user error', CORS_HEADERS, {
        'Set-Cookie': `smltown_userId=${encodeURIComponent(userId)}; Path=/; Max-Age=31536000; SameSite=Lax`,
      });
    }
    if (obj.action === 'getGamesInfo') {
      const res = await getGamesInfo(env.DB, obj);
      return textResponse(typeof res === 'string' ? res : JSON.stringify(res), CORS_HEADERS);
    }
    if (obj.action === 'createGame') {
      return textResponse(String(await createGame(env.DB, obj)), CORS_HEADERS);
    }
    if (obj.action === 'removeGame') {
      await removeGame(env.DB, obj);
      return textResponse('', CORS_HEADERS);
    }
    return textResponse('error: invalid action', CORS_HEADERS);
  }

  // smltown_ajax.php
  if (pathname === '/smltown_ajax.php') {
    const raw = await request.text();
    if (!raw.trim()) {
      const gid = Number.parseInt(url.searchParams.get('id') ?? '0', 10) || 0;
      const userId = url.searchParams.get('userId') || cookies.smltown_userId;
      if (!gid) return textResponse(";SMLTOWN.Load.showPage('gameList', '!isset id');", CORS_HEADERS);
      if (!userId) return textResponse(";SMLTOWN.Load.reloadGame();", CORS_HEADERS);
      const [pRes, uRes] = await env.DB.batch([
        env.DB.prepare("UPDATE smltown_plays SET reply = '' WHERE userId = ? AND gameId = ? AND COALESCE(reply, '') != '' RETURNING reply").bind(userId, gid),
        env.DB.prepare("UPDATE smltown_players SET reply = '' WHERE id = ? AND COALESCE(reply, '') != '' RETURNING reply").bind(userId),
      ]);
      const r1 = (pRes.results?.[0] as { reply?: string } | undefined)?.reply ?? '';
      const r2 = (uRes.results?.[0] as { reply?: string } | undefined)?.reply ?? '';
      if (!r1 && !r2) return textResponse('', CORS_HEADERS);
      return textResponse(`${r1}|${r2}`, CORS_HEADERS);
    }
    let obj: Record<string, unknown> | null = null;
    try { obj = JSON.parse(raw); } catch { obj = null; }
    if (!obj || typeof obj.action !== 'string') return textResponse('error request data.', CORS_HEADERS);
    if (!obj.userId && cookies.smltown_userId) obj.userId = cookies.smltown_userId;
    const session = await D1GameSession.create(env.DB, obj, cookies);
    return textResponse(await session.dispatch(obj.action), CORS_HEADERS);
  }

  // php/social.php
  if (pathname === '/php/social.php') {
    const raw = await request.text();
    let obj: Record<string, unknown> | null = null;
    try { obj = JSON.parse(raw); } catch { obj = null; }
    if (!obj || obj.action !== 'findFriends') return textResponse('error: invalid action', CORS_HEADERS);
    const list = typeof obj.friends === 'string' ? JSON.parse(obj.friends) : Array.isArray(obj.friends) ? obj.friends : [];
    if (!Array.isArray(list) || list.length === 0) return textResponse('[]', CORS_HEADERS);
    const ph = list.map(() => '?').join(',');
    const res = await env.DB.prepare(`SELECT socialId, name, picture FROM smltown_players WHERE socialId IN (${ph})`).bind(...list).all();
    return textResponse(JSON.stringify(res.results ?? []), CORS_HEADERS);
  }

  // store_error.php & websocket lifecycle stubs
  if (pathname === '/utils/store_error.php') return textResponse('', CORS_HEADERS);
  if (pathname === '/websocketStart.php') return textResponse('-3', CORS_HEADERS);
  if (pathname === '/websocketStop.php') return textResponse('0', CORS_HEADERS);

  // Card HTML/JS fragments
  const cardMatch = pathname.match(/^\/games\/([^/]+)\/cards\/([^/]+)\.php$/);
  if (cardMatch) {
    const def = MAFIA_WEREWOLF_CARDS[cardMatch[2]];
    if (!def) return new Response('', { status: 404 });
    return textResponse(def.clientFragment ?? '', CORS_HEADERS);
  }

  // Block any other .php request
  if (pathname.endsWith('.php')) {
    return new Response('Not found', { status: 404 });
  }

  return context.next();
};
