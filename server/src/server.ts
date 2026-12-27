import fs from 'fs';
import http from 'http';
import path from 'path';
import cookieParser from 'cookie-parser';
import express, { Request, Response } from 'express';
import { WebSocketServer } from 'ws';
import { config } from './config';
import { closePool, ensureTables, exec, query, waitForDatabase, withTransaction } from './db';
import { addUser, createGame, findFriends, getGamesInfo, getServerStats, removeGame } from './functions';
import { getCardDefinition, getCardsForGameType } from './cards/registry';
import { GameSession } from './gameSession';
import { wsHub } from './wsHub';
import type { ExtendedWebSocket, RpcPayload } from './types';
import type { RowDataPacket } from 'mysql2/promise';

const app = express();
app.set('trust proxy', true);
app.use(cookieParser());

// Match legacy .htaccess CORS & Smalltown headers
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Expose-Headers', 'smalltown, smltown_name');
  res.setHeader('smalltown', '1');
  next();
});

// Parse raw body so JSON sent with Content-Type: application/x-www-form-urlencoded works (legacy jQuery/XHR client)
app.use((req, _res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  const chunks: Buffer[] = [];
  req.on('data', (chunk: Buffer) => chunks.push(chunk));
  req.on('end', () => {
    (req as any).rawBody = Buffer.concat(chunks).toString('utf8');
    next();
  });
});

