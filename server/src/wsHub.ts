import { WebSocket } from 'ws';
import type { RowDataPacket } from 'mysql2/promise';
import { exec, query } from './db';
import type { ExtendedWebSocket, ResponseContext } from './types';

export class WsHub {
  private readonly users = new Map<string, ExtendedWebSocket>();

  registerSocket(userId: string, ws: ExtendedWebSocket): void {
    const previous = this.users.get(userId);
    if (previous && previous !== ws) {
      ws.val = { ...previous.val, ...ws.val };
    }
    ws.userId = userId;
    this.users.set(userId, ws);
  }

  unregisterSocket(ws: ExtendedWebSocket): void {
    if (ws.userId && this.users.get(ws.userId) === ws) {
      this.users.delete(ws.userId);
    }
  }

  getSocket(userId: string): ExtendedWebSocket | undefined {
    return this.users.get(userId);
  }

  sendRaw(ws: ExtendedWebSocket, json: string): boolean {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(json);
      return true;
    }
    return false;
  }

  async sendSocialResponse(
    ctx: ResponseContext,
    payload: Record<string, unknown>,
    socialId: string
  ): Promise<void> {
    const body = { ...payload, gameId: ctx.gameId };
    const json = JSON.stringify(body);

    const players = await query<RowDataPacket>(
      'SELECT id FROM smltown_players WHERE socialId = ?',
      [socialId]
    );
    if (players.length === 0) {
      return;
    }

    const userId = String(players[0].id);
    const socket = this.users.get(userId);

    if (socket && this.sendRaw(socket, json)) {
      return;
    }

    await exec(
      "UPDATE smltown_players SET reply = CONCAT(IFNULL(reply, ''), '|', ?) WHERE socialId = ?",
      [json, socialId]
    );
  }

  async sendResponse(
    ctx: ResponseContext,
    payload: Record<string, unknown>,
    playId: number | null = null,
    playerReply = false
  ): Promise<void> {
    const body: Record<string, unknown> = { ...payload, gameId: ctx.gameId };
    const json = JSON.stringify(body);

    if (playId !== null) {
      if (ctx.isAjax && ctx.playId === playId) {
        ctx.output.push(`|${json}`);
        return;
      }

      const plays = await query<RowDataPacket>(
        'SELECT userId FROM smltown_plays WHERE id = ? AND admin != -2',
        [playId]
      );
      if (plays.length === 0) {
        return;
      }

      const userId = String(plays[0].userId);
      const socket = this.users.get(userId);
      const delivered = socket ? this.sendRaw(socket, json) : false;

      if (!delivered || socket?.val.gameId !== ctx.gameId) {
        if (ctx.isAjax) {
          const upd = await exec(
            `UPDATE smltown_plays
               SET reply = CONCAT(IFNULL(reply, ''), '|', ?)
             WHERE id = ? AND admin != -2
               AND (SELECT gameId FROM smltown_players WHERE id = smltown_plays.userId) = ?`,
            [json, playId, ctx.gameId]
          );
          if (playerReply && upd.affectedRows === 0) {
            await exec(
              `UPDATE smltown_players
                 SET reply = CONCAT(IFNULL(reply, ''), '|', ?)
               WHERE id = ? AND websocket = 0`,
              [json, userId]
            );
          }
        } else {
          await exec(
            "UPDATE smltown_plays SET reply = CONCAT(IFNULL(reply, ''), '|', ?) WHERE id = ?",
            [json, playId]
          );
        }
      }
      return;
    }

    // Broadcast to all players in game
    const plays = await query<RowDataPacket>(
      'SELECT id, userId FROM smltown_plays WHERE gameId = ? AND admin != -2',
      [ctx.gameId]
    );

    if (ctx.isAjax) {
      const upd = await exec(
        "UPDATE smltown_plays SET reply = CONCAT(IFNULL(reply, ''), '|', ?) WHERE gameId = ? AND admin != -2",
        [json, ctx.gameId]
      );
      if (playerReply && upd.affectedRows === 0) {
        await exec(
          `UPDATE smltown_players
             SET reply = CONCAT(IFNULL(reply, ''), '|', ?)
           WHERE id IN (SELECT userId FROM smltown_plays WHERE gameId = ?)
             AND websocket = 0`,
          [json, ctx.gameId]
        );
      }
      ctx.output.push(json);
    }

    for (const row of plays) {
      const targetPlayId = Number(row.id);
      const userId = String(row.userId);
      const socket = this.users.get(userId);
      const delivered = socket ? this.sendRaw(socket, json) : false;

      if (!ctx.isAjax && (!delivered || socket?.val.gameId !== ctx.gameId)) {
        await exec(
          "UPDATE smltown_plays SET reply = CONCAT(IFNULL(reply, ''), '|', ?) WHERE id = ?",
          [json, targetPlayId]
        );
      }
    }
  }
}

export const wsHub = new WsHub();
