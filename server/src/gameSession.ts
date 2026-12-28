import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { config } from './config';
import { exec, query } from './db';
import { addUser, createGame, getRandomUserId, votations } from './functions';
import { getCardDefinition, getCardsForGameType } from './cards/registry';
import { updateLangFile } from './updateLang';
import { wsHub } from './wsHub';
import type {
  CardContextLike,
  CardDefinition,
  CardText,
  ExtendedWebSocket,
  ResponseContext,
  RpcPayload,
} from './types';

const ALLOWED_PLAY_COLUMNS = new Set([
  'id',
  'userId',
  'gameId',
  'admin',
  'card',
  'rulesPHP',
  'rulesJS',
  'status',
  'sel',
  'message',
  'social',
  'reply',
  'name',
  'picture',
  'type',
  'socialId',
]);

const ALLOWED_GAME_COLUMNS = new Set([
  'id',
  'name',
  'password',
  'type',
  'status',
  'cards',
  'night',
  'timeStart',
  'time',
  'dayTime',
  'openVoting',
  'endTurn',
  'players',
  'ISO',
  'lastConnection',
  'public',
]);

function safeSelectColumns(
  selects: string | string[] | Record<string, string>,
  allowed: Set<string>
): string {
  if (typeof selects === 'string') {
    if (!allowed.has(selects)) {
      throw new Error(`Disallowed column: ${selects}`);
    }
    return selects;
  }
  if (Array.isArray(selects)) {
    const filtered = selects.filter((c) => allowed.has(c));
    return filtered.length > 0 ? filtered.join(', ') : 'id';
  }
  const parts: string[] = [];
  for (const [key, value] of Object.entries(selects)) {
    if (!allowed.has(key)) continue;
    const escaped = String(value).replace(/'/g, "''");
    parts.push(`CASE WHEN ${key} = '${escaped}' THEN '${escaped}' END AS ${key}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'id';
}

function nullFilter(entry: [string, unknown]): boolean {
  const value = entry[1];
  return value !== null && value !== undefined && value !== false && value !== '';
}

function appendRecord(gameId: number, line: string): void {
  const recordDir = path.join(config.appRoot, 'record');
  try {
    if (!fs.existsSync(recordDir)) {
      fs.mkdirSync(recordDir, { recursive: true });
    }
    fs.appendFileSync(path.join(recordDir, `${gameId}.txt`), `${line}\n`, 'utf8');
  } catch {
    // Ignore record file failures
  }
}

export class GameSession {
  public readonly TURNS = ['start', 'night', 'preDay', 'day', 'postDay'] as const;
  public gameId = 0;
  public playId?: number;
  public userId?: string;
  public requestValue: Record<string, unknown>;
  public socket?: ExtendedWebSocket;
  public cookies: Record<string, string>;
  public session: Record<string, unknown>;
  public isAjax: boolean;
  public output: string[] = [];
  public validGame = true;

  private constructor(
    obj: RpcPayload,
    opts: {
      isAjax: boolean;
      socket?: ExtendedWebSocket;
      cookies?: Record<string, string>;
      session?: Record<string, unknown>;
    }
  ) {
    this.isAjax = opts.isAjax;
    this.socket = opts.socket;
    this.cookies = opts.cookies ?? {};
    this.session = opts.session ?? {};
    this.requestValue = { ...obj };

    if (obj.playId !== undefined && obj.playId !== null && obj.playId !== '') {
      const parsedPlay = Number.parseInt(String(obj.playId), 10);
      if (Number.isFinite(parsedPlay)) this.playId = parsedPlay;
    }
    if (obj.userId !== undefined && obj.userId !== null && obj.userId !== '') {
      this.userId = String(obj.userId);
    }
  }

  static async create(
    obj: RpcPayload,
    opts: {
      isAjax: boolean;
      socket?: ExtendedWebSocket;
      cookies?: Record<string, string>;
      session?: Record<string, unknown>;
    }
  ): Promise<GameSession> {
    const s = new GameSession(obj, opts);
    if (obj.gameId !== undefined && obj.gameId !== null && obj.gameId !== '') {
      const gid = Number.parseInt(String(obj.gameId), 10);
      s.gameId = Number.isFinite(gid) ? gid : 0;
      const rows = await query<RowDataPacket>(
        'SELECT count(*) AS count FROM smltown_games WHERE id = ?',
        [s.gameId]
      );
      const count = Number(rows[0]?.count ?? 0);
      if (count === 0 && s.gameId !== 1) {
        s.output.push(`SMLTOWN.Load.showPage('gameList', '0 == game count');`);
        s.output.push(`not valid game Id: ${s.gameId}`);
        s.validGame = false;
      }
    } else {
      const games = await query<RowDataPacket>('SELECT id FROM smltown_games LIMIT 1');
      if (games.length > 0) {
        s.gameId = Number(games[0].id);
      } else {
        await createGame(null, 1);
        s.gameId = 1;
      }
    }
    return s;
  }

  private get respCtx(): ResponseContext {
    return {
      gameId: this.gameId,
      playId: this.playId,
      TURNS: this.TURNS,
      isAjax: this.isAjax,
      output: this.output,
      onlyAjaxSession: Boolean(this.session.onlyAjax),
    };
  }

  private async sendResponse(
    payload: Record<string, unknown>,
    playId: number | null = null,
    playerReply = false
  ): Promise<void> {
    await wsHub.sendResponse(this.respCtx, payload, playId, playerReply);
  }

  private async sendSocialResponse(
    payload: Record<string, unknown>,
    socialId: string
  ): Promise<void> {
    await wsHub.sendSocialResponse(this.respCtx, payload, socialId);
  }

  private buildCardContext(cardDef: CardDefinition, playId?: number): CardContextLike {
    const self = this;
    const effectivePlayId = playId ?? this.playId ?? 0;

    return {
      gameId: this.gameId,
      playId: effectivePlayId,
      requestValue: this.requestValue,
      getPlayId: () => effectivePlayId,
      async getText(): Promise<CardText> {
        let lang = 'en';
        const rows = await query<RowDataPacket>(
          `SELECT lang FROM smltown_players
           WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)`,
          [effectivePlayId]
        );
        if (rows.length > 0 && rows[0].lang) {
          lang = String(rows[0].lang);
        }
        return cardDef.text[lang] ?? cardDef.text.en ?? Object.values(cardDef.text)[0] ?? { name: cardDef.key, rules: '' };
      },
      async getGame(select: string): Promise<unknown> {
        if (!ALLOWED_GAME_COLUMNS.has(select)) return null;
        const rows = await query<RowDataPacket>(
          `SELECT \`${select}\` FROM smltown_games WHERE id = ?`,
          [self.gameId]
        );
        return rows[0]?.[select];
      },
      async getPlayerName(targetPlayId?: number): Promise<string> {
        const pid = targetPlayId ?? effectivePlayId;
        const rows = await query<RowDataPacket>(
          'SELECT name FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)',
          [pid]
        );
        return rows[0]?.name ? String(rows[0].name) : '';
      },
      async getPlayers(wheres?: Record<string, unknown>, selects?: string | string[]) {
        const cols = selects ? safeSelectColumns(selects, ALLOWED_PLAY_COLUMNS) : 'id, card, status, sel';
        let sql = `SELECT ${cols} FROM smltown_plays WHERE gameId = ?`;
        const params: unknown[] = [self.gameId];
        if (wheres) {
          for (const [key, value] of Object.entries(wheres)) {
            if (key !== 'card' && key !== 'status' && key !== 'sel') {
              throw new Error(`Invalid where key: ${key}`);
            }
            sql += ` AND ${key} = ?`;
            params.push(value);
          }
        }
        const rows = await query<RowDataPacket>(sql, params);
        return rows as unknown as Array<Record<string, unknown>>;
      },
      async getPlayersCard(card: string, like = false, includeDead = false) {
        let sql = 'SELECT * FROM smltown_plays WHERE gameId = ? AND card';
        const params: unknown[] = [self.gameId];
        if (like) {
          sql += ' LIKE ?';
          params.push(`%_${card}`);
        } else {
          sql += ' = ?';
          params.push(card);
        }
        if (!includeDead) {
          sql += ' AND status > 0';
        }
        const rows = await query<RowDataPacket>(sql, params);
        return rows as any;
      },
      async getPlayer(selects?: string | string[], targetPlayId?: number) {
        const pid = targetPlayId ?? effectivePlayId;
        let sql = 'SELECT smltown_plays.id';
        if (Array.isArray(selects)) {
          for (const col of selects) {
            if (ALLOWED_PLAY_COLUMNS.has(col)) sql += `, ${col}`;
          }
        } else if (selects) {
          if (!ALLOWED_PLAY_COLUMNS.has(selects)) return null;
          sql += `, ${selects}`;
        } else {
          sql += ', name, admin, card, rulesJS, rulesPHP, status, sel, message';
        }
        const rows = await query<RowDataPacket>(
          `${sql} FROM smltown_plays
           LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id
           WHERE smltown_plays.id = ?`,
          [pid]
        );
        if (rows.length === 0) return null;
        if (selects && !Array.isArray(selects)) {
          return rows[0][selects];
        }
        return rows[0];
      },
      async setPlayer(fields: Record<string, unknown>, targetPlayId?: number) {
        const pid = targetPlayId ?? effectivePlayId;
        const allowed = new Set(['card', 'status', 'sel', 'rulesJS']);
        const sets: string[] = [];
        const params: unknown[] = [];
        for (const [key, value] of Object.entries(fields)) {
          if (!allowed.has(key)) throw new Error(`Disallowed play update key: ${key}`);
          sets.push(`${key} = ?`);
          params.push(value);
        }
        if (sets.length === 0) return;
        params.push(self.gameId, pid);
        await exec(
          `UPDATE smltown_plays SET ${sets.join(', ')} WHERE gameId = ? AND id = ?`,
          params
        );
        if ('card' in fields) {
          await self.updateUsers(pid, 'card');
        }
      },
      async setPlayers(assignments: string[], wheres?: string[]) {
        let sql = `UPDATE smltown_plays SET ${assignments.join(', ')} WHERE gameId = ?`;
        if (wheres && wheres.length > 0) {
          sql += ` AND ${wheres.join(' AND ')}`;
        }
        await exec(sql, [self.gameId]);
      },
      async addPlayerRulesJS(rules: string, targetPlayId?: number | true) {
        if (targetPlayId === true) {
          await exec(
            "UPDATE smltown_plays SET rulesJS = CONCAT(IFNULL(rulesJS, ''), ';', ?) WHERE gameId = ?",
            [rules, self.gameId]
          );
          await self.updateUsers(null, 'rulesJS');
        } else {
          const pid = targetPlayId ?? effectivePlayId;
          await exec(
            "UPDATE smltown_plays SET rulesJS = CONCAT(IFNULL(rulesJS, ''), ';', ?) WHERE gameId = ? AND id = ?",
            [rules, self.gameId, pid]
          );
          await self.updateUsers(pid, 'rulesJS');
        }
      },
      async addPlayerRulesPHP(rules: string, targetPlayId?: number) {
        const pid = targetPlayId ?? effectivePlayId;
        await exec('UPDATE smltown_plays SET rulesPHP = ? WHERE gameId = ? AND id = ?', [
          rules,
          self.gameId,
          pid,
        ]);
      },
      async kill(targetPlayId: number) {
        appendRecord(self.gameId, `${effectivePlayId} kills ${targetPlayId}`);
        await self.hurtPlayer(targetPlayId);
      },
      async endGame() {
        await self.updatePlayers(null, ['status', 'card']);
        await exec('UPDATE smltown_games SET status = 5 WHERE id = ?', [self.gameId]);
        await self.updateGame();
        await self.updateUsers(null, 'rulesJS');
      },
      async setMessage(message: string, targetPlayId?: number) {
        await self.saveMessage(message, targetPlayId ?? null);
      },
      async response(type: string, obj: Record<string, unknown> = {}) {
        await self.sendResponse({ ...obj, type }, effectivePlayId);
      },
      async setGame(assignments: string[]) {
        await exec(`UPDATE smltown_games SET ${assignments.join(', ')} WHERE id = ?`, [self.gameId]);
      },
    };
  }

  private async getGameType(): Promise<string> {
    const rows = await query<RowDataPacket>('SELECT type FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    return rows[0]?.type ? String(rows[0].type) : 'mafia-werewolf';
  }

  private async getCardDef(name: string): Promise<CardDefinition | undefined> {
    const gameType = await this.getGameType();
    return getCardDefinition(gameType, name);
  }

  // ==================== DISPATCH ====================

  async dispatch(action: string): Promise<string> {
    const allowedMethods = new Set([
      'observeGame',
      'addUserInGame',
      'playGame',
      'deletePlayer',
      'spectatorMode',
      'resetCards',
      'setName',
      'setPicture',
      'becomeAdmin',
      'chat',
      'nightChat',
      'getAll',
      'setPlayerNotifications',
      'nightExtra',
      'openVotingEnd',
      'dayEnd',
      'setSocialStauts',
      'addFriend',
      'checkTranslation',
      'exitGame',
      'startGame',
      'restartGame',
      'endTurn',
      'setPublicGameRule',
      'setDayTime',
      'setOpenVoting',
      'setEndTurnRule',
      'setPassword',
      'saveCards',
      'messageReceived',
      'selectPlayer',
      'unSelectPlayer',
      'nightSelect',
      'nightUnselect',
    ]);

    if (!allowedMethods.has(action)) {
      this.output.push(`error: unknown action ${action}`);
      return this.output.join('');
    }

    if (!this.validGame && action !== 'addUserInGame') {
      return this.output.join('');
    }

    await (this as any)[action]();
    return this.output.join('');
  }

  // ==================== HELPERS ====================

  private getMessageCase(): string {
    return `CASE WHEN (card IS NULL OR (SELECT night FROM smltown_games WHERE id = ${this.gameId}) IS NULL OR card != (SELECT night FROM smltown_games WHERE id = ${this.gameId})) AND message > '' THEN 1 ELSE message END AS message`;
  }

  private async getUserInfo(
    playId: number,
    select?: string | string[] | null
  ): Promise<Record<string, unknown> | undefined> {
    const cols = select
      ? safeSelectColumns(select, ALLOWED_PLAY_COLUMNS)
      : 'smltown_plays.id, userId, card, sel, rulesJS, message';
    const rows = await query<RowDataPacket>(`SELECT ${cols} FROM smltown_plays WHERE id = ?`, [
      playId,
    ]);
    return rows[0] as unknown as Record<string, unknown> | undefined;
  }

  private async getInfoPlayers(
    select?: string | string[] | Record<string, string> | null,
    playId?: number | null
  ): Promise<Array<Record<string, unknown>>> {
    const turns = this.TURNS.length;
    let sql = 'SELECT smltown_plays.id, ';
    if (select) {
      if (select === 'card') {
        sql += 'CASE WHEN status < 0 THEN card END AS card';
      } else if (select === 'message') {
        sql += this.getMessageCase();
      } else {
        sql += safeSelectColumns(select, ALLOWED_PLAY_COLUMNS);
      }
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
    sql += ` FROM smltown_plays
      LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id
      WHERE smltown_plays.gameId = ? AND smltown_plays.admin < 9`;
    const rows = await query<RowDataPacket>(sql, [this.gameId]);
    return rows as unknown as Array<Record<string, unknown>>;
  }

  private async getInfoPlayer(
    select: string | string[] | null,
    playId: number
  ): Promise<Record<string, unknown> | undefined> {
    const turns = this.TURNS.length;
    let sql = 'SELECT smltown_plays.id, ';
    if (select) {
      if (select === 'card') {
        sql += 'CASE WHEN status < 0 THEN card END AS card';
      } else if (select === 'message') {
        sql += this.getMessageCase();
      } else {
        sql += safeSelectColumns(select, ALLOWED_PLAY_COLUMNS);
      }
    } else {
      sql += `name, admin,
        CASE WHEN 1 = (SELECT openVoting FROM smltown_games WHERE id = ${this.gameId}) THEN sel END AS sel,
        CASE WHEN status > -1 AND 'end' <> (SELECT night FROM smltown_games WHERE id = ${this.gameId}) THEN 1 ELSE status END AS status,
        ${this.getMessageCase()},
        CASE WHEN status = -1 OR (SELECT status FROM smltown_games WHERE id = ${this.gameId}) = ${turns}
          OR (card = (SELECT night FROM smltown_games WHERE id = ${this.gameId}) AND smltown_plays.id = ${Number(playId)})
        THEN card ELSE NULL END AS card`;
    }
    sql += ` FROM smltown_plays
      LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id
      WHERE smltown_plays.id = ? AND smltown_plays.gameId = ?`;
    const rows = await query<RowDataPacket>(sql, [playId, this.gameId]);
    return rows[0] as unknown as Record<string, unknown> | undefined;
  }

  private async getGameInfo(
    playId: number | null = null,
    select?: string | string[] | null
  ): Promise<Record<string, unknown> | false> {
    let sql = 'SELECT ';
    if (select) {
      sql += safeSelectColumns(select, ALLOWED_GAME_COLUMNS);
    } else {
      sql += 'id, name, password, type, timeStart, time, public, lastConnection, dayTime, openVoting, endTurn, cards, status';
      if (playId !== null) {
        sql += `, CASE WHEN (SELECT card FROM smltown_plays WHERE id = ${Number(playId)}) = night
          AND 0 = (SELECT count(*) FROM smltown_plays WHERE gameId = ${this.gameId} AND message > '')
          THEN night END AS night`;
      }
    }
    const rows = await query<RowDataPacket>(`${sql} FROM smltown_games WHERE id = ?`, [
      this.gameId,
    ]);
    if (rows.length === 0) return false;
    const game: Record<string, unknown> = { ...rows[0] };
    if (game.time !== null && game.time !== undefined && Number(game.time) !== 0) {
      game.time = Number(game.time) - Date.now() / 1000;
    }
    return Object.fromEntries(Object.entries(game).filter(nullFilter));
  }

  private async getRules(playId: number | null = null): Promise<Record<string, unknown> | false> {
    let lang = 'en';
    if (playId !== null) {
      const rows = await query<RowDataPacket>(
        'SELECT lang FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)',
        [playId]
      );
      if (rows.length > 0 && rows[0].lang) {
        lang = String(rows[0].lang);
      }
    }
    const countRows = await query<RowDataPacket>(
      'SELECT count(*) AS count FROM smltown_plays WHERE gameId = ?',
      [this.gameId]
    );
    const playerCount = Number(countRows[0]?.count ?? 0);
    const gameType = await this.getGameType();
    const cards = getCardsForGameType(gameType);
    const result: Record<string, unknown> = {};

    for (const [cardName, card] of Object.entries(cards)) {
      const min =
        typeof card.min === 'function' ? card.min(playerCount) : (card.min ?? 0);
      const entry: Record<string, unknown> = { min };
      if (card.max !== undefined) {
        let max = typeof card.max === 'function' ? card.max(playerCount) : card.max;
        if (max < min) max = min;
        entry.max = max;
      }
      const trans = card.text[lang] ?? card.text.en ?? Object.values(card.text)[0] ?? { name: cardName, rules: '' };
      entry.lang = trans;
      result[cardName] = entry;
    }

    return result;
  }

  private async updateAll(playId: number): Promise<void> {
    const [user, players, game, cards] = await Promise.all([
      this.getUserInfo(playId),
      this.getInfoPlayers(),
      this.getGameInfo(),
      this.getRules(),
    ]);
    await this.sendResponse({ type: 'update', user, players, game, cards }, playId);
  }

  private async updateUsers(
    playId: number | null = null,
    select: string | string[] | null = null
  ): Promise<void> {
    if (playId === null) {
      const plays = await query<RowDataPacket>(
        'SELECT id FROM smltown_plays WHERE gameId = ?',
        [this.gameId]
      );
      for (const p of plays) {
        const pid = Number(p.id);
        const user = await this.getUserInfo(pid, select);
        await this.sendResponse({ type: 'update', user }, pid);
      }
      return;
    }
    const user = await this.getUserInfo(playId, select);
    await this.sendResponse({ type: 'update', user }, playId);
  }

  private async updatePlayers(
    playId: number | null = null,
    selects: string | string[] | null = null
  ): Promise<void> {
    const players = await this.getInfoPlayers(selects, playId);
    await this.sendResponse({ type: 'update', players }, playId);
  }

  private async updatePlayer(
    playId: number,
    selects: string | string[] | null = null
  ): Promise<void> {
    const player = await this.getInfoPlayer(selects, playId);
    await this.sendResponse({ type: 'update', player });
  }

  private async updateGame(
    playId: number | null = null,
    select: string | string[] | null = null
  ): Promise<void> {
    const game = await this.getGameInfo(playId, select);
    await this.sendResponse({ type: 'update', game }, playId);
  }

  private async updateRules(playId: number | null = null): Promise<void> {
    const cards = await this.getRules(playId);
    await this.sendResponse({ type: 'update', cards }, playId);
  }

  private async getPlaysByWhere(wheres?: Record<string, unknown> | null): Promise<number[]> {
    let sql = 'SELECT id FROM smltown_plays WHERE gameId = ?';
    const params: unknown[] = [this.gameId];
    if (wheres) {
      for (const [k, v] of Object.entries(wheres)) {
        if (ALLOWED_PLAY_COLUMNS.has(k)) {
          sql += ` AND ${k} = ?`;
          params.push(v);
        }
      }
    }
    const rows = await query<RowDataPacket>(sql, params);
    return rows.map((r) => Number(r.id));
  }

  private async setFlash(message: string, wheres: Record<string, unknown> | null = null): Promise<void> {
    const ids = await this.getPlaysByWhere(wheres);
    for (const pid of ids) {
      await this.sendResponse({ type: 'flash', data: message }, pid);
    }
  }

  private async setNotifications(
    message: string,
    wheres: Record<string, unknown> | null = null,
    excludeId: number | null = null
  ): Promise<void> {
    const ids = await this.getPlaysByWhere(wheres);
    for (const pid of ids) {
      if (excludeId !== pid) {
        await this.sendResponse({ type: 'notify', data: message }, pid);
      }
    }
  }

  private async setChat(
    text: string,
    sqlCond: string,
    params: unknown[],
    playId: number | null = null,
    name: string | null = null
  ): Promise<void> {
    const plays = await query<RowDataPacket>(`SELECT id FROM smltown_plays WHERE ${sqlCond}`, params);
    for (const p of plays) {
      const res: Record<string, unknown> = { type: 'chat', text };
      if (playId !== null) {
        res.playId = playId;
        res.name = name;
      }
      await this.sendResponse(res, Number(p.id), true);
    }
  }

  private async saveMessage(
    message: string,
    playId: number | null = null,
    exclude: number | null = null
  ): Promise<void> {
    let sql = 'UPDATE smltown_plays SET message = ? WHERE status > -1 AND admin != -2';
    const params: unknown[] = [message];

    if (playId !== null) {
      sql += ' AND id = ?';
      params.push(playId);
    } else {
      sql += ' AND gameId = ?';
      params.push(this.gameId);
      await this.setNotifications(message, { status: -1 });
    }
    if (exclude !== null) {
      sql += ' AND id != ?';
      params.push(exclude);
    }
    await exec(sql, params);

    if (playId !== null) {
      await this.updateUsers(playId, 'message');
    } else {
      await this.updateUsers(null, 'message');
      await this.updatePlayers(null, 'message');
    }
  }

  private async pendingVotes(): Promise<void> {
    if (!this.playId) return;
    const rows = await query<RowDataPacket>(
      "SELECT id, CASE WHEN sel IS NULL AND status > -1 THEN '1' END AS message FROM smltown_plays WHERE id = ?",
      [this.playId]
    );
    if (rows[0]) {
      await this.sendResponse({ type: 'update', player: rows[0] });
    }
  }

  private async hurtPlayer(playId: number): Promise<void> {
    await exec('UPDATE smltown_plays SET status = 0 WHERE status < 2 AND id = ?', [playId]);
  }

  private async playersAlive(): Promise<number> {
    const rows = await query<RowDataPacket>(
      'SELECT count(*) AS count FROM smltown_plays WHERE gameId = ? AND status > 0 AND admin != -1',
      [this.gameId]
    );
    return Number(rows[0]?.count ?? 0);
  }

  private async checkGameOver(): Promise<boolean> {
    if ((await this.playersAlive()) < 2) {
      await this.endGame();
      return true;
    }
    return false;
  }

  private async endGame(): Promise<void> {
    await exec("UPDATE smltown_games SET night = 'end', status = ? WHERE id = ?", [
      this.TURNS.length,
      this.gameId,
    ]);
    await exec('UPDATE smltown_plays SET sel = NULL WHERE gameId = ?', [this.gameId]);
    await this.updatePlayers(null, ['status', 'card', 'sel']);
    await this.updateGame(null, 'status');
  }

  private async getTurn(): Promise<number> {
    const rows = await query<RowDataPacket>('SELECT status FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    return Number(rows[0]?.status ?? 0);
  }

  private async getInitiative(): Promise<number> {
    const rows = await query<RowDataPacket>('SELECT night FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    const nightTurn = rows[0]?.night;
    if (nightTurn === null || nightTurn === undefined || nightTurn === '') return -1;
    if (!Number.isNaN(Number(nightTurn))) return Number(nightTurn);
    const card = await this.getCardDef(String(nightTurn));
    return card?.initiative ?? -1;
  }

  private async getDiscusTime(now: number): Promise<number> {
    const rows = await query<RowDataPacket>('SELECT dayTime FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    const dayTime = Number(rows[0]?.dayTime) || 60;
    const total = await this.playersAlive();
    return now + total * dayTime;
  }

  private async checkMessages(): Promise<boolean> {
    const rows = await query<RowDataPacket>(
      "SELECT count(*) AS count FROM smltown_plays WHERE message <> '' AND gameId = ?",
      [this.gameId]
    );
    return Number(rows[0]?.count ?? 0) === 0;
  }

  private async getActiveCard(): Promise<{ card: string } | null> {
    if (!this.playId) return null;
    const rows = await query<RowDataPacket>(
      `SELECT card FROM smltown_plays
       WHERE smltown_plays.id = ? AND status > -1
         AND card = (SELECT night FROM smltown_games WHERE id = ?)
         AND 0 = (SELECT count(*) FROM smltown_plays WHERE message > '' AND id != ? AND gameId = ?)`,
      [this.playId, this.gameId, this.playId, this.gameId]
    );
    if (rows.length === 0 || !rows[0].card) return null;
    return { card: String(rows[0].card) };
  }

  private async setGameStatus(status: number): Promise<boolean> {
    const upd = await exec('UPDATE smltown_games SET status = ? WHERE status <> ? AND id = ?', [
      status,
      status,
      this.gameId,
    ]);
    if (upd.affectedRows === 0) return false;
    await this.updateGame(null, 'status');
    return true;
  }

  private async getDying(): Promise<Array<Record<string, unknown>>> {
    const rows = await query<RowDataPacket>(
      `SELECT id, sel, CASE WHEN status = 0 THEN card ELSE NULL END AS card
       FROM smltown_plays WHERE gameId = ?`,
      [this.gameId]
    );
    return rows as unknown as Array<Record<string, unknown>>;
  }

  private async killDying(): Promise<void> {
    const upd = await exec(
      `UPDATE smltown_plays SET sel = NULL,
         status = (CASE status WHEN 0 THEN -1 WHEN 2 THEN 1 ELSE status END)
       WHERE gameId = ?`,
      [this.gameId]
    );
    if (upd.affectedRows > 0) {
      await this.updatePlayers();
    }
  }

  // ==================== MAFIA-WEREWOLF TURNS ====================

  private async runTurnMethod(name: string, initiative: number | null = null): Promise<void> {
    switch (name) {
      case 'night':
        await this.turnNight(initiative);
        break;
      case 'preDay':
        await this.turnPreDay();
        break;
      case 'day':
        await this.turnDay();
        break;
      case 'postDay':
        await this.turnPostDay();
        break;
      default:
        break;
    }
  }

  private async setNextTurn(ini: number | null = null): Promise<void> {
    if (!(await this.checkMessages())) return;
    const status = await this.getTurn();
    const func = this.TURNS[status];
    if (func) await this.runTurnMethod(func, ini);
  }

  private async setNextStatus(ini: number | null = null): Promise<void> {
    let status = (await this.getTurn()) + 1;
    if (status === this.TURNS.length) {
      status = 1;
    } else if (status > this.TURNS.length) {
      return;
    }
    await exec('UPDATE smltown_games SET status = ?, night = NULL WHERE id = ?', [
      status,
      this.gameId,
    ]);
    await this.updateGame(null, 'status');
    if (await this.checkMessages()) {
      const func = this.TURNS[status];
      if (func) await this.runTurnMethod(func, ini);
    }
  }

  private async turnNight(initiative: number | null = null): Promise<void> {
    const effInit = initiative === null ? await this.getInitiative() : initiative;
    const cardName = await this.getNextNightTurn(effInit);
    if (!cardName) {
      if (effInit < -1) {
        await this.setGameStatus(0);
        return;
      }
      await exec("UPDATE smltown_games SET status = 2, night = 'preDay' WHERE id = ?", [
        this.gameId,
      ]);
      await this.updateGame(null, ['night', 'status']);
      const kills = await this.getDying();
      await this.saveMessage(`kills:${JSON.stringify(kills)}`);
      await this.updatePlayers(null, 'status');
    } else {
      await exec('UPDATE smltown_games SET night = ? WHERE id = ?', [cardName, this.gameId]);
      await this.updateGame(null, 'status');
      await this.runCardTurn(cardName);
    }
  }

  private async turnPreDay(): Promise<void> {
    if (await this.gameStatusChange()) return;
    await this.killDying();
    await this.setNextStatus(-1);
  }

  private async turnDay(): Promise<void> {
    const rows = await query<RowDataPacket>('SELECT time FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    if (Number(rows[0]?.time ?? 0) > 0) return;
    if (await this.checkGameOver()) return;
    if ((await this.playersAlive()) === 2) {
      await this.saveMessage('alive2');
      await exec('UPDATE smltown_games SET night = NULL WHERE id = ?', [this.gameId]);
      return;
    }
    const now = Math.round(Date.now() / 1000);
    const newTime = await this.getDiscusTime(now);
    await exec('UPDATE smltown_games SET night = NULL, timeStart = ?, time = ? WHERE id = ?', [
      now,
      newTime,
      this.gameId,
    ]);
    await this.updateGame(null, ['timeStart', 'time']);
  }

  private async turnPostDay(): Promise<void> {
    if (await this.gameStatusChange()) return;
    await this.killDying();
    await this.setNextStatus(-1);
  }

  private async getNextNightTurn(turn: number): Promise<string | null> {
    const plays = await query<RowDataPacket>(
      "SELECT DISTINCT card FROM smltown_plays WHERE gameId = ? AND status > -1 AND card > '' AND card IS NOT NULL",
      [this.gameId]
    );
    if (plays.length === 0) return null;

    let lowestInitiative = 100;
    let next: string | null = null;
    for (const p of plays) {
      const cardName = String(p.card);
      const card = await this.getCardDef(cardName);
      if (!card || card.initiative === undefined) continue;
      if (card.initiative > turn && card.initiative < lowestInitiative) {
        lowestInitiative = card.initiative;
        next = cardName;
      }
    }
    return next;
  }

  private async gameStatusChange(): Promise<boolean> {
    const plays = await query<RowDataPacket>(
      'SELECT id, card FROM smltown_plays WHERE gameId = ?',
      [this.gameId]
    );
    for (const p of plays) {
      if (!p.card) continue;
      const cardName = String(p.card);
      const card = await this.getCardDef(cardName);
      if (!card?.statusGameChange) continue;
      const overrideStatus = await card.statusGameChange(this.buildCardContext(card, Number(p.id)));
      if (overrideStatus !== undefined && overrideStatus !== null) {
        if (typeof overrideStatus !== 'number' && overrideStatus !== false) {
          await exec('UPDATE smltown_games SET night = ? WHERE id = ?', [cardName, this.gameId]);
          const message = `statusGameChange:${overrideStatus}`;
          const allPlays = await query<RowDataPacket>(
            'SELECT id, status, card FROM smltown_plays WHERE gameId = ?',
            [this.gameId]
          );
          for (const ap of allPlays) {
            const apId = Number(ap.id);
            if (cardName === ap.card && Number(ap.status) > -1) {
              await this.updateGame(apId, 'night');
              await this.saveMessage(message, apId);
            } else {
              await this.setNotifications('somethingHappend', { id: apId });
            }
          }
        }
        return true;
      }
    }
    await exec("UPDATE smltown_plays SET message = '' WHERE message IS NULL AND status > -1");
    return false;
  }

  private async runCardTurn(cardName: string): Promise<void> {
    const plays = await query<RowDataPacket>(
      `SELECT smltown_plays.id FROM smltown_plays
       LEFT OUTER JOIN smltown_players ON smltown_plays.userId = smltown_players.id
       WHERE card = ? AND status > -1 AND smltown_plays.gameId = ?`,
      [cardName, this.gameId]
    );
    if (plays.length < 1) {
      await this.setNextStatus();
      return;
    }
    const card = await this.getCardDef(cardName);
    if (!card) {
      await this.setNextStatus();
      return;
    }
    for (const p of plays) {
      const pid = Number(p.id);
      if (card.nightBefore) {
        const res = await card.nightBefore(this.buildCardContext(card, pid));
        if (res !== false) {
          await this.setNextTurn(card.initiative ?? null);
        }
      }
      if (card.nightSelect) {
        await this.updatePlayers(pid, ['card']);
        await this.updateGame(pid, ['status', 'night']);
      }
    }
  }

  private async townVotations(): Promise<void> {
    const now = Date.now() / 1000;
    const upd = await exec(
      'UPDATE smltown_games SET timeStart = NULL, time = NULL, night = NULL WHERE id = ? AND (time < ? OR time = 0)',
      [this.gameId, now]
    );
    if (upd.affectedRows === 0) return;

    const players = await query<RowDataPacket>(
      'SELECT sel FROM smltown_plays WHERE gameId = ? AND status > 0 AND admin != -2',
      [this.gameId]
    );
    const deadId = votations(players as any);
    if (deadId !== null) {
      await this.hurtPlayer(deadId);
    }
    const kills = await this.getDying();
    await this.saveMessage(`votations:${JSON.stringify(kills)}`);
  }

  // ==================== PUBLIC RPC ACTIONS ====================

  async observeGame(): Promise<void> {
    const userId = this.userId ?? '';
    const selectRows = await query<RowDataPacket>(
      `SELECT password,
         (SELECT id FROM smltown_plays WHERE userId = ? AND gameId = ?) AS playId
       FROM smltown_games WHERE id = ?`,
      [userId, this.gameId, this.gameId]
    );
    const select = selectRows[0];
    if (!select) {
      return;
    }

    if (select.password !== null && select.password !== undefined && !this.session[`game${this.gameId}`]) {
      const provided = this.requestValue.password;
      if (provided === undefined || provided === null) {
        this.output.push('SMLTOWN.Game.askPassword();');
        return;
      }
      if (String(select.password) !== String(provided)) {
        this.output.push("SMLTOWN.Game.askPassword('wrong passord');");
        return;
      }
    }

    const existingPlayId = select.playId !== null && select.playId !== undefined ? Number(select.playId) : null;
    if (existingPlayId !== null) {
      this.playId = existingPlayId;
    }

    const gameInfo = await this.getGameInfo(existingPlayId);
    if (existingPlayId === null && gameInfo && typeof gameInfo === 'object') {
      delete (gameInfo as Record<string, unknown>).password;
    }

    const payload: Record<string, unknown> = {
      type: 'update',
      gameId: this.gameId,
      players: await this.getInfoPlayers(null, existingPlayId),
      game: gameInfo,
    };
    if (existingPlayId !== null) {
      payload.user = await this.getUserInfo(existingPlayId);
    }
    this.output.push(`|${JSON.stringify(payload)}`);
  }

  async addUserInGame(): Promise<void> {
    if (this.userId && this.userId !== 'null') {
      const rows = await query<RowDataPacket>(
        'SELECT count(*) AS count FROM smltown_players WHERE id = ?',
        [this.userId]
      );
      if (Number(rows[0]?.count ?? 0) === 0) {
        await addUser({ userId: this.userId });
      }
    } else if (this.socket?.userId) {
      this.userId = (await addUser(this.socket.userId)).userId;
    } else {
      this.userId = (await addUser()).userId;
    }

    const userId = this.userId;
    const selectRows = await query<RowDataPacket>(
      `SELECT password,
         (SELECT id FROM smltown_plays WHERE userId = ? AND gameId = ?) AS playId
       FROM smltown_games WHERE id = ?`,
      [userId, this.gameId, this.gameId]
    );
    const select = selectRows[0];
    if (!select) {
      return;
    }

    if (select.password !== null && select.password !== undefined && !this.session[`game${this.gameId}`]) {
      const provided = this.requestValue.password;
      if (provided === undefined || provided === null) {
        this.output.push('SMLTOWN.Game.askPassword();');
        return;
      }
      if (String(select.password) !== String(provided)) {
        this.output.push("SMLTOWN.Game.askPassword('wrong passord');");
        return;
      }
    }

    await exec('UPDATE smltown_players SET gameId = ? WHERE id = ?', [this.gameId, userId]);

    const playerAlreadyInGame = select.playId !== null && select.playId !== undefined;
    if (playerAlreadyInGame) {
      this.playId = Number(select.playId);
    } else {
      const adminExpr = this.cookies.smltown_spectator
        ? '9'
        : 'CASE WHEN (SELECT count(*) FROM smltown_plays WHERE admin = 1 AND gameId = ?) = 0 THEN 1 ELSE -1 END';
      const params: unknown[] = this.cookies.smltown_spectator
        ? [userId, this.gameId, userId, this.gameId]
        : [userId, this.gameId, this.gameId, userId, this.gameId];
      const ins = await exec(
        `INSERT INTO smltown_plays (userId, gameId, admin)
         SELECT ?, ?, ${adminExpr} FROM DUAL
         WHERE (SELECT count(*) FROM smltown_plays WHERE userId = ? AND gameId = ?) = 0`,
        params
      );
      this.playId = ins.insertId;
      await exec(
        'UPDATE smltown_games SET players = (SELECT count(*) FROM smltown_plays WHERE gameId = ? AND admin > -2) WHERE id = ?',
        [this.gameId, this.gameId]
      );
    }

    if (this.socket && this.playId) {
      this.socket.val[String(this.playId)] = true;
      this.socket.val.gameId = this.gameId;
      wsHub.registerSocket(userId, this.socket);
    } else {
      this.session.playId = this.playId;
      this.session[`game${this.gameId}`] = 1;
    }

    if (this.playId) {
      await this.updateRules(this.playId);
      await this.updateUsers(this.playId);
      await this.updatePlayers(playerAlreadyInGame ? this.playId : null);
      await this.updateGame(this.playId);
    }
  }

  async playGame(): Promise<void> {
    if (!this.playId) return;
    await exec(
      'UPDATE smltown_plays SET admin = 0 WHERE id = ? AND admin < 1 AND 0 = (SELECT status FROM smltown_games WHERE id = ?)',
      [this.playId, this.gameId]
    );
    await this.resetCards();
  }

  async deletePlayer(): Promise<void> {
    if (!this.playId) return;
    const id = Number(this.requestValue.id);
    const cardRows = await query<RowDataPacket>('SELECT card FROM smltown_plays WHERE id = ?', [
      this.playId,
    ]);
    const card = cardRows[0]?.card;

    const del = await exec(
      `DELETE FROM smltown_plays
       WHERE (1 = (SELECT * FROM (SELECT admin FROM smltown_plays WHERE id = ?) AS a) OR id = ?)
         AND id = ?`,
      [this.playId, this.playId, id]
    );
    if (del.affectedRows === 0) {
      this.output.push("can't delete player of game.");
      return;
    }
    if (card !== null && card !== undefined) {
      await exec("UPDATE smltown_plays SET card = '', status = NULL WHERE gameId = ?", [
        this.gameId,
      ]);
      await this.updatePlayers(null, 'status');
    }
    await this.updateUsers(null, 'card');
  }

  async spectatorMode(): Promise<void> {
    if (!this.playId) return;
    const rows = await query<RowDataPacket>('SELECT status FROM smltown_games WHERE id = ?', [
      this.gameId,
    ]);
    const status = rows[0]?.status;
    if (status === null || status === undefined || Number(status) === 0 || Number(status) === 5) {
      await exec('UPDATE smltown_plays SET admin = -1 WHERE id = ? AND admin < 1', [this.playId]);
      await this.resetCards();
    } else {
      this.output.push("error: can't make spectator in the middle of game");
    }
  }

  async resetCards(): Promise<void> {
    const upd = await exec(
      `UPDATE smltown_plays SET card = NULL
       WHERE gameId = ? AND (SELECT status FROM smltown_games WHERE id = ?) IN (0, 5)`,
      [this.gameId, this.gameId]
    );
    await this.updatePlayers(null, 'admin');
    await this.updateUsers(null, 'card');
    await this.updateGame(null, 'status');
    if (upd.affectedRows > 0) {
      await this.setNotifications('gameRestartForPlayersChange', null, this.playId ?? null);
    }
  }

  async setName(): Promise<void> {
    if (!this.playId) return;
    const userName = String(this.requestValue.name ?? '');
    const dupRows = await query<RowDataPacket>(
      `SELECT count(*) AS count FROM smltown_players
       LEFT OUTER JOIN smltown_plays ON smltown_plays.userId = smltown_players.id
       WHERE name = ? AND smltown_plays.gameId = ?`,
      [userName, this.gameId]
    );
    if (Number(dupRows[0]?.count ?? 0) > 0) {
      await this.sendResponse(
        { type: 'SMLTOWN.Message.login', log: 'duplicatedName' },
        this.playId
      );
      return;
    }
    await exec(
      'INSERT INTO smltown_players (id, name) SELECT userId, ? FROM smltown_plays WHERE id = ? ON DUPLICATE KEY UPDATE name = ?',
      [userName, this.playId, userName]
    );
    await this.updatePlayer(this.playId, 'name');
  }

  async setPicture(): Promise<void> {
    if (!this.userId || !this.playId) return;
    const picture = String(this.requestValue.picture ?? '');
    const picDir = path.join(config.appRoot, 'pictures');
    if (!fs.existsSync(picDir)) {
      fs.mkdirSync(picDir, { recursive: true });
    }
    const hash = crypto.createHash('md5').update(this.userId).digest('hex');
    const file = `${hash}.png`;
    fs.writeFileSync(path.join(picDir, file), Buffer.from(picture, 'base64'));
    const lastmod = `lastmod=${Math.floor(Date.now() / 1000)}`;
    await exec('UPDATE smltown_players SET picture = ? WHERE id = ?', [
      `pictures/${file}?${lastmod}`,
      this.userId,
    ]);
    await this.updatePlayer(this.playId, 'picture');
  }

  async becomeAdmin(): Promise<void> {
    if (!this.playId) return;
    await exec(
      'UPDATE smltown_plays SET admin = CASE WHEN admin = 1 THEN 0 WHEN id = ? THEN 1 END WHERE gameId = ?',
      [this.playId, this.gameId]
    );
    await this.setFlash('_adminRole', { id: this.playId });
  }

  async chat(): Promise<void> {
    const name = this.requestValue.name ? String(this.requestValue.name) : null;
    const text = String(this.requestValue.text ?? '');
    const cond = this.playId ? 'gameId = ? AND id <> ?' : 'gameId = ?';
    const params = this.playId ? [this.gameId, this.playId] : [this.gameId];
    await this.setChat(text, cond, params, this.playId ?? null, name);
  }

  async nightChat(): Promise<void> {
    if (!this.playId) return;
    const name = this.requestValue.name ? String(this.requestValue.name) : null;
    const text = String(this.requestValue.text ?? '');
    await this.setChat(
      text,
      `gameId = ? AND id <> ?
       AND card = (SELECT night FROM smltown_games WHERE id = ?)
       AND card = (SELECT * FROM (SELECT card FROM smltown_plays WHERE id = ?) AS playCard)`,
      [this.gameId, this.playId, this.gameId, this.playId],
      this.playId,
      name
    );
  }

  async getAll(): Promise<void> {
    if (this.playId) {
      await this.updateAll(this.playId);
    }
  }

  async setPlayerNotifications(): Promise<void> {
    if (!this.playId) return;
    const rows = await query<RowDataPacket>(
      'SELECT name FROM smltown_players WHERE id = (SELECT userId FROM smltown_plays WHERE id = ? LIMIT 1)',
      [this.playId]
    );
    const name = rows[0]?.name ? String(rows[0].name) : '';
    let list: unknown[] = [];
    try {
      const parsed = JSON.parse(String(this.requestValue.friends ?? '[]'));
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return;
    }
    const message = String(this.requestValue.message ?? '');
    for (const socialId of list) {
      await this.sendSocialResponse(
        { type: 'chat', text: message, gameId: this.gameId, name },
        String(socialId)
      );
    }
  }

  async nightExtra(): Promise<void> {
    const active = await this.getActiveCard();
    if (!active || !this.playId) {
      this.output.push('bad extra card request');
      return;
    }
    const card = await this.getCardDef(active.card);
    if (!card?.extra) return;
    const data = await card.extra(this.buildCardContext(card));
    await this.sendResponse({ type: 'extra', data }, this.playId);
  }

  async openVotingEnd(): Promise<void> {
    await this.townVotations();
  }

  async dayEnd(): Promise<void> {
    const rows = await query<RowDataPacket>(
      'SELECT count(*) AS count FROM smltown_games WHERE time = 0 AND id = ?',
      [this.gameId]
    );
    if (Number(rows[0]?.count ?? 0) === 0) return;
    await this.pendingVotes();
  }

  async setSocialStauts(): Promise<void> {
    if (!this.playId) return;
    await exec("UPDATE smltown_plays SET social = 'feeded' WHERE id = ?", [this.playId]);
  }

  async addFriend(): Promise<void> {
    if (!this.userId) return;
    const socialId = String(this.requestValue.socialId ?? '');
    await exec(
      "UPDATE smltown_players SET friends = CONCAT_WS(',', IF(LENGTH(friends), friends, NULL), ?) WHERE id = ?",
      [socialId, this.userId]
    );
  }

  async checkTranslation(): Promise<void> {
    const kind = this.requestValue.kind ? String(this.requestValue.kind) : undefined;
    const lang = String(this.requestValue.lang ?? '');
    const text = this.requestValue.text ? String(this.requestValue.text) : undefined;
    updateLangFile(kind, lang, text);
  }

  async exitGame(): Promise<void> {
    if (!this.userId) return;
    const targetGameId = Number.parseInt(String(this.requestValue.gameId ?? this.gameId), 10);
    await exec('DELETE FROM smltown_plays WHERE gameId = ? AND userId = ?', [
      targetGameId,
      this.userId,
    ]);
    await this.updatePlayers();
  }

  // ==================== ADMIN ACTIONS ====================

  async startGame(): Promise<void> {
    const rows = await query<RowDataPacket>(
      'SELECT count(*) AS count FROM smltown_plays WHERE gameId = ? AND status > -1',
      [this.gameId]
    );
    const countPlayers = Number(rows[0]?.count ?? 0);
    if (countPlayers < 4) {
      await this.saveMessage('_botsAdded <br/> _gameWillStart');
      for (let i = countPlayers; i < 4; i++) {
        const botUserId = await getRandomUserId();
        await exec(
          "INSERT INTO smltown_plays (gameId, userId, status, card, admin) VALUES (?, ?, 1, '_villager', -2)",
          [this.gameId, botUserId]
        );
      }
      await this.updatePlayers();
    } else {
      await this.saveMessage('gameWillStart');
    }

    await exec('UPDATE smltown_games SET status = 1, night = -100 WHERE id = ?', [this.gameId]);
    await exec("UPDATE smltown_plays SET message = '' WHERE message IS NULL");
    appendRecord(this.gameId, `Game start: players(${countPlayers})`);
  }

  async restartGame(): Promise<void> {
    await exec('DELETE FROM smltown_plays WHERE gameId = ? AND admin = -2', [this.gameId]);
    await exec(
      "UPDATE smltown_plays SET status = 1, sel = NULL, rulesJS = '', rulesPHP = '', reply = '', message = NULL WHERE gameId = ?",
      [this.gameId]
    );
    await exec(
      'UPDATE smltown_games SET status = 0, night = NULL, timeStart = NULL, time = NULL WHERE id = ?',
      [this.gameId]
    );

    const players = await query<RowDataPacket>(
      'SELECT id, card FROM smltown_plays WHERE admin != -1 AND gameId = ?',
      [this.gameId]
    );
    const gameRows = await query<RowDataPacket>(
      'SELECT cards, type FROM smltown_games WHERE id = ?',
      [this.gameId]
    );
    const rawCards = gameRows[0]?.cards;
    if (!rawCards) {
      await this.setGameStatus(0);
      this.output.push("SMLTOWN.Message.flash('_noCardsSelected')");
      return;
    }

    let playingCards: Record<string, number>;
    try {
      playingCards = JSON.parse(String(rawCards));
    } catch {
      this.output.push('selected game cards are corrupted, please change some card');
      return;
    }

    const gameType = gameRows[0]?.type ? String(gameRows[0].type) : 'mafia-werewolf';
    const playerCount = players.length;
    const minCards: string[] = [];
    const maxCards: string[] = [];

    for (const [cardName, numRaw] of Object.entries(playingCards)) {
      const def = getCardDefinition(gameType, cardName);
      if (!def) continue;
      const num = Number(numRaw);
      const min = num > 0 ? num : typeof def.min === 'function' ? def.min(playerCount) : (def.min ?? 0);
      for (let i = 0; i < min; i++) minCards.push(cardName);

      const max =
        num > 0
          ? num
          : def.max !== undefined
            ? typeof def.max === 'function'
              ? def.max(playerCount)
              : def.max
            : min;
      for (let i = 0; i < Math.max(0, max - min); i++) maxCards.push(cardName);
    }

    const shuffle = <T,>(arr: T[]): T[] => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    const playerKeys = shuffle(Array.from({ length: playerCount }, (_, i) => i));
    const assigned = new Array<string>(playerCount).fill('_villager');

    let idx = 0;
    for (const c of minCards) {
      if (idx >= playerKeys.length) break;
      assigned[playerKeys[idx++]] = c;
    }
    for (const c of shuffle(maxCards)) {
      if (idx >= playerKeys.length) break;
      if (crypto.randomInt(0, 2) === 1) {
        assigned[playerKeys[idx++]] = c;
      }
    }

    for (let i = 0; i < playerCount; i++) {
      await exec('UPDATE smltown_plays SET card = ? WHERE id = ?', [assigned[i], players[i].id]);
    }

    await this.updateUsers(null, 'card');
    await this.updatePlayers(null, ['status', 'sel']);
    await this.updateGame(null, 'status');
  }

  async endTurn(): Promise<void> {
    if (!this.playId) return;
    await exec(
      'UPDATE smltown_games SET time = 0 WHERE id = ? AND (SELECT admin FROM smltown_plays WHERE id = ?) = 1',
      [this.gameId, this.playId]
    );
    await this.updateGame(null, 'time');
  }

  async setPublicGameRule(): Promise<void> {
    const val = Number(this.requestValue.value);
    await exec('UPDATE smltown_games SET public = ? WHERE id = ?', [val, this.gameId]);
    await this.updateGame(null, 'public');
    await this.setFlash(val === 1 ? '_gamePublic' : '_gameNotPublic');
  }

  async setDayTime(): Promise<void> {
    const raw = this.requestValue.time;
    const dayTime = raw === 'NULL' || raw === null || raw === undefined || raw === '' ? null : Number.parseInt(String(raw), 10);
    await exec('UPDATE smltown_games SET dayTime = ? WHERE id = ?', [dayTime, this.gameId]);
    await this.updateGame(null, 'dayTime');
    await this.setFlash('_updatedDayTime');
  }

  async setOpenVoting(): Promise<void> {
    const val = Number(this.requestValue.value);
    await exec('UPDATE smltown_games SET openVoting = ? WHERE id = ?', [val, this.gameId]);
    await this.updateGame(null, 'openVoting');
    await this.setFlash(val === 1 ? '_openVotingEnabled' : '_openVotingDisabled');
  }

  async setEndTurnRule(): Promise<void> {
    const val = Number(this.requestValue.value);
    await exec('UPDATE smltown_games SET endTurn = ? WHERE id = ?', [val, this.gameId]);
    await this.updateGame(null, 'endTurn');
    await this.setFlash(val === 1 ? '_adminEndTurnEnabled' : '_adminEndTurnDisabled');
  }

  async setPassword(): Promise<void> {
    if (this.gameId === 1) {
      this.output.push("You can't set password on main server game for security reasons");
      return;
    }
    const password = this.requestValue.password ? String(this.requestValue.password) : '';
    await exec('UPDATE smltown_games SET password = ? WHERE id = ?', [password || null, this.gameId]);
    await this.updateGame(null, 'password');
    await this.setFlash(!password ? '_passwordRemoved' : '_passwordUpdated');
  }

  async saveCards(): Promise<void> {
    const cards = typeof this.requestValue.cards === 'string'
      ? this.requestValue.cards
      : JSON.stringify(this.requestValue.cards ?? {});
    await exec('UPDATE smltown_games SET cards = ? WHERE id = ?', [cards, this.gameId]);
    await this.updateGame(null, 'cards');
  }

  // ==================== ENGINE ACTIONS ====================

  async messageReceived(): Promise<void> {
    if (!this.playId) return;
    const stop = Number(this.requestValue.stop ?? 0);
    const upd = await exec(
      "UPDATE smltown_plays SET message = NULL WHERE message <> '' AND id = ?",
      [this.playId]
    );
    if (upd.affectedRows === 0) return;

    await this.updatePlayer(this.playId, 'message');
    if (!(await this.checkMessages())) return;

    const status = await this.getTurn();
    if (this.TURNS.length === status) {
      this.output.push('GAME OVER');
      return;
    }

    if (stop === 0) {
      const rows = await query<RowDataPacket>('SELECT night FROM smltown_games WHERE id = ?', [
        this.gameId,
      ]);
      const night = rows[0]?.night;
      if (night !== null && night !== undefined && night !== '') {
        await this.setNextTurn();
      } else {
        await this.setNextStatus();
      }
    }
  }

  async selectPlayer(): Promise<void> {
    if (!this.playId) return;
    const selectedId = Number(this.requestValue.id);
    await exec('UPDATE smltown_plays SET sel = ?, message = NULL WHERE id = ?', [
      selectedId,
      this.playId,
    ]);
    await this.selectPlayerResponse();
  }

  async unSelectPlayer(): Promise<void> {
    if (!this.playId) return;
    await exec("UPDATE smltown_plays SET sel = NULL, message = '' WHERE id = ?", [this.playId]);
    await this.selectPlayerResponse();
  }

  private async selectPlayerResponse(): Promise<void> {
    const now = Date.now() / 1000;
    const rows = await query<RowDataPacket>(
      `SELECT openVoting FROM smltown_plays
       LEFT OUTER JOIN smltown_games ON smltown_plays.gameId = smltown_games.id
       WHERE smltown_plays.gameId = ?
         AND ((smltown_plays.status > 0 AND sel IS NULL AND smltown_plays.admin != -2)
              OR smltown_games.time > ?)`,
      [this.gameId, now]
    );
    if (rows.length === 0) {
      await this.townVotations();
    } else if (Number(rows[0].openVoting) === 1) {
      await this.updatePlayers(null, 'sel');
    } else {
      await this.pendingVotes();
    }
  }

  async nightSelect(): Promise<void> {
    const active = await this.getActiveCard();
    if (!active) {
      this.output.push('bad select card request');
      return;
    }
    const card = await this.getCardDef(active.card);
    if (!card?.nightSelect) return;

    const data = await card.nightSelect(this.buildCardContext(card));
    if (data === false) {
      const plays = await query<RowDataPacket>(
        'SELECT id FROM smltown_plays WHERE gameId = ? AND card = ? AND status > -1',
        [this.gameId, active.card]
      );
      for (const p of plays) {
        await this.updatePlayers(Number(p.id), 'sel');
      }
      return;
    }

    await exec('UPDATE smltown_plays SET sel = NULL WHERE gameId = ?', [this.gameId]);

    if (typeof data === 'string' && data.length > 0) {
      const plays = await query<RowDataPacket>(
        'SELECT id FROM smltown_plays WHERE gameId = ? AND card = ? AND status > -1',
        [this.gameId, active.card]
      );
      for (const p of plays) {
        await this.saveMessage(data, Number(p.id));
      }
      return;
    }

    await this.setNextTurn(card.initiative ?? null);
  }

  async nightUnselect(): Promise<void> {
    const active = await this.getActiveCard();
    if (!active || !this.playId) {
      this.output.push('bad unselect card request');
      return;
    }
    const card = await this.getCardDef(active.card);
    if (!card?.nightUnselect) return;

    const data = await card.nightUnselect(this.buildCardContext(card));
    if (data) {
      await this.sendResponse({ type: 'night', data }, this.playId);
    }
  }
}