function parseJsonBody(req: Request): Record<string, unknown> | null {
  const raw: string = (req as any).rawBody ?? '';
  if (!raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function parseFormField(req: Request, key: string): string | undefined {
  const raw: string = (req as any).rawBody ?? '';
  if (!raw) return undefined;
  const params = new URLSearchParams(raw);
  const val = params.get(key);
  return val === null ? undefined : val;
}

function parseCookieHeader(header?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

// ==================== SETTINGS ====================

app.all('/settings.php', async (req: Request, res: Response) => {
  try {
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase();
    const scheme = forwardedProto === 'https' || req.secure ? 'https' : 'http';
    const host = req.headers.host || 'localhost';

    let filePath = req.originalUrl.split('?')[0];
    if (filePath.includes('.php')) {
      const parts = filePath.split('/');
      parts.pop();
      filePath = `${parts.join('/')}/`;
    }
    if (!filePath.startsWith('/')) filePath = `/${filePath}`;

    let smalltownURL = `${scheme}://${host}${filePath}`;
    if (req.cookies?.smalltownURL) {
      smalltownURL = `${req.cookies.smalltownURL}/`;
    }
    const staticsURL = typeof req.query.static === 'string' ? req.query.static : smalltownURL;

    const stats = await getServerStats();
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.send(
      JSON.stringify({
        debug: config.debug,
        websocket_server: config.websocketServer,
        websocket_autoload: config.websocketAutoload,
        local_servers: config.localServers,
        smalltownURL,
        staticsURL,
        activeGames: stats.activeGames,
        activePlayers: stats.activePlayers,
      })
    );
  } catch (err) {
    console.error('[settings.php] error:', err);
    res.status(500).send(JSON.stringify({ error: 'internal server error' }));
  }
});

// ==================== SIMPLE AJAX / AJAX ====================

async function handleSimpleRpc(req: Request, res: Response): Promise<void> {
  const obj = parseJsonBody(req);
  if (!obj || typeof obj.action !== 'string' || !obj.action) {
    const raw: string = (req as any).rawBody ?? '';
    res.send(
      raw.trim()
        ? `error request data. isset:${obj !== null}, is_object:${typeof obj === 'object'} with ' ${raw} '`
        : 'error request data. EMPTY CALL'
    );
    return;
  }

  if (req.cookies?.smltown_userId) {
    obj.userId = req.cookies.smltown_userId;
  }

  try {
    switch (obj.action) {
      case 'addUser': {
        const { userId, userJson } = await addUser(obj);
        res.cookie('smltown_userId', userId, { path: '/' });
        res.send(userJson ? JSON.stringify(userJson) : 'user error');
        return;
      }
      case 'getGamesInfo': {
        const result = await getGamesInfo(obj, req.ip ?? '');
        res.send(typeof result === 'string' ? result : JSON.stringify(result));
        return;
      }
      case 'createGame': {
        const id = await createGame(obj);
        res.send(String(id));
        return;
      }
      case 'removeGame': {
        await removeGame(obj);
        res.send('');
        return;
      }
      default:
        res.send('error: invalid action');
    }
  } catch (err) {
    console.error(`[simple_ajax] ${obj.action} error:`, err);
    res.status(500).send('error: server failure');
  }
}

app.post('/simple_ajax.php', handleSimpleRpc);
app.post('/ajax.php', handleSimpleRpc);

// ==================== SMLTOWN AJAX (GAME ENGINE + POLLING) ====================

app.post('/smltown_ajax.php', async (req: Request, res: Response) => {
  const raw: string = (req as any).rawBody ?? '';
  try {
    if (!raw.trim()) {
      // Polling fallback
      if (!req.query.id) {
        res.send(";SMLTOWN.Load.showPage('gameList', '!isset id');");
        return;
      }
      const userId = req.cookies?.smltown_userId;
      if (!userId) {
        res.send(";smltown_debug('reload game on smltown_ajax');;SMLTOWN.Load.reloadGame();");
        return;
      }
      const gameId = Number.parseInt(String(req.query.id), 10) || 0;
      const rows = await query<RowDataPacket>(
        `(SELECT reply FROM smltown_players WHERE id = ?)
         UNION
         (SELECT reply FROM smltown_plays WHERE userId = ? AND gameId = ?)`,
        [userId, userId, gameId]
      );
      if (rows.length === 0) {
        res.send('');
        return;
      }
      const hasReply = rows.some((r) => r.reply && String(r.reply).length > 0);
      if (!hasReply) {
        res.send('');
        return;
      }

      const combined = await withTransaction(async (conn) => {
        const [playRows] = await conn.execute<RowDataPacket[]>(
          'SELECT reply FROM smltown_plays WHERE userId = ? AND gameId = ? LIMIT 1 FOR UPDATE',
          [userId, gameId]
        );
        const [playerRows] = await conn.execute<RowDataPacket[]>(
          'SELECT reply FROM smltown_players WHERE id = ? LIMIT 1 FOR UPDATE',
          [userId]
        );
        const r1 = playRows[0]?.reply ? String(playRows[0].reply) : '';
        const r2 = playerRows[0]?.reply ? String(playerRows[0].reply) : '';
        await conn.execute(
          "UPDATE smltown_plays SET reply = '' WHERE userId = ? AND gameId = ? LIMIT 1",
          [userId, gameId]
        );
        await conn.execute("UPDATE smltown_players SET reply = '' WHERE id = ?", [userId]);
        return `${r1}|${r2}`;
      });
      res.send(combined);
      return;
    }

    const obj = parseJsonBody(req) as RpcPayload | null;
    if (!obj || typeof obj.action !== 'string' || !obj.action) {
      res.send(`error request data. isset:${obj !== null}, is_object:${typeof obj === 'object'}`);
      return;
    }

    if (req.cookies?.smltown_userId) {
      obj.userId = req.cookies.smltown_userId;
    }

    const gameSession = await GameSession.create(obj, {
      isAjax: true,
      cookies: req.cookies ?? {},
      session: {},
    });
    const out = await gameSession.dispatch(obj.action);
    res.send(out);
  } catch (err) {
    console.error('[smltown_ajax.php] error:', err);
    res.status(500).send('error: server failure');
  }
});

// ==================== SOCIAL ====================

app.post('/php/social.php', async (req: Request, res: Response) => {
  const obj = parseJsonBody(req);
  if (!obj || obj.action !== 'findFriends') {
    res.send('error: invalid action');
    return;
  }
  try {
    const friends = await findFriends(obj.friends);
    res.send(JSON.stringify(friends));
  } catch (err) {
    console.error('[php/social.php] error:', err);
    res.status(500).send('[]');
  }
});

// ==================== ERROR LOGGER ====================

app.post('/utils/store_error.php', (req: Request, res: Response) => {
  const errorText = parseFormField(req, 'error');
  if (errorText) {
    const logPath = path.join(config.appRoot, 'utils', 'smltown.log');
    const userId = req.cookies?.smltown_userId ? `userId: ${req.cookies.smltown_userId};` : '';
    try {
      fs.appendFileSync(logPath, `${errorText} (${userId})\n`, 'utf8');
    } catch {
      // Ignore write error
    }
    res.send(`warn: ${errorText}`);
    return;
  }
  res.send('');
});

// ==================== WEBSOCKET LIFECYCLE COMPAT ====================

app.all('/websocketStart.php', (_req, res) => {
  // WebSocket server is embedded in the same Node process
  res.send('-1');
});

app.all('/websocketStop.php', (_req, res) => {
  res.send('0');
});

// ==================== CLEAN JSON API ====================

app.get('/api/settings', async (req: Request, res: Response) => {
  try {
    const forwardedProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase();
    const scheme = forwardedProto === 'https' || req.secure ? 'https' : 'http';
    const host = req.headers.host || 'localhost';
    const smalltownURL = `${scheme}://${host}/`;
    const stats = await getServerStats();
    res.json({
      debug: config.debug,
      websocket_server: config.websocketServer,
      websocket_autoload: config.websocketAutoload,
      local_servers: config.localServers,
      smalltownURL,
      staticsURL: smalltownURL,
      activeGames: Number(stats.activeGames),
      activePlayers: Number(stats.activePlayers),
    });
  } catch (err) {
    console.error('[api/settings] error:', err);
    res.status(500).json({ error: 'internal server error' });
  }
});

app.get('/api/cards', (req: Request, res: Response) => {
  const reqLang = req.query.lang === 'es' ? 'es' : 'en';
  const playerCount = Math.max(0, Number.parseInt(String(req.query.players ?? '4'), 10) || 4);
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
  const defs = getCardsForGameType('mafia-werewolf');
  const cards = Object.values(defs).map((def) => {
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
  res.json({ gameType: 'mafia-werewolf', lang: reqLang, cards });
});

// ==================== CARD CLIENT FRAGMENTS (NO PHP) ====================

app.all('/games/:gameType/cards/:cardFile.php', (req: Request, res: Response) => {
  const gameType = path.basename(req.params.gameType);
  const cardName = path.basename(req.params.cardFile);
  const def = getCardDefinition(gameType, cardName);
  if (!def) {
    res.status(404).send('');
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=UTF-8');
  res.send(def.clientFragment ?? '');
});

// ==================== BLOCK RAW .PHP / INTERNAL FILES ====================

app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  if (
    lower.endsWith('.php') ||
    lower.startsWith('/.git') ||
    lower.startsWith('/server') ||
    lower.startsWith('/docker') ||
    lower === '/dockerfile' ||
    lower === '/docker-compose.yml' ||
    lower === '/config.php'
  ) {
    res.status(404).send('Not found');
    return;
  }
  next();
});

// ==================== STATIC ASSETS ====================

const PUBLIC_ROOT_FILES = new Set([
  '/index.html',
  '/game.html',
  '/gameList.html',
  '/game_php.html',
  '/facebook.html',
  '/game_disclaimer.html',
  '/policy.html',
  '/favicon.ico',
  '/ping',
]);

app.use('/static', express.static(config.staticDir));
app.use('/img', express.static(path.join(config.appRoot, 'img')));
app.use('/lang', express.static(path.join(config.appRoot, 'lang')));
app.use('/games', express.static(path.join(config.appRoot, 'games')));
app.use('/pictures', express.static(path.join(config.appRoot, 'pictures')));
app.get('/', (_req, res) => {
  res.sendFile(path.join(config.appRoot, 'index.html'));
});
app.get('*', (req, res, next) => {
  if (PUBLIC_ROOT_FILES.has(req.path)) {
    res.sendFile(path.join(config.appRoot, req.path.slice(1)));
    return;
  }
  next();
});

// ==================== WEBSOCKET ATTACHMENT ====================

function attachWebSocketHandlers(wss: WebSocketServer): void {
  wss.on('connection', (rawWs, req) => {
    const ws = rawWs as ExtendedWebSocket;
    ws.val = {};

    const cookies = parseCookieHeader(req.headers.cookie);
    const userId = cookies.smltown_userId;

    if (userId) {
      wsHub.registerSocket(userId, ws);
      void exec('UPDATE smltown_players SET websocket = 1 WHERE id = ?', [userId])
        .then(() => console.log(`[ws] connected userId=${userId}`))
        .catch((err) => console.error('[ws] failed to mark websocket=1:', err));
    } else {
      console.log('[ws] connected anonymous client');
    }

    ws.on('message', async (data) => {
      let obj: RpcPayload;
      try {
        obj = JSON.parse(data.toString('utf8'));
      } catch {
        console.warn('[ws] invalid JSON message');
        return;
      }
      if (!obj || typeof obj !== 'object' || typeof obj.action !== 'string' || !obj.action) {
        console.warn('[ws] missing action');
        return;
      }

      if (ws.userId) {
        obj.userId = ws.userId;
      }

      if (obj.playId !== undefined && obj.playId !== null && obj.playId !== '') {
        const playId = Number.parseInt(String(obj.playId), 10);
        if (Number.isFinite(playId) && !ws.val[String(playId)] && obj.userId) {
          try {
            const rows = await query<RowDataPacket>(
              'SELECT count(*) AS count FROM smltown_plays WHERE userId = ? AND id = ?',
              [obj.userId, playId]
            );
            if (Number(rows[0]?.count ?? 0) > 0) {
              ws.val[String(playId)] = true;
            }
          } catch (err) {
            console.error('[ws] playId validation error:', err);
          }
        }
      }

      if (obj.action === 'ajax') {
        const targetUserId = obj.userId ? String(obj.userId) : '';
        const target = wsHub.getSocket(targetUserId);
        if (target) wsHub.sendRaw(target, JSON.stringify(obj));
        return;
      }

      try {
        const gameSession = await GameSession.create(obj, {
          isAjax: false,
          socket: ws,
          cookies,
          session: {},
        });
        await gameSession.dispatch(obj.action);
      } catch (err) {
        console.error(`[ws] action ${obj.action} error:`, err);
      }
    });

    ws.on('close', () => {
      wsHub.unregisterSocket(ws);
    });
  });
}

// ==================== BOOTSTRAP ====================

async function main(): Promise<void> {
  await waitForDatabase();
  await ensureTables();

  const httpServer = http.createServer(app);
  const httpWss = new WebSocketServer({
    server: httpServer,
    path: '/smltown_websocket.php',
  });
  attachWebSocketHandlers(httpWss);

  // Secondary legacy WS port (:9000) so ws://<domain>:9000/smltown_websocket.php keeps working
  const wsServer = http.createServer((_req, res) => {
    res.writeHead(426);
    res.end('WebSocket upgrade required');
  });
  const legacyWss = new WebSocketServer({ server: wsServer });
  attachWebSocketHandlers(legacyWss);

  await new Promise<void>((resolve) => {
    httpServer.listen(config.httpPort, '0.0.0.0', () => {
      console.log(`[http+ws] listening on 0.0.0.0:${config.httpPort}`);
      resolve();
    });
  });

  await new Promise<void>((resolve) => {
    wsServer.listen(config.wsPort, '0.0.0.0', () => {
      console.log(`[ws-legacy] listening on 0.0.0.0:${config.wsPort}`);
      resolve();
    });
  });

  const shutdown = async (signal: string) => {
    console.log(`[shutdown] received ${signal}`);
    httpWss.close();
    legacyWss.close();
    httpServer.close();
    wsServer.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
