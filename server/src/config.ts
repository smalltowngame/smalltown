import path from 'path';

export interface AppConfig {
  httpPort: number;
  wsPort: number;
  appRoot: string;
  staticDir: string;
  mysql: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  ajaxServer: number;
  websocketServer: number;
  websocketAutoload: number;
  localServers: number;
  publicGames: number;
  debug: number;
  adminContact: number | string;
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const appRoot = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..'));

export const config: AppConfig = {
  httpPort: envInt('PORT', 80),
  wsPort: envInt('WS_PORT', 9000),
  appRoot,
  staticDir: path.resolve(process.env.STATIC_DIR || path.join(appRoot, 'commons_remove')),
  mysql: {
    host: process.env.MYSQL_LOCATION || 'db',
    port: envInt('MYSQL_PORT', 3306),
    database: process.env.DATA_NAME || 'smalltown',
    user: process.env.MYSQL_USERNAME || 'root',
    password: process.env.MYSQL_ROOT_PASSWORD ?? 'smalltown',
  },
  ajaxServer: envInt('ajax_server', 1),
  websocketServer: envInt('websocket_server', 1),
  websocketAutoload: envInt('websocket_autoload', 0),
  localServers: envInt('local_servers', 0),
  publicGames: envInt('public_games', 1),
  debug: envInt('debug', 1),
  adminContact: 0,
};
